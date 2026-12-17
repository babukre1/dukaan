import * as Sentry from '@sentry/react-native'
import { isRunningInExpoGo } from 'expo'

// Crash and error reporting. Inactive until EXPO_PUBLIC_SENTRY_DSN is set for
// the build (see README → Monitoring), so development and forks send nothing.
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN
export const monitoringEnabled = Boolean(dsn)

if (dsn) {
  const expoGo = isRunningInExpoGo()
  Sentry.init({
    dsn,
    environment: __DEV__ ? 'development' : 'production',
    // Owners' names, phone numbers and IP addresses stay out of reports, and
    // navigation traces carry route templates (/customer/[id]), not real IDs.
    sendDefaultPii: false,
    // Every trace while developing; 10% of app sessions in production.
    tracesSampleRate: __DEV__ ? 1.0 : 0.1,
    enableLogs: true,
    // Replays record 10% of sessions and every session with an error. All text,
    // images and icons are masked, so customer names, phone numbers and amounts
    // never appear in a recording. Replay needs a native build, not Expo Go.
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    integrations: [
      Sentry.expoRouterIntegration({ enableTimeToInitialDisplay: !expoGo }),
      Sentry.mobileReplayIntegration({ maskAllText: true, maskAllImages: true, maskAllVectors: true }),
    ],
    enableNativeFramesTracking: !expoGo,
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
