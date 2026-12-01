import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import type { Sale } from '#shared/types/api'
import SaleDetail from './SaleDetail.vue'
import {
  STORY_CLIENTS,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const deliveryFromOrderSale: Sale = {
  id: 'sale-1',
  saleNumber: 208,
  type: 'delivery',
  clientId: STORY_CLIENTS[0]!.id,
  saleDate: '2026-11-30',
  orderId: 'order-1',
  orderNumber: 104,
  lines: [
    { sizeId: 'size-large', eggs: 180, pricePerTray: 240, lineTotal: 1440 },
    { sizeId: 'size-medium', eggs: 150, pricePerTray: 215, lineTotal: 1075 },
  ],
  saleTotal: 2515,
  version: 1,
  voidedAt: null,
}

const walkInOnSiteSale: Sale = {
  id: 'sale-2',
  saleNumber: 209,
  type: 'on_site',
  clientId: null,
  saleDate: '2026-11-30',
  orderId: null,
  orderNumber: null,
  lines: [
    { sizeId: 'size-small', eggs: 60, pricePerTray: 195, lineTotal: 390 },
  ],
  saleTotal: 390,
  version: 1,
  voidedAt: null,
}

const voidedSale: Sale = {
  ...deliveryFromOrderSale,
  id: 'sale-3',
  saleNumber: 205,
  voidedAt: '2026-11-30',
}

const archivedAndInactiveSale: Sale = {
  id: 'sale-archived-inactive',
  saleNumber: 204,
  type: 'delivery',
  clientId: STORY_CLIENTS[3]!.id,
  saleDate: '2026-11-28',
  orderId: null,
  orderNumber: null,
  lines: [
    { sizeId: 'size-peewee', eggs: 90, pricePerTray: 170, lineTotal: 510 },
  ],
  saleTotal: 510,
  version: 1,
  voidedAt: null,
}

const meta: Meta<typeof SaleDetail> = {
  title: 'Sales/SaleDetail',
  component: SaleDetail,
  tags: ['autodocs'],
  args: {
    'open': false,
    'sale': deliveryFromOrderSale,
    'today': '2026-12-01',
    'readonly': false,
    'onEdit': fn(),
    'onVoid': fn(),
    'onOpen-order': fn(),
    'onOpen-elsewhere': fn(),
  },
  render: args => ({
    components: { SaleDetail },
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
          label="Open sale detail"
          @click="open = true"
        />
        <SaleDetail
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

export const DeliveryFromOrderOpen: Story = {
  args: {
    open: true,
    sale: deliveryFromOrderSale,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '640px' } },
  },
  play: async ({ args }) => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Open order #104' }))
    await expect(args['onOpen-order']).toHaveBeenCalledWith(deliveryFromOrderSale)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Edit' }))
    await expect(args.onEdit).toHaveBeenCalledWith(deliveryFromOrderSale)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Void sale' }))
    await expect(args.onVoid).toHaveBeenCalledWith(deliveryFromOrderSale)
  },
}

export const WalkInOnSiteOpen: Story = {
  args: {
    open: true,
    sale: walkInOnSiteSale,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '640px' } },
  },
}

export const VoidedOpen: Story = {
  args: {
    open: true,
    sale: voidedSale,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '640px' } },
  },
}

export const WithArchivedSizeAndInactiveClient: Story = {
  args: {
    open: true,
    sale: archivedAndInactiveSale,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '640px' } },
  },
}

export const DozenCartonAndUsd: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ currency: 'USD', eggsPerTray: 12 }))],
  args: {
    open: true,
    sale: deliveryFromOrderSale,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '640px' } },
  },
}

export const ReadonlyFromOrdersOpen: Story = {
  args: {
    open: true,
    sale: deliveryFromOrderSale,
    readonly: true,
  },
  parameters: {
    docs: { story: { inline: false, iframeHeight: '640px' } },
  },
}
