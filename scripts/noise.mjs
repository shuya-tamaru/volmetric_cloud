// Tileable 3D noise for the density shader. Run with npm run noise.
// A fixed seed keeps preset previews and the opening view reproducible.
import { writeFileSync } from 'node:fs'

const size = 96
let seed = 7871235
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

function lattice(n, channels, span = 1) {
  const data = Float32Array.from({ length: n ** 3 * channels }, () => (random() - 0.5) * span + 0.5)
  const wrap = (v) => (v + n) % n
  const index = (x, y, z) => (wrap(x) + n * (wrap(y) + n * wrap(z))) * channels
  return { data, index }
}

function worley(n) {
  const { data, index } = lattice(n, 3, 0.91)
  return (x, y, z) => {
    x *= n
    y *= n
    z *= n
    let closest = 2
    for (let k = Math.floor(z) - 1; k <= Math.floor(z) + 1; k++) {
      for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
        for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
          const p = index(i, j, k)
          const dx = x - i - data[p]
          const dy = y - j - data[p + 1]
          const dz = z - k - data[p + 2]
          closest = Math.min(closest, dx * dx + dy * dy + dz * dz)
        }
      }
    }
    return 1 - Math.sqrt(closest)
  }
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
function perlin(n) {
  const { data, index } = lattice(n, 3, 2)
  for (let i = 0; i < data.length; i += 3) {
    const theta = random() * 2 * Math.PI
    const h = random() * 2 - 1
    const r = Math.sqrt(1 - h * h)
    data[i] = r * Math.cos(theta)
    data[i + 1] = r * Math.sin(theta)
    data[i + 2] = h
  }
  return (x, y, z) => {
    const X = Math.floor((x *= n))
    const Y = Math.floor((y *= n))
    const Z = Math.floor((z *= n))
    x -= X
    y -= Y
    z -= Z
    const u = fade(x),
      v = fade(y),
      w = fade(z)
    let value = 0
    for (let k = 0; k <= 1; k++)
      for (let j = 0; j <= 1; j++)
        for (let i = 0; i <= 1; i++) {
          const p = index(X + i, Y + j, Z + k)
          const dot = (x - i) * data[p] + (y - j) * data[p + 1] + (z - k) * data[p + 2]
          value += dot * (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w)
        }
    return value
  }
}

const encode = (n) => Math.min(255, Math.max(0, Math.round(n * 255)))
const result = new Uint8Array(size ** 3 * 4)
const [p, q, r, s] = [4, 8, 16, 32].map(perlin)
const [w1, w2, w3] = [6, 12, 24].map(worley)
for (let i = 0; i < size ** 3; i++) {
  const x = ((i % size) + 0.5) / size
  const y = ((Math.floor(i / size) % size) + 0.5) / size
  const z = (Math.floor(i / size / size) + 0.5) / size
  const a = p(x, y, z),
    b = q(x, y, z),
    c = r(x, y, z),
    d = s(x, y, z)
  const e = w1(x, y, z),
    f = w2(x, y, z),
    g = w3(x, y, z)
  result[i * 4] = encode(0.5 + 0.66 * a + 0.31 * b + 0.14 * c + 0.07 * d)
  result[i * 4 + 1] = encode(0.64 * e + 0.255 * f + 0.105 * g)
  result[i * 4 + 2] = encode(0.5 + 0.76 * a)
  result[i * 4 + 3] = encode(0.5 + 0.83 * b + 0.25 * c)
}
writeFileSync(new URL('../assets/volume.bin', import.meta.url), result)
