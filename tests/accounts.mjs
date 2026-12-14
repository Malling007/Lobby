import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { appendFileSync, mkdirSync } from 'node:fs'
const base = process.env.BASE_URL
if (!/^http:\/\/localhost:\d+$/.test(base) || process.env.ISOLATED_SUPABASE !== '1')
  throw Error('Use an isolated Supabase project on localhost.')
mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
const password = randomBytes(20).toString('hex') + 'Au9!'
const suffix = randomBytes(5).toString('hex')
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function api(page, action, body = {}) {
  const response = await page.request.post(base + '/api/' + action, {
    headers: { Origin: base },
    data: body,
  })
  return { status: response.status(), data: await response.json() }
}
try {
  for (const i of [1, 2]) {
    const player = 'Check_' + i + suffix
    const page = await browser.newPage({
      viewport: i === 1 ? { width: 1440, height: 960 } : { width: 390, height: 844 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    page.setDefaultTimeout(18000)
    page.on('pageerror', (e) => console.log(e.message.slice(0, 100)))
    page.on('response', async (r) => {
      if (r.url().includes('/api/') && r.status() >= 400)
        console.log(r.url().split('/').pop(), r.status(), (await r.json().catch(() => ({}))).error)
    })
    await page.goto(base + '/signup', { waitUntil: 'networkidle' })
    await page.locator('input[name=username]').fill(player)
    await page.locator('input[name=password]').fill(password)
    await button(page, 'Avatar ' + (i + 1)).click()
    await page.screenshot({ path: 'test-results/sign-up' + i + '.png' })
    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/register')),
      button(page, 'Create account').click(),
    ])
    assert.equal(res.status(), 200)
    await button(page, 'Profile menu').waitFor()
    const me = (await api(page, 'me')).data
    assert.equal(me.profile.username, player)
    appendFileSync(
      'test-results/account-ids.jsonl',
      JSON.stringify({ name: player, id: me.profile.id }) + '\n',
    )
    assert.equal(me.profile.avatar, '/avatars/' + i + '.svg')
    assert.equal(me.admin, false)
    assert.equal(me.developer, undefined)
    await page.evaluate(() => localStorage.setItem('developer', 'true'))
    for (const action of ['developerMode', 'developerLoad', 'developerSave']) {
      const result = await api(page, action, {
        enabled: true,
        developer: true,
        admin: true,
        slug: 'skate',
        user_id: me.profile.id,
      })
      assert.equal(result.status, 403)
    }
    assert.deepEqual(me.library, {})
    assert.equal((await api(page, 'admin')).status, 403)
    assert.equal((await api(page, 'library', { slug: 'skate', favorite: true })).status, 200)
    await page.addInitScript(() => {
      window.sawGuestLinks = false
      new MutationObserver(() => {
        if (document.querySelector('header .signin, header .join')) window.sawGuestLinks = true
      }).observe(document, { childList: true, subtree: true })
    })
    await page.reload({ waitUntil: 'networkidle' })
    await button(page, 'Profile menu').waitFor()
    const nav = page.locator(i === 1 ? 'header nav' : 'nav.mobile')
    const requests = []
    const trackProfile = (req) => {
      if (req.url().endsWith('/api/me')) requests.push(req)
    }
    page.on('request', trackProfile)
    await nav.getByText('Browse').click()
    await page.locator('.browse').waitFor()
    await nav.getByText('Library').click()
    await page.getByRole('heading', { name: 'Favorites' }).waitFor()
    await page.getByRole('link', { name: 'Lobby home' }).click()
    await page.locator('.hero').waitFor()
    assert.equal(await page.locator('header .avatar img').getAttribute('alt'), player)
    assert.equal(await page.evaluate(() => window.sawGuestLinks), false)
    assert.equal(requests.length, 0)
    page.off('request', trackProfile)
    await button(page, 'Profile menu').click()
    await button(page, 'Copy sign-up link').click()
    await page.getByText('Sign-up link copied').waitFor()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), base + '/signup')
    if (i === 2) {
      await page.goto(base + '/settings', { waitUntil: 'networkidle' })
      assert.equal(await page.getByText('Developer Mode').count(), 0)
    } else await button(page, 'Profile menu').click()
    await button(page, 'Sign out').click()
    await page.waitForURL(base + '/')
    await button(page.locator('header'), 'Sign in').waitFor()
    await page.reload()
    assert.equal((await api(page, 'me')).data.logged, false)
    assert.equal(
      (
        await api(page, 'register', {
          username: player.toLowerCase(),
          password,
          avatar: '/avatars/1.svg',
        })
      ).status,
      409,
    )
    await button(page, 'Sign in').click()
    await page.locator('dialog input[name=username]').fill(player.toUpperCase())
    await page.locator('dialog input[name=password]').fill(password)
    await page.locator('dialog').getByRole('button', { name: 'Sign in', exact: true }).click()
    await button(page, 'Profile menu').waitFor()
    const logged = (await api(page, 'me')).data
    assert.equal(logged.profile.id, me.profile.id)
    assert.equal(logged.library.skate.favorite, true)
    await page.close()
    console.log(
      'Passed registration, persistence, invite, sign-out, username uniqueness, sign-in and library for player ' +
        i,
    )
  }
} finally {
  await browser.close()
}
