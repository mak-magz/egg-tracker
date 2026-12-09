import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, userEvent } from 'storybook/test'
import { setStorybookRoute, withStorybookSetup } from '../../.storybook/story-helpers'
import AppBottomTabs from './AppBottomTabs.vue'

const meta: Meta<typeof AppBottomTabs> = {
  title: 'Navigation/AppBottomTabs',
  component: AppBottomTabs,
  tags: ['autodocs'],
  args: {
    moreOpen: false,
  },
  globals: {
    viewport: {
      value: 'mobileBarnside',
      isRotated: false,
    },
  },
  render: args => ({
    components: { AppBottomTabs },
    setup() {
      const moreOpen = ref(args.moreOpen)
      watch(() => args.moreOpen, (v) => {
        moreOpen.value = v
      })
      return { args, moreOpen }
    },
    template: `
      <div class="max-w-[407px] border border-default rounded-xl overflow-hidden [&>nav]:!static [&>nav]:!block">
        <AppBottomTabs v-model:more-open="moreOpen" />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const moreBtn = canvas.getByRole('button', { name: 'More' })
    await expect(moreBtn).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(moreBtn)
    await expect(moreBtn).toHaveAttribute('aria-expanded', 'true')
  },
}

export const MoreActive: Story = {
  args: {
    moreOpen: true,
  },
}

export const ClientsRouteActive: Story = {
  decorators: [
    withStorybookSetup(() => setStorybookRoute('/farm/clients')),
  ],
  play: async ({ canvas }) => {
    const moreBtn = canvas.getByRole('button', { name: 'More, current: Clients' })
    await expect(moreBtn).toBeVisible()
    await userEvent.click(moreBtn)
    await expect(moreBtn).toHaveAttribute('aria-expanded', 'true')
  },
}
