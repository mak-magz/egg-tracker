import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import type { Order, OrderDelivery } from '#shared/types/api'
import OrderDetail from './OrderDetail.vue'
import {
  STORY_CLIENTS,
  STORY_ORDER_DELIVERIES,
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

const readyOrder: Order = {
  id: 'order-2',
  orderNumber: 105,
  clientId: STORY_CLIENTS[1]!.id,
  orderDate: '2026-11-30',
  wantedBy: '2026-12-01',
  status: 'ready',
  closedShortAt: null,
  cancelledAt: null,
  convertedFromSaleNumber: 198,
  lines: [
    {
      sizeId: 'size-jumbo',
      orderedEggs: 240,
      deliveredEggs: 0,
      remainingEggs: 240,
      droppedEggs: 0,
      pricePerTray: 270,
      lineTotal: 2160,
    },
  ],
  orderTotal: 2160,
  deliveryCount: 0,
  voidedDeliveryCount: 0,
  version: 1,
}

const closedShortOrder: Order = STORY_ORDERS[2]!
const cancelledOrder: Order = STORY_ORDERS[3]!

const inactiveAndArchivedOrder: Order = {
  id: 'order-inactive-archived',
  orderNumber: 101,
  clientId: STORY_CLIENTS[3]!.id,
  orderDate: '2026-11-26',
  wantedBy: null,
  status: 'requested',
  closedShortAt: null,
  cancelledAt: null,
  convertedFromSaleNumber: null,
  lines: [
    {
      sizeId: 'size-peewee',
      orderedEggs: 90,
      deliveredEggs: 0,
      remainingEggs: 90,
      droppedEggs: 0,
      pricePerTray: 170,
      lineTotal: 510,
    },
  ],
  orderTotal: 510,
  deliveryCount: 0,
  voidedDeliveryCount: 0,
  version: 1,
}

const sampleDeliveries: OrderDelivery[] = [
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
]

const meta: Meta<typeof OrderDetail> = {
  title: 'Orders/OrderDetail',
  component: OrderDetail,
  tags: ['autodocs'],
  args: {
    'open': false,
    'order': partialOrder,
    'deliveries': sampleDeliveries,
    'today': '2026-12-01',
    'readonly': false,
    'onEdit': fn(),
    'onDeliver': fn(),
    'onCancel': fn(),
    'onClose-short': fn(),
    'onStatus': fn(),
    'onOpen-sale': fn(),
    'onRetry-deliveries': fn(),
    'onOpen-elsewhere': fn(),
  },
  render: args => ({
    components: { OrderDetail },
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
          label="Open order detail"
          @click="open = true"
        />
        <OrderDetail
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

export const PartiallyFulfilledOpen: Story = {
  args: {
    open: true,
    order: partialOrder,
    deliveries: sampleDeliveries,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
  play: async ({ args }) => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deliver' }))
    await expect(args.onDeliver).toHaveBeenCalledWith(partialOrder)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Open sale #208' }))
    await expect(args['onOpen-sale']).toHaveBeenCalledWith(sampleDeliveries[0])
  },
}

export const ReadyOpen: Story = {
  args: {
    open: true,
    order: readyOrder,
    deliveries: [],
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
}

export const ClosedShortOpen: Story = {
  args: {
    open: true,
    order: closedShortOrder,
    deliveries: STORY_ORDER_DELIVERIES['order-closed-short'] ?? [],
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
}

export const CancelledOpen: Story = {
  args: {
    open: true,
    order: cancelledOrder,
    deliveries: [],
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
}

export const WithInactiveClientAndArchivedSize: Story = {
  args: {
    open: true,
    order: inactiveAndArchivedOrder,
    deliveries: [],
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
}

export const UsdAndDozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ currency: 'USD', eggsPerTray: 12 }))],
  args: {
    open: true,
    order: partialOrder,
    deliveries: sampleDeliveries,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
}

export const ReadonlyFromSalesOpen: Story = {
  args: {
    open: true,
    order: partialOrder,
    deliveries: sampleDeliveries,
    readonly: true,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
}
