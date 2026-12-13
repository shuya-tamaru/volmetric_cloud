import { launch } from './browser.mjs'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { shot, duration, fps } from './flight.mjs'

const draft = process.argv.includes('--draft')
const folder = draft ? join(tmpdir(), 'cloud-draft') : 'renders/frames'
mkdirSync(folder, { recursive: true })
const w = draft ? 320 : 1080,
  h = (w * 5) / 4
const count = draft ? 24 : duration * fps
const samples = draft ? 5 : 10
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } })
await server.listen()
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  page.on('pageerror', console.error)
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await page.route('**/film.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'film.html')
  await page.evaluate(async () => {
    const { createSky } = await import('/src/renderer.js')
    const canvas = document.querySelector('canvas')
    const sky = await createSky(canvas)
    sky.resize(innerWidth, innerHeight)
    window.render = async ({ params, view, drift }, samples) => {
      for (let s = 0; s < samples; s++) sky.draw(params, view, drift, s === 0)
      return canvas.toDataURL().split(',')[1]
    }
  })
  const start = Date.now()
  let done = 0
  for (let i = 0; i < count; i++) {
    const path = join(folder, String(i).padStart(4, '0') + '.png')
    if (!draft && process.argv.includes('--resume') && existsSync(path)) continue
    const data = await page.evaluate(
      ([pose, n]) => window.render(pose, n),
      [shot((i * duration) / count), samples],
    )
    writeFileSync(path, Buffer.from(data, 'base64'))
    done++
    if (done === 1 || done % 15 === 0)
      console.log(i + 1, '/', count, ((Date.now() - start) * 0.001).toFixed(1) + 's')
  }
  if (draft) {
    const result = spawnSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-i',
        folder + '/%04d.png',
        '-vf',
        'scale=240:-1,tile=6x4:padding=3',
        '-frames:v',
        '1',
        folder + '/sheet.png',
      ],
      { stdio: 'inherit' },
    )
    if (result.status) throw new Error('sheet failed')
  }
} finally {
  await browser.close()
  await server.close()
}
