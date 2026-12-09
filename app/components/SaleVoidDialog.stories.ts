import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import type { Sale } from '#shared/types/api'
import SaleVoidDialog from './SaleVoidDialog.vue'
import {
  STORY_CLIENTS,
  STORY_SALES,
  createStubSaleMutations,
} from '../../.storybook/story-helpers'

const directSale: Sale = {
  id: 'sale-2',
  saleNumber: 209,
  type: 'delivery',
  clientId: STORY_CLIENTS[0]!.id,
  saleDate: '2026-11-30',
  orderId: null,
  orderNumber: null,
  lines: [
    { sizeId: 'size-large', eggs: 180, pricePerTray: 240, lineTotal: 1440 },
    { sizeId: 'size-medium', eggs: 150, pricePerTray: 215, lineTotal: 1075 },
  ],
  saleTotal: 2515,
  version: 1,
  voidedAt: null,
}

const meta: Meta<typeof SaleVoidDialog> = {
  title: 'Sales/SaleVoidDialog',
  component: SaleVoidDialog,
  tags: ['autodocs'],
  args: {
    open: false,
    sale: directSale,
    clientLabel: STORY_CLIENTS[0]!.name,
    onVoided: fn(),
    onRefused: fn(),
  },
  render: args => ({
    components: { SaleVoidDialog },
    setup() {
      const mutations = args.mutations ?? createStubSaleMutations()
      const open = ref(args.open)
      watch(() => args.open, (v) => {
        open.value = v
      })
      return { args, mutations, open }
    },
    template: `
      <div>
        <UButton
          color="error"
          variant="outline"
          label="Void sale"
          @click="open = true"
        />
        <SaleVoidDialog
          v-bind="args"
          v-model:open="open"
          :mutations="mutations"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Void sale' }))
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Void sale' }))
    await expect(args.onVoided).toHaveBeenCalledTimes(1)
  },
}

export const Open: Story = {
  args: {
    open: true,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '500px' } },
  },
}

export const LinkedOrderReopenPreviewOpen: Story = {
  args: {
    open: true,
    sale: STORY_SALES[0]!,
    clientLabel: STORY_CLIENTS[0]!.name,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '500px' } },
  },
  play: async () => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    const reopenHeading = await within(dialog).findByText('Order #104 will show these still owed:')
    await waitFor(async () => {
      await expect(reopenHeading).toBeVisible()
      await expect(within(dialog).getByText('It will go back to Ready.')).toBeVisible()
    })
  },
}

export const LinkedClosedShortOrderOpen: Story = {
  args: {
    open: true,
    sale: STORY_SALES[2]!,
    clientLabel: STORY_CLIENTS[2]!.name,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '500px' } },
  },
  play: async () => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    const closedHeading = await within(dialog).findByText('Order #103 was closed short and stays closed.')
    await waitFor(async () => {
      await expect(closedHeading).toBeVisible()
    })
  },
}
