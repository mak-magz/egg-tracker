import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect } from 'storybook/test'
import AdminTablePagination from './AdminTablePagination.vue'

const meta: Meta<typeof AdminTablePagination> = {
  title: 'Admin/AdminTablePagination',
  component: AdminTablePagination,
  tags: ['autodocs'],
  args: {
    page: 1,
    limit: 20,
    total: 84,
    pageSizeOptions: [10, 20, 50],
    showPageSize: true,
    loading: false,
    compact: false,
  },
  render: args => ({
    components: { AdminTablePagination },
    setup() {
      const page = ref(args.page)
      const limit = ref(args.limit)
      watch(() => args.page, v => (page.value = v))
      watch(() => args.limit, v => (limit.value = v))
      return {
        args,
        page,
        limit,
        onPage(next: number) {
          page.value = next
        },
        onLimit(next: number) {
          limit.value = next
        },
      }
    },
    template: `
      <AdminTablePagination
        v-bind="args"
        :page="page"
        :limit="limit"
        @update:page="onPage"
        @update:limit="onLimit"
      />
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('Showing 1–20 of 84')).toBeInTheDocument()
    await expect(canvas.getByRole('navigation', { name: 'Pagination' })).toBeInTheDocument()
  },
}

export const SinglePage: Story = {
  args: {
    page: 1,
    limit: 20,
    total: 12,
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('Showing 1–12 of 12')).toBeInTheDocument()
    await expect(canvas.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  },
}

export const HiddenWhenEmpty: Story = {
  args: {
    page: 1,
    limit: 20,
    total: 0,
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/Showing/)).not.toBeInTheDocument()
  },
}

export const Loading: Story = {
  args: {
    page: 2,
    limit: 20,
    total: 84,
    loading: true,
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('Showing 21–40 of 84')).toBeInTheDocument()
  },
}

export const Compact: Story = {
  args: {
    page: 3,
    limit: 20,
    total: 120,
    compact: true,
  },
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('Showing 41–60 of 120')).toBeInTheDocument()
  },
}
