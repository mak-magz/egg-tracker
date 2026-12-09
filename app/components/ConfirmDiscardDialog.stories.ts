import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import ConfirmDiscardDialog from './ConfirmDiscardDialog.vue'

const meta: Meta<typeof ConfirmDiscardDialog> = {
  title: 'Dialogs/ConfirmDiscardDialog',
  component: ConfirmDiscardDialog,
  tags: ['autodocs'],
  args: {
    open: false,
    title: 'Discard your changes?',
    body: 'Anything you typed will be lost.',
    onDiscard: fn(),
  },
  render: args => ({
    components: { ConfirmDiscardDialog },
    setup() {
      const open = ref(args.open)
      watch(() => args.open, (v) => {
        open.value = v
      })
      return { args, open }
    },
    template: `
      <div>
        <UButton
          color="neutral"
          variant="outline"
          label="Open discard dialog"
          @click="open = true"
        />
        <ConfirmDiscardDialog
          v-bind="args"
          v-model:open="open"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Open discard dialog' }))
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep editing' }))
    await expect(args.onDiscard).not.toHaveBeenCalled()
    await waitFor(async () => {
      await expect(body.queryByRole('dialog')).toBeNull()
    })

    await userEvent.click(canvas.getByRole('button', { name: 'Open discard dialog' }))
    const dialog2 = await body.findByRole('dialog')
    await userEvent.click(within(dialog2).getByRole('button', { name: 'Discard' }))
    await expect(args.onDiscard).toHaveBeenCalledTimes(1)
  },
}

export const Open: Story = {
  args: {
    open: true,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '420px' } },
  },
}
