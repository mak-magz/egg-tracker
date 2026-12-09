import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import OpfsLockOverlay from './OpfsLockOverlay.vue'
import {
  setStorybookOpfsLock,
  setStorybookRoute,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const meta: Meta<typeof OpfsLockOverlay> = {
  title: 'Sync/OpfsLockOverlay',
  component: OpfsLockOverlay,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const Locked: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookOpfsLock({
      locked: true,
      retryResult: false,
    })),
  ],
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '420px',
      },
    },
  },
  play: async () => {
    const body = within(document.body)
    const retryBtn = await body.findByRole('button', { name: 'Retry Connection' })
    await userEvent.click(retryBtn)
    await expect(await body.findByText('Still locked by another tab')).toBeInTheDocument()
  },
}

export const Retrying: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookOpfsLock({
      locked: true,
      retrying: true,
      retryResult: false,
    })),
  ],
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '420px',
      },
    },
  },
}

export const HiddenOnAdminRoute: Story = {
  decorators: [
    withStorybookSetup(() => {
      setStorybookOpfsLock({ locked: true })
      setStorybookRoute('/admin')
    }),
  ],
  play: async ({ canvasElement }) => {
    await expect(canvasElement.textContent?.trim() ?? '').toBe('')
  },
}
