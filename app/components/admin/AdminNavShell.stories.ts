import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import AdminNavShell from './AdminNavShell.vue'
import { useAdmin } from '../../composables/useAdmin'
import {
  STORY_ADMIN_METRICS,
  setStorybookAdminData,
  withStorybookSetup,
} from '../../../.storybook/story-helpers'

const meta: Meta<typeof AdminNavShell> = {
  title: 'Admin/AdminNavShell',
  component: AdminNavShell,
  tags: ['autodocs'],
  args: {
    'tab': 'overview',
    'onUpdate:tab': fn(),
  },
  render: args => ({
    components: { AdminNavShell },
    setup() {
      const tab = ref(args.tab)
      watch(() => args.tab, (v) => {
        tab.value = v
      })
      function onUpdateTab(val: string) {
        tab.value = val
        args['onUpdate:tab']?.(val)
      }
      return { args, tab, onUpdateTab }
    },
    template: `
      <AdminNavShell
        :tab="tab"
        @update:tab="onUpdateTab"
      />
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const OverviewActive: Story = {
  args: {
    'tab': 'overview',
    'onUpdate:tab': fn(),
  },
  play: async ({ canvas, args }) => {
    const tenantsBtn = canvas.getByRole('button', { name: 'Tenants' })
    await userEvent.click(tenantsBtn)
    await expect(args['onUpdate:tab']).toHaveBeenCalledWith('tenants')
  },
}

export const WithPendingMigrationsBadge: Story = {
  decorators: [
    withStorybookSetup(() => {
      const metrics = {
        ...STORY_ADMIN_METRICS,
        fleet: {
          ...STORY_ADMIN_METRICS.fleet,
          pendingMigrationsCount: 3,
        },
      }
      setStorybookAdminData({ adminMetrics: metrics })
      useAdmin().metrics.value = metrics
    }),
  ],
  args: {
    'tab': 'migrations',
    'onUpdate:tab': fn(),
  },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole('button', { name: 'Migrations (3)' })).toBeInTheDocument()
    const tenantsBtn = canvas.getByRole('button', { name: 'Tenants' })
    await userEvent.click(tenantsBtn)
    await expect(args['onUpdate:tab']).toHaveBeenCalledWith('tenants')
  },
}

export const WithPendingInviteRequestsBadge: Story = {
  decorators: [
    withStorybookSetup(() => {
      const metrics = {
        ...STORY_ADMIN_METRICS,
        fleet: {
          ...STORY_ADMIN_METRICS.fleet,
          pendingInviteRequestsCount: 4,
        },
      }
      setStorybookAdminData({ adminMetrics: metrics })
      useAdmin().metrics.value = metrics
    }),
  ],
  args: {
    'tab': 'invite-requests',
    'onUpdate:tab': fn(),
  },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole('button', { name: 'Invite Requests (4)' })).toBeInTheDocument()
    const overviewBtn = canvas.getByRole('button', { name: 'Overview' })
    await userEvent.click(overviewBtn)
    await expect(args['onUpdate:tab']).toHaveBeenCalledWith('overview')
  },
}
