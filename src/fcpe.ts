import type { Clip } from './audio'
import { LocalizedError } from './i18n'

type Prediction = { hz: number; quality: number } | null
let worker: Worker | undefined

export async function infer(c: Clip) {
  if (!/^https?:$/.test(location.protocol)) throw new LocalizedError('fcpeWeb')
  if (!c.tracker.frames.length) return
  const length = Math.ceil(c.pcm.length * 16000 / c.rate)
  const ctx = new OfflineAudioContext(1, length, 16000)
  const source = ctx.createBufferSource()
  source.buffer = ctx.createBuffer(1, c.pcm.length, c.rate)
  source.buffer.getChannelData(0).set(c.pcm)
  source.connect(ctx.destination)
  source.start()
  const samples = (await ctx.startRendering()).getChannelData(0).slice()
  // The UI serializes jobs. Keep the initialized session between clips.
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
  for (const frame of c.tracker.frames) {
    // The model's first frame is centered at 5 ms.
    const pitch = predictions[Math.round((frame.t - 0.005) * 100)]
    if (pitch && frame.level! >= 0.002) Object.assign(frame, pitch)
  }
}
