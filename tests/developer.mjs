import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

const { BASE_URL: base, TEST_USERNAME: username, TEST_PASSWORD: password } = process.env
if (
  !/^http:\/\/localhost:\d+$/.test(base) ||
  process.env.ISOLATED_SUPABASE !== '1' ||
  !username ||
  !password
)
  throw Error('Use an isolated local Lobby with a disposable developer account.')
mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
page.setDefaultTimeout(10000)
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
const api = async (action, body = {}, status = 200) => {
  const response = await page.request.post(base + '/api/' + action, {
    headers: { Origin: base },
    data: body,
  })
  const data = await response.json()
  assert.equal(response.status(), status, action + ' ' + (data?.error || ''))
  return data
}
const slug = 'skate'
const settings = () => page.goto(base + '/settings', { waitUntil: 'networkidle' })
const toggle = page.getByRole('checkbox', { name: /Developer Mode/ })
const play = async () => {
  await page.goto(base + '/play/skate?start=1')
  await page.frameLocator('iframe').locator('#main0').waitFor()
  return page.frames().find((f) => f.url().includes('/skate/'))
}
const button = (name) => page.getByRole('button', { name, exact: true })
const open = async () => {
  await button('Developer Mode').click()
  await button('Unlock everything').waitFor()
}
const save = async (locator) => {
  await locator.click()
  await page.getByText('Test save updated', { exact: true }).waitFor()
}
const setNumber = async (label, n) => {
  await page.getByRole('spinbutton', { name: label, exact: true }).fill(String(n))
  await save(button('Set ' + label))
}
const inspect = (frame) =>
  frame.evaluate(() => ({
    coins: Shop.profile.coins,
    level: Career.rank(Shop.profile.career.xp).level,
    deck: Shop.profile.owns('board', 15),
    medals: Shop.profile.progress.unlocked.length,
    goals: Shop.profile.progress.stats.goals,
    all: Object.entries(Collection.items).every(([k, list]) =>
      list.every((_, i) => Shop.profile.owns(k, i)),
    ),
    sponsor: Shop.profile.sponsorsOpen,
  }))
try {
  await settings()
  assert.equal(await toggle.count(), 0)
  await api('developerMode', { enabled: true }, 401)
  await api('login', { username, password })
  const me = await api('me')
  assert.equal(typeof me.developer, 'boolean')
  if (me.developer) await api('developerMode', { enabled: false })
  await api('developerLoad', { slug }, 403)
  const normal = { version: 1, values: { 'skate.collection.1': JSON.stringify({ coins: 42 }) } }
  await api('library', { slug, save: normal })
  const start = { slug, visitor: crypto.randomUUID(), device: 'desktop' }
  const session = await api('start', start)
  const before = await api('me')
  await settings()
  await toggle.click()
  await toggle.and(page.locator(':checked:enabled')).waitFor()
  await page.waitForLoadState('networkidle')
  assert.equal((await api('me')).developer, true)
  for (const [action, data] of Object.entries({
    start,
    heartbeat: { id: session.id, active: true, end: false },
    score: { id: session.id, score: 10 },
    library: { slug, save: {} },
    import: { library: {} },
  }))
    await api(action, { ...data, developer: false }, 403)
  const previous = await api('developerLoad', { slug })
  await api('developerSave', { slug, ...previous, save: null, fresh: false })
  await api('developerSave', { slug, ...previous, save: { stale: true } }, 409)
  let frame = await play()
  assert.equal(await frame.evaluate(() => Lobby.hasDeveloperAccess()), true)
  assert.deepEqual(await inspect(frame), {
    coins: 0,
    level: 100,
    deck: true,
    medals: 20,
    goals: 0,
    all: true,
    sponsor: true,
  })
  await frame.locator('#main0').click()
  await frame.locator('#go').click()
  await frame.locator('#pause').waitFor()
  assert.equal(await frame.evaluate(() => Lobby.submitScore(5)), false)
  await open()
  await frame.locator('#home').waitFor()
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
    [820, 1050],
  ]) {
    await page.setViewportSize({ width, height })
    await page.screenshot({ path: 'test-results/developer' + width + '.png' })
    assert.ok(await page.locator('dialog[open]').evaluate((el) => el.scrollWidth <= el.clientWidth))
  }
  await setNumber('Coins', 321)
  await setNumber('Level', 12)
  assert.equal((await inspect(frame)).level, 12)
  await setNumber('XP', 0)
  assert.equal((await inspect(frame)).level, 1)
  await page.getByText('Item', { exact: true }).click()
  await page.getByLabel('Item', { exact: true }).selectOption('board:15')
  await save(button('Lock'))
  assert.equal((await inspect(frame)).deck, false)
  await save(button('Unlock').first())
  assert.equal((await inspect(frame)).deck, true)
  await page.getByText('Achievement', { exact: true }).click()
  await save(button('Reset'))
  await page.getByText('Challenge', { exact: true }).click()
  await save(button('Complete').first())
  assert.deepEqual(await inspect(frame), {
    coins: 421,
    level: 2,
    deck: true,
    medals: 19,
    goals: 1,
    all: true,
    sponsor: true,
  })
  frame = await play()
  assert.equal((await inspect(frame)).coins, 421)
  await frame.locator('#main6').click()
  await frame.locator('#sign').click()
  await frame.locator('#sign').click()
  await frame.locator('#pause').waitFor()
  await open()
  await button('Simulate new player').click()
  await button('Reset and restart').click()
  await page.frameLocator('iframe').locator('#main0').waitFor()
  frame = page.frames()[1]
  assert.deepEqual(await inspect(frame), {
    coins: 0,
    level: 1,
    deck: false,
    medals: 0,
    goals: 0,
    all: false,
    sponsor: false,
  })
  await open()
  await save(page.getByRole('checkbox', { name: 'Unlimited coins' }))
  assert.ok(await frame.evaluate(() => Shop.profile.use('board', 1) && Shop.profile.coins === 0))
  await save(button('Unlock everything'))
  assert.ok((await inspect(frame)).all)
  const oldFrame = frame
  await button('Reset test progress').click()
  await Promise.all([
    page.waitForEvent('framedetached', (f) => f === oldFrame),
    button('Reset and restart').click(),
  ])
  await page.frameLocator('iframe').locator('#main0').waitFor()
  frame = page.frames()[1]
  assert.ok((await inspect(frame)).all)
  assert.equal(await frame.evaluate(() => Shop.profile.equipped('board')), 0)
  await open()
  await button('Close controls').click()
  const after = await api('me')
  assert.deepEqual(after.library, before.library)
  await settings()
  await toggle.click()
  await toggle.and(page.locator(':not(:checked):enabled')).waitFor()
  await page.waitForLoadState('networkidle')
  await api('developerLoad', { slug }, 403)
  frame = await play()
  assert.equal(await button('Developer Mode').count(), 0)
  assert.equal(await frame.evaluate(() => Lobby.hasDeveloperAccess()), false)
  assert.equal((await inspect(frame)).coins, 42)
  assert.deepEqual((await api('me')).library.skate.save, normal)
  assert.deepEqual(errors, [])
  console.log(
    'Developer controls, persistence, reset, score rejection and normal save restoration passed',
  )
} finally {
  await browser.close()
}
