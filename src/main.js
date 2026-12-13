import { createSky } from './renderer'
import { base, defaultView, presets } from './presets'
import { bindPanel, toast } from './controls'
import { bindCamera } from './view'

const canvas = document.getElementById('sky')
const loading = document.getElementById('loading')
const quality = document.getElementById('quality')
const mobile = matchMedia('(max-width:760px)')
const state = {
  active: 0,
  params: { ...base },
  view: { ...defaultView },
  drift: [0, 0, 0],
  playing: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  rate: 1,
}
const levels = {
  low: { pixels: 115000, step: 1.2 },
  normal: { pixels: 235000, step: 0.93 },
  high: { pixels: 480000, step: 0.78 },
  ultra: { pixels: 1280000, step: 0.57 },
}
let sky
let animation
let samples = 0
let capture = null
let last = 0
let previewUntil = 0
if (mobile.matches) quality.value = 'normal'

function change() {
  samples = 0
}
function interact() {
  change()
  previewUntil = performance.now() + 130
}
function resize() {
  if (capture) return
  const { pixels, step } = levels[quality.value]
  const area = innerWidth * innerHeight
  const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / area))
  const ratio = Math.min(1, Math.sqrt((pixels * (state.playing ? 1 : 3.5)) / area) / dpr)
  sky.resize(Math.round(innerWidth * dpr), Math.round(innerHeight * dpr), ratio)
  state.params.quality = step
  change()
}
function home() {
  const preset = presets[state.active]
  state.view = { ...defaultView, ...preset.camera }
  if (innerWidth / innerHeight < 1) {
    state.view.yaw = [-0.16, 0, 0.16, 0.3, 0.1][state.active]
    state.view.fov *= 1.13
  }
  state.params.height = preset.values.height ?? base.height
  change()
}
function choose(index) {
  state.active = index
  state.params = { ...base, ...presets[index].values, quality: state.params.quality }
  state.drift = [0, 0, 0]
  home()
}

// Accumulate a still with fixed wind and finer steps, without the HTML overlay.
function save() {
  if (capture) return
  capture = {
    params: { ...state.params, quality: 0.5 },
    view: { ...state.view },
    drift: [...state.drift],
    id: presets[state.active].id,
    frame: 0,
  }
  const scale =
    Math.max(1920, Math.min(2560, Math.max(canvas.width, canvas.height))) /
    Math.max(innerWidth, innerHeight)
  sky.resize(Math.round(innerWidth * scale), Math.round(innerHeight * scale))
  document.getElementById('save').disabled = true
  toast('高画質で描画中…', 60000)
}

function captureFrame() {
  const { params, view, drift, id } = capture
  sky.draw(params, view, drift, capture.frame === 0)
  if (++capture.frame < 32) return
  canvas.toBlob((blob) => {
    document.getElementById('save').disabled = false
    if (!blob) return toast('保存に失敗しました')
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `volumetric-cloud-${id}-${Date.now()}.png`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    toast('PNG 画像を保存しました')
  })
  capture = null
  resize()
}

function animate(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (capture) {
    captureFrame()
  } else if (state.playing || samples < 36) {
    const { playing, params, drift, view, rate } = state
    if (playing && samples) {
      const distance = (dt * rate) / 1000 // wind speed in m/s, world coordinates in km
      const angle = (params.direction * Math.PI) / 180
      drift[0] += Math.sin(angle) * params.speed * distance
      drift[1] += params.updraft * distance
      drift[2] += Math.cos(angle) * params.speed * distance
    }
    const preview = now < previewUntil
    sky.draw(params, view, drift, samples === 0, preview)
    if (!preview) samples++
    if (!loading.hidden) loading.hidden = true
  }
  animation = requestAnimationFrame(animate)
}

async function init() {
  sky = await createSky(canvas)
  bindPanel(state, { change: interact, resize, choose, save, home })
  bindCamera(canvas, state, { change: interact, home })
  choose(0)
  resize()
  window.addEventListener('resize', resize)
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(animation)
    loading.textContent = '描画が中断されました。画面を再読み込みしてください。'
    loading.hidden = false
  })
  animation = requestAnimationFrame(animate)
}
init().catch((error) => {
  console.error(error)
  loading.textContent =
    '空を描画できませんでした。WebGL 2 とハードウェアアクセラレーションを有効にして再読み込みしてください。'
})
