import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent } from 'storybook/test'
import AdminOverviewTab from './AdminOverviewTab.vue'
import { useAdmin } from '../../composables/useAdmin'
import {
  STORY_ADMIN_METRICS,
  setStorybookAdminData,
  setStorybookApiOverride,
  withStorybookSetup,
} from '../../../.storybook/story-helpers'

const meta: Meta<typeof AdminOverviewTab> = {
  title: 'Admin/AdminOverviewTab',
  component: AdminOverviewTab,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Operational: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('18 / 500')).toBeInTheDocument()
    const refreshBtn = canvas.getByRole('button', { name: 'Refresh Metrics' })
    await userEvent.click(refreshBtn)
    await expect(await canvas.findByText('● operational')).toBeInTheDocument()
  },
}

export const DegradedResilienceAlert: Story = {
  decorators: [
    withStorybookSetup(() => {
      const degraded = {
        ...STORY_ADMIN_METRICS,
        turso: {
          ...STORY_ADMIN_METRICS.turso,
          status: 'degraded' as const,
        },
      }
      setStorybookAdminData({ adminMetrics: degraded })
      useAdmin().metrics.value = degraded
    }),
  ],
}

export const LocalDevMode: Story = {
  decorators: [
    withStorybookSetup(() => {
      const localDev = {
        ...STORY_ADMIN_METRICS,
        turso: {
          ...STORY_ADMIN_METRICS.turso,
          isLocalDev: true,
          region: 'local (SQLite)',
        },
      }
      setStorybookAdminData({ adminMetrics: localDev })
      useAdmin().metrics.value = localDev
    }),
  ],
}

export const MetricsError: Story = {
  decorators: [
    withStorybookSetup(() => {
      useAdmin().metrics.value = null
      setStorybookApiOverride((_method, path) => {
        if (path === '/api/admin/metrics') {
          throw new Error('Turso Cloud API unavailable')
        }
      })
    }),
  ],
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('Turso Cloud Metrics Degradation')).toBeInTheDocument()
  },
}
