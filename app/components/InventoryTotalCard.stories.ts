import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import InventoryTotalCard from './InventoryTotalCard.vue'
import { setStorybookFarm, withStorybookSetup } from '../../.storybook/story-helpers'

const meta: Meta<typeof InventoryTotalCard> = {
  title: 'Inventory/InventoryTotalCard',
  component: InventoryTotalCard,
  tags: ['autodocs'],
  args: {
    onHandEggs: 1200,
    owedEggs: 360,
    eggsPerTray: 30,
  },
  decorators: [
    () => ({
      template: '<div class="max-w-md"><story /></div>',
    }),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const InStock: Story = {}

export const NothingOwed: Story = {
  args: {
    onHandEggs: 945,
    owedEggs: 0,
  },
}

export const ShortOnOrders: Story = {
  args: {
    onHandEggs: 300,
    owedEggs: 510,
  },
}

export const NegativeTotalStock: Story = {
  args: {
    onHandEggs: -45,
    owedEggs: 60,
  },
}

export const ZeroStock: Story = {
  args: {
    onHandEggs: 0,
    owedEggs: 0,
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    onHandEggs: 185,
    owedEggs: 42,
    eggsPerTray: 12,
  },
}
