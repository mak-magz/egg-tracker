import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import type { CreateAdjustmentRequest, CreateAdjustmentResponse, InventorySize } from '#shared/types/api'
import InventoryAdjustSheet from './InventoryAdjustSheet.vue'

const SAMPLE_SIZES: InventorySize[] = [
  { id: 'size-small', name: 'Small', sortOrder: 0, colorSlot: 0, active: true, defaultPrice: 195, onHandEggs: 0, owedEggs: 0 },
  { id: 'size-medium', name: 'Medium', sortOrder: 1, colorSlot: 1, active: true, defaultPrice: 215, onHandEggs: 300, owedEggs: 0 },
  { id: 'size-large', name: 'Large', sortOrder: 2, colorSlot: 2, active: true, defaultPrice: 240, onHandEggs: 360, owedEggs: 120 },
  { id: 'size-jumbo', name: 'Jumbo', sortOrder: 3, colorSlot: 3, active: true, defaultPrice: 270, onHandEggs: 90, owedEggs: 0 },
  { id: 'size-peewee', name: 'Peewee', sortOrder: 4, colorSlot: 4, active: false, defaultPrice: 170, onHandEggs: 0, owedEggs: 0 },
]

async function stubCreate(req: CreateAdjustmentRequest): Promise<CreateAdjustmentResponse> {
  return {
    adjustment: {
      id: 'adj-new',
      adjustedOn: req.adjustedOn,
      sizeId: req.sizeId,
      deltaEggs: req.deltaEggs,
      reason: req.reason,
      notes: req.notes ?? null,
      voidedAt: null,
      createdAt: '2026-12-08T08:00:00.000Z',
    },
    replayed: false,
  }
}

const meta: Meta<typeof InventoryAdjustSheet> = {
  title: 'Inventory/InventoryAdjustSheet',
  component: InventoryAdjustSheet,
  tags: ['autodocs'],
  args: {
    open: true,
    sizes: SAMPLE_SIZES,
    eggsPerTray: 30,
    today: '2026-12-08',
    initialSizeId: 'size-large',
    offline: false,
    createAdjustment: fn(stubCreate),
    onSaved: fn(),
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '560px',
      },
    },
  },
  render: args => ({
    components: { InventoryAdjustSheet },
    setup() {
      const open = ref(args.open)
      watch(() => args.open, (v) => {
        open.value = v
      })
      return { args, open }
    },
    template: `
      <InventoryAdjustSheet
        v-bind="args"
        v-model:open="open"
      />
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}

export const LogLoss: Story = {
  args: {
    createAdjustment: fn(stubCreate),
  },
  parameters: {
    chromatic: { disableSnapshot: true },
  },
  play: async ({ args }) => {
    const body = within(document.body)

    const dialog = await body.findByRole('dialog')
    const d = within(dialog)

    const traysInput = d.getByLabelText('Lost quantity trays')
    const looseInput = d.getByLabelText('Lost quantity loose eggs')
    await userEvent.clear(traysInput)
    await userEvent.type(traysInput, '1')
    await userEvent.clear(looseInput)
    await userEvent.type(looseInput, '5')

    await userEvent.click(d.getByRole('button', { name: 'Save loss' }))
    await waitFor(() => expect(args.createAdjustment).toHaveBeenCalledTimes(1))
    await expect(args.createAdjustment).toHaveBeenCalledWith(expect.objectContaining({
      sizeId: 'size-large',
      deltaEggs: -35,
      reason: 'damaged',
    }))
    await expect(args.onSaved).toHaveBeenCalledWith('loss', 'size-large')
  },
}

export const SoftWarningExceedingOnHand: Story = {
  play: async () => {
    const body = within(document.body)

    const dialog = await body.findByRole('dialog')
    const d = within(dialog)

    const traysInput = d.getByLabelText('Lost quantity trays')
    await userEvent.clear(traysInput)
    await userEvent.type(traysInput, '13')

    await d.findByText(/This is more than the 12 trays currently on hand/)
  },
}

export const RecountOffline: Story = {
  args: {
    initialSizeId: 'size-medium',
    offline: true,
  },
  play: async () => {
    const body = within(document.body)

    const dialog = await body.findByRole('dialog')
    const d = within(dialog)

    await userEvent.click(d.getByRole('tab', { name: 'Recount stock' }))
    await d.findByText(/You're offline\. This recount is calculated against this device's current stock\./)

    // Blank recount must not preview a -10 trays wipeout or save silently
    await expect(d.queryByText('Stock adjustment')).toBeNull()
    await userEvent.click(d.getByRole('button', { name: 'Save recount' }))
    await d.findByText('Enter the physical count you measured.')

    const traysInput = d.getByLabelText('Actual physical count trays')
    const looseInput = d.getByLabelText('Actual physical count loose eggs')
    await userEvent.clear(traysInput)
    await userEvent.type(traysInput, '9')
    await userEvent.clear(looseInput)
    await userEvent.type(looseInput, '10')

    await d.findByText(/-20 eggs \(-20 eggs\)/)
  },
}

export const SubmitRecount: Story = {
  args: {
    initialSizeId: 'size-medium',
    offline: true,
    createAdjustment: fn(stubCreate),
  },
  parameters: {
    chromatic: { disableSnapshot: true },
  },
  play: async ({ args }) => {
    const body = within(document.body)

    const dialog = await body.findByRole('dialog')
    const d = within(dialog)

    await userEvent.click(d.getByRole('tab', { name: 'Recount stock' }))
    const traysInput = d.getByLabelText('Actual physical count trays')
    const looseInput = d.getByLabelText('Actual physical count loose eggs')
    await userEvent.clear(traysInput)
    await userEvent.type(traysInput, '9')
    await userEvent.clear(looseInput)
    await userEvent.type(looseInput, '10')

    await userEvent.click(d.getByRole('button', { name: 'Save recount' }))
    await waitFor(() => expect(args.createAdjustment).toHaveBeenCalledWith(expect.objectContaining({
      sizeId: 'size-medium',
      deltaEggs: -20,
      reason: 'recount',
    })))
  },
}

export const OtherRequiresNote: Story = {
  play: async () => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    const d = within(dialog)

    await userEvent.click(d.getByRole('button', { name: 'Other' }))
    const traysInput = d.getByLabelText('Lost quantity trays')
    await userEvent.clear(traysInput)
    await userEvent.type(traysInput, '1')

    await userEvent.click(d.getByRole('button', { name: 'Save loss' }))
    await d.findByText('Add a short note explaining this loss.')
  },
}
