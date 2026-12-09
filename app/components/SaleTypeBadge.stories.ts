import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import SaleTypeBadge from './SaleTypeBadge.vue'

const meta: Meta<typeof SaleTypeBadge> = {
  title: 'Sales/SaleTypeBadge',
  component: SaleTypeBadge,
  tags: ['autodocs'],
  args: {
    type: 'delivery',
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Delivery: Story = {
  args: { type: 'delivery' },
}

export const OnSite: Story = {
  args: { type: 'on_site' },
}
