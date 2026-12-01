import { computed, ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { IsoDate } from '#shared/types/api'
import type { RangeChip } from '~/utils/production-range'
import ProductionFilters from './ProductionFilters.vue'

const meta: Meta<typeof ProductionFilters> = {
  title: 'Production/ProductionFilters',
  component: ProductionFilters,
  tags: ['autodocs'],
  args: {
    'chip': 'week',
    'rangeActive': false,
    'rangeError': null,
    'today': '2026-11-30',
    'disabled': false,
    'from': null,
    'to': null,
    'onClear': fn(),
    'onSelect-chip': fn(),
  },
  render: args => ({
    components: { ProductionFilters },
    setup() {
      const chip = ref<RangeChip>(args.chip)
      const from = ref<IsoDate | null>(args.from)
      const to = ref<IsoDate | null>(args.to)
      const manualRangeActive = ref(args.rangeActive)

      watch(() => args.chip, (v) => {
        chip.value = v
      })
      watch(() => args.from, (v) => {
        from.value = v
      })
      watch(() => args.to, (v) => {
        to.value = v
      })
      watch(() => args.rangeActive, (v) => {
        manualRangeActive.value = v
      })

      const rangeActive = computed(() => manualRangeActive.value || from.value !== null || to.value !== null)

      function onSelectChip(next: RangeChip) {
        chip.value = next
        manualRangeActive.value = false
        from.value = null
        to.value = null
        args['onSelect-chip']?.(next)
      }

      function onClear() {
        manualRangeActive.value = false
        from.value = null
        to.value = null
        args.onClear?.()
      }

      return { args, chip, from, to, rangeActive, onSelectChip, onClear }
    },
    template: `
      <ProductionFilters
        :chip="chip"
        :range-active="rangeActive"
        :range-error="args.rangeError"
        :today="args.today"
        :disabled="args.disabled"
        v-model:from="from"
        v-model:to="to"
        @select-chip="onSelectChip"
        @clear="onClear"
      />
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const WeekSelected: Story = {
  play: async ({ canvas, args }) => {
    const monthBtn = canvas.getByRole('button', { name: 'Month' })
    await userEvent.click(monthBtn)
    await expect(args['onSelect-chip']).toHaveBeenCalledWith('month')
    await expect(monthBtn).toHaveAttribute('aria-pressed', 'true')
  },
}

export const MonthSelected: Story = {
  args: {
    chip: 'month',
  },
}

export const CustomRange: Story = {
  args: {
    rangeActive: true,
    from: '2026-11-20',
    to: '2026-11-30',
  },
  play: async ({ canvas, args }) => {
    const clearBtn = canvas.getByRole('button', { name: 'Clear' })
    await userEvent.click(clearBtn)
    await expect(args.onClear).toHaveBeenCalledTimes(1)
    await expect(canvas.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()

    const monthBtn = canvas.getByRole('button', { name: 'Month' })
    await userEvent.click(monthBtn)
    await expect(args['onSelect-chip']).toHaveBeenCalledWith('month')
    await expect(monthBtn).toHaveAttribute('aria-pressed', 'true')
  },
}

export const WithRangeError: Story = {
  args: {
    rangeActive: true,
    from: '2026-11-30',
    to: '2026-11-20',
    rangeError: 'End date must be on or after the start date',
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}
