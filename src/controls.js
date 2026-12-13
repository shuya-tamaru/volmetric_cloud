import { icon } from './icons'
import { presets } from './presets'

const thumbnails = import.meta.glob('../assets/*.webp', { eager: true, query: '?url', import: 'default' })
const $ = (id) => document.getElementById(id)
const degrees = (n) => n + '°'
const percent = (n) => Math.round(n * 100) + '%'
const factor = (n) => n.toFixed(2) + '×'
const velocity = (n) => n.toFixed(1) + ' m/s'
const groups = {
  cloud: [
    ['coverage', '雲量', 0, 1, 0.01, percent],
    ['density', '密度', 0, 2.5, 0.025, (n) => percent(n / 2.5)],
    ['scale', 'スケール', 0.5, 2, 0.01, factor],
    ['thickness', '厚み', 0.35, 1.65, 0.01, factor],
    ['detail', 'ディテール', 0, 2, 0.02, (n) => percent(n / 2)],
  ],
  light: [
    ['elevation', '太陽高度', 0, 90, 1, degrees],
    ['azimuth', '方位角', -180, 180, 1, degrees],
    ['exposure', '露出', 0.25, 1.75, 0.01, factor],
    ['haze', '大気のかすみ', 0.2, 2, 0.01, factor],
    ['cirrus', '薄雲の量', 0, 1, 0.01, percent],
  ],
  wind: [
    ['direction', '風向', 0, 360, 1, degrees],
    ['speed', '風速', 0, 45, 0.5, velocity],
    ['updraft', '上昇気流', 0, 10, 0.1, velocity],
  ],
}

function makeCompass(params) {
  const div = document.createElement('div')
  div.className = 'compass'
  div.innerHTML = `<svg viewBox="-70 -70 140 140" aria-hidden="true">
    <circle r="48" fill="none" stroke="#d1e5ff66" stroke-width="5" stroke-dasharray="1 5.283"/>
    <text y="-57">N</text><text x="62" y="4">E</text><text y="67">S</text><text x="-62" y="4">W</text>
    <g id="needle" transform="rotate(${params.direction})">
      <path fill="#fff" d="M0-40 9 3 0 0 -9 3Z"/>
      <path fill="#a9dbff88" d="M0 40 9 3 0 0 -9 3Z"/>
    </g>
  </svg>`
  const adjust = (e) => {
    const bounds = div.getBoundingClientRect()
    const angle = Math.atan2(
      e.clientX - bounds.left - bounds.width / 2,
      bounds.top + bounds.height / 2 - e.clientY,
    )
    $('direction').value = Math.round((angle * 180) / Math.PI + 360) % 360
    $('direction').dispatchEvent(new Event('input'))
  }
  div.onpointerdown = (e) => {
    div.setPointerCapture(e.pointerId)
    adjust(e)
  }
  div.onpointermove = (e) => {
    if (div.hasPointerCapture(e.pointerId)) adjust(e)
  }
  return div
}

export function bindPanel(state, actions) {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon)
  })
  const tabs = [...document.querySelectorAll('#tabs button')]
  let group = 'cloud'
  function render() {
    const panel = $('controls')
    panel.replaceChildren()
    panel.setAttribute('aria-labelledby', group)
    for (const tab of tabs) {
      tab.setAttribute('aria-selected', tab.id === group)
      tab.tabIndex = tab.id === group ? 0 : -1
    }
    if (group === 'wind') panel.append(makeCompass(state.params))
    for (const [key, title, min, max, step, format] of groups[group]) {
      const label = key === 'elevation' && state.params.night ? '月の高度' : title
      const div = document.createElement('div')
      div.className = 'control'
      div.innerHTML = `<label for="${key}">${label}<output for="${key}"></output></label>
        <input type="range" id="${key}" aria-label="${label}" min="${min}" max="${max}" step="${step}" value="${state.params[key]}">`
      const slider = div.querySelector('input')
      const update = () => {
        const value = slider.valueAsNumber
        div.querySelector('output').value = format(value)
        slider.setAttribute('aria-valuetext', format(value))
        slider.style.setProperty('--progress', percent((value - min) / (max - min)))
        if (key === 'direction') $('needle').setAttribute('transform', `rotate(${value})`)
      }
      slider.oninput = () => {
        update()
        state.params[key] = slider.valueAsNumber
        if (group !== 'wind') actions.change()
      }
      panel.append(div)
      update()
    }
    for (const [i, button] of [...$('presets').children].entries()) {
      button.setAttribute('aria-pressed', state.active === i)
    }
  }
  for (const [i, tab] of tabs.entries()) {
    tab.onclick = () => {
      group = tab.id
      render()
    }
    tab.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
      const next = tabs[(i + (e.key === 'ArrowLeft' ? 2 : 1)) % 3]
      next.click()
      next.focus()
    }
  }
  presets.forEach(({ id, name }, index) => {
    const btn = document.createElement('button')
    btn.className = 'preset'
    const thumb = document.createElement('img')
    thumb.src = thumbnails['../assets/' + id + '.webp']
    thumb.alt = ''
    btn.append(thumb, name)
    btn.onclick = () => {
      actions.choose(index)
      render()
    }
    $('presets').append(btn)
  })
  $('reset').onclick = () => {
    actions.choose(state.active)
    render()
    toast('プリセットの初期値に戻しました')
  }
  $('quality').onchange = actions.resize
  $('rate').onchange = () => {
    state.rate = Number($('rate').value)
  }
  function togglePlay() {
    const label = state.playing ? '一時停止' : '再生'
    $('play').setAttribute('aria-label', label)
    $('play').dataset.tip = label + '  (Space)'
    $('play').innerHTML = icon(state.playing ? 'pause' : 'play')
  }
  $('play').onclick = () => {
    state.playing = !state.playing
    actions.resize()
    togglePlay()
  }
  $('save').onclick = actions.save
  $('home').onclick = actions.home
  $('full').hidden = !document.fullscreenEnabled
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      toast('全画面で表示できませんでした')
    }
  }
  document.addEventListener('fullscreenchange', () => {
    const full = !!document.fullscreenElement
    $('full').innerHTML = icon(full ? 'shrink' : 'expand')
    const label = full ? '全画面を終了' : '全画面表示'
    $('full').setAttribute('aria-label', label)
    $('full').dataset.tip = label
  })
  function showPanel(open) {
    document.body.classList.toggle('opened', open)
    $('open').setAttribute('aria-expanded', open)
  }
  // While a slider or the compass is held, fade the rest of the panel (on small screens, via CSS) so the sky stays visible.
  const settings = $('settings')
  settings.addEventListener('pointerdown', (e) => {
    const held = e.target.closest('input[type=range], .compass')
    if (!held) return
    held.closest('.control, .compass').classList.add('peek')
    if (held.matches('.compass')) $('direction').closest('.control').classList.add('peek')
    settings.classList.add('peeking')
  })
  const endPeek = () => {
    if (!settings.classList.contains('peeking')) return
    settings.classList.remove('peeking')
    settings.querySelectorAll('.peek').forEach((el) => el.classList.remove('peek'))
  }
  for (const type of ['pointerup', 'touchend', 'touchcancel', 'blur']) window.addEventListener(type, endPeek)
  settings.addEventListener('change', endPeek)
  $('open').onclick = () => showPanel(true)
  $('close').onclick = () => showPanel(false)
  $('sky').addEventListener('pointerdown', () => showPanel(false))
  let hideTimer
  function revealToggle() {
    if ($('show').hidden) return
    $('show').classList.remove('idle')
    clearTimeout(hideTimer)
    hideTimer = setTimeout(() => $('show').classList.add('idle'), 2100)
  }
  document.addEventListener('pointermove', revealToggle)
  document.addEventListener('pointerdown', revealToggle)
  $('hide').onclick = $('show').onclick = () => {
    showPanel(false)
    $('hud').hidden = !$('hud').hidden
    $('show').hidden = !$('hud').hidden
    revealToggle()
    $('sky').focus()
  }
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    if (e.key === 'Escape') {
      showPanel(false)
      if ($('hud').hidden) $('show').click()
    }
    if (e.key.toLowerCase() === 'h') $('hide').click()
    if (e.key.toLowerCase() === 'r') actions.home()
    if (e.code === 'Space' && !e.target.matches('button, select')) {
      e.preventDefault()
      $('play').click()
    }
  })
  togglePlay()
  render()
}

let timer
export function toast(message, duration = 2000) {
  clearTimeout(timer)
  $('message').textContent = message
  $('message').hidden = false
  timer = setTimeout(() => {
    $('message').hidden = true
  }, duration)
}
