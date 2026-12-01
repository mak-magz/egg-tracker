import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import AdminTenantDrawer from './AdminTenantDrawer.vue'

const meta: Meta<typeof AdminTenantDrawer> = {
  title: 'Admin/AdminTenantDrawer',
  component: AdminTenantDrawer,
  tags: ['autodocs'],
  args: {
    open: false,
    tenantId: 'tenant-sunrise',
  },
  render: args => ({
    components: { AdminTenantDrawer },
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
          icon="i-lucide-building-2"
          label="Inspect Sunrise Egg Farm"
          @click="open = true"
        />
        <AdminTenantDrawer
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
    const testBtn = await body.findByRole('button', { name: 'Test Connection' })
    await userEvent.click(testBtn)
    await expect(await body.findByText(/Connected \(38ms\)/)).toBeInTheDocument()
  },
}
