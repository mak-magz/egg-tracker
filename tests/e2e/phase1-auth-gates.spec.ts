import type { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import {
  completeUpgradeModalRegistration,
  createCleanContext,
  mintInviteCode,
  onboardFreeDevice,
  verifyEmulatorEmail,
} from './upgrade-helper'

async function expireFirebaseAuthToken(page: Page) {
  await page.evaluate(async () => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key || !key.startsWith('firebase:authUser:')) continue
      const raw = localStorage.getItem(key)
      if (!raw) continue
      try {
        const parsed = JSON.parse(raw) as { stsTokenManager?: { expirationTime?: number } }
        if (parsed?.stsTokenManager) {
          parsed.stsTokenManager.expirationTime = 1
          localStorage.setItem(key, JSON.stringify(parsed))
        }
      }
      catch {
        // ignore non-JSON entries
      }
    }

    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('firebaseLocalStorageDb')
      req.onerror = () => reject(req.error)
      req.onsuccess = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('firebaseLocalStorage')) {
          db.close()
          resolve()
          return
        }
        const tx = db.transaction('firebaseLocalStorage', 'readwrite')
        const store = tx.objectStore('firebaseLocalStorage')
        const cursorReq = store.openCursor()
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result
          if (!cursor) return
          const record = cursor.value as { value?: { stsTokenManager?: { expirationTime?: number } } }
          if (record?.value?.stsTokenManager) {
            record.value.stsTokenManager.expirationTime = 1
            cursor.update(record)
          }
          cursor.continue()
        }
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => {
          db.close()
          reject(tx.error)
        }
      }
    })
  })
}

test.describe('Phase 1 Security & Auth Gates', () => {
  test('UpgradeModal rejects invalid invite code and unverified email before provisioning', async ({ browser }) => {
    const ts = Date.now()
    const email = `phase1-gate-${ts}@example.com`
    const password = 'TestPassword123!'

    const handle = await createCleanContext(browser, {
      allowedHttpPatterns: ['/api/account/verify-invite'],
      allowedConsolePatterns: ['[upgrade] Failed:'],
    })
    const page = await handle.context.newPage()

    await onboardFreeDevice(page)
    await page.goto('/farm/settings')
    await page.getByRole('button', { name: /upgrade to cloud/i }).click()

    await expect(page.getByRole('heading', { name: /upgrade to cloud/i })).toBeVisible()
    await page.getByPlaceholder('e.g. Sunrise Farm').fill(`Gate Farm ${ts}`)
    await page.getByPlaceholder('e.g. TMG-XXXX-XXXX').fill('TMG-BAD0-CODE')
    await page.getByPlaceholder('owner@example.com').fill(email)
    await page.getByPlaceholder('Min 8 characters').fill(password)
    await page.getByRole('button', { name: /create & sync/i }).click()

    await expect(page.getByText(/invalid, expired, or already used invite code/i)).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('heading', { name: /verify your email/i })).toHaveCount(0)

    // Mint a valid invite code bound to this email and proceed to email verification
    const validCode = mintInviteCode({ email, note: 'e2e-phase1-gate' })
    await page.getByPlaceholder('e.g. TMG-XXXX-XXXX').fill(validCode)
    await page.getByRole('button', { name: /create & sync/i }).click()

    await expect(page.getByRole('heading', { name: /verify your email/i })).toBeVisible({ timeout: 15_000 })

    // Attempting to continue before verifying email stays blocked
    await page.getByRole('button', { name: /i've verified/i }).click()
    await expect(page.getByText(/your email is not verified yet/i)).toBeVisible({ timeout: 15_000 })

    // Verify via emulator OOB link and finish upgrade
    await verifyEmulatorEmail(email)
    await page.getByRole('button', { name: /i've verified/i }).click()
    await expect(page.getByText('Upgraded to Cloud Sync', { exact: true })).toBeVisible({ timeout: 15_000 })

    await handle.close()
  })

  test('INVALID_REFRESH_TOKEN locks device on /login without redirect loops and allows re-auth or explicit reset', async ({ browser }) => {
    test.setTimeout(60_000)
    const ts = Date.now()
    const email = `owner-lock-${ts}@example.com`
    const password = 'TestPassword123!'

    const handle = await createCleanContext(browser, {
      allowedHttpPatterns: ['securetoken.googleapis.com'],
      allowedPageErrorPatterns: ['auth/invalid-refresh-token'],
    })
    const page = await handle.context.newPage()

    // 1. Onboard Free, log 1 tray Large, and upgrade to Cloud
    await onboardFreeDevice(page)
    await page.goto('/farm/production')
    await page.getByRole('button', { name: /add production|log production/i }).first().click()
    await page.getByRole('button', { name: 'Increase Large trays' }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('[data-day]').first()).toContainText('1 tray')

    await page.goto('/farm/settings')
    await page.getByRole('button', { name: /upgrade to cloud/i }).click()
    await completeUpgradeModalRegistration(page, {
      farmName: `Lock Farm ${ts}`,
      email,
      password,
    })

    // 2. Simulate terminal INVALID_REFRESH_TOKEN on token refresh
    await page.route('**/securetoken.googleapis.com/**', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 400,
            message: 'INVALID_REFRESH_TOKEN',
            status: 'INVALID_ARGUMENT',
          },
        }),
      })
    })
    await expireFirebaseAuthToken(page)

    await page.goto('/farm')
    await page.waitForURL(u => u.pathname === '/login', { timeout: 15_000 })

    // 3. Verify Owner-Lock Gate UI on /login
    const lockBannerText = /this device has offline farm data tied to a cloud account/i
    await expect(page.getByText(lockBannerText)).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('link', { name: /continue offline without signing in/i })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /reset device data & start fresh/i })).toBeVisible()

    // 4. Verify /welcome, /farm, and / never loop or hit error.vue while locked
    for (const blockedPath of ['/welcome', '/farm', '/']) {
      await page.goto(blockedPath)
      await page.waitForURL(u => u.pathname === '/login', { timeout: 15_000 })
      await expect(page.getByText(lockBannerText)).toBeVisible({ timeout: 15_000 })
      await expect(page.getByRole('heading', { name: /something went wrong/i })).toHaveCount(0)
    }

    // 5. Path A: Re-authenticate cleanly and confirm cloud data is restored
    await page.unroute('**/securetoken.googleapis.com/**')
    await page.getByLabel('Email').fill(email)
    await page.locator('input[type=password]').fill(password)
    await page.getByRole('button', { name: /^sign in$/i }).click()

    const replaceHeading = page.getByRole('heading', { name: /replace local farm data/i })
    await expect(replaceHeading).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: /replace local data with cloud/i }).click()

    await page.waitForURL(u => u.pathname.startsWith('/farm'), { timeout: 15_000 })
    await page.goto('/farm/production')
    await expect(page.locator('[data-day]').first()).toContainText('1 tray')

    // 6. Path B: Trigger INVALID_REFRESH_TOKEN again and explicitly reset locked device
    await page.route('**/securetoken.googleapis.com/**', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 400,
            message: 'INVALID_REFRESH_TOKEN',
            status: 'INVALID_ARGUMENT',
          },
        }),
      })
    })
    await expireFirebaseAuthToken(page)
    await page.goto('/farm')
    await page.waitForURL(u => u.pathname === '/login', { timeout: 15_000 })

    await page.getByRole('button', { name: /reset device data & start fresh/i }).click()
    await expect(page.getByRole('heading', { name: /reset device data\?/i })).toBeVisible()
    await expect(page.getByText('1 production day')).toBeVisible()
    await page.getByRole('button', { name: /erase local data & start fresh/i }).click()

    await page.waitForURL(u => u.pathname === '/welcome', { timeout: 15_000 })
    await page.getByRole('button', { name: /start tracking/i }).click()
    await page.waitForURL(u => u.pathname.startsWith('/farm'), { timeout: 15_000 })
    await page.goto('/farm/production')
    await expect(page.getByRole('heading', { name: /no production logged yet/i })).toBeVisible({ timeout: 15_000 })

    await handle.close()
  })
})
