import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import OrderRowMenu from './OrderRowMenu.vue'

const meta: Meta<typeof OrderRowMenu> = {
  title: 'Orders/OrderRowMenu',
  component: OrderRowMenu,
  tags: ['autodocs'],
  args: {
    'order': {
      id: 'order-1',
      orderNumber: 104,
      status: 'confirmed',
      deliveryCount: 0,
    },
    'busy': false,
    'onDeliver': fn(),
    'onEdit': fn(),
    'onStatus': fn(),
    'onCancel': fn(),
    'onClose-short': fn(),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Confirmed: Story = {
  play: async ({ canvas, args }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for order #104' }))
    const menu = await body.findByRole('menu')
    await waitFor(async () => {
      await expect(within(menu).getByRole('menuitem', { name: 'Edit' })).toBeVisible()
      await expect(within(menu).getByRole('menuitem', { name: 'Mark ready' })).toBeVisible()
      await expect(within(menu).getByRole('menuitem', { name: 'Back to requested' })).toBeVisible()
      await expect(within(menu).getByRole('menuitem', { name: 'Cancel order' })).toBeVisible()
    })
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Deliver' }))
    await expect(args.onDeliver).toHaveBeenCalledTimes(1)
  },
}

export const Requested: Story = {
  args: {
    order: {
      id: 'order-req',
      orderNumber: 106,
      status: 'requested',
      deliveryCount: 0,
    },
  },
  play: async ({ canvas }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for order #106' }))
    const menu = await body.findByRole('menu')
    await waitFor(async () => {
      await expect(within(menu).getByRole('menuitem', { name: 'Mark confirmed' })).toBeVisible()
      await expect(within(menu).getByRole('menuitem', { name: 'Mark ready' })).toBeVisible()
    })
  },
}

export const Ready: Story = {
  args: {
    order: {
      id: 'order-ready',
      orderNumber: 107,
      status: 'ready',
      deliveryCount: 0,
    },
  },
  play: async ({ canvas }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for order #107' }))
    const menu = await body.findByRole('menu')
    await waitFor(async () => {
      await expect(within(menu).getByRole('menuitem', { name: 'Back to confirmed' })).toBeVisible()
      await expect(within(menu).getByRole('menuitem', { name: 'Back to requested' })).toBeVisible()
    })
  },
}

export const PartiallyFulfilled: Story = {
  args: {
    order: {
      id: 'order-2',
      orderNumber: 105,
      status: 'partially_fulfilled',
      deliveryCount: 1,
    },
  },
}

export const FulfilledHidden: Story = {
  args: {
    order: {
      id: 'order-done',
      orderNumber: 103,
      status: 'fulfilled',
      deliveryCount: 1,
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull()
  },
}

export const Busy: Story = {
  args: {
    busy: true,
  },
}
