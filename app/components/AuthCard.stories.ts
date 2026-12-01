import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import AuthBanner from './AuthBanner.vue'
import AuthCard from './AuthCard.vue'
import PasswordInput from './PasswordInput.vue'

const meta: Meta<typeof AuthCard> = {
  title: 'Auth/AuthCard',
  component: AuthCard,
  tags: ['autodocs'],
  args: {
    title: 'Sign in to Tamago',
    description: 'Sync your farm records across devices.',
  },
  render: args => ({
    components: { AuthCard, PasswordInput },
    setup() {
      const email = ref('owner@sunrise-eggs.test')
      const password = ref('')
      return { args, email, password }
    },
    template: `
      <AuthCard v-bind="args">
        <div class="flex flex-col gap-4">
          <UFormField label="Email" size="xl">
            <UInput v-model="email" type="email" size="xl" class="w-full" />
          </UFormField>
          <UFormField label="Password" size="xl">
            <PasswordInput v-model="password" placeholder="Enter your password" />
          </UFormField>
          <UButton size="xl" block label="Sign in" class="justify-center" />
        </div>
      </AuthCard>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithErrorBanner: Story = {
  render: args => ({
    components: { AuthBanner, AuthCard, PasswordInput },
    setup() {
      const email = ref('owner@sunrise-eggs.test')
      const password = ref('wrong-password')
      return { args, email, password }
    },
    template: `
      <AuthCard v-bind="args">
        <AuthBanner
          message="Incorrect email or password. Please try again."
          tone="error"
        />
        <div class="flex flex-col gap-4">
          <UFormField label="Email" size="xl">
            <UInput v-model="email" type="email" size="xl" class="w-full" />
          </UFormField>
          <UFormField label="Password" size="xl">
            <PasswordInput v-model="password" placeholder="Enter your password" />
          </UFormField>
          <UButton size="xl" block label="Sign in" class="justify-center" />
        </div>
      </AuthCard>
    `,
  }),
}

export const WithoutDescription: Story = {
  args: {
    title: 'Reset password',
    description: undefined,
  },
  render: args => ({
    components: { AuthCard },
    setup() {
      const email = ref('')
      return { args, email }
    },
    template: `
      <AuthCard v-bind="args">
        <div class="flex flex-col gap-4">
          <UFormField label="Email" size="xl">
            <UInput v-model="email" type="email" placeholder="you@example.com" size="xl" class="w-full" />
          </UFormField>
          <UButton size="xl" block label="Send reset link" class="justify-center" />
        </div>
      </AuthCard>
    `,
  }),
}
