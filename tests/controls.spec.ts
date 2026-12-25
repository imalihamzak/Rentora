import { test, expect } from '@playwright/test'

test('rental controls support keyboard dismissal and price sorting', async ({ page }) => {
  await page.goto('/')
  const dates = page.getByRole('button', { name: 'Start date', exact: true }).first()
  await dates.click()
  const calendar = page.getByRole('dialog', { name: 'Start date calendar' })
  await expect(calendar).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(calendar).toBeHidden()
  await expect(dates).toBeFocused()

  await page.goto('/search')
  const sort = page.getByRole('combobox', { name: 'Sort by' })
  await sort.click()
  await page.getByRole('option', { name: 'Lowest price' }).click()
  await expect(sort).toHaveText('Lowest price')
  await expect(page).toHaveURL(/[?&]sort=price/)
})
