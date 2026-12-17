import './config/monitoring.js'
import cors from 'cors'
import express from 'express'
import type { RequestHandler } from 'express'
import helmetModule from 'helmet'
import { pinoHttp } from 'pino-http'
import { corsOrigins } from './config/env.js'
import { errorHandler, notFound } from './middleware/error-handler.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { shopRouter } from './modules/shops/shop.routes.js'
import { subscriptionRouter } from './modules/subscriptions/subscription.routes.js'
import { customerRouter } from './modules/customers/customer.routes.js'
import { inventoryRouter } from './modules/inventory/inventory.routes.js'
import { saleRouter } from './modules/sales/sale.routes.js'
import { expenseRouter } from './modules/expenses/expense.routes.js'
import { adminDeletionRouter, ownerDeletionRouter } from './modules/account-deletion/account-deletion.routes.js'
import { accessTestRouter } from './routes/access-test.route.js'
import { healthRouter } from './routes/health.route.js'

export const app = express()
// Helmet's runtime default export is callable, but its CommonJS declaration can
// be interpreted as a module namespace by TypeScript on Vercel's Linux builder.
const createHelmet = helmetModule as unknown as () => RequestHandler

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(createHelmet())
app.use(cors({ origin: (origin, callback) => !origin || corsOrigins.includes(origin) ? callback(null, true) : callback(new Error('Origin is not allowed')), credentials: true }))
// Never write tokens or cookies to logs (Vercel's or Sentry's).
app.use(pinoHttp({ redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'] }))
app.use(express.json({limit:'1mb'}))
app.use('/api/v1/health',healthRouter)
app.use('/api/v1/auth', authRouter)
app.use('/api/v1/admin', shopRouter)
app.use('/api/v1/admin', adminDeletionRouter)
app.use('/api/v1', ownerDeletionRouter)
app.use('/api/v1', expenseRouter)
app.use('/api/v1', subscriptionRouter)
app.use('/api/v1', customerRouter)
app.use('/api/v1', inventoryRouter)
app.use('/api/v1', saleRouter)
app.use('/api/v1/shop/access-test', accessTestRouter)
app.use(notFound)
app.use(errorHandler)

// Vercel detects and deploys this Express application as one serverless function.
// Local development continues to use src/local-server.ts, which owns app.listen().
export default app
