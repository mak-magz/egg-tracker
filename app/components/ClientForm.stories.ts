import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import {
  STORY_CLIENTS,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'
import ClientForm from './ClientForm.vue'

const meta: Meta<typeof ClientForm> = {
  title: 'Clients/ClientForm',
  component: ClientForm,
  tags: ['autodocs'],
  args: {
    'mode': 'add',
    'onSaved': fn(),
    'onCancel': fn(),
    'onChanged-elsewhere': fn(),
  },
  render: args => ({
    components: { ClientForm },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-md rounded-2xl border border-default bg-default overflow-hidden">
        <ClientForm
          :key="\`\${args.mode}-\${args.client?.id ?? 'new'}-\${args.initialName ?? ''}\`"
          v-bind="args"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Add: Story = {
  args: {
    mode: 'add',
  },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(await canvas.findByText('Enter a name.')).toBeVisible()
    await expect(args.onSaved).not.toHaveBeenCalled()

    const nameInput = canvas.getByLabelText('Name')
    await userEvent.type(nameInput, 'Aling Nena Store')
    await userEvent.tab()
    await expect(await canvas.findByText('You already have a client called Aling Nena Store.')).toBeVisible()

    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }))
    await expect(args.onCancel).toHaveBeenCalledTimes(1)
  },
}

export const AddWithInitialName: Story = {
  args: {
    mode: 'add',
    initialName: 'Tindahan ni Maria',
  },
}

export const EditActive: Story = {
  args: {
    mode: 'edit',
    client: STORY_CLIENTS[0]!,
  },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(args.onSaved).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'unchanged',
      client: STORY_CLIENTS[0]!,
    }))
  },
}

export const EditInactive: Story = {
  args: {
    mode: 'edit',
    client: STORY_CLIENTS[3]!,
  },
}

export const InactiveDuplicateMatch: Story = {
  args: {
    mode: 'add',
  },
  play: async ({ canvas, args }) => {
    const nameInput = canvas.getByLabelText('Name')
    await userEvent.type(nameInput, 'Old Corner Sari-Sari')
    await userEvent.tab()
    const restoreBtn = await canvas.findByRole('button', { name: 'Mark Old Corner Sari-Sari active' })
    await expect(restoreBtn).toBeVisible()
    await userEvent.click(restoreBtn)
    await expect(args.onSaved).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'activated',
    }))
  },
}

export const UsdCurrency: Story = {
  args: {
    mode: 'add',
  },
  decorators: [
    withStorybookSetup(() => setStorybookFarm({ currency: 'USD' })),
  ],
}
