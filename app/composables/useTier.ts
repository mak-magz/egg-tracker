// Operational tier management (Feature 08, Offline-first).
// Free tier is the default: zero authentication required, 100% local OPFS SQLite execution, zero network API calls.
// Premium tier is activated when the user explicitly upgrades or logs in to enable cloud sync.
import { getApps } from 'firebase/app'
import { signOut as firebaseSignOut, getAuth } from 'firebase/auth'

export type UserTier = 'free' | 'premium'

export const TIER_COOKIE_NAME = 'tamago_tier'

const TERMINAL_AUTH_ERROR_CODES = new Set([
  'INVALID_REFRESH_TOKEN',
  'auth/invalid-refresh-token',
  'auth/user-token-expired',
  'auth/user-not-found',
  'auth/user-disabled',
  'auth/invalid-user-token',
])

export function isTerminalAuthError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { code?: unknown, message?: unknown }
  const code = typeof e.code === 'string' ? e.code : ''
  const message = typeof e.message === 'string' ? e.message : ''
  if (TERMINAL_AUTH_ERROR_CODES.has(code)) return true
  for (const terminalCode of TERMINAL_AUTH_ERROR_CODES) {
    if (message.includes(terminalCode)) return true
  }
  return false
}

export function isNetworkAuthError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { code?: unknown, message?: unknown }
  return e.code === 'auth/network-request-failed'
    || (typeof e.message === 'string' && e.message.includes('auth/network-request-failed'))
}

type SessionExpiredHandler = () => Promise<void> | void
let sessionExpiredHandler: SessionExpiredHandler | null = null
let terminalHandlingInFlight = false

export function registerSessionExpiredHandler(handler: SessionExpiredHandler | null) {
  sessionExpiredHandler = handler
}

async function clearSessionCookieFallback() {
  if (typeof globalThis.$fetch === 'function') {
    try {
      await globalThis.$fetch('/api/__session', { method: 'POST', body: { token: null } })
      return
    }
    catch {
      // Fall back to clearing cookie directly if unreachable
    }
  }
  if (typeof document !== 'undefined') {
    document.cookie = '__session=; Max-Age=0; path=/; SameSite=Lax'
  }
}

export function useTier() {
  const tierCookie = useCookie<UserTier>(TIER_COOKIE_NAME, {
    default: () => 'free',
    maxAge: 60 * 60 * 24 * 400,
    sameSite: 'lax',
    path: '/',
    secure: !import.meta.dev,
  })

  const isFree = computed(() => tierCookie.value !== 'premium')
  const isPremium = computed(() => tierCookie.value === 'premium')

  /**
   * Retrieves the Firebase ID token IF AND ONLY IF the user has an active Firebase Auth session.
   * Obtains the Auth instance directly from Firebase App SDK to avoid Vue inject() warnings
   * when invoked from background timers / SyncEngine outside setup() context.
   */
  async function getAuthToken(opts?: { handleExpiryNavigation?: boolean }): Promise<string | null> {
    const isClient = Boolean(import.meta.client) || (!import.meta.server && typeof window !== 'undefined')
    if (!isClient || isFree.value) return null

    let auth = null
    try {
      const apps = getApps()
      if (apps.length > 0) auth = getAuth(apps[0])
    }
    catch {
      // Firebase app not yet initialized
    }
    if (!auth) {
      try {
        auth = useFirebaseAuth()
      }
      catch {
        // Vue setup context unavailable
      }
    }

    if (auth && !auth.currentUser && typeof (auth as { authStateReady?: () => Promise<void> }).authStateReady === 'function') {
      try {
        await (auth as { authStateReady: () => Promise<void> }).authStateReady()
      }
      catch {
        // Proceed with null token if auth initialization fails
      }
    }

    if (auth?.currentUser) {
      try {
        return await auth.currentUser.getIdToken()
      }
      catch (err) {
        if (isNetworkAuthError(err)) {
          return null
        }

        if (isTerminalAuthError(err)) {
          // Revert tier first so onAuthStateChanged listeners don't race while signing out
          revertToFree()
          try {
            await firebaseSignOut(auth)
          }
          catch {
            // Best-effort cleanup of stale Firebase IndexedDB user
          }

          if (opts?.handleExpiryNavigation !== false && sessionExpiredHandler && !terminalHandlingInFlight) {
            terminalHandlingInFlight = true
            try {
              await sessionExpiredHandler()
            }
            catch {
              await clearSessionCookieFallback()
            }
            finally {
              terminalHandlingInFlight = false
            }
          }
          else {
            await clearSessionCookieFallback()
          }
          return null
        }

        return null
      }
    }
    return null
  }

  function upgradeToPremium() {
    tierCookie.value = 'premium'
  }

  function revertToFree() {
    tierCookie.value = 'free'
  }

  return {
    tier: readonly(tierCookie),
    isFree,
    isPremium,
    getAuthToken,
    upgradeToPremium,
    revertToFree,
  }
}
