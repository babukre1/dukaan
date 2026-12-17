import assert from 'node:assert/strict'
import { randomUUID, randomInt } from 'node:crypto'
import test from 'node:test'

const url = process.env.TEST_DATABASE_URL

test('a completed deletion request erases every shop record and anonymizes the owner', { skip: !url }, async () => {
  process.env.DATABASE_URL = url
  process.env.NODE_ENV = 'test'
  const deletion = await import('./account-deletion.service.js')
  const sales = await import('../sales/sale.service.js')
  const customers = await import('../customers/customer.service.js')
  const inventory = await import('../inventory/inventory.service.js')
  const expenses = await import('../expenses/expense.service.js')
  const { hashPassword } = await import('../../shared/password.js')
  const { db } = await import('../../config/database.js')

  const phone = () => '+25261' + randomInt(1_000_000, 9_999_999)
  const owner = randomUUID(), admin = randomUUID(), shop = randomUUID(), keptShop = randomUUID(), plan = randomUUID()
  const ownerPhone = phone()
  const password = 'Correct-horse-9'
  await db.query(`INSERT INTO users (id,"fullName","phoneNumber","passwordHash","platformRole") VALUES ($1,'Erase Me',$2,$3,'OWNER'),($4,'Deletion Admin',$5,'unused','ADMIN')`,
    [owner, ownerPhone, await hashPassword(password), admin, phone()])
  await db.query(`INSERT INTO shops (id,name,"phoneNumber") VALUES ($1,'Erased shop',$2),($3,'Kept shop',$4)`, [shop, phone(), keptShop, phone()])
  await db.query(`INSERT INTO shop_memberships ("shopId","userId") VALUES ($1,$2)`, [shop, owner])
  await db.query(`INSERT INTO subscription_plans (id,code,name,type,"durationUnit","durationCount",price) VALUES ($1,$2,'Erase test','PAID','MONTH',1,1)`, [plan, `ERASE-${Date.now()}`])
  const sub = await db.query(`INSERT INTO shop_subscriptions ("shopId","planId","startsAt","expiresAt","snapshotPlanCode","snapshotPrice","currencyCode") VALUES ($1,$2,now(),now()+interval '1 month','ERASE',1,'USD') RETURNING id`, [shop, plan])
  await db.query(`INSERT INTO subscription_events ("shopId","subscriptionId","eventType","performedByUserId","newExpiresAt") VALUES ($1,$2,'ACTIVATED',$3,now()+interval '1 month')`, [shop, sub.rows[0].id, admin])
  await db.query(`INSERT INTO admin_audit_logs ("actorUserId","shopId",action,"entityType","entityId") VALUES ($1,$2,'SHOP_CREATED','SHOP',$3)`, [admin, shop, shop])
  await db.query(`INSERT INTO refresh_sessions ("userId","familyId","tokenHash","expiresAt") VALUES ($1,$2,$3,now()+interval '1 day')`, [owner, randomUUID(), 'e'.repeat(64)])

  try {
    // Fill the shop with one of everything: products, stock, customers, debt
    // and its reversal, payments, a credit sale, a return, and expenses.
    const category = (await db.query(`INSERT INTO categories ("shopId",name) VALUES ($1,'Drinks') RETURNING id`, [shop])).rows[0].id
    const product = await inventory.createProduct(shop, owner, { categoryId: category, name: 'Soda', unit: 'PIECE', sellingPrice: '2.00', minimumStock: '1', openingStock: '10' })
    await inventory.receiveStock(shop, product.id, owner, { quantity: '5' }, 'erase-receive')
    const customer = await customers.createCustomer(shop, owner, { fullName: 'Debt Customer', phoneNumber: phone() })
    await customers.addDebt(shop, customer.id, owner, { amount: '7.00' }, 'erase-debt')
    const debts = await db.query('SELECT id FROM debt_entries WHERE "customerId"=$1', [customer.id])
    await customers.reverseDebt(shop, debts.rows[0].id, owner, 'mistake')
    const sale = await sales.createSale(shop, owner, { customerId: customer.id, items: [{ productId: product.id, quantity: '3' }], paidAmount: '2.00', paymentMethod: 'CASH' }, 'erase-sale')
    await customers.receivePayment(shop, customer.id, owner, { amount: '1.00', method: 'CASH' }, 'erase-payment')
    const saleItem = (await db.query('SELECT id FROM sale_items WHERE "saleId"=$1', [sale.id])).rows[0].id
    await sales.createReturn(shop, sale.id, owner, { items: [{ saleItemId: saleItem, quantity: '1', restock: true }], debtReductionAmount: '2.00' }, 'erase-return')
    const expenseCategory = (await expenses.categories(shop))[0]!
    const expense = await expenses.createExpense(shop, owner, { categoryId: expenseCategory.id, amount: '5.00', description: 'Rent', expenseDate: '2026-12-01', paymentMethod: 'CASH' }, 'erase-expense')
    await expenses.voidExpense(shop, owner, expense.id, 'duplicate', expense.version, 'erase-void')

    // Every table with a shopId column now holds rows for this shop.
    const shopTables = (await db.query(`SELECT table_name FROM information_schema.columns WHERE column_name='shopId' AND table_schema='public' AND table_name<>'account_deletion_requests'`)).rows.map(r => r.table_name as string)
    const rowsFor = async (id: string) => Object.fromEntries(await Promise.all(shopTables.map(async t => [t, (await db.query(`SELECT COUNT(*)::int c FROM "${t}" WHERE "shopId"=$1`, [id])).rows[0].c as number])))
    const before = await rowsFor(shop)
    assert.ok(Object.values(before).filter(c => Number(c) > 0).length >= 18, `expected a fully populated shop, got ${JSON.stringify(before)}`)

    // The owner must confirm with the right password; repeats return the same request.
    await assert.rejects(deletion.requestDeletion(shop, owner, { password: 'wrong' }), { code: 'INVALID_CREDENTIALS' })
    const [first, second] = await Promise.all([
      deletion.requestDeletion(shop, owner, { password, reason: 'Closing the shop' }),
      deletion.requestDeletion(shop, owner, { password }),
    ])
    assert.equal(first.id, second.id)
    assert.equal((await deletion.pendingRequest(shop))?.id, first.id)

    // Cancelling and asking again works.
    await deletion.cancelRequest(shop)
    assert.equal(await deletion.pendingRequest(shop), null)
    const request = await deletion.requestDeletion(shop, owner, { password })
    const listed = await deletion.listRequests({ status: 'PENDING', page: 1, limit: 100 })
    assert.ok(listed.items.some(r => r.id === request.id && r.ownerName === 'Erase Me'))

    const done = await deletion.completeRequest(request.id, admin)
    assert.equal(done.status, 'COMPLETED')
    await assert.rejects(deletion.completeRequest(request.id, admin), { code: 'REQUEST_NOT_PENDING' })

    const after = await rowsFor(shop)
    assert.deepEqual(Object.entries(after).filter(([, c]) => Number(c) > 0), [], 'no shop rows may remain')
    assert.equal((await db.query('SELECT 1 FROM shops WHERE id=$1', [shop])).rowCount, 0)
    assert.equal((await db.query('SELECT 1 FROM shops WHERE id=$1', [keptShop])).rowCount, 1, 'other shops are untouched')

    const user = (await db.query('SELECT "fullName","phoneNumber","isActive" FROM users WHERE id=$1', [owner])).rows[0]
    assert.equal(user.fullName, 'Deleted user')
    assert.notEqual(user.phoneNumber, ownerPhone)
    assert.equal(user.isActive, false)
    assert.equal((await db.query('SELECT 1 FROM refresh_sessions WHERE "userId"=$1', [owner])).rowCount, 0)

    const record = (await db.query('SELECT "shopId",status,"shopNameSnapshot" FROM account_deletion_requests WHERE id=$1', [request.id])).rows[0]
    assert.deepEqual(record, { shopId: null, status: 'COMPLETED', shopNameSnapshot: 'Erased shop' })
    const audit = await db.query(`SELECT 1 FROM admin_audit_logs WHERE action='SHOP_DATA_ERASED' AND "entityId"=$1`, [shop])
    assert.equal(audit.rowCount, 1)
  } finally {
    await db.query('DELETE FROM account_deletion_requests WHERE "requestedByUserId"=$1 OR "shopId"=$2', [owner, shop]).catch(() => undefined)
    await db.query('DELETE FROM admin_audit_logs WHERE "actorUserId"=$1', [admin]).catch(() => undefined)
    await db.query('DELETE FROM subscription_events WHERE "shopId"=$1', [shop]).catch(() => undefined)
    await db.query('DELETE FROM shop_subscriptions WHERE "shopId"=$1', [shop]).catch(() => undefined)
    await db.query('DELETE FROM subscription_plans WHERE id=$1', [plan]).catch(() => undefined)
    await db.query('DELETE FROM expense_categories WHERE "shopId"=$1', [keptShop]).catch(() => undefined)
    await db.query('DELETE FROM shops WHERE id=$1', [keptShop]).catch(() => undefined)
    await db.query('DELETE FROM users WHERE id=ANY($1)', [[owner, admin]]).catch(() => undefined)
    await db.end()
  }
})
