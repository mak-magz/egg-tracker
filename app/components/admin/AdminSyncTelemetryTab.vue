<script setup lang="ts">
import type { AdminSyncTelemetryItem } from '~/composables/useAdmin'

const admin = useAdmin()

const selectedTenantId = ref<string | null>(null)
const inspectorOpen = ref(false)

function loadTelemetry(page = admin.syncTelemetryPage.value, limit = admin.syncTelemetryLimit.value) {
  admin.fetchSyncTelemetry({ page, limit })
}

onMounted(() => {
  loadTelemetry(1, admin.syncTelemetryLimit.value)
})

function onPageChange(nextPage: number) {
  loadTelemetry(nextPage, admin.syncTelemetryLimit.value)
}

function onLimitChange(nextLimit: number) {
  loadTelemetry(1, nextLimit)
}

function openInspector(item: AdminSyncTelemetryItem) {
  selectedTenantId.value = item.tenantId
  inspectorOpen.value = true
}

function healthColor(h: string) {
  if (h === 'synced') return 'success'
  if (h === 'idle') return 'neutral'
  if (h === 'conflict') return 'warning'
  return 'error'
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <div>
        <h3 class="text-base font-bold text-highlighted">
          Cloud Sync Telemetry
        </h3>
        <p class="text-xs text-muted">
          Change log versions, active devices, and edge replication health
        </p>
      </div>

      <UButton
        color="neutral"
        variant="outline"
        size="sm"
        icon="i-lucide-refresh-cw"
        label="Refresh"
        :loading="admin.syncLoading.value"
        class="min-h-11 sm:min-h-9"
        @click="loadTelemetry(admin.syncTelemetryPage.value, admin.syncTelemetryLimit.value)"
      />
    </div>

    <!-- Error Alert -->
    <UAlert
      v-if="admin.syncTelemetryError.value"
      color="error"
      variant="subtle"
      icon="i-lucide-alert-circle"
      title="Couldn't load sync telemetry"
      description="Check your connection and try again."
    >
      <template #actions>
        <UButton
          color="error"
          variant="outline"
          size="sm"
          label="Retry"
          class="min-h-11 sm:min-h-9"
          @click="loadTelemetry(admin.syncTelemetryPage.value, admin.syncTelemetryLimit.value)"
        />
      </template>
    </UAlert>

    <!-- Skeletons -->
    <div
      v-if="admin.syncLoading.value && admin.syncTelemetry.value.length === 0"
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
      v-else-if="!admin.syncLoading.value && admin.syncTelemetry.value.length === 0"
      class="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-default"
    >
      <UIcon
        name="i-lucide-activity"
        class="size-12 text-muted mb-3"
      />
      <h3 class="text-base font-bold text-highlighted mb-1">
        No sync telemetry recorded yet
      </h3>
      <p class="text-sm text-muted max-w-sm">
        Cloud sync telemetry will appear here once tenant farms are provisioned.
      </p>
    </div>

    <!-- Telemetry: Mobile Cards (< md) + Desktop Table (md+) -->
    <div v-else-if="admin.syncTelemetry.value.length > 0">
      <div
        class="md:hidden space-y-3 transition-opacity"
        :class="{ 'opacity-60 pointer-events-none': admin.syncLoading.value }"
      >
        <div
          v-for="item in admin.syncTelemetry.value"
          :key="item.tenantId"
          class="rounded-2xl border border-default bg-elevated/40 p-4 space-y-3"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-semibold text-sm text-highlighted truncate">
                {{ item.farmName }}
              </p>
              <p class="font-mono text-xs text-muted mt-0.5">
                CDC v{{ item.changeLogVersion }}
              </p>
            </div>
            <div class="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
              <UBadge
                :color="healthColor(item.health)"
                variant="subtle"
                size="xs"
              >
                ● {{ item.health }}
              </UBadge>
              <UBadge
                v-if="item.unresolvedRejectionCount > 0"
                color="warning"
                variant="soft"
                size="xs"
              >
                {{ item.unresolvedRejectionCount }} rejected
              </UBadge>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-default/60">
            <div>
              <span class="text-muted block">Active Devices</span>
              <span class="font-medium text-highlighted">
                {{ item.activeDevices30d }} {{ item.activeDevices30d === 1 ? 'device' : 'devices' }}
              </span>
            </div>
            <div>
              <span class="text-muted block">Last Push</span>
              <span
                v-if="item.lastPush"
                class="font-medium text-highlighted"
              >
                {{ new Date(item.lastPush.timestamp).toLocaleTimeString() }}
              </span>
              <span
                v-else
                class="text-muted/60"
              >Never</span>
            </div>
          </div>

          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            block
            icon="i-lucide-search"
            label="Drill Down"
            class="min-h-11 justify-center"
            @click="openInspector(item)"
          />
        </div>
      </div>

      <div
        class="hidden md:block overflow-x-auto rounded-2xl border border-default bg-elevated/40 transition-opacity"
        :class="{ 'opacity-60 pointer-events-none': admin.syncLoading.value }"
      >
        <table class="w-full text-left text-sm">
          <thead class="border-b border-default bg-muted/20 text-xs font-semibold text-muted uppercase tracking-wider">
            <tr>
              <th class="px-4 py-3">
                Farm Name
              </th>
              <th class="px-4 py-3">
                CDC Version
              </th>
              <th class="px-4 py-3">
                Active Devices
              </th>
              <th class="px-4 py-3">
                Last Push
              </th>
              <th class="px-4 py-3">
                Health
              </th>
              <th class="px-4 py-3 text-right">
                Inspector
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr
              v-for="item in admin.syncTelemetry.value"
              :key="item.tenantId"
              class="hover:bg-muted/10 transition-colors"
            >
              <td class="px-4 py-3 font-semibold text-highlighted">
                <button
                  type="button"
                  class="text-left font-semibold text-highlighted hover:text-primary hover:underline cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-primary"
                  @click="openInspector(item)"
                >
                  {{ item.farmName }}
                </button>
              </td>
              <td class="px-4 py-3 font-mono text-xs text-muted">
                v{{ item.changeLogVersion }}
              </td>
              <td class="px-4 py-3 text-xs text-muted">
                {{ item.activeDevices30d }} {{ item.activeDevices30d === 1 ? 'device' : 'devices' }}
              </td>
              <td class="px-4 py-3 text-xs text-muted">
                <span v-if="item.lastPush">
                  {{ new Date(item.lastPush.timestamp).toLocaleTimeString() }} ({{ item.lastPush.deviceId }})
                </span>
                <span
                  v-else
                  class="text-muted/60"
                >Never</span>
              </td>
              <td class="px-4 py-3">
                <div class="flex items-center gap-1.5">
                  <UBadge
                    :color="healthColor(item.health)"
                    variant="subtle"
                    size="xs"
                  >
                    ● {{ item.health }}
                  </UBadge>
                  <UBadge
                    v-if="item.unresolvedRejectionCount > 0"
                    color="warning"
                    variant="soft"
                    size="xs"
                  >
                    {{ item.unresolvedRejectionCount }} rejected
                  </UBadge>
                </div>
              </td>
              <td class="px-4 py-3 text-right">
                <UButton
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  icon="i-lucide-search"
                  label="Drill Down"
                  class="min-h-11 md:min-h-7"
                  @click="openInspector(item)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <AdminTablePagination
      :page="admin.syncTelemetryPage.value"
      :limit="admin.syncTelemetryLimit.value"
      :total="admin.syncTelemetryTotal.value"
      :page-size-options="[10, 20, 50]"
      :loading="admin.syncLoading.value"
      @update:page="onPageChange"
      @update:limit="onLimitChange"
    />

    <!-- Sync Inspector Drawer -->
    <AdminSyncInspectorDrawer
      v-model:open="inspectorOpen"
      :tenant-id="selectedTenantId"
    />
  </div>
</template>
