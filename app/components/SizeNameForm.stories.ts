import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import {
  STORY_SIZES,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'
import SizeNameForm from './SizeNameForm.vue'

const meta: Meta<typeof SizeNameForm> = {
  title: 'Sizes/SizeNameForm',
  component: SizeNameForm,
  tags: ['autodocs'],
  args: {
    mode: 'add',
    sizes: STORY_SIZES,
    saving: false,
    error: null,
    serverName: null,
    restoring: false,
    disabled: false,
    onSubmit: fn(),
    onCancel: fn(),
    onRestore: fn(),
  },
  decorators: [
    () => ({
      template: '<div class="max-w-lg"><story /></div>',
    }),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const AddMode: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add' }))
    await expect(await canvas.findByText('Enter a size name.')).toBeVisible()
    await expect(args.onSubmit).not.toHaveBeenCalled()

    const nameInput = canvas.getByLabelText('Size name')
    await userEvent.type(nameInput, 'Peewee')
    await userEvent.tab()
    const restoreBtn = await canvas.findByRole('button', { name: 'Restore Peewee' })
    await expect(restoreBtn).toBeVisible()
    await userEvent.click(restoreBtn)
    await expect(args.onRestore).toHaveBeenCalledWith('size-peewee')
  },
}

export const EditMode: Story = {
  args: {
    mode: 'edit',
    selfId: 'size-large',
    initialName: 'Large',
    initialPrice: 240,
  },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }))
    await expect(args.onCancel).toHaveBeenCalledTimes(1)
  },
}

export const UsdCurrency: Story = {
  args: {
    mode: 'add',
  },
  decorators: [
    withStorybookSetup(() => setStorybookFarm({ currency: 'USD' })),
  ],
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText('$')).toBeVisible()
    await userEvent.type(canvas.getByLabelText('Size name'), 'Pullet')
    await userEvent.type(canvas.getByLabelText(/Default price per tray/), '210')
    await userEvent.click(canvas.getByRole('button', { name: 'Add' }))
    await expect(args.onSubmit).toHaveBeenCalledWith('Pullet', 210)
  },
}

export const Saving: Story = {
  args: {
    mode: 'edit',
    selfId: 'size-large',
    initialName: 'Extra Large',
    initialPrice: 255,
    saving: true,
  },
}

export const WithNetworkError: Story = {
  args: {
    mode: 'add',
    initialName: 'Pullet',
    error: 'Could not save right now. Check your connection and try again.',
  },
}

export const WithArchivedConflict: Story = {
  args: {
    mode: 'add',
    initialName: 'Peewee',
    serverName: {
      message: 'Peewee is archived. Restore it instead.',
      existing: {
        id: 'size-peewee',
        name: 'Peewee',
        archived: true,
      },
    },
  },
}
