import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import type { Order } from '#shared/types/api'
import DeliverOrderDialog from './DeliverOrderDialog.vue'
import {
  STORY_CLIENTS,
  createStubOrderMutations,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const sampleOrder: Order = {
  id: 'order-deliver-1',
  orderNumber: 104,
  clientId: STORY_CLIENTS[0]!.id,
  orderDate: '2026-11-29',
  wantedBy: '2026-12-02',
  status: 'partially_fulfilled',
  closedShortAt: null,
  cancelledAt: null,
  convertedFromSaleNumber: null,
  lines: [
    {
      sizeId: 'size-large',
      orderedEggs: 300,
      deliveredEggs: 180,
      remainingEggs: 120,
      droppedEggs: 0,
      pricePerTray: 240,
      lineTotal: 2400,
    },
    {
      sizeId: 'size-medium',
      orderedEggs: 150,
      deliveredEggs: 60,
      remainingEggs: 90,
      droppedEggs: 0,
      pricePerTray: 215,
      lineTotal: 1075,
    },
  ],
  orderTotal: 3475,
  deliveryCount: 1,
  voidedDeliveryCount: 0,
  version: 2,
}

const shortStockOrder: Order = {
  ...sampleOrder,
  id: 'order-deliver-2',
  orderNumber: 105,
  clientId: STORY_CLIENTS[1]!.id,
  status: 'ready',
  deliveryCount: 0,
  lines: [
    {
      sizeId: 'size-jumbo',
      orderedEggs: 300,
      deliveredEggs: 0,
      remainingEggs: 300,
      droppedEggs: 0,
      pricePerTray: 270,
      lineTotal: 2700,
    },
  ],
  orderTotal: 2700,
}

const archivedAndInactiveOrder: Order = {
  ...sampleOrder,
  id: 'order-deliver-3',
  orderNumber: 106,
  clientId: STORY_CLIENTS[3]!.id,
  status: 'ready',
  deliveryCount: 0,
  lines: [
    {
      sizeId: 'size-peewee',
      orderedEggs: 90,
      deliveredEggs: 0,
      remainingEggs: 90,
      droppedEggs: 0,
      pricePerTray: 170,
      lineTotal: 510,
    },
  ],
  orderTotal: 510,
}

const meta: Meta<typeof DeliverOrderDialog> = {
  title: 'Orders/DeliverOrderDialog',
  component: DeliverOrderDialog,
  tags: ['autodocs'],
  args: {
    open: false,
    order: sampleOrder,
    today: '2026-12-01',
    onDelivered: fn(),
    onClosed: fn(),
  },
  render: args => ({
    components: { DeliverOrderDialog },
    setup() {
      const mutations = args.mutations ?? createStubOrderMutations()
      const open = ref(args.open)
      watch(() => args.open, (v) => {
        open.value = v
      })
      return { args, mutations, open }
    },
    template: `
      <div>
        <UButton
          label="Deliver order"
          @click="open = true"
        />
        <DeliverOrderDialog
          v-bind="args"
          v-model:open="open"
          :mutations="mutations"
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
    await userEvent.click(canvas.getByRole('button', { name: 'Deliver order' }))
    const dialog = await body.findByRole('dialog')
    const fieldsets = within(dialog).getAllByRole('group')
    await expect(fieldsets.length).toBeGreaterThanOrEqual(2)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deliver' }))
    await expect(args.onDelivered).toHaveBeenCalledTimes(1)
  },
}

export const Open: Story = {
  args: {
    open: true,
    order: sampleOrder,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '620px' } },
  },
  play: async () => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    const fieldsets = within(dialog).getAllByRole('group')
    await expect(fieldsets.length).toBeGreaterThanOrEqual(2)
  },
}

export const WithStockShortfallOpen: Story = {
  args: {
    open: true,
    order: shortStockOrder,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '620px' } },
  },
  play: async () => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    await waitFor(async () => {
      await expect(within(dialog).getByText('Not enough on hand:')).toBeVisible()
      await expect(within(dialog).getByRole('button', { name: 'Deliver anyway' })).toBeVisible()
    })
  },
}

export const WithArchivedSizeAndInactiveClient: Story = {
  args: {
    open: true,
    order: archivedAndInactiveOrder,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '620px' } },
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    open: true,
    order: sampleOrder,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '620px' } },
  },
}
