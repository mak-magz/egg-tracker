import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent } from 'storybook/test'
import type { FarmSize, ProductionDay } from '#shared/types/api'
import ProductionTrendChart from './ProductionTrendChart.vue'
import { STORY_SIZES, setStorybookFarm, withStorybookSetup } from '../../.storybook/story-helpers'

const SAMPLE_DAYS: ProductionDay[] = [
  {
    date: '2026-11-24',
    good: [
      { sizeId: 'size-small', eggs: 150 },
      { sizeId: 'size-medium', eggs: 300 },
      { sizeId: 'size-large', eggs: 360 },
      { sizeId: 'size-jumbo', eggs: 120 },
    ],
    goodTotal: 930,
    rejects: 18,
  },
  {
    date: '2026-11-25',
    good: [
      { sizeId: 'size-small', eggs: 165 },
      { sizeId: 'size-medium', eggs: 330 },
      { sizeId: 'size-large', eggs: 390 },
      { sizeId: 'size-jumbo', eggs: 135 },
    ],
    goodTotal: 1020,
    rejects: 12,
  },
  {
    date: '2026-11-26',
    good: [
      { sizeId: 'size-small', eggs: 135 },
      { sizeId: 'size-medium', eggs: 285 },
      { sizeId: 'size-large', eggs: 345 },
      { sizeId: 'size-jumbo', eggs: 105 },
    ],
    goodTotal: 870,
    rejects: 24,
  },
  {
    date: '2026-11-27',
    good: [
      { sizeId: 'size-small', eggs: 180 },
      { sizeId: 'size-medium', eggs: 345 },
      { sizeId: 'size-large', eggs: 405 },
      { sizeId: 'size-jumbo', eggs: 150 },
    ],
    goodTotal: 1080,
    rejects: 15,
  },
  {
    date: '2026-11-28',
    good: [
      { sizeId: 'size-small', eggs: 165 },
      { sizeId: 'size-medium', eggs: 330 },
      { sizeId: 'size-large', eggs: 390 },
      { sizeId: 'size-jumbo', eggs: 135 },
    ],
    goodTotal: 1020,
    rejects: 9,
  },
  {
    date: '2026-11-29',
    good: [
      { sizeId: 'size-small', eggs: 150 },
      { sizeId: 'size-medium', eggs: 330 },
      { sizeId: 'size-large', eggs: 390 },
      { sizeId: 'size-jumbo', eggs: 150 },
    ],
    goodTotal: 1020,
    rejects: 15,
  },
  {
    date: '2026-11-30',
    good: [
      { sizeId: 'size-small', eggs: 180 },
      { sizeId: 'size-medium', eggs: 360 },
      { sizeId: 'size-large', eggs: 420 },
      { sizeId: 'size-jumbo', eggs: 150 },
    ],
    goodTotal: 1110,
    rejects: 24,
  },
]

const MANY_SIZES: FarmSize[] = [
  ...STORY_SIZES.filter(s => s.active),
  { id: 'size-pullet', name: 'Pullet', sortOrder: 4, colorSlot: 4, active: true, defaultPrice: 180 },
  { id: 'size-extra-small', name: 'XS', sortOrder: 5, colorSlot: 5, active: true, defaultPrice: 185 },
  { id: 'size-standard', name: 'Standard', sortOrder: 6, colorSlot: 6, active: true, defaultPrice: 220 },
  { id: 'size-xl', name: 'Extra Large', sortOrder: 7, colorSlot: 7, active: true, defaultPrice: 255 },
  { id: 'size-super-jumbo', name: 'Super Jumbo', sortOrder: 8, colorSlot: 8, active: true, defaultPrice: 285 },
  { id: 'size-organic', name: 'Organic', sortOrder: 9, colorSlot: 9, active: true, defaultPrice: 300 },
  { id: 'size-heritage', name: 'Heritage', sortOrder: 10, colorSlot: 10, active: true, defaultPrice: 315 },
  { id: 'size-duck', name: 'Duck', sortOrder: 11, colorSlot: 11, active: true, defaultPrice: 330 },
]

const MANY_SIZES_DAYS: ProductionDay[] = SAMPLE_DAYS.slice(-4).map((day, idx) => {
  const extra = MANY_SIZES.slice(4).map((s, sIdx) => ({
    sizeId: s.id,
    eggs: 60 + ((idx + sIdx) % 4) * 30,
  }))
  const good = [...day.good, ...extra]
  return {
    date: day.date,
    good,
    goodTotal: good.reduce((sum, g) => sum + g.eggs, 0),
    rejects: day.rejects,
  }
})

const DOZEN_DAYS: ProductionDay[] = [
  {
    date: '2026-11-28',
    good: [
      { sizeId: 'size-small', eggs: 65 },
      { sizeId: 'size-medium', eggs: 101 },
      { sizeId: 'size-large', eggs: 137 },
      { sizeId: 'size-jumbo', eggs: 41 },
    ],
    goodTotal: 344,
    rejects: 7,
  },
  {
    date: '2026-11-29',
    good: [
      { sizeId: 'size-small', eggs: 53 },
      { sizeId: 'size-medium', eggs: 115 },
      { sizeId: 'size-large', eggs: 149 },
      { sizeId: 'size-jumbo', eggs: 55 },
    ],
    goodTotal: 372,
    rejects: 14,
  },
  {
    date: '2026-11-30',
    good: [
      { sizeId: 'size-small', eggs: 77 },
      { sizeId: 'size-medium', eggs: 127 },
      { sizeId: 'size-large', eggs: 161 },
      { sizeId: 'size-jumbo', eggs: 65 },
    ],
    goodTotal: 430,
    rejects: 17,
  },
]

const meta: Meta<typeof ProductionTrendChart> = {
  title: 'Production/ProductionTrendChart',
  component: ProductionTrendChart,
  tags: ['autodocs'],
  args: {
    days: SAMPLE_DAYS,
    today: '2026-11-30',
    eggsPerTray: 30,
    from: '2026-11-24',
    to: '2026-11-30',
    refreshing: false,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const region = canvas.getByRole('region', { name: /Production trend by size/i })
    region.focus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(await canvas.findByText('Nov 24')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await expect(canvas.queryByText('Nov 24')).not.toBeInTheDocument()
  },
}

export const SingleDay: Story = {
  args: {
    days: SAMPLE_DAYS.slice(-1),
    from: '2026-11-30',
    to: '2026-11-30',
  },
}

export const ManySizesDashedSeries: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ sizes: MANY_SIZES }))],
  args: {
    days: MANY_SIZES_DAYS,
    from: '2026-11-27',
    to: '2026-11-30',
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    eggsPerTray: 12,
    days: DOZEN_DAYS,
    from: '2026-11-28',
    to: '2026-11-30',
  },
}

export const Refreshing: Story = {
  args: {
    refreshing: true,
  },
}

export const Empty: Story = {
  args: {
    days: [],
    from: null,
    to: null,
  },
}
