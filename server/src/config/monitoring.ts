// Load server/.env before reading SENTRY_DSN: this module runs before env.ts.
import 'dotenv/config'
import * as Sentry from '@sentry/node'

// Error reporting. Inactive until SENTRY_DSN is set (see README → Monitoring).
// Imported first by app.ts so it initializes before anything else runs.
const dsn = process.env.SENTRY_DSN
export const monitoringEnabled = Boolean(dsn)

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
    // Vercel sets the deployed commit, so each issue links to the release that caused it.
    ...(process.env.VERCEL_GIT_COMMIT_SHA ? { release: process.env.VERCEL_GIT_COMMIT_SHA } : {}),
    // Every trace locally; 10% of requests in production.
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    integrations: [
      // Warnings and errors written through pino become searchable Sentry logs.
      // Request headers are redacted in app.ts before pino serializes them.
      Sentry.pinoIntegration({ log: { levels: ['warn', 'error', 'fatal'] } }),
      // errorHandler reports unhandled errors itself and flushes before replying,
      // which serverless needs; skip Express's own capture to avoid duplicates.
      Sentry.expressIntegration({ shouldHandleError: () => false }),
    ],
    // Request bodies, headers, query strings, SQL parameters and local variables
    // may hold passwords, tokens or customer data: collect none of them.
    dataCollection: {
      userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false,
      databaseQueryData: false, stackFrameVariables: false,
    },
  })
}

/**
 * Reports an unexpected server error and waits briefly for delivery: a
 * serverless instance can be frozen as soon as the response is sent.
 */
export async function reportError(error: unknown, context: Record<string, unknown>) {
  if (!dsn) return
  Sentry.captureException(error, { extra: context })
  await Sentry.flush(2000).catch(() => undefined)
}
