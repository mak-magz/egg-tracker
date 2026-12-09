import { computed } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { Sale } from '#shared/types/api'
import SalesList from './SalesList.vue'
import {
  STORY_CLIENTS,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const sampleSales: Sale[] = [
  {
    id: 'sale-1',
    saleNumber: 208,
    type: 'delivery',
    clientId: STORY_CLIENTS[0]!.id,
    saleDate: '2026-11-30',
    orderId: 'order-1',
    orderNumber: 104,
    lines: [
      { sizeId: 'size-large', eggs: 180, pricePerTray: 240, lineTotal: 1440 },
      { sizeId: 'size-medium', eggs: 150, pricePerTray: 215, lineTotal: 1075 },
    ],
    saleTotal: 2515,
    version: 1,
    voidedAt: null,
  },
  {
    id: 'sale-2',
    saleNumber: 209,
    type: 'on_site',
    clientId: null,
    saleDate: '2026-11-30',
    orderId: null,
    orderNumber: null,
    lines: [
      { sizeId: 'size-small', eggs: 60, pricePerTray: 195, lineTotal: 390 },
    ],
    saleTotal: 390,
    version: 1,
    voidedAt: null,
  },
  {
    id: 'sale-3',
    saleNumber: 205,
    type: 'delivery',
    clientId: STORY_CLIENTS[1]!.id,
    saleDate: '2026-11-29',
    orderId: null,
    orderNumber: null,
    lines: [
      { sizeId: 'size-jumbo', eggs: 120, pricePerTray: 270, lineTotal: 1080 },
    ],
    saleTotal: 1080,
    version: 2,
    voidedAt: '2026-11-29',
  },
]

const manySizesSale: Sale = {
  id: 'sale-many-sizes',
  saleNumber: 210,
  type: 'delivery',
  clientId: STORY_CLIENTS[0]!.id,
  saleDate: '2026-12-01',
  orderId: null,
  orderNumber: null,
  lines: [
    { sizeId: 'size-small', eggs: 60, pricePerTray: 195, lineTotal: 390 },
    { sizeId: 'size-medium', eggs: 90, pricePerTray: 215, lineTotal: 645 },
    { sizeId: 'size-large', eggs: 120, pricePerTray: 240, lineTotal: 960 },
    { sizeId: 'size-jumbo', eggs: 60, pricePerTray: 270, lineTotal: 540 },
    { sizeId: 'size-peewee', eggs: 30, pricePerTray: 170, lineTotal: 170 },
  ],
  saleTotal: 2705,
  version: 1,
  voidedAt: null,
}

const meta: Meta<typeof SalesList> = {
  title: 'Sales/SalesList',
  component: SalesList,
  tags: ['autodocs'],
  args: {
    'sales': sampleSales,
    'today': '2026-12-01',
    'loading': false,
    'highlightedId': null,
    'busyIds': [],
    'onOpen': fn(),
    'onEdit': fn(),
    'onVoid': fn(),
    'onOpen-order': fn(),
  },
  render: args => ({
    components: { SalesList },
    setup() {
      const forwardedArgs = computed(() => {
        const { 'onOpen-order': _ignored, ...rest } = args
        return rest
      })
      return { args, forwardedArgs }
    },
    template: `
      <div class="max-w-4xl">
        <SalesList
          v-bind="forwardedArgs"
          @open-order="args['onOpen-order']?.($event)"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await canvas.findByRole('table')
    await userEvent.click(canvas.getByRole('button', { name: 'Open order #104' }))
    await expect(args['onOpen-order']).toHaveBeenCalledWith(sampleSales[0])
  },
}

export const MobileCards: Story = {
  render: args => ({
    components: { SalesList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-sm">
        <SalesList v-bind="args" />
      </div>
    `,
  }),
}

export const ManySizesLine: Story = {
  args: {
    sales: [manySizesSale],
  },
}

export const DozenCartonAndUsd: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ currency: 'USD', eggsPerTray: 12 }))],
}

export const HighlightedAndBusy: Story = {
  args: {
    highlightedId: 'sale-1',
    busyIds: ['sale-2'],
  },
}

export const Loading: Story = {
  args: {
    sales: [],
    loading: true,
  },
}

export const Empty: Story = {
  args: {
    sales: [],
  },
  render: args => ({
    components: { SalesList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-4xl">
        <SalesList v-bind="args">
          <template #empty>
            <div class="p-8 text-center text-sm text-muted">
              No sales recorded yet.
            </div>
          </template>
        </SalesList>
      </div>
    `,
  }),
}
