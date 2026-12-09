import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import type { Order } from '#shared/types/api'
import OrderForm from './OrderForm.vue'
import {
  STORY_CLIENTS,
  STORY_ORDERS,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const partialOrder: Order = {
  id: 'order-1',
  orderNumber: 104,
  clientId: STORY_CLIENTS[0]!.id,
  orderDate: '2026-11-29',
  wantedBy: '2026-12-02',
  status: 'partially_fulfilled',
  closedShortAt: null,
  cancelledAt: null,
  convertedFromSaleNumber: null,
  lines: [
    {
      sizeId: 'size-large',
      orderedEggs: 300,
      deliveredEggs: 180,
      remainingEggs: 120,
      droppedEggs: 0,
      pricePerTray: 240,
      lineTotal: 2400,
    },
    {
      sizeId: 'size-medium',
      orderedEggs: 150,
      deliveredEggs: 150,
      remainingEggs: 0,
      droppedEggs: 0,
      pricePerTray: 215,
      lineTotal: 1075,
    },
  ],
  orderTotal: 3475,
  deliveryCount: 1,
  voidedDeliveryCount: 0,
  version: 2,
}

const confirmedOrder: Order = {
  ...STORY_ORDERS[1]!,
  status: 'confirmed',
  deliveryCount: 0,
}

const meta: Meta<typeof OrderForm> = {
  title: 'Orders/OrderForm',
  component: OrderForm,
  tags: ['autodocs'],
  args: {
    'mode': 'add',
    'today': '2026-12-01',
    'onSaved': fn(),
    'onCancel': fn(),
    'onChanged-elsewhere': fn(),
  },
  render: args => ({
    components: { OrderForm },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-2xl rounded-2xl border border-default bg-default overflow-hidden">
        <OrderForm v-bind="args" />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Add: Story = {
  args: {
    mode: 'add',
  },
  play: async ({ canvas, args }) => {
    const body = within(document.body)

    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(await canvas.findByText('Choose a client.')).toBeVisible()
    await expect(args.onSaved).not.toHaveBeenCalled()

    await userEvent.click(canvas.getByRole('button', { name: /Client/i }))
    await userEvent.click(await body.findByRole('option', { name: 'Aling Nena Store' }))

    const incLarge = canvas.getByRole('button', { name: 'Increase Large trays' })
    await userEvent.click(incLarge)
    await userEvent.click(incLarge)

    await expect(canvas.getByText('Order total ₱480.00')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(args.onSaved).toHaveBeenCalledTimes(1)
  },
}

export const EditPartiallyFulfilled: Story = {
  args: {
    mode: 'edit',
    order: partialOrder,
    deliveries: [
      {
        saleId: 'sale-1',
        saleNumber: 208,
        deliveredDate: '2026-11-30',
        voidedAt: null,
        lines: [
          { sizeId: 'size-large', eggs: 180 },
          { sizeId: 'size-medium', eggs: 150 },
        ],
      },
    ],
  },
}

export const EditConfirmedUnlocked: Story = {
  args: {
    mode: 'edit',
    order: confirmedOrder,
    deliveries: [],
  },
}

export const DozenCartonAndUsd: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ currency: 'USD', eggsPerTray: 12 }))],
  args: {
    mode: 'edit',
    order: confirmedOrder,
    deliveries: [],
  },
}
