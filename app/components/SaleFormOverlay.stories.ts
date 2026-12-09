import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import type { Sale } from '#shared/types/api'
import SaleFormOverlay from './SaleFormOverlay.vue'
import { STORY_CLIENTS } from '../../.storybook/story-helpers'

const sampleSale: Sale = {
  id: 'sale-2',
  saleNumber: 209,
  type: 'delivery',
  clientId: STORY_CLIENTS[0]!.id,
  saleDate: '2026-11-30',
  orderId: null,
  orderNumber: null,
  lines: [
    { sizeId: 'size-large', eggs: 180, pricePerTray: 240, lineTotal: 1440 },
  ],
  saleTotal: 1440,
  version: 1,
  voidedAt: null,
}

const meta: Meta<typeof SaleFormOverlay> = {
  title: 'Sales/SaleFormOverlay',
  component: SaleFormOverlay,
  tags: ['autodocs'],
  args: {
    'open': false,
    'mode': 'add',
    'today': '2026-12-01',
    'onSaved': fn(),
    'onChanged-elsewhere': fn(),
    'onClosed': fn(),
  },
  render: args => ({
    components: { SaleFormOverlay },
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
          :label="args.mode === 'edit' ? 'Edit sale' : 'Log sale'"
          @click="open = true"
        />
        <SaleFormOverlay
          v-bind="args"
          v-model:open="open"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const AddOpen: Story = {
  args: {
    open: true,
    mode: 'add',
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
  play: async () => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Increase Small trays' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    const discardHeading = await body.findByText('Discard this entry?')
    await waitFor(async () => {
      await expect(discardHeading).toBeVisible()
    })
  },
}

export const EditOpen: Story = {
  args: {
    open: true,
    mode: 'edit',
    sale: sampleSale,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '680px' } },
  },
}
