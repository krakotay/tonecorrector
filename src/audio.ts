import { limit, Tracker } from './analysis'
import WORKLET from './capture.worklet.js' with { type: 'text' }

export type Clip = {
  pcm: Float32Array
  rate: number
  source: 'demo' | 'mic' | 'file'
  tracker: Tracker
  date: string
}
export function clip(pcm: Float32Array, rate: number, source: Clip['source']): Clip {
  if (!pcm.length || pcm.length > rate * limit) throw Error('Нужна запись длительностью до ' + limit + ' с.')
  const tracker = new Tracker(rate)
  tracker.update(pcm, pcm.length)
  return { pcm, rate, source, tracker, date: new Date().toISOString() }
}
let registered = false
let context: AudioContext | undefined
export async function audio() {
  if (!context) context = new AudioContext()
  if (context.state !== 'running') await context.resume()
  if (context.state !== 'running') throw Error('AudioContext: ' + context.state)
  return context
}
export async function loadFile(file: File) {
  if (file.size > 32 * 1024 * 1024) throw Error('Файл больше 32 МБ.')
  const ctx = await audio()
  const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
  if (buffer.duration > limit) throw Error('Запись длиннее ' + limit + ' с.')
  const pcm = new Float32Array(buffer.length)
  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const channel = buffer.getChannelData(i)
    for (let j = 0; j < pcm.length; j++) pcm[j] += channel[j] / buffer.numberOfChannels
  }
  return clip(pcm, buffer.sampleRate, 'file')
}
export async function capture(
  update: (live: Clip) => void,
  complete: (c: Clip) => void,
  fail: (e: unknown) => void,
) {
  const localDocument = location.protocol === 'content:' || location.protocol === 'file:'
  const openOverHttps =
    'Для записи на телефоне откройте ToneLab по HTTPS в обычной вкладке браузера.'
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
    throw Error(
      localDocument
        ? 'Браузер не предоставляет доступ к микрофону при открытии этого файла. ' + openOverHttps
        : 'Микрофон недоступен для этой страницы. Откройте её по HTTPS или через localhost.',
    )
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
    const help = localDocument
      ? 'Браузер отклонил запрос микрофона для локального HTML. ' + openOverHttps
      : 'Проверьте разрешение на микрофон для сайта и для самого браузера в настройках телефона.'
    throw new DOMException(help + ' Ответ браузера: ' + error.message, error.name)
  }
  let ctx: AudioContext
  try {
    ctx = await pendingAudio
    if (!ctx.audioWorklet) throw Error('Этот браузер не поддерживает AudioWorklet.')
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
    if (ctx.state !== 'running') abort(Error('Запись прервана. AudioContext: ' + ctx.state))
  }
  const stop = () => {
    if (done || stopping) return
    stopping = true
    node!.port.postMessage('stop')
    window.clearTimeout(timer)
    timer = window.setTimeout(() => abort(Error('AudioWorklet не подтвердил остановку.')), 2000)
  }
  try {
    const settings = stream.getAudioTracks()[0].getSettings()
    if (settings.echoCancellation || settings.autoGainControl || settings.noiseSuppression)
      throw Error('Браузер включил обработку микрофона вопреки запросу.')
    const rate = ctx.sampleRate
    const tracker = new Tracker(rate)
    const pcm = new Float32Array(rate * limit)
    const date = new Date().toISOString()
    let length = 0
    input = ctx.createMediaStreamSource(stream)
    node = new AudioWorkletNode(ctx, 'capture', { channelCount: 1, channelCountMode: 'explicit' })
    node.onprocessorerror = () => abort(Error('Ошибка процессора AudioWorklet.'))
    stream.getAudioTracks()[0].onended = () => abort(Error('Микрофон отключён.'))
    ctx.addEventListener('statechange', state)
    const watchdog = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => abort(Error('Нет данных микрофона более 3 с.')), 3000)
    }
    watchdog()
    node.port.onmessage = ({ data }) => {
      if (done) return
      try {
        if (data === 'end') {
          close()
          if (!length) throw Error('Микрофон не передал данные.')
          complete({ pcm: pcm.slice(0, length), tracker, rate, date, source: 'mic' })
          return
        }
        if (!stopping) watchdog()
        const chunk = (data as Float32Array).subarray(0, pcm.length - length)
        pcm.set(chunk, length)
        length += chunk.length
        tracker.update(pcm, length)
        update({ pcm: pcm.subarray(0, length), tracker, rate, date, source: 'mic' })
        if (length === pcm.length) stop()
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
