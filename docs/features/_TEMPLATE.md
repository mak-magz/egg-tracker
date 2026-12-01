# Feature: <name>

**Status:** draft | designed | in-progress | in-review | done
**Owner sections:** PM → §1–2 · UX → §2.5 · Architect → §3 · Backend/Frontend → §4 · QA → §5

---

## 1. Story (PM)
As the farm owner (or platform admin), I want … so that …

**Why now / spec reference:** (link to `docs/egg-farm-app-*.md` section)

## 2. Acceptance criteria (PM)
Testable, numbered. Include empty/error/offline states and mobile (`~375px`).
- [ ] AC1 —
- [ ] AC2 —

**Out of scope:**
**Open questions for owner:**

## 2.5 UX design (UX Designer)
_Skip for features with no UI._
- **Surface:** Farm offline-first (`/farm/*`) | Platform Admin online (`/admin/*`) | Public/Auth
- **Flow:** entry point → done; exact main-path tap count
- **Layouts & Components:** mobile (`~375px`) and desktop (`md+` / `lg+`) wireframes annotated with Nuxt UI v4 primitives, overlay helpers (`sheetUi` / `detailUi`), and reused Tamago components
- **States:**
  - *Offline-first (`/farm/*`):* default / local OPFS save + toast / inline validation / empty (with CTA) / offline or sync-issue behavior
  - *Online (`/admin/*`, `/api/account/*`, auth):* default / initial `USkeleton` / non-jumping refetch / empty (no data vs no filter matches) / validation / `UAlert` server error + Retry
- **Copy:** exact labels, buttons, toasts, confirmations, empty & error messages (`trays + loose`, `formatPrice`, zero client PII in URLs)
- **Accessibility & Sunlight:** `≥ 44px` touch targets (`size="xl"` / `min-h-11`), `inputmode="numeric"`, `tabular-nums`, status not by color alone, outdoor glare contrast
- **Data the UI needs:** (for the architect)
- **Decisions for owner:**

## 3. Technical design (Architect)
- **Data:** Drizzle schemas (`control.ts` / `tenant.ts`), local OPFS worker tables, constraints, indexes, and named migrations needed
- **Tenancy & Isolation:** Control vs Tenant DB separation, `TenantDb` query scoping, sync outbox/pull impact
- **Server API:** routes, method, Zod request/response shapes (integer egg counts, never `tenant_id` from client)
- **Frontend:** pages/components/composables, exact Nuxt UI v4 components, shared helpers (`quantity.ts`, `price.ts`, `sheet-ui.ts`), and colocated `*.stories.ts` Storybook stories
- **Invariants at risk:** which `GEMINI.md` rules this feature touches and how they're protected
- **Tasks:** ordered checklist split into `[BE]` / `[FE]`
- **Decisions:** anything non-obvious and why

## 4. Implementation notes (Devs)
- [BE] what was built, files, deviations from design (and why)
- [FE] what was built, files, deviations from design (and why)

## 5. QA report (QA)
**Verdict:** PASS | FAIL
- AC results (AC1 ✅/❌ + evidence)
- Invariant/security findings (Blocking / Should fix / Notes) with file:line
- Tests run + output summary
