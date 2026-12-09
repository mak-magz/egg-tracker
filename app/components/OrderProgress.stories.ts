import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import OrderProgress from './OrderProgress.vue'
import { setStorybookFarm, withStorybookSetup } from '../../.storybook/story-helpers'

const meta: Meta<typeof OrderProgress> = {
  title: 'Orders/OrderProgress',
  component: OrderProgress,
  tags: ['autodocs'],
  args: {
    line: {
      sizeId: 'size-large',
      orderedEggs: 300,
      deliveredEggs: 180,
    },
    compact: false,
    hideName: false,
  },
  render: args => ({
    components: { OrderProgress },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-sm">
        <OrderProgress v-bind="args" />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Partial: Story = {}

export const ZeroDelivered: Story = {
  args: {
    line: {
      sizeId: 'size-jumbo',
      orderedEggs: 240,
      deliveredEggs: 0,
    },
  },
}

export const Complete: Story = {
  args: {
    line: {
      sizeId: 'size-medium',
      orderedEggs: 150,
      deliveredEggs: 150,
    },
  },
}

export const LooseEggsWrapping: Story = {
  args: {
    line: {
      sizeId: 'size-large',
      orderedEggs: 360,
      deliveredEggs: 245,
    },
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    line: {
      sizeId: 'size-large',
      orderedEggs: 120,
      deliveredEggs: 75,
    },
  },
}

export const Compact: Story = {
  args: {
    compact: true,
  },
}

export const HideName: Story = {
  args: {
    hideName: true,
  },
}
