<script setup lang="ts">
definePageMeta({
  middleware: 'admin',
  layout: false,
  auth: 'public',
})

useHead({
  title: 'Control Plane · Tamago Admin',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})

const route = useRoute()
const router = useRouter()
const admin = useAdmin()

const currentTab = computed({
  get: () => (route.query.tab as string) || 'overview',
  set: (val: string) => {
    router.replace({ query: { ...route.query, tab: val } })
  },
})

onMounted(() => {
  if (!admin.accessDenied.value) {
    admin.fetchMetrics(true)
  }
})
</script>

<template>
  <div class="min-h-screen bg-default text-default">
    <AdminAccessDenied v-if="admin.accessDenied.value" />

    <template v-else>
      <a
        href="#main-content"
        class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-default focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-highlighted focus:shadow-lg focus:ring-2 focus:ring-primary"
      >
        Skip to content
      </a>
      <AdminNavShell v-model:tab="currentTab" />

      <main
        id="main-content"
        tabindex="-1"
        class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 focus:outline-none"
      >
        <AdminOverviewTab v-if="currentTab === 'overview'" />
        <AdminTenantsTab v-else-if="currentTab === 'tenants'" />
        <AdminInviteRequestsTab v-else-if="currentTab === 'invite-requests'" />
        <AdminUsersTab v-else-if="currentTab === 'users'" />
        <AdminMigrationsTab v-else-if="currentTab === 'migrations'" />
        <AdminSyncTelemetryTab v-else-if="currentTab === 'sync'" />
        <AdminAuditLogsTab v-else-if="currentTab === 'audit'" />
      </main>
    </template>
  </div>
</template>
