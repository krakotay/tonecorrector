import { LocalizedError } from './i18n'
import { limit, Tracker, type Detector } from './analysis'
import WORKLET from './capture.worklet.js' with { type: 'text' }

export type Clip = {
  pcm: Float32Array
  rate: number
  source: 'demo' | 'mic' | 'file'
  tracker: Tracker
  date: string
  zeroRuns?: { start: number; samples: number }[]
}
// Frame counters cannot detect a device or browser supplying zeros on time.
// Ignore leading/trailing padding and sustained pauses. Preserve the raw PCM.
export function digitalSilence(pcm: Float32Array, rate: number) {
  const runs = []
  let start = 0
  for (let i = 0; i < pcm.length; i++) {
    if (pcm[i] === 0) continue
    const samples = i - start
    if (start > 0 && samples >= rate * 0.01 && samples <= rate * 0.2)
      runs.push({ start: start / rate, samples })
    start = i + 1
  }
  return runs
}
export function clip(pcm: Float32Array, rate: number, source: Clip['source'], detector: Detector = 'pYIN'): Clip {
  if (!pcm.length || pcm.length > rate * limit) throw new LocalizedError('invalidDuration', [limit])
  const tracker = new Tracker(rate, detector)
  tracker.update(pcm, pcm.length)
  return { pcm, rate, source, tracker, zeroRuns: digitalSilence(pcm, rate), date: new Date().toISOString() }
}
let registered = false
let context: AudioContext | undefined
export async function audio() {
  if (!context) context = new AudioContext()
  if (context.state !== 'running') await context.resume()
  if (context.state !== 'running') throw new LocalizedError('audioContext', [context.state])
  return context
}
export async function loadFile(file: File, detector: Detector) {
  if (file.size > 32 * 1024 * 1024) throw new LocalizedError('audioTooLarge')
  const ctx = await audio()
  const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
  if (buffer.duration > limit) throw new LocalizedError('audioTooLong', [limit])
  const pcm = new Float32Array(buffer.length)
  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const channel = buffer.getChannelData(i)
    for (let j = 0; j < pcm.length; j++) pcm[j] += channel[j] / buffer.numberOfChannels
  }
  return clip(pcm, buffer.sampleRate, 'file', detector)
}
export async function capture(
  update: (live: Clip) => void,
  complete: (c: Clip) => void,
  fail: (e: unknown) => void,
  detector: Detector = 'pYIN',
) {
  const localDocument = location.protocol === 'content:' || location.protocol === 'file:'
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
    throw new LocalizedError(localDocument ? 'micUnavailableLocal' : 'micUnavailable')
  // Start the permission request inside the click, before any async work.
  const pendingStream = navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: { exact: false },
      autoGainControl: { exact: false },
      noiseSuppression: { exact: false },
      channelCount: 1,
    },
  })
  // Resume Web Audio under the same user gesture. Observe failures immediately
  // while the browser is waiting for the user's permission decision.
  const pendingAudio = audio()
  void pendingAudio.catch(() => {})
  let stream: MediaStream
  try {
    stream = await pendingStream
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== 'NotAllowedError') throw error
    throw new LocalizedError(localDocument ? 'micDeniedLocal' : 'micDenied', [error.message], error.name)
  }
  let ctx: AudioContext
  try {
    ctx = await pendingAudio
    if (!ctx.audioWorklet) throw new LocalizedError('noWorklet')
    if (!registered) {
      await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,' + encodeURIComponent(WORKLET))
      registered = true
    }
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop())
    throw error
  }
  let input: MediaStreamAudioSourceNode | undefined, node: AudioWorkletNode | undefined
  let done = false,
    stopping = false
  let timer: number
  const close = () => {
    done = true
    window.clearTimeout(timer)
    ctx.removeEventListener('statechange', state)
    stream.getTracks().forEach((t) => t.stop())
    input?.disconnect()
    node?.disconnect()
    node?.port.close()
  }
  const abort = (e: unknown) => {
    if (!done) {
      close()
      fail(e)
    }
  }
  const state = () => {
    if (ctx.state !== 'running') {
      const stateError = new LocalizedError('audioContext', [ctx.state])
      abort(new LocalizedError('recordingInterrupted', [stateError]))
    }
  }
  const stop = () => {
    if (done || stopping) return
    stopping = true
    node!.port.postMessage('stop')
    window.clearTimeout(timer)
    timer = window.setTimeout(() => abort(new LocalizedError('workletStop')), 2000)
  }
  try {
    const settings = stream.getAudioTracks()[0].getSettings()
    if (settings.echoCancellation || settings.autoGainControl || settings.noiseSuppression)
      throw new LocalizedError('micProcessing')
    const rate = ctx.sampleRate
    const tracker = new Tracker(rate, detector)
    const pcm = new Float32Array(rate * limit)
    const date = new Date().toISOString()
    let length = 0
    input = ctx.createMediaStreamSource(stream)
    node = new AudioWorkletNode(ctx, 'capture', { channelCount: 1, channelCountMode: 'explicit', processorOptions: { capacity: pcm.length } })
    node.onprocessorerror = () => abort(new LocalizedError('workletError'))
    stream.getAudioTracks()[0].onended = () => abort(new LocalizedError('micDisconnected'))
    stream.getAudioTracks()[0].onmute = () => abort(new LocalizedError('micGap'))
    ctx.addEventListener('statechange', state)
    const watchdog = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => abort(new LocalizedError('micNoData')), 3000)
    }
    watchdog()
    node.port.onmessage = ({ data }) => {
      if (done) return
      try {
        if (data.type === 'gap') throw new LocalizedError('micGap')
        if (data.type === 'end') {
          close()
          if (!data.length) throw new LocalizedError('micEmpty')
          if (data.elapsed !== data.length || data.length > data.pcm.length || data.length < length)
            throw new LocalizedError('micGap')
          const recording = data.pcm.slice(0, data.length)
          // Recompute from the authoritative buffer, independently of preview delivery.
          complete({ ...clip(recording, rate, 'mic', detector), date })
          return
        }
        if (!stopping) watchdog()
        pcm.set(data.pcm, data.offset)
        length = data.offset + data.pcm.length
        tracker.update(pcm, length)
        update({ pcm: pcm.subarray(0, length), tracker, rate, date, source: 'mic' })
      } catch (e) {
        close()
        fail(e)
      }
    }
    input.connect(node).connect(ctx.destination)
    return stop
  } catch (e) {
    close()
    throw e
  }
}

export function wav({ pcm, rate }: Pick<Clip, 'pcm' | 'rate'>) {
  const buffer = new ArrayBuffer(44 + pcm.length * 2),
    view = new DataView(buffer)
  const str = (i: number, s: string) => [...s].forEach((c, j) => view.setUint8(i + j, c.charCodeAt(0)))
  const u32 = (i: number, v: number) => view.setUint32(i, v, true)
  const u16 = (i: number, v: number) => view.setUint16(i, v, true)
  str(0, 'RIFF')
  u32(4, buffer.byteLength - 8)
  str(8, 'WAVEfmt ')
  u32(16, 16)
  u16(20, 1)
  u16(22, 1)
  u32(24, rate)
  u32(28, rate * 2)
  u16(32, 2)
  u16(34, 16)
  str(36, 'data')
  u32(40, pcm.length * 2)
  pcm.forEach((v, i) => view.setInt16(44 + 2 * i, Math.round(Math.max(-1, Math.min(1, v)) * 32767), true))
  return buffer
}
