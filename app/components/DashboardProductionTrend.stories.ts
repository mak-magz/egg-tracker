import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import type { ProductionDay } from '#shared/types/api'
import DashboardProductionTrend from './DashboardProductionTrend.vue'
import { setStorybookFarm, withStorybookSetup } from '../../.storybook/story-helpers'

const SAMPLE_DAYS: ProductionDay[] = [
  {
    date: '2026-11-24',
    good: [
      { sizeId: 'size-small', eggs: 180 },
      { sizeId: 'size-medium', eggs: 300 },
      { sizeId: 'size-large', eggs: 420 },
    ],
    goodTotal: 900,
    rejects: 18,
  },
  {
    date: '2026-11-25',
    good: [
      { sizeId: 'size-small', eggs: 180 },
      { sizeId: 'size-medium', eggs: 330 },
      { sizeId: 'size-large', eggs: 450 },
    ],
    goodTotal: 960,
    rejects: 12,
  },
  {
    date: '2026-11-26',
    good: [
      { sizeId: 'size-small', eggs: 150 },
      { sizeId: 'size-medium', eggs: 330 },
      { sizeId: 'size-large', eggs: 390 },
    ],
    goodTotal: 870,
    rejects: 21,
  },
  {
    date: '2026-11-27',
    good: [
      { sizeId: 'size-small', eggs: 180 },
      { sizeId: 'size-medium', eggs: 360 },
      { sizeId: 'size-large', eggs: 480 },
    ],
    goodTotal: 1020,
    rejects: 15,
  },
  {
    date: '2026-11-28',
    good: [
      { sizeId: 'size-small', eggs: 195 },
      { sizeId: 'size-medium', eggs: 330 },
      { sizeId: 'size-large', eggs: 465 },
    ],
    goodTotal: 990,
    rejects: 9,
  },
  {
    date: '2026-11-29',
    good: [
      { sizeId: 'size-small', eggs: 180 },
      { sizeId: 'size-medium', eggs: 360 },
      { sizeId: 'size-large', eggs: 510 },
    ],
    goodTotal: 1050,
    rejects: 15,
  },
  {
    date: '2026-11-30',
    good: [
      { sizeId: 'size-small', eggs: 210 },
      { sizeId: 'size-medium', eggs: 360 },
      { sizeId: 'size-large', eggs: 540 },
    ],
    goodTotal: 1110,
    rejects: 24,
  },
]

const DOZEN_DAYS: ProductionDay[] = [
  { date: '2026-11-24', good: [{ sizeId: 'size-small', eggs: 65 }, { sizeId: 'size-large', eggs: 120 }], goodTotal: 185, rejects: 5 },
  { date: '2026-11-25', good: [{ sizeId: 'size-small', eggs: 77 }, { sizeId: 'size-large', eggs: 132 }], goodTotal: 209, rejects: 7 },
  { date: '2026-11-26', good: [{ sizeId: 'size-small', eggs: 89 }, { sizeId: 'size-large', eggs: 144 }], goodTotal: 233, rejects: 11 },
  { date: '2026-11-27', good: [{ sizeId: 'size-small', eggs: 91 }, { sizeId: 'size-large', eggs: 156 }], goodTotal: 247, rejects: 4 },
  { date: '2026-11-28', good: [{ sizeId: 'size-small', eggs: 101 }, { sizeId: 'size-large', eggs: 168 }], goodTotal: 269, rejects: 8 },
  { date: '2026-11-29', good: [{ sizeId: 'size-small', eggs: 113 }, { sizeId: 'size-large', eggs: 180 }], goodTotal: 293, rejects: 10 },
  { date: '2026-11-30', good: [{ sizeId: 'size-small', eggs: 125 }, { sizeId: 'size-large', eggs: 192 }], goodTotal: 317, rejects: 14 },
]

const meta: Meta<typeof DashboardProductionTrend> = {
  title: 'Dashboard/DashboardProductionTrend',
  component: DashboardProductionTrend,
  tags: ['autodocs'],
  args: {
    days: SAMPLE_DAYS,
    today: '2026-11-30',
    eggsPerTray: 30,
  },
  decorators: [
    () => ({
      template: '<div class="max-w-lg"><story /></div>',
    }),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const PartialWeek: Story = {
  args: {
    days: SAMPLE_DAYS.slice(-3),
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    days: DOZEN_DAYS,
    eggsPerTray: 12,
  },
}

export const Empty: Story = {
  args: {
    days: [],
  },
}
