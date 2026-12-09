<script setup lang="ts">
import { z } from 'zod'

const props = defineProps<{
  /** Optional custom submit handler (used in Storybook/tests) */
  submitRequest?: (payload: { email: string, farmName?: string, website?: string }) => Promise<{ ok: true }>
}>()

const formSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .email('Enter a valid email address.')
    .max(254, 'Enter a valid email address.'),
  farmName: z
    .string()
    .trim()
    .max(120, 'Farm name must be 120 characters or less.')
    .optional(),
})

const state = reactive({
  email: '',
  farmName: '',
  website: '',
})

const fieldErrors = reactive<{ email?: string, farmName?: string }>({})
const submitting = ref(false)
const submitted = ref(false)
const alertState = ref<{
  kind: 'rate_limited' | 'offline' | 'server_error'
  title: string
  description: string
  icon: string
  color: 'warning' | 'error'
} | null>(null)

function clearFieldError(field: 'email' | 'farmName') {
  if (fieldErrors[field]) {
    fieldErrors[field] = undefined
  }
}

function validate(): boolean {
  fieldErrors.email = undefined
  fieldErrors.farmName = undefined

  const result = formSchema.safeParse({
    email: state.email,
    farmName: state.farmName || undefined,
  })

  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = issue.path[0]
      if (key === 'email' && !fieldErrors.email) {
        fieldErrors.email = issue.message
      }
      if (key === 'farmName' && !fieldErrors.farmName) {
        fieldErrors.farmName = issue.message
      }
    }
    return false
  }
  return true
}

async function handleSubmit() {
  if (submitting.value) return
  alertState.value = null

  if (!validate()) return

  submitting.value = true
  try {
    const payload = {
      email: state.email.trim().toLowerCase(),
      farmName: state.farmName.trim() || undefined,
      website: state.website || undefined,
    }

    if (props.submitRequest) {
      await props.submitRequest(payload)
    }
    else {
      await $fetch('/api/public/invite-requests', {
        method: 'POST',
        body: payload,
      })
    }

    submitted.value = true
  }
  catch (err: unknown) {
    const fetchErr = err as { statusCode?: number, status?: number, data?: { code?: string, fields?: Record<string, string> } }
    const status = fetchErr?.statusCode ?? fetchErr?.status

    if (status === 400 && fetchErr?.data?.fields) {
      if (fetchErr.data.fields.email) fieldErrors.email = fetchErr.data.fields.email
      if (fetchErr.data.fields.farmName) fieldErrors.farmName = fetchErr.data.fields.farmName
      return
    }

    if (status === 429 || fetchErr?.data?.code === 'rate_limited') {
      alertState.value = {
        kind: 'rate_limited',
        title: 'Too many requests',
        description: 'Please wait a few minutes before submitting again.',
        icon: 'i-lucide-clock',
        color: 'warning',
      }
      return
    }

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false
    if (isOffline || !status) {
      alertState.value = {
        kind: 'offline',
        title: 'You appear to be offline',
        description: 'You appear to be offline. Connect to the internet and try again.',
        icon: 'i-lucide-wifi-off',
        color: 'error',
      }
      return
    }

    alertState.value = {
      kind: 'server_error',
      title: 'Request failed',
      description: 'Couldn\'t send your request right now. Please try again.',
      icon: 'i-lucide-alert-circle',
      color: 'error',
    }
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <div
      v-if="submitted"
      aria-live="polite"
      class="space-y-4"
    >
      <UAlert
        color="success"
        variant="subtle"
        icon="i-lucide-check-circle"
        title="You're on the early-access list"
        description="Cloud Sync is invite-only and we review requests manually. We'll email your invite code once a spot opens. You can start using Free Offline right away."
      />
      <div class="flex flex-wrap items-center gap-3">
        <UButton
          to="/welcome"
          size="xl"
          color="primary"
          variant="solid"
          trailing-icon="i-lucide-arrow-right"
          label="Try Free Offline"
        />
      </div>
    </div>

    <template v-else>
      <div
        v-if="alertState"
        aria-live="polite"
      >
        <UAlert
          :color="alertState.color"
          variant="subtle"
          :icon="alertState.icon"
          :title="alertState.title"
          :description="alertState.description"
        >
          <template
            v-if="alertState.color === 'error'"
            #actions
          >
            <UButton
              size="sm"
              color="error"
              variant="outline"
              label="Retry"
              class="min-h-11 sm:min-h-9"
              @click="handleSubmit"
            />
          </template>
        </UAlert>
      </div>

      <form
        novalidate
        class="space-y-4"
        @submit.prevent="handleSubmit"
      >
        <!-- Honeypot field -->
        <div
          class="sr-only"
          aria-hidden="true"
        >
          <label for="invite-website">Website</label>
          <input
            id="invite-website"
            v-model="state.website"
            type="text"
            name="website"
            tabindex="-1"
            autocomplete="off"
          >
        </div>

        <UFormField
          label="Email address"
          name="email"
          required
          :error="fieldErrors.email"
        >
          <UInput
            id="invite-email"
            v-model="state.email"
            type="email"
            autocomplete="email"
            placeholder="owner@yourfarm.com"
            size="xl"
            :disabled="submitting"
            class="w-full"
            @update:model-value="clearFieldError('email')"
          />
        </UFormField>

        <UFormField
          label="Farm name (optional)"
          name="farmName"
          :error="fieldErrors.farmName"
        >
          <UInput
            id="invite-farm-name"
            v-model="state.farmName"
            type="text"
            autocomplete="organization"
            placeholder="e.g. Sunrise Poultry Farm"
            size="xl"
            :disabled="submitting"
            class="w-full"
            @update:model-value="clearFieldError('farmName')"
          />
        </UFormField>

        <UButton
          type="submit"
          size="xl"
          color="primary"
          variant="solid"
          block
          :loading="submitting"
          :disabled="submitting"
          :label="submitting ? 'Submitting...' : 'Request Cloud Sync Invite'"
        />

        <p class="text-xs text-muted text-center">
          We'll only use your email to send your invite code.
        </p>
      </form>
    </template>
  </div>
</template>
