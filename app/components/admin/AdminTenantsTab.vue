<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type { AdminInviteCodeItem, AdminInviteCodeStatus, AdminTenantItem } from '~/composables/useAdmin'
import { sheetUi } from '~/utils/sheet-ui'

const admin = useAdmin()
const toast = useToast()

const selectedTenantId = ref<string | null>(null)
const drawerOpen = ref(false)
const provisionModalOpen = ref(false)

const inviteModalOpen = ref(false)
const inviteForm = reactive({
  email: '',
  note: '',
  expiresInDays: 14,
})
const creatingInvite = ref(false)
const createdInvite = ref<AdminInviteCodeItem | null>(null)
const revokingInviteId = ref<string | null>(null)

function loadTenants(page = admin.tenantsPage.value, limit = admin.tenantsLimit.value) {
  admin.fetchTenants({
    page,
    limit,
    search: admin.tenantFilters.search,
    tier: admin.tenantFilters.tier,
  })
}

function loadInviteCodes(
  page = admin.inviteCodesPage.value,
  limit = admin.inviteCodesLimit.value,
  status = admin.inviteCodesStatus.value,
) {
  admin.fetchInviteCodes({ page, limit, status })
}

onMounted(() => {
  loadTenants(1, admin.tenantsLimit.value)
  loadInviteCodes(1, admin.inviteCodesLimit.value, admin.inviteCodesStatus.value)
})

const tierOptions = [
  { label: 'All Tiers', value: 'all' },
  { label: 'Premium Tier', value: 'premium' },
  { label: 'Free Tier', value: 'free' },
]

const inviteStatusPills: Array<{ id: 'all' | AdminInviteCodeStatus, label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'redeemed', label: 'Redeemed' },
  { id: 'revoked', label: 'Revoked' },
]

const hasTenantFilter = computed(() =>
  Boolean(admin.tenantFilters.search.trim()) || admin.tenantFilters.tier !== 'all',
)

const debouncedSearch = useDebounceFn(() => {
  loadTenants(1, admin.tenantsLimit.value)
}, 250)

function onSearch() {
  debouncedSearch()
}

function onTierChange() {
  loadTenants(1, admin.tenantsLimit.value)
}

function clearFilters() {
  admin.tenantFilters.search = ''
  admin.tenantFilters.tier = 'all'
  loadTenants(1, admin.tenantsLimit.value)
}

function onTenantsPageChange(nextPage: number) {
  loadTenants(nextPage, admin.tenantsLimit.value)
}

function onTenantsLimitChange(nextLimit: number) {
  loadTenants(1, nextLimit)
}

function selectInviteStatus(status: 'all' | AdminInviteCodeStatus) {
  loadInviteCodes(1, admin.inviteCodesLimit.value, status)
}

function onInviteCodesPageChange(nextPage: number) {
  loadInviteCodes(nextPage, admin.inviteCodesLimit.value, admin.inviteCodesStatus.value)
}

function onInviteCodesLimitChange(nextLimit: number) {
  loadInviteCodes(1, nextLimit, admin.inviteCodesStatus.value)
}

function openTenantDrawer(tenant: AdminTenantItem) {
  selectedTenantId.value = tenant.id
  drawerOpen.value = true
}

function copyToClipboard(text: string, label = 'Copied to clipboard') {
  navigator.clipboard.writeText(text)
  toast.add({
    title: label,
    color: 'success',
  })
}

function onTenantProvisioned() {
  provisionModalOpen.value = false
  loadTenants(1, admin.tenantsLimit.value)
}

function getInviteDisplayStatus(item: AdminInviteCodeItem): {
  label: string
  color: 'success' | 'neutral' | 'error' | 'warning'
  isExpired: boolean
} {
  if (item.status === 'redeemed') {
    return { label: 'Redeemed', color: 'neutral', isExpired: false }
  }
  if (item.status === 'revoked') {
    return { label: 'Revoked', color: 'error', isExpired: false }
  }
  const isExpired = Boolean(item.expiresAt && new Date(item.expiresAt).getTime() <= Date.now())
  if (isExpired) {
    return { label: 'Expired', color: 'warning', isExpired: true }
  }
  return { label: 'Active', color: 'success', isExpired: false }
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function buildMailtoHref(item: AdminInviteCodeItem): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const appUrl = origin ? `${origin}/welcome` : ''
  const subject = 'Your Tamago Egg Farm Cloud Invite Code'
  const lines = [
    'Hello,',
    '',
    'Here is your invite code to activate your Tamago cloud farm account:',
    `Invite Code: ${item.code}`,
    ...(appUrl ? ['', `Get started here: ${appUrl}`] : []),
    ...(item.expiresAt ? [`Expires: ${formatDate(item.expiresAt)}`] : []),
  ]
  const recipient = item.email ? encodeURIComponent(item.email) : ''
  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
}

function openInviteModal() {
  inviteForm.email = ''
  inviteForm.note = ''
  inviteForm.expiresInDays = 14
  createdInvite.value = null
  inviteModalOpen.value = true
}

async function handleCreateInvite() {
  creatingInvite.value = true
  try {
    const payload = {
      email: inviteForm.email.trim() || undefined,
      note: inviteForm.note.trim() || undefined,
      expiresInDays: Number(inviteForm.expiresInDays) > 0 ? Number(inviteForm.expiresInDays) : 14,
    }
    const created = await admin.createInviteCode(payload)
    createdInvite.value = created
    toast.add({
      title: `Invite code ${created.code} generated`,
      color: 'success',
    })
  }
  catch (err: unknown) {
    const message = (err as { data?: { message?: string }, message?: string })?.data?.message || 'Failed to generate invite code'
    toast.add({ title: message, color: 'error' })
  }
  finally {
    creatingInvite.value = false
  }
}

async function handleRevokeInvite(item: AdminInviteCodeItem) {
  revokingInviteId.value = item.id
  try {
    await admin.revokeInviteCode(item.id)
    toast.add({
      title: `Invite code ${item.code} revoked`,
      color: 'success',
    })
  }
  catch {
    toast.add({ title: 'Failed to revoke invite code', color: 'error' })
  }
  finally {
    revokingInviteId.value = null
  }
}
</script>

<template>
  <div class="space-y-4">
    <!-- Toolbar -->
    <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
      <div class="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <UInput
          v-model="admin.tenantFilters.search"
          icon="i-lucide-search"
          placeholder="Search farm, tenant ID, or member..."
          class="w-full sm:max-w-xs"
          @update:model-value="onSearch"
        />
        <USelect
          v-model="admin.tenantFilters.tier"
          :items="tierOptions"
          class="w-full sm:w-44"
          @update:model-value="onTierChange"
        />
      </div>

      <UButton
        color="primary"
        size="md"
        icon="i-lucide-plus"
        label="Provision New Farm"
        class="min-h-11 sm:min-h-9 shrink-0"
        @click="provisionModalOpen = true"
      />
    </div>

    <!-- Tenants Error Alert -->
    <UAlert
      v-if="admin.tenantsError.value"
      color="error"
      variant="subtle"
      icon="i-lucide-alert-circle"
      title="Couldn't load farms"
      description="Check your connection and try again."
    >
      <template #actions>
        <UButton
          color="error"
          variant="outline"
          size="sm"
          label="Retry"
          class="min-h-11 sm:min-h-9"
          @click="loadTenants(admin.tenantsPage.value, admin.tenantsLimit.value)"
        />
      </template>
    </UAlert>

    <!-- Skeletons -->
    <div
      v-if="admin.tenantsLoading.value && admin.tenants.value.length === 0"
      class="space-y-3"
    >
      <USkeleton
        v-for="n in 5"
        :key="n"
        class="h-16 w-full rounded-xl bg-accented"
      />
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!admin.tenantsLoading.value && admin.tenants.value.length === 0"
      class="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-default"
    >
      <UIcon
        :name="hasTenantFilter ? 'i-lucide-filter-x' : 'i-lucide-building-2'"
        class="size-12 text-muted mb-3"
      />
      <h3 class="text-base font-bold text-highlighted mb-1">
        {{ hasTenantFilter ? 'No matching farms found' : 'No tenant farms registered yet' }}
      </h3>
      <p class="text-sm text-muted max-w-sm mb-4">
        {{ hasTenantFilter
          ? 'No farms match the current search or tier filter.'
          : 'Click "Provision New Farm" to create your first cloud database and onboard an egg farm.' }}
      </p>
      <UButton
        v-if="hasTenantFilter"
        color="neutral"
        variant="outline"
        size="sm"
        label="Clear Filters"
        class="min-h-11 sm:min-h-9"
        @click="clearFilters"
      />
      <UButton
        v-else
        color="primary"
        size="md"
        icon="i-lucide-plus"
        label="Provision New Farm"
        class="min-h-11 sm:min-h-9"
        @click="provisionModalOpen = true"
      />
    </div>

    <!-- Desktop Table View -->
    <div
      v-else-if="admin.tenants.value.length > 0"
      class="hidden md:block overflow-x-auto rounded-2xl border border-default bg-elevated/40 transition-opacity"
      :class="{ 'opacity-60 pointer-events-none': admin.tenantsLoading.value }"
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
              Tier
            </th>
            <th class="px-4 py-3">
              Tray / Cur
            </th>
            <th class="px-4 py-3">
              Members
            </th>
            <th class="px-4 py-3">
              Database Target
            </th>
            <th class="px-4 py-3">
              Created
            </th>
            <th class="px-4 py-3 text-right">
              Actions
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-default">
          <tr
            v-for="tenant in admin.tenants.value"
            :key="tenant.id"
            class="hover:bg-muted/10 transition-colors cursor-pointer"
            @click="openTenantDrawer(tenant)"
          >
            <td class="px-4 py-3 font-semibold text-highlighted">
              {{ tenant.name }}
            </td>
            <td
              class="px-4 py-3 font-mono text-xs text-muted"
              @click.stop
            >
              <button
                type="button"
                class="hover:text-primary transition-colors flex items-center gap-1 cursor-pointer"
                @click="copyToClipboard(tenant.id, 'Tenant ID copied')"
              >
                <span>{{ tenant.id.slice(0, 8) }}...</span>
                <UIcon
                  name="i-lucide-copy"
                  class="size-3.5"
                />
              </button>
            </td>
            <td class="px-4 py-3">
              <UBadge
                :color="tenant.tier === 'premium' ? 'success' : 'neutral'"
                variant="subtle"
                size="xs"
              >
                {{ tenant.tier === 'premium' ? 'Premium' : 'Free' }}
              </UBadge>
            </td>
            <td class="px-4 py-3 text-xs text-muted">
              {{ tenant.eggsPerTray }} / {{ tenant.currency }}
            </td>
            <td class="px-4 py-3 text-xs text-muted">
              {{ tenant.memberCount }} {{ tenant.memberCount === 1 ? 'member' : 'members' }}
            </td>
            <td class="px-4 py-3 text-xs font-mono text-muted">
              {{ tenant.dbType === 'turso' ? `tamago-${tenant.id.slice(0, 8)}` : 'file:local' }}
            </td>
            <td class="px-4 py-3 text-xs text-muted">
              {{ new Date(tenant.createdAt).toLocaleDateString() }}
            </td>
            <td
              class="px-4 py-3 text-right"
              @click.stop
            >
              <UButton
                color="neutral"
                variant="ghost"
                size="xs"
                icon="i-lucide-chevron-right"
                @click="openTenantDrawer(tenant)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Mobile Cards View -->
    <div
      v-if="admin.tenants.value.length > 0"
      class="md:hidden space-y-3 transition-opacity"
      :class="{ 'opacity-60 pointer-events-none': admin.tenantsLoading.value }"
    >
      <div
        v-for="tenant in admin.tenants.value"
        :key="tenant.id"
        class="p-4 rounded-2xl border border-default bg-elevated/40 space-y-3 cursor-pointer"
        @click="openTenantDrawer(tenant)"
      >
        <div class="flex items-start justify-between">
          <div>
            <h4 class="font-bold text-highlighted text-base">
              {{ tenant.name }}
            </h4>
            <div class="flex items-center gap-2 mt-1">
              <span class="text-xs font-mono text-muted">{{ tenant.id.slice(0, 10) }}</span>
              <button
                type="button"
                class="text-muted hover:text-primary min-h-11 min-w-11 flex items-center justify-center -m-3 cursor-pointer"
                @click.stop="copyToClipboard(tenant.id, 'Tenant ID copied')"
              >
                <UIcon
                  name="i-lucide-copy"
                  class="size-4"
                />
              </button>
            </div>
          </div>
          <UBadge
            :color="tenant.tier === 'premium' ? 'success' : 'neutral'"
            variant="subtle"
            size="xs"
          >
            {{ tenant.tier === 'premium' ? 'Premium' : 'Free' }}
          </UBadge>
        </div>

        <div class="grid grid-cols-2 gap-2 text-xs text-muted pt-2 border-t border-default/50">
          <div>Settings: {{ tenant.eggsPerTray }} eggs/tray · {{ tenant.currency }}</div>
          <div>Members: {{ tenant.memberCount }}</div>
          <div class="col-span-2 font-mono">
            DB: {{ tenant.dbType === 'turso' ? 'Turso Cloud' : 'Local SQLite' }}
          </div>
        </div>

        <div class="pt-2 flex justify-end">
          <UButton
            color="primary"
            variant="ghost"
            size="sm"
            label="View Details >"
            class="min-h-11"
            @click.stop="openTenantDrawer(tenant)"
          />
        </div>
      </div>
    </div>

    <AdminTablePagination
      :page="admin.tenantsPage.value"
      :limit="admin.tenantsLimit.value"
      :total="admin.tenantsTotal.value"
      :page-size-options="[10, 20, 50]"
      :loading="admin.tenantsLoading.value"
      @update:page="onTenantsPageChange"
      @update:limit="onTenantsLimitChange"
    />

    <!-- Invite Codes Panel -->
    <div class="pt-6 border-t border-default space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 class="text-base font-semibold text-highlighted">
            Invite Codes
          </h3>
          <p class="text-xs text-muted">
            Generate single-use invite codes for new farm owners upgrading to Cloud.
          </p>
        </div>
        <UButton
          icon="i-lucide-ticket-plus"
          label="Generate Invite Code"
          color="primary"
          variant="soft"
          class="min-h-11"
          @click="openInviteModal"
        />
      </div>

      <!-- Invite Status Filter Pills -->
      <div
        role="group"
        aria-label="Filter invite codes by status"
        class="flex items-center gap-1.5 p-1 rounded-xl bg-muted/20 border border-default/50 w-fit max-w-full overflow-x-auto"
      >
        <UButton
          v-for="pill in inviteStatusPills"
          :key="pill.id"
          :color="admin.inviteCodesStatus.value === pill.id ? 'primary' : 'neutral'"
          :variant="admin.inviteCodesStatus.value === pill.id ? 'subtle' : 'ghost'"
          size="xs"
          class="rounded-lg font-medium cursor-pointer shrink-0 min-h-11 sm:min-h-8"
          :aria-pressed="admin.inviteCodesStatus.value === pill.id"
          @click="selectInviteStatus(pill.id)"
        >
          {{ pill.label }}
        </UButton>
      </div>

      <!-- Invite Codes Error Alert -->
      <UAlert
        v-if="admin.inviteCodesError.value"
        color="error"
        variant="subtle"
        icon="i-lucide-alert-circle"
        title="Couldn't load invite codes"
        description="Check your connection and try again."
      >
        <template #actions>
          <UButton
            color="error"
            variant="outline"
            size="sm"
            label="Retry"
            class="min-h-11 sm:min-h-9"
            @click="loadInviteCodes(admin.inviteCodesPage.value, admin.inviteCodesLimit.value, admin.inviteCodesStatus.value)"
          />
        </template>
      </UAlert>

      <div
        v-if="admin.inviteCodesLoading.value && admin.inviteCodes.value.length === 0"
        class="py-6 text-center text-sm text-muted"
      >
        Loading invite codes...
      </div>

      <div
        v-else-if="!admin.inviteCodesLoading.value && admin.inviteCodes.value.length === 0"
        class="rounded-2xl border border-default bg-elevated/30 py-8 px-4 text-center space-y-3"
      >
        <p class="text-sm text-muted">
          {{ admin.inviteCodesStatus.value === 'all'
            ? 'No invite codes generated yet.'
            : `No ${admin.inviteCodesStatus.value} invite codes found.` }}
        </p>
        <UButton
          v-if="admin.inviteCodesStatus.value !== 'all'"
          color="neutral"
          variant="outline"
          size="sm"
          label="Show All Codes"
          class="min-h-11 sm:min-h-9"
          @click="selectInviteStatus('all')"
        />
      </div>

      <!-- Desktop Invite Codes Table -->
      <div
        v-else-if="admin.inviteCodes.value.length > 0"
        class="hidden md:block overflow-x-auto rounded-2xl border border-default bg-elevated/30 transition-opacity"
        :class="{ 'opacity-60 pointer-events-none': admin.inviteCodesLoading.value }"
      >
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b border-default text-xs text-muted uppercase tracking-wider bg-elevated/60">
              <th class="py-3 px-4 font-semibold">
                Code
              </th>
              <th class="py-3 px-4 font-semibold">
                Status
              </th>
              <th class="py-3 px-4 font-semibold">
                Target / Note
              </th>
              <th class="py-3 px-4 font-semibold">
                Expires / Redeemed
              </th>
              <th class="py-3 px-4 font-semibold text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default text-sm">
            <tr
              v-for="item in admin.inviteCodes.value"
              :key="item.id"
              class="hover:bg-elevated/50 transition-colors"
            >
              <td class="py-3 px-4">
                <div class="flex items-center gap-2">
                  <span class="font-mono font-semibold text-highlighted tracking-wide">{{ item.code }}</span>
                  <button
                    type="button"
                    class="text-muted hover:text-primary transition-colors cursor-pointer min-h-8 min-w-8 flex items-center justify-center"
                    aria-label="Copy invite code"
                    title="Copy code"
                    @click="copyToClipboard(item.code, `Copied ${item.code}`)"
                  >
                    <UIcon
                      name="i-lucide-copy"
                      class="size-3.5"
                    />
                  </button>
                </div>
              </td>
              <td class="py-3 px-4">
                <UBadge
                  :color="getInviteDisplayStatus(item).color"
                  variant="subtle"
                  size="xs"
                >
                  {{ getInviteDisplayStatus(item).label }}
                </UBadge>
              </td>
              <td class="py-3 px-4">
                <div class="space-y-0.5">
                  <div class="text-highlighted">
                    {{ item.email || 'Any email' }}
                  </div>
                  <div
                    v-if="item.note"
                    class="text-xs text-muted"
                  >
                    {{ item.note }}
                  </div>
                </div>
              </td>
              <td class="py-3 px-4 text-xs text-muted">
                <div v-if="item.status === 'redeemed'">
                  Redeemed by {{ item.redeemedByTenantName || item.redeemedByTenantId || 'farm' }}
                  <span v-if="item.redeemedAt">· {{ formatDate(item.redeemedAt) }}</span>
                </div>
                <div v-else>
                  Expires: {{ formatDate(item.expiresAt) }}
                </div>
              </td>
              <td class="py-3 px-4 text-right">
                <div class="flex items-center justify-end gap-1.5">
                  <UButton
                    icon="i-lucide-copy"
                    label="Copy"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    class="min-h-8"
                    @click="copyToClipboard(item.code, `Copied ${item.code}`)"
                  />
                  <UButton
                    v-if="item.status === 'active' && !getInviteDisplayStatus(item).isExpired"
                    :to="buildMailtoHref(item)"
                    external
                    icon="i-lucide-mail"
                    label="Email"
                    color="primary"
                    variant="ghost"
                    size="xs"
                    class="min-h-8"
                  />
                  <UButton
                    v-if="item.status === 'active'"
                    icon="i-lucide-ban"
                    label="Revoke"
                    color="error"
                    variant="ghost"
                    size="xs"
                    class="min-h-8"
                    :loading="revokingInviteId === item.id"
                    @click="handleRevokeInvite(item)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile Invite Codes Cards -->
      <div
        v-if="admin.inviteCodes.value.length > 0"
        class="md:hidden space-y-3 transition-opacity"
        :class="{ 'opacity-60 pointer-events-none': admin.inviteCodesLoading.value }"
      >
        <div
          v-for="item in admin.inviteCodes.value"
          :key="item.id"
          class="p-4 rounded-2xl border border-default bg-elevated/40 space-y-3"
        >
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="font-mono font-semibold text-highlighted tracking-wide">
                {{ item.code }}
              </div>
              <div class="text-xs text-muted mt-0.5">
                {{ item.email || 'Any email' }}
              </div>
              <div
                v-if="item.note"
                class="text-xs text-muted mt-0.5"
              >
                {{ item.note }}
              </div>
            </div>
            <UBadge
              :color="getInviteDisplayStatus(item).color"
              variant="subtle"
              size="xs"
            >
              {{ getInviteDisplayStatus(item).label }}
            </UBadge>
          </div>
          <div class="text-xs text-muted">
            <span v-if="item.status === 'redeemed'">
              Redeemed by {{ item.redeemedByTenantName || item.redeemedByTenantId || 'farm' }}
            </span>
            <span v-else>
              Expires: {{ formatDate(item.expiresAt) }}
            </span>
          </div>
          <div class="flex flex-wrap gap-2 pt-2 border-t border-default/50">
            <UButton
              icon="i-lucide-copy"
              label="Copy Code"
              color="neutral"
              variant="outline"
              size="sm"
              class="min-h-11 flex-1"
              @click="copyToClipboard(item.code, `Copied ${item.code}`)"
            />
            <UButton
              v-if="item.status === 'active' && !getInviteDisplayStatus(item).isExpired"
              :to="buildMailtoHref(item)"
              external
              icon="i-lucide-mail"
              label="Send via Email"
              color="primary"
              variant="soft"
              size="sm"
              class="min-h-11 flex-1"
            />
            <UButton
              v-if="item.status === 'active'"
              icon="i-lucide-ban"
              label="Revoke"
              color="error"
              variant="ghost"
              size="sm"
              class="min-h-11"
              :loading="revokingInviteId === item.id"
              @click="handleRevokeInvite(item)"
            />
          </div>
        </div>
      </div>

      <AdminTablePagination
        :page="admin.inviteCodesPage.value"
        :limit="admin.inviteCodesLimit.value"
        :total="admin.inviteCodesTotal.value"
        :page-size-options="[10, 20, 50]"
        :loading="admin.inviteCodesLoading.value"
        @update:page="onInviteCodesPageChange"
        @update:limit="onInviteCodesLimitChange"
      />
    </div>

    <!-- Generate Invite Code Modal -->
    <UModal
      v-model:open="inviteModalOpen"
      title="Generate Invite Code"
      description="Create a single-use invite code for a new farm owner."
      :ui="sheetUi(480)"
    >
      <template #body>
        <div
          v-if="createdInvite"
          class="space-y-4"
        >
          <div class="rounded-xl border border-success/40 bg-success/10 p-4 space-y-2 text-center">
            <p class="text-xs font-semibold uppercase tracking-wide text-success">
              Invite Code Ready
            </p>
            <p class="text-2xl font-mono font-bold tracking-widest text-highlighted">
              {{ createdInvite.code }}
            </p>
            <p class="text-xs text-muted">
              Expires {{ formatDate(createdInvite.expiresAt) }}
            </p>
          </div>
          <div class="flex flex-col sm:flex-row gap-2">
            <UButton
              icon="i-lucide-copy"
              label="Copy Code"
              color="primary"
              class="min-h-11 flex-1"
              @click="copyToClipboard(createdInvite.code, `Copied ${createdInvite.code}`)"
            />
            <UButton
              :to="buildMailtoHref(createdInvite)"
              external
              icon="i-lucide-mail"
              label="Send via Email"
              color="neutral"
              variant="outline"
              class="min-h-11 flex-1"
            />
          </div>
          <UButton
            label="Done"
            color="neutral"
            variant="ghost"
            block
            class="min-h-11"
            @click="inviteModalOpen = false"
          />
        </div>

        <form
          v-else
          class="space-y-4"
          @submit.prevent="handleCreateInvite"
        >
          <UFormField
            label="Target Email (optional)"
            help="Leave blank to allow any verified email address, or restrict this code to a specific owner."
          >
            <UInput
              v-model="inviteForm.email"
              type="email"
              placeholder="owner@farm.com"
              class="w-full"
            />
          </UFormField>

          <UFormField label="Note / Farm Reference (optional)">
            <UInput
              v-model="inviteForm.note"
              placeholder="e.g. Batangas Poultry Beta"
              class="w-full"
            />
          </UFormField>

          <UFormField label="Expires In (days)">
            <UInput
              v-model.number="inviteForm.expiresInDays"
              type="number"
              :min="1"
              :max="365"
              class="w-full"
            />
          </UFormField>

          <div class="flex justify-end gap-2 pt-2">
            <UButton
              type="button"
              label="Cancel"
              color="neutral"
              variant="ghost"
              class="min-h-11"
              @click="inviteModalOpen = false"
            />
            <UButton
              type="submit"
              label="Generate Code"
              color="primary"
              class="min-h-11"
              :loading="creatingInvite"
            />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Details Inspector Drawer -->
    <AdminTenantDrawer
      v-model:open="drawerOpen"
      :tenant-id="selectedTenantId"
      @settings-updated="admin.fetchTenants()"
    />

    <!-- Provisioning Modal -->
    <AdminTenantProvisionModal
      v-model:open="provisionModalOpen"
      @provisioned="onTenantProvisioned"
    />
  </div>
</template>
