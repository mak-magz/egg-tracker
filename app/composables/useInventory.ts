// Inventory screen state (feature 06 §3.4, feature 14 §3.5). Page-local on purpose, not useState: it dies with
// the page, so there is nothing to clear on sign-out and nothing stale to show. `load()` blanks the data first
// (skeletons, never old numbers: AC16, AC18); a superseded reply or a farm change is ignored.
import type {
  CreateAdjustmentRequest,
  CreateAdjustmentResponse,
  InventoryAdjustment,
  InventoryResponse,
  ListAdjustmentsResponse,
  VoidAdjustmentResponse,
} from '#shared/types/api'

export type InventoryLoadStatus = 'loading' | 'ready' | 'error'

export function useInventory() {
  const api = useApi()
  const { farm } = useFarm()
  const { lastRemoteUpdateAt } = useSync()
  const onHand = useOnHand()

  const status = ref<InventoryLoadStatus>('loading')
  const data = ref<InventoryResponse | null>(null)
  const adjustments = ref<InventoryAdjustment[]>([])
  const adjustmentsHasAny = ref(false)
  const adjustmentsStatus = ref<InventoryLoadStatus>('loading')
  const includeVoided = ref(false)
  const pendingVoidIds = ref<string[]>([])

  let seq = 0
  let adjSeq = 0

  watch(lastRemoteUpdateAt, (val) => {
    if (val && status.value === 'ready') {
      void load()
    }
  })

  async function fetchInventory(): Promise<InventoryResponse> {
    const res = await api<InventoryResponse>('/api/inventory')
    if (!res || !Array.isArray(res.sizes)) throw new TypeError('bad reply')
    return res
  }

  async function fetchAdjustments(withVoided: boolean): Promise<ListAdjustmentsResponse> {
    const res = await api<ListAdjustmentsResponse>('/api/inventory/adjustments', {
      query: { includeVoided: withVoided ? 'true' : 'false' },
    })
    if (!res || !Array.isArray(res.adjustments)) throw new TypeError('bad adjustments reply')
    return res
  }

  async function load(): Promise<void> {
    const fid = farm.value?.id ?? null
    const mine = ++seq
    const mineAdj = ++adjSeq
    status.value = 'loading'
    adjustmentsStatus.value = 'loading'
    data.value = null
    try {
      const [invRes, adjRes] = await Promise.all([
        fetchInventory(),
        fetchAdjustments(includeVoided.value).catch(() => null),
      ])
      if (mine !== seq || (farm.value?.id ?? null) !== fid) return
      data.value = invRes
      status.value = 'ready'
      if (mineAdj === adjSeq) {
        if (adjRes) {
          adjustments.value = adjRes.adjustments
          adjustmentsHasAny.value = adjRes.hasAny
          adjustmentsStatus.value = 'ready'
        }
        else {
          adjustmentsStatus.value = 'error'
        }
      }
    }
    catch {
      if (mine !== seq || (farm.value?.id ?? null) !== fid) return
      status.value = 'error'
      adjustmentsStatus.value = 'error'
    }
  }

  async function loadAdjustments(): Promise<void> {
    const fid = farm.value?.id ?? null
    const mine = ++adjSeq
    adjustmentsStatus.value = 'loading'
    try {
      const res = await fetchAdjustments(includeVoided.value)
      if (mine !== adjSeq || (farm.value?.id ?? null) !== fid) return
      adjustments.value = res.adjustments
      adjustmentsHasAny.value = res.hasAny
      adjustmentsStatus.value = 'ready'
    }
    catch {
      if (mine !== adjSeq || (farm.value?.id ?? null) !== fid) return
      adjustmentsStatus.value = 'error'
    }
  }

  async function refreshQuietly(): Promise<void> {
    const fid = farm.value?.id ?? null
    const mine = ++seq
    const mineAdj = ++adjSeq
    const [invRes, adjRes] = await Promise.all([
      fetchInventory(),
      fetchAdjustments(includeVoided.value),
    ])
    if (mine !== seq || (farm.value?.id ?? null) !== fid) return
    data.value = invRes
    status.value = 'ready'
    if (mineAdj === adjSeq) {
      adjustments.value = adjRes.adjustments
      adjustmentsHasAny.value = adjRes.hasAny
      adjustmentsStatus.value = 'ready'
    }
  }

  async function setIncludeVoided(val: boolean): Promise<void> {
    if (includeVoided.value === val) return
    includeVoided.value = val
    await loadAdjustments()
  }

  async function createAdjustment(req: CreateAdjustmentRequest): Promise<CreateAdjustmentResponse> {
    const res = await api<CreateAdjustmentResponse>('/api/inventory/adjustments', {
      method: 'POST',
      body: req,
    })
    await Promise.all([
      refreshQuietly(),
      onHand.invalidate([req.sizeId]),
    ])
    return res
  }

  async function voidAdjustment(id: string, sizeId?: string): Promise<VoidAdjustmentResponse> {
    if (!pendingVoidIds.value.includes(id)) {
      pendingVoidIds.value = [...pendingVoidIds.value, id]
    }
    try {
      const res = await api<VoidAdjustmentResponse>(`/api/inventory/adjustments/${encodeURIComponent(id)}/void`, {
        method: 'POST',
      })
      const invalidateSizeId = sizeId ?? res.adjustment?.sizeId
      await Promise.all([
        refreshQuietly(),
        invalidateSizeId ? onHand.invalidate([invalidateSizeId]) : Promise.resolve(),
      ])
      return res
    }
    finally {
      pendingVoidIds.value = pendingVoidIds.value.filter(x => x !== id)
    }
  }

  return {
    status,
    data,
    adjustments,
    adjustmentsHasAny,
    adjustmentsStatus,
    includeVoided,
    pendingVoidIds,
    load,
    loadAdjustments,
    setIncludeVoided,
    createAdjustment,
    voidAdjustment,
  }
}
