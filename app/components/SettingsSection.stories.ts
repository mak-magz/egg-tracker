import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import SettingsSection from './SettingsSection.vue'

const meta: Meta<typeof SettingsSection> = {
  title: 'Settings/SettingsSection',
  component: SettingsSection,
  tags: ['autodocs'],
  args: {
    title: 'Egg sizes',
    help: 'Sizes appear in this order when logging production and sales.',
    busy: false,
  },
  render: args => ({
    components: { SettingsSection },
    setup() {
      return { args }
    },
    template: `
      <SettingsSection v-bind="args">
        <p class="text-base text-default">
          Section content goes inside this card.
        </p>
      </SettingsSection>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  globals: {
    viewport: {
      value: 'desktop',
      isRotated: false,
    },
  },
}

export const MobileNarrow: Story = {
  globals: {
    viewport: {
      value: 'mobileBarnside',
      isRotated: false,
    },
  },
  render: args => ({
    components: { SettingsSection },
    setup() {
      return { args }
    },
    template: `
      <div class="max-w-sm">
        <SettingsSection v-bind="args">
          <p class="text-base text-default">
            Section content goes inside this card.
          </p>
        </SettingsSection>
      </div>
    `,
  }),
}

export const Busy: Story = {
  args: {
    busy: true,
  },
}
