<script setup lang="ts">
import { sheetUi } from '~/utils/sheet-ui'
import { buildInviteMailtoHref } from '~/utils/admin-invite-mailto'

export interface InviteCodeReadyData {
  code: string
  email: string | null
  expiresAt: string | null
}

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  inviteCode: InviteCodeReadyData | null
}>()

const toast = useToast()

function formatDate(iso: string | null): string {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

async function copyCode() {
  if (!props.inviteCode) return
  try {
    await navigator.clipboard.writeText(props.inviteCode.code)
    toast.add({ title: `Copied ${props.inviteCode.code}`, color: 'success' })
  }
  catch {
    toast.add({ title: 'Copy failed', color: 'error' })
  }
}

const mailtoHref = computed(() => {
  if (!props.inviteCode) return '#'
  return buildInviteMailtoHref(props.inviteCode)
})
</script>

<template>
  <UModal
    v-model:open="open"
    title="Invite Code Ready"
    description="Share this single-use Cloud Sync invite code with the requester."
    :ui="sheetUi(480)"
  >
    <template #body>
      <div
        v-if="inviteCode"
        class="space-y-4"
      >
        <div class="rounded-xl border border-success/40 bg-success/10 p-4 space-y-2 text-center">
          <p class="text-xs font-semibold uppercase tracking-wide text-success">
            Invite Code Ready
          </p>
          <p class="text-2xl font-mono font-bold tracking-widest text-highlighted">
            {{ inviteCode.code }}
          </p>
          <p
            v-if="inviteCode.email"
            class="text-xs font-medium text-default"
          >
            For {{ inviteCode.email }}
          </p>
          <p class="text-xs text-muted">
            Expires {{ formatDate(inviteCode.expiresAt) }}
          </p>
        </div>

        <div class="flex flex-col sm:flex-row gap-2">
          <UButton
            icon="i-lucide-copy"
            label="Copy Code"
            color="primary"
            class="min-h-11 flex-1"
            @click="copyCode"
          />
          <UButton
            :to="mailtoHref"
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
          @click="open = false"
        />
      </div>
    </template>
  </UModal>
</template>
