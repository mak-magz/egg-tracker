import { fileURLToPath } from 'node:url'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

const launchOptions = process.env.BROWSER_CHANNEL
  ? { channel: process.env.BROWSER_CHANNEL }
  : process.platform === 'win32'
    ? { channel: 'msedge' }
    : undefined

export default defineConfig({
  test: {
    projects: [
      {
        // Unit tests run in plain Node. Specs use relative imports (no Nuxt aliases).
        // Add @nuxt/test-utils when the first component test needs a Nuxt environment.
        resolve: {
          // `app/` code imports shared code as `#shared/...` (a relative path breaks `nuxt build`), so
          // the app modules that specs import need the same alias Nuxt gives them.
          alias: { '#shared': fileURLToPath(new URL('./shared', import.meta.url)) },
        },
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/unit/**/*.spec.ts'],
        },
      },
      {
        extends: true,
        plugins: [
          storybookTest({
            configDir: fileURLToPath(new URL('./.storybook', import.meta.url)),
          }),
        ],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({
              ...(launchOptions ? { launchOptions } : {}),
            }),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
})
