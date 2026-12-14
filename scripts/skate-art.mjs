// Use the original game renderers to draw stills without the HUD.
import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const page = await browser.newPage()
  await page.setContent('<main><canvas width="640" height="360"></canvas></main>')
  for (const script of [
    'lang',
    'modes',
    'engine',
    'pixels',
    'city',
    'scenery',
    'progress',
    'career',
    'gear',
    'collection',
    'skater',
  ]) {
    await page.addScriptTag({ path: 'games/skate/' + script + '.js' })
  }
  const src = readFileSync('games/skate/game.js', 'utf8')
  await page.addScriptTag({ content: src.slice(src.indexOf('const {rect:'), src.indexOf('const pad=')) })
  const encode = (name, url) => writeFileSync(name, Buffer.from(url.split(',')[1], 'base64'))
  encode('public/art/skate-logo.png', await page.evaluate(() => logo.toDataURL()))
  for (const [kind, area] of [
    ['hero', 1],
    ['card', 5],
  ]) {
    const url = await page.evaluate(
      ({ kind, area }) => {
        const { layer, place, spark } = Pixels
        const hero = kind === 'hero'
        const scene = layer(640, 360, () => {
          const game = new Skate.Game(() => 0.5, undefined, area, { track: 0, kph: 28 })
          game.screenX = 136
          Scenery.draw(game, 225, 2.4)
          City.ground(game)
          City.obstacle({ ...Skate.obstacle('longrail', hero ? 310 : 173, 0, 290), area }, game)
        })
        const sprite = layer(130, 132, () => {
          const demo = new Skate.Game(() => 0.5, undefined, area, { track: 0, kph: 28 })
          Object.assign(demo, {
            camera: 107,
            screenX: 65,
            t: 10,
            air: true,
            y: -70,
            vy: 0,
            popAt: 9.6,
            trick: { code: hero ? 'KeyA' : 'KeyS', duration: 1, time: 0.44 },
          })
          Rider.draw(demo, 1.8, 0, hero ? 0 : 3, hero ? 0 : 5)
        })
        const x = hero ? 451 : 320,
          scale = hero ? 2.45 : 3.1
        const art = layer(640, hero ? 280 : 360, () => {
          place(scene, 0, hero ? -51 : 0)
          place(sprite, x - 65 * scale, hero ? -39 : -65, scale)
          for (const [dx, y] of [
            [-94, 108],
            [86, 69],
            [75, 192],
            [-76, 212],
          ])
            spark(x + dx, y, 6, '#fff9c9')
        })
        return art.toDataURL()
      },
      { kind, area },
    )
    encode('public/art/skate' + (kind === 'hero' ? '' : '-card') + '.png', url)
  }
} finally {
  await browser.close()
}
