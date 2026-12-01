import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import { STORY_SIZES } from '../../.storybook/story-helpers'
import SizeNameForm from './SizeNameForm.vue'
import SizeRow from './SizeRow.vue'

const largeSize = STORY_SIZES[2]!

const meta: Meta<typeof SizeRow> = {
  title: 'Sizes/SizeRow',
  component: SizeRow,
  tags: ['autodocs'],
  args: {
    size: largeSize,
    first: false,
    last: false,
    canArchive: true,
    busy: false,
    moving: null,
    highlighted: false,
    renaming: false,
    onEdit: fn(),
    onMove: fn(),
    onArchive: fn(),
  },
  render: args => ({
    components: { SizeRow },
    setup() {
      return { args }
    },
    template: `
      <ul role="list" class="max-w-xl">
        <SizeRow v-bind="args" />
      </ul>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Edit Large' }))
    await expect(args.onEdit).toHaveBeenCalledTimes(1)

    await userEvent.click(canvas.getByRole('button', { name: 'Move Large up' }))
    await expect(args.onMove).toHaveBeenCalledWith('up')

    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Large' }))
    const menu = await body.findByRole('menu')
    await userEvent.click(within(menu).getByText('Archive'))
    await expect(args.onArchive).toHaveBeenCalledTimes(1)
  },
}

export const FirstRow: Story = {
  args: {
    size: STORY_SIZES[0]!,
    first: true,
  },
}

export const LastRow: Story = {
  args: {
    size: STORY_SIZES[3]!,
    last: true,
  },
}

export const LastActiveSizeCannotArchive: Story = {
  args: {
    size: STORY_SIZES[0]!,
    first: true,
    last: true,
    canArchive: false,
  },
}

export const NoDefaultPrice: Story = {
  args: {
    size: {
      ...largeSize,
      defaultPrice: null,
    },
  },
}

export const MovingUp: Story = {
  args: {
    busy: true,
    moving: 'up',
  },
}

export const MovingDown: Story = {
  args: {
    busy: true,
    moving: 'down',
  },
}

export const Busy: Story = {
  args: {
    busy: true,
  },
}

export const Highlighted: Story = {
  args: {
    highlighted: true,
  },
}

export const RenamingSlot: Story = {
  args: {
    renaming: true,
  },
  render: args => ({
    components: { SizeRow, SizeNameForm },
    setup() {
      return { args, sizes: STORY_SIZES }
    },
    template: `
      <ul role="list" class="max-w-xl">
        <SizeRow v-bind="args">
          <template #form>
            <SizeNameForm
              mode="edit"
              :sizes="sizes"
              :self-id="args.size.id"
              :initial-name="args.size.name"
              :initial-price="args.size.defaultPrice"
            />
          </template>
        </SizeRow>
      </ul>
    `,
  }),
}
