import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import UpgradeModal from './UpgradeModal.vue'

const meta: Meta<typeof UpgradeModal> = {
  title: 'Auth/UpgradeModal',
  component: UpgradeModal,
  tags: ['autodocs'],
  args: {
    open: false,
  },
  render: args => ({
    components: { UpgradeModal },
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
          color="primary"
          icon="i-lucide-cloud"
          label="Upgrade to Cloud Sync"
          @click="open = true"
        />
        <UpgradeModal
          v-bind="args"
          v-model:open="open"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}

export const RegisterOpen: Story = {
  args: {
    open: true,
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '620px',
      },
    },
  },
}

export const SignInModeOpen: Story = {
  args: {
    open: true,
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '620px',
      },
    },
  },
  play: async () => {
    const body = within(document.body)
    const switchBtn = await body.findByRole('button', { name: 'Already have a cloud account? Sign in' })
    await userEvent.click(switchBtn)
    await expect(await body.findByRole('button', { name: 'Sign in & Sync' })).toBeInTheDocument()
  },
}

export const ServiceUnavailableError: Story = {
  args: {
    open: true,
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '620px',
      },
    },
  },
  play: async () => {
    const origFetch = globalThis.fetch.bind(globalThis)
    globalThis.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (url.includes('identitytoolkit.googleapis.com')) {
        throw new TypeError('Failed to fetch')
      }
      return origFetch(input, init)
    }

    try {
      const body = within(document.body)
      const inviteInput = await body.findByPlaceholderText('e.g. TMG-XXXX-XXXX')
      const emailInput = await body.findByPlaceholderText('owner@example.com')
      const passwordInput = await body.findByPlaceholderText('Min 8 characters')

      await userEvent.type(inviteInput, 'TMG-SUNR-4821')
      await userEvent.type(emailInput, 'owner@sunrise-eggs.test')
      await userEvent.type(passwordInput, 'password123')

      const submitBtn = await body.findByRole('button', { name: 'Create & Sync' })
      await userEvent.click(submitBtn)

      await expect(
        await body.findByText(
          /Authentication service is unavailable\.|Couldn't connect\.|Something went wrong\. Try again\.|Upgrade failed\. Please try again\./,
          {},
          { timeout: 5000 },
        ),
      ).toBeInTheDocument()
    }
    finally {
      globalThis.fetch = origFetch
    }
  },
}
