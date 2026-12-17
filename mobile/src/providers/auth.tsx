import * as SecureStore from 'expo-secure-store'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError, mobileApi, type CurrentUser, type MobileSession } from '@/lib/api'

const REFRESH_KEY = 'dukaanflow.refresh-token'
type AuthValue = {
  session: MobileSession | null; profile: CurrentUser | null; loading: boolean
  /** Startup could not reach the server; the saved login is kept for a retry. */
  offline: boolean
  restore(): Promise<void>
  login(phone: string, password: string): Promise<MobileSession>; logout(): Promise<void>; reloadProfile(): Promise<void>
}
const AuthContext = createContext<AuthValue | null>(null)

// No connection or a server outage must not log the owner out: only a refresh
// token the server actually rejects ends the saved session.
const isTransient = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500)

// Refresh tokens rotate on every use, so two renewals with the same token would
// trip the server's reuse detection and revoke the session. Startup and
// mid-session renewals therefore share one in-flight rotation.
let rotating: Promise<MobileSession> | null = null
function rotate(): Promise<MobileSession> {
  rotating ??= (async () => {
    const token = await SecureStore.getItemAsync(REFRESH_KEY)
    if (!token) throw new ApiError('Not signed in', 'UNAUTHORIZED', 401, 'POST', '/auth/refresh')
    const next = await mobileApi.refresh(token)
    await SecureStore.setItemAsync(REFRESH_KEY, next.refreshToken)
    mobileApi.setAccessToken(next.accessToken)
    return next
  })().finally(() => { rotating = null })
  return rotating
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<MobileSession | null>(null)
  const [profile, setProfile] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)

  const clear = useCallback(async () => {
    setSession(null); setProfile(null); mobileApi.setAccessToken('')
    await SecureStore.deleteItemAsync(REFRESH_KEY).catch(() => undefined)
  }, [])

  // Restores the saved login. State only changes once the attempt settles.
  const resume = useCallback(() => rotate()
    .then(async next => { setSession(next); setProfile(await mobileApi.me()) })
    .catch(async error => { if (isTransient(error)) setOffline(true); else await clear() })
    .finally(() => setLoading(false)), [clear])

  useEffect(() => { resume() }, [resume])
  const restore = useCallback(async () => { setLoading(true); setOffline(false); await resume() }, [resume])

  useEffect(() => {
    mobileApi.setSessionRenewer(async () => {
      try { setSession(await rotate()); return true }
      catch (error) { if (!isTransient(error)) await clear(); return false }
    })
    return () => mobileApi.setSessionRenewer(null)
  }, [clear])

  const login = useCallback(async (phone: string, password: string) => {
    const next = await mobileApi.login(phone, password)
    mobileApi.setAccessToken(next.accessToken)
    await SecureStore.setItemAsync(REFRESH_KEY, next.refreshToken)
    setSession(next); setOffline(false)
    setProfile(await mobileApi.me())
    return next
  }, [])

  const logout = useCallback(async () => {
    const token = await SecureStore.getItemAsync(REFRESH_KEY).catch(() => null)
    await clear()
    if (token) await mobileApi.logout(token).catch(() => undefined)
  }, [clear])

  const reloadProfile = useCallback(async () => { setProfile(await mobileApi.me()) }, [])
  const value = useMemo(() => ({ session, profile, loading, offline, restore, login, logout, reloadProfile }), [session, profile, loading, offline, restore, login, logout, reloadProfile])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('useAuth must be used inside AuthProvider'); return value }
