import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'

export interface LocalE2eEnv {
  controlDbUrl: string
  emulatorHost: string
  projectId: string
}

export function loadLocalE2eEnv(): LocalE2eEnv {
  if (existsSync('.env')) {
    process.loadEnvFile('.env')
  }

  const controlDbUrl = process.env.NUXT_TURSO_CONTROL_URL || 'file:local-control.db'
  const isLocalFile = controlDbUrl.startsWith('file:')
  const controlHost = URL.canParse(controlDbUrl) ? new URL(controlDbUrl).hostname : ''
  if (!isLocalFile && controlHost !== '127.0.0.1' && controlHost !== 'localhost') {
    throw new Error('e2e refuses to run: NUXT_TURSO_CONTROL_URL must be a local file: or 127.0.0.1/localhost URL.')
  }

  const emulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099'
  const emulatorHostname = emulatorHost.split(':')[0]
  if (emulatorHostname !== '127.0.0.1' && emulatorHostname !== 'localhost') {
    throw new Error('e2e refuses to run: FIREBASE_AUTH_EMULATOR_HOST must be a 127.0.0.1 or localhost address.')
  }

  const projectId = process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID || 'demo-no-project'
  return { controlDbUrl, emulatorHost, projectId }
}

export interface CleanContextHandle {
  context: BrowserContext
  errors: string[]
  close: () => Promise<void>
}

function matchesPattern(value: string, patterns: Array<string | RegExp>): boolean {
  return patterns.some(p => (typeof p === 'string' ? value.includes(p) : p.test(value)))
}

/**
 * Creates a clean unauthenticated BrowserContext (`storageState: undefined`) with
 * `#nuxt-devtools-container` hidden (preventing mobile click interception) and
 * automatic tracking of HTTP >= 400 responses, page errors, console.error, and Vue warnings.
 */
export async function createCleanContext(
  browser: Browser,
  opts?: {
    allowedHttpPatterns?: Array<string | RegExp>
    allowedConsolePatterns?: Array<string | RegExp>
    allowedPageErrorPatterns?: Array<string | RegExp>
  },
): Promise<CleanContextHandle> {
  const context = await browser.newContext({ storageState: undefined })
  const errors: string[] = []
  const allowedHttpPatterns = opts?.allowedHttpPatterns ?? []
  const allowedConsolePatterns = opts?.allowedConsolePatterns ?? []
  const allowedPageErrorPatterns = opts?.allowedPageErrorPatterns ?? []

  await context.addInitScript(() => {
    const style = document.createElement('style')
    style.textContent = '#nuxt-devtools-container{display:none!important}'
    const attach = () => {
      if (document.head && !style.isConnected) {
        document.head.appendChild(style)
      }
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', attach)
    }
    else {
      attach()
    }
  })

  context.on('page', (page) => {
    page.on('response', (r) => {
      if (r.status() >= 400) {
        const url = r.url()
        if (!matchesPattern(url, allowedHttpPatterns)) {
          errors.push(`http ${r.status()}: ${r.request().method()} ${url}`)
        }
      }
    })
    page.on('pageerror', (e) => {
      const msg = `${e.message}\n${e.stack ?? ''}`
      if (!matchesPattern(msg, allowedPageErrorPatterns)) {
        errors.push(`pageerror: ${msg}`)
      }
    })
    page.on('console', (m) => {
      const text = m.text()
      if ((m.type() === 'error' && !text.startsWith('Failed to load resource')) || text.includes('[Vue warn]')) {
        if (!matchesPattern(text, allowedConsolePatterns)) {
          errors.push(`console.${m.type()}: ${text}`)
        }
      }
    })
  })

  return {
    context,
    errors,
    close: async () => {
      await context.close()
      expect(errors, 'browser console errors / Vue warnings').toEqual([])
    },
  }
}

/**
 * Mints a real invite code against the local Control DB via `server/cli/provision.ts invite`.
 */
export function mintInviteCode(opts?: { email?: string, note?: string, expiresInDays?: number }): string {
  const { controlDbUrl, emulatorHost, projectId } = loadLocalE2eEnv()

  const args = ['server/cli/provision.ts', 'invite', '--yes']
  if (opts?.email) args.push('--email', opts.email)
  if (opts?.note) args.push('--note', opts.note)
  if (opts?.expiresInDays !== undefined) args.push('--expires-in-days', String(opts.expiresInDays))

  const run = spawnSync('bun', args, {
    encoding: 'utf8',
    env: {
      ...process.env,
      FIREBASE_AUTH_EMULATOR_HOST: emulatorHost,
      NUXT_PUBLIC_FIREBASE_PROJECT_ID: projectId,
      NUXT_TURSO_CONTROL_URL: controlDbUrl,
      TURSO_API_TOKEN: '',
      TURSO_ORG: '',
    },
  })
  if (run.status !== 0) {
    throw new Error(`provision invite failed (status ${run.status}): ${run.stderr || run.stdout}`)
  }

  const match = run.stdout.match(/Created invite code:\s*(TMG-[A-Z0-9]{4}-[A-Z0-9]{4})/i)
  if (!match?.[1]) {
    throw new Error(`Could not parse invite code from provision CLI output:\n${run.stdout}`)
  }
  return match[1]
}

interface EmulatorOobResponse {
  oobCodes?: Array<{
    email?: string
    requestType?: string
    oobCode?: string
    oobLink?: string
  }>
}

/**
 * Polls the Firebase Auth Emulator OOB codes REST endpoint for a VERIFY_EMAIL link
 * addressed to `email` and applies it so Firebase sets `email_verified = true`.
 */
export async function verifyEmulatorEmail(email: string, opts?: { timeoutMs?: number }): Promise<void> {
  const { emulatorHost, projectId } = loadLocalE2eEnv()
  const endpoint = `http://${emulatorHost}/emulator/v1/projects/${projectId}/oobCodes`
  const targetEmail = email.trim().toLowerCase()
  const deadline = Date.now() + (opts?.timeoutMs ?? 10_000)

  let oobLink: string | undefined
  while (Date.now() < deadline) {
    const res = await fetch(endpoint)
    if (res.ok) {
      const data = await res.json() as EmulatorOobResponse
      const matches = (data.oobCodes ?? []).filter(
        c => c.email?.toLowerCase() === targetEmail && c.requestType === 'VERIFY_EMAIL' && Boolean(c.oobLink),
      )
      const latest = matches[matches.length - 1]
      if (latest?.oobLink) {
        oobLink = latest.oobLink
        break
      }
    }
    await new Promise(resolve => setTimeout(resolve, 100))
  }

  if (!oobLink) {
    throw new Error(`Timed out waiting for Firebase emulator VERIFY_EMAIL oobLink for ${email}`)
  }

  const applyRes = await fetch(oobLink)
  if (!applyRes.ok) {
    throw new Error(`Failed to apply Firebase emulator oobLink (${applyRes.status}): ${await applyRes.text()}`)
  }
}

/**
 * Completes the Free-tier `/welcome` onboarding flow on a clean browser page if needed.
 */
export async function onboardFreeDevice(page: Page): Promise<void> {
  await page.goto('/')
  await page.waitForURL(u => u.pathname === '/welcome' || u.pathname.startsWith('/farm'), { timeout: 15_000 })
  if (page.url().includes('/welcome')) {
    const startBtn = page.getByRole('button', { name: /start tracking/i })
    await expect(startBtn).toBeVisible({ timeout: 15_000 })
    await startBtn.click()
    await page.waitForURL(u => u.pathname.startsWith('/farm'), { timeout: 15_000 })
  }
}

/**
 * Fills and submits an already-open `UpgradeModal`, mints a real invite code if omitted,
 * verifies the email through the Firebase Auth Emulator OOB endpoint, and continues.
 */
export async function completeUpgradeModalRegistration(
  page: Page,
  opts: {
    farmName: string
    email: string
    password: string
    inviteCode?: string
    waitForSuccessToast?: boolean
  },
): Promise<{ inviteCode: string }> {
  const inviteCode = opts.inviteCode ?? mintInviteCode({ email: opts.email, note: 'e2e-upgrade' })

  await expect(page.getByRole('heading', { name: /upgrade to cloud/i })).toBeVisible()
  await page.getByPlaceholder('e.g. Sunrise Farm').fill(opts.farmName)
  await page.getByPlaceholder('e.g. TMG-XXXX-XXXX').fill(inviteCode)
  await page.getByPlaceholder('owner@example.com').fill(opts.email)
  await page.getByPlaceholder('Min 8 characters').fill(opts.password)
  await page.getByRole('button', { name: /create & sync/i }).click()

  await expect(page.getByRole('heading', { name: /verify your email/i })).toBeVisible({ timeout: 15_000 })
  await verifyEmulatorEmail(opts.email)
  await page.getByRole('button', { name: /i've verified/i }).click()

  if (opts.waitForSuccessToast !== false) {
    await expect(page.getByText('Upgraded to Cloud Sync', { exact: true })).toBeVisible({ timeout: 15_000 })
  }

  return { inviteCode }
}
