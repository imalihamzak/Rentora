import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('Marketplace to return, payout and damage resolution with outbound network blocked', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  await context.route('**/*', (route) => {
    const url = route.request().url()
    if (!/^(http:\/\/127\.0\.0\.1:5067|blob:|data:)/.test(url)) {
      errors.push('Outbound ' + url)
      return route.abort()
    }
    return route.continue()
  })
  const request = page.request
  const state = async () => await (await request.get('/api/v1/state')).json()
  const act = async (name: string, data: any) => {
    const r = await request.post('/api/v1/actions/' + name, {
      data,
      headers: { 'X-Requested-With': 'Rentora' },
    })
    expect(r.ok(), await r.text()).toBeTruthy()
    return await r.json()
  }
  const role = async (email: string, path: string) => {
    await page.goto('about:blank')
    await act('switch', { email })
    await page.goto(path)
    await page.locator('main').first().waitFor()
  }
  const btn = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = async (name: string) => btn(name).click()
  const shot = async (name: string, fullPage = false) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(360)
    expect(
      await page
        .locator('img')
        .evaluateAll(
          (imgs) =>
            imgs.filter((image) => image instanceof HTMLImageElement && image.complete && !image.naturalWidth)
              .length,
        ),
    ).toBe(0)
    await page.screenshot({ path: test.info().outputPath(name + '.png'), animations: 'disabled', fullPage })
  }
  const mobile = async () => page.setViewportSize({ width: 390, height: 844 })
  const wide = async () => page.setViewportSize({ width: 1440, height: 900 })
  const renter = 'jamie@rentora.test',
    fleet = 'fleet@canyon.test',
    owner = 'owner@canyon.test',
    driver = 'driver@canyon.test',
    admin = 'admin@rentora.test',
    support = 'support@rentora.test'
  const waitFor = async (id: string, status: string) =>
    expect.poll(async () => (await state()).bookings.find((x: any) => x.id === id)?.status).toBe(status)
  const ack = async () => page.locator('input[type=checkbox][required]').last().check()
  const decision = async (label: string) => {
    await click(label)
    await page.getByLabel('Reason', { exact: true }).last().fill('Evidence and settlement reviewed')
    await page.getByRole('button', { name: label, exact: true }).last().click()
  }
  await page.goto('/')
  await page.getByPlaceholder('What do you need?').first().waitFor()
  await shot('01-marketplace')
  const checks = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  console.log(
    'Homepage accessibility scan',
    checks.violations.map((x) => x.id + ': ' + x.nodes.length),
  )
  expect(checks.violations.filter((v) => v.impact === 'critical').map((v) => v.id)).toEqual([])
  await role(renter, '/')
  await page.getByPlaceholder('What do you need?').first().fill('mini excavator')
  await click('Search')
  await page.waitForURL('**/search?**')
  const card = page.locator('a[href*="/equipment/mini-excavator"]').first()
  await card.waitFor()
  await shot('02-search-map')
  await card.click()
  await expect(btn('Reserve now')).toBeEnabled()
  await shot('03-equipment')
  await click('Reserve now')
  await page.waitForURL('**/checkout/**')
  await page.getByLabel(/I agree to/).check()
  await shot('04-checkout')
  await click('Pay and reserve')
  await page.waitForURL('**/bookings/**')
  const id = page.url().split('/').pop()!,
    ops = '/ops/bookings/' + id,
    customer = '/bookings/' + id
  await waitFor(id, 'confirmed')
  const paid = (await state()).bookings.find((b: any) => b.id === id)
  expect([paid.captured, paid.held]).toEqual([44000, 30000])
  await role(fleet, '/ops/calendar')
  await page
    .getByText(/CYN-ME-014/)
    .first()
    .waitFor()
  await shot('05-fleet-calendar')
  await page.goto(ops)
  await click('Prepare machine')
  await ack()
  await click('Save inspection & mark ready')
  await click('Assign driver')
  await btn('Reassign driver').waitFor()
  await act('clock', { id, to: 'delivery' })
  await role(renter, customer)
  const code = (await state()).bookings.find((b: any) => b.id === id).code
  await page.getByText(code, { exact: true }).waitFor()
  await mobile()
  await role(driver, ops)
  await click('Accept stop')
  await click('Start route')
  await click('Mark arrived')
  await btn('Verify handover').waitFor()
  await shot('06-driver-stop')
  await click('Verify handover')
  await shot('07-mobile-handover')
  await page.getByPlaceholder('6 digits').fill(code)
  await ack()
  await click('Complete handover')
  await waitFor(id, 'delivered')
  await role(renter, customer)
  await click('Confirm receipt')
  await waitFor(id, 'active')
  await act('clock', { id, to: 'collection' })
  await role(driver, ops)
  await click('Start collection')
  await click('Record collection')
  await ack()
  await click('Confirm collection')
  await waitFor(id, 'collected')
  await wide()
  await role(fleet, ops)
  await click('Inspect return')
  await ack()
  await shot('08-return-inspection')
  await click('Clear return')
  await waitFor(id, 'completed')
  await role(owner, ops)
  await decision('Run payout')
  await expect.poll(async () => (await state()).bookings.find((b: any) => b.id === id).payout).toBe('paid')
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot('09-reconciliation', true)
  await role(renter, customer)
  await click('Write a review')
  await page.getByLabel('Your review').fill('Excellent handover, ready on time.')
  await click('Submit review')
  await expect.poll(async () => (await state()).reviews.some((r: any) => r.bookingId === id)).toBe(true)
  const damageId = (await state()).damageId
  await role(fleet, '/ops/bookings/' + damageId)
  await click('Inspect return')
  await ack()
  await click('Submit damage claim')
  await waitFor(damageId, 'disputed')
  await role(renter, '/bookings/' + damageId)
  await page.getByLabel('Your response').fill('Please compare the original side panel photo.')
  await click('Challenge claim')
  await expect
    .poll(async () => (await state()).disputes.find((d: any) => d.bookingId === damageId).status)
    .toBe('challenged')
  const path = '/ops/disputes/' + damageId
  await role(support, path)
  await decision('Recommend resolution')
  await expect
    .poll(async () => (await state()).disputes.find((d: any) => d.bookingId === damageId).status)
    .toBe('escalated')
  await role(admin, path)
  await decision('Resolve claim')
  await waitFor(damageId, 'completed')
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot('10-dispute-resolution', true)
  const final = (await state()).bookings.find((x: any) => x.id === damageId)
  expect([final.damage, final.net, final.released]).toEqual([7500, 47900, 22500])
  console.log('Unexpected errors', errors)
  expect(errors).toEqual([])
})
test('Keyboard and layout at five breakpoints', async ({ page }) => {
  await page.goto('/')
  await page.getByPlaceholder('What do you need?').first().waitFor()
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [768, 1024],
    [390, 844],
    [360, 800],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(180)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
  }
  await page.keyboard.press('Tab')
  await page
    .getByRole('button', { name: /View as/i })
    .first()
    .click()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
})
