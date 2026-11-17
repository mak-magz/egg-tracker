<!-- Sign-in (T18: AC1–AC8, AC10, AC11 banner). Design: template.html sign-in card; §2.5 "Sign-in". -->
<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { signInSchema } from '#shared/schemas/auth'
import type { SignInInput } from '#shared/schemas/auth'
import type { LocalDataSummary } from '#shared/types/api'
import { safeReturnTo } from '#shared/utils/return-to'
import { formatLocalDataSummaryItems } from '~/composables/useLocalReplaceGuard'
import { localWorker } from '~/local/client'
import { AUTH_ERROR_COPY } from '~/utils/auth-errors'
import { sheetUi } from '~/utils/sheet-ui'

definePageMeta({ layout: 'auth', auth: 'guest' })
useHead({ title: 'Sign in · Tamago' })

const route = useRoute()
const { signIn, resetLockedLocalData } = useAuthActions()
const { validateOn, eager, onError } = useSubmitValidation()

// Shared with /forgot-password so a typed email carries over (§3.5), never through the URL.
const lastEmail = useState('auth:lastEmail', () => '')
const state = reactive({ email: lastEmail.value, password: '' })
watch(() => state.email, v => (lastEmail.value = v))

const expired = ref(route.query.reason === 'expired')
const lockedSummary = ref<LocalDataSummary | null>(null)
const isDeviceLocked = computed(() => route.query.reason === 'locked' || Boolean(lockedSummary.value?.ownerUid))
const canResetDevice = computed(() => isDeviceLocked.value || Boolean(lockedSummary.value?.hasData))
const summaryItems = computed(() => formatLocalDataSummaryItems(lockedSummary.value))

const errorMessage = ref<string | null>(null)
const submitting = ref(false)
const resetModalOpen = ref(false)
const resetting = ref(false)
const resetError = ref<string | null>(null)
const passwordInput = useTemplateRef<{ focus: () => void }>('passwordInput')
const form = useTemplateRef<{ clear: (path?: string) => void }>('form')

onMounted(async () => {
  try {
    lockedSummary.value = await localWorker.getLocalDataSummary()
  }
  catch {
    lockedSummary.value = null
  }
})

async function onSubmit(event: FormSubmitEvent<SignInInput>) {
  expired.value = false
  errorMessage.value = null
  submitting.value = true
  const result = await signIn(event.data.email, event.data.password)
  if (result.ok) {
    // Keep the spinner through the navigation: no toast on success (§2.5).
    await navigateTo(safeReturnTo(route.query.redirect) ?? '/', { replace: true })
    return
  }
  submitting.value = false
  errorMessage.value = AUTH_ERROR_COPY[result.kind]
  if (result.kind === 'invalid_credentials') {
    state.password = ''
    await nextTick()
    // The banner explains it; no extra 'Enter your password' under the emptied field.
    form.value?.clear('password')
    passwordInput.value?.focus()
  }
}

async function handleResetDevice() {
  if (resetting.value) return
  resetting.value = true
  resetError.value = null
  try {
    await resetLockedLocalData()
    resetModalOpen.value = false
  }
  catch (err: unknown) {
    const e = err as { message?: string }
    resetError.value = e?.message || 'Failed to erase local device data. Please try again.'
  }
  finally {
    resetting.value = false
  }
}
</script>

<template>
  <AuthCard
    title="Tamago"
    description="Sign in to your tracker"
  >
    <AuthBanner
      v-if="errorMessage"
      :message="errorMessage"
    />
    <AuthBanner
      v-else-if="isDeviceLocked"
      tone="info"
      :message="AUTH_ERROR_COPY.device_locked"
    />
    <AuthBanner
      v-else-if="expired"
      tone="info"
      :message="AUTH_ERROR_COPY.session_expired"
    />

    <UForm
      ref="form"
      :schema="signInSchema"
      :state="state"
      :validate-on="validateOn"
      class="flex flex-col gap-6"
      @submit="onSubmit"
      @error="onError"
    >
      <div class="flex flex-col gap-4">
        <UFormField
          label="Email"
          name="email"
          size="xl"
          :eager-validation="eager"
        >
          <UInput
            v-model="state.email"
            type="email"
            inputmode="email"
            autocomplete="username"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="next"
            placeholder="you@yourfarm.com"
            size="xl"
            class="w-full"
            autofocus
          />
        </UFormField>

        <UFormField
          label="Password"
          name="password"
          size="xl"
          :eager-validation="eager"
        >
          <PasswordInput
            ref="passwordInput"
            v-model="state.password"
            autocomplete="current-password"
            enterkeyhint="go"
            placeholder="••••••••"
          />
        </UFormField>
      </div>

      <UButton
        type="submit"
        size="xl"
        block
        :loading="submitting"
        label="Sign in"
      />
    </UForm>

    <div class="flex flex-col gap-2">
      <UButton
        to="/forgot-password"
        variant="link"
        size="xl"
        block
        label="Forgot password?"
      />

      <div
        v-if="!isDeviceLocked || canResetDevice"
        class="border-t border-default pt-2 text-center flex flex-col gap-1"
      >
        <UButton
          v-if="!isDeviceLocked"
          to="/farm"
          variant="ghost"
          color="neutral"
          size="lg"
          block
          class="min-h-11"
          icon="i-lucide-arrow-left"
          label="Continue offline without signing in"
        />

        <UButton
          v-if="canResetDevice"
          type="button"
          variant="ghost"
          color="error"
          size="lg"
          block
          class="min-h-11"
          icon="i-lucide-trash-2"
          label="Reset device data & start fresh"
          @click="resetError = null; resetModalOpen = true"
        />
      </div>
    </div>

    <UModal
      v-model:open="resetModalOpen"
      title="Reset device data?"
      description="Permanently erase local farm data stored on this device."
      :dismissible="!resetting"
      :ui="sheetUi(480)"
    >
      <template #content>
        <div class="p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <div class="flex items-start gap-3 mb-3">
            <div class="size-10 rounded-full bg-error/15 text-error flex items-center justify-center shrink-0">
              <UIcon
                name="i-lucide-alert-triangle"
                class="size-5"
              />
            </div>
            <div class="min-w-0 flex-1">
              <h3 class="text-lg font-bold text-highlighted">
                Reset device data?
              </h3>
              <p class="text-sm text-muted mt-1">
                Any unsynced local farm data on this device will be permanently erased and cannot be recovered.
              </p>
            </div>
          </div>

          <div
            v-if="summaryItems.length > 0"
            class="rounded-xl border border-default bg-elevated/50 p-3.5 mb-4 flex flex-wrap gap-2"
          >
            <UBadge
              v-for="item in summaryItems"
              :key="item"
              color="neutral"
              variant="subtle"
              size="sm"
            >
              {{ item }}
            </UBadge>
          </div>

          <UAlert
            v-if="resetError"
            color="error"
            variant="subtle"
            :title="resetError"
            class="mb-4"
          />

          <div class="flex flex-col gap-2.5">
            <UButton
              type="button"
              color="error"
              block
              size="lg"
              class="min-h-11 justify-center"
              icon="i-lucide-trash-2"
              :loading="resetting"
              label="Erase Local Data & Start Fresh"
              @click="handleResetDevice"
            />
            <UButton
              type="button"
              color="neutral"
              variant="ghost"
              block
              size="lg"
              class="min-h-11 justify-center"
              :disabled="resetting"
              label="Cancel"
              @click="resetModalOpen = false"
            />
          </div>
        </div>
      </template>
    </UModal>
  </AuthCard>
</template>
