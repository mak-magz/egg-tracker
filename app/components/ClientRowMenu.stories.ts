import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { STORY_CLIENTS } from '../../.storybook/story-helpers'
import ClientRowMenu from './ClientRowMenu.vue'

const meta: Meta<typeof ClientRowMenu> = {
  title: 'Clients/ClientRowMenu',
  component: ClientRowMenu,
  tags: ['autodocs'],
  args: {
    client: STORY_CLIENTS[0]!,
    busy: false,
    onEdit: fn(),
    onArchive: fn(),
    onRestore: fn(),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const ActiveClient: Story = {
  play: async ({ canvas, args }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Aling Nena Store' }))
    const menu = await body.findByRole('menu')
    const menuScope = within(menu)
    await waitFor(async () => {
      await expect(menuScope.getByText('Edit')).toBeVisible()
      await expect(menuScope.getByText('Mark inactive')).toBeVisible()
    })
    await userEvent.click(menuScope.getByText('Edit'))
    await expect(args.onEdit).toHaveBeenCalledTimes(1)
  },
}

export const InactiveClient: Story = {
  args: {
    client: STORY_CLIENTS[3]!,
  },
  play: async ({ canvas, args }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Old Corner Sari-Sari' }))
    const menu = await body.findByRole('menu')
    const menuScope = within(menu)
    await waitFor(async () => {
      await expect(menuScope.getByText('Edit')).toBeVisible()
    })
    const markActive = menuScope.getByText('Mark active')
    await expect(markActive).toBeVisible()
    await userEvent.click(markActive)
    await expect(args.onRestore).toHaveBeenCalledTimes(1)
  },
}

export const Busy: Story = {
  args: {
    busy: true,
  },
}
