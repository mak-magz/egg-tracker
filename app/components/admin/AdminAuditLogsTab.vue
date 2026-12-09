<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'

const admin = useAdmin()

const search = ref('')

function loadLogs(page = admin.auditPage.value, limit = admin.auditLimit.value) {
  admin.fetchAuditLogs(page, limit, search.value)
}

onMounted(() => {
  loadLogs(1, admin.auditLimit.value)
})

const debouncedSearch = useDebounceFn(() => {
  loadLogs(1, admin.auditLimit.value)
}, 250)

function onSearch() {
  debouncedSearch()
}

function clearSearch() {
  search.value = ''
  loadLogs(1, admin.auditLimit.value)
}

function onPageChange(nextPage: number) {
  loadLogs(nextPage, admin.auditLimit.value)
}

function onLimitChange(nextLimit: number) {
  loadLogs(1, nextLimit)
}
</script>

<template>
  <div class="space-y-4">
    <!-- Toolbar -->
    <div class="flex items-center justify-between gap-3">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        placeholder="Search operator email, action type, or target ID..."
        class="w-full sm:max-w-md"
        @update:model-value="onSearch"
      />
    </div>

    <!-- Error Alert -->
    <UAlert
      v-if="admin.auditError.value"
      color="error"
      variant="subtle"
      icon="i-lucide-alert-circle"
      title="Couldn't load audit logs"
      description="Check your connection and try again."
    >
      <template #actions>
        <UButton
          color="error"
          variant="outline"
          size="sm"
          label="Retry"
          class="min-h-11 sm:min-h-9"
          @click="loadLogs(admin.auditPage.value, admin.auditLimit.value)"
        />
      </template>
    </UAlert>

    <!-- Initial Skeletons -->
    <div
      v-if="admin.auditLoading.value && admin.auditLogs.value.length === 0"
      class="space-y-3"
    >
      <USkeleton
        v-for="n in 5"
        :key="n"
        class="h-14 w-full rounded-xl bg-accented"
      />
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!admin.auditLoading.value && admin.auditLogs.value.length === 0"
      class="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-default"
    >
      <UIcon
        :name="search.trim() ? 'i-lucide-filter-x' : 'i-lucide-scroll'"
        class="size-12 text-muted mb-3"
      />
      <h3 class="text-base font-bold text-highlighted mb-1">
        {{ search.trim() ? 'No matching audit logs' : 'No administrative actions recorded yet' }}
      </h3>
      <p class="text-sm text-muted max-w-sm mb-4">
        {{ search.trim()
          ? `No audit logs match "${search.trim()}".`
          : 'All operator actions (provisioning, settings updates, user reassignments) will be logged here.' }}
      </p>
      <UButton
        v-if="search.trim()"
        color="neutral"
        variant="outline"
        size="sm"
        label="Clear Search"
        class="min-h-11 sm:min-h-9"
        @click="clearSearch"
      />
    </div>

    <!-- Audit Logs: Mobile Cards (< md) + Desktop Table (md+) -->
    <div v-else-if="admin.auditLogs.value.length > 0">
      <div
        class="md:hidden space-y-3 transition-opacity"
        :class="{ 'opacity-60 pointer-events-none': admin.auditLoading.value }"
      >
        <div
          v-for="log in admin.auditLogs.value"
          :key="log.id"
          class="rounded-2xl border border-default bg-elevated/40 p-4 space-y-2.5"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-semibold text-sm text-highlighted truncate">
                {{ log.operatorEmail }}
              </p>
              <p class="text-xs text-muted">
                {{ new Date(log.createdAt).toLocaleString() }}
              </p>
            </div>
            <UBadge
              color="primary"
              variant="subtle"
              size="xs"
              class="shrink-0"
            >
              {{ log.actionType }}
            </UBadge>
          </div>
          <p class="text-sm text-highlighted">
            {{ log.summary }}
          </p>
          <div class="pt-1 border-t border-default/60 flex items-center justify-between text-xs text-muted">
            <span>Target</span>
            <span class="font-mono">{{ log.targetId.slice(0, 10) }}...</span>
          </div>
        </div>
      </div>

      <div
        class="hidden md:block overflow-x-auto rounded-2xl border border-default bg-elevated/40 transition-opacity"
        :class="{ 'opacity-60 pointer-events-none': admin.auditLoading.value }"
      >
        <table class="w-full text-left text-sm">
          <thead class="border-b border-default bg-muted/20 text-xs font-semibold text-muted uppercase tracking-wider">
            <tr>
              <th class="px-4 py-3">
                Timestamp
              </th>
              <th class="px-4 py-3">
                Operator
              </th>
              <th class="px-4 py-3">
                Action Type
              </th>
              <th class="px-4 py-3">
                Target ID
              </th>
              <th class="px-4 py-3">
                Summary
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr
              v-for="log in admin.auditLogs.value"
              :key="log.id"
              class="hover:bg-muted/10 transition-colors"
            >
              <td class="px-4 py-3 text-xs text-muted">
                {{ new Date(log.createdAt).toLocaleString() }}
              </td>
              <td class="px-4 py-3 font-medium text-highlighted">
                {{ log.operatorEmail }}
              </td>
              <td class="px-4 py-3">
                <UBadge
                  color="primary"
                  variant="subtle"
                  size="xs"
                >
                  {{ log.actionType }}
                </UBadge>
              </td>
              <td class="px-4 py-3 font-mono text-xs text-muted">
                {{ log.targetId.slice(0, 10) }}...
              </td>
              <td class="px-4 py-3 text-sm text-highlighted">
                {{ log.summary }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <AdminTablePagination
      :page="admin.auditPage.value"
      :limit="admin.auditLimit.value"
      :total="admin.auditTotal.value"
      :page-size-options="[10, 20, 50]"
      :loading="admin.auditLoading.value"
      @update:page="onPageChange"
      @update:limit="onLimitChange"
    />
  </div>
</template>
