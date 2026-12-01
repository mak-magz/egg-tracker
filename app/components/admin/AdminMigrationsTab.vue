<script setup lang="ts">
import { sheetUi } from '~/utils/sheet-ui'
import type { AdminBatchMigrationResponse } from '~/composables/useAdmin'
import {
  filterAdminMigrationTenants,
  paginateSlice,
  type MigrationStatusFilter,
} from '~/utils/admin-pagination'

const admin = useAdmin()
const toast = useToast()

const batchRunning = ref(false)
const batchModalOpen = ref(false)
const batchResult = ref<AdminBatchMigrationResponse | null>(null)

const statusFilter = ref<MigrationStatusFilter>('all')
const page = ref(1)
const limit = ref(20)

onMounted(() => {
  admin.fetchMigrations()
})

const pendingCount = computed(() => admin.migrations.value?.fleetSummary.pending ?? 0)

const statusPills = computed(() => {
  const summary = admin.migrations.value?.fleetSummary
  const tenants = admin.migrations.value?.tenants ?? []
  return [
    {
      id: 'all' as const,
      label: 'All',
      count: summary?.total ?? tenants.length,
    },
    {
      id: 'up_to_date' as const,
      label: 'Up to Date',
      icon: 'i-lucide-check-circle-2',
      count: summary?.upToDate ?? tenants.filter(t => t.status === 'up_to_date').length,
    },
    {
      id: 'pending' as const,
      label: 'Pending',
      icon: 'i-lucide-alert-triangle',
      count: summary?.pending ?? tenants.filter(t => t.status === 'pending').length,
    },
    {
      id: 'error' as const,
      label: 'Error',
      icon: 'i-lucide-x-circle',
      count: summary?.error ?? tenants.filter(t => t.status === 'error').length,
    },
  ]
})

function selectStatusFilter(next: MigrationStatusFilter) {
  statusFilter.value = next
  page.value = 1
}

const statusFilterLabel = computed(() => {
  if (statusFilter.value === 'up_to_date') return 'up-to-date'
  if (statusFilter.value === 'pending') return 'pending'
  if (statusFilter.value === 'error') return 'error'
  return ''
})

const filteredTenants = computed(() =>
  filterAdminMigrationTenants(admin.migrations.value?.tenants ?? [], statusFilter.value),
)

const paginatedTenants = computed(() =>
  paginateSlice(filteredTenants.value, page.value, limit.value),
)

async function runBatch() {
  batchRunning.value = true
  batchModalOpen.value = true
  batchResult.value = null
  try {
    const res = await admin.runBatchMigrations()
    batchResult.value = res
    if (res.failed === 0) {
      toast.add({
        title: `Successfully migrated ${res.successful} databases`,
        color: 'success',
      })
    }
    else {
      toast.add({
        title: `Migrations finished: ${res.successful} succeeded, ${res.failed} failed`,
        color: res.successful > 0 ? 'warning' : 'error',
      })
    }
    admin.fetchMigrations()
  }
  catch {
    toast.add({
      title: 'Batch migration failed',
      color: 'error',
    })
  }
  finally {
    batchRunning.value = false
  }
}

async function runSingle(tenantId: string) {
  try {
    const res = await admin.runSingleMigration(tenantId)
    if (res && !res.success) {
      toast.add({
        title: 'Migration failed on tenant database',
        description: res.error || 'Migration failed',
        color: 'error',
      })
    }
    else {
      toast.add({ title: 'Migration applied to tenant database', color: 'success' })
    }
  }
  catch (err: unknown) {
    const errObj = err as { data?: { message?: string, data?: { message?: string } }, message?: string }
    const description = errObj?.data?.message || errObj?.data?.data?.message || errObj?.message || 'Migration failed on tenant database'
    toast.add({
      title: 'Migration failed on tenant database',
      description,
      color: 'error',
    })
  }
  finally {
    admin.fetchMigrations()
  }
}

const modalUi = sheetUi(520)
</script>

<template>
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
      <div>
        <h3 class="text-base font-bold text-highlighted">
          Fleet Schema Migrations
        </h3>
        <p class="text-xs text-muted">
          Current System Version: <span class="font-mono text-highlighted">{{ admin.migrations.value?.systemVersion || 'v1.0.0-full-schema' }}</span>
          · {{ admin.migrations.value?.fleetSummary.upToDate ?? 0 }} of {{ admin.migrations.value?.fleetSummary.total ?? 0 }} up to date
        </p>
      </div>

      <UButton
        color="primary"
        size="md"
        icon="i-lucide-play"
        label="Run Migrations on All Tenants"
        :loading="batchRunning"
        :disabled="pendingCount === 0"
        class="min-h-11 sm:min-h-9"
        @click="runBatch"
      />
    </div>

    <!-- Alert if migrations pending -->
    <UAlert
      v-if="pendingCount > 0"
      color="warning"
      variant="subtle"
      icon="i-lucide-alert-circle"
      :title="`${pendingCount} Tenant Databases Require Migration`"
      description="New DDL tables or schema versions have not yet been applied to all farm databases."
    />

    <!-- Error Alert -->
    <UAlert
      v-if="admin.migrationsError.value"
      color="error"
      variant="subtle"
      icon="i-lucide-alert-circle"
      title="Couldn't load migrations"
      description="Check your connection and try again."
    >
      <template #actions>
        <UButton
          color="error"
          variant="outline"
          size="sm"
          label="Retry"
          class="min-h-11 sm:min-h-9"
          @click="admin.fetchMigrations()"
        />
      </template>
    </UAlert>

    <!-- Status Filter Pills -->
    <div
      v-if="admin.migrations.value"
      role="group"
      aria-label="Filter tenant databases by migration status"
      class="flex items-center gap-1.5 p-1 rounded-xl bg-muted/20 border border-default/50 w-fit max-w-full overflow-x-auto"
    >
      <UButton
        v-for="pill in statusPills"
        :key="pill.id"
        :icon="pill.icon"
        :color="statusFilter === pill.id ? 'primary' : 'neutral'"
        :variant="statusFilter === pill.id ? 'subtle' : 'ghost'"
        size="xs"
        class="rounded-lg font-medium cursor-pointer shrink-0 min-h-11 sm:min-h-8"
        :aria-pressed="statusFilter === pill.id"
        @click="selectStatusFilter(pill.id)"
      >
        <span>{{ pill.label }}</span>
        <UBadge
          :color="statusFilter === pill.id ? 'primary' : 'neutral'"
          variant="subtle"
          size="xs"
          class="tabular-nums ml-1"
        >
          {{ pill.count }}
        </UBadge>
      </UButton>
    </div>

    <!-- Skeletons -->
    <div
      v-if="admin.migrationsLoading.value && !admin.migrations.value"
      class="space-y-3"
    >
      <USkeleton
        v-for="n in 4"
        :key="n"
        class="h-16 w-full rounded-xl bg-accented"
      />
    </div>

    <!-- Empty State -->
    <div
      v-else-if="admin.migrations.value && filteredTenants.length === 0"
      class="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-default"
    >
      <UIcon
        :name="statusFilter === 'all' ? 'i-lucide-database' : 'i-lucide-filter-x'"
        class="size-12 text-muted mb-3"
      />
      <h3 class="text-base font-bold text-highlighted mb-1">
        {{ statusFilter === 'all' ? 'No tenant databases found' : `No ${statusFilterLabel} tenant databases.` }}
      </h3>
      <p class="text-sm text-muted max-w-sm mb-4">
        {{ statusFilter === 'all'
          ? 'Provisioned farm databases will appear here once created.'
          : 'Try switching status filters to view other tenant databases.' }}
      </p>
      <UButton
        v-if="statusFilter !== 'all'"
        color="neutral"
        variant="outline"
        size="sm"
        label="Show All Tenants"
        class="min-h-11 sm:min-h-9"
        @click="selectStatusFilter('all')"
      />
    </div>

    <!-- Table -->
    <div
      v-else-if="filteredTenants.length > 0"
      class="overflow-x-auto rounded-2xl border border-default bg-elevated/40 transition-opacity"
      :class="{ 'opacity-60 pointer-events-none': admin.migrationsLoading.value }"
    >
      <table class="w-full text-left text-sm">
        <thead class="border-b border-default bg-muted/20 text-xs font-semibold text-muted uppercase tracking-wider">
          <tr>
            <th class="px-4 py-3">
              Farm Name
            </th>
            <th class="px-4 py-3">
              Tenant ID
            </th>
            <th class="px-4 py-3">
              Current Version
            </th>
            <th class="px-4 py-3">
              Status
            </th>
            <th class="px-4 py-3">
              Last Error
            </th>
            <th class="px-4 py-3 text-right">
              Action
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-default">
          <tr
            v-for="t in paginatedTenants"
            :key="t.tenantId"
            class="hover:bg-muted/10 transition-colors"
          >
            <td class="px-4 py-3 font-semibold text-highlighted">
              {{ t.farmName }}
            </td>
            <td class="px-4 py-3 font-mono text-xs text-muted">
              {{ t.tenantId.slice(0, 8) }}...
            </td>
            <td class="px-4 py-3 font-mono text-xs text-muted">
              {{ t.currentVersion }}
            </td>
            <td class="px-4 py-3">
              <UBadge
                :color="t.status === 'up_to_date' ? 'success' : t.status === 'pending' ? 'warning' : 'error'"
                variant="subtle"
                size="xs"
              >
                {{ t.status === 'up_to_date' ? '✓ Up to date' : t.status === 'pending' ? '⚠ Pending' : '✕ Error' }}
              </UBadge>
            </td>
            <td class="px-4 py-3 text-xs text-red-400 font-mono max-w-xs truncate">
              {{ t.lastError || '-' }}
            </td>
            <td class="px-4 py-3 text-right">
              <UButton
                color="neutral"
                variant="outline"
                size="xs"
                :label="t.status === 'up_to_date' ? 'Re-apply' : 'Apply Migration'"
                class="min-h-11 md:min-h-7"
                @click="runSingle(t.tenantId)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminTablePagination
      v-model:page="page"
      v-model:limit="limit"
      :total="filteredTenants.length"
      :page-size-options="[10, 20, 50]"
      :loading="admin.migrationsLoading.value"
    />

    <!-- Batch Progress / Completion Modal -->
    <UModal
      v-model:open="batchModalOpen"
      title="Fleet Schema Migration Batch Runner"
      :ui="modalUi"
    >
      <template #content>
        <div class="p-6 space-y-4">
          <div
            v-if="batchRunning"
            class="text-center py-6 space-y-3"
          >
            <UIcon
              name="i-lucide-loader-2"
              class="size-10 animate-spin text-primary mx-auto"
            />
            <div class="text-sm font-semibold text-highlighted">
              Applying schema migrations sequentially across tenant databases...
            </div>
            <p class="text-xs text-muted">
              Please keep this window open until execution completes.
            </p>
          </div>

          <div
            v-else-if="batchResult"
            class="space-y-4"
          >
            <div
              class="p-3.5 rounded-xl border text-sm"
              :class="batchResult.failed === 0
                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                : batchResult.successful > 0
                  ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                  : 'bg-red-500/10 text-red-500 border-red-500/20'"
            >
              <span class="font-bold">Execution Finished:</span>
              {{ batchResult.successful }} succeeded, {{ batchResult.failed }} failed out of {{ batchResult.totalMigrated }} total.
            </div>

            <div class="space-y-2 max-h-60 overflow-y-auto font-mono text-xs">
              <div
                v-for="res in batchResult.results"
                :key="res.tenantId"
                class="flex items-center justify-between p-2 rounded border border-default/50"
              >
                <span>{{ res.farmName }}</span>
                <UBadge
                  :color="res.success ? 'success' : 'error'"
                  variant="subtle"
                  size="xs"
                >
                  {{ res.success ? '✓ Migrated' : '✕ ' + (res.error || 'Failed') }}
                </UBadge>
              </div>
            </div>

            <UButton
              color="primary"
              size="md"
              block
              label="Close"
              class="min-h-11"
              @click="batchModalOpen = false"
            />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
