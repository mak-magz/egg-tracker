// The signed-in user's email + farm, from GET /api/me (§3.4, §3.8). Fetched once per app load
// (SSR forwards cookies via useRequestFetch) and kept in useState, so it's in the SSR payload and
// the shell never renders without it.
// In Feature 08 (Offline-first), unauthenticated visitors load their local farm from local SQLite WASM.
import { getApps } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import type { FarmSize, MeResponse } from '#shared/types/api'
import { isNetworkError } from '~/utils/auth-errors'
import { localWorker } from '../local/client'
import { localRouter } from '../local/router'
import { useTier } from './useTier'

export type MeStatus = 'idle' | 'loading' | 'ready' | 'error'
/** What `ensure()` found. `unauthenticated` = /api/me said 401 (session missing, invalid or revoked). */
export type MeEnsureResult = 'ready' | 'unauthenticated' | 'error'

// Deduplicates concurrent ensure() calls per app instance (per request on the server).
const inflight = new WeakMap<object, Promise<MeEnsureResult>>()

function getHttpStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null
  const e = err as { statusCode?: unknown, status?: unknown, response?: { status?: unknown } }
  const code = e.statusCode ?? e.status ?? e.response?.status
  return typeof code === 'number' ? code : null
}

function getCurrentFirebaseUid(): string | null {
  try {
    const apps = getApps()
    if (apps.length > 0) {
      const auth = getAuth(apps[0])
      return auth?.currentUser?.uid ?? null
    }
  }
  catch {
    // Ignore Firebase app lookup errors
  }
  try {
    const auth = useFirebaseAuth()
    return auth?.currentUser?.uid ?? null
  }
  catch {
    return null
  }
}

export function useMe() {
  const nuxtApp = useNuxtApp()
  const requestFetch = useRequestFetch()
  const me = useState<MeResponse | null>('me', () => null)
  const status = useState<MeStatus>('me:status', () => 'idle')

  async function canAccessLocalOpfs(requireMatchingOwner: boolean): Promise<boolean> {
    let summaryOwnerUid: string | null
    try {
      const summary = await localWorker.getLocalDataSummary()
      summaryOwnerUid = summary?.ownerUid ?? null
    }
    catch {
      summaryOwnerUid = null
    }

    if (!summaryOwnerUid) return true
    if (!requireMatchingOwner) return false

    const currentUid = getCurrentFirebaseUid()
    return Boolean(currentUid && summaryOwnerUid === currentUid)
  }

  async function load(): Promise<MeEnsureResult> {
    status.value = 'loading'
    try {
      if (import.meta.server) {
        me.value = null
        status.value = 'idle'
        return 'unauthenticated'
      }

      // Defense-in-depth: Never query local SQLite worker on admin routes
      if (typeof window !== 'undefined') {
        const currentPath = window.location.pathname
        if (currentPath.startsWith('/admin') || currentPath.startsWith('/login/admin')) {
          me.value = null
          status.value = 'idle'
          return 'unauthenticated'
        }
      }

      const { isFree, getAuthToken } = useTier()

      // Free / Offline mode (Feature 08 AC1):
      // Free users operate 100% locally via SQLite WASM in OPFS with ZERO network HTTP traffic,
      // unless OPFS is owner-locked to a cloud user.
      if (isFree.value) {
        if (!(await canAccessLocalOpfs(false))) {
          me.value = null
          status.value = 'idle'
          return 'unauthenticated'
        }
        const localMe = await localRouter.dispatch<MeResponse>('/api/me')
        me.value = { ...localMe, isFree: true, tier: 'free' }
        status.value = 'ready'
        return 'ready'
      }

      // Premium mode: check for valid auth token before making any network call
      const token = await getAuthToken()
      if (!token) {
        // Offline / unauthenticated Premium fallback: block if OPFS is locked to another or unknown user
        if (!(await canAccessLocalOpfs(true))) {
          me.value = null
          status.value = 'idle'
          return 'unauthenticated'
        }
        const localMe = await localRouter.dispatch<MeResponse>('/api/me')
        me.value = { ...localMe, isFree: false, tier: 'premium' }
        status.value = 'ready'
        return 'ready'
      }

      // Authenticated Premium cloud user: try network fetch with Bearer token
      try {
        const cloudMe = await requestFetch<MeResponse>('/api/me', {
          headers: { Authorization: `Bearer ${token}` },
          retry: 0,
        })
        me.value = { ...cloudMe, isFree: false, tier: 'premium' }
        status.value = 'ready'
        return 'ready'
      }
      catch (err) {
        const httpStatus = getHttpStatus(err)
        if (httpStatus === 401 || httpStatus === 403) {
          me.value = null
          status.value = 'idle'
          if (httpStatus === 401) {
            try {
              await nuxtApp.runWithContext(() => useAuthActions().handleSessionExpired())
            }
            catch {
              // Ignore if outside Nuxt context
            }
          }
          return 'unauthenticated'
        }

        if (!isNetworkError(err) && httpStatus !== null) {
          me.value = null
          status.value = 'error'
          return 'error'
        }

        // Fall back to local SQLite WASM only on true network/offline failures (respecting ownerUid)
        if (!(await canAccessLocalOpfs(true))) {
          me.value = null
          status.value = 'idle'
          return 'unauthenticated'
        }
        const localMe = await localRouter.dispatch<MeResponse>('/api/me')
        me.value = { ...localMe, isFree: false, tier: 'premium' }
        status.value = 'ready'
        return 'ready'
      }
    }
    catch {
      me.value = null
      status.value = 'error'
      return 'error'
    }
  }

  function ensure(opts: { force?: boolean } = {}): Promise<MeEnsureResult> {
    if (!opts.force && status.value === 'ready') return Promise.resolve('ready')
    const pending = inflight.get(nuxtApp)
    if (pending) return pending
    const p = load().finally(() => inflight.delete(nuxtApp))
    inflight.set(nuxtApp, p)
    return p
  }

  function clear() {
    me.value = null
    status.value = 'idle'
    try {
      const { revertToFree } = useTier()
      revertToFree()
    }
    catch {
      // Ignore errors when resetting tier
    }
    // Clients are personal data (feature 03 AC31): the list and any other `clients:*` state go with the session,
    // so the next farm on this device never sees them, even for a moment.
    clearNuxtState(key => key.startsWith('clients:'))
    // Sales point at clients (feature 04 AC61): the list, and the on-hand cache, go with the session too.
    clearNuxtState(key => key.startsWith('sales:') || key.startsWith('on-hand:'))
    // Orders point at clients too (feature 05 AC55): the list and any open stacked detail go with the session.
    clearNuxtState(key => key.startsWith('orders:') || key.startsWith('detail-stack:'))
  }

  /**
   * Replaces the farm's size list (feature 02: a change made on Settings, or a quiet refresh). Every reader
   * (Production form, day cards, chart) follows because they all read `me.farm.sizes`. Does nothing without a
   * farm and never touches `status`, so it can't send the shell to "Couldn't load your farm".
   */
  function setSizes(sizes: FarmSize[]) {
    me.value = replaceFarmSizes(me.value, sizes)
  }

  return {
    me: readonly(me),
    status: readonly(status),
    ensure,
    clear,
    setSizes,
  }
}
