<script setup lang="ts">
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut as firebaseSignOut } from 'firebase/auth'
import { isTerminalAuthError } from '~/composables/useTier'
import { mapUpgradeError } from '~/utils/auth-errors'
import { normalizeFarmSnapshot } from '../../core/utils/sync-payload'
import { localWorker } from '../local/client'
import { syncEngine } from '../local/sync'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'upgraded': []
}>()

const auth = useFirebaseAuth()
const toast = useToast()
const { me, ensure } = useMe()
const { isFree, upgradeToPremium, revertToFree } = useTier()
const { requestLocalReplaceConfirmation } = useLocalReplaceGuard()
const { sendVerificationEmail, refreshVerificationStatus } = useAuthActions()

const mode = ref<'register' | 'login'>('register')
const farmName = ref(me.value?.farm?.name || 'My Farm')
const inviteCode = ref('')
const email = ref('')
const password = ref('')
const loading = ref(false)
const errorMessage = ref<string | null>(null)
const snapshotRetryPending = ref(false)
const provisionedEmail = ref<string | null>(null)
const unprovisionedSetup = ref(false)
const inviteVerified = ref(false)
const verificationPending = ref(false)
const verificationSentTo = ref('')
const resendingVerification = ref(false)
const resendCooldown = ref(0)
let cooldownTimer: ReturnType<typeof setInterval> | null = null

function clearCooldownTimer() {
  if (cooldownTimer) {
    clearInterval(cooldownTimer)
    cooldownTimer = null
  }
  resendCooldown.value = 0
}

function startResendCooldown(seconds = 30) {
  clearCooldownTimer()
  resendCooldown.value = seconds
  cooldownTimer = setInterval(() => {
    if (resendCooldown.value <= 1) {
      clearCooldownTimer()
    }
    else {
      resendCooldown.value--
    }
  }, 1000)
}

onUnmounted(() => {
  clearCooldownTimer()
})

async function clearIncompleteAuthSession() {
  if (auth?.currentUser && isFree.value) {
    try {
      await firebaseSignOut(auth)
    }
    catch {
      // ignore
    }
  }
}

function resetModalState() {
  snapshotRetryPending.value = false
  unprovisionedSetup.value = false
  inviteVerified.value = false
  verificationPending.value = false
  verificationSentTo.value = ''
  provisionedEmail.value = null
  clearCooldownTimer()
  void clearIncompleteAuthSession()
}

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    farmName.value = me.value?.farm?.name || 'My Farm'
    errorMessage.value = null
  }
  else {
    resetModalState()
  }
})

watch(mode, () => {
  errorMessage.value = null
  resetModalState()
})

async function uploadLocalSnapshot(authHeaders: Record<string, string>) {
  const rawSnapshot = await localWorker.exportData()
  const snapshot = normalizeFarmSnapshot(rawSnapshot)
  const res = await $fetch<{ success?: boolean, baseVersion?: number }>('/api/sync/snapshot', {
    method: 'POST',
    headers: authHeaders,
    body: snapshot,
  })
  await localWorker.markSnapshotExported(res?.baseVersion ?? 1)
}

async function provisionAndUploadSnapshot(authHeaders: Record<string, string>, userEmail: string) {
  if (provisionedEmail.value !== userEmail) {
    const trimmedInvite = inviteCode.value.trim()
    await $fetch('/api/account/upgrade', {
      method: 'POST',
      headers: authHeaders,
      body: {
        farmName: farmName.value.trim() || 'My Farm',
        currency: me.value?.farm?.currency || 'PHP',
        eggsPerTray: me.value?.farm?.eggsPerTray || 30,
        ...(trimmedInvite ? { inviteCode: trimmedInvite } : {}),
      },
    })
    provisionedEmail.value = userEmail
  }

  try {
    await uploadLocalSnapshot(authHeaders)
    snapshotRetryPending.value = false
  }
  catch {
    snapshotRetryPending.value = true
    errorMessage.value = 'Could not upload farm data to the cloud. Please verify your connection and try again.'
    return false
  }
  return true
}

async function verifyInviteCode(authHeaders: Record<string, string>): Promise<boolean> {
  if (inviteVerified.value) return true
  const code = inviteCode.value.trim()
  if (!code) {
    errorMessage.value = 'Please enter a valid invite code.'
    return false
  }
  const res = await $fetch<{ valid: boolean, alreadyProvisioned?: boolean }>('/api/account/verify-invite', {
    method: 'POST',
    headers: authHeaders,
    body: { inviteCode: code },
  })
  if (!res?.valid) {
    errorMessage.value = 'Invalid or expired invite code.'
    return false
  }
  inviteVerified.value = true
  return true
}

async function guardCrossUserOpfsBeforeProvision(targetUid: string): Promise<boolean> {
  const summary = await localWorker.getLocalDataSummary()
  if (summary.hasData && summary.ownerUid && summary.ownerUid !== targetUid) {
    const outcome = await requestLocalReplaceConfirmation(summary, async () => {
      await localWorker.clearLocalData()
    })
    if (outcome === 'cancelled') {
      await clearIncompleteAuthSession()
      revertToFree()
      toast.add({
        title: 'Upgrade cancelled',
        description: 'Previous device data was kept intact and nothing was uploaded.',
        color: 'neutral',
      })
      return false
    }
  }
  return true
}

async function finishProvisioningForVerifiedUser(userUid: string, userEmail: string) {
  if (!auth?.currentUser) {
    throw new Error('Authentication session lost. Please sign in again.')
  }
  const freshToken = await auth.currentUser.getIdToken(true)
  const freshHeaders = { Authorization: `Bearer ${freshToken}` }

  const canProceed = await guardCrossUserOpfsBeforeProvision(userUid)
  if (!canProceed) {
    return false
  }

  const uploaded = await provisionAndUploadSnapshot(freshHeaders, userEmail.toLowerCase())
  if (!uploaded) {
    return false
  }
  await localWorker.updateSyncState({ ownerUid: userUid })
  return true
}

async function finalizeUpgrade() {
  upgradeToPremium()
  await ensure({ force: true })

  toast.add({
    title: mode.value === 'register' ? 'Upgraded to Cloud Sync' : 'Cloud farm loaded successfully',
    description: 'Your farm data has been synced to your private cloud database.',
    color: 'success',
  })

  emit('update:open', false)
  emit('upgraded')
}

async function promptEmailVerification(targetEmail: string) {
  try {
    await sendVerificationEmail()
    startResendCooldown(30)
  }
  catch (sendErr: unknown) {
    const e = sendErr as { code?: string }
    if (e?.code === 'auth/too-many-requests') {
      startResendCooldown(60)
    }
    else {
      throw sendErr
    }
  }
  verificationSentTo.value = targetEmail
  verificationPending.value = true
}

async function handleResendVerification() {
  if (!auth?.currentUser) {
    errorMessage.value = 'Your sign-in session is no longer active. Please try again.'
    verificationPending.value = false
    return
  }
  if (resendingVerification.value || resendCooldown.value > 0) return
  resendingVerification.value = true
  errorMessage.value = null
  try {
    await sendVerificationEmail()
    startResendCooldown(30)
    toast.add({
      title: 'Verification email sent',
      description: `Check ${verificationSentTo.value} for the confirmation link.`,
      color: 'success',
    })
  }
  catch (err: unknown) {
    const e = err as { code?: string }
    if (e?.code === 'auth/too-many-requests') {
      startResendCooldown(60)
      errorMessage.value = 'Please wait a moment before requesting another verification email.'
    }
    else {
      if (isTerminalAuthError(err)) {
        await clearIncompleteAuthSession()
        verificationPending.value = false
      }
      errorMessage.value = mapUpgradeError(err, 'Could not resend verification email.')
    }
  }
  finally {
    resendingVerification.value = false
  }
}

async function handleConfirmVerified() {
  if (!auth?.currentUser) {
    errorMessage.value = 'Your sign-in session is no longer active. Please try again.'
    verificationPending.value = false
    return
  }

  loading.value = true
  errorMessage.value = null
  try {
    const verified = await refreshVerificationStatus()
    if (!verified) {
      errorMessage.value = 'Your email is not verified yet. Open the verification link in your inbox, then click Continue.'
      return
    }

    const user = auth.currentUser
    const ok = await finishProvisioningForVerifiedUser(user.uid, user.email || email.value.trim())
    verificationPending.value = false
    if (!ok) return

    await finalizeUpgrade()
  }
  catch (err: unknown) {
    const error = err as { code?: string }
    console.error('[upgrade] Verification continuation failed:', error?.code ?? 'unknown')
    if (isTerminalAuthError(err)) {
      await clearIncompleteAuthSession()
      verificationPending.value = false
    }
    else if (auth?.currentUser?.emailVerified) {
      verificationPending.value = false
    }
    errorMessage.value = mapUpgradeError(err)
  }
  finally {
    loading.value = false
  }
}

async function submit() {
  if (!auth) {
    errorMessage.value = 'Authentication service is unavailable. Please try again.'
    return
  }

  loading.value = true
  errorMessage.value = null

  try {
    // Pause background sync so watch(isPremium) cannot race against snapshot upload/import
    syncEngine.stop()

    const trimmedEmail = email.value.trim()
    let user = auth.currentUser

    if (!user || user.email?.toLowerCase() !== trimmedEmail.toLowerCase()) {
      inviteVerified.value = false
      const cred = mode.value === 'register'
        ? await createUserWithEmailAndPassword(auth, trimmedEmail, password.value)
        : await signInWithEmailAndPassword(auth, trimmedEmail, password.value)
      user = cred.user
    }

    const token = await user.getIdToken()
    const authHeaders = { Authorization: `Bearer ${token}` }

    if (mode.value === 'register') {
      const inviteOk = await verifyInviteCode(authHeaders)
      if (!inviteOk) return

      if (!user.emailVerified) {
        await promptEmailVerification(user.email || trimmedEmail)
        return
      }

      const ok = await finishProvisioningForVerifiedUser(user.uid, user.email || trimmedEmail)
      if (!ok) return
    }
    else {
      // Login mode: inspect whether account already has a cloud farm snapshot
      let existingCloudSnapshot: { snapshot: Record<string, unknown>, latestVersion?: number } | null = null
      try {
        existingCloudSnapshot = await $fetch<{ snapshot: Record<string, unknown>, latestVersion?: number }>('/api/sync/snapshot', {
          method: 'GET',
          headers: authHeaders,
        })
      }
      catch (fetchErr: unknown) {
        const status = (fetchErr as { statusCode?: number, status?: number })?.statusCode ?? (fetchErr as { status?: number })?.status
        if (status !== 404) {
          throw fetchErr
        }
      }

      if (existingCloudSnapshot?.snapshot) {
        const latestVersion = Number(existingCloudSnapshot.latestVersion ?? 0)
        const outcome = await confirmOrHydrateCloudFarm({
          getSummary: () => localWorker.getLocalDataSummary(),
          hydrateCloud: async () => {
            await localWorker.importSnapshot(existingCloudSnapshot!.snapshot, latestVersion, { tier: 'premium', ownerUid: user!.uid })
            await localWorker.updateSyncState({
              status: 'synced',
              lastError: null,
              lastPulledVersion: latestVersion,
              needsReconcile: false,
              ownerUid: user!.uid,
            })
          },
          requestConfirmation: requestLocalReplaceConfirmation,
          targetUid: user.uid,
          onCancel: async () => {
            try {
              await firebaseSignOut(auth)
            }
            catch {
              // ignore
            }
            revertToFree()
          },
        })

        if (outcome.status === 'cancelled') {
          toast.add({
            title: 'Sign-in cancelled',
            description: 'Your local farm data was kept intact on this device.',
            color: 'neutral',
          })
          return
        }
      }
      else {
        // Unprovisioned Firebase account: require invite code, verify email, guard cross-user OPFS, then provision + upload
        if (!unprovisionedSetup.value && !inviteCode.value.trim()) {
          unprovisionedSetup.value = true
          errorMessage.value = 'Your account does not have a cloud farm yet. Enter your Farm Name and Invite Code below to finish setup.'
          return
        }

        const inviteOk = await verifyInviteCode(authHeaders)
        if (!inviteOk) return

        if (!user.emailVerified) {
          await promptEmailVerification(user.email || trimmedEmail)
          return
        }

        const ok = await finishProvisioningForVerifiedUser(user.uid, user.email || trimmedEmail)
        if (!ok) return
      }
    }

    await finalizeUpgrade()
  }
  catch (err: unknown) {
    const error = err as { code?: string }
    console.error('[upgrade] Failed:', error?.code ?? 'unknown')
    if (isTerminalAuthError(err)) {
      await clearIncompleteAuthSession()
      verificationPending.value = false
    }
    errorMessage.value = mapUpgradeError(err)
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <UModal
    :open="open"
    title="Upgrade to Cloud Sync"
    description="Enable automatic multi-device synchronization and secure cloud backup for your farm."
    @update:open="emit('update:open', $event)"
  >
    <template #content>
      <div class="p-6">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <UIcon
              name="i-lucide-cloud"
              class="size-6 text-primary"
            />
            <h3 class="text-lg font-bold text-highlighted">
              {{ verificationPending ? 'Verify your email' : 'Upgrade to Cloud Sync' }}
            </h3>
          </div>
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-x"
            size="sm"
            aria-label="Close"
            class="min-h-11 min-w-11 justify-center"
            @click="emit('update:open', false)"
          />
        </div>

        <UAlert
          v-if="errorMessage"
          color="error"
          variant="subtle"
          :title="errorMessage"
          class="mb-4"
        />

        <!-- Email Verification Pending Step -->
        <div
          v-if="verificationPending"
          class="space-y-4"
        >
          <div class="rounded-xl border border-default bg-elevated/50 p-4 space-y-2 text-sm">
            <div class="flex items-center gap-2 font-semibold text-highlighted">
              <UIcon
                name="i-lucide-mail-check"
                class="size-5 text-primary shrink-0"
              />
              <span>Verification link sent</span>
            </div>
            <p class="text-muted">
              We sent a verification link to <span class="font-semibold text-highlighted">{{ verificationSentTo }}</span>. Open the link in your inbox, then tap Continue below.
            </p>
          </div>

          <div class="flex flex-col gap-2.5">
            <UButton
              type="button"
              color="primary"
              size="lg"
              block
              class="min-h-11 justify-center"
              :loading="loading"
              label="I've verified — Continue"
              @click="handleConfirmVerified"
            />

            <UButton
              type="button"
              color="neutral"
              variant="outline"
              size="lg"
              block
              class="min-h-11 justify-center"
              :loading="resendingVerification"
              :disabled="loading || resendCooldown > 0"
              :label="resendCooldown > 0 ? `Resend verification email (${resendCooldown}s)` : 'Resend verification email'"
              @click="handleResendVerification"
            />

            <UButton
              type="button"
              color="neutral"
              variant="ghost"
              size="md"
              block
              class="min-h-11 justify-center"
              :disabled="loading"
              label="Back"
              @click="verificationPending = false; errorMessage = null"
            />
          </div>
        </div>

        <!-- Account Form -->
        <template v-else>
          <p class="text-sm text-muted mb-4">
            Enable automatic multi-device synchronization, secure cloud backup, and multi-user access with a dedicated private database.
          </p>

          <form
            class="space-y-4"
            @submit.prevent="submit"
          >
            <UFormField
              v-if="mode === 'register' || unprovisionedSetup"
              label="Farm Name"
              name="farmName"
            >
              <UInput
                v-model="farmName"
                placeholder="e.g. Sunrise Farm"
                required
                class="w-full"
              />
            </UFormField>

            <UFormField
              v-if="mode === 'register' || unprovisionedSetup"
              label="Invite Code"
              name="inviteCode"
              description="Required to activate a Cloud Sync farm."
            >
              <UInput
                v-model="inviteCode"
                placeholder="e.g. TMG-XXXX-XXXX"
                autocomplete="off"
                spellcheck="false"
                required
                class="w-full font-mono uppercase"
              />
            </UFormField>

            <UFormField
              label="Email"
              name="email"
            >
              <UInput
                v-model="email"
                type="email"
                placeholder="owner@example.com"
                required
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Password"
              name="password"
            >
              <UInput
                v-model="password"
                type="password"
                placeholder="Min 8 characters"
                required
                class="w-full"
              />
            </UFormField>

            <div class="pt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                class="text-xs text-primary underline text-left"
                @click="mode = mode === 'register' ? 'login' : 'register'"
              >
                {{ mode === 'register' ? 'Already have a cloud account? Sign in' : 'New here? Register farm account' }}
              </button>

              <UButton
                type="submit"
                color="primary"
                class="min-h-11 shrink-0"
                :loading="loading"
              >
                {{ snapshotRetryPending ? 'Retry Upload' : (mode === 'register' ? 'Create & Sync' : (unprovisionedSetup ? 'Finish Setup & Sync' : 'Sign in & Sync')) }}
              </UButton>
            </div>
          </form>
        </template>
      </div>
    </template>
  </UModal>
</template>
