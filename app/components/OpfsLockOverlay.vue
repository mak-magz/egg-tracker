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
  <div
    v-if="isVisible"
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="opfs-lock-title"
    aria-describedby="opfs-lock-desc"
    class="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
  >
    <div class="w-full max-w-md rounded-2xl border border-default bg-default p-6 shadow-xl space-y-4">
      <div class="flex items-start gap-3">
        <div class="size-11 rounded-full bg-warning/15 text-warning flex items-center justify-center shrink-0">
          <UIcon
            name="i-lucide-layers"
            class="size-6"
          />
        </div>
        <div class="min-w-0 flex-1">
          <h2
            id="opfs-lock-title"
            class="text-lg font-bold text-highlighted"
          >
            Tamago open in another tab
          </h2>
          <p
            id="opfs-lock-desc"
            class="text-sm text-muted mt-1"
          >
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
  </div>
</template>
