import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import ClientStatusBadge from './ClientStatusBadge.vue'

const meta: Meta<typeof ClientStatusBadge> = {
  title: 'Clients/ClientStatusBadge',
  component: ClientStatusBadge,
  tags: ['autodocs'],
  args: {
    active: true,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Active: Story = {
  args: { active: true },
}

export const Inactive: Story = {
  args: { active: false },
}
