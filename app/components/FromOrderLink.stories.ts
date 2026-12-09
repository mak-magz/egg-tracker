import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import FromOrderLink from './FromOrderLink.vue'

const meta: Meta<typeof FromOrderLink> = {
  title: 'Orders/FromOrderLink',
  component: FromOrderLink,
  tags: ['autodocs'],
  args: {
    orderNumber: 104,
    onOpen: fn(),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Open order #104' }))
    await expect(args.onOpen).toHaveBeenCalledTimes(1)
  },
}

export const LargeNumber: Story = {
  args: {
    orderNumber: 1204,
  },
}
