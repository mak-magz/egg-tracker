import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import AdminUserTransferModal from './AdminUserTransferModal.vue'
import { STORY_ADMIN_USERS } from '../../../.storybook/story-helpers'

const meta: Meta<typeof AdminUserTransferModal> = {
  title: 'Admin/AdminUserTransferModal',
  component: AdminUserTransferModal,
  tags: ['autodocs'],
  args: {
    open: false,
    user: STORY_ADMIN_USERS[1]!,
  },
  render: args => ({
    components: { AdminUserTransferModal },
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
          variant="outline"
          icon="i-lucide-user-check"
          label="Open User Assignment"
          @click="open = true"
        />
        <AdminUserTransferModal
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

export const AssignUnlinkedUserOpen: Story = {
  args: {
    open: true,
    user: STORY_ADMIN_USERS[1]!,
    onAssigned: fn(),
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '480px',
      },
    },
  },
  play: async ({ args }) => {
    const body = within(document.body)
    const confirmBtn = await body.findByRole('button', { name: 'Confirm Assignment' })
    await userEvent.click(confirmBtn)
    await expect(args.onAssigned).toHaveBeenCalledTimes(1)
  },
}

export const TransferExistingUserOpen: Story = {
  args: {
    open: true,
    user: STORY_ADMIN_USERS[0]!,
    onAssigned: fn(),
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '480px',
      },
    },
  },
  play: async ({ args }) => {
    const body = within(document.body)
    await expect(await body.findByText('CAUTION: DATA ACCESS TRANSFER')).toBeInTheDocument()

    const selectTrigger = await body.findByRole('combobox')
    await userEvent.click(selectTrigger)

    const goldenOption = await body.findByRole('option', { name: /Golden Yolk Poultry/ })
    await userEvent.click(goldenOption)

    const confirmBtn = await body.findByRole('button', { name: 'Confirm Transfer' })
    await userEvent.click(confirmBtn)
    await expect(args.onAssigned).toHaveBeenCalledTimes(1)
  },
}
