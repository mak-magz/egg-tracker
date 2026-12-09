import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import InventorySizeCard from './InventorySizeCard.vue'
import { setStorybookFarm, withStorybookSetup } from '../../.storybook/story-helpers'

const meta: Meta<typeof InventorySizeCard> = {
  title: 'Inventory/InventorySizeCard',
  component: InventorySizeCard,
  tags: ['autodocs'],
  args: {
    eggsPerTray: 30,
    onAdjust: fn(),
    size: {
      id: 'size-large',
      name: 'Large',
      sortOrder: 2,
      colorSlot: 2,
      active: true,
      defaultPrice: 240,
      onHandEggs: 465,
      owedEggs: 120,
    },
  },
  decorators: [
    () => ({
      template: '<div class="max-w-xs"><story /></div>',
    }),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const InStock: Story = {
  play: async ({ canvas, args }) => {
    const btn = canvas.getByRole('button', { name: /Large.*Adjust/ })
    await userEvent.click(btn)
    await expect(args.onAdjust).toHaveBeenCalledWith('size-large')
  },
}

export const ShortOnOrders: Story = {
  args: {
    size: {
      id: 'size-jumbo',
      name: 'Jumbo',
      sortOrder: 3,
      colorSlot: 3,
      active: true,
      defaultPrice: 270,
      onHandEggs: 90,
      owedEggs: 210,
    },
  },
}

export const NegativeStock: Story = {
  args: {
    size: {
      id: 'size-medium',
      name: 'Medium',
      sortOrder: 1,
      colorSlot: 1,
      active: true,
      defaultPrice: 215,
      onHandEggs: -45,
      owedEggs: 60,
    },
  },
}

export const ActiveZeroStock: Story = {
  args: {
    size: {
      id: 'size-small',
      name: 'Small',
      sortOrder: 0,
      colorSlot: 0,
      active: true,
      defaultPrice: 195,
      onHandEggs: 0,
      owedEggs: 0,
    },
  },
}

export const ArchivedWithNonZeroStock: Story = {
  args: {
    size: {
      id: 'size-peewee',
      name: 'Peewee',
      sortOrder: 4,
      colorSlot: 4,
      active: false,
      defaultPrice: 175,
      onHandEggs: 30,
      owedEggs: 0,
    },
  },
  play: async ({ canvas, args }) => {
    const btn = canvas.getByRole('button', { name: /Peewee.*Adjust/ })
    await userEvent.click(btn)
    await expect(args.onAdjust).toHaveBeenCalledWith('size-peewee')
  },
}

export const ArchivedWithZeroStock: Story = {
  args: {
    size: {
      id: 'size-peewee',
      name: 'Peewee',
      sortOrder: 4,
      colorSlot: 4,
      active: false,
      defaultPrice: 175,
      onHandEggs: 0,
      owedEggs: 0,
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull()
    await expect(canvas.getByRole('group')).toBeInTheDocument()
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    eggsPerTray: 12,
    size: {
      id: 'size-large',
      name: 'Large',
      sortOrder: 2,
      colorSlot: 2,
      active: true,
      defaultPrice: 240,
      onHandEggs: 125,
      owedEggs: 42,
    },
  },
}
