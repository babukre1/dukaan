import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID, randomInt } from 'node:crypto'
import jwt from 'jsonwebtoken'

const url = process.env.TEST_DATABASE_URL
test('expenses preserve audit history, isolate shops and exclude voids from totals', { skip: !url }, async () => {
  process.env.DATABASE_URL = url
  process.env.NODE_ENV = 'test'
  const service = await import('./expense.service.js')
  const { db } = await import('../../config/database.js')
  const shopA = randomUUID(), shopB = randomUUID(), owner = randomUUID()
  const plan = randomUUID()
  const phone = () => '+25261' + randomInt(1_000_000,9_999_999)
  try {
    await db.query('INSERT INTO users (id,"fullName","phoneNumber","passwordHash","platformRole") VALUES ($1,$2,$3,$4,$5)',[owner,'Expense tester',phone(),'unused','OWNER'])
    for (const id of [shopA,shopB]) await db.query('INSERT INTO shops (id,name,"phoneNumber") VALUES ($1,$2,$3)',[id,'Expense test shop',phone()])
    assert.equal((await service.categories(shopA)).length,10)
    await db.query('SELECT seed_expense_categories($1)',[shopA])
    assert.equal((await service.categories(shopA)).length,10)
    const category = await service.saveCategory(shopA,'Permits')
    await assert.rejects(service.saveCategory(shopA,' permits '),{code:'23505'})
    await service.saveCategory(shopA,'Business permits',category.id)
    const input = {categoryId:category.id,amount:'25.25',description:'Annual permit',expenseDate:'2026-12-08',paymentMethod:'CASH'}
    await assert.rejects(service.createExpense(shopB,owner,input,'foreign'),{code:'INVALID_EXPENSE_CATEGORY'})
    const [created,retry] = await Promise.all([service.createExpense(shopA,owner,input,'create'),service.createExpense(shopA,owner,input,'create')])
    assert.equal(created.id,retry.id)
    await assert.rejects(service.createExpense(shopA,owner,{...input,amount:'30'},'create'),{code:'CONFLICT'})
    await assert.rejects(service.getExpense(shopB,created.id))
    await assert.rejects(service.history(shopB,created.id))
    await assert.rejects(service.updateExpense(shopB,owner,created.id,{amount:'1',version:1}))
    await assert.rejects(service.voidExpense(shopB,owner,created.id,'wrong shop',1,'void'))
    const updated = await service.updateExpense(shopA,owner,created.id,{amount:'30.37',version:1})
    await assert.rejects(service.updateExpense(shopA,randomUUID(),created.id,{amount:'50',version:2}),{code:'23503'})
    assert.equal((await service.getExpense(shopA,created.id)).amount,'30.37')
    await assert.rejects(service.updateExpense(shopA,owner,created.id,{amount:'10',version:1}),{code:'CONFLICT'})
    await service.archiveCategory(shopA,category.id)
    assert.equal((await service.getExpense(shopA,created.id)).categoryName,'Business permits')
    await assert.rejects(service.createExpense(shopA,owner,input,'archived'),{code:'INVALID_EXPENSE_CATEGORY'})
    assert.equal((await service.breakdown(shopA,{from:'2026-12-08',to:'2026-12-08'}))[0].total,'30.37')
    assert.equal((await service.breakdown(shopB,{})).length,0)
    await service.voidExpense(shopA,owner,updated.id,'Duplicate receipt',2,'void')
    await service.voidExpense(shopA,owner,updated.id,'Duplicate receipt',2,'void')
    assert.equal((await service.listExpenses(shopA,{page:1,limit:20})).items.length,0)
    assert.equal((await service.breakdown(shopA,{})).length,0)
    const audit = await service.history(shopA,created.id)
    assert.equal(audit.length,3)
    assert.equal(audit.find(row => row.action === 'UPDATED').previousValues.amount,'25.25')
    assert.equal(audit.find(row => row.action === 'VOIDED').newValues.amount,'30.37')
    assert.equal((await service.summary(shopA,{})).totals.length,0)

    // Exercise middleware through the real Express app and the same migrated database.
    const { app } = await import('../../app.js')
    const { env } = await import('../../config/env.js')
    await db.query('INSERT INTO shop_memberships ("shopId","userId") VALUES ($1,$2)',[shopA,owner])
    await db.query(`INSERT INTO subscription_plans (id,code,name,type,"durationUnit","durationCount",price)
      VALUES ($1,$2,'Expense test plan','PAID','MONTH',1,0)`,[plan,plan])
    await db.query(`INSERT INTO shop_subscriptions ("shopId","planId","startsAt","expiresAt","snapshotPlanCode","snapshotPrice","currencyCode")
      VALUES ($1,$2,now()-interval '1 day',now()+interval '1 day',$3,0,'USD')`,[shopA,plan,plan])
    const server = app.listen(0,'127.0.0.1')
    try {
      await new Promise<void>((resolve,reject) => server.once('listening',resolve).once('error',reject))
      const address = server.address()
      assert.ok(address && typeof address !== 'string')
      const endpoint = `http://127.0.0.1:${address.port}/api/v1/expenses`
      const token = jwt.sign({sub:owner,role:'OWNER',version:0},env.ACCESS_TOKEN_SECRET)
      const headers = {Authorization:`Bearer ${token}`,'Content-Type':'application/json','Idempotency-Key':'http-create'}
      const post = (body:object) => fetch(endpoint,{method:'POST',headers,body:JSON.stringify(body)})
      assert.equal((await fetch(endpoint)).status,401)
      const httpInput = {...input,categoryId:(await service.categories(shopA))[0].id}
      for (const invalid of [{amount:'0'},{amount:'-5'},{expenseDate:'2026-02-30'},{paymentMethod:'WIRE'},{description:'   '}]) {
        assert.equal((await post({...httpInput,...invalid})).status,400)
      }
      assert.equal((await post(httpInput)).status,201)
      await db.query(`UPDATE shop_subscriptions SET "startsAt"=now()-interval '2 day',"expiresAt"=now()-interval '1 day' WHERE "shopId"=$1`,[shopA])
      assert.equal((await fetch(endpoint,{headers})).status,200)
      assert.equal((await post(httpInput)).status,403)
      await db.query(`UPDATE shop_subscriptions SET status='CANCELLED' WHERE "shopId"=$1`,[shopA])
      assert.equal((await post(httpInput)).status,403)
      await db.query(`UPDATE shops SET "accountStatus"='SUSPENDED' WHERE id=$1`,[shopA])
      assert.equal((await fetch(endpoint,{headers})).status,403)
    } finally { await new Promise<void>(resolve => server.close(() => resolve())) }
  } finally {
    await db.query('DELETE FROM shop_subscriptions WHERE "shopId"=$1',[shopA])
    await db.query('DELETE FROM subscription_plans WHERE id=$1',[plan])
    await db.query('DELETE FROM shop_memberships WHERE "shopId"=$1',[shopA])
    for (const table of ['expense_audit_logs','expenses','expense_categories']) await db.query(`DELETE FROM ${table} WHERE "shopId"=ANY($1::uuid[])`,[[shopA,shopB]])
    await db.query('DELETE FROM shops WHERE id=ANY($1::uuid[])',[[shopA,shopB]])
    await db.query('DELETE FROM users WHERE id=$1',[owner])
    await db.end()
  }
})

