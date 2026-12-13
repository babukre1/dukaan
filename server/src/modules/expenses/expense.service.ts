import { createHash } from 'node:crypto'
import type pg from 'pg'
import { db, withTransaction } from '../../config/database.js'
import { AppError, notFound } from '../../shared/app-error.js'

export type ExpenseInput = {
  categoryId: string; amount: string; description: string; expenseDate: string
  paymentMethod: string; reference?: string | null | undefined; notes?: string | null | undefined
}
export type Filters = {
  search?: string | undefined; categoryId?: string | undefined; paymentMethod?: string | undefined
  from?: string | undefined; to?: string | undefined; status?: string | undefined
}
type Executor = Pick<pg.PoolClient, 'query'>
const columns = 'e.*,e."expenseDate"::text AS "expenseDate",c.name AS "categoryName",u."fullName" AS "recordedBy"'
const joins = 'FROM expenses e JOIN expense_categories c ON (c.id,c."shopId")=(e."categoryId",e."shopId") JOIN users u ON u.id=e."createdByUserId"'
const conflict = (message: string) => new AppError(409, 'CONFLICT', message)

export async function categories(shopId: string) {
  return (await db.query('SELECT id,name,code,"isActive" FROM expense_categories WHERE "shopId"=$1 AND "isActive" ORDER BY name', [shopId])).rows
}

export async function saveCategory(shopId: string, name: string, id?: string) {
  const result = id
    ? await db.query('UPDATE expense_categories SET name=$3,"updatedAt"=now() WHERE "shopId"=$1 AND id=$2 AND "isActive" RETURNING id,name,code,"isActive"', [shopId,id,name])
    : await db.query('INSERT INTO expense_categories ("shopId",name) VALUES ($1,$2) RETURNING id,name,code,"isActive"', [shopId,name])
  if (!result.rowCount) throw notFound('Expense category not found')
  return result.rows[0]
}

export async function archiveCategory(shopId: string, id: string) {
  const result = await db.query('UPDATE expense_categories SET "isActive"=false,"updatedAt"=now() WHERE "shopId"=$1 AND id=$2 RETURNING id', [shopId,id])
  if (!result.rowCount) throw notFound('Expense category not found')
  return result.rows[0]
}

function where(shopId: string, filters: Filters) {
  const values: unknown[] = [shopId]
  const clauses = ['e."shopId"=$1']
  const add = (condition: string, value?: string) => {
    if (value !== undefined && value !== '') {
      values.push(value)
      clauses.push(condition.replace('?', '$' + values.length))
    }
  }
  add('strpos(lower(e.description),lower(?))>0', filters.search)
  add('e."categoryId"=?', filters.categoryId)
  add('e."paymentMethod"=?', filters.paymentMethod)
  add('e."expenseDate">=?', filters.from)
  add('e."expenseDate"<=?', filters.to)
  if (filters.status !== 'ALL') add('e.status=?', filters.status ?? 'ACTIVE')
  return { clause: clauses.join(' AND '), values }
}

export async function listExpenses(shopId: string, filters: Filters & {page: number; limit: number}) {
  const { clause, values } = where(shopId, filters)
  const { page, limit } = filters
  const [items, count] = await Promise.all([
    db.query(`SELECT ${columns} ${joins} WHERE ${clause} ORDER BY e."expenseDate" DESC,e.id DESC LIMIT $${values.length+1} OFFSET $${values.length+2}`, [...values,limit,(page-1)*limit]),
    db.query(`SELECT count(*)::int AS total FROM expenses e WHERE ${clause}`, values),
  ])
  const total: number = count.rows[0].total
  return { items: items.rows, pagination: { page, limit, total, pages: Math.ceil(total/limit) } }
}

export async function getExpense(shopId: string, id: string, client: Executor = db, lock = false) {
  const result = await client.query(`SELECT ${columns} ${joins} WHERE e."shopId"=$1 AND e.id=$2 ${lock ? 'FOR UPDATE OF e' : ''}`, [shopId,id])
  if (!result.rowCount) throw notFound('Expense not found')
  return result.rows[0]
}

export async function history(shopId: string, id: string) {
  await getExpense(shopId,id)
  return (await db.query(`SELECT a.id,a.action,a."previousValues",a."newValues",a.reason,a."createdAt",u."fullName" AS "performedBy"
    FROM expense_audit_logs a JOIN users u ON u.id=a."performedByUserId"
    WHERE a."shopId"=$1 AND a."expenseId"=$2 ORDER BY a."createdAt" DESC,a.id DESC`, [shopId,id])).rows
}

function snapshot(expense: Record<string, unknown>) {
  const fields = ['categoryId','categoryName','amount','currencyCode','description','expenseDate','paymentMethod','reference','notes','status','version','voidReason']
  return Object.fromEntries(fields.map(field => [field,expense[field]]))
}

type Action = 'CREATED' | 'UPDATED' | 'VOIDED'
async function audit(client: Executor, shopId: string, userId: string, action: Action, after: Record<string, unknown>,
  before?: Record<string, unknown>, reason?: string, key?: string, hash?: string) {
  await client.query(`INSERT INTO expense_audit_logs
    ("shopId","expenseId",action,"previousValues","newValues",reason,"performedByUserId","operationKey","payloadHash")
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [shopId,after.id,action,before ? snapshot(before) : null,snapshot(after),reason,userId,key,hash])
}

async function replay(client: Executor, shopId: string, action: Action, key: string, hash: string) {
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`expense:${shopId}:${action}:${key}`])
  const existing = (await client.query(`SELECT "expenseId","payloadHash" FROM expense_audit_logs
    WHERE "shopId"=$1 AND action=$2 AND "operationKey"=$3`, [shopId,action,key])).rows[0]
  if (existing && existing.payloadHash !== hash) throw conflict('That idempotency key was already used with different data')
  return existing ? getExpense(shopId,existing.expenseId,client) : undefined
}

async function requireCategory(client: Executor, shopId: string, id: string) {
  const result = await client.query('SELECT id FROM expense_categories WHERE "shopId"=$1 AND id=$2 AND "isActive" FOR SHARE', [shopId,id])
  if (!result.rowCount) throw new AppError(400,'INVALID_EXPENSE_CATEGORY','Select an active expense category')
}
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const fields = (input: ExpenseInput) => [input.categoryId,input.amount,input.description,input.expenseDate,input.paymentMethod,input.reference ?? null,input.notes ?? null]

export function createExpense(shopId: string, userId: string, input: ExpenseInput, key: string) {
  const hash = digest(fields(input))
  return withTransaction(async client => {
    const previous = await replay(client,shopId,'CREATED',key,hash)
    if (previous) return previous
    await requireCategory(client,shopId,input.categoryId)
    const result = await client.query(`INSERT INTO expenses ("categoryId",amount,description,"expenseDate","paymentMethod",reference,notes,"shopId","currencyCode","createdByUserId")
      SELECT $1,$2,$3,$4,$5,$6,$7,id,"currencyCode",$9 FROM shops WHERE id=$8 RETURNING id`, [...fields(input),shopId,userId])
    const expense = await getExpense(shopId,result.rows[0].id,client)
    await audit(client,shopId,userId,'CREATED',expense,undefined,undefined,key,hash)
    return expense
  })
}

export function updateExpense(shopId: string, userId: string, id: string, input: Partial<ExpenseInput> & {version: number; reason?: string | undefined}) {
  return withTransaction(async client => {
    const before = await getExpense(shopId,id,client,true)
    if (before.status !== 'ACTIVE' || before.version !== input.version) throw conflict('Expense changed. Reload it before editing.')
    if (input.categoryId && input.categoryId !== before.categoryId) await requireCategory(client,shopId,input.categoryId)
    const merged = { ...before, ...input } as ExpenseInput
    await client.query(`UPDATE expenses SET "categoryId"=$1,amount=$2,description=$3,"expenseDate"=$4,"paymentMethod"=$5,
      reference=$6,notes=$7,version=version+1,"updatedAt"=now() WHERE "shopId"=$8 AND id=$9`, [...fields(merged),shopId,id])
    const after = await getExpense(shopId,id,client)
    await audit(client,shopId,userId,'UPDATED',after,before,input.reason)
    return after
  })
}

export function voidExpense(shopId: string, userId: string, id: string, reason: string, version: number, key: string) {
  const hash = digest([id,reason,version])
  return withTransaction(async client => {
    const previous = await replay(client,shopId,'VOIDED',key,hash)
    if (previous) return previous
    const before = await getExpense(shopId,id,client,true)
    if (before.status !== 'ACTIVE' || before.version !== version) throw conflict('Expense changed or has already been voided. Reload it.')
    await client.query(`UPDATE expenses SET status='VOIDED',"voidedAt"=now(),"voidedByUserId"=$3,"voidReason"=$4,
      version=version+1,"updatedAt"=now() WHERE "shopId"=$1 AND id=$2`, [shopId,id,userId,reason])
    const after = await getExpense(shopId,id,client)
    await audit(client,shopId,userId,'VOIDED',after,before,reason,key,hash)
    return after
  })
}

export async function breakdown(shopId: string, filters: Filters) {
  const { clause, values } = where(shopId,{...filters,status:'ACTIVE'})
  return (await db.query(`SELECT c.id,c.name,e."currencyCode",sum(e.amount)::text AS total,count(*)::int AS count
    FROM expenses e JOIN expense_categories c ON (c.id,c."shopId")=(e."categoryId",e."shopId")
    WHERE ${clause} GROUP BY c.id,c.name,e."currencyCode" ORDER BY sum(e.amount) DESC`,values)).rows
}

export async function summary(shopId: string, filters: Filters) {
  const { clause, values } = where(shopId,{...filters,status:'ACTIVE'})
  const calendar = "timezone('Africa/Mogadishu',now())::date"
  const [totals, periods, byCategory, recent] = await Promise.all([
    db.query(`SELECT e."currencyCode",sum(amount)::text AS total,count(*)::int AS count FROM expenses e WHERE ${clause} GROUP BY e."currencyCode"`,values),
    db.query(`WITH calendar AS (SELECT ${calendar} AS today)
      SELECT "currencyCode",coalesce(sum(amount) FILTER (WHERE "expenseDate"=today),0)::text AS today,
        coalesce(sum(amount) FILTER (WHERE "expenseDate">=date_trunc('week',today)::date),0)::text AS week,
        coalesce(sum(amount) FILTER (WHERE "expenseDate">=date_trunc('month',today)::date),0)::text AS month
      FROM expenses CROSS JOIN calendar WHERE "shopId"=$1 AND status='ACTIVE'
      AND "expenseDate" BETWEEN least(date_trunc('week',today),date_trunc('month',today))::date AND today GROUP BY "currencyCode"`,[shopId]),
    breakdown(shopId,filters),
    listExpenses(shopId,{...filters,status:'ACTIVE',page:1,limit:5}),
  ])
  return { totals: totals.rows, periods: periods.rows, byCategory, recent: recent.items }
}

