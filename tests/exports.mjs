import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import assert from 'node:assert/strict'

const { version } = JSON.parse(readFileSync('games/skate/game.json'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  for (const target of ['standalone', 'crazygames']) {
    const files = unzipSync(readFileSync('dist/' + target + '/skate-' + version + '.zip'))
    assert.ok(!files['developer.js'])
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.href === 'https://sdk.crazygames.com/crazygames-sdk-v3.js')
        return route.fulfill({
          contentType: 'text/javascript',
          body: `
        window.started=0
        window.CrazyGames={SDK:{
          init:async()=>{},game:{gameplayStart(){started++},gameplayStop(){started--}},
          data:localStorage
        }}`,
        })
      const name = url.pathname.slice(1)
      if (url.hostname !== '127.0.0.1' || !files[name]) {
        errors.push(name)
        return route.abort()
      }
      return route.fulfill({
        body: Buffer.from(files[name]),
        contentType: name.endsWith('html') ? 'text/html' : 'text/javascript',
      })
    })
    await page.goto('http://127.0.0.1:8800/index.html#host=http://localhost:3000&token=test')
    await page.locator('#main0').waitFor()
    assert.equal(await page.evaluate(() => Lobby.init()), target)
    assert.equal(await page.evaluate(() => Lobby.hasDeveloperAccess()), false)
    assert.equal(await page.evaluate(() => Lobby.saveDeveloperProgress({ test: true })), false)
    assert.equal(await page.evaluate(() => Shop.profile.owns('board', 15)), false)
    await page.locator('#language').click()
    await page.locator('#main0').click()
    await page.locator('#go').click()
    await page.locator('#pause').waitFor()
    if (target === 'crazygames') await page.waitForFunction(() => window.started === 1)
    await page.keyboard.press('p')
    await page.locator('#home').waitFor()
    if (target === 'crazygames') await page.waitForFunction(() => window.started === 0)
    await page.reload()
    await page.locator('#main0').waitFor()
    assert.equal(await page.locator('html').getAttribute('lang'), 'en')
    assert.deepEqual(errors, [])
    await page.close()
    console.log(target + ' export started, paused and restored its own save')
  }
} finally {
  await browser.close()
}
