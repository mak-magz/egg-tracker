<script setup lang="ts">
definePageMeta({
  layout: 'landing',
  auth: 'public',
})

useSeoMeta({
  title: 'Pricing & Plans — Tamago Egg Farm Tracker',
  description: 'Compare Free Offline and invite-only Cloud Sync early access plans for Tamago Egg Farm Tracker. Start free offline today with no credit card required.',
})

const freeFeatures = [
  'Production (trays + loose & rejects)',
  'Computed inventory & recounts',
  'Orders, deliveries & sales',
  'Printable invoices (₱)',
  'Clients & default tray prices',
  'Custom sizes & eggs per tray',
]

const cloudFeatures = [
  'Everything in Free Offline',
  'Automatic cloud backup',
  'Sync phone, tablet & desktop',
  'Isolated per-farm cloud DB',
  'Keep local data when upgrading',
]

const pricingNotes = [
  {
    label: 'Will I lose my offline entries if I upgrade to Cloud Sync later?',
    content: 'No. When you receive an invite and enable Cloud Sync, your local on-device farm records carry over without re-entering them.',
  },
  {
    label: 'Is a credit card required?',
    content: 'No. Both Free Offline and Cloud Sync early access require no payment details.',
  },
  {
    label: 'What happens after early access?',
    content: 'Free Offline stays free. Early-access Cloud Sync farms will always receive advance notice before any future paid plan is introduced.',
  },
]

function focusInviteForm() {
  const section = document.getElementById('request-invite')
  section?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  setTimeout(() => {
    const input = document.getElementById('invite-email') as HTMLInputElement | null
    input?.focus()
  }, 420)
}
</script>

<template>
  <div class="py-12 sm:py-16">
    <div class="max-w-5xl mx-auto px-4 sm:px-6 space-y-14">
      <!-- Header -->
      <div class="text-center max-w-2xl mx-auto space-y-3">
        <UBadge
          color="primary"
          variant="subtle"
          size="md"
          class="rounded-full"
        >
          Plans &amp; Access
        </UBadge>
        <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-highlighted">
          Simple plans for real egg farms
        </h1>
        <p class="text-base sm:text-lg text-muted">
          Start free offline right now. Cloud Sync is free during invite-only early access.
        </p>
      </div>

      <!-- Plan Comparison Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
        <!-- Free Offline -->
        <UCard class="rounded-3xl flex flex-col">
          <div class="flex flex-col h-full gap-6">
            <div>
              <UBadge
                color="success"
                variant="subtle"
                size="sm"
              >
                Available Now
              </UBadge>
              <h2 class="mt-3 text-2xl font-extrabold text-highlighted">
                Free Offline
              </h2>
              <div class="mt-2 flex items-baseline gap-2">
                <strong class="text-4xl font-extrabold tracking-tight text-highlighted">Free</strong>
                <span class="text-sm font-medium text-muted">forever</span>
              </div>
              <p class="mt-3 text-sm text-muted leading-relaxed">
                Run daily farm tracking on your phone — no internet or account required.
              </p>
            </div>

            <ul class="space-y-2.5 flex-1">
              <li
                v-for="item in freeFeatures"
                :key="item"
                class="flex items-center gap-2.5 text-sm text-default"
              >
                <UIcon
                  name="i-lucide-check"
                  class="size-4 text-success shrink-0"
                />
                <span>{{ item }}</span>
              </li>
            </ul>

            <UButton
              to="/welcome"
              size="xl"
              color="neutral"
              variant="outline"
              trailing-icon="i-lucide-arrow-right"
              label="Try Free Offline"
              block
              class="font-bold"
            />
          </div>
        </UCard>

        <!-- Cloud Sync -->
        <UCard class="rounded-3xl ring-2 ring-primary flex flex-col">
          <div class="flex flex-col h-full gap-6">
            <div>
              <UBadge
                color="primary"
                variant="subtle"
                size="sm"
              >
                Invite-Only Early Access
              </UBadge>
              <h2 class="mt-3 text-2xl font-extrabold text-highlighted">
                Cloud Sync
              </h2>
              <div class="mt-2 flex items-baseline gap-2">
                <strong class="text-4xl font-extrabold tracking-tight text-highlighted">Free</strong>
                <span class="text-sm font-medium text-muted">during early access (invite-only)</span>
              </div>
              <p class="mt-3 text-sm text-muted leading-relaxed">
                Everything in Free Offline, plus automatic cloud backup and sync across your devices.
              </p>
            </div>

            <ul class="space-y-2.5 flex-1">
              <li
                v-for="item in cloudFeatures"
                :key="item"
                class="flex items-center gap-2.5 text-sm text-default"
              >
                <UIcon
                  name="i-lucide-check"
                  class="size-4 text-primary shrink-0"
                />
                <span>{{ item }}</span>
              </li>
            </ul>

            <div class="space-y-2.5">
              <UButton
                type="button"
                size="xl"
                color="primary"
                variant="solid"
                icon="i-lucide-cloud"
                label="Request Cloud Sync Invite"
                block
                class="font-bold"
                @click="focusInviteForm"
              />
              <p class="text-center text-xs text-muted">
                Already have an account?
                <NuxtLink
                  to="/login"
                  class="font-semibold text-primary hover:underline"
                >
                  Log in
                </NuxtLink>
              </p>
            </div>
          </div>
        </UCard>
      </div>

      <!-- Embedded Invite Request Form -->
      <section
        id="request-invite"
        class="max-w-2xl mx-auto scroll-mt-20"
      >
        <UCard class="rounded-3xl shadow-md">
          <div class="space-y-5">
            <div>
              <UBadge
                color="primary"
                variant="subtle"
                size="sm"
                class="rounded-full"
              >
                Early Access · Invite-Only
              </UBadge>
              <h2 class="mt-3 text-2xl font-extrabold tracking-tight text-highlighted">
                Request a Cloud Sync invite
              </h2>
              <p class="mt-1.5 text-sm text-muted">
                Enter your email and optional farm name. We review requests manually and send single-use invite codes as spots open.
              </p>
            </div>

            <LandingInviteRequestForm />
          </div>
        </UCard>
      </section>

      <!-- Upgrade & Data Notes -->
      <section class="max-w-3xl mx-auto space-y-6">
        <h2 class="text-2xl font-extrabold text-highlighted text-center">
          Upgrade &amp; data notes
        </h2>
        <UAccordion
          :items="pricingNotes"
          :ui="{
            item: 'bg-default border border-default rounded-2xl px-4 mb-3 last:mb-0',
            trigger: 'min-h-13 font-bold text-highlighted text-left',
            body: 'text-sm text-muted leading-relaxed pb-4',
          }"
        />
      </section>
    </div>
  </div>
</template>
