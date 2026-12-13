// Original 80 bpm ambient loop. Mix the release tails circularly, including the reverb.
import { writeFileSync, mkdirSync } from 'node:fs'
import { duration } from './flight.mjs'
const sr = 48000
const length = sr * duration
const stereo = () => [new Float32Array(length), new Float32Array(length)]
const mix = stereo()
const pi = Math.PI
let seed = 839281
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
function tone(midi, at, level, pad = false) {
  const hz = 440 * 2 ** ((midi - 69) / 12)
  const pan = (rand() - 0.5) * 0.7
  const voices = pad ? 4 : 2
  for (let j = 0; j < voices; j++) {
    const side = j % 2
    const gain = (level * (side ? 1 + pan : 1 - pan)) / Math.sqrt(voices)
    const freq = hz * (1 + (side ? 1 : -1) * (pad ? 0.0019 : 0.00035) * (j + 1))
    const phase = pad ? rand() * pi : 0
    const start = Math.round(sr * at) + side * 74 + length
    const len = pad ? 5.6 : 6
    for (let i = 0; i < sr * len; i++) {
      const t = i / sr,
        p = 2 * pi * freq * t + phase
      const k = (i + start) % length
      let out
      if (pad) {
        const e =
          Math.sin(pi * Math.min(1, t / 1.48) * 0.5) ** 2 *
          Math.cos((pi * Math.max(0, t - 2.2)) / 6.8) ** 2
        out = e * (Math.sin(p) + 0.2 * Math.sin(2 * p) + 0.07 * Math.sin(3 * p) + 0.026 * Math.sin(4 * p))
      } else {
        const e = (1 - Math.exp(-88 * t)) * Math.exp(-1.23 * t)
        out =
          e *
          (Math.sin(p) +
            0.36 * Math.exp(-1.2 * t) * Math.sin(2.003 * p) +
            0.11 * Math.exp(-1.1 * t) * Math.sin(3.011 * p) +
            0.13 * Math.exp(-4.3 * t) * Math.sin(5.106 * p))
      }
      mix[side][k] += out * gain
    }
  }
}
// Dmaj9, Aadd9/C#, F#m11, E6/9.
const chords = [
  [38, 45, 54, 61, 64, 69],
  [37, 45, 52, 59, 64, 69],
  [30, 42, 52, 57, 61, 71],
  [40, 47, 56, 61, 66, 71],
]
chords.forEach((notes, bar) =>
  notes.forEach((midi, i) =>
    tone(midi, bar * 3 - 0.85 + i * 0.052, [0.32, 0.19, 0.15, 0.1, 0.07, 0.03][i], true),
  ),
)
for (const [at, midi, v] of [
  [0, 81, 0.21],
  [0.375, 76, 0.14],
  [1.125, 73, 0.16],
  [1.875, 69, 0.1],
  [2.625, 76, 0.095],
  [3, 83, 0.17],
  [3.75, 81, 0.11],
  [4.5, 76, 0.13],
  [5.25, 73, 0.069],
  [6, 68, 0.13],
  [6.045, 76, 0.1],
  [6.75, 71, 0.11],
  [7.875, 73, 0.14],
  [8.25, 76, 0.08],
  [9, 71, 0.14],
  [9.75, 76, 0.12],
  [10.5, 78, 0.154],
  [11.25, 80, 0.107],
])
  tone(midi, at, v)
const room = stereo()
for (let ch = 0; ch < 2; ch++) {
  const tap = mix[ch]
  for (let d = 0; d < 62; d++) {
    const delay = Math.round((0.035 + rand() ** 2 * 2.65) * sr)
    const amp = (rand() > 0.5 ? 1 : -1) * 0.087 * Math.exp(-delay / sr)
    const dst = room[d % 2]
    for (let i = 0; i < length; i++) dst[(i + delay) % length] += tap[i] * amp
  }
}
const stereoOut = new Float32Array(length * 2)
let peak = 0
for (let ch = 0; ch < 2; ch++) {
  let lo = 0,
    hi = 0
  for (let i = 0; i < length; i++) {
    const x = rand() * 2 - 1
    lo += 0.009 * (x - lo)
    hi += 0.057 * (x - hi)
    const t = i / sr
    const swell =
      0.21 + 0.56 * Math.exp(-((t - 2.35) ** 2) / 1.2) + 0.58 * Math.exp(-((t - 10) ** 2) / 1.47)
    const wind = swell * (1.03 * lo + 0.11 * hi) * Math.min(1, t * 4, (duration - t) * 4)
    const out = Math.tanh((mix[ch][i] + room[ch][i] + wind) * 1.38)
    stereoOut[2 * i + ch] = out
    peak = Math.max(peak, Math.abs(out))
  }
}
mkdirSync('renders', { recursive: true })
writeFileSync('renders/score.f32', Buffer.from(stereoOut.map((x) => (x * 0.49) / peak).buffer))
