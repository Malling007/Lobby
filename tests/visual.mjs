import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
    [820, 1050],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1000 })
    page.on('pageerror', (e) => console.log(e.message.slice(0, 200)))
    await page.goto(process.env.BASE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' })
    await page.screenshot({ path: 'test-results/home' + width + '.png' })
    console.log(
      width,
      await page.title(),
      await page
        .locator('body')
        .innerText()
        .then((s) => s.slice(0, 300)),
    )
    await page.close()
  }
} finally {
  await browser.close()
}
