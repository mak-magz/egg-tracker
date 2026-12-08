<!--
  Adjust stock sheet (feature 14 §2.5, §3.5). Bottom sheet below md, centered 480px dialog at md+.
  Supports two modes:
  - Log loss: Damaged, Spoiled, Personal use, Other (notes required for Other); soft warning when loss > on-hand.
  - Recount stock: actual physical count (>= 0), live delta preview, offline notice when offline.
-->
<script setup lang="ts">
import { useOnline } from '@vueuse/core'
import type {
  CreateAdjustmentRequest,
  CreateAdjustmentResponse,
  InventoryAdjustmentReason,
  InventorySize,
  IsoDate,
} from '#shared/types/api'
import { formatQtyDelta, formatQtySigned, toEggs } from '#shared/utils/quantity'
import type { QuantityValue } from '~/components/QuantityInput.vue'
import type { SizeChipOption } from '~/components/SizeChipPicker.vue'
import { INVENTORY_COPY, eggsCountLabel, signedEggsLabel } from '~/utils/inventory-copy'
import { sheetUi } from '~/utils/sheet-ui'

type AdjustMode = 'loss' | 'recount'
type LossReason = Exclude<InventoryAdjustmentReason, 'recount'>

const props = withDefaults(defineProps<{
  sizes: readonly InventorySize[]
  eggsPerTray: number
  today: IsoDate
  initialSizeId?: string | null
  createAdjustment: (req: CreateAdjustmentRequest) => Promise<CreateAdjustmentResponse>
  offline?: boolean
}>(), {
  initialSizeId: null,
  offline: undefined,
})

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [mode: AdjustMode, sizeId: string] }>()

useSheetKeyboard(open)

const online = useOnline()
const { syncStatus } = useSync()
const isOffline = computed(() => props.offline ?? (!online.value || syncStatus.value === 'offline'))

const selectableSizes = computed(() => props.sizes.filter(s => s.active || s.onHandEggs !== 0))
const sizeChipOptions = computed<SizeChipOption[]>(() =>
  selectableSizes.value.map(s => ({
    id: s.id,
    name: s.name,
    colorSlot: s.colorSlot,
    archived: !s.active,
  })),
)

const LOSS_REASONS: ReadonlyArray<{ value: LossReason, label: string }> = [
  { value: 'damaged', label: INVENTORY_COPY.reasons.damaged },
  { value: 'spoiled', label: INVENTORY_COPY.reasons.spoiled },
  { value: 'personal_use', label: INVENTORY_COPY.reasons.personal_use },
  { value: 'other', label: INVENTORY_COPY.reasons.other },
]

const mode = ref<AdjustMode>('loss')
const selectedSizeId = ref<string | null>(null)
const reason = ref<LossReason>('damaged')
const qty = ref<QuantityValue>({ trays: null, loose: null })
const adjustedOn = ref<IsoDate>(props.today)
const notes = ref('')
const submissionId = ref('')
const submitted = ref(false)
const saving = ref(false)
const submitError = ref<string | null>(null)

function newSubmissionId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `adj-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function defaultSizeId(): string | null {
  if (props.initialSizeId && selectableSizes.value.some(s => s.id === props.initialSizeId)) {
    return props.initialSizeId
  }
  const firstActive = selectableSizes.value.find(s => s.active)
  return firstActive?.id ?? selectableSizes.value[0]?.id ?? null
}

watch(open, (isOpen) => {
  if (!isOpen) return
  mode.value = 'loss'
  selectedSizeId.value = defaultSizeId()
  reason.value = 'damaged'
  qty.value = { trays: null, loose: null }
  adjustedOn.value = props.today
  notes.value = ''
  submissionId.value = newSubmissionId()
  submitted.value = false
  saving.value = false
  submitError.value = null
}, { immediate: true })

function switchMode(next: AdjustMode) {
  if (mode.value === next) return
  mode.value = next
  submitted.value = false
  submitError.value = null
  qty.value = { trays: null, loose: null }
}

const selectedSize = computed(() =>
  selectableSizes.value.find(s => s.id === selectedSizeId.value) ?? null,
)
const currentOnHandEggs = computed(() => selectedSize.value?.onHandEggs ?? 0)
const currentOnHandText = computed(() =>
  INVENTORY_COPY.currentlyOnHand(
    formatQtySigned(currentOnHandEggs.value, props.eggsPerTray),
    eggsCountLabel(currentOnHandEggs.value),
  ),
)

const hasEnteredQty = computed(() => qty.value.trays !== null || qty.value.loose !== null)

const enteredEggs = computed(() => {
  const t = qty.value.trays ?? 0
  const l = qty.value.loose ?? 0
  if (!Number.isInteger(t) || !Number.isInteger(l) || t < 0 || l < 0) return 0
  return toEggs(t, l, props.eggsPerTray)
})

const looseTooHigh = computed(() => (qty.value.loose ?? 0) >= props.eggsPerTray)

const recountDelta = computed(() => enteredEggs.value - currentOnHandEggs.value)

const deltaEggs = computed(() => (mode.value === 'loss' ? -enteredEggs.value : recountDelta.value))

const softWarningText = computed(() => {
  if (mode.value !== 'loss' || !selectedSize.value) return null
  if (enteredEggs.value <= 0 || enteredEggs.value <= currentOnHandEggs.value) return null
  const current = formatQtySigned(currentOnHandEggs.value, props.eggsPerTray)
  const after = formatQtySigned(currentOnHandEggs.value - enteredEggs.value, props.eggsPerTray)
  return INVENTORY_COPY.softWarning(current, selectedSize.value.name, after)
})

const qtyError = computed(() => {
  if (looseTooHigh.value) return `Loose eggs must be under ${props.eggsPerTray}.`
  if (mode.value === 'recount') {
    if (!hasEnteredQty.value) {
      return submitted.value ? INVENTORY_COPY.validationRecountRequired : undefined
    }
    if (recountDelta.value === 0) {
      return INVENTORY_COPY.validationZeroRecount
    }
  }
  if (!submitted.value) return undefined
  if (mode.value === 'loss' && enteredEggs.value <= 0) {
    return INVENTORY_COPY.validationZeroLoss
  }
  return undefined
})

const dateError = computed(() => {
  if (!submitted.value) return undefined
  if (!adjustedOn.value || !/^\d{4}-\d{2}-\d{2}$/.test(adjustedOn.value)) {
    return INVENTORY_COPY.validationFutureDate
  }
  if (adjustedOn.value > props.today) {
    return INVENTORY_COPY.validationFutureDate
  }
  return undefined
})

const notesRequired = computed(() => mode.value === 'loss' && reason.value === 'other')

const notesError = computed(() => {
  if (!submitted.value) return undefined
  if (notesRequired.value && notes.value.trim().length === 0) {
    return INVENTORY_COPY.validationOtherNote
  }
  return undefined
})

const sizeError = computed(() => {
  if (!submitted.value) return undefined
  if (!selectedSizeId.value) return INVENTORY_COPY.validationSizeRequired
  return undefined
})

const hasValidationError = computed(() => {
  if (!selectedSizeId.value) return true
  if (looseTooHigh.value) return true
  if (mode.value === 'loss' && enteredEggs.value <= 0) return true
  if (mode.value === 'recount' && (!hasEnteredQty.value || recountDelta.value === 0)) return true
  if (!adjustedOn.value || adjustedOn.value > props.today) return true
  if (notesRequired.value && notes.value.trim().length === 0) return true
  return false
})

const submitDisabled = computed(() =>
  saving.value || (mode.value === 'recount' && hasEnteredQty.value && recountDelta.value === 0),
)

async function onSubmit() {
  submitted.value = true
  submitError.value = null
  if (hasValidationError.value || !selectedSizeId.value || deltaEggs.value === 0) return

  saving.value = true
  try {
    await props.createAdjustment({
      submissionId: submissionId.value,
      adjustedOn: adjustedOn.value,
      sizeId: selectedSizeId.value,
      deltaEggs: deltaEggs.value,
      reason: mode.value === 'loss' ? reason.value : 'recount',
      notes: notes.value.trim() ? notes.value.trim() : null,
    })
    open.value = false
    emit('saved', mode.value, selectedSizeId.value)
  }
  catch {
    submitError.value = INVENTORY_COPY.saveFailed
  }
  finally {
    saving.value = false
  }
}

function onUpdateOpen(value: boolean) {
  if (!value && saving.value) return
  open.value = value
}
</script>

<template>
  <UModal
    :open="open"
    :title="INVENTORY_COPY.sheetTitle"
    :dismissible="!saving"
    :ui="sheetUi(480)"
    @update:open="onUpdateOpen"
  >
    <template #body>
      <form
        id="inventory-adjust-form"
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="onSubmit"
      >
        <!-- Mode switch -->
        <div
          role="tablist"
          aria-label="Adjustment mode"
          class="grid grid-cols-2 gap-1.5 rounded-xl bg-elevated p-1"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'loss'"
            class="min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            :class="mode === 'loss' ? 'bg-default text-highlighted shadow-xs' : 'text-muted hover:text-default'"
            @click="switchMode('loss')"
          >
            {{ INVENTORY_COPY.modeLoss }}
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'recount'"
            class="min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            :class="mode === 'recount' ? 'bg-default text-highlighted shadow-xs' : 'text-muted hover:text-default'"
            @click="switchMode('recount')"
          >
            {{ INVENTORY_COPY.modeRecount }}
          </button>
        </div>

        <!-- Size selector -->
        <UFormField
          :label="INVENTORY_COPY.sizeLabel"
          :error="sizeError"
        >
          <SizeChipPicker
            v-model="selectedSizeId"
            :options="sizeChipOptions"
            :used-ids="[]"
            name="adjust-size"
            :group-label="INVENTORY_COPY.sizeLabel"
            :disabled="saving"
          />
        </UFormField>

        <!-- Current on-hand strip -->
        <div
          v-if="selectedSize"
          class="rounded-xl bg-elevated px-3.5 py-2.5 text-sm font-medium text-default tabular-nums"
        >
          {{ currentOnHandText }}
        </div>

        <!-- Offline recount notice -->
        <UAlert
          v-if="mode === 'recount' && isOffline"
          color="neutral"
          variant="subtle"
          icon="i-lucide-wifi-off"
          :title="INVENTORY_COPY.offlineRecountNotice"
        />

        <!-- Loss reason 2x2 grid -->
        <UFormField
          v-if="mode === 'loss'"
          :label="INVENTORY_COPY.reasonLabel"
        >
          <div
            role="radiogroup"
            :aria-label="INVENTORY_COPY.reasonLabel"
            class="grid grid-cols-2 gap-2"
          >
            <UButton
              v-for="r in LOSS_REASONS"
              :key="r.value"
              type="button"
              size="xl"
              :color="reason === r.value ? 'primary' : 'neutral'"
              :variant="reason === r.value ? 'soft' : 'outline'"
              :label="r.label"
              :aria-pressed="reason === r.value"
              class="min-h-11 justify-center"
              :disabled="saving"
              @click="reason = r.value"
            />
          </div>
        </UFormField>

        <!-- Quantity input -->
        <UFormField
          :label="mode === 'loss' ? INVENTORY_COPY.lossQuantityLabel : INVENTORY_COPY.recountQuantityLabel"
          :error="qtyError"
        >
          <QuantityInput
            v-model="qty"
            :eggs-per-tray="eggsPerTray"
            :label="mode === 'loss' ? INVENTORY_COPY.lossQuantityLabel : INVENTORY_COPY.recountQuantityLabel"
            :id-prefix="mode === 'loss' ? 'adjust-loss-qty' : 'adjust-recount-qty'"
            inline-labels
            :disabled="saving"
          />
        </UFormField>

        <!-- Soft warning when loss exceeds on-hand -->
        <UAlert
          v-if="softWarningText"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="softWarningText"
        />

        <!-- Recount live delta preview -->
        <div
          v-if="mode === 'recount' && selectedSize && hasEnteredQty"
          class="flex items-center justify-between gap-2 rounded-xl border border-default px-3.5 py-2.5 text-sm"
        >
          <span class="font-medium text-muted">{{ INVENTORY_COPY.recountDeltaLabel }}</span>
          <span
            v-if="recountDelta === 0"
            class="font-medium text-muted"
          >
            {{ INVENTORY_COPY.recountNoChange }}
          </span>
          <span
            v-else
            class="inline-flex items-center gap-1.5 font-bold tabular-nums"
            :class="recountDelta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'"
          >
            <UIcon
              :name="recountDelta > 0 ? 'i-lucide-trending-up' : 'i-lucide-trending-down'"
              class="size-4 shrink-0"
            />
            <span>{{ formatQtyDelta(recountDelta, eggsPerTray) }} ({{ signedEggsLabel(recountDelta) }})</span>
          </span>
        </div>

        <!-- Date -->
        <UFormField
          :label="INVENTORY_COPY.dateLabel"
          :error="dateError"
        >
          <UInput
            v-model="adjustedOn"
            type="date"
            size="xl"
            :max="today"
            :disabled="saving"
            class="w-full"
          />
        </UFormField>

        <!-- Notes -->
        <UFormField
          :label="notesRequired ? INVENTORY_COPY.notesRequired : INVENTORY_COPY.notesOptional"
          :error="notesError"
        >
          <UTextarea
            v-model="notes"
            :rows="2"
            size="xl"
            :maxlength="500"
            :placeholder="INVENTORY_COPY.notesPlaceholder"
            :disabled="saving"
            class="w-full"
          />
        </UFormField>

        <UAlert
          v-if="submitError"
          role="alert"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :title="submitError"
        />
      </form>
    </template>

    <template #footer>
      <div class="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <UButton
          type="button"
          color="neutral"
          variant="outline"
          size="xl"
          class="min-h-11 justify-center max-sm:w-full"
          :label="INVENTORY_COPY.cancel"
          :disabled="saving"
          @click="open = false"
        />
        <UButton
          type="submit"
          form="inventory-adjust-form"
          color="primary"
          size="xl"
          class="min-h-11 justify-center max-sm:w-full"
          :label="mode === 'loss' ? INVENTORY_COPY.saveLoss : INVENTORY_COPY.saveRecount"
          :loading="saving"
          :disabled="submitDisabled"
        />
      </div>
    </template>
  </UModal>
</template>
