import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fps, duration } from './flight.mjs'

const base = 'renders/volumetric-cloud'
const input = (folder) => ['-framerate', String(fps), '-i', 'renders/' + folder + '/%04d.png']
const score = ['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', 'renders/score.f32']
const convert =
  'scale=iw:ih:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1'
const mp4 = [
  '-c:v',
  'libx264',
  '-preset',
  'slow',
  '-threads',
  '6',
  '-crf',
  '13',
  '-profile:v',
  'high',
  '-level:v',
  '4.1',
  '-g',
  String(fps),
  '-x264-params',
  'open-gop=0:aq-mode=3:aq-strength=0.7',
  '-maxrate',
  '18M',
  '-bufsize',
  '6M',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-colorspace',
  'bt709',
  '-color_range',
  'tv',
  '-c:a',
  'aac',
  '-profile:a',
  'aac_low',
  '-b:a',
  '256k',
  '-movflags',
  '+faststart',
]
function output(args, name) {
  const filename = base + '-' + name
  console.log('Encoding', filename)
  const result = spawnSync(
    'ffmpeg',
    [
      '-nostdin',
      '-v',
      'error',
      '-y',
      ...input('frames'),
      ...score,
      ...args,
      '-t',
      String(duration),
      '-metadata',
      'title=Volumetric Cloud — Cloud Simulator',
      filename,
    ],
    { stdio: 'inherit' },
  )
  if (result.status !== 0) throw new Error('FFmpeg failed: ' + (result.error || result.status))
}
for (const folder of ['frames', 'panel']) {
  for (let i = 0; i < fps * duration; i++) {
    if (!existsSync('renders/' + folder + '/' + String(i).padStart(4, '0') + '.png'))
      throw Error('Missing ' + folder + ' frame ' + i)
  }
}
output(
  [
    ...input('panel'),
    '-filter_complex',
    '[0:v][2:v]overlay=x=0:y=1000:format=rgb:alpha=straight,' + convert + '[video]',
    '-map',
    '[video]',
    '-map',
    '1:a',
    ...mp4,
  ],
  'x.mp4',
)
output(['-vf', convert, ...mp4], 'clean.mp4')
output(
  ['-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'bgr0', '-slicecrc', '1', '-c:a', 'pcm_f32le'],
  'master.mkv',
)
