import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent } from 'storybook/test'
import type { ClientStatusFilter } from '#shared/utils/client-list'
import ClientsToolbar from './ClientsToolbar.vue'

const meta: Meta<typeof ClientsToolbar> = {
  title: 'Clients/ClientsToolbar',
  component: ClientsToolbar,
  tags: ['autodocs'],
  args: {
    search: '',
    status: 'all',
    disabled: false,
    filtering: false,
    shown: 4,
    total: 4,
    onClear: fn(),
  },
  render: args => ({
    components: { ClientsToolbar },
    setup() {
      const search = ref(args.search)
      const status = ref<ClientStatusFilter>(args.status)
      watch(() => args.search, (v) => {
        search.value = v
      })
      watch(() => args.status, (v) => {
        status.value = v
      })
      const filtering = computed(() => search.value.trim() !== '' || status.value !== 'all')
      function handleClear() {
        search.value = ''
        status.value = 'all'
      }
      return { args, search, status, filtering, handleClear }
    },
    template: `
      <div class="max-w-3xl">
        <ClientsToolbar
          v-bind="args"
          v-model:search="search"
          v-model:status="status"
          :filtering="filtering"
          @clear="handleClear"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const searchInput = canvas.getByRole('searchbox', { name: 'Search clients' })
    await userEvent.type(searchInput, 'Nena')
    const clearBtn = await canvas.findByRole('button', { name: 'Clear' })
    await expect(clearBtn).toBeVisible()
    await userEvent.click(clearBtn)
    await expect(args.onClear).toHaveBeenCalledTimes(1)
    await expect(searchInput).toHaveValue('')
  },
}

export const Filtering: Story = {
  args: {
    search: 'Nena',
    status: 'active',
    filtering: true,
    shown: 1,
    total: 4,
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}
