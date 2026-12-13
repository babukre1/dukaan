import { Router, type Request } from 'express'
import { z } from 'zod'
import { authenticate, requireOwner, requireShopAccess } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { AppError } from '../../shared/app-error.js'
import { asyncHandler } from '../../shared/async-handler.js'
import { success } from '../../shared/response.js'
import * as service from './expense.service.js'

const router = Router()
const owner = [authenticate, requireOwner]
const read = [...owner, requireShopAccess('read')]
const write = [...owner, requireShopAccess('write')]
const id = z.object({ id: z.uuid() })
const category = z.strictObject({ name: z.string().trim().min(1).max(100) })
const method = z.enum(['CASH','MOBILE_MONEY','OTHER'])
const version = z.number().int().positive()
export const expenseInput = z.strictObject({
  categoryId: z.uuid(),
  amount: z.string().regex(/^\d{1,16}(\.\d{1,2})?$/).refine(value => /[1-9]/.test(value), 'Amount must be positive'),
  description: z.string().trim().min(1).max(250),
  expenseDate: z.iso.date(),
  paymentMethod: method,
  reference: z.string().trim().max(100).nullish(),
  notes: z.string().trim().max(1000).nullish(),
})
const filters = z.object({
  from: z.iso.date().optional(), to: z.iso.date().optional(), categoryId: z.uuid().optional(),
  search: z.string().trim().max(100).optional(), paymentMethod: method.optional(),
})
const range = (value: {from?: string | undefined; to?: string | undefined}) => !value.from || !value.to || value.from <= value.to
const query = filters.refine(range,'End date must be on or after the start date')
const list = filters.extend({
  status: z.enum(['ACTIVE','VOIDED','ALL']).default('ACTIVE'),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).refine(range,'End date must be on or after the start date')

const key = (req: Request) => {
  const value = req.get('Idempotency-Key')?.trim()
  if (!value || value.length > 120) throw new AppError(400,'IDEMPOTENCY_KEY_REQUIRED','A valid Idempotency-Key header is required')
  return value
}
const shop = (req: Request) => req.auth!.shopId!
const user = (req: Request) => req.auth!.userId
const record = (req: Request) => String(req.params.id)

router.get('/expense-categories', ...read, asyncHandler(async (req,res) => success(res,await service.categories(shop(req)))))
router.post('/expense-categories', ...write, validate(category), asyncHandler(async (req,res) => success(res,await service.saveCategory(shop(req),req.body.name),'Category created',201)))
router.patch('/expense-categories/:id', ...write, validate(id,'params'), validate(category), asyncHandler(async (req,res) => success(res,await service.saveCategory(shop(req),req.body.name,record(req)))))
router.delete('/expense-categories/:id', ...write, validate(id,'params'), asyncHandler(async (req,res) => success(res,await service.archiveCategory(shop(req),record(req)))))
router.get('/expenses', ...read, validate(list,'query'), asyncHandler(async (req,res) => success(res,await service.listExpenses(shop(req),req.query as unknown as z.infer<typeof list>))))
router.post('/expenses', ...write, validate(expenseInput), asyncHandler(async (req,res) => success(res,await service.createExpense(shop(req),user(req),req.body,key(req)),'Expense recorded',201)))
router.get('/expenses/summary', ...read, validate(query,'query'), asyncHandler(async (req,res) => success(res,await service.summary(shop(req),req.query as z.infer<typeof query>))))
router.get('/expenses/by-category', ...read, validate(query,'query'), asyncHandler(async (req,res) => success(res,await service.breakdown(shop(req),req.query as z.infer<typeof query>))))
router.get('/expenses/:id', ...read, validate(id,'params'), asyncHandler(async (req,res) => success(res,await service.getExpense(shop(req),record(req)))))
router.patch('/expenses/:id', ...write, validate(id,'params'), validate(expenseInput.partial().extend({version,reason:z.string().trim().max(500).optional()})), asyncHandler(async (req,res) => success(res,await service.updateExpense(shop(req),user(req),record(req),req.body))))
router.post('/expenses/:id/void', ...write, validate(id,'params'), validate(z.strictObject({version,reason:z.string().trim().min(3).max(500)})), asyncHandler(async (req,res) => success(res,await service.voidExpense(shop(req),user(req),record(req),req.body.reason,req.body.version,key(req)))))
router.get('/expenses/:id/history', ...read, validate(id,'params'), asyncHandler(async (req,res) => success(res,await service.history(shop(req),record(req)))))

export const expenseRouter = router

