import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent } from 'storybook/test'
import AdminAccessDenied from './AdminAccessDenied.vue'

const meta: Meta<typeof AdminAccessDenied> = {
  title: 'Admin/AdminAccessDenied',
  component: AdminAccessDenied,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Access Denied')).toBeInTheDocument()
    const retryBtn = canvas.getByRole('button', { name: 'Retry Permission Check' })
    await userEvent.click(retryBtn)
    await expect(retryBtn).toBeEnabled()
  },
}
