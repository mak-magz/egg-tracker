import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { OrderDelivery } from '#shared/types/api'
import OrderDeliveriesList from './OrderDeliveriesList.vue'
import { setStorybookFarm, withStorybookSetup } from '../../.storybook/story-helpers'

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
  {
    saleId: 'sale-voided',
    saleNumber: 205,
    deliveredDate: '2026-11-29',
    voidedAt: '2026-11-29',
    lines: [
      { sizeId: 'size-large', eggs: 90 },
    ],
  },
]

const meta: Meta<typeof OrderDeliveriesList> = {
  title: 'Orders/OrderDeliveriesList',
  component: OrderDeliveriesList,
  tags: ['autodocs'],
  args: {
    deliveries: sampleDeliveries,
    failed: false,
    today: '2026-12-01',
    onOpen: fn(),
    onRetry: fn(),
  },
  render: args => ({
    components: { OrderDeliveriesList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-md">
        <OrderDeliveriesList v-bind="args" />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Open sale #208' }))
    await expect(args.onOpen).toHaveBeenCalledWith(sampleDeliveries[0])
  },
}

export const Empty: Story = {
  args: {
    deliveries: [],
  },
}

export const Loading: Story = {
  args: {
    deliveries: null,
  },
}

export const Failed: Story = {
  args: {
    deliveries: [],
    failed: true,
  },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }))
    await expect(args.onRetry).toHaveBeenCalledTimes(1)
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
}

export const WithArchivedSize: Story = {
  args: {
    deliveries: [
      {
        saleId: 'sale-archived',
        saleNumber: 202,
        deliveredDate: '2026-11-28',
        voidedAt: null,
        lines: [
          { sizeId: 'size-peewee', eggs: 60 },
        ],
      },
    ],
  },
}
