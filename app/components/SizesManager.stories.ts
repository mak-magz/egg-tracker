import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent } from 'storybook/test'
import {
  STORY_SIZES,
  setStorybookApiOverride,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'
import SizesManager from './SizesManager.vue'

const meta: Meta<typeof SizesManager> = {
  title: 'Sizes/SizesManager',
  component: SizesManager,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('₱195.00 / tray')).toBeVisible()
    await expect(canvas.getByText('₱270.00 / tray')).toBeVisible()
    await expect(canvas.getByText('Peewee')).toBeVisible()

    await userEvent.click(canvas.getByRole('button', { name: 'Add size' }))
    await expect(canvas.getByLabelText('Size name')).toBeVisible()
  },
}

export const SingleActiveSize: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookFarm({ sizes: [STORY_SIZES[0]!] })),
  ],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('Keep at least one size. Add another before you archive Small.'),
    ).toBeVisible()
  },
}

export const NoArchivedSizes: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookFarm({ sizes: STORY_SIZES.filter(s => s.active) })),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.queryByText('Archived')).toBeNull()
  },
}

export const LoadError: Story = {
  decorators: [
    withStorybookSetup(() => {
      setStorybookFarm({ sizes: [STORY_SIZES[4]!] })
      setStorybookApiOverride((method, path) => {
        if (method === 'GET' && path === '/api/sizes') {
          throw new Error('Network error')
        }
      })
    }),
  ],
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('Couldn\'t load your sizes')).toBeVisible()
  },
}
