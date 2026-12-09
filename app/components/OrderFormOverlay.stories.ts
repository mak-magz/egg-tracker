import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import type { Order } from '#shared/types/api'
import OrderFormOverlay from './OrderFormOverlay.vue'
import { STORY_CLIENTS } from '../../.storybook/story-helpers'

const sampleOrder: Order = {
  id: 'order-1',
  orderNumber: 104,
  clientId: STORY_CLIENTS[0]!.id,
  orderDate: '2026-11-29',
  wantedBy: '2026-12-02',
  status: 'confirmed',
  closedShortAt: null,
  cancelledAt: null,
  convertedFromSaleNumber: null,
  lines: [
    {
      sizeId: 'size-large',
      orderedEggs: 300,
      deliveredEggs: 0,
      remainingEggs: 300,
      droppedEggs: 0,
      pricePerTray: 240,
      lineTotal: 2400,
    },
  ],
  orderTotal: 2400,
  deliveryCount: 0,
  voidedDeliveryCount: 0,
  version: 1,
}

const meta: Meta<typeof OrderFormOverlay> = {
  title: 'Orders/OrderFormOverlay',
  component: OrderFormOverlay,
  tags: ['autodocs'],
  args: {
    'open': false,
    'mode': 'add',
    'today': '2026-12-01',
    'onSaved': fn(),
    'onChanged-elsewhere': fn(),
    'onClosed': fn(),
  },
  render: args => ({
    components: { OrderFormOverlay },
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
          :label="args.mode === 'edit' ? 'Edit order' : 'New order'"
          @click="open = true"
        />
        <OrderFormOverlay
          v-bind="args"
          v-model:open="open"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const AddOpen: Story = {
  args: {
    open: true,
    mode: 'add',
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
  play: async () => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Increase Small trays' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    const discardHeading = await body.findByText('Discard this entry?')
    await waitFor(async () => {
      await expect(discardHeading).toBeVisible()
    })
  },
}

export const EditOpen: Story = {
  args: {
    open: true,
    mode: 'edit',
    order: sampleOrder,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
}
