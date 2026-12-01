import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { Order } from '#shared/types/api'
import OrdersList from './OrdersList.vue'
import { STORY_CLIENTS, STORY_ORDERS } from '../../.storybook/story-helpers'

const sampleOrders: Order[] = [
  {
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
  },
  {
    id: 'order-2',
    orderNumber: 105,
    clientId: STORY_CLIENTS[1]!.id,
    orderDate: '2026-11-30',
    wantedBy: '2026-12-01',
    status: 'ready',
    closedShortAt: null,
    cancelledAt: null,
    convertedFromSaleNumber: null,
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
  },
  {
    id: 'order-3',
    orderNumber: 103,
    clientId: STORY_CLIENTS[2]!.id,
    orderDate: '2026-11-28',
    wantedBy: null,
    status: 'fulfilled',
    closedShortAt: '2026-11-29',
    cancelledAt: null,
    convertedFromSaleNumber: null,
    lines: [
      {
        sizeId: 'size-small',
        orderedEggs: 180,
        deliveredEggs: 120,
        remainingEggs: 0,
        droppedEggs: 60,
        pricePerTray: 195,
        lineTotal: 1170,
      },
    ],
    orderTotal: 1170,
    deliveryCount: 1,
    voidedDeliveryCount: 0,
    version: 3,
  },
]

const manySizesOrder: Order = {
  id: 'order-many-sizes',
  orderNumber: 109,
  clientId: STORY_CLIENTS[0]!.id,
  orderDate: '2026-11-30',
  wantedBy: '2026-12-03',
  status: 'confirmed',
  closedShortAt: null,
  cancelledAt: null,
  convertedFromSaleNumber: null,
  lines: [
    { sizeId: 'size-small', orderedEggs: 60, deliveredEggs: 0, remainingEggs: 60, droppedEggs: 0, pricePerTray: 195, lineTotal: 390 },
    { sizeId: 'size-medium', orderedEggs: 90, deliveredEggs: 0, remainingEggs: 90, droppedEggs: 0, pricePerTray: 215, lineTotal: 645 },
    { sizeId: 'size-large', orderedEggs: 120, deliveredEggs: 0, remainingEggs: 120, droppedEggs: 0, pricePerTray: 240, lineTotal: 960 },
    { sizeId: 'size-jumbo', orderedEggs: 60, deliveredEggs: 0, remainingEggs: 60, droppedEggs: 0, pricePerTray: 270, lineTotal: 540 },
    { sizeId: 'size-peewee', orderedEggs: 30, deliveredEggs: 0, remainingEggs: 30, droppedEggs: 0, pricePerTray: 170, lineTotal: 170 },
  ],
  orderTotal: 2705,
  deliveryCount: 0,
  voidedDeliveryCount: 0,
  version: 1,
}

const meta: Meta<typeof OrdersList> = {
  title: 'Orders/OrdersList',
  component: OrdersList,
  tags: ['autodocs'],
  args: {
    'orders': sampleOrders,
    'today': '2026-12-01',
    'loading': false,
    'highlightedId': null,
    'busyIds': [],
    'onOpen': fn(),
    'onDeliver': fn(),
    'onEdit': fn(),
    'onStatus': fn(),
    'onCancel': fn(),
    'onClose-short': fn(),
  },
  render: args => ({
    components: { OrdersList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-4xl">
        <OrdersList v-bind="args" />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Deliver order #104' }))
    await expect(args.onDeliver).toHaveBeenCalledWith(sampleOrders[0])
  },
}

export const MobileCards: Story = {
  render: args => ({
    components: { OrdersList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-sm">
        <OrdersList v-bind="args" />
      </div>
    `,
  }),
}

export const ManySizesAndCancelled: Story = {
  args: {
    orders: [manySizesOrder, STORY_ORDERS[3]!],
  },
}

export const HighlightedAndBusy: Story = {
  args: {
    highlightedId: 'order-1',
    busyIds: ['order-2'],
  },
}

export const Loading: Story = {
  args: {
    orders: [],
    loading: true,
  },
}

export const Empty: Story = {
  args: {
    orders: [],
  },
  render: args => ({
    components: { OrdersList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-4xl">
        <OrdersList v-bind="args">
          <template #empty>
            <div class="p-8 text-center text-sm text-muted">
              No open orders.
            </div>
          </template>
        </OrdersList>
      </div>
    `,
  }),
}
