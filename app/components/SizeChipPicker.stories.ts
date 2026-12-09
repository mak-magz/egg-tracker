import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent } from 'storybook/test'
import { STORY_SIZES } from '../../.storybook/story-helpers'
import SizeChipPicker from './SizeChipPicker.vue'
import type { SizeChipOption } from './SizeChipPicker.vue'

const activeOptions: SizeChipOption[] = STORY_SIZES
  .filter(s => s.active)
  .map(s => ({
    id: s.id,
    name: s.name,
    colorSlot: s.colorSlot,
    archived: false,
  }))

const manyOptions: SizeChipOption[] = [
  ...activeOptions,
  { id: 'size-pullet', name: 'Pullet', colorSlot: 4, archived: false },
  { id: 'size-xl', name: 'Extra Large', colorSlot: 5, archived: false },
  { id: 'size-super', name: 'Super Jumbo', colorSlot: 6, archived: false },
]

const meta: Meta<typeof SizeChipPicker> = {
  title: 'Sizes/SizeChipPicker',
  component: SizeChipPicker,
  tags: ['autodocs'],
  args: {
    modelValue: 'size-large',
    options: activeOptions,
    usedIds: [],
    name: 'story-size-picker',
    groupLabel: 'Egg size',
    disabled: false,
  },
  render: (args, ctx) => ({
    components: { SizeChipPicker },
    setup() {
      const selected = ref<string | null>(args.modelValue)
      watch(() => args.modelValue, (v) => {
        selected.value = v
      })
      const pickerName = computed(() => `${args.name}-${ctx.id}`)
      return { args, selected, pickerName }
    },
    template: `
      <div class="max-w-lg">
        <SizeChipPicker
          v-bind="args"
          :name="pickerName"
          v-model="selected"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const mediumRadio = canvas.getByRole('radio', { name: /Medium/ })
    await expect(mediumRadio).not.toBeChecked()
    await userEvent.click(canvas.getByText('Medium'))
    await expect(mediumRadio).toBeChecked()
  },
}

export const WithUsedAndArchived: Story = {
  args: {
    modelValue: 'size-peewee',
    usedIds: ['size-small'],
    options: [
      ...activeOptions,
      { id: 'size-peewee', name: 'Peewee', colorSlot: 4, archived: true },
    ],
  },
  play: async ({ canvas }) => {
    const smallRadio = canvas.getByRole('radio', { name: /Small/ })
    await expect(smallRadio).toBeDisabled()
    const mediumRadio = canvas.getByRole('radio', { name: /Medium/ })
    await userEvent.click(canvas.getByText('Medium'))
    await expect(mediumRadio).toBeChecked()
  },
}

export const OrderWording: Story = {
  args: {
    modelValue: 'size-large',
    usedIds: ['size-small'],
    usedLabel: 'In this order',
  },
}

export const SelectFallback: Story = {
  args: {
    modelValue: 'size-large',
    options: manyOptions,
    usedIds: ['size-small'],
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}
