import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import AdminInviteRequestsTab from './AdminInviteRequestsTab.vue'
import { useAdmin, type AdminInviteRequestItem } from '../../composables/useAdmin'
import { withStorybookSetup } from '../../../.storybook/story-helpers'

const SAMPLE_REQUESTS: AdminInviteRequestItem[] = [
  {
    id: 'req-1',
    email: 'maria@sunrisefarm.ph',
    farmName: 'Sunrise Poultry Farm',
    status: 'pending',
    createdAt: '2026-12-08T08:00:00.000Z',
    reviewedAt: null,
    reviewedByEmail: null,
    inviteCodeId: null,
    inviteCode: null,
    inviteExpiresAt: null,
    inviteStatus: null,
  },
  {
    id: 'req-2',
    email: 'juan@batangaseggs.com',
    farmName: 'Batangas Layer Farm',
    status: 'issued',
    createdAt: '2026-12-07T08:00:00.000Z',
    reviewedAt: '2026-12-07T09:00:00.000Z',
    reviewedByEmail: 'operator@tamago.farm',
    inviteCodeId: 'inv-2',
    inviteCode: 'TMG-8K2P-4Q9M',
    inviteExpiresAt: '2026-12-21T00:00:00.000Z',
    inviteStatus: 'active',
  },
  {
    id: 'req-3',
    email: 'test@spam.invalid',
    farmName: null,
    status: 'dismissed',
    createdAt: '2026-12-06T08:00:00.000Z',
    reviewedAt: '2026-12-06T10:00:00.000Z',
    reviewedByEmail: 'operator@tamago.farm',
    inviteCodeId: null,
    inviteCode: null,
    inviteExpiresAt: null,
    inviteStatus: null,
  },
]

function seedAdminRequests(items: AdminInviteRequestItem[], opts?: {
  status?: 'all' | 'pending' | 'issued' | 'dismissed'
  loading?: boolean
  error?: string | null
  pendingCount?: number
}) {
  const admin = useAdmin()
  admin.inviteRequests.value = structuredClone(items)
  admin.inviteRequestsTotal.value = items.length
  admin.inviteRequestsPage.value = 1
  admin.inviteRequestsLimit.value = 20
  admin.inviteRequestsStatus.value = opts?.status ?? 'all'
  admin.inviteRequestsSearch.value = ''
  admin.inviteRequestsLoading.value = opts?.loading ?? false
  admin.inviteRequestsError.value = opts?.error ?? null
  admin.inviteRequestsPendingCount.value = opts?.pendingCount ?? items.filter(i => i.status === 'pending').length
}

const meta: Meta<typeof AdminInviteRequestsTab> = {
  title: 'Admin/AdminInviteRequestsTab',
  component: AdminInviteRequestsTab,
  tags: ['autodocs'],
  args: {
    skipInitialFetch: true,
    fetchHandler: fn(async () => {}),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Populated: Story = {
  decorators: [
    withStorybookSetup(() => {
      seedAdminRequests(SAMPLE_REQUESTS, { status: 'all' })
    }),
  ],
  args: {
    issueHandler: fn(async (id: string) => {
      const admin = useAdmin()
      const updated: AdminInviteRequestItem = {
        ...SAMPLE_REQUESTS[0]!,
        id,
        status: 'issued',
        inviteCodeId: 'inv-new',
        inviteCode: 'TMG-9X3L-7R2A',
        inviteExpiresAt: '2026-12-22T00:00:00.000Z',
        inviteStatus: 'active',
      }
      admin.inviteRequests.value = admin.inviteRequests.value.map(r => (r.id === id ? updated : r))
      admin.inviteRequestsPendingCount.value = 0
      return {
        request: updated,
        inviteCode: {
          code: 'TMG-9X3L-7R2A',
          email: updated.email,
          expiresAt: updated.inviteExpiresAt,
        },
      }
    }),
  },
  play: async ({ canvas, args }) => {
    const issueButtons = canvas.getAllByRole('button', { name: 'Issue Invite Code' })
    await userEvent.click(issueButtons[0]!)
    await expect(args.issueHandler).toHaveBeenCalledWith('req-1')

    const body = within(document.body)
    await expect(body.getAllByText('TMG-9X3L-7R2A').length).toBeGreaterThan(0)
    await userEvent.click(body.getByRole('button', { name: 'Done' }))
  },
}

export const DismissFlow: Story = {
  decorators: [
    withStorybookSetup(() => {
      seedAdminRequests([SAMPLE_REQUESTS[0]!], { status: 'pending', pendingCount: 1 })
    }),
  ],
  args: {
    dismissHandler: fn(async (id: string) => {
      const admin = useAdmin()
      const updated: AdminInviteRequestItem = {
        ...SAMPLE_REQUESTS[0]!,
        id,
        status: 'dismissed',
      }
      admin.inviteRequests.value = []
      admin.inviteRequestsPendingCount.value = 0
      return { request: updated }
    }),
  },
  play: async ({ canvas, args }) => {
    const dismissButtons = canvas.getAllByRole('button', { name: 'Dismiss' })
    await userEvent.click(dismissButtons[0]!)

    const body = within(document.body)
    await expect(body.getByText('Dismiss invite request?')).toBeInTheDocument()
    await userEvent.click(body.getByRole('button', { name: 'Dismiss Request' }))
    await expect(args.dismissHandler).toHaveBeenCalledWith('req-1')
  },
}

export const Loading: Story = {
  decorators: [
    withStorybookSetup(() => {
      seedAdminRequests([], { status: 'pending', loading: true, pendingCount: 0 })
    }),
  ],
}

export const Empty: Story = {
  decorators: [
    withStorybookSetup(() => {
      seedAdminRequests([], { status: 'all', pendingCount: 0 })
    }),
  ],
}

export const FilterEmpty: Story = {
  decorators: [
    withStorybookSetup(() => {
      seedAdminRequests([], { status: 'pending', pendingCount: 0 })
    }),
  ],
}

export const ErrorState: Story = {
  decorators: [
    withStorybookSetup(() => {
      seedAdminRequests([], { status: 'pending', error: 'Failed to load invite requests', pendingCount: 0 })
    }),
  ],
}

export const Mobile: Story = {
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
  },
  decorators: [
    withStorybookSetup(() => {
      seedAdminRequests(SAMPLE_REQUESTS, { status: 'all' })
    }),
  ],
}
