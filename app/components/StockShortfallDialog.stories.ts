import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import StockShortfallDialog from './StockShortfallDialog.vue'

const meta: Meta<typeof StockShortfallDialog> = {
  title: 'Dialogs/StockShortfallDialog',
  component: StockShortfallDialog,
  tags: ['autodocs'],
  args: {
    'open': false,
    'verb': 'selling',
    'lines': [
      { name: 'Large', onHandText: '4 trays', neededText: '8 trays' },
      { name: 'Jumbo', onHandText: '1 tray + 15 eggs', neededText: '3 trays' },
    ],
    'onRecord-anyway': fn(),
  },
  render: args => ({
    components: { StockShortfallDialog },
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
          color="warning"
          variant="outline"
          label="Open stock shortfall dialog"
          @click="open = true"
        />
        <StockShortfallDialog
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
    await userEvent.click(canvas.getByRole('button', { name: 'Open stock shortfall dialog' }))
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record anyway' }))
    await expect(args['onRecord-anyway']).toHaveBeenCalledTimes(1)
  },
}

export const SellingOpen: Story = {
  args: {
    open: true,
    verb: 'selling',
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '440px' } },
  },
}

export const DeliveringOpen: Story = {
  args: {
    open: true,
    verb: 'delivering',
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '440px' } },
  },
}

export const AddingOpen: Story = {
  args: {
    open: true,
    verb: 'adding',
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '440px' } },
  },
}
