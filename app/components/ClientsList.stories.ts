import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import {
  STORY_CLIENTS,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'
import ClientsList from './ClientsList.vue'

const meta: Meta<typeof ClientsList> = {
  title: 'Clients/ClientsList',
  component: ClientsList,
  tags: ['autodocs'],
  args: {
    clients: STORY_CLIENTS,
    loading: false,
    highlightedId: null,
    busyIds: [],
    onEdit: fn(),
    onArchive: fn(),
    onRestore: fn(),
  },
  render: args => ({
    components: { ClientsList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-3xl">
        <ClientsList v-bind="args" />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Edit Aling Nena Store' }))
    await expect(args.onEdit).toHaveBeenCalledWith(STORY_CLIENTS[0])
  },
}

export const MobileCards: Story = {
  render: args => ({
    components: { ClientsList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-sm">
        <ClientsList v-bind="args" />
      </div>
    `,
  }),
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText('Default: ₱235.00 / tray')).toBeVisible()
    await expect(canvas.getByText('No default price')).toBeVisible()

    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Aling Nena Store' }))
    const menu = await body.findByRole('menu')
    await userEvent.click(within(menu).getByText('Mark inactive'))
    await expect(args.onArchive).toHaveBeenCalledWith(STORY_CLIENTS[0])
  },
}

export const UsdCurrency: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookFarm({ currency: 'USD' })),
  ],
  render: args => ({
    components: { ClientsList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-sm">
        <ClientsList v-bind="args" />
      </div>
    `,
  }),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Default: $235.00 / tray')).toBeVisible()
  },
}

export const HighlightedAndBusy: Story = {
  args: {
    highlightedId: STORY_CLIENTS[0]!.id,
    busyIds: [STORY_CLIENTS[1]!.id],
  },
}

export const Loading: Story = {
  args: {
    clients: [],
    loading: true,
  },
}

export const Empty: Story = {
  args: {
    clients: [],
  },
  render: args => ({
    components: { ClientsList },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-3xl">
        <ClientsList v-bind="args">
          <template #empty>
            <div class="p-8 text-center text-sm text-muted">
              No clients match your search.
            </div>
          </template>
        </ClientsList>
      </div>
    `,
  }),
}
