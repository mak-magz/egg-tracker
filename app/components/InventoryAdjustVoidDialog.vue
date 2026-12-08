<!--
  Void adjustment confirmation dialog (feature 14 §2.5, §3.5). Mirrors SaleVoidDialog.vue:
  displays size, signed delta, reason, exact stock impact, Cancel (first in DOM), and Void adjustment.
-->
<script setup lang="ts">
import type { InventoryAdjustment } from '#shared/types/api'
import { formatShortDate } from '~/utils/day-label'
import { INVENTORY_COPY, eggsCountLabel, formatDeltaParts } from '~/utils/inventory-copy'

const props = defineProps<{
  adjustment: InventoryAdjustment | null
  eggsPerTray: number
  today: string
  voidAdjustment: (id: string, sizeId?: string) => Promise<unknown>
}>()

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ voided: [adjustment: InventoryAdjustment] }>()

const { sizeById } = useFarm()
const busy = ref(false)
const error = ref<string | null>(null)

watch([open, () => props.adjustment], ([isOpen]) => {
  if (isOpen) error.value = null
})

const sizeName = computed(() => (props.adjustment ? sizeById(props.adjustment.sizeId).name : ''))
const deltaParts = computed(() => (
  props.adjustment ? formatDeltaParts(props.adjustment.deltaEggs, props.eggsPerTray) : null
))
const reasonText = computed(() => (props.adjustment ? INVENTORY_COPY.reasons[props.adjustment.reason] : ''))
const impactText = computed(() => {
  if (!props.adjustment) return ''
  const qty = eggsCountLabel(props.adjustment.deltaEggs)
  return props.adjustment.deltaEggs < 0
    ? INVENTORY_COPY.voidDialogImpactAdd(qty, sizeName.value)
    : INVENTORY_COPY.voidDialogImpactRemove(qty, sizeName.value)
})

async function confirm() {
  const adj = props.adjustment
  if (!adj || busy.value) return
  busy.value = true
  error.value = null
  try {
    await props.voidAdjustment(adj.id, adj.sizeId)
    open.value = false
    emit('voided', adj)
  }
  catch {
    error.value = INVENTORY_COPY.voidDialogFailed
  }
  finally {
    busy.value = false
  }
}

function onUpdateOpen(value: boolean) {
  if (!value && busy.value) return
  open.value = value
}
</script>

<template>
  <UModal
    :open="open"
    :title="INVENTORY_COPY.voidDialogTitle"
    :close="false"
    :dismissible="!busy"
    :ui="{
      content: 'max-w-[400px] rounded-2xl',
      body: 'flex flex-col gap-2.5 text-base text-default',
      footer: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
    }"
    @update:open="onUpdateOpen"
  >
    <template #body>
      <div
        v-if="adjustment"
        class="rounded-xl bg-elevated px-3.5 py-2.5 text-sm"
      >
        <p class="font-semibold text-highlighted">
          {{ sizeName }} · {{ reasonText }} · {{ formatShortDate(adjustment.adjustedOn, today) }}
        </p>
        <p
          v-if="deltaParts"
          class="mt-0.5 font-bold tabular-nums text-default"
        >
          <span>{{ deltaParts.primary }}</span>
          <template v-if="deltaParts.eggs">
            <span
              aria-hidden="true"
              class="mx-1.5 font-normal text-primary"
            >|</span>
            <span>{{ deltaParts.eggs }}</span>
          </template>
        </p>
      </div>
      <p class="font-medium text-highlighted">
        {{ impactText }}
      </p>
      <p class="text-sm text-muted">
        {{ INVENTORY_COPY.voidDialogNoUndo }}
      </p>
      <UAlert
        v-if="error"
        role="alert"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :title="error"
      />
    </template>

    <template #footer>
      <UButton
        color="neutral"
        variant="outline"
        size="xl"
        autofocus
        class="min-h-11 justify-center max-sm:w-full"
        :label="INVENTORY_COPY.cancel"
        :disabled="busy"
        @click="open = false"
      />
      <UButton
        color="error"
        size="xl"
        icon="i-lucide-ban"
        class="min-h-11 justify-center max-sm:w-full"
        :label="INVENTORY_COPY.voidDialogConfirm"
        :loading="busy"
        @click="confirm"
      />
    </template>
  </UModal>
</template>
