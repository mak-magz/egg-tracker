import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import type { InventoryAdjustment } from '#shared/types/api'
import InventoryAdjustVoidDialog from './InventoryAdjustVoidDialog.vue'

const LOSS_ADJUSTMENT: InventoryAdjustment = {
  id: 'adj-1',
  adjustedOn: '2026-12-08',
  sizeId: 'size-large',
  deltaEggs: -35,
  reason: 'damaged',
  notes: 'Dropped tray',
  voidedAt: null,
  createdAt: '2026-12-08T08:30:00.000Z',
}

const UPWARD_RECOUNT: InventoryAdjustment = {
  id: 'adj-2',
  adjustedOn: '2026-12-07',
  sizeId: 'size-jumbo',
  deltaEggs: 15,
  reason: 'recount',
  notes: null,
  voidedAt: null,
  createdAt: '2026-12-07T16:00:00.000Z',
}

const meta: Meta<typeof InventoryAdjustVoidDialog> = {
  title: 'Inventory/InventoryAdjustVoidDialog',
  component: InventoryAdjustVoidDialog,
  tags: ['autodocs'],
  args: {
    open: false,
    adjustment: LOSS_ADJUSTMENT,
    eggsPerTray: 30,
    today: '2026-12-08',
    voidAdjustment: fn(async () => ({ adjustment: LOSS_ADJUSTMENT, changed: true })),
    onVoided: fn(),
  },
  render: args => ({
    components: { InventoryAdjustVoidDialog },
    setup() {
      const open = ref(args.open)
      watch(() => args.open, (v) => {
        open.value = v
      })
      return { args, open }
    },
    template: `
      <div>
        <UButton
          color="error"
          variant="outline"
          label="Void"
          @click="open = true"
        />
        <InventoryAdjustVoidDialog
          v-bind="args"
          v-model:open="open"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const VoidLoss: Story = {
  args: {
    voidAdjustment: fn(async () => ({ adjustment: LOSS_ADJUSTMENT, changed: true })),
  },
  play: async ({ canvas, args }) => {
    const body = within(document.body)

    await userEvent.click(canvas.getByRole('button', { name: 'Void' }))
    const dialog = await body.findByRole('dialog')
    const d = within(dialog)

    await d.findByText('This will add 35 eggs back to Large on hand.')
    await userEvent.click(d.getByRole('button', { name: 'Void adjustment' }))
    await waitFor(() => expect(args.voidAdjustment).toHaveBeenCalledWith('adj-1', 'size-large'))
    await expect(args.onVoided).toHaveBeenCalledWith(LOSS_ADJUSTMENT)
  },
}

export const VoidUpwardRecount: Story = {
  args: {
    adjustment: UPWARD_RECOUNT,
  },
  play: async ({ canvas }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Void' }))
    const dialog = await body.findByRole('dialog')
    await within(dialog).findByText('This will remove 15 eggs from Jumbo on hand.')
  },
}
