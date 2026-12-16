import { describeError, t } from './i18n'
import { capture } from './audio'
import type { Frame } from './analysis'
import { hold, readRegister, separation, type Register } from './register'

const key = 'tonelab.register.v1'
const el = (id: string) => document.getElementById(id)!
const dialog = el('calibration') as HTMLDialogElement
const canvas = el('calGraph') as HTMLCanvasElement
const progress = el('calProgress') as HTMLProgressElement
const file = el('calFile') as HTMLInputElement
const status = el('calStatus')
const hz = (v?: number) => (v ? Math.round(v) + ' ' + t('hz') : '—')

function draw(frames: Frame[], high?: number) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  const ctx = canvas.getContext('2d')!
  canvas.width = w * devicePixelRatio
  canvas.height = h * devicePixelRatio
  ctx.scale(devicePixelRatio, devicePixelRatio)
  const y = (v: number) => 10 + ((h - 24) * Math.log(500 / v)) / Math.log(500 / 65)
  if (high) {
    ctx.fillStyle = '#e6f8f4'
    ctx.fillRect(33, y(high / separation), w - 33, y(65) - y(high / separation))
  }
  ctx.font = '12px Inter, sans-serif'
  for (const v of [65, 100, 150, 220, 330, 500]) {
    ctx.fillStyle = '#656982'
    ctx.fillText(String(v), 2, y(v) + 4)
    ctx.fillStyle = '#d9dbe6'
    ctx.fillRect(33, y(v), w - 33, 1)
  }
  ctx.beginPath()
  let connected = false
  const tail = frames.slice(-300)
  for (const [i, f] of tail.entries()) {
    if (!f.hz) {
      connected = false
      continue
    }
    const x = 34 + ((w - 38) * (300 - tail.length + i)) / 300
    if (connected) ctx.lineTo(x, y(f.hz))
    else ctx.moveTo(x, y(f.hz))
    connected = true
  }
  ctx.strokeStyle = high ? '#087968' : '#694ee9'
  ctx.lineWidth = 2.5
  ctx.stroke()
}

export function calibration(changed: () => void, record: () => void) {
  let profile: Register | undefined
  let prompted = false,
    beforeRecording = false,
    generation = 0
  let stop: (() => void) | undefined
  try {
    const saved = localStorage.getItem(key)
    if (saved) profile = readRegister(saved)
  } catch {
    /* Storage may be unavailable in a local document. */
  }

  function idle(message = t('calStorage')) {
    el('calLive').hidden = true
    el('calIntro').hidden = false
    el('calFiles').hidden = false
    el('calStart').hidden = false
    el('calStart').textContent = profile ? t('measureAgain') : t('startCalibration')
    el('calSkip').textContent = beforeRecording ? (profile ? t('toRecording') : t('skip')) : t('done')
    el('calReset').hidden = el('calSave').hidden = !profile
    el('calHigh').textContent = hz(profile?.high)
    el('calLow').textContent = hz(profile?.low)
    el('calibrate').title = profile ? hz(profile.low) + ' – ' + hz(profile.high) : t('measureRange')
    status.textContent = message
  }
  function save(value?: Register) {
    profile = value
    let message = value ? t('rangeSaved') : t('calReset')
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value))
      else localStorage.removeItem(key)
    } catch {
      message = t('storageUnavailable')
    }
    idle(message)
    changed()
  }
  function cancel() {
    generation++
    stop?.()
    stop = undefined
  }
  function open(first = false) {
    prompted = true
    beforeRecording = first
    idle()
    dialog.showModal()
  }
  dialog.oncancel = cancel
  el('calClose').onclick = () => {
    cancel()
    dialog.close()
  }
  el('calSkip').onclick = () => {
    if (!el('calLive').hidden) {
      cancel()
      idle()
      return
    }
    cancel()
    dialog.close()
    if (beforeRecording) record()
  }
  el('calStart').onclick = async () => {
    const token = ++generation
    let high: number | undefined
    let start = 0,
      last = -100
    let result: Register | undefined
    el('calHigh').textContent = el('calLow').textContent = el('calHz').textContent = '—'
    el('calIntro').hidden = el('calStart').hidden = el('calFiles').hidden = true
    el('calLive').hidden = false
    el('calStep').textContent = t('highStep')
    el('calSkip').textContent = t('cancel')
    status.textContent = t('connectingMic')
    progress.value = 0
    draw([])
    const failed = (e: unknown) => {
      if (generation === token) {
        stop = undefined
        idle(describeError(e))
      }
    }
    try {
      const finish = await capture(
        (c) => {
          if (token !== generation || result) return
          const frames = c.tracker.frames
          if (frames.length - last < 5 || frames.length <= start) return
          last = frames.length
          const recent = frames.slice(Math.max(start, frames.length - 300))
          const now = recent.at(-1)?.hz
          const ceiling = high ? high / separation : 500
          const sample = hold(recent, ceiling)
          draw(recent, high)
          el('calHz').textContent = hz(now ?? undefined)
          progress.value = sample.seconds
          status.textContent = !now
            ? t('holdAh')
            : now > ceiling
              ? t('lowerToGreen')
              : t('holdPitch', sample.seconds.toFixed(1))
          if (!sample.complete) return
          if (!high) {
            if (sample.hz < 65 * separation) {
              status.textContent = t('startHigher')
              return
            }
            high = sample.hz
            el('calHigh').textContent = hz(high)
            el('calStep').textContent = t('lowStep')
            start = frames.length
            progress.value = 0
            draw([], high)
            status.textContent = t('lowerToGreen')
          } else {
            result = { version: 1, high, low: sample.hz }
            stop?.()
          }
        },
        () => {
          if (token !== generation) return
          stop = undefined
          if (result) save(result)
          else idle(t('calTimeout'))
        },
        failed,
        'pYIN',
        true,
      )
      if (token !== generation) finish()
      else stop = finish
    } catch (e) {
      failed(e)
    }
  }
  el('calReset').onclick = () => {
    cancel()
    save()
  }
  el('calSave').onclick = () => {
    if (!profile) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' }))
    a.download = 'ToneLab-register.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 3000)
  }
  el('calLoad').onclick = () => file.click()
  file.onchange = async () => {
    const selected = file.files?.[0]
    file.value = ''
    if (!selected) return
    const token = ++generation
    try {
      if (selected.size > 4096) {
        status.textContent = t('invalidCalFile')
        return
      }
      const value = readRegister(await selected.text())
      if (token === generation && dialog.open) save(value)
    } catch {
      if (token === generation)
        status.textContent = t('invalidCalFile')
    }
  }
  idle()
  return {
    open,
    refresh: () => {
      if (!dialog.open) idle()
    },
    get profile() {
      return profile
    },
    get needed() {
      return !profile && !prompted
    },
  }
}
