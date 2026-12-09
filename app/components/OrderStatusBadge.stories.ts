import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import OrderStatusBadge from './OrderStatusBadge.vue'

const meta: Meta<typeof OrderStatusBadge> = {
  title: 'Orders/OrderStatusBadge',
  component: OrderStatusBadge,
  tags: ['autodocs'],
  args: {
    order: {
      status: 'confirmed',
      closedShortAt: null,
    },
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Requested: Story = {
  args: { order: { status: 'requested', closedShortAt: null } },
}

export const Confirmed: Story = {
  args: { order: { status: 'confirmed', closedShortAt: null } },
}

export const Ready: Story = {
  args: { order: { status: 'ready', closedShortAt: null } },
}

export const PartiallyFulfilled: Story = {
  args: { order: { status: 'partially_fulfilled', closedShortAt: null } },
}

export const Fulfilled: Story = {
  args: { order: { status: 'fulfilled', closedShortAt: null } },
}

export const ClosedShort: Story = {
  args: { order: { status: 'fulfilled', closedShortAt: '2026-11-30T10:00:00Z' } },
}

export const Cancelled: Story = {
  args: { order: { status: 'cancelled', closedShortAt: null } },
}

export const AllStatuses: Story = {
  render: () => ({
    components: { OrderStatusBadge },
    template: `
      <div class="flex flex-wrap items-center gap-2">
        <OrderStatusBadge :order="{ status: 'requested', closedShortAt: null }" />
        <OrderStatusBadge :order="{ status: 'confirmed', closedShortAt: null }" />
        <OrderStatusBadge :order="{ status: 'ready', closedShortAt: null }" />
        <OrderStatusBadge :order="{ status: 'partially_fulfilled', closedShortAt: null }" />
        <OrderStatusBadge :order="{ status: 'fulfilled', closedShortAt: null }" />
        <OrderStatusBadge :order="{ status: 'fulfilled', closedShortAt: '2026-11-30T10:00:00Z' }" />
        <OrderStatusBadge :order="{ status: 'cancelled', closedShortAt: null }" />
      </div>
    `,
  }),
}
