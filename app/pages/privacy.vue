<script setup lang="ts">
definePageMeta({
  layout: 'landing',
  auth: 'public',
})

useSeoMeta({
  title: 'Privacy Policy — Tamago Egg Farm Tracker',
  description: 'Learn how Tamago handles local Free Offline farm data, Cloud Sync farm databases, and early-access invite request submissions.',
})

const sections = [
  { id: 'overview', label: '1. Overview & Data Controller' },
  { id: 'free-offline', label: '2. Free Offline Mode (Local-Only Data)' },
  { id: 'cloud-sync', label: '3. Cloud Sync Mode (Account & Farm Data)' },
  { id: 'invite-requests', label: '4. Cloud Sync Invite Requests' },
  { id: 'cookies-storage', label: '5. Cookies & Local Storage' },
  { id: 'retention-rights', label: '6. Data Retention, Export & Deletion' },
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
        Privacy Policy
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
        id="overview"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          1. Overview &amp; Data Controller
        </h2>
        <p>
          Tamago Egg Farm Tracker (“Tamago”) is operated by <strong>[OPERATOR_LEGAL_NAME]</strong>. This Privacy Policy explains what information is stored on your device or processed by our servers when you use our public website, Free Offline mode, or invite-only Cloud Sync mode.
        </p>
      </section>

      <section
        id="free-offline"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          2. Free Offline Mode (Local-Only On-Device Data)
        </h2>
        <p>
          When you use Tamago in <strong>Free Offline</strong> mode, all farm records — including egg sizes, daily production logs, inventory adjustments, customer orders, sales, invoices, and client names/phone numbers — are stored solely on your device inside your browser’s local SQLite (OPFS) database.
        </p>
        <p>
          Free Offline farm records are <strong>never transmitted to Tamago servers</strong> unless you later choose to activate Cloud Sync with an invite code.
        </p>
      </section>

      <section
        id="cloud-sync"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          3. Cloud Sync Mode (Account &amp; Synced Farm Data)
        </h2>
        <p>
          If you redeem an invite code and enable <strong>Cloud Sync</strong>, we process:
        </p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li><strong>Account credentials:</strong> Your email address and authentication tokens managed via Firebase Authentication.</li>
          <li><strong>Synced farm data:</strong> Your production logs, egg sizes, inventory adjustments, orders, sales, and client records stored in an isolated per-farm Turso (libSQL) database.</li>
          <li><strong>Sync metadata:</strong> Device identifiers and sync timestamps needed to keep your phone, tablet, and desktop consistent.</li>
        </ul>
      </section>

      <section
        id="invite-requests"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          4. Cloud Sync Invite Requests
        </h2>
        <p>
          When you submit the public Cloud Sync invite request form, we collect your email address and optional farm name. We use this information solely to review early-access requests, issue single-use invite codes, and contact you about your invite.
        </p>
      </section>

      <section
        id="cookies-storage"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          5. Cookies &amp; Local Storage
        </h2>
        <p>
          Tamago uses only essential cookies and browser storage required for authentication sessions, onboarding state, selected tier, and light/dark theme preferences. We do not use third-party advertising or cross-site tracking cookies.
        </p>
      </section>

      <section
        id="retention-rights"
        class="scroll-mt-20 space-y-2.5"
      >
        <h2 class="text-xl font-extrabold text-highlighted">
          6. Data Retention, Export &amp; Deletion
        </h2>
        <p>
          In Free Offline mode, clearing your browser site data removes your local database. In Cloud Sync mode, we retain your isolated farm database while your account is active. You may request export or deletion of your Cloud Sync account and farm data at any time by contacting us.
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
          For privacy questions or data deletion requests, contact <strong>[OPERATOR_LEGAL_NAME]</strong> at <strong>[PRIVACY_CONTACT_EMAIL]</strong>.
        </p>
      </section>
    </div>

    <footer class="pt-6 border-t border-default flex flex-wrap items-center justify-between gap-4 text-sm">
      <div class="flex items-center gap-4">
        <NuxtLink
          to="/terms"
          class="font-semibold text-primary hover:underline"
        >
          Terms of Service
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
