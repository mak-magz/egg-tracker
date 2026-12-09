import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { ProductionDay } from '#shared/types/api'
import ProductionForm from './ProductionForm.vue'
import { setStorybookFarm, withStorybookSetup } from '../../.storybook/story-helpers'

const EDIT_DAY: ProductionDay = {
  date: '2026-11-30',
  good: [
    { sizeId: 'size-small', eggs: 180 },
    { sizeId: 'size-medium', eggs: 360 },
    { sizeId: 'size-large', eggs: 420 },
    { sizeId: 'size-jumbo', eggs: 150 },
  ],
  goodTotal: 1110,
  rejects: 24,
}

const EDIT_DAY_WITH_ARCHIVED: ProductionDay = {
  date: '2026-11-28',
  good: [
    { sizeId: 'size-small', eggs: 150 },
    { sizeId: 'size-large', eggs: 300 },
    { sizeId: 'size-peewee', eggs: 90 },
  ],
  goodTotal: 540,
  rejects: 10,
}

const meta: Meta<typeof ProductionForm> = {
  title: 'Production/ProductionForm',
  component: ProductionForm,
  tags: ['autodocs'],
  args: {
    'mode': 'log',
    'today': '2026-12-01',
    'eggsPerTray': 30,
    'editDay': null,
    'onSaved': fn(),
    'onCancel': fn(),
    'onRequest-delete': fn(),
  },
  parameters: {
    docs: {
      story: { inline: false, iframeHeight: '600px' },
    },
  },
  decorators: [
    () => ({
      template: '<div class="flex h-[560px] max-w-lg flex-col overflow-hidden rounded-2xl border border-default bg-default"><story /></div>',
    }),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const LogMode: Story = {
  play: async ({ canvas, args }) => {
    const smallTrays = canvas.getByLabelText('Small trays')
    const smallLoose = canvas.getByLabelText('Small loose eggs')
    const rejectsLoose = canvas.getByLabelText('Rejects loose eggs')

    await userEvent.type(smallTrays, '2')
    await userEvent.type(smallLoose, '5')
    await userEvent.type(rejectsLoose, '3')
    await expect(canvas.getByText('Good: 2 trays + 5 · Rejects: 3 eggs')).toBeVisible()

    await userEvent.clear(smallLoose)
    await userEvent.type(smallLoose, '30')
    await userEvent.tab()
    const looseErrors = await canvas.findAllByText('Loose eggs must be under 30. Add a tray instead.')
    await expect(looseErrors.length).toBeGreaterThanOrEqual(1)

    await userEvent.clear(smallLoose)
    await userEvent.type(smallLoose, '5')
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(args.onSaved).toHaveBeenCalledTimes(1)

    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }))
    await expect(args.onCancel).toHaveBeenCalledTimes(1)
  },
}

export const AddsToExistingDay: Story = {
  args: {
    today: '2026-11-30',
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/already has production logged/i)).toBeVisible()
  },
}

export const EditMode: Story = {
  args: {
    mode: 'edit',
    today: '2026-11-30',
    editDay: EDIT_DAY,
  },
  play: async ({ canvas, args }) => {
    for (const label of ['Small trays', 'Medium trays', 'Large trays', 'Jumbo trays', 'Rejects loose eggs']) {
      await userEvent.clear(canvas.getByLabelText(label))
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(args['onRequest-delete']).toHaveBeenCalledWith(EDIT_DAY)
  },
}

export const EditWithArchivedSize: Story = {
  args: {
    mode: 'edit',
    today: '2026-11-30',
    editDay: EDIT_DAY_WITH_ARCHIVED,
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    eggsPerTray: 12,
  },
}
