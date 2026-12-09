import { localWorker } from '~/local/client'

export type PublicViewerState = 'visitor' | 'farmer' | 'operator' | 'both'

/**
 * Resolves whether the current browser belongs to a visitor, returning farmer,
 * platform operator, or both. Initializes to `'visitor'` on SSR and initial
 * hydration to guarantee zero PII in public SSR HTML and zero CLS, then
 * resolves strictly inside `onMounted`.
 */
export function usePublicViewerState() {
  const viewerState = ref<PublicViewerState>('visitor')
  const resolved = ref(false)

  const { isFree, getAuthToken } = useTier()
  const { me, ensure } = useMe()
  const onboardedCookie = useCookie<string | null>('tamago_onboarded')
  const sessionCookie = useCookie<string | null>('__session')

  onMounted(async () => {
    let isFarmer = false
    let isOperator = false

    try {
      // 1. Check Free Offline local onboarding
      if (isFree.value) {
        if (onboardedCookie.value === 'true' || me.value?.farm?.onboardingCompleted) {
          isFarmer = true
        }
        else {
          try {
            const summary = await localWorker.getLocalDataSummary()
            if (summary?.hasData) {
              isFarmer = true
            }
          }
          catch {
            // Ignore OPFS worker errors in restricted/headless contexts
          }
        }
      }

      // 2. Check Firebase Auth session for Cloud Sync farm owner
      const token = await getAuthToken({ handleExpiryNavigation: false })
      if (token) {
        try {
          const status = await ensure()
          if (status === 'ready' && me.value?.farm) {
            isFarmer = true
          }
        }
        catch {
          // Ignore network errors on public pages
        }
      }

      // 3. Probe operator clearance silently if session or auth user is present
      if (sessionCookie.value || token) {
        try {
          await $fetch('/api/admin/metrics', {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          })
          isOperator = true
        }
        catch {
          // 401/403 or offline — not an operator
        }
      }

      if (isFarmer && isOperator) {
        viewerState.value = 'both'
      }
      else if (isOperator) {
        viewerState.value = 'operator'
      }
      else if (isFarmer) {
        viewerState.value = 'farmer'
      }
      else {
        viewerState.value = 'visitor'
      }
    }
    finally {
      resolved.value = true
    }
  })

  return {
    viewerState: readonly(viewerState),
    resolved: readonly(resolved),
  }
}
