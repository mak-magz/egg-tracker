import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import AdminTenantsTab from './AdminTenantsTab.vue'
import { useAdmin } from '../../composables/useAdmin'
import {
  setStorybookAdminData,
  withStorybookSetup,
} from '../../../.storybook/story-helpers'

const meta: Meta<typeof AdminTenantsTab> = {
  title: 'Admin/AdminTenantsTab',
  component: AdminTenantsTab,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const searchInput = await canvas.findByPlaceholderText('Search farm, tenant ID, or member...')
    await userEvent.type(searchInput, 'Sunrise')
    await expect(await canvas.findByText('Showing 1 of 1 farms')).toBeInTheDocument()

    const provisionBtn = canvas.getByRole('button', { name: 'Provision New Farm' })
    await userEvent.click(provisionBtn)

    const body = within(document.body)
    await expect(await body.findByText('Provision New Tenant Farm')).toBeInTheDocument()
  },
}

export const EmptyFiltered: Story = {
  decorators: [
    withStorybookSetup(() => {
      setStorybookAdminData({ adminTenants: [] })
      const admin = useAdmin()
      admin.tenants.value = []
      admin.tenantsTotal.value = 0
    }),
  ],
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('No tenant farms registered yet')).toBeInTheDocument()
  },
}
