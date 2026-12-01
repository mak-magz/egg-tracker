import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { setStorybookRoute, withStorybookSetup } from '../../.storybook/story-helpers'
import AppMoreSheet from './AppMoreSheet.vue'

const meta: Meta<typeof AppMoreSheet> = {
  title: 'Navigation/AppMoreSheet',
  component: AppMoreSheet,
  tags: ['autodocs'],
  args: {
    open: false,
  },
  globals: {
    viewport: {
      value: 'mobileBarnside',
      isRotated: false,
    },
  },
  render: args => ({
    components: { AppMoreSheet },
    setup() {
      const open = ref(args.open)
      watch(() => args.open, (v) => {
        open.value = v
      })
      return { open }
    },
    template: `
      <div>
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-ellipsis"
          label="Open More Sheet"
          @click="open = true"
        />
        <AppMoreSheet v-model:open="open" />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const body = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Open More Sheet' }))
    const dialog = await body.findByRole('dialog')
    const dialogScope = within(dialog)
    await waitFor(async () => {
      await expect(dialogScope.getByText('Inventory')).toBeVisible()
      await expect(dialogScope.getByText('Clients')).toBeVisible()
    })
  },
}

export const Open: Story = {
  args: {
    open: true,
  },
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '360px',
      },
    },
  },
}

export const ClientsCurrentRoute: Story = {
  args: {
    open: true,
  },
  decorators: [
    withStorybookSetup(() => setStorybookRoute('/farm/clients')),
  ],
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: '360px',
      },
    },
  },
  play: async () => {
    const body = within(document.body)
    const dialog = await body.findByRole('dialog')
    const dialogScope = within(dialog)
    await waitFor(async () => {
      await expect(dialogScope.getByText('Current')).toBeVisible()
    })
    await expect(dialogScope.getByRole('link', { name: /Clients/ })).toHaveAttribute('aria-current', 'page')
  },
}
