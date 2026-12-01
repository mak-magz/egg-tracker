import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, within } from 'storybook/test'
import SyncConflictsModal from './SyncConflictsModal.vue'
import { useSync } from '../composables/useSync'
import {
  STORY_FAILED_MUTATIONS,
  setStorybookSyncState,
  withStorybookSetup,
} from '../../.storybook/story-helpers'

const meta: Meta<typeof SyncConflictsModal> = {
  title: 'Sync/SyncConflictsModal',
  component: SyncConflictsModal,
  tags: ['autodocs'],
  render: () => ({
    components: { SyncConflictsModal },
    setup() {
      const { openConflictsModal } = useSync()
      return { openConflictsModal }
    },
    template: `
      <div>
        <UButton
          color="error"
          variant="soft"
          icon="i-lucide-wrench"
          label="Review Sync Issues"
          @click="openConflictsModal()"
        />
        <SyncConflictsModal />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      failedMutations: STORY_FAILED_MUTATIONS,
      conflictsModalOpen: false,
    })),
  ],
}

export const WithConflictsOpen: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      failedMutations: STORY_FAILED_MUTATIONS,
      conflictsModalOpen: true,
    })),
  ],
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '580px',
      },
    },
  },
  play: async () => {
    const body = within(document.body)
    await expect(await body.findByText('Sale #208 · Aling Nena Store')).toBeInTheDocument()
    await expect(await body.findByRole('button', { name: 'Backup JSON' })).toBeInTheDocument()
    await expect(await body.findByRole('button', { name: 'Retry All' })).toBeInTheDocument()
    const rejectedBadges = await body.findAllByText(/Cloud rejected:/)
    await expect(rejectedBadges.length).toBeGreaterThan(0)
  },
}

export const DiscardConfirmationOpen: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      failedMutations: STORY_FAILED_MUTATIONS,
      conflictsModalOpen: true,
    })),
  ],
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '580px',
      },
    },
  },
  play: async () => {
    const body = within(document.body)
    const discardButtons = await body.findAllByRole('button', { name: 'Discard' })
    await userEvent.click(discardButtons[0]!)
    await expect(await body.findByText(/Discard unsynced change\?/)).toBeInTheDocument()
  },
}

export const AllResolvedOpen: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookSyncState({
      failedMutations: [],
      conflictsModalOpen: true,
    })),
  ],
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '580px',
      },
    },
  },
  play: async () => {
    const body = within(document.body)
    await expect(await body.findByText('All sync issues resolved!')).toBeInTheDocument()
  },
}
