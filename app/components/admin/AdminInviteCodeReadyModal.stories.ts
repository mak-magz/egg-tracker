import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import AdminInviteCodeReadyModal from './AdminInviteCodeReadyModal.vue'

const meta: Meta<typeof AdminInviteCodeReadyModal> = {
  title: 'Admin/AdminInviteCodeReadyModal',
  component: AdminInviteCodeReadyModal,
  tags: ['autodocs'],
  args: {
    open: true,
    inviteCode: {
      code: 'TMG-8K2P-4Q9M',
      email: 'maria@sunrisefarm.ph',
      expiresAt: '2026-12-22T00:00:00.000Z',
    },
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async () => {
    const body = within(document.body)
    await expect(body.getByText('TMG-8K2P-4Q9M')).toBeInTheDocument()
    await expect(body.getByText('For maria@sunrisefarm.ph')).toBeInTheDocument()
    await expect(body.getByRole('button', { name: 'Copy Code' })).toBeInTheDocument()
    await expect(body.getByRole('link', { name: 'Send via Email' })).toBeInTheDocument()
    await userEvent.click(body.getByRole('button', { name: 'Done' }))
  },
}
