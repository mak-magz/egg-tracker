import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import LandingPhonePreview from './LandingPhonePreview.vue'

const meta: Meta<typeof LandingPhonePreview> = {
  title: 'Landing/LandingPhonePreview',
  component: LandingPhonePreview,
  tags: ['autodocs'],
  args: {
    eggsPerTray: 30,
    online: false,
    syncing: false,
    queuedBatches: 0,
    onSave: fn(),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText('Log production')).toBeInTheDocument()
    await expect(canvas.getByText('Good: 2 trays + 6')).toBeInTheDocument()
    await expect(canvas.getByText('Offline')).toBeInTheDocument()

    const incBtn = canvas.getByRole('button', { name: 'Increase Small trays' })
    await userEvent.click(incBtn)
    await expect(canvas.getByText('Good: 3 trays + 6')).toBeInTheDocument()

    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(args.onSave).toHaveBeenCalled()
  },
}

export const QueuedOffline: Story = {
  args: {
    online: false,
    queuedBatches: 2,
  },
}

export const CloudSynced: Story = {
  args: {
    online: true,
    queuedBatches: 0,
  },
}

export const Dark: Story = {
  parameters: {
    backgrounds: { default: 'dark' },
  },
  render: args => ({
    components: { LandingPhonePreview },
    setup() {
      return { args }
    },
    template: `
      <div class="dark bg-slate-950 p-6 rounded-2xl">
        <LandingPhonePreview v-bind="args" />
      </div>
    `,
  }),
}

export const Mobile: Story = {
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
  },
}
