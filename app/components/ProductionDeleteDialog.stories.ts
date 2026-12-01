import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import type { ProductionDay } from '#shared/types/api'
import ProductionDeleteDialog from './ProductionDeleteDialog.vue'
import { setStorybookFarm, withStorybookSetup } from '../../.storybook/story-helpers'

const SAMPLE_DAY: ProductionDay = {
  date: '2026-11-30',
  good: [
    { sizeId: 'size-small', eggs: 180 },
    { sizeId: 'size-medium', eggs: 360 },
    { sizeId: 'size-large', eggs: 420 },
  ],
  goodTotal: 960,
  rejects: 15,
}

const meta: Meta<typeof ProductionDeleteDialog> = {
  title: 'Production/ProductionDeleteDialog',
  component: ProductionDeleteDialog,
  tags: ['autodocs'],
  args: {
    'open': false,
    'day': SAMPLE_DAY,
    'today': '2026-11-30',
    'eggsPerTray': 30,
    'fromEdit': false,
    'onDeleted': fn(),
    'onUpdate:open': fn(),
  },
  render: args => ({
    components: { ProductionDeleteDialog },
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
          variant="soft"
          icon="i-lucide-trash-2"
          label="Delete day"
          @click="open = true"
        />
        <ProductionDeleteDialog
          v-bind="args"
          v-model:open="open"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Delete day' }))
    const dialog = await body.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await expect(args['onUpdate:open']).toHaveBeenLastCalledWith(false)
    await expect(args.onDeleted).not.toHaveBeenCalled()
    await waitFor(async () => {
      await expect(body.queryByRole('dialog')).toBeNull()
    })

    await userEvent.click(canvas.getByRole('button', { name: 'Delete day' }))
    const dialog2 = await body.findByRole('dialog')
    await userEvent.click(within(dialog2).getByRole('button', { name: 'Delete day' }))
    await expect(args.onDeleted).toHaveBeenCalledTimes(1)
  },
}

export const Open: Story = {
  args: {
    open: true,
  },
  parameters: {
    docs: {
      story: { inline: false, iframeHeight: '440px' },
    },
  },
}

export const FromEditAllZero: Story = {
  args: {
    open: true,
    fromEdit: true,
  },
  parameters: {
    docs: {
      story: { inline: false, iframeHeight: '440px' },
    },
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    open: true,
    eggsPerTray: 12,
  },
  parameters: {
    docs: {
      story: { inline: false, iframeHeight: '440px' },
    },
  },
}
