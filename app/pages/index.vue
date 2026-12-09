<script setup lang="ts">
import { formatQty } from '#shared/utils/quantity'
import { sizeColor } from '~/utils/size-colors'

definePageMeta({
  layout: 'landing',
  auth: 'public',
})

useSeoMeta({
  title: 'Tamago — Egg Farm Production, Inventory, Orders & Sales Tracker',
  description: 'Track daily egg production in trays and loose eggs, live computed inventory by size, customer orders, deliveries, and printable invoices — even offline in the barn.',
})

const EGGS_PER_TRAY = 30

const SIZES = [
  { id: 'small', name: 'Small', colorSlot: 0 },
  { id: 'medium', name: 'Medium', colorSlot: 1 },
  { id: 'large', name: 'Large', colorSlot: 2 },
  { id: 'jumbo', name: 'Jumbo', colorSlot: 3 },
] as const

const INITIAL_TODAY: Record<string, number> = {
  small: 370,
  medium: 840,
  large: 1236,
  jumbo: 270,
  reject: 34,
}

const INITIAL_ONHAND: Record<string, number> = {
  small: 670,
  medium: 1320,
  large: 1746,
  jumbo: 540,
}

const PAST_6_DAYS_EGGS = [2420, 2610, 2380, 2790, 2550, 2680]
const WEEK_LABELS = ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Today']

// ---- Live App Sync Simulator state ----
const online = ref(false)
const syncing = ref(false)
const justSynced = ref(false)
const queuedBatches = ref(0)
const phoneToast = ref<string | null>(null)
const phonePreviewRef = ref<{ resetDefaultDraft: () => void } | null>(null)

const queuedEggs = reactive<Record<string, number>>({
  small: 0,
  medium: 0,
  large: 0,
  jumbo: 0,
  reject: 0,
})

const desktopToday = reactive<Record<string, number>>({ ...INITIAL_TODAY })
const desktopOnHand = reactive<Record<string, number>>({ ...INITIAL_ONHAND })

const desktopTodayGood = computed(() =>
  SIZES.reduce((sum, s) => sum + (desktopToday[s.id] ?? 0), 0),
)

const desktopTotalOnHand = computed(() =>
  SIZES.reduce((sum, s) => sum + (desktopOnHand[s.id] ?? 0), 0),
)

const trendBars = computed(() => {
  const all7 = [...PAST_6_DAYS_EGGS, desktopTodayGood.value]
  const maxEggs = Math.max(3000, ...all7)
  return all7.map((eggs, idx) => ({
    label: WEEK_LABELS[idx] ?? '',
    eggs,
    isToday: idx === 6,
    pct: Math.max(14, Math.round((eggs / maxEggs) * 100)),
  }))
})

function shortQty(eggs: number): string {
  const trays = Math.floor(eggs / EGGS_PER_TRAY)
  const loose = eggs % EGGS_PER_TRAY
  if (trays > 0 && loose > 0) return `${trays}t + ${loose}`
  if (trays > 0) return `${trays}t`
  return `${loose}e`
}

function flushQueueToDesktop() {
  const totalQueuedGood = SIZES.reduce((sum, s) => sum + (queuedEggs[s.id] ?? 0), 0)
  const totalQueuedRej = queuedEggs.reject ?? 0
  if (totalQueuedGood === 0 && totalQueuedRej === 0) return

  syncing.value = true
  for (const s of SIZES) {
    const q = queuedEggs[s.id] ?? 0
    desktopToday[s.id] = (desktopToday[s.id] ?? 0) + q
    desktopOnHand[s.id] = (desktopOnHand[s.id] ?? 0) + q
    queuedEggs[s.id] = 0
  }
  desktopToday.reject = (desktopToday.reject ?? 0) + totalQueuedRej
  queuedEggs.reject = 0
  queuedBatches.value = 0

  setTimeout(() => {
    syncing.value = false
    justSynced.value = true
    phoneToast.value = `Cloud synced · +${formatQty(totalQueuedGood, EGGS_PER_TRAY)} on Dashboard`
    setTimeout(() => {
      justSynced.value = false
      phoneToast.value = null
    }, 1800)
  }, 600)
}

function handlePhoneSave(payload: { sizes: Record<string, number>, reject: number }) {
  for (const s of SIZES) {
    queuedEggs[s.id] = (queuedEggs[s.id] ?? 0) + (payload.sizes[s.id] ?? 0)
  }
  queuedEggs.reject = (queuedEggs.reject ?? 0) + payload.reject
  queuedBatches.value += 1

  if (online.value) {
    flushQueueToDesktop()
  }
}

function setSignalMode(mode: 'offline' | 'online') {
  online.value = mode === 'online'
  if (online.value) {
    flushQueueToDesktop()
  }
}

function resetPlayground() {
  online.value = false
  syncing.value = false
  justSynced.value = false
  queuedBatches.value = 0
  phoneToast.value = null
  for (const s of SIZES) {
    queuedEggs[s.id] = 0
    desktopToday[s.id] = INITIAL_TODAY[s.id] ?? 0
    desktopOnHand[s.id] = INITIAL_ONHAND[s.id] ?? 0
  }
  queuedEggs.reject = 0
  desktopToday.reject = INITIAL_TODAY.reject ?? 0
  phonePreviewRef.value?.resetDefaultDraft()
}

function focusInviteForm() {
  const section = document.getElementById('request-invite')
  section?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  setTimeout(() => {
    const input = document.getElementById('invite-email') as HTMLInputElement | null
    input?.focus()
  }, 420)
}

// ---- Section 2: 5-Workflow Feature Switcher ----
type FeatureKey = 'production' | 'inventory' | 'orders' | 'sales' | 'clients'

const activeFeature = ref<FeatureKey>('production')

const featureTabs: { key: FeatureKey, label: string }[] = [
  { key: 'production', label: 'Daily Production' },
  { key: 'inventory', label: 'Computed Inventory' },
  { key: 'orders', label: 'Orders & Deliveries' },
  { key: 'sales', label: 'Sales & Invoice' },
  { key: 'clients', label: 'Clients & Prices' },
]

const featureContent: Record<FeatureKey, {
  badge: string
  title: string
  desc: string
  bullets: string[]
}> = {
  production: {
    badge: 'Daily Production',
    title: 'Log harvests in trays & loose eggs',
    desc: 'Log morning harvests in trays and loose eggs for each of your farm’s sizes. Expandable day-summary cards show good totals and red Rejects badges at a glance.',
    bullets: [
      'Two-field Trays + Loose entry backed by your farm’s eggs-per-tray setting',
      'Logging the same day twice adds cleanly to the day’s total',
      'Unsized rejects are tracked separately in red and never enter sellable stock',
    ],
  },
  inventory: {
    badge: 'Live Inventory',
    title: 'Know exactly what’s on hand by size',
    desc: 'On-hand stock calculates itself — good production minus non-voided sales, grouped by size. Tap any size card to log a loss or physical recount.',
    bullets: [
      'Orders never deduct stock until a real delivery sale is logged',
      'Clear "Owed on open orders" and "Short by" alerts per size',
      'Tap any size card to open Log loss or Recount stock',
    ],
  },
  orders: {
    badge: 'Orders & Deliveries',
    title: 'Track orders & partial deliveries',
    desc: 'Track customer orders from requested to fulfilled with optional wanted-by dates. Deliver all at once or across multiple partial deliveries without losing count.',
    bullets: [
      'Lifecycle: Requested → Confirmed → Ready → Partially Fulfilled → Fulfilled',
      'Each delivery creates a linked delivery sale and deducts stock',
      'Close short or cancel orders cleanly without touching past deliveries',
    ],
  },
  sales: {
    badge: 'Sales & Invoices',
    title: 'Deliveries, farm-gate sales & invoices',
    desc: 'Record deliveries and on-site farm-gate sales with sequential sale numbers, locked prices per tray in ₱, and clean black-on-white printable invoices.',
    bullets: [
      'Every sale is completed stock movement — no confusing pending states',
      'Snapshots each line’s price per tray so invoices never change later',
      'Void a mistaken sale safely (keeps sale number forever, restores stock)',
    ],
  },
  clients: {
    badge: 'Regular Buyers',
    title: 'Clients & default tray prices',
    desc: 'Keep regular buyers and phone numbers organized, with each client’s default price per tray pre-filled automatically whenever you start an order or sale.',
    bullets: [
      'Default price only pre-fills the form — past sales keep their frozen price',
      'Archive inactive buyers without losing their past sales or invoices',
      'Client names and phone numbers stay private and never enter URLs',
    ],
  },
}

// ---- Section 3: Barnside 3-Stage Interactive Diagram ----
const flowStage = ref(0)
const flowCaptions = [
  'Step 1: Log morning trays and rejects right next to the crates — works even in airplane mode.',
  'Step 2: Every entry saves instantly to your phone’s local storage with zero loading spinners.',
  'Step 3: Once signal returns, queued entries sync automatically to the cloud and your desktop.',
]

let flowTimer: ReturnType<typeof setInterval> | null = null

function selectFlowStage(idx: number, fromAuto = false) {
  flowStage.value = idx
  if (!fromAuto && flowTimer) {
    clearInterval(flowTimer)
    flowTimer = null
  }
}

onMounted(() => {
  if (typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    flowTimer = setInterval(() => {
      selectFlowStage((flowStage.value + 1) % 3, true)
    }, 3600)
  }
})

onBeforeUnmount(() => {
  if (flowTimer) clearInterval(flowTimer)
})

// ---- Section 5: FAQ ----
const faqItems = [
  {
    label: 'What\'s the difference between Free Offline and Cloud Sync?',
    content: 'Free Offline runs 100% on your phone or browser with zero account required — ideal if one device manages the farm. Cloud Sync adds an isolated per-farm cloud database so your data is automatically backed up and stays in sync across your phone, tablet, and desktop.',
  },
  {
    label: 'Can I start with Free Offline now and move to Cloud Sync later?',
    content: 'Yes. Start logging in Free Offline today. When you receive a Cloud Sync invite code, your existing local production, inventory, orders, sales, and clients carry over without re-entering anything.',
  },
  {
    label: 'Can I change eggs per tray or customize my egg sizes?',
    content: 'Yes. New farms start with 30 eggs per tray and Small, Medium, Large, and Jumbo sizes, and you can rename, reorder, add, or retire sizes and adjust eggs per tray anytime in Settings.',
  },
  {
    label: 'How does invite-only early access work?',
    content: 'Cloud Sync is free during early access and rolled out gradually by invite. Leave your email in the form above and we will review your request and send a single-use invite code as spots open.',
  },
  {
    label: 'Who owns my farm data?',
    content: 'You do. In Free Offline mode, your records never leave your device. In Cloud Sync mode, each farm lives in its own isolated database and is never shared across farms.',
  },
]
</script>

<template>
  <div>
    <!-- ============================================================
         1. HERO — LAYERED DUAL-DEVICE PLAYGROUND
         ============================================================ -->
    <section class="relative py-10 lg:py-16 border-b border-default bg-gradient-to-b from-primary/5 via-default to-default overflow-x-clip">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="grid grid-cols-1 lg:grid-cols-[0.84fr_1.16fr] gap-8 lg:gap-10 items-center">
          <!-- LEFT: Hero Copy + Interactive Signal Simulator -->
          <div class="flex flex-col gap-5 min-w-0">
            <div>
              <UBadge
                color="primary"
                variant="subtle"
                size="md"
                class="rounded-full"
              >
                <span class="size-2 rounded-full bg-primary inline-block motion-safe:animate-pulse" />
                <span>Offline-first · Barn-ready</span>
              </UBadge>

              <h1 class="mt-3 mb-3.5 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-highlighted leading-[1.08]">
                Track every tray from <span class="text-primary">barn to buyer.</span>
              </h1>

              <p class="text-base sm:text-lg text-muted leading-relaxed max-w-xl">
                Log morning production in trays and loose eggs, see live computed stock by size, and manage orders, deliveries, and printable invoices — even with zero signal.
              </p>

              <div class="mt-6 flex flex-col sm:flex-row flex-wrap gap-3">
                <UButton
                  to="/welcome"
                  size="xl"
                  color="primary"
                  variant="solid"
                  trailing-icon="i-lucide-arrow-right"
                  label="Try Free Offline"
                  class="w-full sm:w-auto justify-center font-bold"
                />
                <UButton
                  type="button"
                  size="xl"
                  color="neutral"
                  variant="outline"
                  icon="i-lucide-cloud"
                  label="Request Cloud Sync Invite"
                  class="w-full sm:w-auto justify-center"
                  @click="focusInviteForm"
                />
              </div>

              <p class="mt-3 text-xs sm:text-sm text-muted flex flex-wrap items-center gap-1.5">
                <span>Free offline forever · No account required ·</span>
                <NuxtLink
                  to="/login"
                  class="font-semibold text-primary hover:underline"
                >
                  Log in
                </NuxtLink>
              </p>
            </div>

            <!-- Interactive Live App Sync Simulator -->
            <div
              class="rounded-2xl border border-default bg-default p-4 shadow-sm"
              aria-label="Barnside Signal Simulator"
            >
              <div class="flex items-center justify-between gap-2 mb-2.5">
                <span class="text-xs font-bold text-highlighted">Live App Sync Simulator</span>
                <UBadge
                  :color="online ? 'success' : 'neutral'"
                  variant="subtle"
                  size="xs"
                >
                  {{ online ? 'Signal Restored · Cloud Sync' : 'Barn Mode: Offline' }}
                </UBadge>
              </div>

              <div
                class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-elevated/60 border border-default"
                role="group"
                aria-label="Connectivity mode"
              >
                <button
                  type="button"
                  class="min-h-11 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 px-2.5 transition-all cursor-pointer"
                  :class="!online ? 'bg-default text-highlighted shadow-xs border border-default' : 'text-muted hover:text-highlighted'"
                  @click="setSignalMode('offline')"
                >
                  <UIcon
                    name="i-lucide-wifi-off"
                    class="size-4 shrink-0"
                  />
                  <span>Offline in Barn</span>
                </button>
                <button
                  type="button"
                  class="min-h-11 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 px-2.5 transition-all cursor-pointer"
                  :class="online ? 'bg-success text-white shadow-sm' : 'text-muted hover:text-highlighted'"
                  @click="setSignalMode('online')"
                >
                  <UIcon
                    name="i-lucide-cloud-check"
                    class="size-4 shrink-0"
                  />
                  <span class="truncate">Back Online — Cloud Sync</span>
                </button>
              </div>

              <div class="mt-2.5 flex items-center justify-between gap-2 text-xs text-muted">
                <span v-if="!online">
                  Enter <strong class="text-highlighted">Trays</strong> + <strong class="text-highlighted">Loose</strong> on the phone, tap <strong class="text-highlighted">Save</strong>, then flip <strong class="text-highlighted">Back Online</strong>.
                </span>
                <span v-else>
                  Cloud Sync active — queued barnside logs sync straight into the Dashboard KPIs &amp; 7-day trend.
                </span>
                <button
                  type="button"
                  class="text-xs font-bold text-primary hover:bg-primary/10 px-2 py-1 rounded-md shrink-0 cursor-pointer"
                  @click="resetPlayground"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          <!-- RIGHT: LAYERED DUAL-DEVICE WORKBENCH -->
          <div class="relative min-w-0 flex flex-col gap-5 lg:block lg:min-h-[488px] lg:pt-1.5 lg:pb-[78px]">
            <!-- Animated SVG Sync Connector (Desktop lg+ only) -->
            <div
              class="hidden lg:flex absolute left-[14px] top-[62px] w-[84px] h-[86px] z-25 pointer-events-none items-center justify-center"
              aria-hidden="true"
            >
              <svg
                width="84"
                height="86"
                viewBox="0 0 84 86"
                fill="none"
              >
                <path
                  d="M 18 78 L 18 32 Q 18 18 32 18 L 74 18"
                  stroke="currentColor"
                  class="text-primary/50"
                  stroke-width="2.25"
                  stroke-dasharray="5 5"
                  stroke-linecap="round"
                  fill="none"
                />
                <circle
                  cx="18"
                  cy="78"
                  r="4"
                  class="fill-primary stroke-default"
                  stroke-width="1.8"
                />
                <path
                  d="M 69 13 L 76 18 L 69 23"
                  stroke="currentColor"
                  class="text-primary/75"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <circle
                  cx="23"
                  cy="23"
                  r="9.5"
                  class="fill-default stroke-primary"
                  stroke-width="1.8"
                />
                <circle
                  cx="23"
                  cy="23"
                  r="3.8"
                  :class="syncing ? 'fill-amber-500' : online ? 'fill-emerald-500' : 'fill-slate-400'"
                />
              </svg>
            </div>

            <!-- Mobile Phone Preview (front-left on lg+, stacked first on mobile) -->
            <div class="lg:absolute lg:left-0 lg:top-[180px] lg:z-20 lg:w-[274px] lg:[zoom:0.74]">
              <LandingPhonePreview
                ref="phonePreviewRef"
                :eggs-per-tray="EGGS_PER_TRAY"
                :online="online"
                :syncing="syncing"
                :queued-batches="queuedBatches"
                :toast-message="phoneToast"
                @save="handlePhoneSave"
              />
            </div>

            <!-- Desktop Dashboard Preview (back-right on lg+) -->
            <div
              class="lg:ml-[116px] lg:w-[calc(100%-116px)] lg:[zoom:0.76] rounded-[20px] border bg-default shadow-xl overflow-hidden transition-all duration-300"
              :class="justSynced ? 'border-success ring-3 ring-success/20' : 'border-default'"
              aria-label="Tamago Desktop Dashboard"
            >
              <!-- Browser Bar -->
              <div class="h-8 bg-elevated/70 border-b border-default flex items-center justify-between px-3">
                <div class="flex gap-1.5">
                  <span class="size-2.5 rounded-full bg-red-500/75" />
                  <span class="size-2.5 rounded-full bg-amber-500/75" />
                  <span class="size-2.5 rounded-full bg-emerald-500/75" />
                </div>
                <div class="text-[11px] font-medium text-muted bg-default border border-default rounded-md px-3 py-0.5">
                  app.tamago.farm/farm
                </div>
                <UBadge
                  v-if="queuedBatches > 0 && !online"
                  color="warning"
                  variant="subtle"
                  size="xs"
                >
                  {{ queuedBatches }} queued on phone
                </UBadge>
                <span
                  v-else
                  class="w-12"
                />
              </div>

              <!-- App Shell: Collapsed Sidebar + Main -->
              <div class="grid grid-cols-1 sm:grid-cols-[44px_minmax(0,1fr)] bg-elevated/30">
                <!-- Collapsed Icon-Only Sidebar -->
                <aside
                  class="hidden sm:flex flex-col items-center justify-between py-2.5 bg-default border-r border-default"
                  aria-hidden="true"
                >
                  <div class="flex flex-col items-center gap-2">
                    <div class="size-7 rounded-lg bg-primary/10 flex items-center justify-center">
                      <AppLogo :size="16" />
                    </div>
                    <div class="size-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
                      <UIcon
                        name="i-lucide-layout-dashboard"
                        class="size-4"
                      />
                    </div>
                    <div class="size-7 rounded-lg text-muted flex items-center justify-center">
                      <UIcon
                        name="i-lucide-egg"
                        class="size-4"
                      />
                    </div>
                    <div class="size-7 rounded-lg text-muted flex items-center justify-center">
                      <UIcon
                        name="i-lucide-clipboard-list"
                        class="size-4"
                      />
                    </div>
                    <div class="size-7 rounded-lg text-muted flex items-center justify-center">
                      <UIcon
                        name="i-lucide-receipt"
                        class="size-4"
                      />
                    </div>
                    <div class="size-7 rounded-lg text-muted flex items-center justify-center">
                      <UIcon
                        name="i-lucide-boxes"
                        class="size-4"
                      />
                    </div>
                    <div class="size-7 rounded-lg text-muted flex items-center justify-center">
                      <UIcon
                        name="i-lucide-users"
                        class="size-4"
                      />
                    </div>
                  </div>
                  <div class="size-6 rounded-full bg-primary/15 text-primary text-[10px] font-bold flex items-center justify-center">
                    M
                  </div>
                </aside>

                <!-- Main Dashboard 5-Card Grid -->
                <div class="p-3 sm:p-3.5 space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <div class="text-sm font-extrabold text-highlighted">
                        Dashboard
                      </div>
                      <div class="text-[11px] text-muted">
                        Today, Dec 8
                      </div>
                    </div>
                    <UBadge
                      :color="online ? 'success' : 'neutral'"
                      variant="subtle"
                      size="xs"
                      :icon="online ? 'i-lucide-cloud-check' : 'i-lucide-wifi-off'"
                    >
                      {{ online ? 'Cloud synced' : 'Offline' }}
                    </UBadge>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <!-- Card 1: Today's Production -->
                    <div class="rounded-xl border border-default bg-default p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div class="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted">
                          <UIcon
                            name="i-lucide-egg"
                            class="size-3.5 text-primary"
                          />
                          <span>Today's Production</span>
                        </div>
                        <div class="mt-1 text-lg font-extrabold text-highlighted tabular-nums">
                          {{ shortQty(desktopTodayGood) }}
                        </div>
                        <div class="mt-1.5 flex flex-wrap gap-1 tabular-nums">
                          <span
                            v-for="s in SIZES"
                            :key="s.id"
                            class="inline-flex items-center gap-1 text-[10px] bg-elevated/70 px-1.5 py-0.5 rounded-md"
                          >
                            <span
                              class="size-1.5 rounded-full bg-current"
                              :class="sizeColor(s.colorSlot).class"
                            />
                            <span class="text-muted">{{ s.name }}:</span>
                            <strong class="text-highlighted">{{ shortQty(desktopToday[s.id] ?? 0) }}</strong>
                          </span>
                        </div>
                      </div>
                      <div class="pt-1.5 border-t border-default flex items-center justify-between text-[10px]">
                        <span class="text-error font-semibold tabular-nums">
                          {{ desktopToday.reject }} {{ desktopToday.reject === 1 ? 'reject' : 'rejects' }}
                        </span>
                        <span class="text-primary font-semibold">Log collection</span>
                      </div>
                    </div>

                    <!-- Card 2: On Hand Now -->
                    <div class="rounded-xl border border-default bg-default p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div class="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted">
                          <UIcon
                            name="i-lucide-boxes"
                            class="size-3.5 text-success"
                          />
                          <span>On Hand Now</span>
                        </div>
                        <div class="mt-1 flex items-baseline justify-between gap-1">
                          <span class="text-lg font-extrabold text-highlighted tabular-nums">
                            {{ shortQty(desktopTotalOnHand) }}
                          </span>
                          <UBadge
                            color="success"
                            variant="subtle"
                            size="xs"
                          >
                            In Stock
                          </UBadge>
                        </div>
                        <div class="mt-1.5 space-y-1 text-[10px] tabular-nums">
                          <div
                            v-for="s in SIZES"
                            :key="s.id"
                            class="flex items-center justify-between"
                          >
                            <span class="inline-flex items-center gap-1 text-muted">
                              <span
                                class="size-1.5 rounded-full bg-current"
                                :class="sizeColor(s.colorSlot).class"
                              />
                              <span>{{ s.name }}</span>
                            </span>
                            <strong class="text-highlighted">{{ shortQty(desktopOnHand[s.id] ?? 0) }}</strong>
                          </div>
                        </div>
                      </div>
                      <div class="pt-1.5 border-t border-default flex items-center justify-between text-[10px]">
                        <span class="text-muted">Minus sales</span>
                        <span class="text-primary font-semibold">Inventory</span>
                      </div>
                    </div>

                    <!-- Card 3: Owed on Orders -->
                    <div class="rounded-xl border border-default bg-default p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div class="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted">
                          <UIcon
                            name="i-lucide-truck"
                            class="size-3.5 text-info"
                          />
                          <span>Owed on Orders</span>
                        </div>
                        <div class="mt-1 flex items-baseline justify-between gap-1">
                          <span class="text-lg font-extrabold text-highlighted tabular-nums">24t</span>
                          <UBadge
                            color="info"
                            variant="subtle"
                            size="xs"
                          >
                            Pending
                          </UBadge>
                        </div>
                        <div class="mt-1.5 space-y-1 text-[10px] tabular-nums">
                          <div class="flex items-center justify-between">
                            <span class="inline-flex items-center gap-1 text-muted">
                              <span
                                class="size-1.5 rounded-full bg-current"
                                :class="sizeColor(2).class"
                              />
                              <span>Large</span>
                            </span>
                            <strong class="text-highlighted">14t</strong>
                          </div>
                          <div class="flex items-center justify-between">
                            <span class="inline-flex items-center gap-1 text-muted">
                              <span
                                class="size-1.5 rounded-full bg-current"
                                :class="sizeColor(1).class"
                              />
                              <span>Medium</span>
                            </span>
                            <strong class="text-highlighted">10t</strong>
                          </div>
                        </div>
                      </div>
                      <div class="pt-1.5 border-t border-default flex items-center justify-between text-[10px]">
                        <span class="text-muted">Awaiting</span>
                        <span class="text-primary font-semibold">View Orders</span>
                      </div>
                    </div>

                    <!-- Card 4: Recent Sales -->
                    <div class="rounded-xl border border-default bg-default p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div class="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted">
                          <UIcon
                            name="i-lucide-receipt"
                            class="size-3.5 text-primary"
                          />
                          <span>Recent Sales</span>
                        </div>
                        <div class="mt-2 space-y-1.5 text-[10px] tabular-nums">
                          <div class="flex items-center justify-between gap-1">
                            <span class="font-bold text-highlighted truncate">Aling Nena</span>
                            <span class="text-muted shrink-0">10t · <strong class="text-highlighted">₱2,150</strong></span>
                          </div>
                          <div class="flex items-center justify-between gap-1">
                            <span class="font-bold text-highlighted truncate">San Pedro</span>
                            <span class="text-muted shrink-0">6t · <strong class="text-highlighted">₱1,170</strong></span>
                          </div>
                          <div class="flex items-center justify-between gap-1">
                            <span class="font-bold text-highlighted truncate">On-site</span>
                            <span class="text-muted shrink-0">2t · <strong class="text-highlighted">₱410</strong></span>
                          </div>
                        </div>
                      </div>
                      <div class="pt-1.5 border-t border-default flex items-center justify-between text-[10px]">
                        <span class="text-muted">Latest</span>
                        <span class="text-primary font-semibold">View Sales</span>
                      </div>
                    </div>

                    <!-- Card 5: 7-day Production Trend -->
                    <div class="sm:col-span-2 rounded-xl border border-default bg-default p-3 flex flex-col justify-between">
                      <div class="flex items-center justify-between gap-2 mb-2">
                        <div class="flex items-center gap-1.5">
                          <UIcon
                            name="i-lucide-trending-up"
                            class="size-3.5 text-primary"
                          />
                          <span class="text-xs font-extrabold text-highlighted">Production Trend</span>
                        </div>
                        <UBadge
                          color="neutral"
                          variant="subtle"
                          size="xs"
                        >
                          Last 7 days
                        </UBadge>
                      </div>
                      <div
                        class="grid grid-cols-7 gap-2 items-end h-16 pt-2"
                        aria-label="7-day daily production bar chart"
                      >
                        <div
                          v-for="bar in trendBars"
                          :key="bar.label"
                          class="flex flex-col items-center gap-1 h-full justify-end"
                        >
                          <div
                            class="w-full rounded-t-md transition-all duration-500"
                            :class="bar.isToday ? 'bg-primary' : 'bg-primary/25'"
                            :style="{ height: `${bar.pct}%` }"
                          />
                          <span
                            class="text-[9.5px] font-semibold"
                            :class="bar.isToday ? 'text-primary font-bold' : 'text-muted'"
                          >
                            {{ bar.label }}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ============================================================
         2. INTERACTIVE 5-WORKFLOW FEATURE SWITCHER
         ============================================================ -->
    <section
      id="features"
      class="py-14 sm:py-20 scroll-mt-16"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="text-center max-w-2xl mx-auto mb-10">
          <UBadge
            color="primary"
            variant="subtle"
            size="md"
            class="rounded-full mb-3"
          >
            Built for egg farms
          </UBadge>
          <h2 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-highlighted">
            Everything in trays, never spreadsheets.
          </h2>
          <p class="mt-3 text-base text-muted">
            Quick phone entry in the barn, clear numbers at your desk — built around how egg farms actually work.
          </p>
        </div>

        <!-- 5 Clickable Workflow Tabs -->
        <div
          class="flex flex-wrap justify-center gap-2 mb-8"
          role="tablist"
          aria-label="Tamago features"
        >
          <button
            v-for="tab in featureTabs"
            :key="tab.key"
            type="button"
            role="tab"
            :aria-selected="activeFeature === tab.key"
            class="min-h-11 px-4 py-2 rounded-full text-sm font-semibold border transition-all cursor-pointer"
            :class="activeFeature === tab.key
              ? 'bg-primary text-white border-primary shadow-sm'
              : 'bg-default text-muted border-default hover:text-highlighted hover:border-primary/40'"
            @click="activeFeature = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- Feature Showcase Card -->
        <div class="rounded-3xl border border-default bg-default shadow-md p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-[0.88fr_1.35fr] gap-8 items-center">
          <!-- Left Copy -->
          <div>
            <UBadge
              color="primary"
              variant="subtle"
              size="sm"
            >
              {{ featureContent[activeFeature].badge }}
            </UBadge>
            <h3 class="mt-3 text-2xl font-extrabold text-highlighted tracking-tight">
              {{ featureContent[activeFeature].title }}
            </h3>
            <p class="mt-2.5 text-sm sm:text-base text-muted leading-relaxed">
              {{ featureContent[activeFeature].desc }}
            </p>
            <ul class="mt-5 space-y-2.5">
              <li
                v-for="bullet in featureContent[activeFeature].bullets"
                :key="bullet"
                class="flex items-start gap-2.5 text-sm text-default"
              >
                <span class="size-5 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">
                  ✓
                </span>
                <span>{{ bullet }}</span>
              </li>
            </ul>
          </div>

          <!-- Right Authentic Previews -->
          <div class="grid grid-cols-1 sm:grid-cols-[235px_minmax(0,1fr)] gap-4 items-stretch">
            <!-- 1. Production Preview (ProductionDayCard.vue) -->
            <template v-if="activeFeature === 'production'">
              <div class="rounded-3xl border-4 border-slate-800 dark:border-slate-700 bg-elevated/40 p-3 flex flex-col gap-2">
                <div class="flex items-center justify-between text-xs font-bold text-highlighted pb-1.5 border-b border-default">
                  <span>Production</span>
                  <UBadge
                    color="primary"
                    variant="subtle"
                    size="xs"
                  >
                    + Log
                  </UBadge>
                </div>
                <div class="rounded-xl border border-default bg-default overflow-hidden">
                  <div class="px-2.5 py-2 flex items-center gap-2">
                    <span class="size-6 rounded-md bg-elevated text-primary flex items-center justify-center shrink-0 text-xs font-extrabold">
                      ⌄
                    </span>
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-1.5">
                        <span class="text-xs font-bold text-highlighted">Today</span>
                        <UBadge
                          color="primary"
                          variant="subtle"
                          size="xs"
                        >
                          Today
                        </UBadge>
                      </div>
                      <div class="mt-1 flex flex-wrap items-center gap-1 tabular-nums">
                        <span class="text-[10.5px] font-extrabold text-highlighted bg-elevated px-1.5 py-0.5 rounded-md">90t + 16</span>
                        <UBadge
                          color="error"
                          variant="subtle"
                          size="xs"
                        >
                          Rejects: 1t + 4
                        </UBadge>
                      </div>
                    </div>
                    <span class="text-muted font-bold text-xs">⋮</span>
                  </div>
                  <div class="border-t border-default bg-elevated/40 p-2 space-y-1 text-[10.5px] tabular-nums">
                    <div class="text-[9px] font-extrabold uppercase tracking-wider text-muted px-0.5">
                      Collection Breakdown
                    </div>
                    <div class="flex items-center gap-1.5 bg-default border border-default rounded-lg px-2 py-1">
                      <strong class="text-highlighted w-12 truncate">Small</strong>
                      <UBadge
                        color="success"
                        variant="subtle"
                        size="xs"
                      >
                        Good
                      </UBadge>
                      <strong class="ms-auto text-highlighted">12t + 10</strong>
                    </div>
                    <div class="flex items-center gap-1.5 bg-default border border-default rounded-lg px-2 py-1">
                      <strong class="text-highlighted w-12 truncate">Medium</strong>
                      <UBadge
                        color="success"
                        variant="subtle"
                        size="xs"
                      >
                        Good
                      </UBadge>
                      <strong class="ms-auto text-highlighted">28t</strong>
                    </div>
                    <div class="flex items-center gap-1.5 bg-default border border-default rounded-lg px-2 py-1">
                      <strong class="text-highlighted w-12 truncate">Large</strong>
                      <UBadge
                        color="success"
                        variant="subtle"
                        size="xs"
                      >
                        Good
                      </UBadge>
                      <strong class="ms-auto text-highlighted">41t + 6</strong>
                    </div>
                    <div class="flex items-center gap-1.5 bg-default border border-error/30 rounded-lg px-2 py-1">
                      <span class="text-muted font-bold w-12">—</span>
                      <UBadge
                        color="error"
                        variant="subtle"
                        size="xs"
                      >
                        Reject
                      </UBadge>
                      <strong class="ms-auto text-error">1t + 4</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div class="rounded-2xl border border-default bg-elevated/40 p-4 flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div>
                    <div class="text-sm font-extrabold text-highlighted">
                      Production History
                    </div>
                    <div class="text-xs text-muted">
                      Expandable daily summaries by size &amp; rejects
                    </div>
                  </div>
                  <UBadge
                    color="primary"
                    variant="subtle"
                    size="xs"
                  >
                    + Log production
                  </UBadge>
                </div>
                <div class="rounded-xl border border-default bg-default overflow-hidden">
                  <div class="px-3 py-2.5 flex items-center gap-2">
                    <span class="size-6 rounded-md bg-elevated text-primary flex items-center justify-center shrink-0 text-xs font-extrabold">
                      ⌄
                    </span>
                    <div class="flex items-center gap-1.5 flex-1 min-w-0">
                      <span class="text-xs font-bold text-highlighted">Today, Dec 8</span>
                      <UBadge
                        color="primary"
                        variant="subtle"
                        size="xs"
                      >
                        Today
                      </UBadge>
                    </div>
                    <div class="flex items-center gap-1.5 tabular-nums">
                      <span class="text-xs font-extrabold text-highlighted bg-elevated px-2 py-0.5 rounded-md">90t + 16</span>
                      <UBadge
                        color="error"
                        variant="subtle"
                        size="xs"
                      >
                        Rejects: 1t + 4
                      </UBadge>
                      <span class="text-muted font-bold text-xs px-0.5">⋮</span>
                    </div>
                  </div>
                  <div class="border-t border-default bg-elevated/40 p-2.5 space-y-1.5 text-xs tabular-nums">
                    <div class="text-[9.5px] font-extrabold uppercase tracking-wider text-muted px-0.5">
                      Collection Breakdown
                    </div>
                    <div class="flex items-center gap-2 bg-default border border-default rounded-lg px-2.5 py-1.5">
                      <strong class="text-highlighted w-20">Large</strong>
                      <UBadge
                        color="success"
                        variant="subtle"
                        size="xs"
                      >
                        Good
                      </UBadge>
                      <strong class="ms-auto text-highlighted">41 trays, 6 eggs</strong>
                    </div>
                    <div class="flex items-center gap-2 bg-default border border-default rounded-lg px-2.5 py-1.5">
                      <strong class="text-highlighted w-20">Medium</strong>
                      <UBadge
                        color="success"
                        variant="subtle"
                        size="xs"
                      >
                        Good
                      </UBadge>
                      <strong class="ms-auto text-highlighted">28 trays</strong>
                    </div>
                    <div class="flex items-center gap-2 bg-default border border-error/30 rounded-lg px-2.5 py-1.5">
                      <span class="text-muted font-bold w-20">—</span>
                      <UBadge
                        color="error"
                        variant="subtle"
                        size="xs"
                      >
                        Reject
                      </UBadge>
                      <strong class="ms-auto text-error">1 tray, 4 eggs</strong>
                    </div>
                  </div>
                </div>
                <div class="rounded-xl border border-default bg-default px-3 py-2.5 flex items-center gap-2">
                  <span class="size-6 rounded-md bg-elevated text-muted flex items-center justify-center shrink-0 text-xs font-extrabold">
                    ›
                  </span>
                  <span class="text-xs font-bold text-highlighted flex-1">Yesterday, Dec 7</span>
                  <div class="flex items-center gap-1.5 tabular-nums">
                    <span class="text-xs font-extrabold text-highlighted bg-elevated px-2 py-0.5 rounded-md">88t + 12</span>
                    <UBadge
                      color="error"
                      variant="subtle"
                      size="xs"
                    >
                      Rejects: 22 eggs
                    </UBadge>
                    <span class="text-muted font-bold text-xs px-0.5">⋮</span>
                  </div>
                </div>
              </div>
            </template>

            <!-- 2. Inventory Preview (InventorySizeCard.vue) -->
            <template v-else-if="activeFeature === 'inventory'">
              <div class="rounded-3xl border-4 border-slate-800 dark:border-slate-700 bg-elevated/40 p-3 flex flex-col gap-2">
                <div class="flex items-center justify-between text-xs font-bold text-highlighted pb-1.5 border-b border-default">
                  <span>Inventory</span>
                  <span class="text-success tabular-nums">142t + 16</span>
                </div>
                <div class="rounded-xl border border-default bg-default p-2.5 space-y-1.5">
                  <div class="flex items-center justify-between gap-1">
                    <span
                      class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-current/25 bg-current/10 text-[11px] font-bold"
                      :class="sizeColor(2).class"
                    >
                      <span class="size-1.5 rounded-full bg-current" />
                      <span>Large</span>
                    </span>
                    <UBadge
                      color="success"
                      variant="subtle"
                      size="xs"
                    >
                      ✓ In Stock
                    </UBadge>
                  </div>
                  <div>
                    <div class="text-lg font-extrabold text-highlighted tabular-nums leading-tight">
                      58t + 6
                    </div>
                    <div class="text-[10px] text-muted font-semibold tabular-nums">
                      1,746 eggs on hand
                    </div>
                  </div>
                  <div class="pt-1.5 border-t border-default space-y-1">
                    <div class="flex items-center justify-between text-[10.5px]">
                      <span class="text-info font-semibold">Owed:</span>
                      <UBadge
                        color="info"
                        variant="subtle"
                        size="xs"
                      >
                        14 trays
                      </UBadge>
                    </div>
                    <div class="text-right text-[10px] text-muted font-semibold">
                      Adjust stock ›
                    </div>
                  </div>
                </div>
                <div class="rounded-xl border border-default bg-default p-2.5 space-y-1.5">
                  <div class="flex items-center justify-between gap-1">
                    <span
                      class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-current/25 bg-current/10 text-[11px] font-bold"
                      :class="sizeColor(3).class"
                    >
                      <span class="size-1.5 rounded-full bg-current" />
                      <span>Jumbo</span>
                    </span>
                    <UBadge
                      color="success"
                      variant="subtle"
                      size="xs"
                    >
                      ✓ In Stock
                    </UBadge>
                  </div>
                  <div>
                    <div class="text-lg font-extrabold text-highlighted tabular-nums leading-tight">
                      18t
                    </div>
                    <div class="text-[10px] text-muted font-semibold tabular-nums">
                      540 eggs on hand
                    </div>
                  </div>
                  <div class="pt-1.5 border-t border-default flex items-center justify-between text-[10.5px]">
                    <span class="text-info font-semibold">Owed:</span>
                    <UBadge
                      color="error"
                      variant="subtle"
                      size="xs"
                    >
                      Short by 2t
                    </UBadge>
                  </div>
                </div>
              </div>

              <div class="rounded-2xl border border-default bg-elevated/40 p-4 flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div>
                    <div class="text-sm font-extrabold text-highlighted">
                      Stock on Hand
                    </div>
                    <div class="text-xs text-muted">
                      Updates automatically · Tap any size to recount or log loss
                    </div>
                  </div>
                  <UBadge
                    color="success"
                    variant="subtle"
                    size="xs"
                    class="tabular-nums"
                  >
                    Total: 142t + 16
                  </UBadge>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div class="rounded-xl border border-default bg-default p-3 space-y-2">
                    <div class="flex items-center justify-between gap-1">
                      <span
                        class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-current/25 bg-current/10 text-[11px] font-bold"
                        :class="sizeColor(0).class"
                      >
                        <span class="size-1.5 rounded-full bg-current" />
                        <span>Small</span>
                      </span>
                      <UBadge
                        color="success"
                        variant="subtle"
                        size="xs"
                      >
                        ✓ In Stock
                      </UBadge>
                    </div>
                    <div>
                      <div class="text-xl font-extrabold text-highlighted tabular-nums leading-tight">
                        22t + 10
                      </div>
                      <div class="text-[10.5px] text-muted font-semibold tabular-nums">
                        670 eggs on hand
                      </div>
                    </div>
                    <div class="pt-2 border-t border-default space-y-1 text-[10.5px]">
                      <div class="flex items-center justify-between">
                        <span class="text-muted">Owed:</span>
                        <strong class="text-muted tabular-nums">0 trays</strong>
                      </div>
                      <div class="text-right text-[10px] text-muted font-semibold">
                        Adjust stock ›
                      </div>
                    </div>
                  </div>
                  <div class="rounded-xl border border-default bg-default p-3 space-y-2">
                    <div class="flex items-center justify-between gap-1">
                      <span
                        class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-current/25 bg-current/10 text-[11px] font-bold"
                        :class="sizeColor(1).class"
                      >
                        <span class="size-1.5 rounded-full bg-current" />
                        <span>Medium</span>
                      </span>
                      <UBadge
                        color="success"
                        variant="subtle"
                        size="xs"
                      >
                        ✓ In Stock
                      </UBadge>
                    </div>
                    <div>
                      <div class="text-xl font-extrabold text-highlighted tabular-nums leading-tight">
                        44t
                      </div>
                      <div class="text-[10.5px] text-muted font-semibold tabular-nums">
                        1,320 eggs on hand
                      </div>
                    </div>
                    <div class="pt-2 border-t border-default space-y-1 text-[10.5px]">
                      <div class="flex items-center justify-between">
                        <span class="text-info font-semibold">Owed:</span>
                        <UBadge
                          color="info"
                          variant="subtle"
                          size="xs"
                        >
                          10 trays
                        </UBadge>
                      </div>
                      <div class="text-right text-[10px] text-muted font-semibold">
                        Adjust stock ›
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </template>

            <!-- 3. Orders Preview (OrdersList.vue) -->
            <template v-else-if="activeFeature === 'orders'">
              <div class="rounded-3xl border-4 border-slate-800 dark:border-slate-700 bg-elevated/40 p-3 flex flex-col gap-2">
                <div class="flex items-center justify-between text-xs font-bold text-highlighted pb-1.5 border-b border-default">
                  <span>Orders</span>
                  <UBadge
                    color="primary"
                    variant="subtle"
                    size="xs"
                  >
                    + Add order
                  </UBadge>
                </div>
                <div class="rounded-xl border border-default bg-default p-2.5 space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-muted tabular-nums">#O-0084</span>
                    <UBadge
                      color="primary"
                      variant="subtle"
                      size="xs"
                    >
                      Ready
                    </UBadge>
                  </div>
                  <div class="text-xs font-bold text-highlighted">
                    Aling Nena Store
                  </div>
                  <div class="text-[11px] text-muted tabular-nums">
                    Wanted Tue, Dec 9 · 14t Large
                  </div>
                  <div class="flex items-center justify-between pt-1">
                    <strong class="text-xs text-highlighted tabular-nums">₱3,010.00</strong>
                    <span class="px-2 py-0.5 rounded-md bg-primary text-white text-[10px] font-bold">Deliver</span>
                  </div>
                </div>
                <div class="rounded-xl border border-default bg-default p-2.5 space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-muted tabular-nums">#O-0083</span>
                    <UBadge
                      color="info"
                      variant="subtle"
                      size="xs"
                    >
                      Partial
                    </UBadge>
                  </div>
                  <div class="text-xs font-bold text-highlighted">
                    San Pedro Bakery
                  </div>
                  <div class="text-[10.5px] font-semibold text-info tabular-nums">
                    6t / 16t Medium delivered
                  </div>
                  <div class="h-1.5 rounded-full bg-elevated overflow-hidden">
                    <div class="h-full bg-info w-[38%]" />
                  </div>
                </div>
              </div>

              <div class="rounded-2xl border border-default bg-elevated/40 p-4 flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div>
                    <div class="text-sm font-extrabold text-highlighted">
                      Open Orders
                    </div>
                    <div class="text-xs text-muted">
                      Orders never deduct stock until you log a delivery
                    </div>
                  </div>
                  <UBadge
                    color="primary"
                    variant="subtle"
                    size="xs"
                  >
                    + Add order
                  </UBadge>
                </div>
                <div class="rounded-xl border border-default bg-default overflow-x-auto">
                  <table class="w-full text-xs">
                    <thead class="bg-elevated/60 text-muted text-[10px] uppercase">
                      <tr>
                        <th class="text-left px-3 py-2">
                          Order
                        </th>
                        <th class="text-left px-3 py-2">
                          Client
                        </th>
                        <th class="text-left px-3 py-2">
                          Progress
                        </th>
                        <th class="text-right px-3 py-2">
                          Total
                        </th>
                        <th class="text-right px-3 py-2">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-default tabular-nums">
                      <tr>
                        <td class="px-3 py-2">
                          <div class="font-bold text-highlighted">
                            #O-0084
                          </div>
                          <div class="text-[10px] text-muted">
                            Wanted Dec 9
                          </div>
                        </td>
                        <td class="px-3 py-2 font-semibold text-highlighted">
                          Aling Nena Store
                        </td>
                        <td class="px-3 py-2">
                          <div class="text-muted text-[11px]">
                            0 / 14t Large
                          </div>
                          <div class="h-1.5 rounded-full bg-elevated overflow-hidden mt-1">
                            <div class="h-full bg-info w-0" />
                          </div>
                        </td>
                        <td class="px-3 py-2 text-right font-bold text-highlighted">
                          ₱3,010.00
                        </td>
                        <td class="px-3 py-2 text-right">
                          <UBadge
                            color="primary"
                            variant="subtle"
                            size="xs"
                          >
                            Ready
                          </UBadge>
                        </td>
                      </tr>
                      <tr>
                        <td class="px-3 py-2">
                          <div class="font-bold text-highlighted">
                            #O-0083
                          </div>
                          <div class="text-[10px] text-muted">
                            Dec 8
                          </div>
                        </td>
                        <td class="px-3 py-2 font-semibold text-highlighted">
                          San Pedro Bakery
                        </td>
                        <td class="px-3 py-2">
                          <div class="text-info font-semibold text-[11px]">
                            6t / 16t Medium
                          </div>
                          <div class="h-1.5 rounded-full bg-elevated overflow-hidden mt-1">
                            <div class="h-full bg-info w-[38%]" />
                          </div>
                        </td>
                        <td class="px-3 py-2 text-right font-bold text-highlighted">
                          ₱3,120.00
                        </td>
                        <td class="px-3 py-2 text-right">
                          <UBadge
                            color="info"
                            variant="subtle"
                            size="xs"
                          >
                            Partial
                          </UBadge>
                        </td>
                      </tr>
                      <tr>
                        <td class="px-3 py-2">
                          <div class="font-bold text-highlighted">
                            #O-0082
                          </div>
                          <div class="text-[10px] text-muted">
                            Wanted Dec 10
                          </div>
                        </td>
                        <td class="px-3 py-2 font-semibold text-highlighted">
                          Lipa Market Stall
                        </td>
                        <td class="px-3 py-2">
                          <div class="text-muted text-[11px]">
                            0 / 20t Jumbo
                          </div>
                          <div class="h-1.5 rounded-full bg-elevated overflow-hidden mt-1">
                            <div class="h-full bg-info w-0" />
                          </div>
                        </td>
                        <td class="px-3 py-2 text-right font-bold text-highlighted">
                          ₱4,600.00
                        </td>
                        <td class="px-3 py-2 text-right">
                          <UBadge
                            color="success"
                            variant="subtle"
                            size="xs"
                          >
                            Confirmed
                          </UBadge>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </template>

            <!-- 4. Sales & Invoice Preview -->
            <template v-else-if="activeFeature === 'sales'">
              <div class="rounded-3xl border-4 border-slate-800 dark:border-slate-700 bg-elevated/40 p-3 flex flex-col gap-2">
                <div class="flex items-center justify-between text-xs font-bold text-highlighted pb-1.5 border-b border-default">
                  <span>Sales</span>
                  <UBadge
                    color="primary"
                    variant="subtle"
                    size="xs"
                  >
                    + Add sale
                  </UBadge>
                </div>
                <div class="rounded-xl border border-default bg-default p-2.5 space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-highlighted tabular-nums">#S-0142 · Dec 8</span>
                    <UBadge
                      color="info"
                      variant="subtle"
                      size="xs"
                    >
                      Delivery
                    </UBadge>
                  </div>
                  <div class="text-xs font-bold text-highlighted">
                    Aling Nena Store
                  </div>
                  <div class="text-[10.5px] text-muted">
                    Large 10t · Medium 6t
                  </div>
                  <div class="flex items-center justify-between pt-1">
                    <span class="text-[10px] text-muted">From #O-0084</span>
                    <strong class="text-xs text-highlighted tabular-nums">₱3,320.00</strong>
                  </div>
                </div>
                <div class="rounded-xl border border-default bg-default p-2.5 space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-highlighted tabular-nums">#S-0141 · Dec 8</span>
                    <UBadge
                      color="primary"
                      variant="subtle"
                      size="xs"
                    >
                      On-site
                    </UBadge>
                  </div>
                  <div class="flex items-center justify-between text-[11px]">
                    <span class="text-muted">Walk-in · Small 4t</span>
                    <strong class="text-highlighted tabular-nums">₱740.00</strong>
                  </div>
                </div>
              </div>

              <div class="rounded-2xl border border-default bg-elevated/40 p-4 flex items-center">
                <div class="w-full rounded-xl bg-white text-neutral-900 border border-neutral-300 p-4 shadow-xs text-xs tabular-nums">
                  <div class="font-extrabold text-xs">
                    Sunrise Poultry Farm
                  </div>
                  <div class="font-extrabold text-base mb-1.5">
                    Invoice #S-0142
                  </div>
                  <div class="flex flex-wrap gap-3 text-[11px] text-neutral-600 mb-2">
                    <span><strong>Date:</strong> Dec 8, 2026</span>
                    <span><strong>Type:</strong> Delivery</span>
                    <span><strong>Bill to:</strong> Aling Nena Store</span>
                  </div>
                  <table class="w-full border-collapse">
                    <thead>
                      <tr class="border-b-2 border-neutral-900 text-left text-[10.5px]">
                        <th class="py-1">
                          Size
                        </th>
                        <th class="py-1">
                          Qty
                        </th>
                        <th class="py-1 text-right">
                          Price/tray
                        </th>
                        <th class="py-1 text-right">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-neutral-300">
                      <tr>
                        <td class="py-1.5 font-bold">
                          Large
                        </td>
                        <td class="py-1.5">
                          10 trays
                        </td>
                        <td class="py-1.5 text-right">
                          ₱215.00
                        </td>
                        <td class="py-1.5 text-right font-bold">
                          ₱2,150.00
                        </td>
                      </tr>
                      <tr>
                        <td class="py-1.5 font-bold">
                          Medium
                        </td>
                        <td class="py-1.5">
                          6 trays
                        </td>
                        <td class="py-1.5 text-right">
                          ₱195.00
                        </td>
                        <td class="py-1.5 text-right font-bold">
                          ₱1,170.00
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div class="mt-2.5 text-right text-sm font-extrabold">
                    Total: ₱3,320.00
                  </div>
                </div>
              </div>
            </template>

            <!-- 5. Clients Preview -->
            <template v-else>
              <div class="rounded-3xl border-4 border-slate-800 dark:border-slate-700 bg-elevated/40 p-3 flex flex-col gap-2">
                <div class="flex items-center justify-between text-xs font-bold text-highlighted pb-1.5 border-b border-default">
                  <span>Clients</span>
                  <span class="text-[11px] text-muted">14 customers</span>
                </div>
                <div
                  v-for="client in [
                    { initials: 'AN', name: 'Aling Nena Store', meta: '0917-555-0142 · ₱215/t' },
                    { initials: 'SP', name: 'San Pedro Bakery', meta: '0918-555-0198 · ₱195/t' },
                    { initials: 'LM', name: 'Lipa Market Stall', meta: '— · ₱230/t' },
                  ]"
                  :key="client.initials"
                  class="rounded-xl border border-default bg-default p-2 flex items-center justify-between gap-2"
                >
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="size-7 rounded-full bg-primary/15 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">
                      {{ client.initials }}
                    </span>
                    <div class="min-w-0">
                      <div class="text-xs font-bold text-highlighted truncate">
                        {{ client.name }}
                      </div>
                      <div class="text-[10px] text-muted tabular-nums truncate">
                        {{ client.meta }}
                      </div>
                    </div>
                  </div>
                  <UBadge
                    color="success"
                    variant="subtle"
                    size="xs"
                  >
                    Active
                  </UBadge>
                </div>
              </div>

              <div class="rounded-2xl border border-default bg-elevated/40 p-4 flex flex-col gap-3">
                <div class="flex items-center justify-between">
                  <div>
                    <div class="text-sm font-extrabold text-highlighted">
                      Active Clients
                    </div>
                    <div class="text-xs text-muted">
                      Auto-fills each buyer’s default tray price on new orders &amp; sales
                    </div>
                  </div>
                  <UBadge
                    color="primary"
                    variant="subtle"
                    size="xs"
                  >
                    + Add client
                  </UBadge>
                </div>
                <div class="rounded-xl border border-default bg-default overflow-x-auto">
                  <table class="w-full text-xs">
                    <thead class="bg-elevated/60 text-muted text-[10px] uppercase">
                      <tr>
                        <th class="text-left px-3 py-2">
                          Client
                        </th>
                        <th class="text-left px-3 py-2">
                          Phone
                        </th>
                        <th class="text-right px-3 py-2">
                          Status
                        </th>
                        <th class="w-6 px-2 py-2" />
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-default tabular-nums">
                      <tr>
                        <td class="px-3 py-2">
                          <div class="flex items-center gap-2">
                            <span class="size-6 rounded-full bg-primary/15 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">
                              AN
                            </span>
                            <div>
                              <div class="font-bold text-highlighted">
                                Aling Nena Store
                              </div>
                              <div class="text-[10px] text-muted">
                                Default: ₱215.00 / tray
                              </div>
                            </div>
                          </div>
                        </td>
                        <td class="px-3 py-2 text-muted">
                          0917-555-0142
                        </td>
                        <td class="px-3 py-2 text-right">
                          <UBadge
                            color="success"
                            variant="subtle"
                            size="xs"
                          >
                            Active
                          </UBadge>
                        </td>
                        <td class="px-2 py-2 text-muted font-bold text-center">
                          ⋮
                        </td>
                      </tr>
                      <tr>
                        <td class="px-3 py-2">
                          <div class="flex items-center gap-2">
                            <span class="size-6 rounded-full bg-primary/15 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">
                              SP
                            </span>
                            <div>
                              <div class="font-bold text-highlighted">
                                San Pedro Bakery
                              </div>
                              <div class="text-[10px] text-muted">
                                Default: ₱195.00 / tray
                              </div>
                            </div>
                          </div>
                        </td>
                        <td class="px-3 py-2 text-muted">
                          0918-555-0198
                        </td>
                        <td class="px-3 py-2 text-right">
                          <UBadge
                            color="success"
                            variant="subtle"
                            size="xs"
                          >
                            Active
                          </UBadge>
                        </td>
                        <td class="px-2 py-2 text-muted font-bold text-center">
                          ⋮
                        </td>
                      </tr>
                      <tr>
                        <td class="px-3 py-2">
                          <div class="flex items-center gap-2">
                            <span class="size-6 rounded-full bg-primary/15 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">
                              LM
                            </span>
                            <div>
                              <div class="font-bold text-highlighted">
                                Lipa Market Stall
                              </div>
                              <div class="text-[10px] text-muted">
                                Default: ₱230.00 / tray
                              </div>
                            </div>
                          </div>
                        </td>
                        <td class="px-3 py-2 text-muted">
                          —
                        </td>
                        <td class="px-3 py-2 text-right">
                          <UBadge
                            color="success"
                            variant="subtle"
                            size="xs"
                          >
                            Active
                          </UBadge>
                        </td>
                        <td class="px-2 py-2 text-muted font-bold text-center">
                          ⋮
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </section>

    <!-- ============================================================
         3. BARNSIDE OFFLINE-FIRST FLOW
         ============================================================ -->
    <section class="py-14 sm:py-20 bg-elevated/40 border-y border-default">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-[0.92fr_1.08fr] gap-10 items-center">
        <div>
          <UBadge
            color="success"
            variant="subtle"
            size="md"
            class="rounded-full mb-3"
          >
            Works offline in the barn
          </UBadge>
          <h2 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-highlighted leading-tight">
            Works in the barn when the signal drops.
          </h2>
          <p class="mt-3 text-base text-muted leading-relaxed">
            Everything saves straight to your phone with zero waiting and no loading spinners. When you head back to the house or get reception, Cloud Sync backs up your day automatically.
          </p>
          <ul class="mt-6 space-y-3">
            <li class="flex items-start gap-2.5 text-sm text-default">
              <span class="size-5 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">✓</span>
              <span><strong class="text-highlighted">Instant saves, zero signal needed:</strong> Enter trays and loose eggs right beside the crates — even in airplane mode.</span>
            </li>
            <li class="flex items-start gap-2.5 text-sm text-default">
              <span class="size-5 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">✓</span>
              <span><strong class="text-highlighted">Opens like a native app:</strong> Add Tamago to your phone’s home screen and open your farm in one tap.</span>
            </li>
            <li class="flex items-start gap-2.5 text-sm text-default">
              <span class="size-5 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">✓</span>
              <span><strong class="text-highlighted">Automatic cloud backup:</strong> Stay Free Offline forever, or turn on Cloud Sync with an invite to view your farm on desktop too.</span>
            </li>
          </ul>
        </div>

        <div class="rounded-3xl border border-default bg-default p-5 shadow-md space-y-4">
          <div
            class="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-2.5"
            role="group"
            aria-label="How Tamago works offline in the barn and syncs to the cloud"
          >
            <!-- Stage 1 -->
            <button
              type="button"
              class="rounded-2xl border p-3.5 flex flex-col items-center text-center gap-2 transition-all cursor-pointer"
              :class="flowStage === 0 ? 'border-primary bg-default shadow-sm ring-2 ring-primary/20' : 'border-default bg-elevated/40'"
              @click="selectFlowStage(0)"
            >
              <span class="size-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <UIcon
                  name="i-lucide-warehouse"
                  class="size-6"
                />
              </span>
              <div>
                <div class="text-xs font-extrabold text-highlighted">
                  1. In the Barn
                </div>
                <div class="text-[11px] text-muted">
                  No signal needed
                </div>
              </div>
            </button>

            <UIcon
              name="i-lucide-arrow-right"
              class="size-5 text-primary mx-auto rotate-90 sm:rotate-0"
              aria-hidden="true"
            />

            <!-- Stage 2 -->
            <button
              type="button"
              class="rounded-2xl border p-3.5 flex flex-col items-center text-center gap-2 transition-all cursor-pointer"
              :class="flowStage === 1 ? 'border-primary bg-default shadow-sm ring-2 ring-primary/20' : 'border-default bg-elevated/40'"
              @click="selectFlowStage(1)"
            >
              <span class="size-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <UIcon
                  name="i-lucide-smartphone"
                  class="size-6"
                />
              </span>
              <div>
                <div class="text-xs font-extrabold text-highlighted">
                  2. Saved on Phone
                </div>
                <div class="text-[11px] text-muted">
                  Instant local storage
                </div>
              </div>
            </button>

            <UIcon
              name="i-lucide-arrow-right"
              class="size-5 text-success mx-auto rotate-90 sm:rotate-0"
              aria-hidden="true"
            />

            <!-- Stage 3 -->
            <button
              type="button"
              class="rounded-2xl border p-3.5 flex flex-col items-center text-center gap-2 transition-all cursor-pointer"
              :class="flowStage === 2 ? 'border-success bg-default shadow-sm ring-2 ring-success/20' : 'border-default bg-elevated/40'"
              @click="selectFlowStage(2)"
            >
              <span class="size-11 rounded-xl bg-success/10 text-success flex items-center justify-center">
                <UIcon
                  name="i-lucide-cloud-check"
                  class="size-6"
                />
              </span>
              <div>
                <div class="text-xs font-extrabold text-highlighted">
                  3. Cloud Sync
                </div>
                <div class="text-[11px] text-muted">
                  Backed up &amp; on desktop
                </div>
              </div>
            </button>
          </div>

          <div class="rounded-xl border border-default bg-elevated/50 px-4 py-3 text-xs sm:text-sm text-default text-center">
            {{ flowCaptions[flowStage] }}
          </div>

          <div class="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-default">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-elevated text-muted cursor-pointer transition-all"
              :class="flowStage === 0 ? 'ring-2 ring-primary' : ''"
              @click="selectFlowStage(0)"
            >
              <UIcon
                name="i-lucide-wifi-off"
                class="size-3.5"
              />
              <span>Offline</span>
            </button>
            <span class="text-muted font-bold">→</span>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-warning/15 text-warning cursor-pointer transition-all"
              :class="flowStage === 1 ? 'ring-2 ring-primary' : ''"
              @click="selectFlowStage(1)"
            >
              <UIcon
                name="i-lucide-cloud-off"
                class="size-3.5"
              />
              <span>3 saved offline</span>
            </button>
            <span class="text-muted font-bold">→</span>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-success/15 text-success cursor-pointer transition-all"
              :class="flowStage === 2 ? 'ring-2 ring-success' : ''"
              @click="selectFlowStage(2)"
            >
              <UIcon
                name="i-lucide-cloud-check"
                class="size-3.5"
              />
              <span>Cloud synced</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- ============================================================
         4. REQUEST CLOUD SYNC INVITE (#request-invite)
         ============================================================ -->
    <section
      id="request-invite"
      class="py-14 sm:py-20 scroll-mt-16"
    >
      <div class="max-w-2xl mx-auto px-4 sm:px-6">
        <UCard class="rounded-3xl shadow-md">
          <div class="space-y-5">
            <div>
              <UBadge
                color="primary"
                variant="subtle"
                size="sm"
                class="rounded-full"
              >
                Early Access · Invite-Only
              </UBadge>
              <h2 class="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-highlighted">
                Want automatic backup and multi-device Cloud Sync?
              </h2>
              <p class="mt-2 text-sm sm:text-base text-muted">
                Cloud Sync is free during early access. Leave your email and we’ll send an invite code as spots open.
              </p>
            </div>

            <LandingInviteRequestForm />

            <div class="pt-3 border-t border-default flex flex-wrap items-center justify-center gap-2 text-xs text-muted">
              <span>Already have an invite?</span>
              <NuxtLink
                to="/welcome"
                class="font-semibold text-primary hover:underline"
              >
                Redeem on Welcome
              </NuxtLink>
              <span>·</span>
              <NuxtLink
                to="/login"
                class="font-semibold text-primary hover:underline"
              >
                Log in
              </NuxtLink>
            </div>
          </div>
        </UCard>
      </div>
    </section>

    <!-- ============================================================
         5. FAQ (#faq)
         ============================================================ -->
    <section
      id="faq"
      class="py-14 sm:py-20 bg-elevated/40 border-t border-default scroll-mt-16"
    >
      <div class="max-w-3xl mx-auto px-4 sm:px-6">
        <div class="text-center mb-10">
          <UBadge
            color="neutral"
            variant="subtle"
            size="md"
            class="rounded-full mb-3"
          >
            Common Questions
          </UBadge>
          <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-highlighted">
            Frequently asked questions
          </h2>
        </div>

        <UAccordion
          :items="faqItems"
          :ui="{
            item: 'bg-default border border-default rounded-2xl px-4 mb-3 last:mb-0',
            trigger: 'min-h-13 font-bold text-highlighted text-left',
            body: 'text-sm text-muted leading-relaxed pb-4',
          }"
        />
      </div>
    </section>

    <!-- ============================================================
         6. FINAL CTA BANNER
         ============================================================ -->
    <section class="py-14 sm:py-20">
      <div class="max-w-4xl mx-auto px-4 sm:px-6">
        <div class="rounded-3xl border border-primary/25 bg-primary/5 p-8 sm:p-12 text-center space-y-5">
          <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-highlighted">
            Ready for tomorrow's morning count?
          </h2>
          <p class="text-sm sm:text-base text-muted max-w-xl mx-auto">
            Start logging trays and loose eggs on your phone in under a minute — free offline, or request an invite for Cloud Sync.
          </p>
          <div class="flex flex-col sm:flex-row justify-center gap-3">
            <UButton
              to="/welcome"
              size="xl"
              color="primary"
              variant="solid"
              trailing-icon="i-lucide-arrow-right"
              label="Try Free Offline"
              class="w-full sm:w-auto justify-center font-bold"
            />
            <UButton
              to="/pricing"
              size="xl"
              color="neutral"
              variant="outline"
              label="Compare Plans"
              class="w-full sm:w-auto justify-center"
            />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
