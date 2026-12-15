import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
const base = process.env.BASE_URL || 'http://localhost:3000'
const host =
  process.env.TEST_GAME_ORIGIN ||
  (base.startsWith('http:') ? 'http://127.0.0.1:3001' : 'https://lobby-games-malling007.vercel.app')
try {
  const page = await browser.newPage({ viewport: { width: 1250, height: 875 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await page.goto(base, { waitUntil: 'networkidle' })
  assert.equal(page.frames().length, 1)
  assert.equal(await page.locator('article a[href="/play/skate"]').count(), 1)
  if (base.startsWith('http:')) {
    assert.equal(await page.locator('article a[href="/play/impact"]').count(), 1)
  }
  await page.locator('.hero .heart').click()
  const header = await page.locator('header').elementHandle()
  await page.locator('header nav').getByText('Browse').click()
  await page.locator('.browse .heart[aria-pressed="true"]').waitFor()
  await page.getByRole('link', { name: 'Lobby home' }).click()
  await page.locator('.hero .heart[aria-pressed="true"]').waitFor()
  assert.ok(await header.evaluate((el) => el.isConnected), 'Keep the same header across routes')
  await page.locator('header nav').getByText('Browse').click()
  await page.getByRole('button', { name: 'Sports', exact: true }).click()
  assert.deepEqual(await page.locator('article h3').allTextContents(), ['SKATE'])
  await page.getByLabel('Search games', { exact: true }).first().click()
  await page.locator('dialog input').fill('skate')
  await page.locator('.result').click()
  await page.locator('.splash button').click()
  const f = page.frameLocator('iframe')
  await f.locator('#main0').waitFor()
  await page.screenshot({ path: 'test-results/skate-menu.png' })
  assert.equal(await f.locator('html').getAttribute('lang'), 'da')
  await f.locator('#language').click()
  await f.locator('#main0').click()
  await f.locator('#go').click()
  await f.locator('#pause').waitFor()
  await page.keyboard.press('Space')
  await page.waitForTimeout(170)
  await page.keyboard.press('a')
  await page.waitForTimeout(220)
  await page.screenshot({ path: 'test-results/skate-play.png' })
  await page.keyboard.press('p')
  await f.locator('#home').waitFor()
  await page.keyboard.press('p')
  await f.locator('#pause').waitFor()
  await f.locator('#play').waitFor({ timeout: 30000 })
  await page.locator('.columns').getByText(/ pts$/).first().waitFor()
  console.log('Finished Endless', await page.locator('.columns').getByText(/ pts$/).first().innerText())
  await page.getByTitle('Restart').click()
  await f.locator('#main0').waitFor()
  assert.equal(await f.locator('html').getAttribute('lang'), 'en')
  await page.locator('header nav').getByText('Library').click()
  await page.waitForURL('**/library')
  await page.reload({ waitUntil: 'networkidle' })
  const library = await page.locator('main').innerText()
  console.log(library)
  assert.match(library, /Favorites\s+SKATE/)
  assert.match(library, /Recently played\s+SKATE/)
  assert.match(library, /\d+ pts/)
  await page.route('**/lobby.js', (route) => route.abort())
  await page.goto(host + '/skate/index.html')
  await page.locator('#main0').click()
  await page.locator('#go').click()
  await page.locator('#pause').waitFor()
  console.log('Standalone game started without SDK')
  assert.deepEqual(errors, [])
  for (const slug of ['apex-drift', 'neon-rush', 'stackline']) {
    const appResponse = await page.request.get(base + '/play/' + slug)
    const gameResponse = await page.request.get(host + '/' + slug + '/index.html')
    console.log(slug, 'Lobby', appResponse.status(), 'standalone', gameResponse.status())
    assert.equal(gameResponse.status(), 404)
    if (appResponse.status() !== 404) assert.match(await appResponse.text(), /Page unavailable/)
  }
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await phone.goto(base + '/play/skate?start=1')
  await phone.frameLocator('iframe').locator('#main0').waitFor()
  await phone.screenshot({ path: 'test-results/skate-phone.png' })
  await phone
    .getByText(/Desktop required/)
    .first()
    .waitFor()
  console.log('Phone menu and keyboard requirement verified')
  if (base.startsWith('https:')) {
    await page.goto(base + '/admin')
    await page.waitForURL(base + '/')
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    await page.context().setOffline(true)
    await page.goto(base + '/browse')
    await page.getByText('You’re offline').waitFor()
    console.log('Verified offline fallback and admin protection')
  }
} finally {
  await browser.close()
}
