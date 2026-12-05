# AGENTS.md

> See [GEMINI.md](./GEMINI.md) for full project rules, architectural specs, and domain invariants.

## Antigravity Workspace Guidelines

This repository (`magz-egg-tracker`) is configured for Google Antigravity and Gemini CLI.

- **Stack**: Nuxt 4 (hybrid: `ssr: false` SPA on `/farm/**` & auth routes, `ssr: true` on `/` & `/admin/**`) + Nitro + TypeScript + Firebase Auth + Turso (libSQL) via Drizzle ORM (database-per-tenant) + Nuxt UI v4 + Tailwind CSS v4 + Bun.
- **Rules & Invariants**: Always consult [GEMINI.md](./GEMINI.md) before writing or modifying code.
- **Subagents**: Specialized agent instructions are located in `.agents/agents/`.
- **Command Runner**: Always use `bun` (`bun run <script>`, `bunx`). Do not use npm or yarn (including `bunx storybook skills ...` instead of `npx`).
- **Component & Storybook Workflow**:
  - **Before building screens (`app/pages/`) or changing UI (`app/components/`)**: Look up existing components, props, and story states before writing code. When Storybook (`bun run storybook`) is running, query the `storybook` MCP (`docs-list`, `docs-show`, `docs-show-story`, `stories-find-by-component`); otherwise fall back to `.agents/skills/tamago-design-system/references/component-catalog.md` and colocated `*.stories.ts` files.
  - **After component, story, or theme changes (`app/components/`, `*.stories.ts`, `.storybook/`, `app/app.config.ts`, `app/assets/css/`, `app/utils/sheet-ui.ts`)**: Update colocated `*.stories.ts` (including `play` functions for portaled `UModal`/`USlideover` content via `within(document.body)` and responsive mobile+desktop DOM via `*AllBy*` queries), and keep `.agents/skills/tamago-design-system/references/component-catalog.md` current when adding or renaming components. Verify via Storybook MCP `test-run` (`changed: true` / `files`) when Storybook is running, or run targeted story tests (`bunx vitest run --project storybook <affected-story-files>`) otherwise; reserve full `bun run test:storybook` and `bun run build-storybook` for `.storybook/` or shared theme/plugin changes, alongside `bun run typecheck` and `bun run test:unit`.
