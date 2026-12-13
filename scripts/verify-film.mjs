import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { fps, duration } from './flight.mjs'

const run = (cmd, args) => execFileSync(cmd, ['-v', 'error', ...args], { maxBuffer: 12 * 1024 * 1024 })
const prefix = 'renders/volumetric-cloud-'
const frames = duration * fps
for (const name of ['x.mp4', 'clean.mp4', 'master.mkv']) {
  const file = prefix + name
  const { streams, format } = JSON.parse(
    run('ffprobe', ['-show_format', '-show_streams', '-of', 'json', file]),
  )
  const [video, audio] = streams
  assert.equal(video.width, 1080)
  assert.equal(video.height, 1350)
  assert.equal(video.r_frame_rate, fps + '/1')
  assert.ok(Math.abs(Number(format.duration) - duration) < 0.01)
  assert.equal(audio.channels, 2)
  assert.equal(audio.sample_rate, '48000')
  console.log(
    name,
    format.duration + ' s',
    (format.size / 1e6).toFixed(2) + ' MB',
    video.codec_name,
    audio.codec_name,
  )
  if (name.endsWith('mp4')) {
    assert.equal(Number(video.nb_frames), frames)
    assert.equal(video.profile, 'High')
    assert.equal(video.pix_fmt, 'yuv420p')
    assert.equal(video.color_space, 'bt709')
    assert.equal(audio.profile, 'LC')
    const raw = run('ffmpeg', ['-i', file, '-vf', 'scale=108:135,format=gray', '-f', 'rawvideo', '-'])
    const size = 108 * 135
    assert.equal(raw.length, frames * size)
    const diffs = Array.from({ length: frames }, (_, i) => {
      const a = i * size,
        b = ((i + 1) % frames) * size
      let sum = 0
      for (let j = 0; j < size; j++) sum += Math.abs(raw[a + j] - raw[b + j])
      return sum / size
    })
    console.log(
      'Mean absolute pixel change (8-bit), loop boundary / largest',
      diffs.at(-1).toFixed(3),
      Math.max(...diffs).toFixed(3),
    )
    assert.ok(diffs.at(-1) < 2 * Math.max(...diffs.slice(0, 10)))
    assert.ok(Math.min(...diffs) > 0)
  } else {
    const checksum = (args) =>
      run('ffmpeg', [...args, '-an', '-pix_fmt', 'rgb24', '-f', 'framemd5', '-'])
        .toString()
        .split('\n')
        .filter((l) => /^0,/.test(l))
        .map((l) => l.split(',').at(-1))
    const master = checksum(['-i', file])
    assert.equal(master.length, frames)
    assert.deepEqual(master, checksum(['-framerate', String(fps), '-i', 'renders/frames/%04d.png']))
    console.log('All master RGB frames match their original PNGs.')
  }
}
