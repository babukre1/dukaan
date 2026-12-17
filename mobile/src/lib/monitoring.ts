import * as Sentry from '@sentry/react-native'

// Crash and error reporting. Inactive until EXPO_PUBLIC_SENTRY_DSN is set for
// the build (see README → Monitoring), so development and forks send nothing.
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN
export const monitoringEnabled = Boolean(dsn)

if (dsn) {
  Sentry.init({
    dsn,
    environment: __DEV__ ? 'development' : 'production',
    // Owners' names, phone numbers and IP addresses stay out of reports.
    sendDefaultPii: false,
  })
}

/** Records an unexpected error. A no-op when monitoring is not configured. */
export function captureError(error: unknown, context?: Record<string, unknown>) {
  if (!dsn) return
  Sentry.captureException(error, context ? { extra: context } : undefined)
}

/** Wraps the root component so render crashes are reported. */
export function withMonitoring<P extends Record<string, unknown>>(component: React.ComponentType<P>) {
  return dsn ? Sentry.wrap(component) : component
}
