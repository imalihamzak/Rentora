import { expect, test } from '@playwright/test'

test('Guest pickup, saved items, release and edit, separate vendors and combined approval', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) console.log('Response error', r.url())
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const action = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const state = async () => await (await page.request.get('/api/v1/state')).json()
  const fit = async () =>
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/equipment/mini-excavator')
  await page.locator('.st-gallery .st-heart').click()
  await expect(page.locator('.st-gallery .st-heart')).toHaveAttribute('aria-pressed', 'true')
  await action('Pickup')
  await action('Sign in to reserve')
  await page.waitForURL('**/login?**')
  await page.locator('[name="email"]').fill('jamie@rentora.test')
  await page.locator('[name="password"]').fill('Rentora-Demo-2026!')
  await page.locator('.rt-auth-form form .btn').click()
  await page.waitForURL('**/cart')
  await expect(page.getByRole('button', { name: 'Pickup', pressed: true })).toBeVisible()
  await fit()
  await page.goto('/favorites')
  await expect(page.locator('.st-card')).toContainText('1.8-ton Mini Excavator')
  await page.goto('/equipment/kubota-u25')
  await action('Add to basket')
  await page.waitForURL('**/cart')
  await expect(page.locator('.st-cols')).toHaveCount(2)
  await action('Reserve now')
  await page.waitForURL('**/checkout/**')
  await action('Release & edit')
  await page.waitForURL('**/cart')
  await action('Reserve now')
  await page.waitForURL('**/checkout/**')
  await fit()
  await page.getByLabel(/I agree/).check()
  await action('Pay and reserve')
  await page.waitForURL('**/bookings/**')
  const id = page.url().split('/').pop()
  const confirmed = await state()
  expect(confirmed.bookings.find((b: any) => b.id === id)).toMatchObject({
    mode: 'pickup',
    captured: 36000,
    held: 30000,
    status: 'confirmed',
  })
  expect(confirmed.cart.map((v: any) => v.vendorId)).toEqual(['oakline'])
  await fit()
  await page.goto('/equipment/bobcat-s650')
  await action('Combine and review basket')
  await page.waitForURL('**/cart')
  await action('Request to book')
  await page.waitForURL('**/checkout/**')
  await page.getByLabel(/I agree/).check()
  await action('Send request')
  await page.waitForURL('**/bookings/**')
  const req = page.url().split('/').pop()
  const pending = (await state()).bookings.find((b: any) => b.id === req)
  expect(pending).toMatchObject({ vendorId: 'oakline', status: 'pending', captured: 0, held: 0 })
  expect(pending.items).toHaveLength(2)
  await fit()
  expect(errors).toEqual([])
})
