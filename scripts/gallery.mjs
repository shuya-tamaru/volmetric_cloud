import { launch } from './browser.mjs'
import { createServer } from 'vite'
import { presets } from '../src/presets.js'
import { writeFileSync } from 'node:fs'
const browser = await launch()
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false } })
await server.listen()
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 495 } })
  page.on('console', (m) => console.log(m.text()))
  page.on('pageerror', console.error)
  await page.route('**/preview.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<style>*{margin:0}</style><canvas></canvas>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'preview.html')
  await page.evaluate(async () => {
    const { createSky } = await import('/src/renderer.js')
    window.sky = await createSky(document.querySelector('canvas'))
    sky.resize(800, 495, 1)
  })
  for (const preset of presets) {
    const url = await page.evaluate(async (preset) => {
      const { base, defaultView } = await import('/src/presets.js')
      const params = { ...base, ...preset.values }
      const view = { ...defaultView, ...preset.camera }
      for (let i = 0; i < 20; i++) {
        await new Promise(requestAnimationFrame)
        sky.draw(params, view, [0, 0, 0], !i)
      }
      const thumb = document.createElement('canvas')
      thumb.width = 320
      thumb.height = 198
      const ctx = thumb.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(document.querySelector('canvas'), 0, 0, 320, 198)
      return thumb.toDataURL('image/webp', 0.95)
    }, preset)
    writeFileSync('assets/' + preset.id + '.webp', Buffer.from(url.split(',')[1], 'base64'))
  }
} finally {
  await browser.close()
  await server.close()
}
