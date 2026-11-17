# Deploy runbook

## Vercel
- Connect the repository directly in the Vercel dashboard. Vercel automatically detects Nuxt 4 and builds on push.
- Configure public Firebase environment variables in Vercel:
  - `NUXT_PUBLIC_FIREBASE_API_KEY`
  - `NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
  - `NUXT_PUBLIC_FIREBASE_PROJECT_ID`
  - `NUXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
  - `NUXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
  - `NUXT_PUBLIC_FIREBASE_APP_ID`
- Configure server-only credentials in Vercel:
  - `FIREBASE_SERVICE_ACCOUNT` (or `GOOGLE_APPLICATION_CREDENTIALS` path)
  - `NUXT_TURSO_CONTROL_URL`
  - `NUXT_TURSO_CONTROL_AUTH_TOKEN`
- Do NOT expose `FIREBASE_SERVICE_ACCOUNT` or Turso auth tokens to `NUXT_PUBLIC_*`.
- `check:build` runs on every build (`bun run check:build`) to verify no private key material is leaked into public client bundles.
- GitHub Actions (`.github/workflows/ci.yml`):
  1. `checks` job runs lint, typecheck, unit tests, and production build secret checks on PRs & main.
  2. `migrate` job pushes Drizzle schema migrations to the Control DB on push to `main`.
- Required GitHub Secrets (under the `production` Environment or Repository Secrets):
  - `NUXT_TURSO_CONTROL_URL`: URL of the production Turso Control DB.
  - `NUXT_TURSO_CONTROL_AUTH_TOKEN`: Auth token for the production Turso Control DB.

## Runtime environment (`NODE_ENV` and `VERCEL`)
- **Do not hardcode `NODE_ENV` in `.env`:** Nuxt, Vitest, and Vercel manage `NODE_ENV` automatically for each lifecycle, and hardcoding it in `.env` can override build or test modes.
- **Local development & testing:**
  - `bun run dev` sets `NODE_ENV=development`; `bun run build` sets `NODE_ENV=production`.
  - `bun run test:unit` (Vitest) sets `NODE_ENV=test`.
  - `server/utils/env.ts` exports `getNodeEnv()` (returns trimmed `NODE_ENV` or `'development'` when unset/blank), `isProductionEnv()`, and `isServerlessEnv()`.
- **Standalone CLI (`bun run provision`):**
  - Runs directly via `bun --env-file=.env server/cli/provision.ts` outside Nuxt/Nitro, where Bun leaves `NODE_ENV` unset.
  - `main()` in `server/cli/provision.ts` defaults an unset or blank `NODE_ENV` to `'development'` before any database or Firebase initialization, while preserving any explicit `NODE_ENV` passed on the command line (e.g., `NODE_ENV=production bun run provision ...`).
- **Vercel production & previews:**
  - Vercel sets `VERCEL=1` at runtime (in both production and preview deployments) and builds Nuxt with `NODE_ENV=production`.
  - `isProductionEnv()` returns `true` when `getNodeEnv() === 'production'` or `Boolean(process.env.VERCEL)` is truthy, ensuring production-grade auth/cookie checks on all Vercel deployments.
  - `isServerlessEnv()` detects `VERCEL`, `AWS_LAMBDA_FUNCTION_NAME`, or `NETLIFY` so serverless runtimes treat the bundle directory as read-only (e.g., redirecting relative `file:` libSQL paths to `os.tmpdir()`).

## Firebase & Turso checklist
- [ ] Firebase Auth > Sign-in method: Email/Password enabled. Disable anonymous sign-in or public user registration (farms & owners are provisioned via `bun run provision`).
- [ ] Firebase Auth > Authorized domains: Add your production and preview Vercel domains.
- [ ] Turso: Control database created (`libsql://...`) and auth token generated.
- [ ] Keep private keys and tokens out of client bundles; verify with `bun run check:build`.

## Known audit leftovers (`bun audit`)
Remaining after `bun update` and `overrides`, all transitive through Nuxt with no fix yet: `simple-git` (via `@nuxt/devtools`, dev-only), `node-forge` (via listhen), `braces` (via nitropack's globby). DevTools is enabled only in dev (`devtools: { enabled: true }` is a no-op in production builds).
