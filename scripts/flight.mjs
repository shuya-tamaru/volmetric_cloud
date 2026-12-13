import { base } from '../src/presets.js'
export const duration = 12
export const fps = 30
const radians = (a) => (Math.PI * a) / 180
// Cubic keyframes with matching tangents across the edit.
function curve(t, keys) {
  const n = keys.length
  const k = (i) => keys[(i + n) % n][1]
  const time = (i) => keys[(i + n) % n][0] + duration * Math.floor(i / n)
  let i = 0
  while (i < n - 1 && t >= time(i + 1)) i++
  const span = time(i + 1) - time(i)
  const u = (t - time(i)) / span
  const slope = (j) => (k(j + 1) - k(j - 1)) / (time(j + 1) - time(j - 1))
  return (
    k(i) +
    (k(i + 1) - k(i)) * u * u * (3 - 2 * u) +
    span * u * (1 - u) * ((1 - u) * slope(i) - u * slope(i + 1))
  )
}
const smooth = (x) => ((x = Math.min(1, Math.max(0, x))), x * x * (3 - 2 * x))
export function shot(t) {
  t = (t + duration) % duration
  const r = (t * 2 * Math.PI) / duration
  const night = smooth((t - 4.05) / 1.16) * (1 - smooth((t - 7.7) / 1.12))
  const elevation = curve(t, [
    [0, 33],
    [1.4, 24],
    [2.7, 13],
    [3.6, 5],
    [4.25, 1],
    [4.65, -2],
    [5, -0.5],
    [5.5, 9],
    [6.6, 19],
    [7.55, 6],
    [8, -1],
    [8.45, 1],
    [9.05, 5],
    [10, 16],
    [11.4, 31],
  ])
  const azimuth = curve(t, [
    [0, 47],
    [1.2, 29],
    [2.45, 18],
    [3.4, 14],
    [4.25, 9],
    [4.75, 7],
    [5.4, 10],
    [6.6, 21],
    [7.6, 26],
    [8, 25],
    [8.6, 18],
    [9.25, 9],
    [10.1, 12],
    [11, 34],
  ])
  const params = {
    ...base,
    elevation,
    azimuth,
    night,
    quality: 0.56,
    coverage: 0.451 + 0.021 * Math.cos(r + 0.22),
    thickness: 0.92 + 0.13 * Math.cos(r - 0.1),
    height: 0.32 - 0.4 * Math.cos(r + 0.29),
    exposure: 0.925 + 0.18 * night - 0.12 * Math.exp(-((elevation - 7) ** 2) / 64),
    density: 1.54 + 0.15 * Math.sin(r + 0.5),
    cirrus: 0.215 - 0.13 * night,
    warmth: 0.06,
    haze: 0.65 + 0.21 * night,
  }
  const view = {
    yaw: radians(
      curve(t, [
        [0, -8],
        [1.6, 3],
        [3.55, 14],
        [4.9, 17],
        [6.7, 20],
        [8.4, 14],
        [9.4, 4],
        [10.85, -10],
      ]),
    ),
    pitch: radians(
      curve(t, [
        [0, 9],
        [1.55, 8.8],
        [3.5, 4.3],
        [4.8, 2.1],
        [6.7, 5.4],
        [8, 1.1],
        [9, 3.4],
        [10.5, 9.4],
      ]),
    ),
    fov: radians(51 - 5 * Math.cos(r - 0.1) - 3 * Math.sin(2 * r)),
  }
  const drift = [0.41 * Math.sin(r), 0.165 * Math.sin(r + 0.12), -0.72 * Math.sin(r - 0.17)]
  return { params, view, drift }
}
