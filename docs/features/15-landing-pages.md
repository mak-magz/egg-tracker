# Feature: Public Landing Pages & Cloud Sync Invite Requests

**Status:** done
**Owner sections:** PM → §1–2 · UX → §2.5 · Architect → §3 · Backend/Frontend → §4 · QA → §5

---

## 1. Story (PM)

As a **prospective egg farm owner** discovering Tamago, I want clear public pages explaining how Tamago tracks daily production (by size and rejects), computed inventory, customer orders, sales, and clients — and how Free Offline compares to invite-only Cloud Sync — so that I can either start using Free Offline barnside immediately or request an early-access invite for Cloud Sync.

As a **returning farm owner or platform operator** visiting `/`, I want to browse the public site (pricing, FAQ, legal pages) without being forcefully redirected away, while still having a one-tap navbar button to jump straight back into my Farm App (`/farm`) or Admin Console (`/admin`).

As a **platform operator**, I want to review incoming Cloud Sync invite requests in `/admin` and issue an invite code directly from a request using our existing invite-code and audit-log workflow, so that early-access onboarding stays controlled without manual spreadsheets.

**Why now / spec reference:**
- **Product Spec (`docs/egg-farm-app-product-doc.md` §2 & §4):** Tamago is built multi-tenant to serve other small-to-mid egg farms whose biggest pain is the production → inventory → orders/sales loop. Until now, root `/` acted solely as a redirector (`docs/features/11-ssr-admin-and-farm-routing.md` AC12–AC15), leaving prospective farms with no public explanation of the product, no pricing/access clarity, no legal pages, and no way to request Cloud Sync access.
- **Hybrid Rendering & Route Isolation (`docs/features/11-ssr-admin-and-farm-routing.md`):** With `/farm/**` cleanly isolated as an offline-first SPA and `/admin/**` as an SSR control plane, root `/` and public marketing/legal routes can now be served as crawlable public pages without interfering with offline barnside operation or operator security. *(Note: This feature supersedes Feature 11's AC12–AC15 smart root redirect on `/`.)*

---

## 2. Acceptance criteria (PM)

Terms used in these criteria:
- **Visitor:** An unauthenticated person with no active session or onboarded local farm.
- **Returning Farmer:** A user with an active cloud farm session or an onboarded Free Offline farm on the device.
- **Operator:** An authenticated user with verified platform admin clearance.
- **Mobile:** `~375px` viewport; **Desktop:** `≥ 1024px` viewport.

### Public Marketing & Legal Pages
- [ ] **AC1 — Main landing page (`/`):** Navigating to `/` renders a complete public landing page covering:
  - Hero section explaining Tamago for egg farms, with clear primary actions to start **Free Offline** (`Try Free Offline` → `/welcome`) or request **Cloud Sync** early access, plus `Log in` → `/login` for existing users.
  - Core farm capabilities in the owner's terms: daily production logging (trays + loose eggs by size, plus unsized rejects), live computed inventory, customer orders, deliveries & on-site sales (including printable invoices), and client price defaults.
  - Dedicated offline-first barnside highlight explaining that daily logging works without cell signal.
  - Invite-only Cloud Sync early-access callout with an embedded invite request form.
  - FAQ section answering common prospective-farmer questions (e.g., offline vs. cloud sync, tray sizes, how invites work, data ownership).
- [ ] **AC2 — Pricing & plans comparison (`/pricing`):** Navigating to `/pricing` displays a clear side-by-side comparison of **Free Offline** vs. **Cloud Sync**:
  - **Free Offline** is presented as free and open immediately, with a `Try Free Offline` CTA linking to `/welcome`.
  - **Cloud Sync** clearly states that it is **free during early access, invite-only**, with an invite request form/CTA and a `Log in` link (`/login`) for farmers who already have an account or invite.
- [ ] **AC3 — Legal pages (`/privacy` and `/terms`):** Navigating to `/privacy` and `/terms` (both directly and via footer links on all public pages) renders a complete Privacy Policy and Terms of Service covering Free Offline (local-only on-device farm data), Cloud Sync (account and synced farm data), and invite request submissions.
- [ ] **AC4 — Mobile & desktop responsiveness:** On both mobile (`~375px`) and desktop (`≥ 1024px`), `/`, `/pricing`, `/privacy`, and `/terms` render with zero horizontal overflow, legible contrast, touch targets `≥ 44px` on all primary CTAs and form inputs, and a working mobile navigation menu linking to all public routes and auth/app CTAs.

### Navigation, Returning Users & Existing Routes
- [ ] **AC5 — No forced redirect on `/`:** When a Returning Farmer (signed-in cloud owner or onboarded Free Offline user) or an Operator navigates to `/`, they remain on `/` and can read all public pages without being automatically redirected to `/farm` or `/admin`. *(Supersedes Feature 11 AC12–AC15.)*
- [ ] **AC6 — Dynamic navbar CTA by user state:** The public navbar adapts its primary action to the visitor's state without layout shift or flashing unauthorized content:
  - **Visitor** (not signed in, no onboarded local farm): shows `Try Free Offline` (`/welcome`) and `Log in` (`/login`).
  - **Returning Farmer** (signed-in farm owner or onboarded local offline farm): swaps the primary CTA to `Open Farm App` (`/farm`).
  - **Operator** (signed-in platform admin): swaps the primary CTA to `Open Admin` (`/admin`).
- [ ] **AC7 — Existing app, admin, auth & PWA behavior preserved:**
  - `/farm/**` (offline SPA), `/admin/**` (SSR control plane with server-side clearance), auth routes (`/login`, `/welcome`, `/forgot-password`, `/no-farm`), and legacy redirects (`/production`, `/orders`, `/sales`, `/inventory`, `/clients`, `/settings`) continue to behave unchanged.
  - Launching an installed PWA from a home screen continues to open directly into `/farm`.

### Cloud Sync Invite Request Form (Public)
- [ ] **AC8 — Happy-path invite request submission:** On `/` or `/pricing`, a visitor can enter a valid email address and an optional farm name and submit the form. On success, the request is persisted for operators to review, the UI shows a clear confirmation state (explaining that Cloud Sync is invite-only and requests are reviewed manually), and duplicate clicks while submitting are prevented.
- [ ] **AC9 — Validation & error/offline states:**
  - Submitting an empty or malformed email displays an inline validation message without sending a request.
  - If the submission fails due to a server error or lack of internet connectivity, the form displays a clear error alert with a retry option and preserves the visitor's entered email and farm name.
- [ ] **AC10 — Duplicate-email handling & abuse protection:**
  - Submitting an email that already has a pending invite request does not create duplicate pending records and shows a calm, non-leaking confirmation/status message (never exposing whether an existing farm account exists).
  - Basic abuse protection (e.g., rate limiting / bot guard) throttles excessive rapid submissions and returns a clear user-facing message when triggered.

### Operator Invite Request Management (`/admin`)
- [ ] **AC11 — Viewing & filtering invite requests in `/admin`:** Platform operators can view invite requests in `/admin` with email, optional farm name, submitted date, and status (e.g., pending vs. processed/issued). The view supports filtering by status and handles both empty states (no requests yet vs. no requests matching the active filter) as well as server error + Retry states.
- [ ] **AC12 — Issuing an invite code from a request:** From any pending invite request in `/admin`, an operator can issue a Cloud Sync invite code directly:
  - Reuses the existing invite-code system to generate a valid invite code.
  - Marks the request as processed/issued and associates/displays the issued code so the operator can copy or reference it.
  - Prevents issuing another code for an already-processed request.
  - Records the issuance in the existing operator audit log.
- [ ] **AC13 — Operator-only access enforcement:** Invite request listings and issuance actions are strictly restricted to verified platform operators; unauthenticated visitors and non-operator farm owners cannot view or mutate invite requests.

### SEO, Crawlability & Service Worker Isolation
- [ ] **AC14 — Public pages are crawlable & indexable:** `/`, `/pricing`, `/privacy`, and `/terms` are server-rendered or prerendered with full page content in the initial HTML, unique page `<title>` and meta descriptions, and **no** `noindex` directive (neither in HTML meta tags nor `X-Robots-Tag` headers).
- [ ] **AC15 — Private, app & auth routes remain non-indexed:** `/farm/**`, `/admin/**`, `/login`, `/welcome`, `/forgot-password`, and `/no-farm` continue to emit `noindex` so search engines do not index operational, admin, or authentication screens.
- [ ] **AC16 — Service Worker does not hijack public routes:** Visiting `/`, `/pricing`, `/privacy`, or `/terms` in a browser with the Tamago PWA Service Worker active always serves the requested public page and is never intercepted or rewritten to `/farm` by the Service Worker navigation fallback.

**Out of scope:**
- Self-service paid SaaS subscriptions, payment gateways, or billing/invoicing for Tamago plans.
- Open self-service Cloud Sync sign-up without an invite code.
- Blog, changelog, CMS, or multi-language localization for marketing pages.
- Farm product non-goals (accounts receivable / payment tracking, delivery route mapping, hen counts / lay-rate, feed/mortality/flock health, multi-user staff roles inside a single farm) — marketing copy must accurately reflect shipped v1 capabilities and must not promise out-of-scope features.

**Open questions for owner:**
1. **Invite delivery workflow:** When an operator issues an invite code from an invite request in `/admin`, is copying the code to send manually (email/SMS/chat) sufficient for early access, or should the backend automatically email the invite code to the requester?
2. **Legal entity & contact details (`/privacy` & `/terms`):** What operator/business name, governing jurisdiction, and support/privacy email address should be published on `/privacy` and `/terms`?
3. **Post-early-access pricing copy (`/pricing`):** Should `/pricing` simply state "Free during early access (invite-only)" without quoting a future price, or should it mention an indicative future price?
4. **Dual-role navbar CTA on `/`:** If a signed-in user is both a platform operator and a farm owner, should the `/` navbar show `Open Farm App` (`/farm`), `Open Admin` (`/admin`), or both?

---

## 2.5 UX design (UX Designer)

- **Surfaces:**
  - **Public Marketing & Legal (`/`, `/pricing`, `/privacy`, `/terms`)** — SSR/prerendered public pages using a new `landing` layout (`app/layouts/landing.vue`). Warm Golden Yolk (`amber`) + slate neutral palette, `DM Sans`, full light/dark mode support, crawlable HTML, and zero Service Worker hijacking.
  - **Platform Admin Console (`/admin`)** — Online-only operator tab (`Invite Requests`) matching `AdminNavShell.vue`, `AdminTenantsTab.vue`, and `AdminTablePagination.vue`.

---

### 1. User Flows & Main-Path Tap Counts

| Flow | Entry → Done | Main-path taps |
|---|---|---|
| **Start Free Offline (Visitor)** | `/` (or `/pricing`) → tap `Try Free Offline` → `/welcome` | **1 tap** |
| **Request Cloud Sync Invite (Visitor)** | `/` → tap `Request Cloud Sync Invite` (smooth scroll + focus `#request-invite` email) → enter email → tap `Request Invite` → confirmation state | **3 taps** (2 taps if starting directly on `#request-invite`) |
| **Returning Farmer / Operator re-entry** | `/` (or any public page) → tap navbar `Open Farm App` (`/farm`) or `Open Admin` (`/admin`) | **1 tap** |
| **Operator issues invite from request** | `/admin` → tap `Invite Requests` tab → tap `Issue Invite Code` on pending row → `Invite Code Ready` modal → tap `Copy Code` (or `Send via Email`) | **3 taps** (1 tap to issue once on tab) |

---

### 2. Shared Public Layout (`app/layouts/landing.vue`)

Uses Nuxt UI v4 semantic shell primitives (`UHeader`, `UMain`, `UFooter`) with Golden Yolk tokens (`bg-default`, `text-default`, `border-default`, `text-primary`). Includes a keyboard `Skip to content` link matching `app/pages/admin/index.vue`.

#### Sticky Top Navbar (`UHeader`)
- **Height:** `h-14` (`--ui-header-height: 3.5rem`) with `sticky top-0 z-40 border-b border-default bg-default/85 backdrop-blur-md`.
- **Left (`#title`):** `<NuxtLink to="/">` wrapping `<AppLogo :size="28" wordmark />`.
- **Center (`md+`):** `UNavigationMenu` (horizontal) with 3 concise links:
  - `Features` (`/#features`)
  - `Pricing` (`/pricing`)
  - `FAQ` (`/#faq`)
- **Right (`#right`):**
  - `UColorModeButton` (subtle icon button, `min-h-11 min-w-11 md:min-h-9 md:min-w-9`)
  - **Dynamic Auth-Aware CTA Slot** (SSR renders the **Visitor** default so crawlers and first paint never flash private UI; client hydrates smoothly inside a fixed-height container to avoid CLS):
    - **Visitor (default / SSR):** `Log in` (`UButton`, `color="neutral"`, `variant="ghost"`, `to="/login"`, hidden on `< sm` since it's in the mobile menu) + `Try Free Offline` (`UButton`, `color="primary"`, `variant="soft"`, `to="/welcome"` — softer weight than the Hero's solid primary CTA).
    - **Returning Farmer** (signed-in farm owner OR onboarded Free Offline device): `Open Farm App` (`UButton`, `color="primary"`, `variant="solid"`, `trailing-icon="i-lucide-arrow-right"`, `to="/farm"`).
    - **Operator** (verified platform admin): `Open Admin` (`UButton`, `color="primary"`, `variant="solid"`, `icon="i-lucide-shield"`, `to="/admin"`).
- **Mobile Menu (`< md`, `UHeader` `#body` / `USlideover`):**
  - Hamburger trigger (`min-h-11 min-w-11`, `aria-label="Open menu"`).
  - Opens vertical menu with `Features`, `Pricing`, `FAQ`, `Privacy`, `Terms` (`min-h-11` rows) + divider + full-width `size="xl"` CTA stack matching the active user state (`Try Free Offline` + `Log in`, or `Open Farm App`, or `Open Admin`).

#### Shared Footer (`UFooter`)
- Top border `border-t border-default bg-elevated/30`.
- **Left:** `<AppLogo :size="24" wordmark />` + one-line summary (`"Egg farm tracking built for the barn."`) + `"© {year} Tamago"`.
- **Right / Link Row:** `Home` (`/`), `Pricing` (`/pricing`), `Privacy` (`/privacy`), `Terms` (`/terms`), `Log in` (`/login`) — wrapped cleanly on mobile with `min-h-11` tap spacing.

```text
DESKTOP NAVBAR (≥ 1024px)
┌─────────────────────────────────────────────────────────────────────────────┐
│ [🥚 Tamago]           Features   Pricing   FAQ        [☀] [Log in] [Try Free Offline] │
└─────────────────────────────────────────────────────────────────────────────┘
  ↳ Returning Farmer right slot:                        [☀] [Open Farm App →]
  ↳ Operator right slot:                                [☀] [🛡 Open Admin]

MOBILE NAVBAR (~375px)
┌─────────────────────────────────────┐
│ [🥚 Tamago]         [Try Free] [☰]  │  ← 44px touch targets; [☰] opens menu
└─────────────────────────────────────┘
```

---

### 3. Main Landing Page (`/`)

#### Desktop Wireframe (`≥ 1024px`)

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ HERO (UPageHero / 12-col grid, max-w-6xl mx-auto, py-16)                    │
│ ┌───────────────────────────────────┐  ┌──────────────────────────────────┐ │
│ │ [● Offline-first · Barn-ready]    │  │  ┌────────────────────────────┐  │ │
│ │                                   │  │  │ 🥚 Tamago   [● Saved offline] │ │
│ │ Track every tray from             │  │  │ Today · 30 eggs/tray       │  │ │
│ │ barn to buyer.                    │  │  │ ────────────────────────── │  │ │
│ │                                   │  │  │ ● Small    12t + 10        │  │ │
│ │ Log morning production in trays   │  │  │ ● Medium   28t             │  │ │
│ │ and loose eggs, see live stock    │  │  │ ● Large    41t + 6         │  │ │
│ │ by size, and manage orders,       │  │  │ ● Jumbo     9t             │  │ │
│ │ deliveries, and invoices — even   │  │  │ ● Rejects   1t + 4  (red)  │  │ │
│ │ with zero signal.                 │  │  │ ────────────────────────── │  │ │
│ │                                   │  │  │ On hand: 90 trays · 16 loose│ │ │
│ │ [Try Free Offline →] (solid xl)   │  │  │ Owed on open orders: 24t   │  │ │
│ │ [☁ Request Cloud Sync Invite]     │  │  └────────────────────────────┘  │ │
│ │ Free offline forever · Log in     │  │   (Pure semantic HTML phone card)│ │
│ └───────────────────────────────────┘  └──────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────────────────┤
│ #features — CORE CAPABILITIES (UPageSection + 3-col UPageGrid / UCard)      │
│  "Everything in trays, never spreadsheets"                                  │
│  [Daily Production]    [Computed Inventory]    [Orders & Deliveries]        │
│  [Sales & Invoices]    [Clients & Default Prices]                           │
├─────────────────────────────────────────────────────────────────────────────┤
│ OFFLINE-FIRST BARNSIDE SECTION (2-col callout, bg-elevated/40 border-y)     │
│  Left: "Works in the barn when the bars disappear"                          │
│        • Instant local SQLite saves (0ms wait)                              │
│        • Install to home screen — opens straight to /farm                   │
│        • Optional Cloud Sync when signal returns                            │
│  Right: Visual SyncStatusPill progression card                              │
│         [Offline] → [3 saved offline] → [Cloud synced ✓]                    │
├─────────────────────────────────────────────────────────────────────────────┤
│ #request-invite — CLOUD SYNC EARLY ACCESS (max-w-2xl centered UCard)        │
│  [Early Access · Invite-Only]                                               │
│  "Want automatic backup and multi-device Cloud Sync?"                       │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ Email address *          [ owner@yourfarm.com                      ]  │  │
│  │ Farm name (optional)     [ e.g. Sunrise Poultry Farm               ]  │  │
│  │                          [ Request Cloud Sync Invite               ]  │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│  Already have an invite? Redeem on Welcome · Log in                         │
├─────────────────────────────────────────────────────────────────────────────┤
│ #faq — COMMON QUESTIONS (max-w-3xl, UAccordion)                             │
│  ▸ What's the difference between Free Offline and Cloud Sync?               │
│  ▸ Can I start with Free Offline now and move to Cloud Sync later?          │
│  ▸ Can I change eggs per tray or customize my egg sizes?                    │
│  ▸ How does invite-only early access work?                                  │
│  ▸ Who owns my farm data?                                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│ FINAL CTA BANNER (UPageCTA / warm tinted UCard bg-primary/5)                │
│  "Ready for tomorrow's morning count?"                                      │
│  [Try Free Offline →]   [Compare Plans]                                     │
└─────────────────────────────────────────────────────────────────────────────┘
```

#### Mobile Wireframe (`~375px`)

```text
┌─────────────────────────────────────┐
│ [🥚 Tamago]         [Try Free] [☰]  │  Sticky UHeader (56px)
├─────────────────────────────────────┤
│ [● Offline-first · Barn-ready]      │
│ Track every tray from               │
│ barn to buyer.                      │
│ Log morning production in trays and │
│ loose eggs, see live stock by size… │
│                                     │
│ [     Try Free Offline →      ] xl  │  44px full-width primary
│ [ ☁ Request Cloud Sync Invite ] xl  │  44px full-width outline
│ Free offline forever · Log in       │
│                                     │
│ ┌─────────────────────────────────┐ │  Compact Phone Preview Card
│ │ Today · 30 eggs/tray [Offline]  │ │  (tabular-nums, size-colors dots,
│ │ ● Small  12t+10  ● Large 41t+6  │ │   rejects in text-error)
│ │ ● Medium 28t     ● Rejects 1t+4 │ │
│ │ On hand: 90t + 16 · Owed: 24t   │ │
│ └─────────────────────────────────┘ │
├─────────────────────────────────────┤
│ Everything in trays                 │  1-col stacked UCard list
│ ┌─────────────────────────────────┐ │  (5 feature cards)
│ │ [icon] Daily Production         │ │
│ │ Log trays + loose by size...    │ │
│ └─────────────────────────────────┘ │
├─────────────────────────────────────┤
│ Works in the barn with zero signal  │  Stacked callout + sync pills
├─────────────────────────────────────┤
│ #request-invite                     │  Full-width UCard
│ [Early Access · Invite-Only]        │
│ Email address *                     │
│ [ owner@yourfarm.com            ]xl │  size="xl" (44px)
│ Farm name (optional)                │
│ [ e.g. Sunrise Poultry Farm     ]xl │  size="xl" (44px)
│ [ Request Cloud Sync Invite     ]xl │  size="xl" full-width
├─────────────────────────────────────┤
│ Common questions (UAccordion)       │  44px trigger rows
├─────────────────────────────────────┤
│ Ready for tomorrow's morning count? │
│ [     Try Free Offline →      ] xl  │
│ [        Compare Plans        ] xl  │
├─────────────────────────────────────┤
│ Footer: Tamago · Pricing · Privacy  │
│         Terms · Log in · © Tamago   │
└─────────────────────────────────────┘
```

#### Feature Highlights Copy (Grounded in Shipped v1 Capabilities)
1. **Daily Production** (`i-lucide-clipboard-list`): *"Log morning harvests in trays and loose eggs for each of your farm's sizes. Unsized rejects are tracked separately in red so they never enter sellable stock."*
2. **Computed Inventory** (`i-lucide-boxes`): *"On-hand stock calculates itself — good production minus sales, grouped by size. See trays owed on open orders side by side, and log losses or recounts anytime."*
3. **Orders & Deliveries** (`i-lucide-truck`): *"Track customer orders from requested to fulfilled with optional wanted-by dates. Deliver all at once or across multiple partial deliveries without losing count."*
4. **Sales & Printable Invoices** (`i-lucide-receipt`): *"Record deliveries and on-site farm-gate sales with sequential sale numbers, locked prices per tray in your currency (`₱`), and clean printable invoices."*
5. **Clients & Default Prices** (`i-lucide-users`): *"Keep regular buyers and phone numbers organized, with each client's default price per tray pre-filled whenever you start an order or sale."*

*(Guardrail: Copy explicitly avoids promising out-of-scope features — no mention of AR/payments, route maps, hen counts, lay-rate, feed/mortality, or multi-staff roles.)*

---

### 4. Pricing / Plans Page (`/pricing`)

- **Header:** `<h1>` `"Simple plans for real egg farms"` · subtitle `"Start free offline right now. Cloud Sync is free during invite-only early access."`
- **Plan Comparison Grid (`grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto`):**

```text
DESKTOP (/pricing, md+)
┌───────────────────────────────────┐  ┌───────────────────────────────────┐
│ [Available Now] (success subtle)  │  │ [Invite-Only Early Access] (amber)│
│ Free Offline                      │  │ Cloud Sync                        │
│ Free  forever                     │  │ Free  during early access         │
│                                   │  │                                   │
│ Run daily farm tracking on your   │  │ Everything in Free Offline, plus  │
│ phone — no internet or account    │  │ automatic cloud backup and sync   │
│ required.                         │  │ across your devices.              │
│                                   │  │                                   │
│ ✓ Production (trays + loose)      │  │ ✓ Everything in Free Offline      │
│ ✓ Computed inventory & recounts   │  │ ✓ Automatic cloud backup          │
│ ✓ Orders, deliveries & sales      │  │ ✓ Sync phone, tablet & desktop    │
│ ✓ Printable invoices              │  │ ✓ Isolated per-farm cloud DB      │
│ ✓ Clients & default tray prices   │  │ ✓ Keep local data when upgrading  │
│ ✓ Custom sizes & eggs per tray    │  │                                   │
│                                   │  │                                   │
│ [     Try Free Offline →      ]   │  │ [  Request Cloud Sync Invite  ]   │
│                                   │  │ Already have an account? Log in   │
└───────────────────────────────────┘  └───────────────────────────────────┘
```

- **No hardcoded future price:** Cloud Sync displays `"Free"` + `"during early access (invite-only)"` with no speculative currency amount.
- **Embedded `#request-invite` card** directly below the two plan cards (reusing `InviteRequestForm.vue`) so tapping `Request Cloud Sync Invite` smooth-scrolls to and focuses the email input on the same page.
- **Upgrade & Data Notes (`UAccordion`, 3 items):**
  1. *Will I lose my offline entries if I upgrade to Cloud Sync later?* — *"No. When you receive an invite and enable Cloud Sync, your local on-device farm records carry over without re-entering them."*
  2. *Is a credit card required?* — *"No. Both Free Offline and Cloud Sync early access require no payment details."*
  3. *What happens after early access?* — *"Free Offline stays free. Early-access Cloud Sync farms will always receive advance notice before any future paid plan is introduced."*

---

### 5. Legal Pages (`/privacy` and `/terms`)

- **Layout:** Uses `landing` layout. Centered reading column (`max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8`).
- **Header Block:** `UBadge` (`Legal`, `color="neutral"`, `variant="subtle"`), `<h1>` (`Privacy Policy` / `Terms of Service`), metadata line (`Last updated: [LAUNCH_DATE]`).
- **Owner-Editable Placeholder Banner (`UAlert` or inline bracketed tokens):** Clear, searchable placeholder markers for pre-launch customization:
  - `[OPERATOR_LEGAL_NAME]` — Operator / business entity name
  - `[GOVERNING_JURISDICTION]` — Governing country/state/province
  - `[PRIVACY_CONTACT_EMAIL]` / `[SUPPORT_CONTACT_EMAIL]` — Public contact email
- **Table of Contents:** Compact `<nav aria-label="On this page">` card (`rounded-xl border border-default bg-elevated/40 p-4`) with anchor links (`#overview`, `#free-offline`, `#cloud-sync`, etc.) so both mobile and desktop readers can jump straight to a section.
- **`/privacy` Sections:**
  1. Overview & Data Controller (`[OPERATOR_LEGAL_NAME]`)
  2. Free Offline Mode (Local-Only On-Device Data — stored solely in browser OPFS SQLite; never transmitted to Tamago servers)
  3. Cloud Sync Mode (Account & Synced Farm Data — Firebase Auth credentials, isolated per-farm Turso database, farm production/sales/client records)
  4. Cloud Sync Invite Requests (Email & optional farm name submitted via the public form; used only to review and issue invite codes)
  5. Cookies & Local Storage (Essential session/theme/onboarding state only; no ad-tracking cookies)
  6. Data Retention, Export & Deletion
  7. Contact (`[PRIVACY_CONTACT_EMAIL]`)
- **`/terms` Sections:**
  1. Acceptance of Terms
  2. Free Offline & Invite-Only Cloud Sync Early Access
  3. Your Farm Data & Backups (Operator responsibility for device backups in Free Offline mode; accuracy of invoices/records)
  4. Acceptable Use & Rate Limits
  5. Service Availability & Early-Access Changes
  6. Limitation of Liability & Governing Law (`[GOVERNING_JURISDICTION]`)
  7. Contact (`[SUPPORT_CONTACT_EMAIL]`)
- **Footer Cross-Link:** Simple row linking `Privacy Policy` ↔ `Terms of Service` and `Back to Home` (`/`).

---

### 6. Platform Admin Console (`/admin`) — Invite Requests Queue

Integrates into `app/pages/admin/index.vue` and `app/components/admin/AdminNavShell.vue` as a dedicated tab **`Invite Requests`** (`id: 'invite-requests'`, `icon: 'i-lucide-inbox'`), placed right after `Tenants` (`Overview | Tenants | Invite Requests (N) | Auth Users | Migrations | Sync Telemetry | Audit Log`).
- **Tab Badge:** Shows pending count `Invite Requests (N)` when `pendingInviteRequestsCount > 0`, matching the existing `Migrations (N)` pattern in `AdminNavShell.vue`.
- **Component:** `AdminInviteRequestsTab.vue` (following `AdminTenantsTab.vue` conventions: `hidden md:block` table + `md:hidden` card stack + `AdminTablePagination.vue` + `UModal` with `:ui="sheetUi(480)"`).

#### Desktop Wireframe (`/admin?tab=invite-requests`, `md+`)

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ Cloud Sync Invite Requests                                    [↻ Refresh]   │
│ Review early-access requests and issue single-use invite codes.             │
│                                                                             │
│ [Pending (3)] [Issued] [Dismissed] [All]        [🔍 Search email or farm…]  │
├─────────────────────────────────────────────────────────────────────────────┤
│ REQUESTER                  SUBMITTED     STATUS      CODE        ACTIONS    │
│ ─────────────────────────────────────────────────────────────────────────── │
│ maria@sunrisefarm.ph       Dec 8, 2026   [● Pending] —           [Issue Invite Code] [Dismiss] │
│ Sunrise Poultry Farm                                                        │
│ ─────────────────────────────────────────────────────────────────────────── │
│ juan@batangaseggs.com      Dec 7, 2026   [✓ Issued]  TMG-8K2P [📋] [Copy] [Email] │
│ Batangas Layer Farm                                                         │
│ ─────────────────────────────────────────────────────────────────────────── │
│ test@spam.invalid          Dec 6, 2026   [✕ Dismissed] —         Dismissed  │
│ (No farm name)                                                              │
├─────────────────────────────────────────────────────────────────────────────┤
│ Showing 1–3 of 3                    Rows per page [20 ▾]     [< 1 >]        │
└─────────────────────────────────────────────────────────────────────────────┘
```

#### Mobile Wireframe (`/admin?tab=invite-requests`, `~375px`)

```text
┌─────────────────────────────────────┐
│ Cloud Sync Invite Requests      [↻] │
│ [Pending (3)] [Issued] [Dismissed]  │  Horizontal scroll pill group
│ [🔍 Search email or farm...       ] │
├─────────────────────────────────────┤
│ ┌─────────────────────────────────┐ │
│ │ maria@sunrisefarm.ph  [Pending] │ │
│ │ Sunrise Poultry Farm            │ │
│ │ Submitted Dec 8, 2026           │ │
│ │ ─────────────────────────────── │ │
│ │ [Issue Invite Code] [Dismiss]   │ │  min-h-11 buttons
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ juan@batangaseggs.com  [Issued] │ │
│ │ Batangas Layer Farm             │ │
│ │ Code: TMG-8K2P · Dec 7, 2026    │ │
│ │ ─────────────────────────────── │ │
│ │ [Copy Code]   [Send via Email]  │ │  min-h-11 buttons
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

#### One-Click "Issue Invite Code" Flow
1. Operator clicks **`Issue Invite Code`** on a `pending` row (button enters `:loading` state; row actions disabled during mutation to prevent double-issuance).
2. Server generates a single-use invite code bound to the requester's email (reusing existing invite-code generation + audit log), marks the request `issued`, and links the code.
3. UI updates the row status to `Issued` (removing `Issue Invite Code` so it can never be issued twice per AC12) and opens the **`Invite Code Ready`** `UModal` (`:ui="sheetUi(480)"`, reusing the exact post-creation layout from `AdminTenantsTab.vue`):
   - Monospace code box (`TMG-XXXX`) + expiry date + target email.
   - Primary **`Copy Code`** button (copies code + toast `Copied {code}`).
   - Secondary **`Send via Email`** button (`mailto:` pre-filled with requester's email, subject, invite code, and `/welcome` link — matching `buildMailtoHref` in `AdminTenantsTab.vue`).
   - **`Done`** button to close.
4. **Dismiss action:** Clicking `Dismiss` opens a compact confirmation `UModal` (`"Dismiss invite request?"` — `"This marks {email}'s request as dismissed without issuing an invite code."` with `Cancel` + `Dismiss Request`).

---

### 7. States & Copy Specification

#### A. Public Invite Request Form (`InviteRequestForm.vue` — Online-only)
| State | Visual & Behavior | Exact Copy |
|---|---|---|
| **Default** | Clean `UForm` with `Email address` (required, `size="xl"`) + `Farm name (optional)` (`size="xl"`) + `Request Cloud Sync Invite` button (`size="xl"`, `color="primary"`). | Button: `"Request Cloud Sync Invite"` · Helper: `"We'll only use your email to send your invite code."` |
| **Inline Validation Error** | Triggered on submit if email is empty or malformed (`UFormField` error slot, `aria-invalid="true"`, no request sent). | Empty: `"Enter your email address."` · Invalid: `"Enter a valid email address."` |
| **Submitting** | Button shows `:loading="true"` + disabled inputs; duplicate clicks blocked. | Button: `"Submitting..."` |
| **Success (New Request)** | Replaces form body with `UAlert` / confirmation box (`color="success"`, `icon="i-lucide-check-circle"`). Includes `Try Free Offline` CTA (`/welcome`). | Title: `"You're on the early-access list"` · Body: `"Cloud Sync is invite-only and we review requests manually. We'll email your invite code once a spot opens. You can start using Free Offline right away."` |
| **Duplicate Pending Email** | Calm, non-leaking confirmation (`color="success"` or `info`, `icon="i-lucide-mail-check"`). Never reveals whether an account or existing request exists (AC10). | Title: `"Request received"` · Body: `"Thanks! Cloud Sync requests are reviewed manually, and we'll follow up by email once an invite is ready."` |
| **Rate-Limited (`429`)** | Inline `UAlert` (`color="warning"`, `variant="subtle"`, `icon="i-lucide-clock"`). Preserves entered email & farm name. | Title: `"Too many requests"` · Body: `"Please wait a few minutes before submitting again."` |
| **Offline / Server Error** | Inline `UAlert` (`color="error"`, `variant="subtle"`, `icon="i-lucide-wifi-off"` or `i-lucide-alert-circle`) + `Retry` button (`min-h-11`). Preserves entered email & farm name. | Offline: `"You appear to be offline. Connect to the internet and try again."` · Server error: `"Couldn't send your request right now. Please try again."` |

#### B. Admin Invite Requests Queue (`AdminInviteRequestsTab.vue` — Online-only)
| State | Visual & Behavior | Exact Copy |
|---|---|---|
| **Initial Loading** | `USkeleton` table rows (`md+`) / `USkeleton` cards (`< md`). | — |
| **Refetch / Filter / Page** | Existing rows stay mounted at `opacity-60 pointer-events-none` (no layout jump). | — |
| **Empty (No Requests)** | Centered `rounded-2xl border border-default bg-elevated/30 py-10` card. | `"No invite requests yet."` · `"Requests submitted from the landing or pricing page will appear here."` |
| **Empty (Filter No Match)** | Same card + `Show All Requests` button (`color="neutral"`, `variant="outline"`). | `"No {status} invite requests found."` + button `"Show All Requests"` |
| **Server Error** | `UAlert` (`color="error"`, `variant="subtle"`, `icon="i-lucide-alert-circle"`) + `Retry` button. | Title: `"Couldn't load invite requests"` · Body: `"Check your connection and try again."` |
| **Status Badges** | Paired icon + label (never color alone): `Pending` (`warning`, `i-lucide-clock`), `Issued` (`success`, `i-lucide-check-circle`), `Dismissed` (`neutral`, `i-lucide-x-circle`). | `Pending` · `Issued` · `Dismissed` |
| **Toasts** | `useToast()` on copy, issue, dismiss, or mutation error. | `"Invite code {code} issued"` · `"Copied {code}"` · `"Invite request dismissed"` |

---

### 8. Nuxt UI v4 Component Mapping & Accessibility

| Block | Nuxt UI v4 & Shared Components | Accessibility & Responsive Notes |
|---|---|---|
| **Landing Shell** | `UHeader`, `UNavigationMenu`, `UColorModeButton`, `UButton`, `USlideover` (or `UHeader #body`), `UMain`, `UFooter`, `AppLogo.vue` | Skip-to-content link, `<header>`/`<main>`/`<footer>` landmarks, `min-h-11` mobile triggers, zero horizontal overflow at `375px–1440px`. |
| **Hero & Sections** | `UPageHero`, `UPageSection`, `UPageGrid`, `UPageCard` / `UCard`, `UBadge`, `UPageCTA`, `UIcon` | Single `<h1>` per page; `tabular-nums` in phone preview card; size dots use `size-colors.ts` slots `0–3` and rejects use `text-error` with explicit text labels (never color alone). |
| **FAQ & Plan Notes** | `UAccordion` | Keyboard navigable (`Enter`/`Space`/Arrow keys via Reka UI), `min-h-11` trigger rows. |
| **Invite Request Form** | `UForm`, `UFormField`, `UInput` (`size="xl"`), `UButton` (`size="xl"`), `UAlert` | Explicit `<label>` via `UFormField`, `autocomplete="email"` / `"organization"`, `aria-live="polite"` on confirmation/error alerts, 44px touch targets. |
| **Legal Prose** | `UBadge`, `UCard` (TOC), semantic `<h1>`–`<h2>` prose, `UButton` | High contrast in light & dark mode (`text-default`, `text-highlighted`, `text-muted`), `scroll-mt-20` on anchored headings so sticky navbar never overlaps jumped headings. |
| **Admin Queue** | `AdminNavShell.vue`, `AdminTablePagination.vue`, `UInput`, `UButton`, `UBadge`, `UAlert`, `USkeleton`, `UModal` (`sheetUi(480)`) | `role="group"` + `aria-pressed` on status filter pills, `min-h-11` mobile buttons, `tabular-nums` on dates/counts, `motion-reduce:transition-none` respected. |

---

### 9. Data the UI Needs (for Architect)

1. **Public Navbar Auth/Device State (Client-hydrated on `landing` layout):**
   - Whether the user is an authenticated **Operator** (verified admin), a **Returning Farmer** (authenticated cloud farm owner OR onboarded Free Offline local device), or a **Visitor**. Must resolve without redirecting away from `/` and without leaking admin status or client PII into SSR HTML.
2. **Public Invite Request Submission (`POST /api/public/invite-requests` or similar):**
   - Input: `{ email: string, farmName?: string }` (+ optional honeypot/bot-guard field).
   - Responses: `200/201` (new or already-pending duplicate — non-leaking), `400` (validation error), `429` (rate-limited).
3. **Admin Invite Requests Queue (`/api/admin/invite-requests`):**
   - List endpoint supporting `status` (`pending | issued | dismissed | all`), `search` (optional email/farm name), `page`, `limit`, returning `{ items, total, page, limit, pendingCount }`.
   - Item shape: `{ id, email, farmName, status, createdAt, processedAt, inviteCodeId, inviteCode, inviteExpiresAt }`.
   - Action endpoints:
     - **Issue invite code** from a pending request → returns the created `AdminInviteCodeItem` + updated request row (and writes to operator audit log; rejects `409` if already processed).
     - **Dismiss** a pending request → marks `dismissed` + writes to operator audit log.
   - `pendingInviteRequestsCount` surfaced in `admin.metrics` (or initial nav fetch) to render the `Invite Requests (N)` tab badge in `AdminNavShell.vue`.

---

### 10. Decisions for Owner

1. **Dual-role navbar CTA (ties to PM Q4):** If a signed-in user is *both* a Platform Operator and a Farm Owner, should the public navbar show `Open Farm App` as primary plus a subtle `Admin` link (recommended), or `Open Admin` only?
2. **Invite delivery workflow (ties to PM Q1):** This design assumes manual copy-and-send (`Copy Code` + `Send via Email` `mailto:` link matching existing `/admin` invite codes). If automated transactional email is added later, the `Invite Code Ready` modal copy will simply change to `"Invite code sent to {email}"` while keeping `Copy Code` as fallback.
3. **Dismiss action scope:** Added a `Dismiss` action alongside `Issue Invite Code` in `/admin` so operators can clear spam or duplicate test submissions from the `Pending` queue without issuing codes. Confirm if `Dismiss` should be included in v1 (recommended).
4. **Legal placeholders (ties to PM Q2):** `/privacy` and `/terms` ship with `[OPERATOR_LEGAL_NAME]`, `[GOVERNING_JURISDICTION]`, and `[PRIVACY_CONTACT_EMAIL]` markers until the owner supplies final legal copy.

## 3. Technical design (Architect)

### 3.1 Data Model & Migrations

#### Control DB Schema (`server/db/schema/control.ts`)
No Tenant DB (`tenant.ts`) or local OPFS SQLite (`app/local/`) tables are added or modified. All invite request state lives in the **Control DB** alongside `invite_codes` and `admin_audit_logs`.

1. **New table `inviteRequests` (`invite_requests`):**
```ts
export const inviteRequests = sqliteTable(
  'invite_requests',
  {
    id: text('id').primaryKey(),
    /** Normalized lowercase, trimmed requester email */
    email: text('email').notNull(),
    /** Optional farm name provided by the requester (trimmed, max 120 chars) */
    farmName: text('farm_name'),
    status: text('status', { enum: ['pending', 'issued', 'dismissed'] }).notNull().default('pending'),
    /** Linked single-use invite code once issued */
    inviteCodeId: text('invite_code_id').references(() => inviteCodes.id, { onDelete: 'set null' }),
    reviewedByEmail: text('reviewed_by_email'),
    reviewedAt: text('reviewed_at'),
    createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
    updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
  },
  table => [
    index('invite_requests_status_idx').on(table.status),
    index('invite_requests_created_at_idx').on(table.createdAt),
    index('invite_requests_email_idx').on(table.email),
    uniqueIndex('invite_requests_pending_email_key')
      .on(table.email)
      .where(sql`${table.status} = 'pending'`),
  ],
)
```
- Export inferred row types: `ControlInviteRequestRow` and `NewControlInviteRequestRow`.
- The partial unique index `invite_requests_pending_email_key` (`WHERE status = 'pending'`) guarantees at most one `pending` request per normalized email even under concurrent submissions, while allowing a previously `dismissed` or `issued` email to submit again later if needed.

2. **Audit log enum updates (`adminAuditLogs.actionType` & `server/repositories/admin-audit.ts`):**
- Add `'invite_request_issue'` and `'invite_request_dismiss'` to `adminAuditLogs.actionType` in `server/db/schema/control.ts` and to the `AdminActionType` union in `server/repositories/admin-audit.ts`.
- When issuing a code from a request (`POST /api/admin/invite-requests/:id/issue`), `createInviteCode` accepts an optional `skipAuditLog?: boolean` parameter (default `false`) so the workflow emits a single `invite_request_issue` audit log entry referencing `targetId: request.id` and `details: { inviteCodeId, expiresInDays }` rather than two redundant log rows.

3. **Control DB bootstrap (`server/db/turso.ts`):**
- Update `initControlDbSchema()` to include `CREATE TABLE IF NOT EXISTS invite_requests (...)` and all four indexes (`invite_requests_status_idx`, `invite_requests_created_at_idx`, `invite_requests_email_idx`, and `invite_requests_pending_email_key`) so local dev and freshly bootstrapped Control DBs match the Drizzle migration.

4. **Migration commands:**
```bash
bun run db:generate:control -- --name create_invite_requests
bun run db:push:control
```

---

### 3.2 Tenancy, Isolation & Handler Guards

- **Control DB only:** Invite requests are pre-tenant onboarding records and never touch any per-tenant Turso DB or OPFS worker. There is zero sync outbox/pull impact.
- **New `definePublicHandler` wrapper (`server/utils/handlers.ts`):**
  - Enforces `noStore(event)` (`Cache-Control: private, no-store`), `assertRequestAllowed(event)` (CSRF / same-origin `Sec-Fetch-Site` + `Origin` check and `application/json` content-type requirement for bodies), and `toApiError(e)` without requiring a Firebase session.
  - Used exclusively by `POST /api/public/invite-requests`.
- **Admin routes:** All `/api/admin/invite-requests*` routes and `/api/admin/metrics` use `defineAdminHandler` (`requireAdmin` verifies Firebase session + active Control DB operator clearance; returns `401 unauthenticated` or `403 forbidden`).
- **Static guard test updates (`tests/unit/server-guards.spec.ts`):**
  - Rule `(a)`: include `Public` in `define(?:Authed|Tenant|Admin|AdminLogin|Public)Handler`.
  - Rule `(b)`: add `'server/repositories/invite-requests.ts'` to `allowedTurso`.
  - Rule `(f)`: update expected `assertRequestAllowed(event)` count in `server/utils/handlers.ts` from `4` to `5`.

---

### 3.3 Shared Schemas & TypeScript Contracts

#### `shared/schemas/invite-requests.ts`
```ts
import { z } from 'zod'

export const publicInviteRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .email('Enter a valid email address.')
    .max(254, 'Enter a valid email address.')
    .transform(v => v.toLowerCase()),
  farmName: z
    .string()
    .trim()
    .max(120, 'Farm name must be 120 characters or less.')
    .optional()
    .transform(v => (v && v.length > 0 ? v : undefined)),
  /** Hidden honeypot field; legitimate browsers leave this empty */
  website: z.string().max(200).optional(),
})

export const adminInviteRequestsQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'issued', 'dismissed']).default('pending'),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const adminIssueInviteRequestSchema = z.object({
  expiresInDays: z.number().int().min(1).max(365).optional().default(14),
  note: z.string().trim().max(500).optional(),
})
```

#### `shared/types/api.ts` (additions)
```ts
export type InviteRequestStatus = 'pending' | 'issued' | 'dismissed'

export interface PublicInviteRequestInput {
  email: string
  farmName?: string
  website?: string
}

export interface PublicInviteRequestResponse {
  ok: true
}

export interface AdminInviteRequestItem {
  id: string
  email: string
  farmName: string | null
  status: InviteRequestStatus
  createdAt: string
  reviewedAt: string | null
  reviewedByEmail: string | null
  inviteCodeId: string | null
  inviteCode: string | null
  inviteExpiresAt: string | null
  inviteStatus: 'active' | 'redeemed' | 'revoked' | null
}

export interface AdminInviteRequestsResponse {
  items: AdminInviteRequestItem[]
  total: number
  page: number
  limit: number
  pendingCount: number
}

export interface AdminIssueInviteRequestResponse {
  request: AdminInviteRequestItem
  inviteCode: AdminInviteCodeItem
}

export interface AdminDismissInviteRequestResponse {
  request: AdminInviteRequestItem
}
```

---

### 3.4 Server API Contracts (`server/api/`)

| Method & Path | Wrapper | Request | Response | Errors |
|---|---|---|---|---|
| `POST /api/public/invite-requests` | `definePublicHandler` | JSON body matching `publicInviteRequestSchema` | `200 { ok: true }` (identical for new, duplicate pending, and honeypot submissions to prevent email enumeration) | `400 validation_failed` (`fields.email` / `fields.farmName`), `429 rate_limited` |
| `GET /api/admin/invite-requests` | `defineAdminHandler` | Query matching `adminInviteRequestsQuerySchema` (`status`, `search`, `page`, `limit`) | `200 AdminInviteRequestsResponse` (`{ items, total, page, limit, pendingCount }`) | `400 validation_failed`, `401 unauthenticated`, `403 forbidden` |
| `POST /api/admin/invite-requests/:id/issue` | `defineAdminHandler` | Optional JSON body matching `adminIssueInviteRequestSchema` | `200 AdminIssueInviteRequestResponse` (`{ request, inviteCode }`) | `400 validation_failed`, `401`, `403`, `404 not_found`, `409 conflict` (already issued or dismissed) |
| `POST /api/admin/invite-requests/:id/dismiss` | `defineAdminHandler` | Empty JSON body | `200 AdminDismissInviteRequestResponse` (`{ request }`) | `401`, `403`, `404 not_found`, `409 conflict` (already issued or dismissed) |
| `GET /api/admin/metrics` | `defineAdminHandler` | — | Existing `AdminMetricsResponse` + `fleet.pendingInviteRequestsCount: number` | `401`, `403` |

#### Route & Repository Details
1. **`POST /api/public/invite-requests` (`server/api/public/invite-requests.post.ts`):**
   - **Rate limiting (reusing `server/utils/rate-limit.ts`):**
     - Check per-IP bucket first: `assertRateLimit(getRateLimitClientKey(event, 'invite-req-ip'), 5, 15 * 60 * 1000)` (5 requests / 15 min per IP).
     - Validate input with `validateInput(publicInviteRequestSchema, rawBody)`.
     - Check per-IP+email bucket: `assertRateLimit(getRateLimitClientKey(event, 'invite-req-email', parsed.email), 3, 15 * 60 * 1000)` (3 requests / 15 min per IP+email).
     - Keys are SHA-256 hashed inside `getRateLimitClientKey`; raw IPs and emails are never logged or retained in memory.
   - **Honeypot:** If `parsed.website && parsed.website.trim().length > 0`, return `{ ok: true }` immediately without touching the database.
   - **Duplicate pending handling (`submitPublicInviteRequest` in `server/repositories/invite-requests.ts`):**
     - Checks for an existing `status = 'pending'` row for `parsed.email`. If present, leaves it unchanged (preventing unauthenticated overwrite of `farmName`) and returns without inserting.
     - Otherwise inserts a new `pending` row; catches `UNIQUE` constraint violations on `invite_requests_pending_email_key` as a no-op race.
     - Always returns `200 { ok: true }` so neither pending requests nor existing farm accounts can be enumerated (AC10).

2. **`GET /api/admin/invite-requests` (`server/api/admin/invite-requests/index.get.ts`):**
   - Paginates directly in Control DB (`LEFT JOIN invite_codes ON invite_requests.invite_code_id = invite_codes.id`), ordered by `desc(inviteRequests.createdAt), asc(inviteRequests.id)`.
   - Applies optional `status` filter (omitted when `'all'`) and `search` (`like` on `email` or `farmName`).
   - Computes `total` for the active filter and `pendingCount` globally (`WHERE status = 'pending'`) in Control DB so the `Pending (N)` pill and `AdminNavShell` badge stay accurate.

3. **`POST /api/admin/invite-requests/:id/issue` (`server/api/admin/invite-requests/[id]/issue.post.ts`):**
   - Reads request by `id` (`404 not_found` if absent; `409 conflict` if `status !== 'pending'`).
   - Calls `createInviteCode({ email: row.email, note: body.note ?? row.farmName ?? undefined, expiresInDays: body.expiresInDays, createdByEmail: admin.email, skipAuditLog: true })`.
   - Performs a guarded conditional update on `invite_requests`:
     `UPDATE invite_requests SET status = 'issued', invite_code_id = ?, reviewed_by_email = ?, reviewed_at = ?, updated_at = ? WHERE id = ? AND status = 'pending' RETURNING *`.
   - If 0 rows were updated (concurrent double-issue race), revokes/cleans up the newly created unused invite code and throws `409 conflict`.
   - Writes a single `recordAdminAuditLog` entry (`actionType: 'invite_request_issue'`, `targetId: row.id`, `summary: 'Issued invite code for request ' + row.id`, `details: { inviteCodeId: inviteCode.id, expiresInDays }`) — never logs requester email in `summary`.

4. **`POST /api/admin/invite-requests/:id/dismiss` (`server/api/admin/invite-requests/[id]/dismiss.post.ts`):**
   - Guarded conditional update `WHERE id = ? AND status = 'pending'` (`404` if missing, `409 conflict` if already processed).
   - Writes `recordAdminAuditLog` (`actionType: 'invite_request_dismiss'`, `targetId: row.id`, `summary: 'Dismissed invite request ' + row.id`).

5. **`GET /api/admin/metrics` (`server/repositories/admin-tenants.ts`):**
   - Adds `pendingInviteRequestsCount` (`SELECT COUNT(*) FROM invite_requests WHERE status = 'pending'`) to `fleet`.

---

### 3.5 Routing, SEO & PWA Configuration (`nuxt.config.ts`)

1. **Remove global `noindex`:** Remove `{ name: 'robots', content: 'noindex, nofollow' }` from `app.head.meta` so public pages are indexable (AC14).
2. **Route-level `X-Robots-Tag` & SSR rules (`routeRules`):**
   - Define `const noIndexHeaders = { ...securityHeaders, 'X-Robots-Tag': 'noindex, nofollow' }`.
   - Public crawlable SSR routes (inherit `'/**': { headers: securityHeaders }`, zero `noindex`):
     - `'/'`: `{ ssr: true }`
     - `'/pricing'`: `{ ssr: true }`
     - `'/privacy'`: `{ ssr: true }`
     - `'/terms'`: `{ ssr: true }`
   - Private / operational / auth routes (emit `X-Robots-Tag: noindex, nofollow` + client `<meta name="robots" content="noindex, nofollow">` in `default.vue`, `auth.vue`, `invoice.vue`, `admin/index.vue`, `admin/login.vue`):
     - `'/farm/**'`: `{ ssr: false, headers: noIndexHeaders }`
     - `'/login'`: `{ ssr: false, headers: noIndexHeaders }`
     - `'/welcome'`: `{ ssr: false, headers: noIndexHeaders }`
     - `'/forgot-password'`: `{ ssr: false, headers: noIndexHeaders }`
     - `'/no-farm'`: `{ ssr: false, headers: noIndexHeaders }`
     - `'/auth/**'`: `{ ssr: false, headers: noIndexHeaders }`
     - `'/admin/**'`: `{ ssr: true, headers: noIndexHeaders }`
   - Legacy 307 redirects (`/production`, `/orders`, `/sales`, `/sales/**`, `/inventory`, `/clients`, `/settings`) remain untouched.
3. **PWA Service Worker isolation (`pwa.workbox`):**
   - Replace `navigateFallbackDenylist: [/^\/admin/, /^\/api/]` with an explicit allowlist:
     ```ts
     navigateFallback: '/farm',
     navigateFallbackAllowlist: [
       /^\/farm(?:\/|$)/,
       /^\/login(?:\/|$)/,
       /^\/welcome(?:\/|$)/,
       /^\/forgot-password(?:\/|$)/,
       /^\/no-farm(?:\/|$)/,
       /^\/auth(?:\/|$)/,
     ],
     ```
   - `manifest.start_url: '/farm'` and `nitro.prerender.routes` (`/farm` + `/farm/*`) stay unchanged so installed PWAs still launch straight into `/farm` offline, while `/`, `/pricing`, `/privacy`, `/terms`, `/admin/**`, and `/api/**` are never intercepted by the SPA navigation fallback (AC7, AC16).
4. **Zero PII / session in SSR HTML (`app/middleware/auth.global.ts`):**
   - Add an early return `if (to.meta.auth === 'public') return` immediately after the `/admin` check (before reading `useTier()`, `useCookie()`, or calling `ensure()`). This guarantees SSR requests to `/`, `/pricing`, `/privacy`, and `/terms` never invoke `/api/me`, never serialize user/farm state into the Nuxt SSR payload, and never redirect returning farmers or operators away from `/` (AC5, AC14).

---

### 3.6 Frontend Architecture (`app/`)

#### Composables & Utilities
- **`app/composables/usePublicViewerState.ts`:**
  - Exposes `{ viewerState: Readonly<Ref<'visitor' | 'farmer' | 'operator' | 'both'>>, resolved: Readonly<Ref<boolean>> }`.
  - Initializes to `'visitor'` on both server and initial client hydration (zero SSR mismatch, zero CLS, zero PII in SSR HTML).
  - Resolves strictly inside `onMounted` (client-only):
    1. Checks Free Offline local onboarding (`useCookie('tamago_onboarded').value === 'true'` or `localWorker.getLocalDataSummary()` when `isFree.value`).
    2. Checks Firebase Auth session (`getAuthToken({ handleExpiryNavigation: false })`); if present, checks `useMe().ensure()` for farm membership.
    3. If a `__session` cookie or Firebase Auth user is present, probes `/api/admin/metrics` silently (catching `401`/`403`) to detect operator clearance.
    4. Sets `viewerState` to `'both'`, `'operator'`, `'farmer'`, or `'visitor'`.
- **`app/utils/admin-invite-mailto.ts`:**
  - Shared `buildInviteMailtoHref({ code, email, expiresAt })` helper reused by both `AdminTenantsTab.vue` and `AdminInviteRequestsTab.vue` / `AdminInviteCodeReadyModal.vue`.
- **`app/composables/useAdmin.ts` (updates):**
  - Add `pendingInviteRequestsCount: number` to `AdminMetricsResponse['fleet']`.
  - Add invite requests state (`inviteRequests`, `inviteRequestsTotal`, `inviteRequestsPendingCount`, `inviteRequestsPage`, `inviteRequestsLimit`, `inviteRequestsStatus`, `inviteRequestsSearch`, `inviteRequestsLoading`, `inviteRequestsError`) and methods (`fetchInviteRequests`, `issueInviteRequest`, `dismissInviteRequest`). Issuing or dismissing updates the row in place and decrements `metrics.value.fleet.pendingInviteRequestsCount`.

#### Layout & Public Pages
- **`app/layouts/landing.vue`:**
  - Uses Nuxt UI v4 `UHeader`, `UNavigationMenu`, `UColorModeButton`, `UButton`, `UMain`, `UFooter`, and `<AppLogo :size="28" wordmark />`.
  - Skip-to-content link targeting `#main-content`.
  - Fixed-height navbar right slot renders **Visitor** CTAs (`Log in` + `Try Free Offline`) by default on SSR, then smoothly updates on client mount via `usePublicViewerState()`:
    - `'farmer'` → `Open Farm App` (`/farm`)
    - `'operator'` → `Open Admin` (`/admin`)
    - `'both'` → `Open Farm App` (`/farm`, primary) + subtle `Admin` (`/admin`, ghost)
  - Mobile menu (`UHeader #body`) provides `Features`, `Pricing`, `FAQ`, `Privacy`, `Terms` (`min-h-11`) + state-matched full-width `size="xl"` CTA stack.
- **`app/pages/index.vue`:** Replaces the legacy root redirector. Uses `definePageMeta({ layout: 'landing', auth: 'public' })` and `useSeoMeta(...)`. Renders Hero (`UPageHero` / 12-col grid + `LandingPhonePreview.vue`), `#features` (5 `UCard` items grounded in v1 features), Offline-first barnside highlight, `#request-invite` (`InviteRequestForm.vue`), `#faq` (`UAccordion`), and final CTA banner.
- **`app/pages/pricing.vue`:** `definePageMeta({ layout: 'landing', auth: 'public' })` + `useSeoMeta(...)`. Side-by-side Free Offline vs Cloud Sync cards (`grid-cols-1 md:grid-cols-2`), embedded `#request-invite` (`InviteRequestForm.vue`), and 3-item `UAccordion`.
- **`app/pages/privacy.vue` & `app/pages/terms.vue`:** `definePageMeta({ layout: 'landing', auth: 'public' })` + `useSeoMeta(...)`. Centered reading column (`max-w-3xl`), `<nav aria-label="On this page">` TOC with `scroll-mt-20` section headings, and searchable owner placeholders (`[OPERATOR_LEGAL_NAME]`, `[GOVERNING_JURISDICTION]`, `[PRIVACY_CONTACT_EMAIL]`, `[SUPPORT_CONTACT_EMAIL]`, `[LAUNCH_DATE]`).

#### New & Updated Components + Storybook Stories
| Component | Purpose & Key Primitives | Colocated Story (`*.stories.ts`) |
|---|---|---|
| `app/components/landing/InviteRequestForm.vue` | Public email + optional farm name form (`UForm`, `UFormField`, `UInput size="xl"`, `UButton size="xl"`, `UAlert`, hidden `website` honeypot). Handles inline Zod validation, double-submit lock, `200` confirmation, `429` rate-limit alert, and offline/500 error + Retry preserving inputs. | `InviteRequestForm.stories.ts` (Default, ValidationError, Submitting, Success, RateLimited, Error, Mobile + `play` tests) |
| `app/components/landing/LandingPhonePreview.vue` | Pure semantic HTML phone preview card for Hero (`tabular-nums`, `size-colors.ts` slots `0–3`, red rejects with explicit text labels, offline pill). | `LandingPhonePreview.stories.ts` (Default, Dark, Mobile) |
| `app/components/admin/AdminInviteCodeReadyModal.vue` | Reusable `UModal` (`:ui="sheetUi(480)"`) displaying issued `TMG-XXXX-XXXX` code, expiry, target email, `Copy Code`, `Send via Email` (`buildInviteMailtoHref`), and `Done`. | `AdminInviteCodeReadyModal.stories.ts` (Default + `play` test via `within(document.body)`) |
| `app/components/admin/AdminInviteRequestsTab.vue` | `/admin?tab=invite-requests` queue: status pills (`Pending (N)`, `Issued`, `Dismissed`, `All`), debounced search (`250ms`), desktop table (`hidden md:block`) + mobile cards (`md:hidden`), `AdminTablePagination.vue`, one-click `Issue Invite Code` → `AdminInviteCodeReadyModal`, and `Dismiss` confirmation `UModal` (`sheetUi(420)`). | `AdminInviteRequestsTab.stories.ts` (Populated, Loading, Empty, FilterEmpty, Error, Mobile + `play` tests for issue & dismiss flows) |
| `app/components/admin/AdminNavShell.vue` *(update)* | Adds `Invite Requests` (`id: 'invite-requests'`, `icon: 'i-lucide-inbox'`) right after `Tenants` with `({pendingInviteRequestsCount})` badge when `> 0`. | Update `AdminNavShell.stories.ts` |
| `app/pages/admin/index.vue` *(update)* | Mounts `<AdminInviteRequestsTab v-else-if="currentTab === 'invite-requests'" />`. | — |

Update `.agents/skills/tamago-design-system/references/component-catalog.md` with the new landing and admin components.

---

### 3.7 Invariants at Risk & Protections

| `GEMINI.md` Invariant | Risk | Protection in This Design |
|---|---|---|
| **Server route guards (`server-guards.spec.ts`)** | Adding an unauthenticated public endpoint could bypass CSRF/no-store checks or trip static guard tests. | `definePublicHandler` enforces `noStore` + `assertRequestAllowed` + `toApiError`; `server-guards.spec.ts` explicitly whitelists `definePublicHandler` and `server/repositories/invite-requests.ts`. |
| **Zero PII in logs, URLs, or SSR HTML** | Requester emails could leak into server logs/audit summaries, or signed-in user state could serialize into public SSR HTML. | `auth.global.ts` short-circuits `auth: 'public'` before touching cookies/`useMe()`; navbar auth CTA resolves strictly client-side in `onMounted`; rate-limit keys are SHA-256 hashed; audit logs store request/code IDs only. |
| **Control DB vs Tenant DB isolation** | Admin queue must never fan out to tenant DBs. | `invite_requests` lives solely in Control DB; all list/count/mutate queries hit Control DB only. |
| **Offline-first PWA `/farm` launch & SW isolation** | Workbox `navigateFallback: '/farm'` would hijack `/`, `/pricing`, `/privacy`, `/terms` if kept on a denylist. | Switching to `navigateFallbackAllowlist` restricts SPA fallback to `/farm`, `/login`, `/welcome`, `/forgot-password`, `/no-farm`, `/auth` while keeping `start_url: '/farm'` and `/farm/**` prerendering intact. |
| **No double-issuance of invite codes** | Concurrent operator clicks could create two invite codes for one request. | Guarded conditional `UPDATE ... WHERE id = ? AND status = 'pending'` + cleanup of unused code on 0-row race returns `409 conflict`; UI disables row actions while mutating. |
| **Accurate v1 scope in marketing copy** | Promising out-of-scope features (AR, hen counts, staff roles) violates product guardrails. | Copy strictly reflects shipped v1 features (trays + loose by size, unsized rejects, computed inventory, orders/deliveries, sales/invoices, clients/default prices). |

---

### 3.8 Ordered Task List

#### Backend & Shared Contracts (`[BE]`)
- [x] **BE-1 — Control DB schema & migration:** Add `inviteRequests` table + indexes and new `adminAuditLogs.actionType` values (`invite_request_issue`, `invite_request_dismiss`) in `server/db/schema/control.ts`, update `AdminActionType` in `server/repositories/admin-audit.ts`, mirror table/indexes in `initControlDbSchema()` (`server/db/turso.ts`), and generate migration with `bun run db:generate:control -- --name create_invite_requests`.
- [x] **BE-2 — Shared schemas & API types:** Create `shared/schemas/invite-requests.ts` (`publicInviteRequestSchema`, `adminInviteRequestsQuerySchema`, `adminIssueInviteRequestSchema`) and add `AdminInviteRequestItem` / response types to `shared/types/api.ts`.
- [x] **BE-3 — Handler wrapper & repository:** Add `definePublicHandler` to `server/utils/handlers.ts`, add optional `skipAuditLog` to `createInviteCode` (`server/repositories/invite-codes.ts`), implement `server/repositories/invite-requests.ts` (`submitPublicInviteRequest`, `listInviteRequests`, `issueInviteForRequest`, `dismissInviteRequest`, `countPendingInviteRequests`), and update `getAdminFleetMetrics()` in `server/repositories/admin-tenants.ts` to include `pendingInviteRequestsCount`.
- [x] **BE-4 — Nitro API routes:** Implement `server/api/public/invite-requests.post.ts` (rate-limited + honeypot + non-leaking `200 { ok: true }`), `server/api/admin/invite-requests/index.get.ts`, `server/api/admin/invite-requests/[id]/issue.post.ts`, and `server/api/admin/invite-requests/[id]/dismiss.post.ts`.
- [x] **BE-5 — Routing, SEO & PWA config:** Update `nuxt.config.ts` (remove global `noindex`, add `X-Robots-Tag: noindex, nofollow` on `/farm/**`, `/admin/**`, `/login`, `/welcome`, `/forgot-password`, `/no-farm`, `/auth/**`, add explicit `ssr: true` for `/`, `/pricing`, `/privacy`, `/terms`, switch Workbox to `navigateFallbackAllowlist`) and update `tests/unit/server-guards.spec.ts` + add unit tests (`tests/unit/invite-requests.spec.ts`) covering validation, honeypot, duplicate pending email, rate limiting, guarded double-issue `409`, dismiss, and audit logging.

#### Frontend & Storybook (`[FE]`)
- [x] **FE-1 — Middleware & viewer-state composable:** Add early `if (to.meta.auth === 'public') return` in `app/middleware/auth.global.ts`, add defense-in-depth `noindex` meta to `app/layouts/default.vue`, `app/layouts/auth.vue`, `app/layouts/invoice.vue`, `app/pages/admin/index.vue`, and `app/pages/admin/login.vue`, and create `app/composables/usePublicViewerState.ts`.
- [x] **FE-2 — Public landing layout & shared components:** Build `app/layouts/landing.vue`, `app/components/landing/InviteRequestForm.vue` (+ `InviteRequestForm.stories.ts`), and `app/components/landing/LandingPhonePreview.vue` (+ `LandingPhonePreview.stories.ts`).
- [x] **FE-3 — Public pages:** Replace `app/pages/index.vue` with the full landing page, and build `app/pages/pricing.vue`, `app/pages/privacy.vue`, and `app/pages/terms.vue` with unique `useSeoMeta` and zero horizontal overflow on mobile (`375px`) and desktop (`≥ 1024px`).
- [x] **FE-4 — Admin invite requests queue:** Extract `app/utils/admin-invite-mailto.ts` and `app/components/admin/AdminInviteCodeReadyModal.vue` (+ `.stories.ts`), extend `app/composables/useAdmin.ts`, build `app/components/admin/AdminInviteRequestsTab.vue` (+ `.stories.ts`), and wire into `app/components/admin/AdminNavShell.vue` (+ `.stories.ts`) and `app/pages/admin/index.vue`.
- [x] **FE-5 — Catalog, docs & verification:** Update `.agents/skills/tamago-design-system/references/component-catalog.md` and `docs/egg-farm-app-architecture-spec.md` (Control DB `invite_requests` table + public SSR / SW allowlist rules), then run `bun run typecheck`, `bun run lint`, `bun run test:unit`, `bunx vitest run --project storybook` on new/modified story files, and `bun run check:build`.

---

### 3.9 Decisions

1. **Identical `200 { ok: true }` response for new, duplicate-pending, and honeypot submissions:** Returning `201` for new and `200` for duplicate (or a `duplicate: true` flag) would let an attacker enumerate which farm owners have requested Cloud Sync. Returning an identical `200 { ok: true }` protects privacy (AC10) while the UI displays a calm confirmation.
2. **`definePublicHandler` instead of exempting `/api/public/*` from `server-guards.spec.ts`:** Creating a dedicated wrapper preserves `Cache-Control: private, no-store`, CSRF `assertRequestAllowed`, and standardized `toApiError` mapping across 100% of `server/api/` routes with zero unguarded handlers.
3. **Partial unique index (`WHERE status = 'pending'`) over global unique on `invite_requests.email`:** Prevents duplicate pending rows under concurrent clicks while still letting an email re-request later if a prior request was dismissed or its invite code expired.
4. **Workbox `navigateFallbackAllowlist` over expanding `navigateFallbackDenylist`:** An allowlist of SPA routes (`/farm`, `/login`, `/welcome`, `/forgot-password`, `/no-farm`, `/auth`) is fail-safe for future public pages (`/blog`, `/docs`, etc.) and guarantees the SW never hijacks `/` or legal/marketing routes.
5. **Single `invite_request_issue` audit entry (with `skipAuditLog: true` on `createInviteCode`) vs. dual audit entries:** Keeps the operator audit log 1:1 with operator actions while still linking `inviteCodeId` in `details`.
6. **In-memory sliding-window rate limiter (`server/utils/rate-limit.ts`) vs. DB-backed rate limiting:** Matches existing auth/admin endpoints with zero extra DB writes per blocked request; acceptable for early-access traffic on Vercel serverless, and can be swapped to Turso/KV later if needed without changing the API contract.

## 4. Implementation notes (Devs)
- **[BE] Built:**
  - Control DB schema & migration: `server/db/schema/control.ts` (`inviteRequests` + partial unique index `invite_requests_pending_email_key` + `invite_request_issue` / `invite_request_dismiss` audit enum values), `server/repositories/admin-audit.ts`, `server/db/turso.ts` (`initControlDbSchema()`), and `server/db/migrations/control/0002_create_invite_requests.sql`.
  - Shared contracts: `shared/schemas/invite-requests.ts` and `shared/types/api.ts`.
  - Handler & repositories: `server/utils/handlers.ts` (`definePublicHandler`), `server/repositories/invite-codes.ts` (`skipAuditLog`), `server/repositories/invite-requests.ts`, and `server/repositories/admin-tenants.ts` (`pendingInviteRequestsCount` in fleet metrics).
  - Nitro API routes: `server/api/public/invite-requests.post.ts`, `server/api/admin/invite-requests/index.get.ts`, `server/api/admin/invite-requests/[id]/issue.post.ts`, `server/api/admin/invite-requests/[id]/dismiss.post.ts`.
  - SEO/PWA & tests: `nuxt.config.ts` (removed global `noindex`, added `X-Robots-Tag: noindex, nofollow` on private routes, explicit `ssr: true` on `/`, `/pricing`, `/privacy`, `/terms`, Workbox `navigateFallbackAllowlist`), `tests/unit/server-guards.spec.ts`, `tests/unit/invite-requests.spec.ts`.
- **[FE] Built (Variation B approved direction):**
  - Middleware & viewer state: `app/middleware/auth.global.ts` (early return for `public` routes except `/welcome` so the owner-lock and onboarding checks still run on `/welcome`), defense-in-depth `noindex` meta on `default.vue`, `auth.vue`, `invoice.vue`, `admin/index.vue`, `admin/login.vue`, and `app/composables/usePublicViewerState.ts`.
  - Landing layout & components: `app/layouts/landing.vue`, `app/components/landing/InviteRequestForm.vue` (+ `.stories.ts`), `app/components/landing/LandingPhonePreview.vue` (+ `.stories.ts`).
  - Public pages: `app/pages/index.vue` (Variation B hero with Live App Sync Simulator & layered Desktop + Mobile workbench, 5-workflow feature switcher, 3-stage interactive Barn → Phone → Cloud Sync flow, `#request-invite`, `#faq`, final CTA), `app/pages/pricing.vue`, `app/pages/privacy.vue`, `app/pages/terms.vue`.
  - Admin invite requests queue: `app/utils/admin-invite-mailto.ts`, `app/components/admin/AdminInviteCodeReadyModal.vue` (+ `.stories.ts`), `app/composables/useAdmin.ts`, `app/components/admin/AdminInviteRequestsTab.vue` (+ `.stories.ts`), `app/components/admin/AdminNavShell.vue` (+ `.stories.ts`), `app/pages/admin/index.vue`, `.storybook/story-helpers.ts`.
  - Catalog: `.agents/skills/tamago-design-system/references/component-catalog.md`.

## 5. QA report (QA)
**Verdict:** PASS

### Acceptance Criteria Verification
| AC | Status | Evidence |
|---|---|---|
| **AC1** | ✅ | `app/pages/index.vue:298-337` (Hero + `Try Free Offline` → `/welcome`, `Request Cloud Sync Invite`, `Log in` → `/login`), `:459` (`LandingPhonePreview.vue`), `:790` (`#features`), `:1645-1668` (`#request-invite` + `InviteRequestForm.vue`), `:1695` (`#faq`). |
| **AC2** | ✅ | `app/pages/pricing.vue:76-235` renders side-by-side Free Offline (`Try Free Offline` → `/welcome`) and Cloud Sync ("Free during early access", invite-only, `InviteRequestForm`, `Log in` → `/login`). |
| **AC3** | ✅ | `app/pages/privacy.vue:1-174` and `app/pages/terms.vue:1-166` cover Free Offline local-only data, Cloud Sync, and invite requests; linked in `app/layouts/landing.vue:26-32` footer & mobile menu. |
| **AC4** | ✅ | `app/layouts/landing.vue:46-248` (`min-h-11` mobile targets, `mode="slideover"` menu), `InviteRequestForm.vue` (`size="xl"`), and responsive grids across `index.vue`, `pricing.vue`, `privacy.vue`, `terms.vue`. Verified by 5 Storybook story suites (23 tests, including Mobile variants). |
| **AC5** | ✅ | `app/middleware/auth.global.ts:21` short-circuits `if (to.meta.auth === 'public' && to.path !== '/welcome') return`; `app/pages/index.vue:5-8` sets `auth: 'public'`. |
| **AC6** | ✅ | `app/composables/usePublicViewerState.ts:11-92` resolves `'visitor' \| 'farmer' \| 'operator' \| 'both'` strictly in `onMounted`; `app/layouts/landing.vue:78-134,182-248` swaps navbar & mobile menu CTAs without SSR mismatch. |
| **AC7** | ✅ | `nuxt.config.ts:140-163` preserves `/farm/**` SPA, `/admin/**` SSR, auth routes, and legacy 307 redirects; `:228` keeps `start_url: '/farm'`; `:261-269` uses `navigateFallbackAllowlist`. |
| **AC8** | ✅ | `app/components/landing/InviteRequestForm.vue:70-95` locks duplicate submits via `submitting` and posts to `server/api/public/invite-requests.post.ts:12-39`; verified in `tests/unit/invite-requests.spec.ts`. |
| **AC9** | ✅ | `app/components/landing/InviteRequestForm.vue:46-68` (inline Zod validation) and `:96-120` (error/offline alert preserving `state.email` & `state.farmName` with Retry); verified in `InviteRequestForm.stories.ts` (7 play tests). |
| **AC10** | ✅ | `server/repositories/invite-requests.ts:49-85` + `server/db/schema/control.ts:133-135` (`invite_requests_pending_email_key`) + `server/api/public/invite-requests.post.ts:13-33` (per-IP 5/15m, per-IP+email 3/15m, honeypot, non-leaking `200 { ok: true }`); verified in `tests/unit/invite-requests.spec.ts:150-224`. |
| **AC11** | ✅ | `app/components/admin/AdminInviteRequestsTab.vue` + `server/api/admin/invite-requests/index.get.ts` support status filtering, search, pagination, empty/filter-empty, and error+Retry; verified in `tests/unit/invite-requests.spec.ts:226-259` and `AdminInviteRequestsTab.stories.ts` (7 tests). |
| **AC12** | ✅ | `server/repositories/invite-requests.ts:157-243` + `server/api/admin/invite-requests/[id]/issue.post.ts` atomically issue code (`createInviteCode` with `skipAuditLog: true`), guard against double-issue (`409 conflict`), and log one `invite_request_issue` audit entry without PII; verified in `tests/unit/invite-requests.spec.ts:261-314`. |
| **AC13** | ✅ | All `/api/admin/invite-requests*` routes use `defineAdminHandler`, verified by `tests/unit/server-guards.spec.ts`. |
| **AC14** | ✅ | `nuxt.config.ts:107-120` removes global `noindex`; `:134-137` sets `ssr: true` on `/`, `/pricing`, `/privacy`, `/terms`; all 4 pages set unique `useSeoMeta`; `auth.global.ts:21` & `usePublicViewerState.ts:12-20` prevent PII/session in SSR HTML. |
| **AC15** | ✅ | `nuxt.config.ts:55-58,140-153` emits `X-Robots-Tag: noindex, nofollow` on `/farm/**`, `/login`, `/welcome`, `/forgot-password`, `/no-farm`, `/auth/**`, `/admin/**`, reinforced by `useHead` meta in `default.vue:76-79`, `auth.vue:7-9`, `invoice.vue:6-8`, `admin/index.vue:8-11`, `admin/login.vue:10-13`. |
| **AC16** | ✅ | `nuxt.config.ts:260-269` (`workbox.navigateFallbackAllowlist`) restricts SW navigation fallback to `/farm`, `/login`, `/welcome`, `/forgot-password`, `/no-farm`, `/auth`, excluding `/`, `/pricing`, `/privacy`, `/terms`, `/admin/**`, `/api/**`. |

### Findings
- **Blocking:** None.
- **Should fix:** None.
- **Notes:**
  - `docs/egg-farm-app-architecture-spec.md:45,98-106` still describes Nuxt as globally `ssr: false` and does not yet list `invite_requests` in the Control DB section or the hybrid SSR/SW allowlist rules (remaining doc item from FE-5).
  - `app/pages/privacy.vue` and `app/pages/terms.vue` ship with `[OPERATOR_LEGAL_NAME]`, `[GOVERNING_JURISDICTION]`, `[PRIVACY_CONTACT_EMAIL]`, `[SUPPORT_CONTACT_EMAIL]`, and `[LAUNCH_DATE]` placeholders pending owner sign-off (Open Question #2).

### Tests Run
- `bun run test:unit`: **PASS** — 103 test files, 1,348 tests passed (`tests/unit/invite-requests.spec.ts`, `tests/unit/server-guards.spec.ts`, etc.).
- `bun run typecheck`: **PASS** (`nuxt typecheck`, exit code 0).
- `bun run lint`: **PASS** (`eslint .`, exit code 0).
- `bunx vitest run --project storybook app/components/landing/InviteRequestForm.stories.ts app/components/landing/LandingPhonePreview.stories.ts app/components/admin/AdminInviteCodeReadyModal.stories.ts app/components/admin/AdminInviteRequestsTab.stories.ts app/components/admin/AdminNavShell.stories.ts`: **PASS** — 5 test files, 23 tests passed in headless Chromium.
- `bun run check:build`: **PASS** (`check:build OK: no secret key material in .output.`).
