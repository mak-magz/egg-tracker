import { randomUUID } from 'node:crypto'
import { test, expect, seed } from './fixtures'

test.describe('Inventory & stock adjustments', () => {
  test('opens adjust sheet from primary action and size card, logs loose & tray losses, recounts, voids, and toggles show voided', async ({ page }) => {
    await seed(page)
    await page.goto('/farm/inventory')

    // Page loaded with primary action ("Adjust stock") in shell header/FAB
    const primaryBtn = page.getByRole('button', { name: 'Adjust stock' }).first()
    await expect(primaryBtn).toBeVisible()

    // 1. Primary action opens the Adjust stock sheet
    await primaryBtn.click()
    const sheet = page.getByRole('dialog', { name: 'Adjust stock' })
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: 'Cancel' }).click()
    await expect(sheet).toBeHidden()

    // 2. Clicking a size card opens the Adjust stock sheet pre-selected to that size
    const sizeCard = page.getByRole('button', { name: /Small,.*Adjust/ })
    await expect(sizeCard).toBeVisible()
    await sizeCard.click()
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('radio', { name: 'Small' })).toBeChecked()

    // 3. Log a loose-only loss (4 eggs) and verify deduplicated "-4 eggs" display
    const looseNote = `Loose loss ${randomUUID().slice(0, 6)}`
    await sheet.getByRole('spinbutton', { name: 'Lost quantity loose eggs' }).fill('4')
    await sheet.getByLabel('Notes (optional)').fill(looseNote)
    await sheet.getByRole('button', { name: 'Save loss' }).click()

    await expect(sheet).toBeHidden()
    await expect(page.getByText('Loss logged', { exact: true }).first()).toBeVisible()

    const historySection = page.getByRole('region', { name: 'Adjustment history' })
    await expect(historySection.getByText(looseNote)).toBeVisible()
    await expect(historySection.getByText('-4 eggs').first()).toBeVisible()
    await expect(historySection.getByText('-4 eggs (-4 eggs)')).toHaveCount(0)

    // 4. Log a multi-tray loss with "Other" reason (1 tray + 5 = 35 eggs) -> shows tray | eggs
    await sizeCard.click()
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: 'Other' }).click()
    await sheet.getByRole('spinbutton', { name: 'Lost quantity trays' }).fill('1')
    await sheet.getByRole('spinbutton', { name: 'Lost quantity loose eggs' }).fill('5')
    const trayNote = `Broken tray ${randomUUID().slice(0, 6)}`
    await sheet.getByLabel('Notes (required)').fill(trayNote)
    await sheet.getByRole('button', { name: 'Save loss' }).click()

    await expect(sheet).toBeHidden()
    await expect(page.getByText('Loss logged', { exact: true }).first()).toBeVisible()
    await expect(historySection.getByText(trayNote)).toBeVisible()
    await expect(historySection.getByText('-(1 tray + 5)').first()).toBeVisible()
    await expect(historySection.getByText('-35 eggs').first()).toBeVisible()

    // 5. Recount stock (switch tab, enter physical count, verify delta preview & save)
    await sizeCard.click()
    await expect(sheet).toBeVisible()
    await sheet.getByRole('tab', { name: 'Recount stock' }).click()
    await sheet.getByRole('spinbutton', { name: 'Actual physical count trays' }).fill('16')
    await sheet.getByRole('spinbutton', { name: 'Actual physical count loose eggs' }).fill('0')
    await expect(sheet.getByText('Adjustment')).toBeVisible()
    const recountNote = `Recount ${randomUUID().slice(0, 6)}`
    await sheet.getByLabel('Notes (optional)').fill(recountNote)
    await sheet.getByRole('button', { name: 'Save recount' }).click()

    await expect(sheet).toBeHidden()
    await expect(page.getByText('Recount saved', { exact: true })).toBeVisible()
    await expect(historySection.getByText(recountNote)).toBeVisible()

    // 6. Void the loose loss adjustment, then reveal it with "Show voided"
    await historySection.locator('tbody tr, div.rounded-2xl.p-4').filter({ hasText: looseNote }).getByRole('button', { name: 'Void' }).click()
    const voidDialog = page.getByRole('dialog', { name: 'Void adjustment?' })
    await expect(voidDialog).toBeVisible()
    await voidDialog.getByRole('button', { name: 'Void adjustment' }).click()

    await expect(voidDialog).toBeHidden()
    await expect(page.getByText('Adjustment voided', { exact: true })).toBeVisible()
    await expect(historySection.getByText(looseNote)).toHaveCount(0)

    await historySection.getByRole('switch', { name: 'Show voided' }).click()
    await expect(historySection.getByText(looseNote)).toBeVisible()
    await expect(historySection.getByText('Voided').first()).toBeVisible()
  })
})
