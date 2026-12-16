import type { Clip } from './audio'
import { LocalizedError } from './i18n'

type Prediction = { hz: number; quality: number } | null
let worker: Worker | undefined

// Only one request may own the worker callbacks. A final pass can arrive
// while the last preview is still being resampled or inferred.
let pending = Promise.resolve()
export function infer(c: Clip, fromFrame = 0) {
  const end = c.tracker.frames.length
  const job = pending.then(() => run(c, fromFrame, end))
  pending = job.catch(() => {})
  return job
}

async function run(c: Clip, fromFrame: number, end: number) {
  if (!/^https?:$/.test(location.protocol)) throw new LocalizedError('fcpeWeb')
  if (!end) return
  // Keep 300 ms of left context and start on the model's 10 ms grid.
  const offset = Math.max(0, fromFrame - 30)
  const pcm = c.pcm.subarray(Math.round(offset * c.rate / 100))
  const length = Math.ceil(pcm.length * 16000 / c.rate)
  const ctx = new OfflineAudioContext(1, length, 16000)
  const source = ctx.createBufferSource()
  source.buffer = ctx.createBuffer(1, pcm.length, c.rate)
  source.buffer.getChannelData(0).set(pcm)
  source.connect(ctx.destination)
  source.start()
  const samples = (await ctx.startRendering()).getChannelData(0).slice()
  const predictions = await new Promise<Prediction[]>((resolve, reject) => {
    worker ??= new Worker('./fcpe/fcpe.worker.js', { type: 'module' })
    const failed = (error: unknown) => {
      console.error(error)
      worker?.terminate()
      worker = undefined
      reject(new LocalizedError('fcpeFailed'))
    }
    worker.onerror = failed
    worker.onmessage = ({ data }) => data.error ? failed(data.error) : resolve(data)
    worker.postMessage(samples, [samples.buffer])
  })
  for (const frame of c.tracker.frames.slice(fromFrame, end)) {
    // The model's first frame is centered at 5 ms.
    const pitch = predictions[Math.round((frame.t - 0.005) * 100) - offset]
    if (pitch && frame.level! >= 0.002) Object.assign(frame, pitch)
    else {
      frame.hz = null
      frame.quality = 0
    }
  }
}
