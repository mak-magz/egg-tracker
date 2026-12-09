import { computed, ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import QuantityInput from './QuantityInput.vue'
import type { QuantityValue } from './QuantityInput.vue'

const meta: Meta<typeof QuantityInput> = {
  title: 'Forms/QuantityInput',
  component: QuantityInput,
  tags: ['autodocs'],
  args: {
    'modelValue': { trays: 2, loose: 15 },
    'eggsPerTray': 30,
    'label': 'Large',
    'idPrefix': 'story-large',
    'inlineLabels': true,
    'disabled': false,
    'onUpdate:eggs': fn(),
  },
  render: (args, ctx) => ({
    components: { QuantityInput },
    setup() {
      const value = ref<QuantityValue>({ ...args.modelValue })
      watch(() => args.modelValue, (v) => {
        value.value = { ...v }
      }, { deep: true })
      const idPrefix = `${args.idPrefix}-${ctx.id}`
      const forwardedArgs = computed(() => {
        const { 'onUpdate:eggs': _ignored, ...rest } = args
        return rest
      })
      return { args, forwardedArgs, value, idPrefix }
    },
    template: `
      <div class="max-w-md">
        <QuantityInput
          v-bind="forwardedArgs"
          v-model="value"
          :id-prefix="idPrefix"
          @update:eggs="args['onUpdate:eggs']?.($event)"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Increase Large trays' }))
    await expect(args['onUpdate:eggs']).toHaveBeenLastCalledWith(105)
    await userEvent.click(canvas.getByRole('button', { name: 'Decrease Large trays' }))
    await expect(args['onUpdate:eggs']).toHaveBeenLastCalledWith(75)
  },
}

export const Empty: Story = {
  args: {
    modelValue: { trays: null, loose: null },
  },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole('button', { name: 'Decrease Large trays' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Decrease Large loose eggs' })).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Increase Large trays' }))
    await expect(canvas.getByLabelText('Large trays')).toHaveValue('1')
    await expect(args['onUpdate:eggs']).toHaveBeenLastCalledWith(30)
    await userEvent.click(canvas.getByRole('button', { name: 'Increase Large loose eggs' }))
    await expect(canvas.getByLabelText('Large loose eggs')).toHaveValue('1')
    await expect(args['onUpdate:eggs']).toHaveBeenLastCalledWith(31)
  },
}

export const WithMinEggs: Story = {
  args: {
    modelValue: { trays: 6, loose: 1 },
    minEggs: 180,
  },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole('button', { name: 'Decrease Large trays' })).toBeDisabled()
    const decLoose = canvas.getByRole('button', { name: 'Decrease Large loose eggs' })
    await expect(decLoose).toBeEnabled()
    await userEvent.click(decLoose)
    await expect(args['onUpdate:eggs']).toHaveBeenLastCalledWith(180)
    await expect(decLoose).toBeDisabled()
  },
}

export const WithMaxEggs: Story = {
  args: {
    modelValue: { trays: 3, loose: 0 },
    maxEggs: 120,
  },
  play: async ({ canvas, args }) => {
    const incTrays = canvas.getByRole('button', { name: 'Increase Large trays' })
    await expect(incTrays).toBeEnabled()
    await userEvent.click(incTrays)
    await expect(args['onUpdate:eggs']).toHaveBeenLastCalledWith(120)
    await expect(incTrays).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Increase Large loose eggs' })).toBeDisabled()
  },
}

export const DozenCarton: Story = {
  args: {
    eggsPerTray: 12,
    modelValue: { trays: 2, loose: 11 },
  },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole('button', { name: 'Increase Large loose eggs' })).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Increase Large trays' }))
    await expect(args['onUpdate:eggs']).toHaveBeenLastCalledWith(47)
  },
}

export const WithError: Story = {
  args: {
    modelValue: { trays: 1, loose: 35 },
    error: 'Loose eggs must be under 30 for a 30-egg tray.',
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}
