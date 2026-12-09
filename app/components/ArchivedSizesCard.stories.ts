import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { FarmSize } from '#shared/types/api'
import { STORY_SIZES } from '../../.storybook/story-helpers'
import ArchivedSizesCard from './ArchivedSizesCard.vue'

const archivedSizes = STORY_SIZES.filter(s => !s.active)
const multipleArchivedSizes: FarmSize[] = [
  ...archivedSizes,
  { id: 'size-pullet', name: 'Pullet', sortOrder: 5, colorSlot: 5, active: false, defaultPrice: 155 },
]

const meta: Meta<typeof ArchivedSizesCard> = {
  title: 'Sizes/ArchivedSizesCard',
  component: ArchivedSizesCard,
  tags: ['autodocs'],
  args: {
    sizes: archivedSizes,
    pending: null,
    highlightedId: null,
    onRestore: fn(),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Restore Peewee' }))
    await expect(args.onRestore).toHaveBeenCalledWith('size-peewee')
  },
}

export const Restoring: Story = {
  args: {
    pending: { action: 'restore', sizeId: 'size-peewee' },
  },
}

export const RestoringOneOfMultiple: Story = {
  args: {
    sizes: multipleArchivedSizes,
    pending: { action: 'restore', sizeId: 'size-peewee' },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Restore Peewee' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Restore Pullet' })).toBeDisabled()
  },
}

export const Highlighted: Story = {
  args: {
    highlightedId: 'size-peewee',
  },
}
