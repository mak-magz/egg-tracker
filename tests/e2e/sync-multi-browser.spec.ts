import { test, expect } from './fixtures'
import {
  completeUpgradeModalRegistration,
  createCleanContext,
  onboardFreeDevice,
} from './upgrade-helper'

test.describe('Multi-Browser Sync: Production Duplication Regression', () => {
  test('Device 1 logs 1 tray, upgrades to Cloud; Device 2 logs in and shows strictly 1 tray (not 2 trays)', async ({ browser }) => {
    const timestamp = Date.now()
    const email = `sync-e2e-${timestamp}@example.com`
    const password = 'TestPassword123!'
    const farmName = `Sync Farm ${timestamp}`

    // -----------------------------------------------------------------------------------
    // CONTEXT 1: Browser 1 (Free / Local-Only Device)
    // -----------------------------------------------------------------------------------
    const handle1 = await createCleanContext(browser)
    const page1 = await handle1.context.newPage()

    await onboardFreeDevice(page1)

    // 1. Navigate to Production screen
    await page1.goto('/farm/production')

    // 2. Open Log Production form
    const logBtn = page1.getByRole('button', { name: /add production|log production/i }).first()
    await expect(logBtn).toBeVisible()
    await logBtn.click()
    await expect(page1.getByRole('heading', { name: /log production/i })).toBeVisible()

    // 3. Fill 1 tray for Large eggs and save
    const incLargeBtn = page1.getByRole('button', { name: 'Increase Large trays' })
    await expect(incLargeBtn).toBeVisible()
    await incLargeBtn.click()
    await page1.getByRole('button', { name: 'Save', exact: true }).click()

    // Verify day card in Browser 1 shows strictly 1 tray
    const dayCard1 = page1.locator('[data-day]').first()
    await expect(dayCard1).toBeVisible()
    await expect(dayCard1).toContainText('1 tray')
    await expect(dayCard1).not.toContainText('2 trays')

    // 4. Navigate to Settings and trigger Cloud Upgrade
    await page1.goto('/farm/settings')
    const upgradeBtn = page1.getByRole('button', { name: /upgrade to cloud/i })
    await expect(upgradeBtn).toBeVisible()
    await upgradeBtn.click()

    // Complete UpgradeModal with minted invite code + emulator email verification
    await completeUpgradeModalRegistration(page1, {
      farmName,
      email,
      password,
    })

    const syncBtn1 = page1.getByRole('button', { name: 'Sync status' })
    await expect(syncBtn1).toBeVisible()
    await syncBtn1.click()
    await expect(page1.getByText('Connected to cloud', { exact: true })).toBeVisible({ timeout: 15_000 })

    // -----------------------------------------------------------------------------------
    // CONTEXT 2: Browser 2 (Fresh Secondary Device / Clean Session)
    // -----------------------------------------------------------------------------------
    const handle2 = await createCleanContext(browser)
    const page2 = await handle2.context.newPage()

    // 1. Go to /login and authenticate with the newly created account
    await page2.goto('/login')
    await page2.getByLabel('Email').fill(email)
    await page2.locator('input[type=password]').fill(password)
    await page2.getByRole('button', { name: /^sign in$/i }).click()

    // 2. Verify redirect directly to /farm (no bouncing to /welcome)
    await page2.waitForURL(u => u.pathname.startsWith('/farm'), { timeout: 15_000 })

    // 3. Navigate to Production screen on Device 2
    await page2.goto('/farm/production')

    // 4. Assert day card exists and holds strictly 1 tray (30 eggs), NOT 2 trays (60 eggs)
    const dayCard2 = page2.locator('[data-day]').first()
    await expect(dayCard2).toBeVisible({ timeout: 15_000 })
    await expect(dayCard2).toContainText('1 tray')
    await expect(dayCard2).not.toContainText('2 trays')

    // 5. Allow background sync cycles to run and re-verify no duplication occurred
    await page2.waitForTimeout(2000)
    await expect(dayCard2).toContainText('1 tray')
    await expect(dayCard2).not.toContainText('2 trays')

    // Cleanup contexts
    await handle1.close()
    await handle2.close()
  })
})
