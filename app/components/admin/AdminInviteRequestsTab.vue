<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type { AdminInviteRequestItem, InviteRequestStatus } from '~/composables/useAdmin'
import type { InviteCodeReadyData } from './AdminInviteCodeReadyModal.vue'
import { buildInviteMailtoHref } from '~/utils/admin-invite-mailto'
import { sheetUi } from '~/utils/sheet-ui'

const props = defineProps<{
  /** Skip automatic onMounted fetch (used in Storybook) */
  skipInitialFetch?: boolean
  /** Optional custom handlers for Storybook/tests */
  fetchHandler?: (page: number, limit: number, status: 'all' | InviteRequestStatus, search: string) => Promise<void>
  issueHandler?: (id: string) => Promise<{ request: AdminInviteRequestItem, inviteCode: InviteCodeReadyData }>
  dismissHandler?: (id: string) => Promise<{ request: AdminInviteRequestItem }>
}>()

const admin = useAdmin()
const toast = useToast()

const searchInput = ref(admin.inviteRequestsSearch.value)
const mutatingId = ref<string | null>(null)
const readyModalOpen = ref(false)
const readyInviteCode = ref<InviteCodeReadyData | null>(null)
const dismissTarget = ref<AdminInviteRequestItem | null>(null)
const dismissModalOpen = computed({
  get: () => dismissTarget.value !== null,
  set: (v: boolean) => {
    if (!v) dismissTarget.value = null
  },
})
const dismissing = ref(false)

const statusOptions = computed(() => [
  {
    id: 'pending' as const,
    label: admin.inviteRequestsPendingCount.value > 0
      ? `Pending (${admin.inviteRequestsPendingCount.value})`
      : 'Pending',
  },
  { id: 'issued' as const, label: 'Issued' },
  { id: 'dismissed' as const, label: 'Dismissed' },
  { id: 'all' as const, label: 'All' },
])

const isInitialLoading = computed(() =>
  admin.inviteRequestsLoading.value && admin.inviteRequests.value.length === 0,
)
const isRefetching = computed(() =>
  admin.inviteRequestsLoading.value && admin.inviteRequests.value.length > 0,
)

async function loadRequests(
  page = admin.inviteRequestsPage.value,
  limit = admin.inviteRequestsLimit.value,
  status = admin.inviteRequestsStatus.value,
  search = searchInput.value,
) {
  if (props.fetchHandler) {
    await props.fetchHandler(page, limit, status, search)
    return
  }
  await admin.fetchInviteRequests(page, limit, status, search)
}

const debouncedSearch = useDebounceFn((val: string) => {
  void loadRequests(1, admin.inviteRequestsLimit.value, admin.inviteRequestsStatus.value, val)
}, 250)

function onSearchInput(val: string) {
  searchInput.value = val
  void debouncedSearch(val)
}

function selectStatus(status: 'all' | InviteRequestStatus) {
  void loadRequests(1, admin.inviteRequestsLimit.value, status, searchInput.value)
}

function onPageChange(page: number) {
  void loadRequests(page, admin.inviteRequestsLimit.value, admin.inviteRequestsStatus.value, searchInput.value)
}

function onLimitChange(limit: number) {
  void loadRequests(1, limit, admin.inviteRequestsStatus.value, searchInput.value)
}

function showAllRequests() {
  searchInput.value = ''
  void loadRequests(1, admin.inviteRequestsLimit.value, 'all', '')
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function statusBadge(status: InviteRequestStatus) {
  if (status === 'pending') {
    return { label: 'Pending', color: 'warning' as const, icon: 'i-lucide-clock' }
  }
  if (status === 'issued') {
    return { label: 'Issued', color: 'success' as const, icon: 'i-lucide-check-circle' }
  }
  return { label: 'Dismissed', color: 'neutral' as const, icon: 'i-lucide-x-circle' }
}

async function copyCode(code: string) {
  try {
    await navigator.clipboard.writeText(code)
    toast.add({ title: `Copied ${code}`, color: 'success' })
  }
  catch {
    toast.add({ title: 'Copy failed', color: 'error' })
  }
}

function mailtoForRequest(item: AdminInviteRequestItem): string {
  if (!item.inviteCode) return '#'
  return buildInviteMailtoHref({
    code: item.inviteCode,
    email: item.email,
    expiresAt: item.inviteExpiresAt,
  })
}

async function handleIssue(item: AdminInviteRequestItem) {
  if (mutatingId.value) return
  mutatingId.value = item.id
  try {
    const res = props.issueHandler
      ? await props.issueHandler(item.id)
      : await admin.issueInviteRequest(item.id)

    readyInviteCode.value = {
      code: res.inviteCode.code,
      email: res.inviteCode.email,
      expiresAt: res.inviteCode.expiresAt,
    }
    readyModalOpen.value = true
    toast.add({ title: `Invite code ${res.inviteCode.code} issued`, color: 'success' })
  }
  catch (err: unknown) {
    const message = (err as { data?: { message?: string }, message?: string })?.data?.message || 'Failed to issue invite code'
    toast.add({ title: message, color: 'error' })
  }
  finally {
    mutatingId.value = null
  }
}

async function confirmDismiss() {
  const target = dismissTarget.value
  if (!target || dismissing.value) return
  dismissing.value = true
  try {
    if (props.dismissHandler) {
      await props.dismissHandler(target.id)
    }
    else {
      await admin.dismissInviteRequest(target.id)
    }
    dismissTarget.value = null
    toast.add({ title: 'Invite request dismissed', color: 'success' })
  }
  catch (err: unknown) {
    const message = (err as { data?: { message?: string }, message?: string })?.data?.message || 'Failed to dismiss invite request'
    toast.add({ title: message, color: 'error' })
  }
  finally {
    dismissing.value = false
  }
}

onMounted(() => {
  if (!props.skipInitialFetch) {
    void loadRequests()
  }
})
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-highlighted">
          Cloud Sync Invite Requests
        </h1>
        <p class="text-sm text-muted">
          Review early-access requests and issue single-use invite codes.
        </p>
      </div>
      <UButton
        icon="i-lucide-refresh-cw"
        label="Refresh"
        color="neutral"
        variant="outline"
        size="sm"
        :loading="admin.inviteRequestsLoading.value"
        class="min-h-11 sm:min-h-9 self-start sm:self-auto"
        @click="loadRequests()"
      />
    </div>

    <!-- Filter Pills + Search -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div
        class="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none"
        role="group"
        aria-label="Filter invite requests by status"
      >
        <UButton
          v-for="opt in statusOptions"
          :key="opt.id"
          :label="opt.label"
          size="sm"
          :color="admin.inviteRequestsStatus.value === opt.id ? 'primary' : 'neutral'"
          :variant="admin.inviteRequestsStatus.value === opt.id ? 'solid' : 'outline'"
          class="min-h-11 md:min-h-9 shrink-0"
          @click="selectStatus(opt.id)"
        />
      </div>

      <UInput
        :model-value="searchInput"
        icon="i-lucide-search"
        placeholder="Search email or farm..."
        class="w-full md:w-72"
        @update:model-value="onSearchInput"
      />
    </div>

    <!-- Server Error Alert -->
    <UAlert
      v-if="admin.inviteRequestsError.value"
      color="error"
      variant="subtle"
      icon="i-lucide-alert-circle"
      title="Couldn't load invite requests"
      description="Check your connection and try again."
    >
      <template #actions>
        <UButton
          label="Retry"
          color="error"
          variant="outline"
          size="sm"
          class="min-h-11 sm:min-h-9"
          @click="loadRequests()"
        />
      </template>
    </UAlert>

    <!-- Initial Loading Skeletons -->
    <template v-else-if="isInitialLoading">
      <div class="hidden md:block rounded-2xl border border-default bg-default overflow-hidden">
        <div class="divide-y divide-default">
          <div
            v-for="i in 4"
            :key="i"
            class="p-4 flex items-center justify-between gap-4"
          >
            <div class="space-y-2 flex-1">
              <USkeleton class="h-4 w-56" />
              <USkeleton class="h-3 w-36" />
            </div>
            <USkeleton class="h-4 w-24" />
            <USkeleton class="h-6 w-20 rounded-full" />
            <USkeleton class="h-9 w-36 rounded-lg" />
          </div>
        </div>
      </div>

      <div class="md:hidden space-y-3">
        <div
          v-for="i in 3"
          :key="i"
          class="rounded-2xl border border-default bg-default p-4 space-y-3"
        >
          <USkeleton class="h-4 w-48" />
          <USkeleton class="h-3 w-32" />
          <USkeleton class="h-11 w-full rounded-xl" />
        </div>
      </div>
    </template>

    <!-- Empty State -->
    <div
      v-else-if="admin.inviteRequests.value.length === 0"
      class="rounded-2xl border border-default bg-elevated/30 py-10 px-4 text-center space-y-3"
    >
      <UIcon
        name="i-lucide-inbox"
        class="size-8 text-muted mx-auto"
      />
      <div class="space-y-1">
        <p class="font-semibold text-highlighted">
          {{
            admin.inviteRequestsStatus.value === 'all' && !searchInput.trim()
              ? 'No invite requests yet.'
              : admin.inviteRequestsStatus.value === 'all'
                ? 'No invite requests found.'
                : `No ${admin.inviteRequestsStatus.value} invite requests found.`
          }}
        </p>
        <p class="text-sm text-muted">
          {{
            admin.inviteRequestsStatus.value === 'all' && !searchInput.trim()
              ? 'Requests submitted from the landing or pricing page will appear here.'
              : 'Try switching the status filter or clearing your search.'
          }}
        </p>
      </div>
      <UButton
        v-if="admin.inviteRequestsStatus.value !== 'all' || searchInput.trim()"
        label="Show All Requests"
        color="neutral"
        variant="outline"
        class="min-h-11 sm:min-h-9"
        @click="showAllRequests"
      />
    </div>

    <!-- Populated List (Desktop Table + Mobile Cards) -->
    <div
      v-else
      class="space-y-4 transition-opacity"
      :class="isRefetching ? 'opacity-60 pointer-events-none' : ''"
    >
      <!-- Desktop Table -->
      <div class="hidden md:block rounded-2xl border border-default bg-default overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-elevated/50 border-b border-default text-xs uppercase tracking-wider text-muted">
            <tr>
              <th class="text-left px-4 py-3 font-semibold">
                Requester
              </th>
              <th class="text-left px-4 py-3 font-semibold">
                Submitted
              </th>
              <th class="text-left px-4 py-3 font-semibold">
                Status
              </th>
              <th class="text-left px-4 py-3 font-semibold">
                Code
              </th>
              <th class="text-right px-4 py-3 font-semibold">
                Actions
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr
              v-for="item in admin.inviteRequests.value"
              :key="item.id"
              class="hover:bg-elevated/30 transition-colors"
            >
              <td class="px-4 py-3">
                <div class="font-semibold text-highlighted">
                  {{ item.email }}
                </div>
                <div class="text-xs text-muted">
                  {{ item.farmName || '(No farm name)' }}
                </div>
              </td>
              <td class="px-4 py-3 text-muted tabular-nums whitespace-nowrap">
                {{ formatDate(item.createdAt) }}
              </td>
              <td class="px-4 py-3">
                <UBadge
                  :color="statusBadge(item.status).color"
                  variant="subtle"
                  size="sm"
                  :icon="statusBadge(item.status).icon"
                >
                  {{ statusBadge(item.status).label }}
                </UBadge>
              </td>
              <td class="px-4 py-3">
                <span
                  v-if="item.inviteCode"
                  class="font-mono text-xs font-bold text-highlighted bg-elevated px-2 py-1 rounded-md"
                >
                  {{ item.inviteCode }}
                </span>
                <span
                  v-else
                  class="text-muted"
                >
                  —
                </span>
              </td>
              <td class="px-4 py-3 text-right">
                <div
                  v-if="item.status === 'pending'"
                  class="inline-flex items-center justify-end gap-2"
                >
                  <UButton
                    label="Issue Invite Code"
                    size="sm"
                    color="primary"
                    variant="solid"
                    :loading="mutatingId === item.id"
                    :disabled="mutatingId !== null"
                    @click="handleIssue(item)"
                  />
                  <UButton
                    label="Dismiss"
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    :disabled="mutatingId !== null"
                    @click="dismissTarget = item"
                  />
                </div>
                <div
                  v-else-if="item.status === 'issued' && item.inviteCode"
                  class="inline-flex items-center justify-end gap-1.5"
                >
                  <UButton
                    icon="i-lucide-copy"
                    label="Copy"
                    size="sm"
                    color="neutral"
                    variant="outline"
                    @click="copyCode(item.inviteCode)"
                  />
                  <UButton
                    :to="mailtoForRequest(item)"
                    external
                    icon="i-lucide-mail"
                    label="Email"
                    size="sm"
                    color="neutral"
                    variant="ghost"
                  />
                </div>
                <span
                  v-else
                  class="text-xs text-muted"
                >
                  Dismissed
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile Card Stack -->
      <div class="md:hidden space-y-3">
        <div
          v-for="item in admin.inviteRequests.value"
          :key="item.id"
          class="rounded-2xl border border-default bg-default p-4 space-y-3"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="font-semibold text-highlighted break-all">
                {{ item.email }}
              </div>
              <div class="text-xs text-muted">
                {{ item.farmName || '(No farm name)' }}
              </div>
            </div>
            <UBadge
              :color="statusBadge(item.status).color"
              variant="subtle"
              size="xs"
              :icon="statusBadge(item.status).icon"
              class="shrink-0"
            >
              {{ statusBadge(item.status).label }}
            </UBadge>
          </div>

          <div class="text-xs text-muted tabular-nums">
            <template v-if="item.inviteCode">
              Code: <span class="font-mono font-bold text-highlighted">{{ item.inviteCode }}</span> ·
            </template>
            Submitted {{ formatDate(item.createdAt) }}
          </div>

          <div
            v-if="item.status === 'pending'"
            class="pt-2 border-t border-default flex gap-2"
          >
            <UButton
              label="Issue Invite Code"
              color="primary"
              variant="solid"
              class="min-h-11 flex-1 justify-center"
              :loading="mutatingId === item.id"
              :disabled="mutatingId !== null"
              @click="handleIssue(item)"
            />
            <UButton
              label="Dismiss"
              color="neutral"
              variant="outline"
              class="min-h-11"
              :disabled="mutatingId !== null"
              @click="dismissTarget = item"
            />
          </div>

          <div
            v-else-if="item.status === 'issued' && item.inviteCode"
            class="pt-2 border-t border-default flex gap-2"
          >
            <UButton
              icon="i-lucide-copy"
              label="Copy Code"
              color="neutral"
              variant="outline"
              class="min-h-11 flex-1 justify-center"
              @click="copyCode(item.inviteCode)"
            />
            <UButton
              :to="mailtoForRequest(item)"
              external
              icon="i-lucide-mail"
              label="Send via Email"
              color="neutral"
              variant="outline"
              class="min-h-11 flex-1 justify-center"
            />
          </div>
        </div>
      </div>

      <!-- Pagination -->
      <AdminTablePagination
        :page="admin.inviteRequestsPage.value"
        :limit="admin.inviteRequestsLimit.value"
        :total="admin.inviteRequestsTotal.value"
        @update:page="onPageChange"
        @update:limit="onLimitChange"
      />
    </div>

    <!-- Invite Code Ready Modal -->
    <AdminInviteCodeReadyModal
      v-model:open="readyModalOpen"
      :invite-code="readyInviteCode"
    />

    <!-- Dismiss Confirmation Modal -->
    <UModal
      v-model:open="dismissModalOpen"
      title="Dismiss invite request?"
      :ui="sheetUi(420)"
    >
      <template #body>
        <div
          v-if="dismissTarget"
          class="space-y-4"
        >
          <p class="text-sm text-default">
            This marks <strong class="text-highlighted">{{ dismissTarget.email }}</strong>'s request as dismissed without issuing an invite code.
          </p>
          <div class="flex flex-col-reverse sm:flex-row justify-end gap-2">
            <UButton
              label="Cancel"
              color="neutral"
              variant="ghost"
              class="min-h-11 sm:min-h-9"
              :disabled="dismissing"
              @click="dismissTarget = null"
            />
            <UButton
              label="Dismiss Request"
              color="error"
              variant="solid"
              class="min-h-11 sm:min-h-9"
              :loading="dismissing"
              @click="confirmDismiss"
            />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
