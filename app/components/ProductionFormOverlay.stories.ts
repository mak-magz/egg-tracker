import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import type { ProductionDay } from '#shared/types/api'
import ProductionFormOverlay from './ProductionFormOverlay.vue'

const EDIT_DAY: ProductionDay = {
  date: '2026-11-30',
  good: [
    { sizeId: 'size-small', eggs: 180 },
    { sizeId: 'size-medium', eggs: 360 },
    { sizeId: 'size-large', eggs: 420 },
  ],
  goodTotal: 960,
  rejects: 15,
}

const meta: Meta<typeof ProductionFormOverlay> = {
  title: 'Production/ProductionFormOverlay',
  component: ProductionFormOverlay,
  tags: ['autodocs'],
  args: {
    'open': false,
    'mode': 'log',
    'today': '2026-11-30',
    'eggsPerTray': 30,
    'editDay': null,
    'onSaved': fn(),
    'onRequest-delete': fn(),
    'onUpdate:open': fn(),
  },
  render: args => ({
    components: { ProductionFormOverlay },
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
          icon="i-lucide-plus"
          :label="args.mode === 'edit' ? 'Edit production' : 'Log production'"
          @click="open = true"
        />
        <ProductionFormOverlay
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
    await userEvent.click(canvas.getByRole('button', { name: 'Log production' }))
    const smallTrays = await body.findByLabelText('Small trays')
    await userEvent.type(smallTrays, '1')
    await userEvent.click(body.getByRole('button', { name: 'Save' }))
    await expect(args.onSaved).toHaveBeenCalledTimes(1)
  },
}

export const OpenLog: Story = {
  args: {
    open: true,
    mode: 'log',
  },
  parameters: {
    docs: {
      story: { inline: false, iframeHeight: '640px' },
    },
  },
  play: async () => {
    const body = within(document.body)
    const smallTrays = await body.findByLabelText('Small trays')
    await userEvent.type(smallTrays, '2')
    await userEvent.click(body.getByRole('button', { name: 'Cancel' }))
    const discardHeading = await body.findByText('Discard this entry?')
    await waitFor(async () => {
      await expect(discardHeading).toBeVisible()
    })
  },
}

export const OpenEdit: Story = {
  args: {
    open: true,
    mode: 'edit',
    editDay: EDIT_DAY,
  },
  parameters: {
    docs: {
      story: { inline: false, iframeHeight: '640px' },
    },
  },
}
