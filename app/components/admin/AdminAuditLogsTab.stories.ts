import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent } from 'storybook/test'
import AdminAuditLogsTab from './AdminAuditLogsTab.vue'
import { useAdmin } from '../../composables/useAdmin'
import {
  setStorybookAdminData,
  withStorybookSetup,
} from '../../../.storybook/story-helpers'

const meta: Meta<typeof AdminAuditLogsTab> = {
  title: 'Admin/AdminAuditLogsTab',
  component: AdminAuditLogsTab,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const searchInput = await canvas.findByPlaceholderText(
      'Search operator email, action type, or target ID...',
    )
    await userEvent.type(searchInput, 'invite')

    await expect(await canvas.findByText('Showing 1–1 of 1')).toBeInTheDocument()
    await expect(canvas.getAllByText('invite.create').length).toBeGreaterThan(0)
    await expect(canvas.queryByText('tenant.provision')).not.toBeInTheDocument()
  },
}

export const Empty: Story = {
  decorators: [
    withStorybookSetup(() => {
      setStorybookAdminData({ adminAuditLogs: [] })
      const admin = useAdmin()
      admin.auditLogs.value = []
      admin.auditTotal.value = 0
    }),
  ],
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('No administrative actions recorded yet')).toBeInTheDocument()
  },
}
