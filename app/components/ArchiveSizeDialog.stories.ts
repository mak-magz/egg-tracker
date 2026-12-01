import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import ArchiveSizeDialog from './ArchiveSizeDialog.vue'

const meta: Meta<typeof ArchiveSizeDialog> = {
  title: 'Sizes/ArchiveSizeDialog',
  component: ArchiveSizeDialog,
  tags: ['autodocs'],
  args: {
    open: false,
    name: 'Jumbo',
    saving: false,
    error: null,
    onConfirm: fn(),
  },
  render: args => ({
    components: { ArchiveSizeDialog },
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
          icon="i-lucide-archive"
          label="Archive Size"
          @click="open = true"
        />
        <ArchiveSizeDialog
          v-model:open="open"
          :name="args.name"
          :saving="args.saving"
          :error="args.error"
          @confirm="args.onConfirm"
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
    await userEvent.click(canvas.getByRole('button', { name: 'Archive Size' }))
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }))
    await expect(args.onConfirm).toHaveBeenCalledTimes(1)
  },
}

export const Open: Story = {
  args: {
    open: true,
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '440px',
      },
    },
  },
}

export const Saving: Story = {
  args: {
    open: true,
    saving: true,
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '440px',
      },
    },
  },
}

export const WithError: Story = {
  args: {
    open: true,
    error: 'Could not archive Jumbo. Please try again.',
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '440px',
      },
    },
  },
}
