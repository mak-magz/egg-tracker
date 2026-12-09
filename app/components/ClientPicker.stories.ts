import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { STORY_CLIENTS } from '../../.storybook/story-helpers'
import ClientPicker from './ClientPicker.vue'
import type { ClientPickerOption } from './ClientPicker.vue'

const options: ClientPickerOption[] = STORY_CLIENTS.map(c => ({
  id: c.id,
  name: c.name,
  inactive: !c.active,
}))

const activeOptions = options.filter(c => !c.inactive)

const meta: Meta<typeof ClientPicker> = {
  title: 'Clients/ClientPicker',
  component: ClientPicker,
  tags: ['autodocs'],
  args: {
    'modelValue': null,
    'options': activeOptions,
    'optional': true,
    'disabled': false,
    'placeholder': 'Walk-in (optional)',
    'onAdd-new': fn(),
  },
  render: args => ({
    components: { ClientPicker },
    setup() {
      const value = ref<string | null>(args.modelValue)
      watch(() => args.modelValue, (v) => {
        value.value = v
      })
      return { args, value }
    },
    template: `
      <div class="max-w-sm">
        <ClientPicker
          v-bind="args"
          v-model="value"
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
    await userEvent.click(canvas.getByRole('button', { name: /Walk-in \(optional\)/i }))
    const searchInput = await body.findByPlaceholderText('Search clients…')
    await userEvent.type(searchInput, 'Lola Rosa')
    const addNewOption = await body.findByText('Add "Lola Rosa" as a new client')
    await waitFor(async () => {
      await expect(addNewOption).toBeVisible()
    })
    await userEvent.click(addNewOption)
    await expect(args['onAdd-new']).toHaveBeenCalledWith('Lola Rosa')
  },
}

export const SelectedOptional: Story = {
  args: {
    modelValue: STORY_CLIENTS[0]!.id,
  },
  play: async ({ canvas }) => {
    const clearBtn = canvas.getByRole('button', { name: 'Remove client' })
    await expect(clearBtn).toBeVisible()
    await userEvent.click(clearBtn)
    await expect(canvas.queryByRole('button', { name: 'Remove client' })).toBeNull()
  },
}

export const Required: Story = {
  args: {
    modelValue: STORY_CLIENTS[1]!.id,
    optional: false,
    placeholder: 'Select a client',
  },
}

export const WithInactiveSelected: Story = {
  args: {
    modelValue: STORY_CLIENTS[3]!.id,
    options,
    optional: false,
  },
}

export const EmptyOptions: Story = {
  args: {
    options: [],
  },
}

export const Disabled: Story = {
  args: {
    modelValue: STORY_CLIENTS[0]!.id,
    disabled: true,
  },
}
