<script setup lang="ts">
import { detailUi } from '~/utils/sheet-ui'
import type { AdminChangeLogItem, AdminSyncIssueItem } from '~/composables/useAdmin'

const props = defineProps<{
  tenantId?: string | null
}>()

const open = defineModel<boolean>('open', { required: true })

const admin = useAdmin()
const toast = useToast()

const activeSubTab = ref<'changelog' | 'issues'>('changelog')
const resetting = ref(false)

const changes = ref<AdminChangeLogItem[]>([])
const changeLogPage = ref(1)
const changeLogLimit = ref(50)
const changeLogTotal = ref(0)
const changeLogLoading = ref(false)
const changeLogError = ref<string | null>(null)

const issues = ref<AdminSyncIssueItem[]>([])
const issuesPage = ref(1)
const issuesLimit = ref(20)
const issuesTotal = ref(0)
const issuesLoading = ref(false)
const issuesError = ref<string | null>(null)

const entityFilter = ref('all')
const deviceFilter = ref('all')

const entityOptions = [
  { label: 'All Entities', value: 'all' },
  { label: 'Production', value: 'production' },
  { label: 'Sales', value: 'sales' },
  { label: 'Orders', value: 'orders' },
  { label: 'Clients', value: 'clients' },
  { label: 'Sizes', value: 'sizes' },
]

async function loadChangeLog() {
  if (!props.tenantId) return
  changeLogLoading.value = true
  changeLogError.value = null
  try {
    const res = await admin.fetchChangeLog(
      props.tenantId,
      changeLogPage.value,
      changeLogLimit.value,
      entityFilter.value,
      deviceFilter.value,
    )
    changes.value = res.changes
    changeLogTotal.value = res.total
    changeLogPage.value = res.page ?? changeLogPage.value
    changeLogLimit.value = res.limit ?? changeLogLimit.value
  }
  catch {
    changeLogError.value = 'Failed to load change log'
  }
  finally {
    changeLogLoading.value = false
  }
}

async function loadIssues() {
  if (!props.tenantId) return
  issuesLoading.value = true
  issuesError.value = null
  try {
    const res = await admin.fetchSyncIssues(
      props.tenantId,
      issuesPage.value,
      issuesLimit.value,
    )
    issues.value = res.issues
    issuesTotal.value = res.total
    issuesPage.value = res.page ?? issuesPage.value
    issuesLimit.value = res.limit ?? issuesLimit.value
  }
  catch {
    issuesError.value = 'Failed to load sync issues'
  }
  finally {
    issuesLoading.value = false
  }
}

function loadAll() {
  if (!props.tenantId) return
  changeLogPage.value = 1
  issuesPage.value = 1
  void Promise.all([loadChangeLog(), loadIssues()])
}

watch([open, () => props.tenantId], ([isOpen, id]) => {
  if (isOpen && id) loadAll()
}, { immediate: true })

function onEntityFilterChange() {
  changeLogPage.value = 1
  void loadChangeLog()
}

function onChangeLogPageChange(nextPage: number) {
  changeLogPage.value = nextPage
  void loadChangeLog()
}

function onChangeLogLimitChange(nextLimit: number) {
  changeLogLimit.value = nextLimit
  changeLogPage.value = 1
  void loadChangeLog()
}

function onIssuesPageChange(nextPage: number) {
  issuesPage.value = nextPage
  void loadIssues()
}

function onIssuesLimitChange(nextLimit: number) {
  issuesLimit.value = nextLimit
  issuesPage.value = 1
  void loadIssues()
}

async function triggerSnapshotReset() {
  if (!props.tenantId) return
  if (!confirm('Prepare fresh sync snapshot baseline for this tenant? Client devices will rebase upon next connection.')) return
  resetting.value = true
  try {
    const res = await admin.prepareFreshSnapshot(props.tenantId)
    toast.add({
      title: `Fresh snapshot baseline prepared (v${res.baseVersion})`,
      color: 'success',
    })
    loadAll()
  }
  catch {
    toast.add({ title: 'Failed to prepare sync snapshot', color: 'error' })
  }
  finally {
    resetting.value = false
  }
}

const ui = detailUi()
</script>

<template>
  <UModal
    v-model:open="open"
    title="Sync Inspector & Change Log Stream"
    :ui="ui"
  >
    <template #content>
      <div class="p-6 space-y-4 overflow-y-auto max-h-[85vh]">
        <!-- Sub-tabs -->
        <div class="flex items-center justify-between gap-2 border-b border-default pb-3 flex-wrap">
          <div class="flex gap-2">
            <UButton
              :color="activeSubTab === 'changelog' ? 'primary' : 'neutral'"
              :variant="activeSubTab === 'changelog' ? 'solid' : 'ghost'"
              size="xs"
              label="Change Log"
              class="min-h-11 md:min-h-7"
              @click="activeSubTab = 'changelog'"
            />
            <UButton
              :color="activeSubTab === 'issues' ? 'primary' : 'neutral'"
              :variant="activeSubTab === 'issues' ? 'solid' : 'ghost'"
              size="xs"
              :label="`Sync Issues (${issuesTotal})`"
              class="min-h-11 md:min-h-7"
              @click="activeSubTab = 'issues'"
            />
          </div>

          <UButton
            color="warning"
            variant="outline"
            size="xs"
            icon="i-lucide-refresh-cw"
            label="Prepare Fresh Snapshot"
            :loading="resetting"
            class="min-h-11 md:min-h-7"
            @click="triggerSnapshotReset"
          />
        </div>

        <!-- Change Log Stream -->
        <div
          v-if="activeSubTab === 'changelog'"
          class="space-y-4"
        >
          <!-- Filters -->
          <div class="flex gap-3">
            <USelect
              v-model="entityFilter"
              :items="entityOptions"
              size="xs"
              class="w-40 min-h-11 md:min-h-7"
              @update:model-value="onEntityFilterChange"
            />
          </div>

          <!-- Error Alert -->
          <UAlert
            v-if="changeLogError"
            color="error"
            variant="subtle"
            icon="i-lucide-alert-circle"
            title="Couldn't load change log"
            description="Check your connection and try again."
          >
            <template #actions>
              <UButton
                color="error"
                variant="outline"
                size="sm"
                label="Retry"
                class="min-h-11 sm:min-h-9"
                @click="loadChangeLog"
              />
            </template>
          </UAlert>

          <!-- Skeletons -->
          <div
            v-if="changeLogLoading && changes.length === 0"
            class="space-y-3"
          >
            <USkeleton
              v-for="n in 4"
              :key="n"
              class="h-14 w-full rounded-xl bg-accented"
            />
          </div>

          <div
            v-else-if="!changeLogLoading && changes.length === 0"
            class="text-xs text-muted text-center py-8"
          >
            {{ entityFilter !== 'all'
              ? 'No change log records match the current filter.'
              : 'No change log records captured yet.' }}
          </div>

          <div
            v-else-if="changes.length > 0"
            class="space-y-2 font-mono text-xs transition-opacity"
            :class="{ 'opacity-60 pointer-events-none': changeLogLoading }"
          >
            <div
              v-for="c in changes"
              :key="c.version"
              class="rounded-xl border border-default p-3 bg-elevated/40 space-y-2"
            >
              <div class="flex items-center justify-between font-sans">
                <span class="font-bold text-highlighted">v{{ c.version }} · {{ c.entityType }} ({{ c.action }})</span>
                <span class="text-xs text-muted">{{ c.deviceId }} · {{ new Date(c.occurredAt).toLocaleTimeString() }}</span>
              </div>
              <pre class="p-2 bg-muted/10 rounded overflow-x-auto text-[11px] text-muted">{{ JSON.stringify(c.data, null, 2) }}</pre>
            </div>
          </div>

          <AdminTablePagination
            :page="changeLogPage"
            :limit="changeLogLimit"
            :total="changeLogTotal"
            :page-size-options="[10, 20, 50]"
            :loading="changeLogLoading"
            compact
            @update:page="onChangeLogPageChange"
            @update:limit="onChangeLogLimitChange"
          />
        </div>

        <!-- Issues Stream -->
        <div
          v-else-if="activeSubTab === 'issues'"
          class="space-y-4"
        >
          <!-- Error Alert -->
          <UAlert
            v-if="issuesError"
            color="error"
            variant="subtle"
            icon="i-lucide-alert-circle"
            title="Couldn't load sync issues"
            description="Check your connection and try again."
          >
            <template #actions>
              <UButton
                color="error"
                variant="outline"
                size="sm"
                label="Retry"
                class="min-h-11 sm:min-h-9"
                @click="loadIssues"
              />
            </template>
          </UAlert>

          <!-- Skeletons -->
          <div
            v-if="issuesLoading && issues.length === 0"
            class="space-y-3"
          >
            <USkeleton
              v-for="n in 4"
              :key="n"
              class="h-14 w-full rounded-xl bg-accented"
            />
          </div>

          <div
            v-else-if="!issuesLoading && issues.length === 0"
            class="text-xs text-muted text-center py-8"
          >
            ✓ No sync conflicts or rejected mutations recorded.
          </div>

          <div
            v-else-if="issues.length > 0"
            class="space-y-2 font-mono text-xs transition-opacity"
            :class="{ 'opacity-60 pointer-events-none': issuesLoading }"
          >
            <div
              v-for="iss in issues"
              :key="iss.id"
              class="rounded-xl border border-red-500/20 bg-red-500/5 p-3 space-y-2"
            >
              <div class="flex items-center justify-between gap-2 text-red-400 font-sans font-semibold">
                <div class="flex items-center gap-2 min-w-0">
                  <UBadge
                    color="error"
                    variant="subtle"
                    size="xs"
                  >
                    {{ iss.errorCode || 'rejected' }}
                  </UBadge>
                  <span class="truncate">{{ iss.mutationType }} · {{ iss.entityRef }}</span>
                </div>
                <span class="text-xs text-muted shrink-0">{{ iss.deviceId }} · {{ new Date(iss.rejectedAt || iss.occurredAt).toLocaleTimeString() }}</span>
              </div>
              <p class="text-xs font-sans text-default">
                {{ iss.reason || iss.error }}
              </p>
              <pre
                v-if="iss.payload && Object.keys(iss.payload).length > 0"
                class="p-2 bg-muted/10 rounded overflow-x-auto text-[11px] text-muted"
              >{{ JSON.stringify(iss.payload, null, 2) }}</pre>
            </div>
          </div>

          <AdminTablePagination
            :page="issuesPage"
            :limit="issuesLimit"
            :total="issuesTotal"
            :page-size-options="[10, 20, 50]"
            :loading="issuesLoading"
            compact
            @update:page="onIssuesPageChange"
            @update:limit="onIssuesLimitChange"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
