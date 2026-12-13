import { launch } from './browser.mjs'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { shot, duration, fps } from './flight.mjs'

const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } })
await server.listen()
const browser = await launch()
const draft = process.argv.includes('--draft')
const folder = 'renders/panel'
mkdirSync(folder, { recursive: true })
try {
  const page = await browser.newPage()
  await page.route('**/interface.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<canvas width="1080" height="230"></canvas>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'interface.html')
  await page.evaluate(async () => {
    const logo = new Image()
    logo.src = '/assets/cloud.svg'
    await logo.decode()
    const canvas = document.querySelector('canvas')
    const ctx = canvas.getContext('2d')
    const W = canvas.width,
      H = canvas.height
    window.drawPanel = async (frame, angle, moon) => {
      const photo = new Image()
      photo.src = '/renders/frames/' + frame + '.png'
      await photo.decode()
      ctx.clearRect(0, 0, W, H)
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(85, 35, 910, 149, 38)
      ctx.shadowColor = '#0003'
      ctx.shadowBlur = 23
      ctx.shadowOffsetY = 9
      ctx.fillStyle = '#13223644'
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.save()
      ctx.clip()
      ctx.filter = 'blur(24px)'
      ctx.drawImage(photo, 0, -1000)
      ctx.restore()
      ctx.fillStyle = 'rgba(13,28,49,.65)'
      ctx.fill()
      ctx.strokeStyle = '#ffffff55'
      ctx.lineWidth = 1.7
      ctx.stroke()
      ctx.drawImage(logo, 123, 81, 62, 52)
      ctx.fillStyle = '#ffffff'
      ctx.font = '600 34px -apple-system, Helvetica Neue, sans-serif'
      ctx.letterSpacing = '-0.95px'
      ctx.fillText('Volumetric Cloud', 205, 104)
      ctx.font = '400 25px -apple-system, Helvetica Neue, sans-serif'
      ctx.fillStyle = '#ffffffcf'
      ctx.letterSpacing = '.55px'
      ctx.fillText('Cloud Simulator', 205, 142)
      ctx.fillStyle = '#ffffff4a'
      ctx.fillRect(524, 70, 1.5, 78)
      ctx.strokeStyle = 'white'
      ctx.lineWidth = 2.75
      ctx.lineCap = 'round'
      ctx.beginPath()
      if (!moon) {
        ctx.arc(581, 91, 8.2, 0, 2 * Math.PI)
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4
          ctx.moveTo(581 + Math.cos(a) * 13, 91 + Math.sin(a) * 13)
          ctx.lineTo(581 + Math.cos(a) * 17, 91 + Math.sin(a) * 17)
        }
      } else {
        ctx.moveTo(581, 75)
        ctx.bezierCurveTo(562, 78, 564, 108, 584, 106)
        ctx.quadraticCurveTo(595, 105, 598, 95)
        ctx.bezierCurveTo(584, 99, 576, 87, 581, 75)
      }
      ctx.stroke()
      ctx.letterSpacing = '0px'
      ctx.font = '500 29px -apple-system, Helvetica Neue, sans-serif'
      ctx.fillStyle = '#fff'
      ctx.fillText(moon ? 'Moon elevation' : 'Sun elevation', 613, 101)
      ctx.textAlign = 'right'
      ctx.font = '500 29px Menlo, monospace'
      ctx.fillText(angle.toFixed(1) + '°', 950, 101)
      ctx.lineWidth = 7
      const x = 565 + (383 * (angle + 3)) / 43
      ctx.strokeStyle = '#e4f5ff4a'
      ctx.beginPath()
      ctx.moveTo(565, 138)
      ctx.lineTo(948, 138)
      ctx.stroke()
      ctx.strokeStyle = '#aadfff'
      ctx.beginPath()
      ctx.moveTo(565, 138)
      ctx.lineTo(x, 138)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, 138, 12, 0, 2 * Math.PI)
      ctx.shadowColor = '#0006'
      ctx.shadowBlur = 6
      ctx.shadowOffsetY = 2
      ctx.fill()
      ctx.restore()
      return canvas.toDataURL().split(',')[1]
    }
  })
  for (let i = 0; i < duration * fps; i++) {
    const frame = String(i).padStart(4, '0')
    if (draft && ![0, 105, 198].includes(i)) continue
    if (draft && !existsSync('renders/frames/' + frame + '.png')) continue
    const { elevation, night } = shot(i / fps).params
    const image = await page.evaluate(
      (args) => window.drawPanel(...args),
      [frame, elevation, night > 0.5],
    )
    writeFileSync(folder + '/' + frame + '.png', Buffer.from(image, 'base64'))
  }
} finally {
  await browser.close()
  await server.close()
}
