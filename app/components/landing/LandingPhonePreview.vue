<script setup lang="ts">
import { formatLabelledQty, toEggs } from '#shared/utils/quantity'
import { REJECT_COLOR, sizeColor } from '~/utils/size-colors'

export interface LandingPhoneSize {
  id: string
  name: string
  colorSlot: number
}

const props = withDefaults(defineProps<{
  eggsPerTray?: number
  online?: boolean
  syncing?: boolean
  queuedBatches?: number
  toastMessage?: string | null
  sizes?: LandingPhoneSize[]
}>(), {
  eggsPerTray: 30,
  online: false,
  syncing: false,
  queuedBatches: 0,
  toastMessage: null,
  sizes: () => [
    { id: 'small', name: 'Small', colorSlot: 0 },
    { id: 'medium', name: 'Medium', colorSlot: 1 },
    { id: 'large', name: 'Large', colorSlot: 2 },
    { id: 'jumbo', name: 'Jumbo', colorSlot: 3 },
  ],
})

const emit = defineEmits<{
  save: [payload: { sizes: Record<string, number>, reject: number }]
}>()

const draft = reactive<Record<string, { trays: number, loose: number }>>({
  small: { trays: 0, loose: 0 },
  medium: { trays: 2, loose: 6 },
  large: { trays: 0, loose: 0 },
  jumbo: { trays: 0, loose: 0 },
  reject: { trays: 0, loose: 0 },
})

const localToast = ref<string | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | null = null

watch(() => props.toastMessage, (msg) => {
  if (!msg) return
  showToast(msg)
})

function showToast(msg: string) {
  localToast.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    localToast.value = null
  }, 2500)
}

function stepQty(key: string, part: 'trays' | 'loose', delta: number) {
  const row = draft[key]
  if (!row) return
  let next = Math.max(0, row[part] + delta)
  if (part === 'loose') next = Math.min(props.eggsPerTray - 1, next)
  row[part] = next
}

function typeQty(key: string, part: 'trays' | 'loose', raw: string) {
  const row = draft[key]
  if (!row) return
  const clean = raw.replace(/\D/g, '')
  let val = clean === '' ? 0 : Number.parseInt(clean, 10)
  if (part === 'loose') val = Math.min(props.eggsPerTray - 1, val)
  row[part] = val
}

function clearDraft() {
  for (const key of Object.keys(draft)) {
    draft[key] = { trays: 0, loose: 0 }
  }
}

function resetDefaultDraft() {
  clearDraft()
  draft.medium = { trays: 2, loose: 6 }
}

const goodEggs = computed(() =>
  props.sizes.reduce((sum, s) => {
    const row = draft[s.id] ?? { trays: 0, loose: 0 }
    return sum + toEggs(row.trays, row.loose, props.eggsPerTray)
  }, 0),
)

const rejectEggs = computed(() => {
  const row = draft.reject ?? { trays: 0, loose: 0 }
  return toEggs(row.trays, row.loose, props.eggsPerTray)
})

const liveTotalLine = computed(() => {
  const parts: string[] = []
  if (goodEggs.value > 0) parts.push(formatLabelledQty('Good', goodEggs.value, props.eggsPerTray))
  if (rejectEggs.value > 0) parts.push(formatLabelledQty('Rejects', rejectEggs.value, props.eggsPerTray))
  return parts.length > 0 ? parts.join(' · ') : 'Nothing entered yet'
})

const syncPill = computed(() => {
  if (props.syncing) {
    return {
      label: 'Syncing...',
      icon: 'i-lucide-refresh-cw',
      spin: true,
      classes: 'bg-primary/15 text-primary',
    }
  }
  if (!props.online) {
    if (props.queuedBatches > 0) {
      return {
        label: `${props.queuedBatches} saved offline`,
        icon: 'i-lucide-cloud-off',
        spin: false,
        classes: 'bg-warning/15 text-warning',
      }
    }
    return {
      label: 'Offline',
      icon: 'i-lucide-wifi-off',
      spin: false,
      classes: 'bg-elevated text-muted',
    }
  }
  return {
    label: 'Cloud synced',
    icon: 'i-lucide-cloud-check',
    spin: false,
    classes: 'bg-success/15 text-success',
  }
})

function handleSave() {
  if (goodEggs.value === 0 && rejectEggs.value === 0) {
    showToast('Enter at least one amount.')
    return
  }

  const sizeEggs: Record<string, number> = {}
  for (const s of props.sizes) {
    const row = draft[s.id] ?? { trays: 0, loose: 0 }
    sizeEggs[s.id] = toEggs(row.trays, row.loose, props.eggsPerTray)
  }
  const rej = rejectEggs.value

  clearDraft()
  if (!props.online) {
    showToast('Added to today\'s production (saved offline)')
  }
  emit('save', { sizes: sizeEggs, reject: rej })
}

defineExpose({ resetDefaultDraft })
</script>

<template>
  <div
    class="relative w-full max-w-[290px] mx-auto bg-default border-[6px] border-slate-800 dark:border-slate-700 rounded-[32px] shadow-2xl overflow-hidden flex flex-col"
    aria-label="Tamago Mobile Log Production Sheet"
  >
    <!-- Top Status Bar -->
    <div class="px-3.5 py-2 bg-elevated/60 border-b border-default flex items-center justify-between gap-2">
      <div class="flex items-center gap-1.5 text-[11px] font-bold text-highlighted">
        <span class="size-2 rounded-full bg-primary inline-block" />
        <span>Production · Today</span>
      </div>
      <span
        class="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap transition-colors"
        :class="syncPill.classes"
      >
        <UIcon
          :name="syncPill.icon"
          class="size-3"
          :class="syncPill.spin ? 'animate-spin' : ''"
        />
        <span>{{ syncPill.label }}</span>
      </span>
    </div>

    <!-- Sheet Header -->
    <div class="px-3.5 py-2.5 border-b border-default bg-default flex items-center justify-between">
      <span class="text-sm font-bold text-highlighted">Log production</span>
      <span
        class="size-7 rounded-lg inline-flex items-center justify-center text-muted"
        aria-hidden="true"
      >
        <UIcon
          name="i-lucide-x"
          class="size-4"
        />
      </span>
    </div>

    <!-- Sheet Body (compact scrollable) -->
    <div class="p-3 flex flex-col gap-2 max-h-[268px] overflow-y-auto bg-default">
      <!-- Date row -->
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-semibold text-default">Date</span>
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-default bg-elevated/40 text-xs font-semibold text-highlighted tabular-nums">
          <span>Today</span>
          <span class="text-[10px] text-primary font-bold">Auto</span>
        </span>
      </div>

      <!-- Good eggs, by size -->
      <div>
        <div class="flex items-center justify-between text-[11.5px] font-bold text-default mb-1">
          <span>Good eggs, by size</span>
          <span class="text-[10px] text-muted font-medium tabular-nums">{{ eggsPerTray }} eggs/tray</span>
        </div>

        <div
          class="grid grid-cols-2 gap-2 px-2 pb-1 text-[10px] font-semibold text-muted text-center"
          aria-hidden="true"
        >
          <span>Trays</span>
          <span>Loose</span>
        </div>

        <div class="flex flex-col gap-1.5">
          <div
            v-for="size in sizes"
            :key="size.id"
            class="bg-elevated/60 border border-default rounded-xl p-2 flex flex-col gap-1.5"
          >
            <div class="flex items-center justify-between text-[11.5px] font-bold text-highlighted">
              <span class="inline-flex items-center gap-1.5">
                <span
                  class="size-2 rounded-full bg-current inline-block"
                  :class="sizeColor(size.colorSlot).class"
                />
                <span>{{ size.name }}</span>
              </span>
            </div>

            <div class="grid grid-cols-2 gap-1.5">
              <!-- Trays -->
              <div class="grid grid-cols-[28px_minmax(0,1fr)_28px] h-8 rounded-lg overflow-hidden border border-default bg-default">
                <button
                  type="button"
                  class="flex items-center justify-center text-sm font-bold text-highlighted hover:bg-primary/10 hover:text-primary cursor-pointer"
                  :aria-label="`Decrease ${size.name} trays`"
                  @click="stepQty(size.id, 'trays', -1)"
                >
                  −
                </button>
                <input
                  type="text"
                  inputmode="numeric"
                  :value="(draft[size.id]?.trays ?? 0) > 0 ? String(draft[size.id]?.trays) : ''"
                  placeholder="0"
                  :aria-label="`${size.name} trays`"
                  class="w-full min-w-0 border-x border-default bg-default text-highlighted text-center text-xs font-bold tabular-nums focus:outline-none focus:bg-primary/10"
                  @input="typeQty(size.id, 'trays', ($event.target as HTMLInputElement).value)"
                >
                <button
                  type="button"
                  class="flex items-center justify-center text-sm font-bold text-highlighted hover:bg-primary/10 hover:text-primary cursor-pointer"
                  :aria-label="`Increase ${size.name} trays`"
                  @click="stepQty(size.id, 'trays', 1)"
                >
                  +
                </button>
              </div>

              <!-- Loose -->
              <div class="grid grid-cols-[28px_minmax(0,1fr)_28px] h-8 rounded-lg overflow-hidden border border-default bg-default">
                <button
                  type="button"
                  class="flex items-center justify-center text-sm font-bold text-highlighted hover:bg-primary/10 hover:text-primary cursor-pointer"
                  :aria-label="`Decrease ${size.name} loose`"
                  @click="stepQty(size.id, 'loose', -1)"
                >
                  −
                </button>
                <input
                  type="text"
                  inputmode="numeric"
                  :value="(draft[size.id]?.loose ?? 0) > 0 ? String(draft[size.id]?.loose) : ''"
                  placeholder="0"
                  :aria-label="`${size.name} loose eggs`"
                  class="w-full min-w-0 border-x border-default bg-default text-highlighted text-center text-xs font-bold tabular-nums focus:outline-none focus:bg-primary/10"
                  @input="typeQty(size.id, 'loose', ($event.target as HTMLInputElement).value)"
                >
                <button
                  type="button"
                  class="flex items-center justify-center text-sm font-bold text-highlighted hover:bg-primary/10 hover:text-primary cursor-pointer"
                  :aria-label="`Increase ${size.name} loose`"
                  @click="stepQty(size.id, 'loose', 1)"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Rejects (no size) -->
      <div>
        <div class="text-[11.5px] font-bold text-default mb-1 mt-0.5">
          Rejects (no size)
        </div>
        <div class="rounded-xl p-2 border border-error/30 bg-error/10 flex flex-col gap-1.5">
          <div
            class="flex items-center justify-between text-[11.5px] font-bold"
            :class="REJECT_COLOR"
          >
            <span class="inline-flex items-center gap-1.5">
              <span class="size-2 rounded-full bg-current inline-block" />
              <span>Rejects</span>
            </span>
            <span class="text-[10px] font-semibold opacity-90">Excluded from stock</span>
          </div>

          <div class="grid grid-cols-2 gap-1.5">
            <!-- Rejects Trays -->
            <div class="grid grid-cols-[28px_minmax(0,1fr)_28px] h-8 rounded-lg overflow-hidden border border-default bg-default">
              <button
                type="button"
                class="flex items-center justify-center text-sm font-bold text-highlighted hover:bg-primary/10 hover:text-primary cursor-pointer"
                aria-label="Decrease Rejects trays"
                @click="stepQty('reject', 'trays', -1)"
              >
                −
              </button>
              <input
                type="text"
                inputmode="numeric"
                :value="(draft.reject?.trays ?? 0) > 0 ? String(draft.reject?.trays) : ''"
                placeholder="0"
                aria-label="Rejects trays"
                class="w-full min-w-0 border-x border-default bg-default text-highlighted text-center text-xs font-bold tabular-nums focus:outline-none focus:bg-primary/10"
                @input="typeQty('reject', 'trays', ($event.target as HTMLInputElement).value)"
              >
              <button
                type="button"
                class="flex items-center justify-center text-sm font-bold text-highlighted hover:bg-primary/10 hover:text-primary cursor-pointer"
                aria-label="Increase Rejects trays"
                @click="stepQty('reject', 'trays', 1)"
              >
                +
              </button>
            </div>

            <!-- Rejects Loose -->
            <div class="grid grid-cols-[28px_minmax(0,1fr)_28px] h-8 rounded-lg overflow-hidden border border-default bg-default">
              <button
                type="button"
                class="flex items-center justify-center text-sm font-bold text-highlighted hover:bg-primary/10 hover:text-primary cursor-pointer"
                aria-label="Decrease Rejects loose"
                @click="stepQty('reject', 'loose', -1)"
              >
                −
              </button>
              <input
                type="text"
                inputmode="numeric"
                :value="(draft.reject?.loose ?? 0) > 0 ? String(draft.reject?.loose) : ''"
                placeholder="0"
                aria-label="Rejects loose eggs"
                class="w-full min-w-0 border-x border-default bg-default text-highlighted text-center text-xs font-bold tabular-nums focus:outline-none focus:bg-primary/10"
                @input="typeQty('reject', 'loose', ($event.target as HTMLInputElement).value)"
              >
              <button
                type="button"
                class="flex items-center justify-center text-sm font-bold text-highlighted hover:bg-primary/10 hover:text-primary cursor-pointer"
                aria-label="Increase Rejects loose"
                @click="stepQty('reject', 'loose', 1)"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Pinned Footer -->
    <div class="border-t border-default p-2.5 bg-default flex flex-col gap-2">
      <div class="text-[11px] font-semibold text-muted tabular-nums">
        {{ liveTotalLine }}
      </div>
      <div class="grid grid-cols-[auto_1fr] gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          size="sm"
          label="Cancel"
          class="min-h-9"
          @click="clearDraft"
        />
        <UButton
          color="primary"
          variant="solid"
          size="sm"
          label="Save"
          block
          class="min-h-9 font-bold"
          @click="handleSave"
        />
      </div>
    </div>

    <!-- Animated OPFS Toast -->
    <div
      v-if="localToast"
      role="status"
      aria-live="polite"
      class="absolute left-3 right-3 bottom-14 bg-slate-900 text-slate-50 text-[11px] font-semibold px-3 py-2 rounded-xl shadow-lg flex items-center gap-2 z-30"
    >
      <span class="size-2 rounded-full bg-emerald-400 shrink-0" />
      <span>{{ localToast }}</span>
    </div>

    <!-- AppBottomTabs Strip -->
    <div
      class="border-t border-default bg-elevated/40 grid grid-cols-5 py-1.5 px-1 text-center text-[9.5px] font-semibold text-muted"
      aria-hidden="true"
    >
      <span>Home</span>
      <span class="text-primary font-bold">Production</span>
      <span>Orders</span>
      <span>Sales</span>
      <span>More</span>
    </div>
  </div>
</template>
