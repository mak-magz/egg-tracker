import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { IsoDate } from '#shared/types/api'
import type { SalesTypeFilter } from '~/composables/useSales'
import SalesToolbar from './SalesToolbar.vue'
import { STORY_CLIENTS } from '../../.storybook/story-helpers'

const clientOptions = STORY_CLIENTS.map(c => ({
  id: c.id,
  name: c.name,
  inactive: !c.active,
}))

const meta: Meta<typeof SalesToolbar> = {
  title: 'Sales/SalesToolbar',
  component: SalesToolbar,
  tags: ['autodocs'],
  args: {
    type: 'all',
    clientId: null,
    from: null,
    to: null,
    includeVoided: false,
    clientOptions,
    activeFilterCount: 0,
    filtering: false,
    shown: 8,
    total: 8,
    dateRangeError: null,
    disabled: false,
    onClear: fn(),
  },
  render: args => ({
    components: { SalesToolbar },
    setup() {
      const type = ref<SalesTypeFilter>(args.type)
      const clientId = ref<string | null>(args.clientId)
      const from = ref<IsoDate | null>(args.from)
      const to = ref<IsoDate | null>(args.to)
      const includeVoided = ref(args.includeVoided)
      watch(() => args.type, (v) => {
        type.value = v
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
      watch(() => args.includeVoided, (v) => {
        includeVoided.value = v
      })
      function handleClear() {
        type.value = 'all'
        clientId.value = null
        from.value = null
        to.value = null
        includeVoided.value = false
      }
      return { args, type, clientId, from, to, includeVoided, handleClear }
    },
    template: `
      <div class="max-w-4xl">
        <SalesToolbar
          v-bind="args"
          v-model:type="type"
          v-model:client-id="clientId"
          v-model:from="from"
          v-model:to="to"
          v-model:include-voided="includeVoided"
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
    const deliveryChip = canvas.getByRole('button', { name: 'Delivery' })
    await userEvent.click(deliveryChip)
    await expect(deliveryChip).toHaveAttribute('aria-pressed', 'true')

    const onSiteChip = canvas.getByRole('button', { name: 'On-site' })
    await userEvent.click(onSiteChip)
    await expect(onSiteChip).toHaveAttribute('aria-pressed', 'true')

    const voidedSwitch = canvas.getByRole('switch', { name: 'Show voided sales' })
    await userEvent.click(voidedSwitch)
    await expect(voidedSwitch).toHaveAttribute('aria-checked', 'true')
  },
}

export const Filtering: Story = {
  args: {
    type: 'delivery',
    clientId: STORY_CLIENTS[0]!.id,
    from: '2026-11-01',
    to: '2026-12-01',
    includeVoided: true,
    activeFilterCount: 2,
    filtering: true,
    shown: 3,
    total: 15,
  },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Clear filters' }))
    await expect(args.onClear).toHaveBeenCalledTimes(1)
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
