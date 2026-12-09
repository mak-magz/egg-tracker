import { setup, type Preview } from '@storybook-vue/nuxt'
import { UApp, UButton, UFormField, UInput } from '#components'
import { installStorybookMocks, seedStorybookState, storybookFetch } from './story-helpers'

Object.assign(globalThis, {
  __tamagoBeforeNuxtPlugins: () => {
    installStorybookMocks()
  },
})

setup((app) => {
  installStorybookMocks()
  app.component('UApp', UApp)
  app.component('UButton', UButton)
  app.component('UFormField', UFormField)
  app.component('UInput', UInput)

  const apiFetch = Object.assign(storybookFetch, {
    raw: storybookFetch,
    native: globalThis.fetch?.bind(globalThis),
    create: () => apiFetch,
  })
  ;(globalThis as Record<string, unknown>).$fetch = apiFetch
})

const preview: Preview = {
  decorators: [
    story => ({
      components: { story, UApp },
      setup() {
        seedStorybookState()
      },
      template: '<UApp><story /></UApp>',
    }),
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    viewport: {
      options: {
        mobileBarnside: {
          name: 'Mobile Barnside (375px + padding)',
          styles: { width: '407px', height: '812px' },
          type: 'mobile',
        },
        desktop: {
          name: 'Desktop (1280px)',
          styles: { width: '1280px', height: '800px' },
          type: 'desktop',
        },
      },
    },
  },
}

export default preview
