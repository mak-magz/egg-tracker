<!--
  Adjustment history list (feature 14 §2.5, §3.5). Uses useElementSize (TABLE_MIN_WIDTH = 720) to switch
  between the desktop table and mobile stacked cards, matching SalesList.vue. Shows a "Show voided" USwitch
  (off by default), quiet empty state, and Void / Voided controls (no edit or delete).
-->
<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import type { InventoryAdjustment, InventoryAdjustmentReason, IsoDate } from '#shared/types/api'
import { formatShortDate } from '~/utils/day-label'
import { INVENTORY_COPY, formatDeltaParts } from '~/utils/inventory-copy'
import { sizeColor } from '~/utils/size-colors'

const props = withDefaults(defineProps<{
  adjustments: readonly InventoryAdjustment[]
  hasAny?: boolean
  eggsPerTray: number
  today: IsoDate
  includeVoided: boolean
  loading?: boolean
  pendingVoidIds?: readonly string[]
}>(), {
  hasAny: false,
  loading: false,
  pendingVoidIds: () => [],
})

const emit = defineEmits<{
  'update:includeVoided': [value: boolean]
  'void': [adjustment: InventoryAdjustment]
}>()

const { sizeById } = useFarm()
const pendingSet = computed(() => new Set(props.pendingVoidIds))

const TABLE_MIN_WIDTH = 720
const sizer = useTemplateRef<HTMLElement>('sizer')
const { width } = useElementSize(sizer)
const wide = computed(() => width.value >= TABLE_MIN_WIDTH)

function reasonLabel(reason: InventoryAdjustmentReason): string {
  return INVENTORY_COPY.reasons[reason]
}

function reasonColor(reason: InventoryAdjustmentReason): 'neutral' | 'warning' | 'info' {
  if (reason === 'recount') return 'info'
  if (reason === 'damaged' || reason === 'spoiled') return 'warning'
  return 'neutral'
}

function deltaParts(deltaEggs: number) {
  return formatDeltaParts(deltaEggs, props.eggsPerTray)
}
</script>

<template>
  <section
    aria-labelledby="adjustment-history-heading"
    class="flex flex-col gap-3"
  >
    <div
      ref="sizer"
      class="h-0 w-full"
      aria-hidden="true"
    />

    <!-- Section header + Show voided toggle -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2
        id="adjustment-history-heading"
        class="text-lg font-bold tracking-tight text-highlighted"
      >
        {{ INVENTORY_COPY.historyTitle }}
      </h2>
      <div class="flex min-h-11 items-center">
        <USwitch
          :model-value="includeVoided"
          :label="INVENTORY_COPY.showVoided"
          @update:model-value="emit('update:includeVoided', Boolean($event))"
        />
      </div>
    </div>

    <!-- Loading skeleton -->
    <div
      v-if="loading"
      aria-busy="true"
      class="flex flex-col gap-2"
    >
      <USkeleton
        v-for="n in 3"
        :key="n"
        class="h-16 w-full rounded-2xl"
      />
    </div>

    <!-- Empty state -->
    <div
      v-else-if="adjustments.length === 0"
      class="rounded-2xl border border-default/80 bg-default px-4 py-6 text-center text-sm text-muted"
    >
      {{ hasAny && !includeVoided ? INVENTORY_COPY.historyEmptyActiveOnly : INVENTORY_COPY.historyEmpty }}
    </div>

    <!-- Wide: Desktop table -->
    <div
      v-else-if="wide"
      class="overflow-hidden rounded-2xl border border-default/80 bg-default shadow-xs"
    >
      <table class="w-full border-collapse">
        <caption class="sr-only">
          {{ INVENTORY_COPY.historyTableCaption }}
        </caption>
        <thead>
          <tr class="border-b border-default/80 bg-muted/30">
            <th
              scope="col"
              class="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-muted"
            >
              {{ INVENTORY_COPY.headerDate }}
            </th>
            <th
              scope="col"
              class="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-muted"
            >
              {{ INVENTORY_COPY.headerSize }}
            </th>
            <th
              scope="col"
              class="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-muted"
            >
              {{ INVENTORY_COPY.headerReason }}
            </th>
            <th
              scope="col"
              class="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-muted"
            >
              {{ INVENTORY_COPY.headerAdjustment }}
            </th>
            <th
              scope="col"
              class="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-muted"
            >
              {{ INVENTORY_COPY.headerNotes }}
            </th>
            <th
              scope="col"
              class="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-muted"
            >
              <span class="sr-only">{{ INVENTORY_COPY.headerAction }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="adj in adjustments"
            :key="adj.id"
            class="border-b border-default/60 last:border-b-0"
            :class="adj.voidedAt ? 'opacity-60' : ''"
          >
            <td class="px-4 py-3 text-sm whitespace-nowrap text-default">
              {{ formatShortDate(adj.adjustedOn, today) }}
            </td>
            <td class="px-4 py-3">
              <span
                class="inline-flex items-center gap-1.5 rounded-lg border border-current/20 bg-current/10 px-2 py-0.5 text-xs font-bold"
                :class="sizeColor(sizeById(adj.sizeId).colorSlot).class"
              >
                <span class="size-2 shrink-0 rounded-full bg-current" />
                <span>{{ sizeById(adj.sizeId).name }}</span>
              </span>
            </td>
            <td class="px-4 py-3">
              <UBadge
                :color="reasonColor(adj.reason)"
                variant="subtle"
                size="sm"
                :label="reasonLabel(adj.reason)"
              />
            </td>
            <td
              class="px-4 py-3 text-right text-sm font-bold whitespace-nowrap tabular-nums"
              :class="[
                adj.voidedAt ? 'line-through text-muted' : adj.deltaEggs > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
              ]"
            >
              <span>{{ deltaParts(adj.deltaEggs).primary }}</span>
              <template v-if="deltaParts(adj.deltaEggs).eggs">
                <span
                  aria-hidden="true"
                  class="mx-1.5 font-normal"
                  :class="adj.voidedAt ? 'text-muted' : 'text-primary'"
                >|</span>
                <span>{{ deltaParts(adj.deltaEggs).eggs }}</span>
              </template>
            </td>
            <td class="max-w-[260px] px-4 py-3 text-sm text-muted">
              <span class="line-clamp-2 wrap-anywhere">{{ adj.notes || '—' }}</span>
            </td>
            <td class="px-4 py-2 text-right">
              <UBadge
                v-if="adj.voidedAt"
                color="neutral"
                variant="subtle"
                size="sm"
                icon="i-lucide-ban"
                :label="INVENTORY_COPY.voidedBadge"
              />
              <UButton
                v-else
                variant="ghost"
                color="error"
                size="sm"
                class="min-h-11 lg:min-h-9"
                :label="INVENTORY_COPY.voidButton"
                :loading="pendingSet.has(adj.id)"
                @click="emit('void', adj)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Narrow: Mobile stacked cards -->
    <div
      v-else
      class="flex flex-col gap-2.5"
    >
      <div
        v-for="adj in adjustments"
        :key="adj.id"
        class="flex flex-col gap-2 rounded-2xl border border-default/80 bg-default p-4 shadow-xs"
        :class="adj.voidedAt ? 'opacity-60' : ''"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-sm font-medium text-muted">
              {{ formatShortDate(adj.adjustedOn, today) }}
            </span>
            <span
              class="inline-flex items-center gap-1.5 rounded-lg border border-current/20 bg-current/10 px-2 py-0.5 text-xs font-bold"
              :class="sizeColor(sizeById(adj.sizeId).colorSlot).class"
            >
              <span class="size-2 shrink-0 rounded-full bg-current" />
              <span>{{ sizeById(adj.sizeId).name }}</span>
            </span>
            <UBadge
              :color="reasonColor(adj.reason)"
              variant="subtle"
              size="sm"
              :label="reasonLabel(adj.reason)"
            />
          </div>
          <UBadge
            v-if="adj.voidedAt"
            color="neutral"
            variant="subtle"
            size="sm"
            icon="i-lucide-ban"
            :label="INVENTORY_COPY.voidedBadge"
          />
        </div>

        <p
          class="text-base font-bold tabular-nums"
          :class="[
            adj.voidedAt ? 'line-through text-muted' : adj.deltaEggs > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
          ]"
        >
          <span>{{ deltaParts(adj.deltaEggs).primary }}</span>
          <template v-if="deltaParts(adj.deltaEggs).eggs">
            <span
              aria-hidden="true"
              class="mx-1.5 font-normal"
              :class="adj.voidedAt ? 'text-muted' : 'text-primary'"
            >|</span>
            <span>{{ deltaParts(adj.deltaEggs).eggs }}</span>
          </template>
        </p>

        <p
          v-if="adj.notes"
          class="text-sm wrap-anywhere text-muted"
        >
          {{ adj.notes }}
        </p>

        <div
          v-if="!adj.voidedAt"
          class="flex justify-end pt-1"
        >
          <UButton
            variant="ghost"
            color="error"
            size="sm"
            class="min-h-11"
            :label="INVENTORY_COPY.voidButton"
            :loading="pendingSet.has(adj.id)"
            @click="emit('void', adj)"
          />
        </div>
      </div>
    </div>
  </section>
</template>
