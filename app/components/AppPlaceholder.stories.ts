import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import AppPlaceholder from './AppPlaceholder.vue'

const meta: Meta<typeof AppPlaceholder> = {
  title: 'Core/AppPlaceholder',
  component: AppPlaceholder,
  tags: ['autodocs'],
  args: {
    icon: 'i-lucide-egg',
    title: 'Coming soon',
    body: 'This section is under construction and will be ready shortly.',
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithEyebrowAndAction: Story = {
  args: {
    icon: 'i-lucide-compass',
    eyebrow: '404 — Page not found',
    title: 'We could not find that page',
    body: 'The link may be outdated or the screen moved.',
  },
  render: args => ({
    components: { AppPlaceholder },
    setup() {
      return { args }
    },
    template: `
      <AppPlaceholder v-bind="args">
        <UButton
          size="xl"
          label="Back to Home"
          icon="i-lucide-home"
        />
      </AppPlaceholder>
    `,
  }),
}
