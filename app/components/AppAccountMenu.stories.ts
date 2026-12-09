import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import {
  STORY_FARM,
  STORY_ME,
  setStorybookFarm,
  setStorybookRoute,
  withStorybookSetup,
} from '../../.storybook/story-helpers'
import AppAccountMenu from './AppAccountMenu.vue'

const meta: Meta<typeof AppAccountMenu> = {
  title: 'Core/AppAccountMenu',
  component: AppAccountMenu,
  tags: ['autodocs'],
  args: {
    farmName: STORY_FARM.name,
    email: STORY_ME.email,
    variant: 'row',
    side: 'top',
    align: 'start',
  },
  decorators: [
    () => ({
      template: '<div class="max-w-xs pt-52 pb-6"><story /></div>',
    }),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Account menu' }))
    const menu = await body.findByRole('menu')
    const menuScope = within(menu)
    await expect(menuScope.getByText('Settings')).toBeInTheDocument()
    await expect(menuScope.getByText(/Dark mode|Light mode/)).toBeInTheDocument()
    await expect(menuScope.getByText('Sign out')).toBeInTheDocument()
    await waitFor(async () => {
      await expect(menuScope.getByText('Settings')).toBeVisible()
    })
  },
}

export const AvatarVariant: Story = {
  args: {
    variant: 'avatar',
    side: 'bottom',
    align: 'end',
  },
}

export const SettingsActive: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookRoute('/farm/settings')),
  ],
  play: async ({ canvas }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Account menu' }))
    const menu = await body.findByRole('menu')
    await waitFor(async () => {
      await expect(within(menu).getByText('Settings')).toBeVisible()
    })
  },
}

export const LocalFreeFarm: Story = {
  args: {
    farmName: 'My Local Farm',
    email: '',
  },
  decorators: [
    withStorybookSetup(() => setStorybookFarm({ tier: 'free', isFree: true })),
  ],
  play: async ({ canvas }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Account menu' }))
    const menu = await body.findByRole('menu')
    const menuScope = within(menu)
    await waitFor(async () => {
      await expect(menuScope.getByText('Settings')).toBeVisible()
      await expect(menuScope.getByText('Sign in / Sync')).toBeVisible()
    })
    await expect(menuScope.queryByText('Sign out')).toBeNull()
  },
}
