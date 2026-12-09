import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent } from 'storybook/test'
import PasswordInput from './PasswordInput.vue'

interface PasswordInputStoryArgs {
  modelValue?: string
  placeholder?: string
  disabled?: boolean
}

const meta: Meta<PasswordInputStoryArgs> = {
  title: 'Auth/PasswordInput',
  component: PasswordInput,
  tags: ['autodocs'],
  args: {
    modelValue: '',
    placeholder: '',
    disabled: false,
  },
  argTypes: {
    modelValue: { control: 'text' },
    placeholder: { control: 'text' },
    disabled: { control: 'boolean' },
  },
  render: args => ({
    components: { PasswordInput },
    setup() {
      const value = ref(args.modelValue ?? '')
      watch(() => args.modelValue, (v) => {
        value.value = v ?? ''
      })
      return { args, value }
    },
    template: `
      <div class="max-w-sm">
        <PasswordInput
          v-model="value"
          :placeholder="args.placeholder"
          :disabled="args.disabled"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    placeholder: 'Enter password',
  },
  play: async ({ canvas }) => {
    const input = canvas.getByPlaceholderText('Enter password')
    await expect(input).toHaveAttribute('type', 'password')
    await userEvent.click(canvas.getByRole('button', { name: 'Show password' }))
    await expect(input).toHaveAttribute('type', 'text')
    await userEvent.click(canvas.getByRole('button', { name: 'Hide password' }))
    await expect(input).toHaveAttribute('type', 'password')
  },
}

export const WithValue: Story = {
  args: {
    modelValue: 'sunrise-eggs-2026',
  },
  play: async ({ canvas }) => {
    const input = canvas.getByDisplayValue('sunrise-eggs-2026')
    await expect(input).toHaveAttribute('type', 'password')
    await userEvent.click(canvas.getByRole('button', { name: 'Show password' }))
    await expect(input).toHaveAttribute('type', 'text')
  },
}

export const Disabled: Story = {
  args: {
    modelValue: 'sunrise-eggs-2026',
    disabled: true,
  },
}
