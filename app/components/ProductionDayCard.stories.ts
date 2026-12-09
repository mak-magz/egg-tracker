import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { expect, fn, userEvent, within } from 'storybook/test'
import type { ProductionDay } from '#shared/types/api'
import ProductionDayCard from './ProductionDayCard.vue'
import { setStorybookFarm, withStorybookSetup } from '../../.storybook/story-helpers'

const TODAY_DAY: ProductionDay = {
  date: '2026-11-30',
  good: [
    { sizeId: 'size-small', eggs: 180 },
    { sizeId: 'size-medium', eggs: 360 },
    { sizeId: 'size-large', eggs: 420 },
    { sizeId: 'size-jumbo', eggs: 150 },
  ],
  goodTotal: 1110,
  rejects: 24,
}

const PAST_DAY_NO_REJECTS: ProductionDay = {
  date: '2026-11-29',
  good: [
    { sizeId: 'size-small', eggs: 150 },
    { sizeId: 'size-medium', eggs: 330 },
    { sizeId: 'size-large', eggs: 390 },
  ],
  goodTotal: 870,
  rejects: 0,
}

const REJECTS_ONLY_DAY: ProductionDay = {
  date: '2026-11-28',
  good: [],
  goodTotal: 0,
  rejects: 18,
}

const WITH_ARCHIVED_SIZE_DAY: ProductionDay = {
  date: '2026-11-27',
  good: [
    { sizeId: 'size-small', eggs: 150 },
    { sizeId: 'size-large', eggs: 300 },
    { sizeId: 'size-peewee', eggs: 90 },
  ],
  goodTotal: 540,
  rejects: 12,
}

const meta: Meta<typeof ProductionDayCard> = {
  title: 'Production/ProductionDayCard',
  component: ProductionDayCard,
  tags: ['autodocs'],
  args: {
    day: TODAY_DAY,
    today: '2026-11-30',
    eggsPerTray: 30,
    expanded: false,
    highlighted: false,
    onEdit: fn(),
    onDelete: fn(),
  },
  render: args => ({
    components: { ProductionDayCard },
    setup() {
      const expanded = ref(args.expanded)
      watch(() => args.expanded, (v) => {
        expanded.value = v
      })
      return { args, expanded }
    },
    template: `
      <div class="max-w-xl">
        <ProductionDayCard
          v-bind="args"
          :expanded="expanded"
          @toggle="expanded = !expanded"
        />
      </div>
    `,
  }),
}

export default meta
type Story = StoryObj<typeof meta>

export const Collapsed: Story = {
  play: async ({ canvas, args }) => {
    const body = within(document.body)
    const toggleBtn = canvas.getByRole('button', { name: /^Today · Nov 30,/i })
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggleBtn)
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true')
    await expect(canvas.getByText('Collection Breakdown')).toBeVisible()

    const actionsBtn = canvas.getByRole('button', { name: /Actions for Today · Nov 30/i })
    await userEvent.click(actionsBtn)
    await userEvent.click(await body.findByRole('menuitem', { name: 'Edit day' }))
    await expect(args.onEdit).toHaveBeenCalledTimes(1)

    await userEvent.click(actionsBtn)
    await userEvent.click(await body.findByRole('menuitem', { name: 'Delete day' }))
    await expect(args.onDelete).toHaveBeenCalledTimes(1)
  },
}

export const Expanded: Story = {
  args: {
    expanded: true,
  },
}

export const PastDayNoRejects: Story = {
  args: {
    day: PAST_DAY_NO_REJECTS,
    expanded: true,
  },
}

export const RejectsOnlyDay: Story = {
  args: {
    day: REJECTS_ONLY_DAY,
    expanded: true,
  },
}

export const WithArchivedSize: Story = {
  args: {
    day: WITH_ARCHIVED_SIZE_DAY,
    expanded: true,
  },
}

export const DozenCarton: Story = {
  decorators: [withStorybookSetup(() => setStorybookFarm({ eggsPerTray: 12 }))],
  args: {
    eggsPerTray: 12,
    expanded: true,
  },
}

export const Highlighted: Story = {
  args: {
    highlighted: true,
  },
}
