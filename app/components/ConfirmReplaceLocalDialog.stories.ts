import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import ConfirmReplaceLocalDialog from './ConfirmReplaceLocalDialog.vue'
import {
  setStorybookReplaceGuard,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const meta: Meta<typeof ConfirmReplaceLocalDialog> = {
  title: 'Sync/ConfirmReplaceLocalDialog',
  component: ConfirmReplaceLocalDialog,
  tags: ['autodocs'],
  render: () => ({
    components: { ConfirmReplaceLocalDialog },
    setup() {
      function openDialog() {
        setStorybookReplaceGuard({ open: true })
      }
      return { openDialog }
    },
    template: `
      <div>
        <UButton
          color="warning"
          variant="soft"
          icon="i-lucide-alert-triangle"
          label="Open Replace Local Dialog"
          @click="openDialog"
        />
        <ConfirmReplaceLocalDialog />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Open: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookReplaceGuard({ open: true })),
  ],
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '520px',
      },
    },
  },
  play: async () => {
    const body = within(document.body)
    const backupBtn = await body.findByRole('button', { name: 'Download Backup (JSON)' })
    await userEvent.click(backupBtn)
    await expect(await body.findByRole('button', { name: 'Backup downloaded (Download again)' })).toBeInTheDocument()
  },
}

export const Confirming: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookReplaceGuard({
      open: true,
      confirming: true,
    })),
  ],
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '520px',
      },
    },
  },
}

export const WithError: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookReplaceGuard({
      open: true,
      errorMessage: 'Failed to load cloud farm data. Please check your connection and try again.',
    })),
  ],
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '520px',
      },
    },
  },
}
