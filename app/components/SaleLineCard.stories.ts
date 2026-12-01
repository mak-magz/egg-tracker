import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { QuantityValue } from '~/utils/sale-validation'
import SaleLineCard from './SaleLineCard.vue'

const meta: Meta<typeof SaleLineCard> = {
  title: 'Sales/SaleLineCard',
  component: SaleLineCard,
  tags: ['autodocs'],
  args: {
    'index': 0,
    'sizeName': 'Large',
    'eggsPerTray': 30,
    'currency': 'PHP',
    'colorSlot': 2,
    'onHandEggs': 450,
    'onHandStatus': 'ready',
    'showUsualPriceNote': true,
    'lineTotal': 1440,
    'qty': { trays: 6, loose: 0 },
    'priceRaw': '240',
    'onPrice-edited': fn(),
    'onRemove': fn(),
    'onSize-chosen': fn(),
  },
  render: (args, ctx) => ({
    components: { SaleLineCard },
    setup() {
      const idPrefix = args.idPrefix ?? ctx.id
      const qty = ref<QuantityValue>({ ...args.qty })
      const priceRaw = ref(args.priceRaw)
      watch(() => args.qty, (v) => {
        qty.value = { ...v }
      })
      watch(() => args.priceRaw, (v) => {
        priceRaw.value = v
      })
      return { args, idPrefix, qty, priceRaw }
    },
    template: `
      <div class="max-w-md">
        <SaleLineCard
          v-bind="args"
          :id-prefix="idPrefix"
          v-model:qty="qty"
          v-model:price-raw="priceRaw"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Active: Story = {
  play: async ({ canvas, args }) => {
    const priceInput = canvas.getByLabelText('Large Price per tray')
    await userEvent.clear(priceInput)
    await userEvent.type(priceInput, '250')
    await expect(args['onPrice-edited']).toHaveBeenCalled()
  },
}

export const Empty: Story = {
  args: {
    qty: { trays: null, loose: null },
    lineTotal: null,
  },
}

export const StockShortfall: Story = {
  args: {
    sizeName: 'Jumbo',
    colorSlot: 3,
    onHandEggs: 90,
    qty: { trays: 5, loose: 0 },
    priceRaw: '270',
    lineTotal: 1350,
  },
}

export const StockLoading: Story = {
  args: {
    onHandEggs: null,
    onHandStatus: 'loading',
  },
}

export const StockError: Story = {
  args: {
    onHandEggs: null,
    onHandStatus: 'error',
  },
}

export const DozenCartonAndUsd: Story = {
  args: {
    eggsPerTray: 12,
    currency: 'USD',
    onHandEggs: 120,
    qty: { trays: 6, loose: 0 },
    priceRaw: '4.50',
    lineTotal: 27,
  },
}

export const LockedOrderLine: Story = {
  args: {
    hideOnHand: true,
    lockedLabel: 'Large, at least 6 trays delivered',
    minEggs: 180,
    minNote: 'At least 6 trays delivered',
    priceNote: 'Price changes only affect future deliveries.',
    showUsualPriceNote: false,
  },
}

export const ArchivedWithErrors: Story = {
  args: {
    sizeName: 'Peewee',
    archived: true,
    colorSlot: 4,
    quantityError: 'Enter at least 1 egg.',
    priceError: 'Enter a price above 0.',
    lineTotal: null,
    qty: { trays: 0, loose: 0 },
    priceRaw: '0',
    showUsualPriceNote: false,
  },
}
