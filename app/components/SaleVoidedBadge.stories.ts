import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import SaleVoidedBadge from './SaleVoidedBadge.vue'

const meta: Meta<typeof SaleVoidedBadge> = {
  title: 'Sales/SaleVoidedBadge',
  component: SaleVoidedBadge,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
