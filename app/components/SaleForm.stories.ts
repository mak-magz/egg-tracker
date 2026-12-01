import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import type { Sale } from '#shared/types/api'
import SaleForm from './SaleForm.vue'
import {
  STORY_CLIENTS,
  STORY_SALES,
  setStorybookFarm,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const directSale: Sale = {
  id: 'sale-2',
  saleNumber: 209,
  type: 'delivery',
  clientId: STORY_CLIENTS[0]!.id,
  saleDate: '2026-11-30',
  orderId: null,
  orderNumber: null,
  lines: [
    { sizeId: 'size-large', eggs: 180, pricePerTray: 240, lineTotal: 1440 },
    { sizeId: 'size-medium', eggs: 150, pricePerTray: 215, lineTotal: 1075 },
  ],
  saleTotal: 2515,
  version: 1,
  voidedAt: null,
}

const linkedDeliverySale: Sale = {
  ...directSale,
  id: 'sale-1',
  saleNumber: 208,
  orderId: 'order-1',
  orderNumber: 104,
}

const meta: Meta<typeof SaleForm> = {
  title: 'Sales/SaleForm',
  component: SaleForm,
  tags: ['autodocs'],
  args: {
    'mode': 'add',
    'today': '2026-12-01',
    'onSaved': fn(),
    'onCancel': fn(),
    'onChanged-elsewhere': fn(),
  },
  render: args => ({
    components: { SaleForm },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-2xl rounded-2xl border border-default bg-default overflow-hidden">
        <SaleForm v-bind="args" />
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
    const body = within(document.body)

    const onSiteBtn = canvas.getByRole('button', { name: 'On-site' })
    const deliveryBtn = canvas.getByRole('button', { name: 'Delivery' })
    await userEvent.click(onSiteBtn)
    await expect(onSiteBtn).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(deliveryBtn)
    await expect(deliveryBtn).toHaveAttribute('aria-pressed', 'true')

    const onHandHints = await canvas.findAllByText(/on hand for this size/i)
    await expect(onHandHints.length).toBeGreaterThan(0)

    await userEvent.click(canvas.getByRole('button', { name: /Client/i }))
    await userEvent.click(await body.findByRole('option', { name: 'Aling Nena Store' }))

    const incLarge = canvas.getByRole('button', { name: 'Increase Large trays' })
    await userEvent.click(incLarge)
    await userEvent.click(incLarge)

    await expect(canvas.getByText('Sale total ₱480.00')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(args.onSaved).toHaveBeenCalledTimes(1)
  },
}

export const EditDirect: Story = {
  args: {
    mode: 'edit',
    sale: directSale,
  },
}

export const OnSiteWalkIn: Story = {
  args: {
    mode: 'edit',
    sale: STORY_SALES[1]!,
  },
}

export const EditLinkedDelivery: Story = {
  args: {
    mode: 'edit',
    sale: linkedDeliverySale,
    orderDate: '2026-11-29',
  },
}

export const DozenCartonAndUsd: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ currency: 'USD', eggsPerTray: 12 }))],
  args: {
    mode: 'edit',
    sale: directSale,
  },
}
