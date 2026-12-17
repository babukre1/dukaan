import type { Request, RequestHandler } from 'express'
import { db } from '../config/database.js'
import { AppError } from '../shared/app-error.js'

type Options = {
  /** Distinguishes limiters that share a key, e.g. `login-ip` and `login-phone`. */
  name: string
  windowMs: number
  max: number
  /** Defaults to the client IP. Return undefined to skip counting the request. */
  key?: (request: Request) => string | undefined
}

/**
 * Counts requests per key in PostgreSQL, so the limit holds across every
 * serverless instance. One atomic upsert either starts a new window or
 * increments the current one.
 */
export function rateLimit(options: Options): RequestHandler {
  return async (request, response, next) => {
    try {
      const subject = options.key ? options.key(request) : request.ip ?? request.socket.remoteAddress ?? 'unknown'
      if (!subject) { next(); return }
      const result = await db.query<{ count: number; resetAt: Date }>(
        `INSERT INTO "rate_limit_buckets" ("key","count","resetAt") VALUES ($1, 1, CURRENT_TIMESTAMP + $2 * INTERVAL '1 millisecond')
         ON CONFLICT ("key") DO UPDATE SET
           "count" = CASE WHEN "rate_limit_buckets"."resetAt" <= CURRENT_TIMESTAMP THEN 1 ELSE "rate_limit_buckets"."count" + 1 END,
           "resetAt" = CASE WHEN "rate_limit_buckets"."resetAt" <= CURRENT_TIMESTAMP THEN EXCLUDED."resetAt" ELSE "rate_limit_buckets"."resetAt" END
         RETURNING "count", "resetAt"`,
        [`${options.name}:${subject}`.slice(0, 200), options.windowMs],
      )
      // Occasionally drop long-expired windows so the table stays small.
      if (Math.random() < 0.01) {
        db.query(`DELETE FROM "rate_limit_buckets" WHERE "resetAt" < CURRENT_TIMESTAMP - INTERVAL '1 day'`).catch(() => undefined)
      }
      // An upsert with RETURNING always yields exactly one row.
      const { count, resetAt } = result.rows[0]!
      if (count > options.max) {
        response.setHeader('Retry-After', String(Math.max(1, Math.ceil((new Date(resetAt).getTime() - Date.now()) / 1000))))
        next(new AppError(429, 'RATE_LIMITED', 'Too many attempts. Please try again later.')); return
      }
      next()
    } catch (error) { next(error) }
  }
}
