import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import SaleRowMenu from './SaleRowMenu.vue'

const meta: Meta<typeof SaleRowMenu> = {
  title: 'Sales/SaleRowMenu',
  component: SaleRowMenu,
  tags: ['autodocs'],
  args: {
    sale: {
      id: 'sale-1',
      saleNumber: 208,
      voidedAt: null,
    },
    busy: false,
    onEdit: fn(),
    onVoid: fn(),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Active: Story = {
  play: async ({ canvas, args }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for sale #208' }))
    const menu = await body.findByRole('menu')
    await waitFor(async () => {
      await expect(within(menu).getByRole('menuitem', { name: 'Void' })).toBeVisible()
    })
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Edit' }))
    await expect(args.onEdit).toHaveBeenCalledTimes(1)
  },
}

export const Busy: Story = {
  args: {
    busy: true,
  },
}

export const VoidedHidden: Story = {
  args: {
    sale: {
      id: 'sale-2',
      saleNumber: 205,
      voidedAt: '2026-11-30',
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull()
  },
}
