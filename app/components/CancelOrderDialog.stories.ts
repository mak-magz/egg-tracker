import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import type { Order } from '#shared/types/api'
import CancelOrderDialog from './CancelOrderDialog.vue'
import { STORY_CLIENTS, createStubOrderMutations } from '../../.storybook/story-helpers'

const sampleOrder: Order = {
  id: 'order-cancel-1',
  orderNumber: 105,
  clientId: STORY_CLIENTS[1]!.id,
  orderDate: '2026-11-30',
  wantedBy: '2026-12-01',
  status: 'ready',
  closedShortAt: null,
  cancelledAt: null,
  convertedFromSaleNumber: null,
  lines: [
    {
      sizeId: 'size-jumbo',
      orderedEggs: 240,
      deliveredEggs: 0,
      remainingEggs: 240,
      droppedEggs: 0,
      pricePerTray: 270,
      lineTotal: 2160,
    },
  ],
  orderTotal: 2160,
  deliveryCount: 0,
  voidedDeliveryCount: 0,
  version: 1,
}

const meta: Meta<typeof CancelOrderDialog> = {
  title: 'Orders/CancelOrderDialog',
  component: CancelOrderDialog,
  tags: ['autodocs'],
  args: {
    open: false,
    order: sampleOrder,
    clientLabel: STORY_CLIENTS[1]!.name,
    onCancelled: fn(),
    onClosed: fn(),
  },
  render: args => ({
    components: { CancelOrderDialog },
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
          color="error"
          variant="outline"
          label="Cancel order"
          @click="open = true"
        />
        <CancelOrderDialog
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
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel order' }))
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    await expect(args.onCancelled).toHaveBeenCalledTimes(1)
  },
}

export const Open: Story = {
  args: {
    open: true,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '440px' } },
  },
}

export const Busy: Story = {
  args: {
    open: true,
    mutations: createStubOrderMutations({
      pendingIds: [sampleOrder.id],
    }),
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '440px' } },
  },
}

export const WithError: Story = {
  args: {
    open: true,
    mutations: createStubOrderMutations({
      cancel: async () => ({ ok: false, error: { kind: 'unknown' } }),
    }),
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '440px' } },
  },
  play: async ({ args }) => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    await expect(await within(dialog).findByRole('alert')).toBeVisible()
    await expect(args.onCancelled).not.toHaveBeenCalled()
  },
}
