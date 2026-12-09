import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { InventoryAdjustment } from '#shared/types/api'
import InventoryAdjustmentList from './InventoryAdjustmentList.vue'

const ACTIVE_ADJUSTMENTS: InventoryAdjustment[] = [
  {
    id: 'adj-1',
    adjustedOn: '2026-12-08',
    sizeId: 'size-large',
    deltaEggs: -35,
    reason: 'damaged',
    notes: 'Dropped tray in egg room',
    voidedAt: null,
    createdAt: '2026-12-08T08:30:00.000Z',
  },
  {
    id: 'adj-2',
    adjustedOn: '2026-12-07',
    sizeId: 'size-jumbo',
    deltaEggs: 15,
    reason: 'recount',
    notes: null,
    voidedAt: null,
    createdAt: '2026-12-07T16:00:00.000Z',
  },
]

const WITH_VOIDED: InventoryAdjustment[] = [
  ...ACTIVE_ADJUSTMENTS,
  {
    id: 'adj-3',
    adjustedOn: '2026-12-06',
    sizeId: 'size-medium',
    deltaEggs: -60,
    reason: 'spoiled',
    notes: 'Entered on wrong date',
    voidedAt: '2026-12-06',
    createdAt: '2026-12-06T10:00:00.000Z',
  },
]

const meta: Meta<typeof InventoryAdjustmentList> = {
  title: 'Inventory/InventoryAdjustmentList',
  component: InventoryAdjustmentList,
  tags: ['autodocs'],
  args: {
    'adjustments': ACTIVE_ADJUSTMENTS,
    'eggsPerTray': 30,
    'today': '2026-12-08',
    'includeVoided': false,
    'loading': false,
    'pendingVoidIds': [],
    'onUpdate:includeVoided': fn(),
    'onVoid': fn(),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await canvas.findByText('Dropped tray in egg room')
    const voidBtns = canvas.getAllByRole('button', { name: 'Void' })
    await userEvent.click(voidBtns[0]!)
    await expect(args.onVoid).toHaveBeenCalledWith(ACTIVE_ADJUSTMENTS[0])
  },
}

export const ShowingVoided: Story = {
  args: {
    adjustments: WITH_VOIDED,
    includeVoided: true,
  },
  play: async ({ canvas }) => {
    await canvas.findByText('Voided')
    await canvas.findByText('Entered on wrong date')
  },
}

export const Empty: Story = {
  args: {
    adjustments: [],
    hasAny: false,
    includeVoided: false,
  },
  play: async ({ canvas }) => {
    await canvas.findByText('No stock adjustments yet.')
  },
}

export const AllVoidedHidden: Story = {
  args: {
    adjustments: [],
    hasAny: true,
    includeVoided: false,
  },
  play: async ({ canvas }) => {
    await canvas.findByText('No active adjustments. Turn on Show voided to see voided entries.')
  },
}

export const MobileNarrow: Story = {
  decorators: [
    () => ({
      template: '<div class="max-w-[375px]"><story /></div>',
    }),
  ],
}
