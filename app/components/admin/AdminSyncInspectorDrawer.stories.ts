import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import AdminSyncInspectorDrawer from './AdminSyncInspectorDrawer.vue'

const meta: Meta<typeof AdminSyncInspectorDrawer> = {
  title: 'Admin/AdminSyncInspectorDrawer',
  component: AdminSyncInspectorDrawer,
  tags: ['autodocs'],
  args: {
    open: false,
    tenantId: 'tenant-sunrise',
  },
  render: args => ({
    components: { AdminSyncInspectorDrawer },
    setup() {
      const open = ref(args.open)
      watch(() => args.open, (v) => {
        open.value = v
      })
      return { args, open }
    },
    template: `
      <div>
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-search"
          label="Open Sync Inspector"
          @click="open = true"
        />
        <AdminSyncInspectorDrawer
          v-bind="args"
          v-model:open="open"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}

export const Open: Story = {
  args: {
    open: true,
    tenantId: 'tenant-sunrise',
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '680px',
      },
    },
  },
  play: async () => {
    const body = within(document.body)
    await expect(await body.findByText(/v148 · sales/)).toBeInTheDocument()

    const issuesTab = await body.findByRole('button', { name: /Sync Issues/ })
    await userEvent.click(issuesTab)
    await expect(await body.findByText(/sale\.update · sale-99/)).toBeInTheDocument()

    const changeLogTab = await body.findByRole('button', { name: 'Change Log' })
    await userEvent.click(changeLogTab)
    await expect(await body.findByText(/v148 · sales/)).toBeInTheDocument()
  },
}
