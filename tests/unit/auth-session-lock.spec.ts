import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Stub Firebase Auth & VueFire before importing composables
const mockFirebaseSignOut = vi.fn(async () => {})
const mockFetch = vi.fn(async () => ({}))

vi.mock('firebase/auth', () => ({
  signOut: mockFirebaseSignOut,
  sendEmailVerification: vi.fn(async () => {}),
}))

const mockAuthState: { currentUser: Record<string, unknown> | null } = {
  currentUser: null,
}

vi.mock('vuefire', () => ({
  useFirebaseAuth: () => mockAuthState,
}))

vi.mock('~/composables/useTier', async () => {
  return await import('../../app/composables/useTier')
})

vi.mock('~/utils/login-location', async () => {
  return await import('../../app/utils/login-location')
})

vi.mock('~/utils/auth-errors', async () => {
  return await import('../../app/utils/auth-errors')
})

const mockLocalWorker = {
  getLocalDataSummary: vi.fn(async () => ({
    hasData: false,
    ownerUid: null as string | null,
    productionRows: 0,
    saleRows: 0,
    orderRows: 0,
    clientRows: 0,
    pendingMutations: 0,
  })),
  clearLocalData: vi.fn(async () => {}),
}

vi.mock('../../app/local/client', () => ({
  localWorker: mockLocalWorker,
}))

vi.mock('~/local/client', () => ({
  localWorker: mockLocalWorker,
}))

const mockClearFarmData = vi.fn()
const mockHandleSessionExpired = vi.fn(async () => {})

vi.mock('~/composables/useAuthActions', () => ({
  useAuthActions: () => ({
    clearFarmData: mockClearFarmData,
    handleSessionExpired: mockHandleSessionExpired,
  }),
}))

const mockLocalRouter = {
  dispatch: vi.fn(async () => ({
    user: { uid: 'local-user', email: null, isAdmin: false },
    farm: { id: 'local-farm', name: 'My Local Farm', currency: 'PHP', eggsPerTray: 30, tier: 'free' },
    role: 'owner',
    sizes: [],
    clients: [],
  })),
}

vi.mock('../../app/local/router', () => ({
  localRouter: mockLocalRouter,
}))

vi.mock('~/local/router', () => ({
  localRouter: mockLocalRouter,
}))

function installNuxtGlobals(opts: {
  tierCookie?: string | null
  meState?: unknown
  requestFetch?: ReturnType<typeof vi.fn>
} = {}) {
  const cookies = new Map<string, { value: unknown }>([
    ['tamago_tier', { value: opts.tierCookie ?? 'free' }],
    ['tamago_onboarded', { value: '1' }],
  ])
  const states = new Map<string, { value: unknown }>([
    ['me:data', { value: opts.meState ?? null }],
    ['me:status', { value: 'idle' }],
  ])

  Object.assign(globalThis, {
    window: Object.assign(globalThis, {
      location: { pathname: '/farm' },
    }),
    ref: <T>(initial: T) => ({ value: initial }),
    readonly: <T>(v: T) => v,
    computed: <T>(getter: () => T) => ({
      get value() {
        return getter()
      },
    }),
    useCookie: (name: string, def?: { default?: () => unknown }) => {
      if (!cookies.has(name)) {
        cookies.set(name, { value: def?.default ? def.default() : null })
      }
      return cookies.get(name)!
    },
    useState: (key: string, init?: () => unknown) => {
      if (!states.has(key)) {
        states.set(key, { value: init ? init() : null })
      }
      return states.get(key)!
    },
    useFirebaseAuth: () => mockAuthState,
    useRuntimeConfig: () => ({ public: { firebase: { apiKey: 'test' } } }),
    $fetch: mockFetch,
    useRequestFetch: () => opts.requestFetch ?? mockFetch,
    defineNuxtRouteMiddleware: <T>(fn: T) => fn,
    navigateTo: vi.fn((loc: unknown) => ({ redirectedTo: loc })),
    useAuthActions: () => ({
      clearFarmData: mockClearFarmData,
      handleSessionExpired: mockHandleSessionExpired,
    }),
    useNuxtApp: () => ({
      $api: opts.requestFetch ?? mockFetch,
      runWithContext: <T>(fn: () => T) => fn(),
    }),
  })

  return { cookies, states }
}

describe('Auth Session Lifecycle, INVALID_REFRESH_TOKEN Recovery, and Owner-Lock Gate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAuthState.currentUser = null
    mockLocalWorker.getLocalDataSummary.mockResolvedValue({
      hasData: false,
      ownerUid: null,
      productionRows: 0,
      saleRows: 0,
      orderRows: 0,
      clientRows: 0,
      pendingMutations: 0,
    })
  })

  afterEach(() => {
    delete (globalThis as Record<string, unknown>).window
  })

  it('classifies terminal Firebase refresh errors and network errors accurately', async () => {
    installNuxtGlobals()
    const { isTerminalAuthError, isNetworkAuthError } = await import('../../app/composables/useTier')

    expect(isTerminalAuthError({ code: 'auth/invalid-refresh-token' })).toBe(true)
    expect(isTerminalAuthError({ message: 'Firebase: Error (auth/user-token-expired).' })).toBe(true)
    expect(isTerminalAuthError(new Error('INVALID_REFRESH_TOKEN'))).toBe(true)
    expect(isTerminalAuthError({ code: 'auth/user-not-found' })).toBe(true)
    expect(isTerminalAuthError({ code: 'auth/user-disabled' })).toBe(true)
    expect(isTerminalAuthError({ code: 'auth/invalid-user-token' })).toBe(true)
    expect(isTerminalAuthError({ code: 'auth/network-request-failed' })).toBe(false)

    expect(isNetworkAuthError({ code: 'auth/network-request-failed' })).toBe(true)
    expect(isNetworkAuthError({ message: 'auth/network-request-failed' })).toBe(true)
    expect(isNetworkAuthError(new Error('INVALID_REFRESH_TOKEN'))).toBe(false)
  })

  it('getAuthToken recovers cleanly from INVALID_REFRESH_TOKEN without throwing', async () => {
    const { cookies } = installNuxtGlobals({ tierCookie: 'premium' })
    const { useTier, registerSessionExpiredHandler } = await import('../../app/composables/useTier')

    const onExpired = vi.fn(async () => {})
    registerSessionExpiredHandler(onExpired)

    mockAuthState.currentUser = {
      uid: 'u-expired',
      getIdToken: vi.fn(async () => {
        throw new Error('INVALID_REFRESH_TOKEN')
      }),
    }

    const tier = useTier()
    const token = await tier.getAuthToken()

    expect(token).toBeNull()
    expect(mockFirebaseSignOut).toHaveBeenCalledTimes(1)
    expect(cookies.get('tamago_tier')?.value).toBe('free')
    expect(onExpired).toHaveBeenCalledTimes(1)
  })

  it('getAuthToken suppresses sessionExpiredHandler when handleExpiryNavigation is false', async () => {
    installNuxtGlobals({ tierCookie: 'premium' })
    const { useTier, registerSessionExpiredHandler } = await import('../../app/composables/useTier')

    const onExpired = vi.fn(async () => {})
    registerSessionExpiredHandler(onExpired)

    mockAuthState.currentUser = {
      uid: 'u-expired',
      getIdToken: vi.fn(async () => {
        throw { code: 'auth/user-token-expired' }
      }),
    }

    const tier = useTier()
    const token = await tier.getAuthToken({ handleExpiryNavigation: false })

    expect(token).toBeNull()
    expect(mockFirebaseSignOut).toHaveBeenCalledTimes(1)
    expect(mockFetch).toHaveBeenCalledWith('/api/__session', {
      method: 'POST',
      body: { token: null },
    })
    expect(onExpired).not.toHaveBeenCalled()
  })

  it('getAuthToken quietly returns null on auth/network-request-failed without signing out', async () => {
    const { cookies } = installNuxtGlobals({ tierCookie: 'premium' })
    const { useTier, registerSessionExpiredHandler } = await import('../../app/composables/useTier')

    const onExpired = vi.fn(async () => {})
    registerSessionExpiredHandler(onExpired)

    mockAuthState.currentUser = {
      uid: 'u-offline',
      getIdToken: vi.fn(async () => {
        throw { code: 'auth/network-request-failed' }
      }),
    }

    const tier = useTier()
    const token = await tier.getAuthToken()

    expect(token).toBeNull()
    expect(cookies.get('tamago_tier')?.value).toBe('premium')
    expect(mockFirebaseSignOut).not.toHaveBeenCalled()
    expect(onExpired).not.toHaveBeenCalled()
  })

  it('loginLocation includes reason=locked and reason=expired when supplied', async () => {
    const { loginLocation } = await import('../../app/utils/login-location')

    expect(loginLocation('/farm', true, 'locked')).toEqual({
      path: '/login',
      query: { redirect: '/farm', reason: 'locked' },
    })
    expect(loginLocation('/', true, 'expired')).toEqual({
      path: '/login',
      query: { reason: 'expired' },
    })
  })

  it('useMe blocks Free-mode OPFS access when local OPFS is owner-locked to a cloud user', async () => {
    installNuxtGlobals({ tierCookie: 'free' })
    mockLocalWorker.getLocalDataSummary.mockResolvedValue({
      hasData: true,
      ownerUid: 'cloud-owner-123',
      productionRows: 3,
      saleRows: 1,
      orderRows: 0,
      clientRows: 2,
      pendingMutations: 1,
    })

    const { useMe } = await import('../../app/composables/useMe')
    const { me, ensure } = useMe()

    const result = await ensure({ force: true })

    expect(result).toBe('unauthenticated')
    expect(me.value).toBeNull()
    expect(mockLocalRouter.dispatch).not.toHaveBeenCalled()
  })

  it('useMe does NOT fall back to localRouter when Nitro /api/me returns 401 or 403', async () => {
    const requestFetch = vi.fn(async () => {
      throw { statusCode: 401, message: 'Unauthorized' }
    })
    installNuxtGlobals({ tierCookie: 'premium', requestFetch })
    mockAuthState.currentUser = {
      uid: 'cloud-owner-123',
      getIdToken: vi.fn(async () => 'valid-id-token'),
    }

    const { useMe } = await import('../../app/composables/useMe')
    const { me, ensure } = useMe()

    const result = await ensure({ force: true })
    expect(result).toBe('unauthenticated')
    expect(me.value).toBeNull()
    expect(mockLocalRouter.dispatch).not.toHaveBeenCalled()
    expect(mockHandleSessionExpired).toHaveBeenCalledTimes(1)

    vi.clearAllMocks()
    requestFetch.mockRejectedValueOnce({ statusCode: 403, message: 'Forbidden' })
    const result403 = await ensure({ force: true })
    expect(result403).toBe('unauthenticated')
    expect(me.value).toBeNull()
    expect(mockLocalRouter.dispatch).not.toHaveBeenCalled()
  })

  it('useMe allows offline localRouter fallback ONLY when ownerUid matches current Firebase user', async () => {
    const requestFetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    installNuxtGlobals({ tierCookie: 'premium', requestFetch })
    mockAuthState.currentUser = {
      uid: 'cloud-owner-123',
      getIdToken: vi.fn(async () => 'valid-id-token'),
    }
    mockLocalWorker.getLocalDataSummary.mockResolvedValue({
      hasData: true,
      ownerUid: 'cloud-owner-123',
      productionRows: 5,
      saleRows: 2,
      orderRows: 0,
      clientRows: 1,
      pendingMutations: 0,
    })

    const { useMe } = await import('../../app/composables/useMe')
    const { me, ensure } = useMe()

    const result = await ensure({ force: true })
    expect(result).toBe('ready')
    expect(me.value?.farm.id).toBe('local-farm')
    expect(mockLocalRouter.dispatch).toHaveBeenCalledTimes(1)
  })

  it('auth.global blocks Free-mode access to /farm and /welcome when OPFS is owner-locked', async () => {
    installNuxtGlobals({ tierCookie: 'free' })
    Object.assign(globalThis, {
      useMe: (await import('../../app/composables/useMe')).useMe,
      useSessionHint: () => ({ value: { isAuthenticated: false, isAdmin: false } }),
    })
    mockLocalWorker.getLocalDataSummary.mockResolvedValue({
      hasData: true,
      ownerUid: 'cloud-owner-123',
      productionRows: 2,
      saleRows: 0,
      orderRows: 0,
      clientRows: 1,
      pendingMutations: 1,
    })

    const middleware = (await import('../../app/middleware/auth.global')).default as (to: Record<string, unknown>) => Promise<unknown>

    const farmResult = await middleware({ path: '/farm/sales', fullPath: '/farm/sales', meta: { auth: 'farm' }, query: {} })
    expect(farmResult).toEqual({
      redirectedTo: {
        path: '/login',
        query: { redirect: '/farm/sales', reason: 'locked' },
      },
    })

    const welcomeResult = await middleware({ path: '/welcome', fullPath: '/welcome', meta: { auth: 'public' }, query: {} })
    expect(welcomeResult).toEqual({
      redirectedTo: {
        path: '/login',
        query: { reason: 'locked' },
      },
    })

    // Public /login itself must not trigger an infinite redirect loop
    const loginResult = await middleware({ path: '/login', fullPath: '/login', meta: { auth: 'guest' }, query: {} })
    expect(loginResult).toBeUndefined()
  })
})
