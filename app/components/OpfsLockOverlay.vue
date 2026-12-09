<script setup lang="ts">
import { localWorker } from '../local/client'

const route = useRoute()
const stillLocked = ref(false)
const retrying = computed(() => localWorker.opfsLockRetrying.value)

const isAdminRoute = computed(() => {
  const path = route.path || ''
  return path.startsWith('/admin') || path.startsWith('/login/admin')
})

const isVisible = computed(() => localWorker.opfsLocked.value && !isAdminRoute.value)

async function handleRetry() {
  stillLocked.value = false
  const unlocked = await localWorker.retryOpfsLock()
  if (unlocked) {
    if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }
  else {
    stillLocked.value = true
  }
}
</script>

<template>
  <UModal
    :open="isVisible"
    :dismissible="false"
    :close="false"
    title="Tamago open in another tab"
    description="Tamago is already open in another browser tab. Close the other tab to protect your local farm data, then click Retry."
    :ui="{ content: 'max-w-md rounded-2xl' }"
  >
    <template #content>
      <div class="p-6 space-y-4">
        <div class="flex items-start gap-3">
          <div class="size-11 rounded-full bg-warning/15 text-warning flex items-center justify-center shrink-0">
            <UIcon
              name="i-lucide-layers"
              class="size-6"
            />
          </div>
          <div class="min-w-0 flex-1">
            <h2 class="text-lg font-bold text-highlighted">
              Tamago open in another tab
            </h2>
            <p class="text-sm text-muted mt-1">
              Tamago is already open in another browser tab. Close the other tab to protect your local farm data, then click Retry.
            </p>
          </div>
        </div>

        <UAlert
          v-if="stillLocked"
          color="warning"
          variant="subtle"
          title="Still locked by another tab"
          description="Make sure all other Tamago tabs are closed before retrying."
        />

        <UButton
          type="button"
          color="primary"
          size="lg"
          block
          class="min-h-11 justify-center"
          icon="i-lucide-refresh-cw"
          :loading="retrying"
          label="Retry Connection"
          @click="handleRetry"
        />
      </div>
    </template>
  </UModal>
</template>
