import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { IsoDate, OrdersView } from '#shared/types/api'
import OrdersToolbar from './OrdersToolbar.vue'
import { STORY_CLIENTS } from '../../.storybook/story-helpers'

const clientOptions = STORY_CLIENTS.map(c => ({
  id: c.id,
  name: c.name,
  inactive: !c.active,
}))

const meta: Meta<typeof OrdersToolbar> = {
  title: 'Orders/OrdersToolbar',
  component: OrdersToolbar,
  tags: ['autodocs'],
  args: {
    view: 'open',
    clientId: null,
    from: null,
    to: null,
    clientOptions,
    activeFilterCount: 0,
    filtering: false,
    refreshing: false,
    shown: 3,
    total: 3,
    dateRangeError: null,
    disabled: false,
    onClear: fn(),
  },
  render: args => ({
    components: { OrdersToolbar },
    setup() {
      const view = ref<OrdersView>(args.view)
      const clientId = ref<string | null>(args.clientId)
      const from = ref<IsoDate | null>(args.from)
      const to = ref<IsoDate | null>(args.to)
      watch(() => args.view, (v) => {
        view.value = v
      })
      watch(() => args.clientId, (v) => {
        clientId.value = v
      })
      watch(() => args.from, (v) => {
        from.value = v
      })
      watch(() => args.to, (v) => {
        to.value = v
      })
      function handleClear() {
        view.value = 'open'
        clientId.value = null
        from.value = null
        to.value = null
      }
      return { args, view, clientId, from, to, handleClear }
    },
    template: `
      <div class="max-w-4xl">
        <OrdersToolbar
          v-bind="args"
          v-model:view="view"
          v-model:client-id="clientId"
          v-model:from="from"
          v-model:to="to"
          @clear="handleClear"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const allChip = canvas.getByRole('button', { name: 'All' })
    await userEvent.click(allChip)
    await expect(allChip).toHaveAttribute('aria-pressed', 'true')

    const fulfilledChip = canvas.getByRole('button', { name: 'Fulfilled' })
    await userEvent.click(fulfilledChip)
    await expect(fulfilledChip).toHaveAttribute('aria-pressed', 'true')
  },
}

export const Filtering: Story = {
  args: {
    view: 'all',
    clientId: STORY_CLIENTS[0]!.id,
    from: '2026-11-01',
    to: '2026-12-01',
    activeFilterCount: 2,
    filtering: true,
    shown: 2,
    total: 12,
  },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Clear filters' }))
    await expect(args.onClear).toHaveBeenCalledTimes(1)
  },
}

export const Refreshing: Story = {
  args: {
    view: 'all',
    filtering: true,
    refreshing: true,
    shown: 2,
    total: 12,
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}

export const DateRangeError: Story = {
  args: {
    from: '2026-12-05',
    to: '2026-12-01',
    activeFilterCount: 1,
    filtering: true,
    dateRangeError: 'To date must be on or after From date.',
  },
}
