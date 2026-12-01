import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import type { InvoiceView } from '~/utils/invoice-view'
import InvoiceSheet from './InvoiceSheet.vue'

const DELIVERY_VIEW: InvoiceView = {
  farmName: 'Sunrise Egg Farm',
  number: 208,
  voided: false,
  dateText: 'November 30, 2026',
  typeText: 'Delivery',
  billTo: 'Aling Nena Store',
  walkIn: false,
  lines: [
    { size: 'Large', quantity: '6 trays (180 eggs)', price: '₱240.00', total: '₱1,440.00' },
    { size: 'Medium', quantity: '5 trays (150 eggs)', price: '₱215.00', total: '₱1,075.00' },
  ],
  total: '₱2,515.00',
}

const meta: Meta<typeof InvoiceSheet> = {
  title: 'Invoice/InvoiceSheet',
  component: InvoiceSheet,
  tags: ['autodocs'],
  args: {
    view: DELIVERY_VIEW,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Delivery: Story = {}

export const WalkIn: Story = {
  args: {
    view: {
      ...DELIVERY_VIEW,
      number: 209,
      typeText: 'On-site',
      billTo: null,
      walkIn: true,
      lines: [
        { size: 'Small', quantity: '2 trays (60 eggs)', price: '₱195.00', total: '₱390.00' },
      ],
      total: '₱390.00',
    },
  },
}

export const Voided: Story = {
  args: {
    view: {
      ...DELIVERY_VIEW,
      voided: true,
    },
  },
}

export const OnSiteNamedClient: Story = {
  args: {
    view: {
      ...DELIVERY_VIEW,
      number: 210,
      typeText: 'On-site',
      billTo: 'Aling Nena Store',
      walkIn: false,
    },
  },
}

export const MobileStacked: Story = {
  render: args => ({
    components: { InvoiceSheet },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-xs">
        <InvoiceSheet v-bind="args" />
      </div>
    `,
  }),
}
