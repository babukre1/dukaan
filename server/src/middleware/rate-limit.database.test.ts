import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import type { Request, Response } from 'express'

const url = process.env.TEST_DATABASE_URL

test('rate limit is shared through PostgreSQL and resets after the window', { skip: !url }, async () => {
  process.env.DATABASE_URL = url
  process.env.NODE_ENV = 'test'
  const { rateLimit } = await import('./rate-limit.js')
  const { db } = await import('../config/database.js')
  const name = `test-${randomUUID()}`
  const ip = '203.0.113.7'
  const call = async (limiter: ReturnType<typeof rateLimit>) => {
    const headers: Record<string, string> = {}
    const response = { setHeader: (key: string, value: string) => { headers[key] = value } } as unknown as Response
    const error = await new Promise<unknown>((resolve) => {
      void limiter({ ip, socket: {} } as Request, response, resolve)
    })
    return { error: error as { status?: number } | undefined, headers }
  }
  try {
    // Two limiter instances stand in for two serverless instances.
    const first = rateLimit({ name, windowMs: 60_000, max: 3 })
    const second = rateLimit({ name, windowMs: 60_000, max: 3 })
    assert.equal((await call(first)).error, undefined)
    assert.equal((await call(second)).error, undefined)
    assert.equal((await call(first)).error, undefined)
    const blocked = await call(second)
    assert.equal(blocked.error?.status, 429)
    assert.ok(Number(blocked.headers['Retry-After']) > 0)

    // Concurrent requests are counted exactly once each.
    const burstName = `${name}-burst`
    const burst = rateLimit({ name: burstName, windowMs: 60_000, max: 5 })
    const results = await Promise.all(Array.from({ length: 8 }, () => call(burst)))
    assert.equal(results.filter((result) => result.error).length, 3)

    // An expired window starts again from one.
    await db.query(`UPDATE "rate_limit_buckets" SET "resetAt" = CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE "key" = $1`, [`${name}:${ip}`])
    assert.equal((await call(first)).error, undefined)
    const row = await db.query('SELECT "count" FROM "rate_limit_buckets" WHERE "key" = $1', [`${name}:${ip}`])
    assert.equal(row.rows[0].count, 1)

    // A key function that returns undefined skips counting.
    const skipped = rateLimit({ name: `${name}-skip`, windowMs: 60_000, max: 0, key: () => undefined })
    assert.equal((await call(skipped)).error, undefined)
  } finally {
    await db.query(`DELETE FROM "rate_limit_buckets" WHERE "key" LIKE $1`, [`${name}%`])
    await db.end()
  }
})
