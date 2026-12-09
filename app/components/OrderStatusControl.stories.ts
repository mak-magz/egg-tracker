import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import OrderStatusControl from './OrderStatusControl.vue'

const meta: Meta<typeof OrderStatusControl> = {
  title: 'Orders/OrderStatusControl',
  component: OrderStatusControl,
  tags: ['autodocs'],
  args: {
    current: 'confirmed',
    busyStatus: null,
    disabled: false,
    onSelect: fn(),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Requested: Story = {
  args: { current: 'requested' },
}

export const Confirmed: Story = {
  args: { current: 'confirmed' },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'Ready' }))
    await expect(args.onSelect).toHaveBeenCalledWith('ready')
  },
}

export const Ready: Story = {
  args: { current: 'ready' },
}

export const BusyTransition: Story = {
  args: {
    current: 'confirmed',
    busyStatus: 'ready',
  },
}

export const Disabled: Story = {
  args: {
    current: 'confirmed',
    disabled: true,
  },
}
