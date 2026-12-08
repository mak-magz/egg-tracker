<!--
  Inventory (feature 06, feature 14). Design: docs/design/source/template.html (screen `inventory`), with the
  deviations in §2.5 (no Sellable, true negatives, owed in words) plus stock adjustments (Log loss / Recount stock,
  Adjustment history, and Void confirmation). Loads on mount and when the tab becomes visible again.
-->
<script setup lang="ts">
import type { InventoryAdjustment, IsoDate } from '#shared/types/api'
import { inventoryTotals } from '#shared/utils/inventory'
import { INVENTORY_COPY } from '~/utils/inventory-copy'
import { createTodayTracker } from '~/utils/today-tracker'

definePageMeta({
  primaryAction: { label: 'Adjust stock', ariaLabel: 'Adjust stock', icon: 'i-lucide-sliders-horizontal', fab: true },
})

const { eggsPerTray } = useFarm()
const inv = useInventory()
const toast = useToast()
const primary = usePrimaryAction()

const tracker = createTodayTracker()
const today = ref<IsoDate>(tracker.current)

onMounted(() => void inv.load())

function onVisible() {
  if (document.visibilityState === 'visible') {
    if (tracker.refresh()) today.value = tracker.current
    void inv.load()
  }
}
onMounted(() => document.addEventListener('visibilitychange', onVisible))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))

const sizes = computed(() => inv.data.value?.sizes ?? [])
const totals = computed(() => inventoryTotals(sizes.value))
const isEmpty = computed(() => inv.status.value === 'ready' && !inv.data.value?.hasAny)
const showContent = computed(() => inv.status.value === 'ready' && !!inv.data.value?.hasAny && !!eggsPerTray.value)
const isLoading = computed(() => inv.status.value === 'loading' || (inv.status.value === 'ready' && !eggsPerTray.value && !isEmpty.value))

const adjustOpen = ref(false)
const adjustSizeId = ref<string | null>(null)
const voidOpen = ref(false)
const voidTarget = ref<InventoryAdjustment | null>(null)

watch([adjustOpen, voidOpen], ([a, v]) => {
  primary.hidden.value = a || v
})

function openAdjust(sizeId: string | null = null) {
  if (!showContent.value || adjustOpen.value) return
  if (tracker.refresh()) today.value = tracker.current
  adjustSizeId.value = sizeId
  adjustOpen.value = true
}
primary.onPrimaryAction(() => openAdjust(null))

function onAdjustmentSaved(mode: 'loss' | 'recount') {
  toast.add({
    title: mode === 'loss' ? INVENTORY_COPY.toastLoss : INVENTORY_COPY.toastRecount,
    color: 'success',
    icon: 'i-lucide-check-circle',
  })
}

function openVoidDialog(adjustment: InventoryAdjustment) {
  voidTarget.value = adjustment
  voidOpen.value = true
}

function onAdjustmentVoided() {
  toast.add({
    title: INVENTORY_COPY.toastVoided,
    color: 'success',
    icon: 'i-lucide-check-circle',
  })
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-[1120px] flex-col gap-4">
    <div
      v-if="inv.status.value === 'error'"
      role="alert"
      class="mx-auto flex w-full max-w-[560px] flex-col gap-3"
    >
      <UAlert
        color="error"
        variant="subtle"
        icon="i-lucide-cloud-off"
        :title="INVENTORY_COPY.errorTitle"
        :description="INVENTORY_COPY.errorBody"
      />
      <UButton
        size="xl"
        icon="i-lucide-refresh-cw"
        :label="INVENTORY_COPY.retry"
        class="min-h-11 w-full justify-center sm:w-auto sm:self-start"
        @click="inv.load()"
      />
    </div>

    <AppPlaceholder
      v-else-if="isEmpty"
      icon="i-lucide-package"
      :title="INVENTORY_COPY.emptyTitle"
      :body="INVENTORY_COPY.emptyBody"
    >
      <UButton
        to="/farm/production"
        size="xl"
        icon="i-lucide-clipboard"
        :label="INVENTORY_COPY.emptyAction"
        class="min-h-11 w-full justify-center sm:w-auto"
      />
    </AppPlaceholder>

    <div
      v-else-if="isLoading"
      aria-busy="true"
      class="flex flex-col gap-4"
    >
      <USkeleton class="h-[190px] w-full rounded-2xl" />
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <USkeleton
          v-for="n in 4"
          :key="n"
          class="h-[110px] w-full rounded-2xl"
        />
      </div>
    </div>

    <template v-else-if="showContent && eggsPerTray">
      <InventoryTotalCard
        :on-hand-eggs="totals.onHandEggs"
        :owed-eggs="totals.owedEggs"
        :eggs-per-tray="eggsPerTray"
        class="mx-auto w-full max-w-[720px]"
      />

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InventorySizeCard
          v-for="size in sizes"
          :key="size.id"
          :size="size"
          :eggs-per-tray="eggsPerTray"
          @adjust="openAdjust($event)"
        />
      </div>

      <p class="mx-auto max-w-[560px] text-center text-sm text-muted">
        {{ INVENTORY_COPY.footnote }}
      </p>

      <InventoryAdjustmentList
        class="mt-6"
        :adjustments="inv.adjustments.value"
        :has-any="inv.adjustmentsHasAny.value"
        :eggs-per-tray="eggsPerTray"
        :today="today"
        :include-voided="inv.includeVoided.value"
        :loading="inv.adjustmentsStatus.value === 'loading'"
        :pending-void-ids="inv.pendingVoidIds.value"
        @update:include-voided="inv.setIncludeVoided($event)"
        @void="openVoidDialog($event)"
      />

      <InventoryAdjustSheet
        v-model:open="adjustOpen"
        :sizes="sizes"
        :eggs-per-tray="eggsPerTray"
        :today="today"
        :initial-size-id="adjustSizeId"
        :create-adjustment="inv.createAdjustment"
        @saved="onAdjustmentSaved"
      />

      <InventoryAdjustVoidDialog
        v-model:open="voidOpen"
        :adjustment="voidTarget"
        :eggs-per-tray="eggsPerTray"
        :today="today"
        :void-adjustment="inv.voidAdjustment"
        @voided="onAdjustmentVoided"
      />
    </template>
  </div>
</template>
