import * as Sentry from '@sentry/node'

// Error reporting. Inactive until SENTRY_DSN is set (see README → Monitoring).
// Imported first by app.ts so it initializes before anything else runs.
const dsn = process.env.SENTRY_DSN
export const monitoringEnabled = Boolean(dsn)

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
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
