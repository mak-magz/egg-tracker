import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent } from 'storybook/test'
import AdminUsersTab from './AdminUsersTab.vue'
import { useAdmin } from '../../composables/useAdmin'
import {
  setStorybookAdminData,
  withStorybookSetup,
} from '../../../.storybook/story-helpers'

const meta: Meta<typeof AdminUsersTab> = {
  title: 'Admin/AdminUsersTab',
  component: AdminUsersTab,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const adminPill = await canvas.findByRole('button', { name: /Platform Admins/ })
    await userEvent.click(adminPill)

    await expect(canvas.getAllByText('operator@tamago.farm').length).toBeGreaterThan(0)
    await expect(canvas.queryByText('owner@sunrise-eggs.test')).not.toBeInTheDocument()

    const tenantPill = canvas.getByRole('button', { name: /Tenant Users/ })
    await userEvent.click(tenantPill)

    await expect(canvas.getAllByText('owner@sunrise-eggs.test').length).toBeGreaterThan(0)
    await expect(canvas.queryByText('operator@tamago.farm')).not.toBeInTheDocument()
  },
}

export const Empty: Story = {
  decorators: [
    withStorybookSetup(() => {
      setStorybookAdminData({ adminUsers: [] })
      const admin = useAdmin()
      admin.users.value = []
      admin.usersTotal.value = 0
    }),
  ],
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('No Firebase Auth users found')).toBeInTheDocument()
  },
}
