import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import InviteRequestForm from './InviteRequestForm.vue'

const meta: Meta<typeof InviteRequestForm> = {
  title: 'Landing/InviteRequestForm',
  component: InviteRequestForm,
  tags: ['autodocs'],
  render: args => ({
    components: { InviteRequestForm },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-lg mx-auto p-6 rounded-2xl border border-default bg-default">
        <InviteRequestForm v-bind="args" />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    submitRequest: fn(async () => ({ ok: true as const })),
  },
}

export const ValidationError: Story = {
  args: {
    submitRequest: fn(async () => ({ ok: true as const })),
  },
  play: async ({ canvas, args }) => {
    const submitBtn = canvas.getByRole('button', { name: /Request Cloud Sync Invite/i })
    await userEvent.click(submitBtn)
    await expect(canvas.getByText('Enter your email address.')).toBeInTheDocument()
    await expect(args.submitRequest).not.toHaveBeenCalled()

    const emailInput = canvas.getByLabelText(/Email address/i)
    await userEvent.type(emailInput, 'not-an-email')
    await userEvent.click(submitBtn)
    await expect(canvas.getByText('Enter a valid email address.')).toBeInTheDocument()
    await expect(args.submitRequest).not.toHaveBeenCalled()
  },
}

export const Submitting: Story = {
  args: {
    submitRequest: fn(() => new Promise<{ ok: true }>(() => {})),
  },
  play: async ({ canvas }) => {
    const emailInput = canvas.getByLabelText(/Email address/i)
    await userEvent.type(emailInput, 'maria@sunrisefarm.ph')
    const submitBtn = canvas.getByRole('button', { name: /Request Cloud Sync Invite/i })
    await userEvent.click(submitBtn)
    await expect(canvas.getByRole('button', { name: /Submitting/i })).toBeDisabled()
  },
}

export const Success: Story = {
  args: {
    submitRequest: fn(async () => ({ ok: true as const })),
  },
  play: async ({ canvas, args }) => {
    const emailInput = canvas.getByLabelText(/Email address/i)
    const farmInput = canvas.getByLabelText(/Farm name/i)
    await userEvent.type(emailInput, 'maria@sunrisefarm.ph')
    await userEvent.type(farmInput, 'Sunrise Poultry Farm')
    await userEvent.click(canvas.getByRole('button', { name: /Request Cloud Sync Invite/i }))
    await expect(args.submitRequest).toHaveBeenCalledWith({
      email: 'maria@sunrisefarm.ph',
      farmName: 'Sunrise Poultry Farm',
      website: undefined,
    })
    await expect(canvas.getByText('You\'re on the early-access list')).toBeInTheDocument()
    await expect(canvas.getByRole('link', { name: /Try Free Offline/i })).toBeInTheDocument()
  },
}

export const RateLimited: Story = {
  args: {
    submitRequest: fn(async () => {
      throw { statusCode: 429, data: { code: 'rate_limited' } }
    }),
  },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText(/Email address/i), 'maria@sunrisefarm.ph')
    await userEvent.click(canvas.getByRole('button', { name: /Request Cloud Sync Invite/i }))
    await expect(canvas.getByText('Too many requests')).toBeInTheDocument()
    await expect(canvas.getByLabelText(/Email address/i)).toHaveValue('maria@sunrisefarm.ph')
  },
}

export const ServerError: Story = {
  args: {
    submitRequest: fn(async () => {
      throw { statusCode: 500 }
    }),
  },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText(/Email address/i), 'maria@sunrisefarm.ph')
    await userEvent.type(canvas.getByLabelText(/Farm name/i), 'Sunrise Farm')
    await userEvent.click(canvas.getByRole('button', { name: /Request Cloud Sync Invite/i }))
    await expect(canvas.getByText(/Couldn't send your request right now/i)).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    await expect(canvas.getByLabelText(/Email address/i)).toHaveValue('maria@sunrisefarm.ph')
    await expect(canvas.getByLabelText(/Farm name/i)).toHaveValue('Sunrise Farm')
  },
}

export const Mobile: Story = {
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
  },
  args: {
    submitRequest: fn(async () => ({ ok: true as const })),
  },
}
