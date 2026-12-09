import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import AuthBanner from './AuthBanner.vue'

const meta: Meta<typeof AuthBanner> = {
  title: 'Auth/AuthBanner',
  component: AuthBanner,
  tags: ['autodocs'],
  args: {
    message: 'Incorrect email or password. Please try again.',
    tone: 'error',
  },
  decorators: [
    () => ({
      template: '<div class="max-w-sm"><story /></div>',
    }),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const ErrorTone: Story = {}

export const InfoTone: Story = {
  args: {
    tone: 'info',
    message: 'Your session expired. Sign in again to keep syncing.',
  },
}
