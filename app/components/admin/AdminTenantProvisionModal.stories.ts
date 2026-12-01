import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import AdminTenantProvisionModal from './AdminTenantProvisionModal.vue'

const meta: Meta<typeof AdminTenantProvisionModal> = {
  title: 'Admin/AdminTenantProvisionModal',
  component: AdminTenantProvisionModal,
  tags: ['autodocs'],
  args: {
    open: false,
  },
  render: args => ({
    components: { AdminTenantProvisionModal },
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
          color="primary"
          icon="i-lucide-plus"
          label="Provision New Farm"
          @click="open = true"
        />
        <AdminTenantProvisionModal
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
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '640px',
      },
    },
  },
  play: async () => {
    const body = within(document.body)
    const submitBtn = await body.findByRole('button', { name: 'Provision Farm' })
    await userEvent.click(submitBtn)

    await expect(await body.findByText('Farm Name is required')).toBeInTheDocument()
    await expect(await body.findByText('Owner Email is required')).toBeInTheDocument()

    const farmInput = await body.findByPlaceholderText('e.g. Sunrise Pastures')
    const emailInput = await body.findByPlaceholderText('e.g. owner@sunrisepastures.com')

    await userEvent.type(farmInput, 'Laguna Free Range')
    await userEvent.type(emailInput, 'owner@laguna.test')
    await userEvent.click(submitBtn)

    await expect(await body.findByText('Tmg-Temp-9421!')).toBeInTheDocument()
  },
}
