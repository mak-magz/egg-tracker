import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { STORY_FARM, STORY_ME } from '../../.storybook/story-helpers'
import AppAccountSummary from './AppAccountSummary.vue'

const meta: Meta<typeof AppAccountSummary> = {
  title: 'Core/AppAccountSummary',
  component: AppAccountSummary,
  tags: ['autodocs'],
  args: {
    farmName: STORY_FARM.name,
    email: STORY_ME.email,
    compact: false,
  },
  decorators: [
    () => ({
      template: '<div class="max-w-xs"><story /></div>',
    }),
  ],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Compact: Story = {
  args: {
    compact: true,
  },
}

export const LocalFarm: Story = {
  args: {
    email: '',
  },
}

export const SingleWordFarm: Story = {
  args: {
    farmName: 'Tamago',
  },
}

export const BlankFallback: Story = {
  args: {
    farmName: '',
    email: '',
  },
}

export const LongName: Story = {
  args: {
    farmName: 'Golden Valley Heritage Poultry Farm',
    email: 'owner.very.long.email@golden-valley.example.com',
  },
}
