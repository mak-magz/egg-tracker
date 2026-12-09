import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import type { Order } from '#shared/types/api'
import CloseShortDialog from './CloseShortDialog.vue'
import {
  STORY_CLIENTS,
  createStubOrderMutations,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const oneLineRemainingOrder: Order = {
  id: 'order-close-1',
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
      deliveredEggs: 150,
      remainingEggs: 0,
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

const multiLineRemainingOrder: Order = {
  ...oneLineRemainingOrder,
  id: 'order-close-2',
  orderNumber: 108,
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
}

const meta: Meta<typeof CloseShortDialog> = {
  title: 'Orders/CloseShortDialog',
  component: CloseShortDialog,
  tags: ['autodocs'],
  args: {
    open: false,
    order: oneLineRemainingOrder,
    clientLabel: STORY_CLIENTS[0]!.name,
    onClosedShort: fn(),
    onClosed: fn(),
  },
  render: args => ({
    components: { CloseShortDialog },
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
          label="Close short"
          @click="open = true"
        />
        <CloseShortDialog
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
    await userEvent.click(canvas.getByRole('button', { name: 'Close short' }))
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close short' }))
    await expect(args.onClosedShort).toHaveBeenCalledTimes(1)
  },
}

export const SingleSizeRemainingOpen: Story = {
  args: {
    open: true,
    order: oneLineRemainingOrder,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '460px' } },
  },
}

export const MultipleSizesRemainingOpen: Story = {
  args: {
    open: true,
    order: multiLineRemainingOrder,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '460px' } },
  },
}

export const WithError: Story = {
  args: {
    open: true,
    order: oneLineRemainingOrder,
    mutations: createStubOrderMutations({
      closeShort: async () => ({ ok: false, error: { kind: 'unknown' } }),
    }),
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '460px' } },
  },
  play: async ({ args }) => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close short' }))
    await expect(await within(dialog).findByRole('alert')).toBeVisible()
    await expect(args.onClosedShort).not.toHaveBeenCalled()
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    open: true,
    order: multiLineRemainingOrder,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '460px' } },
  },
}
