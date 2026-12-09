<script setup lang="ts">
definePageMeta({
  layout: 'landing',
  auth: 'public',
})

useSeoMeta({
  title: 'Terms of Service — Tamago Egg Farm Tracker',
  description: 'Terms of Service for Tamago Egg Farm Tracker, covering Free Offline use, invite-only Cloud Sync early access, and farm data responsibilities.',
})

const sections = [
  { id: 'acceptance', label: '1. Acceptance of Terms' },
  { id: 'modes', label: '2. Free Offline & Cloud Sync Early Access' },
  { id: 'farm-data', label: '3. Your Farm Data & Backups' },
  { id: 'acceptable-use', label: '4. Acceptable Use & Rate Limits' },
  { id: 'availability', label: '5. Service Availability & Early-Access Changes' },
  { id: 'liability', label: '6. Limitation of Liability & Governing Law' },
  { id: 'contact', label: '7. Contact' },
]
</script>

<template>
  <article class="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
    <header class="space-y-3">
      <UBadge
        color="neutral"
        variant="subtle"
        size="sm"
      >
        Legal
      </UBadge>
      <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-highlighted">
        Terms of Service
      </h1>
      <p class="text-sm text-muted">
        Last updated: [LAUNCH_DATE]
      </p>
    </header>

    <nav
      aria-label="On this page"
      class="rounded-2xl border border-default bg-elevated/40 p-4 sm:p-5 space-y-2"
    >
      <div class="text-xs font-bold uppercase tracking-wider text-muted">
        On this page
      </div>
      <ul class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm">
        <li
          v-for="s in sections"
          :key="s.id"
        >
          <a
            :href="`#${s.id}`"
            class="inline-flex items-center min-h-9 text-default hover:text-primary font-medium transition-colors"
          >
            {{ s.label }}
          </a>
        </li>
      </ul>
    </nav>

    <div class="space-y-8 text-sm sm:text-base leading-relaxed text-default">
      <section
        id="acceptance"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          1. Acceptance of Terms
        </h2>
        <p>
          By accessing or using Tamago Egg Farm Tracker (“Tamago”), provided by <strong>[OPERATOR_LEGAL_NAME]</strong>, you agree to these Terms of Service. If you are using Tamago on behalf of a farm or business, you confirm that you have authority to bind that organization to these terms.
        </p>
      </section>

      <section
        id="modes"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          2. Free Offline &amp; Invite-Only Cloud Sync Early Access
        </h2>
        <p>
          <strong>Free Offline</strong> is available without an account or subscription fee. <strong>Cloud Sync</strong> is currently offered free of charge during invite-only early access. Single-use invite codes are issued at our discretion and may not be resold or transferred.
        </p>
      </section>

      <section
        id="farm-data"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          3. Your Farm Data &amp; Backups
        </h2>
        <p>
          You retain full ownership of the production, inventory, order, sale, and client records you enter into Tamago. In Free Offline mode, your records live only on your device; you are responsible for maintaining your own device backups and avoiding accidental clearing of browser storage. You are also responsible for verifying the accuracy of printed invoices and tax or accounting records for your farm.
        </p>
      </section>

      <section
        id="acceptable-use"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          4. Acceptable Use &amp; Rate Limits
        </h2>
        <p>
          You agree not to misuse Tamago, attempt unauthorized access to other farms’ databases, circumvent rate limits, or submit automated spam through public forms.
        </p>
      </section>

      <section
        id="availability"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          5. Service Availability &amp; Early-Access Changes
        </h2>
        <p>
          We strive to keep Cloud Sync reliable, but early-access cloud features are provided on an “as is” and “as available” basis. We will provide advance notice before introducing any future paid plans or material changes to Cloud Sync early access.
        </p>
      </section>

      <section
        id="liability"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          6. Limitation of Liability &amp; Governing Law
        </h2>
        <p>
          To the fullest extent permitted by law, <strong>[OPERATOR_LEGAL_NAME]</strong> shall not be liable for any indirect, incidental, or consequential damages, or any loss of data or profits arising from your use of Tamago. These terms are governed by the laws of <strong>[GOVERNING_JURISDICTION]</strong>.
        </p>
      </section>

      <section
        id="contact"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          7. Contact
        </h2>
        <p>
          Questions about these Terms of Service may be sent to <strong>[SUPPORT_CONTACT_EMAIL]</strong>.
        </p>
      </section>
    </div>

    <footer class="pt-6 border-t border-default flex flex-wrap items-center justify-between gap-4 text-sm">
      <div class="flex items-center gap-4">
        <NuxtLink
          to="/privacy"
          class="font-semibold text-primary hover:underline"
        >
          Privacy Policy
        </NuxtLink>
        <NuxtLink
          to="/"
          class="font-medium text-muted hover:text-highlighted"
        >
          Back to Home
        </NuxtLink>
      </div>
    </footer>
  </article>
</template>
