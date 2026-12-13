import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { preview } from 'vite'
import { launch } from './browser.mjs'

const server = await preview({ preview: { port: 0, host: '127.0.0.1', open: false } })
const browser = await launch()
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1024, height: 660 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  page.setDefaultTimeout(12000)
  await page.goto(server.resolvedUrls.local[0])
  const $ = (id) => page.locator('#' + id)
  await $('loading').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.preset img').count(), 5)
  assert.equal(await page.evaluate(() => [...document.images].every((img) => img.naturalWidth > 0)), true)
  if (process.env.PREVIEW_PATH) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(1800)
    await page.screenshot({ path: process.env.PREVIEW_PATH })
    await page.setViewportSize({ width: 1024, height: 660 })
  }
  await $('quality').selectOption('low')
  await $('play').click()
  assert.equal(await $('play').getAttribute('aria-label'), '再生')
  await page.waitForTimeout(1100)
  const stage = async () => page.screenshot({ clip: { x: 120, y: 100, width: 420, height: 320 } })
  const original = await stage()
  await $('coverage').press('Home')
  assert.equal(await $('coverage').getAttribute('aria-valuetext'), '0%')
  await page.waitForTimeout(400)
  assert.notDeepEqual(await stage(), original, 'coverage should affect the canvas')
  await $('reset').click()
  assert.equal(await $('coverage').getAttribute('aria-valuetext'), '47%')
  await $('light').click()
  await $('elevation').press('ArrowUp')
  assert.equal(await $('elevation').getAttribute('aria-valuetext'), '28°')
  await $('wind').click()
  await page.locator('.compass').click({ position: { x: 4, y: 56 } })
  assert.equal(await $('direction').inputValue(), '270')
  await $('speed').press('End')
  assert.equal(await $('speed').inputValue(), '45')
  await $('rate').selectOption('5')
  for (const name of ['雲海', '曇天', '月夜', '夕焼け']) {
    const button = page.getByRole('button', { name, exact: true })
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
  }
  await page.mouse.move(250, 240)
  await page.mouse.down()
  await page.mouse.move(400, 350, { steps: 4 })
  await page.mouse.up()
  await page.mouse.wheel(0, -260)
  await page.waitForTimeout(600)
  const moved = await stage()
  await $('home').click()
  await page.waitForTimeout(600)
  assert.notDeepEqual(await stage(), moved, 'camera should change the canvas')
  await $('hide').click()
  assert.equal(await $('hud').isVisible(), false)
  await page.keyboard.press('h')
  assert.equal(await $('hud').isVisible(), true)
  if (await $('full').isVisible()) {
    await $('full').click()
    await page.waitForFunction(() => !!document.fullscreenElement)
    await $('full').click()
    await page.waitForFunction(() => !document.fullscreenElement)
  }
  if (process.env.SKIP_EXPORT !== '1') {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 120000 }),
      $('save').click(),
    ])
    const png = await readFile(await download.path())
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    assert.equal(png.readUInt32BE(16), 1920)
    assert.ok(png.length > 150000, 'PNG should contain image data')
    if (process.env.SAVE_EXAMPLE) await download.saveAs(process.env.SAVE_EXAMPLE)
    console.log('PNG', png.readUInt32BE(16), png.readUInt32BE(20), png.length)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await $('loading').waitFor({ state: 'hidden' })
  assert.equal(await $('settings').isVisible(), false)
  if (process.env.PHONE_PATH) await page.screenshot({ path: process.env.PHONE_PATH })
  await $('open').click()
  await $('density').press('End')
  assert.equal(await $('density').getAttribute('aria-valuetext'), '100%')
  await $('close').click()
  assert.equal(await $('settings').isVisible(), false)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  assert.equal(await page.title(), 'Volumetric Cloud — Cloud Simulator')
  assert.ok(await page.locator('.brand span').isVisible())
  assert.ok(
    await page
      .locator('.brand')
      .evaluate(
        (el) =>
          el.getBoundingClientRect().right <=
          document.querySelector('.tools').getBoundingClientRect().left,
      ),
  )
  assert.deepEqual(errors, [])
  console.log('OK: WebGL, controls, scene switching, camera, mobile layout')
} finally {
  await browser.close()
  await server.close()
}
