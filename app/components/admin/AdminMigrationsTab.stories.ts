import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import AdminMigrationsTab from './AdminMigrationsTab.vue'
import { useAdmin } from '../../composables/useAdmin'
import {
  STORY_ADMIN_MIGRATIONS,
  setStorybookAdminData,
  withStorybookSetup,
} from '../../../.storybook/story-helpers'

const meta: Meta<typeof AdminMigrationsTab> = {
  title: 'Admin/AdminMigrationsTab',
  component: AdminMigrationsTab,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const WithPendingAndError: Story = {
  play: async ({ canvas }) => {
    const runAllBtn = await canvas.findByRole('button', { name: 'Run Migrations on All Tenants' })
    await expect(runAllBtn).toBeEnabled()
    await userEvent.click(runAllBtn)

    const body = within(document.body)
    await expect(await body.findByText('Fleet Schema Migration Batch Runner')).toBeInTheDocument()
    await expect(await body.findByText(/Execution Finished:/)).toBeInTheDocument()
  },
}

export const AllUpToDate: Story = {
  decorators: [
    withStorybookSetup(() => {
      const upToDate = {
        ...STORY_ADMIN_MIGRATIONS,
        fleetSummary: {
          total: STORY_ADMIN_MIGRATIONS.tenants.length,
          upToDate: STORY_ADMIN_MIGRATIONS.tenants.length,
          pending: 0,
          error: 0,
        },
        tenants: STORY_ADMIN_MIGRATIONS.tenants.map(t => ({
          ...t,
          currentVersion: STORY_ADMIN_MIGRATIONS.systemVersion,
          status: 'up_to_date' as const,
          lastError: undefined,
        })),
      }
      setStorybookAdminData({ adminMigrations: upToDate })
      useAdmin().migrations.value = upToDate
    }),
  ],
  play: async ({ canvas }) => {
    const runAllBtn = await canvas.findByRole('button', { name: 'Run Migrations on All Tenants' })
    await expect(runAllBtn).toBeDisabled()
  },
}
