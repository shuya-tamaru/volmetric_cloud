import {
  WebGLRenderer,
  RawShaderMaterial,
  Scene,
  OrthographicCamera,
  PlaneGeometry,
  Mesh,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  Data3DTexture,
  LinearFilter,
  RepeatWrapping,
  RGBAFormat,
  GLSL3,
  HalfFloatType,
  UnsignedByteType,
  Color,
} from 'three'
import clouds from './clouds.glsl?raw'
import volumeUrl from '../assets/volume.bin?url'

const vertexShader = `
in vec3 position;
out vec2 uv;
void main() {
  uv = position.xy*.5+.5;
  gl_Position = vec4(position.xy,0.,1.);
}`

const accumulate = `
precision highp float;
uniform sampler2D fresh;
uniform sampler2D history;
uniform float weight;
uniform vec2 shift;
uniform vec3 motion;
uniform vec2 lens;
in vec2 uv;
out vec4 color;
void main() {
  vec4 sampleColor = texture(fresh,uv-shift);
  // Map cloud positions back along the wind before blending. The alpha
  // channel holds opacity-weighted inverse distance, zero for clear sky.
  vec2 pos = (uv*2.-1.)*lens;
  vec3 m = motion * sampleColor.a * length(vec3(pos,1.));
  vec2 disp = (m.xy-pos*m.z)/(2.*lens*max(.25,1.-m.z));
  vec4 old = texture(history,uv-disp);
  float mismatch = abs(old.a-sampleColor.a);
  float blend = mix(weight,1.,smoothstep(.13,.65,mismatch)*min(1.,length(disp)*200.));
  color = mix(old,sampleColor,blend);
}`

const display = `
precision highp float;
uniform sampler2D image;
uniform vec2 texel;
in vec2 uv;
out vec4 color;
void main() {
  vec3 col = texture(image,uv).rgb;
  vec2 p = texel * 1.6;
  vec3 around = (texture(image,uv+p).rgb + texture(image,uv-p).rgb
    + texture(image,uv+vec2(p.x,-p.y)).rgb + texture(image,uv+vec2(-p.x,p.y)).rgb)*.25;
  // Suppress single-pixel speckle without flattening the cloud silhouette.
  vec2 t = texel*.43;
  vec3 near = (texture(image,uv+t).rgb + texture(image,uv-t).rgb
    + texture(image,uv+vec2(t.x,-t.y)).rgb + texture(image,uv+vec2(-t.x,t.y)).rgb)*.25;
  col = mix(col,near,.12)+.76*(near-around);
  float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  color = vec4(col+(grain-.5)*.009,1.);
}`

const uniform = (value) => ({ value })
function makePass(fragmentShader, uniforms) {
  return new RawShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    glslVersion: GLSL3,
    depthTest: false,
    depthWrite: false,
  })
}

async function loadNoise() {
  const response = await fetch(volumeUrl)
  if (!response.ok) throw new Error('Volume texture missing')
  const data = new Uint8Array(await response.arrayBuffer())
  if (data.length !== 96 ** 3 * 4) throw new Error('Invalid noise data')
  const texture = new Data3DTexture(data, 96, 96, 96)
  texture.format = RGBAFormat
  texture.minFilter = texture.magFilter = LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping
  texture.needsUpdate = true
  return texture
}

const radians = (angle) => (angle * Math.PI) / 180
export async function createSky(canvas) {
  const noise = await loadNoise()
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false })
  renderer.setClearColor(new Color(0x6096bf))
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const scene = new Scene()
  const u = {
    volume: uniform(noise),
    size: uniform(new Vector2()),
    frame: uniform(0),
    offset: uniform(new Vector2()),
    sun: uniform(new Vector3()),
    forward: uniform(new Vector3()),
    right: uniform(new Vector3()),
    up: uniform(new Vector3()),
    lens: uniform(new Vector2()),
    drift: uniform(new Vector3()),
  }
  const keys = [
    'coverage',
    'density',
    'thickness',
    'scale',
    'detail',
    'height',
    'exposure',
    'haze',
    'cirrus',
    'towers',
    'quality',
    'warmth',
    'night',
    'storm',
  ]
  for (const key of keys) u[key] = uniform(1)
  const march = makePass(clouds, u)
  const resolve = makePass(accumulate, {
    fresh: uniform(null),
    history: uniform(null),
    weight: uniform(1),
    shift: uniform(new Vector2()),
    motion: uniform(new Vector3()),
    lens: u.lens,
  })
  const finish = makePass(display, { image: uniform(null), texel: uniform(new Vector2()) })
  const quad = new Mesh(new PlaneGeometry(2, 2), march)
  quad.frustumCulled = false
  scene.add(quad)
  const historyType = renderer.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType
  const makeTarget = (type = historyType) => new WebGLRenderTarget(1, 1, { depthBuffer: false, type })
  let front = makeTarget(),
    back = makeTarget()
  const full = makeTarget(UnsignedByteType)
  const preview = makeTarget(UnsignedByteType)
  const delta = new Vector3()
  let samples = 0
  function pass(material, target) {
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
  }

  function resize(width, height, factor = 1) {
    renderer.setSize(width, height, false)
    const w = Math.round(width * factor),
      h = Math.round(height * factor)
    full.setSize(w, h)
    const reduced = Math.min(1, Math.sqrt(215000 / (w * h)))
    preview.setSize(Math.round(w * reduced), Math.round(h * reduced))
    front.setSize(width, height)
    back.setSize(width, height)
    samples = 0
  }
  function draw(params, view, drift, reset = false, interacting = false) {
    if (reset) samples = 0
    const current = interacting ? preview : full
    finish.uniforms.texel.value.set(1 / current.width, 1 / current.height)
    u.size.value.set(current.width, current.height)
    for (const key of keys) u[key].value = params[key]
    if (interacting) u.quality.value = Math.max(0.88, params.quality)
    const { yaw, pitch, fov } = view
    const h = Math.tan(fov * 0.5)
    u.lens.value.set((h * canvas.width) / canvas.height, h)
    u.forward.value.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    u.right.value.set(Math.cos(yaw), 0, -Math.sin(yaw))
    u.up.value.crossVectors(u.forward.value, u.right.value)
    const az = radians(params.azimuth),
      el = radians(params.elevation)
    u.sun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    delta.set(...drift).sub(u.drift.value)
    delta.y *= 0.5
    resolve.uniforms.motion.value.set(
      delta.dot(u.right.value),
      delta.dot(u.up.value),
      delta.dot(u.forward.value),
    )
    u.drift.value.set(...drift)
    u.frame.value = samples
    const ox = samples ? ((samples * 0.754877666) % 1) - 0.5 : 0
    const oy = samples ? ((samples * 0.569840296) % 1) - 0.5 : 0
    u.offset.value.set(ox, oy)
    pass(march, current)
    resolve.uniforms.fresh.value = current.texture
    resolve.uniforms.history.value = back.texture
    resolve.uniforms.weight.value =
      1 / Math.min(samples + 1, Math.max(2.5, delta.length() === 0 ? 22 : 9 / (1 + 135 * delta.length())))
    resolve.uniforms.shift.value.set(ox / current.width, oy / current.height)
    pass(resolve, front)
    finish.uniforms.image.value = front.texture
    pass(finish, null)
    ;[front, back] = [back, front]
    samples++
  }
  return { resize, draw }
}
