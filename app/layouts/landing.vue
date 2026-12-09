<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

const route = useRoute()
const { viewerState } = usePublicViewerState()
const mobileOpen = ref(false)

const navItems = computed<NavigationMenuItem[]>(() => [
  {
    label: 'Features',
    to: '/#features',
    active: route.path === '/' && route.hash === '#features',
  },
  {
    label: 'Pricing',
    to: '/pricing',
    active: route.path === '/pricing',
  },
  {
    label: 'FAQ',
    to: '/#faq',
    active: route.path === '/' && route.hash === '#faq',
  },
])

const footerLinks = [
  { label: 'Home', to: '/' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Privacy', to: '/privacy' },
  { label: 'Terms', to: '/terms' },
  { label: 'Log in', to: '/login' },
]

const currentYear = new Date().getFullYear()
</script>

<template>
  <div class="min-h-screen flex flex-col bg-default text-default">
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-default focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-highlighted focus:shadow-lg focus:ring-2 focus:ring-primary"
    >
      Skip to content
    </a>

    <UHeader
      v-model:open="mobileOpen"
      mode="slideover"
      :toggle="{ color: 'neutral', variant: 'ghost', class: 'min-h-11 min-w-11' }"
      class="sticky top-0 z-40 border-b border-default bg-default/85 backdrop-blur-md"
    >
      <template #title>
        <NuxtLink
          to="/"
          class="inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-lg"
          aria-label="Tamago Home"
        >
          <AppLogo
            :size="28"
            wordmark
          />
        </NuxtLink>
      </template>

      <UNavigationMenu
        :items="navItems"
        variant="link"
      />

      <template #right>
        <div class="flex items-center gap-2 min-h-11">
          <UColorModeButton
            color="neutral"
            variant="ghost"
            class="min-h-11 min-w-11 md:min-h-9 md:min-w-9"
          />

          <template v-if="viewerState === 'farmer'">
            <UButton
              to="/farm"
              color="primary"
              variant="solid"
              trailing-icon="i-lucide-arrow-right"
              label="Open Farm App"
              class="min-h-11 md:min-h-9"
            />
          </template>

          <template v-else-if="viewerState === 'operator'">
            <UButton
              to="/admin"
              color="primary"
              variant="solid"
              icon="i-lucide-shield"
              label="Open Admin"
              class="min-h-11 md:min-h-9"
            />
          </template>

          <template v-else-if="viewerState === 'both'">
            <UButton
              to="/admin"
              color="neutral"
              variant="ghost"
              icon="i-lucide-shield"
              label="Admin"
              class="hidden sm:inline-flex min-h-9"
            />
            <UButton
              to="/farm"
              color="primary"
              variant="solid"
              trailing-icon="i-lucide-arrow-right"
              label="Open Farm App"
              class="min-h-11 md:min-h-9"
            />
          </template>

          <template v-else>
            <UButton
              to="/login"
              color="neutral"
              variant="ghost"
              label="Log in"
              class="hidden sm:inline-flex min-h-9"
            />
            <UButton
              to="/welcome"
              color="primary"
              variant="soft"
              label="Try Free Offline"
              class="min-h-11 md:min-h-9"
            />
          </template>
        </div>
      </template>

      <template #body>
        <nav
          aria-label="Mobile navigation"
          class="flex flex-col gap-1"
        >
          <NuxtLink
            to="/#features"
            class="flex items-center min-h-11 px-3 rounded-xl text-base font-medium text-default hover:bg-elevated"
            @click="mobileOpen = false"
          >
            Features
          </NuxtLink>
          <NuxtLink
            to="/pricing"
            class="flex items-center min-h-11 px-3 rounded-xl text-base font-medium text-default hover:bg-elevated"
            @click="mobileOpen = false"
          >
            Pricing
          </NuxtLink>
          <NuxtLink
            to="/#faq"
            class="flex items-center min-h-11 px-3 rounded-xl text-base font-medium text-default hover:bg-elevated"
            @click="mobileOpen = false"
          >
            FAQ
          </NuxtLink>
          <NuxtLink
            to="/privacy"
            class="flex items-center min-h-11 px-3 rounded-xl text-base font-medium text-default hover:bg-elevated"
            @click="mobileOpen = false"
          >
            Privacy
          </NuxtLink>
          <NuxtLink
            to="/terms"
            class="flex items-center min-h-11 px-3 rounded-xl text-base font-medium text-default hover:bg-elevated"
            @click="mobileOpen = false"
          >
            Terms
          </NuxtLink>

          <div class="my-3 border-t border-default" />

          <div class="flex flex-col gap-2.5">
            <template v-if="viewerState === 'farmer'">
              <UButton
                to="/farm"
                size="xl"
                color="primary"
                variant="solid"
                trailing-icon="i-lucide-arrow-right"
                label="Open Farm App"
                block
                @click="mobileOpen = false"
              />
            </template>
            <template v-else-if="viewerState === 'operator'">
              <UButton
                to="/admin"
                size="xl"
                color="primary"
                variant="solid"
                icon="i-lucide-shield"
                label="Open Admin"
                block
                @click="mobileOpen = false"
              />
            </template>
            <template v-else-if="viewerState === 'both'">
              <UButton
                to="/farm"
                size="xl"
                color="primary"
                variant="solid"
                trailing-icon="i-lucide-arrow-right"
                label="Open Farm App"
                block
                @click="mobileOpen = false"
              />
              <UButton
                to="/admin"
                size="xl"
                color="neutral"
                variant="outline"
                icon="i-lucide-shield"
                label="Open Admin"
                block
                @click="mobileOpen = false"
              />
            </template>
            <template v-else>
              <UButton
                to="/welcome"
                size="xl"
                color="primary"
                variant="solid"
                trailing-icon="i-lucide-arrow-right"
                label="Try Free Offline"
                block
                @click="mobileOpen = false"
              />
              <UButton
                to="/login"
                size="xl"
                color="neutral"
                variant="outline"
                label="Log in"
                block
                @click="mobileOpen = false"
              />
            </template>
          </div>
        </nav>
      </template>
    </UHeader>

    <UMain
      id="main-content"
      tabindex="-1"
      class="flex-1 focus:outline-none"
    >
      <slot />
    </UMain>

    <UFooter class="border-t border-default bg-elevated/30">
      <template #left>
        <div class="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-sm text-muted">
          <NuxtLink
            to="/"
            class="inline-flex items-center gap-2"
          >
            <AppLogo
              :size="24"
              wordmark
            />
          </NuxtLink>
          <span>Egg farm tracking built for the barn.</span>
          <span class="text-xs">© {{ currentYear }} Tamago</span>
        </div>
      </template>

      <template #right>
        <nav
          aria-label="Footer navigation"
          class="flex flex-wrap items-center gap-x-4 gap-y-1"
        >
          <NuxtLink
            v-for="link in footerLinks"
            :key="link.to"
            :to="link.to"
            class="inline-flex items-center min-h-11 px-1.5 text-sm font-medium text-muted hover:text-highlighted transition-colors"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
      </template>
    </UFooter>
  </div>
</template>
