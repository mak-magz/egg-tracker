import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { STORY_CLIENTS } from '../../.storybook/story-helpers'
import ClientFormOverlay from './ClientFormOverlay.vue'

const meta: Meta<typeof ClientFormOverlay> = {
  title: 'Clients/ClientFormOverlay',
  component: ClientFormOverlay,
  tags: ['autodocs'],
  args: {
    'open': false,
    'mode': 'add',
    'onSaved': fn(),
    'onChanged-elsewhere': fn(),
    'onClosed': fn(),
  },
  render: args => ({
    components: { ClientFormOverlay },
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
          :label="args.mode === 'edit' ? 'Edit client' : 'Add client'"
          @click="open = true"
        />
        <ClientFormOverlay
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
    await userEvent.click(canvas.getByRole('button', { name: 'Add client' }))
    const dialog = await body.findByRole('dialog')
    const dialogScope = within(dialog)
    await userEvent.type(dialogScope.getByLabelText('Name'), 'Lola Rosa Store')
    await userEvent.click(dialogScope.getByRole('button', { name: 'Cancel' }))
    const discardHeading = await body.findByText('Discard this entry?')
    await waitFor(async () => {
      await expect(discardHeading).toBeVisible()
    })
    await userEvent.click(body.getByRole('button', { name: 'Discard' }))
    await waitFor(async () => {
      await expect(args.onClosed).toHaveBeenCalledTimes(1)
    })
  },
}

export const AddOpen: Story = {
  args: {
    open: true,
    mode: 'add',
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '560px',
      },
    },
  },
}

export const EditOpen: Story = {
  args: {
    open: true,
    mode: 'edit',
    client: STORY_CLIENTS[0]!,
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '560px',
      },
    },
  },
  play: async ({ args }) => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await expect(args.onSaved).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'unchanged',
      client: STORY_CLIENTS[0]!,
    }))
  },
}
