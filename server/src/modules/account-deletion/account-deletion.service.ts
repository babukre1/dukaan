import { randomBytes } from 'node:crypto'
import type { PoolClient } from 'pg'
import { db, withTransaction } from '../../config/database.js'
import { AppError, notFound } from '../../shared/app-error.js'
import { hashPassword, verifyPassword } from '../../shared/password.js'

type DeletionRequest = {
  id: string; shopId: string | null; shopNameSnapshot: string; reason: string | null
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED'; createdAt: Date; resolvedAt: Date | null
}

const columns = `"id","shopId","shopNameSnapshot","reason","status","createdAt","resolvedAt"`

/** The shop's open deletion request, or null. */
export async function pendingRequest(shopId: string): Promise<DeletionRequest | null> {
  const result = await db.query(`SELECT ${columns} FROM "account_deletion_requests" WHERE "shopId"=$1 AND "status"='PENDING'`, [shopId])
  return result.rows[0] ?? null
}

/**
 * Records an owner's request to erase their shop. The password is asked again
 * so a phone left unlocked cannot start it. Repeating the request returns the
 * open one instead of creating another.
 */
export async function requestDeletion(shopId: string, userId: string, input: { password: string; reason?: string }) {
  const user = await db.query('SELECT "passwordHash" FROM "users" WHERE "id"=$1', [userId])
  if (!user.rows[0] || !(await verifyPassword(user.rows[0].passwordHash, input.password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'The password is incorrect')
  }
  const result = await db.query(
    `INSERT INTO "account_deletion_requests" ("shopId","shopNameSnapshot","requestedByUserId","reason")
     SELECT s."id", s."name", $2::uuid, $3::varchar FROM "shops" s WHERE s."id"=$1
     ON CONFLICT ("shopId") WHERE "status"='PENDING' DO NOTHING
     RETURNING ${columns}`,
    [shopId, userId, input.reason?.trim() || null],
  )
  return result.rows[0] ?? await pendingRequest(shopId)
}

export async function cancelRequest(shopId: string) {
  const result = await db.query(
    `UPDATE "account_deletion_requests" SET "status"='CANCELLED',"resolvedAt"=CURRENT_TIMESTAMP
     WHERE "shopId"=$1 AND "status"='PENDING' RETURNING ${columns}`, [shopId])
  if (!result.rows[0]) throw notFound('There is no open deletion request')
  return result.rows[0]
}

export async function listRequests(input: { status?: string; page: number; limit: number }) {
  const values: unknown[] = []
  const where = input.status ? (values.push(input.status), `WHERE r."status"=$1`) : ''
  const [rows, count] = await Promise.all([
    db.query(
      `SELECT r.${columns.split(',').join(',r.')},u."fullName" AS "ownerName",u."phoneNumber" AS "ownerPhoneNumber"
       FROM "account_deletion_requests" r LEFT JOIN "users" u ON u."id"=r."requestedByUserId" AND r."status"<>'COMPLETED'
       ${where} ORDER BY r."createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, input.limit, (input.page - 1) * input.limit]),
    db.query(`SELECT COUNT(*)::int AS count FROM "account_deletion_requests" r ${where}`, values),
  ])
  const total = count.rows[0].count
  return { items: rows.rows, pagination: { page: input.page, limit: input.limit, total, pages: Math.ceil(total / input.limit) } }
}

// Child tables before the rows they reference. Every shop-owned table is listed;
// account-deletion.database.test.ts fails if a new one is added but not erased.
const shopTables = [
  'expense_audit_logs', 'expenses', 'expense_categories',
  'sale_return_items', 'stock_movements', 'debt_entries', 'payments',
  'sale_returns', 'sale_items', 'sales', 'sale_counters',
  'inventory_balances', 'products', 'categories', 'customers',
  'subscription_events', 'shop_subscriptions', 'shop_memberships',
] as const

async function eraseShop(client: PoolClient, shopId: string) {
  const owners = await client.query<{ userId: string }>('SELECT "userId" FROM "shop_memberships" WHERE "shopId"=$1', [shopId])
  // Reversal entries point at the entries they reverse; unlink them so the
  // ledger can be removed in one statement.
  await client.query('UPDATE "debt_entries" SET "reversalOfId"=NULL WHERE "shopId"=$1', [shopId])
  for (const table of shopTables) await client.query(`DELETE FROM "${table}" WHERE "shopId"=$1`, [shopId])
  // Platform audit records stay, detached from the erased shop.
  await client.query('UPDATE "admin_audit_logs" SET "shopId"=NULL WHERE "shopId"=$1', [shopId])
  await client.query('DELETE FROM "shops" WHERE "id"=$1', [shopId])

  // Owners are anonymized rather than deleted: platform audit records may still
  // reference them. Their name, phone number and password are replaced and
  // every session is revoked.
  for (const { userId } of owners.rows) {
    const others = await client.query('SELECT 1 FROM "shop_memberships" WHERE "userId"=$1 LIMIT 1', [userId])
    if (others.rowCount) continue
    await client.query('DELETE FROM "refresh_sessions" WHERE "userId"=$1', [userId])
    await client.query(
      `UPDATE "users" SET "fullName"='Deleted user',"phoneNumber"=$2,"passwordHash"=$3,"isActive"=FALSE,
       "mustChangePassword"=FALSE,"tokenVersion"="tokenVersion"+1 WHERE "id"=$1 AND "platformRole"='OWNER'`,
      [userId, `deleted-${randomBytes(6).toString('hex')}`, await hashPassword(randomBytes(32).toString('base64url'))],
    )
  }
  return owners.rowCount ?? 0
}

/** Erases the shop named in a pending request, all of its data, and its owner's personal details. */
export async function completeRequest(requestId: string, adminId: string) {
  return withTransaction(async (client) => {
    const found = await client.query(`SELECT ${columns} FROM "account_deletion_requests" WHERE "id"=$1 FOR UPDATE`, [requestId])
    const request = found.rows[0] as DeletionRequest | undefined
    if (!request) throw notFound('Deletion request not found')
    if (request.status !== 'PENDING' || !request.shopId) throw new AppError(409, 'REQUEST_NOT_PENDING', 'This request is no longer pending')
    await client.query('SELECT 1 FROM "shops" WHERE "id"=$1 FOR UPDATE', [request.shopId])
    const shopId = request.shopId
    await client.query(`UPDATE "account_deletion_requests" SET "status"='COMPLETED',"resolvedAt"=CURRENT_TIMESTAMP,"resolvedByUserId"=$2 WHERE "id"=$1`, [requestId, adminId])
    const ownersAnonymized = await eraseShop(client, shopId)
    await client.query(
      `INSERT INTO "admin_audit_logs" ("actorUserId","shopId","action","entityType","entityId","metadata") VALUES ($1,NULL,'SHOP_DATA_ERASED','SHOP',$2,$3)`,
      [adminId, shopId, JSON.stringify({ requestId, shopName: request.shopNameSnapshot, ownersAnonymized })])
    return { ...request, shopId: null, status: 'COMPLETED' as const, ownersAnonymized }
  })
}
