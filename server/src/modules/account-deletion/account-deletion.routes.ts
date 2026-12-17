import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireAdmin, requireOwner } from '../../middleware/auth.js'
import { rateLimit } from '../../middleware/rate-limit.js'
import { validate } from '../../middleware/validate.js'
import { asyncHandler } from '../../shared/async-handler.js'
import { success } from '../../shared/response.js'
import * as service from './account-deletion.service.js'

// Middleware is applied per route, not with router.use(): these routers are
// mounted beside others on shared prefixes and must not intercept their paths.
const owner = [authenticate, requireOwner]
const admin = [authenticate, requireAdmin]
const requestSchema = z.object({ password: z.string().min(1).max(200), reason: z.string().max(500).optional() })
const listSchema = z.object({
  status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']).optional(),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
})
const idParams = z.object({ id: z.string().uuid() })

/** Owner endpoints, mounted at /api/v1. Suspended or unpaid shops can still ask to be erased. */
export const ownerDeletionRouter = Router()
ownerDeletionRouter.get('/shop/deletion-request', ...owner, asyncHandler(async (request, response) =>
  success(response, await service.pendingRequest(request.auth!.shopId!))))
ownerDeletionRouter.post('/shop/deletion-request', rateLimit({ name: 'deletion-request', windowMs: 15 * 60_000, max: 10 }), ...owner, validate(requestSchema),
  asyncHandler(async (request, response) =>
    success(response, await service.requestDeletion(request.auth!.shopId!, request.auth!.userId, request.body), 'Deletion requested', 201)))
ownerDeletionRouter.delete('/shop/deletion-request', ...owner, asyncHandler(async (request, response) =>
  success(response, await service.cancelRequest(request.auth!.shopId!), 'Deletion request cancelled')))

/** Admin endpoints, mounted at /api/v1/admin. */
export const adminDeletionRouter = Router()
adminDeletionRouter.get('/deletion-requests', ...admin, validate(listSchema, 'query'), asyncHandler(async (request, response) =>
  success(response, await service.listRequests(request.query as unknown as z.infer<typeof listSchema>))))
adminDeletionRouter.post('/deletion-requests/:id/complete', ...admin, validate(idParams, 'params'), asyncHandler(async (request, response) =>
  success(response, await service.completeRequest(String(request.params.id), request.auth!.userId), 'Shop data erased')))
