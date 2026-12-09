import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect } from 'storybook/test'
import AppLogo from './AppLogo.vue'

const meta: Meta<typeof AppLogo> = {
  title: 'Core/AppLogo',
  component: AppLogo,
  tags: ['autodocs'],
  args: {
    size: 28,
    wordmark: false,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Tamago' })).toBeVisible()
  },
}

export const WithWordmark: Story = {
  args: {
    wordmark: true,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Tamago')).toBeVisible()
  },
}

export const AuthCardSize: Story = {
  args: {
    size: 48,
  },
}
