import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import AdminSyncTelemetryTab from './AdminSyncTelemetryTab.vue'

const meta: Meta<typeof AdminSyncTelemetryTab> = {
  title: 'Admin/AdminSyncTelemetryTab',
  component: AdminSyncTelemetryTab,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const refreshBtn = await canvas.findByRole('button', { name: 'Refresh' })
    await userEvent.click(refreshBtn)

    const drillButtons = await canvas.findAllByRole('button', { name: 'Drill Down' })
    await userEvent.click(drillButtons[0]!)

    const body = within(document.body)
    await expect(await body.findByText('Sync Inspector & Change Log Stream')).toBeInTheDocument()
  },
}
