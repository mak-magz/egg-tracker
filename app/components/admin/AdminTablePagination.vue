<script setup lang="ts">
import { computePaginationRange } from '~/utils/admin-pagination'

const props = withDefaults(defineProps<{
  page: number
  limit: number
  total: number
  pageSizeOptions?: number[]
  showPageSize?: boolean
  loading?: boolean
  compact?: boolean
}>(), {
  pageSizeOptions: () => [10, 20, 50],
  showPageSize: true,
  loading: false,
  compact: false,
})

const emit = defineEmits<{
  'update:page': [value: number]
  'update:limit': [value: number]
}>()

const range = computed(() => computePaginationRange(props.page, props.limit, props.total))

const sizeItems = computed(() =>
  props.pageSizeOptions.map(size => ({
    label: String(size),
    value: size,
  })),
)

function onPageChange(nextPage: number) {
  emit('update:page', nextPage)
}

function onLimitChange(nextLimit: number) {
  emit('update:limit', nextLimit)
  if (props.page !== 1) {
    emit('update:page', 1)
  }
}

const paginationUi = {
  item: 'min-h-11 min-w-11 md:min-h-8 md:min-w-8 justify-center',
  first: 'min-h-11 min-w-11 md:min-h-8 md:min-w-8 justify-center',
  prev: 'min-h-11 min-w-11 md:min-h-8 md:min-w-8 justify-center',
  next: 'min-h-11 min-w-11 md:min-h-8 md:min-w-8 justify-center',
  last: 'min-h-11 min-w-11 md:min-h-8 md:min-w-8 justify-center',
}
</script>

<template>
  <div
    v-if="total > 0"
    :aria-busy="loading || undefined"
    class="flex flex-col md:flex-row items-center justify-between gap-3 md:gap-4 pt-2"
  >
    <div class="flex items-center gap-2 text-xs text-muted text-center md:text-left">
      <slot name="prefix" />
      <span class="tabular-nums">{{ range.label }}</span>
    </div>

    <div class="flex flex-col-reverse md:flex-row items-center gap-3 md:gap-4 w-full md:w-auto">
      <div
        v-if="showPageSize"
        class="flex items-center gap-2 text-xs text-muted"
      >
        <span>Rows per page:</span>
        <USelect
          :model-value="limit"
          :items="sizeItems"
          aria-label="Rows per page"
          size="xs"
          :disabled="loading"
          class="w-20 min-h-11 md:min-h-7"
          @update:model-value="onLimitChange"
        />
      </div>

      <UPagination
        v-if="total > limit"
        :page="page"
        :total="total"
        :items-per-page="limit"
        :sibling-count="compact ? 0 : 1"
        show-edges
        size="xs"
        :disabled="loading"
        :ui="paginationUi"
        aria-label="Pagination"
        @update:page="onPageChange"
      />
    </div>
  </div>
</template>
