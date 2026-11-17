import type { Browser } from '@playwright/test'
import { test, expect } from './fixtures'
import {
  completeUpgradeModalRegistration,
  createCleanContext,
  onboardFreeDevice,
} from './upgrade-helper'

async function setupCloudAccount(browser: Browser, sizeBtnLabel: string, email: string, password: string) {
  const { context, close } = await createCleanContext(browser)
  const page = await context.newPage()
  await onboardFreeDevice(page)

  await page.goto('/farm/production')
  await page.getByRole('button', { name: /add production|log production/i }).first().click()
  await page.getByRole('button', { name: sizeBtnLabel }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('[data-day]').first()).toContainText('1 tray')

  await page.goto('/farm/settings')
  await page.getByRole('button', { name: /upgrade to cloud/i }).click()
  await completeUpgradeModalRegistration(page, {
    farmName: `Guard Farm ${Date.now()}`,
    email,
    password,
  })
  await close()
}

test.describe('Feature 12: Multi-Device Overwrite Guard & Sign-Out Isolation', () => {
  test('warns on dirty Free device, allows backup + cancel preservation, replaces on confirm, and wipes OPFS on sign-out', async ({ browser }) => {
    test.setTimeout(60_000)
    const ts = Date.now()
    const email = `guard-e2e-${ts}@example.com`
    const password = 'TestPassword123!'

    // 1. Provision Cloud account with 1 tray Large
    await setupCloudAccount(browser, 'Increase Large trays', email, password)

    // 2. Clean secondary browser has local Free production (2 trays Small)
    const deviceHandle = await createCleanContext(browser)
    const page = await deviceHandle.context.newPage()
    await onboardFreeDevice(page)

    await page.goto('/farm/production')
    await page.getByRole('button', { name: /add production|log production/i }).first().click()
    const incSmall = page.getByRole('button', { name: 'Increase Small trays' })
    await incSmall.click()
    await incSmall.click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('[data-day]').first()).toContainText('2 trays')

    // 3. Sign into Cloud account -> ConfirmReplaceLocalDialog blocks hydration
    await page.goto('/login')
    await page.getByLabel('Email').fill(email)
    await page.locator('input[type=password]').fill(password)
    await page.getByRole('button', { name: /^sign in$/i }).click()

    const replaceHeading = page.getByRole('heading', { name: /replace local farm data/i })
    await expect(replaceHeading).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('1 production day')).toBeVisible()

    // Verify no horizontal overflow on dialog (especially mobile 375px)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)

    // 4. Download JSON backup inside dialog (dialog stays open)
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /download backup \(json\)/i }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/\.json$/i)
    await expect(page.getByRole('button', { name: /backup downloaded/i })).toBeVisible()

    // 5. Cancel -> keeps local Free data intact and signs Firebase back out
    await page.getByRole('button', { name: /cancel and keep local data/i }).click()
    await expect(replaceHeading).toBeHidden()
    await expect(page).toHaveURL(/\/login/)

    await page.getByRole('link', { name: /continue offline without signing in/i }).click()
    await page.waitForURL(u => u.pathname.startsWith('/farm'), { timeout: 15_000 })
    await page.goto('/farm/production')
    await expect(page.locator('[data-day]').first()).toContainText('2 trays')
    await expect(page.locator('[data-day]').first()).toContainText('Small')

    // 6. Sign in again and explicitly Confirm Replace
    await page.goto('/login')
    await page.getByLabel('Email').fill(email)
    await page.locator('input[type=password]').fill(password)
    await page.getByRole('button', { name: /^sign in$/i }).click()
    await expect(replaceHeading).toBeVisible({ timeout: 15_000 })

    await page.getByRole('button', { name: /replace local data with cloud/i }).click()
    await page.waitForURL(u => u.pathname.startsWith('/farm'), { timeout: 15_000 })
    await page.goto('/farm/production')
    await expect(page.locator('[data-day]').first()).toContainText('1 tray')
    await expect(page.locator('[data-day]').first()).toContainText('Large')
    await expect(page.locator('[data-day]').first()).not.toContainText('Small')

    // 7. Sign out -> OPFS wiped so shared-device offline entry sees empty farm
    await page.getByRole('button', { name: 'Account menu' }).first().click()
    await page.getByRole('menuitem', { name: /sign out/i }).click()
    await page.waitForURL('**/login**', { timeout: 15_000 })

    await page.getByRole('link', { name: /continue offline without signing in/i }).click()
    await page.waitForURL(u => u.pathname.startsWith('/farm'), { timeout: 15_000 })
    await page.goto('/farm/production')
    await expect(page.getByRole('heading', { name: /no production logged yet/i })).toBeVisible({ timeout: 15_000 })

    await deviceHandle.close()
  })

  test('pristine device bypasses confirmation dialog and hydrates cloud farm directly', async ({ browser }) => {
    const ts = Date.now()
    const email = `pristine-e2e-${ts}@example.com`
    const password = 'TestPassword123!'

    await setupCloudAccount(browser, 'Increase Medium trays', email, password)

    const freshHandle = await createCleanContext(browser)
    const page = await freshHandle.context.newPage()
    await page.goto('/login')
    await page.getByLabel('Email').fill(email)
    await page.locator('input[type=password]').fill(password)
    await page.getByRole('button', { name: /^sign in$/i }).click()

    await page.waitForURL(u => u.pathname.startsWith('/farm'), { timeout: 15_000 })
    await expect(page.getByRole('heading', { name: /replace local farm data/i })).toHaveCount(0)
    await page.goto('/farm/production')
    await expect(page.locator('[data-day]').first()).toContainText('1 tray')
    await expect(page.locator('[data-day]').first()).toContainText('Medium')

    await freshHandle.close()
  })
})
