import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import SyncStatusPill from './SyncStatusPill.vue'
import {
  STORY_FAILED_MUTATIONS,
  setStorybookSyncState,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const meta: Meta<typeof SyncStatusPill> = {
  title: 'Sync/SyncStatusPill',
  component: SyncStatusPill,
  tags: ['autodocs'],
  decorators: [
    () => ({
      template: '<div class="flex justify-end py-2"><story /></div>',
    }),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      status: 'local_only',
      pendingCount: 0,
      failedMutations: [],
    })),
  ],
}

export const Synced: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      status: 'synced',
      pendingCount: 0,
      lastSyncedAt: '2026-11-30T16:42:00.000Z',
      failedMutations: [],
    })),
  ],
}

export const Syncing: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      status: 'syncing',
      pendingCount: 2,
      failedMutations: [],
    })),
  ],
}

export const Offline: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      status: 'offline',
      pendingCount: 0,
      failedMutations: [],
    })),
  ],
}

export const OfflineWithChanges: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      status: 'offline_changes',
      pendingCount: 3,
      failedMutations: [],
    })),
  ],
}

export const SyncError: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      status: 'error',
      pendingCount: 2,
      lastError: 'Connection timed out while contacting cloud sync.',
      failedMutations: [],
    })),
  ],
}

export const FailedConflicts: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      status: 'error',
      pendingCount: 0,
      failedMutations: STORY_FAILED_MUTATIONS,
    })),
  ],
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Sync status' })
    await userEvent.click(trigger)
    const body = within(document.body)
    await expect(await body.findByRole('button', { name: /Review Sync Issues \(2\)/ })).toBeInTheDocument()
  },
}
