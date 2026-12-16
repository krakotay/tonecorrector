import { t as translate } from './i18n'
import type { Register } from './register'
import type { Clip } from './audio'
import type { Segment } from './analysis'
export const colors = ['#858ca5', '#7251f3', '#0bb397', '#f39824', '#f45270', '#287cc2']
export const tints = ['#f0f1f8', '#f0ecff', '#e1f9f3', '#fff3df', '#ffe9ef', '#e4f2ff']
const hzLabel = (hz: number) => Math.round(hz) + ' ' + translate('hz')
const grid = '#e3e5ee'
export const extent = (clip: Clip) => clip.pcm.length / clip.rate

export function chart(box: HTMLElement) {
  const canvas = box.querySelector('canvas')!
  const ctx = canvas.getContext('2d')!
  const cursor = box.querySelector<HTMLElement>('#cursor')!
  const tip = box.querySelector<HTMLElement>('#tip')!
  let left = 0,
    width = 0,
    start = 0,
    end = 0
  let current: Clip | undefined
  const x = (t: number) => left + (width * (t - start)) / (end - start)
  const time = (e: MouseEvent) =>
    start +
    Math.min(1, Math.max(0, (e.clientX - box.getBoundingClientRect().left - left) / width)) * (end - start)
  box.onpointermove = (e) => {
    if (!current || e.pointerType === 'touch') return
    const t = time(e)
    const hz = current.tracker.frames[Math.round((t - current.tracker.frames[0]?.t) * 100)]?.hz
    tip.textContent = translate('seconds', t.toFixed(2)) + ' · ' + (hz ? hzLabel(hz) : translate('noPitch'))
    tip.hidden = false
    tip.style.left = Math.max(0, Math.min(x(t) + 7, box.clientWidth - tip.offsetWidth)) + 'px'
    tip.style.top = Math.max(0, e.clientY - box.getBoundingClientRect().top - 35) + 'px'
  }
  box.onpointerleave = () => (tip.hidden = true)
  function move(t?: number) {
    cursor.hidden = t === undefined || t < start || t > end
    if (t !== undefined) cursor.style.left = x(t) + 'px'
  }
  function draw(c: Clip, parts: Segment[], live = false, focus?: Segment, profile?: Register) {
    current = c
    const w = box.clientWidth,
      h = box.clientHeight,
      dpr = devicePixelRatio
    if (!w || !h) return
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.scale(dpr, dpr)
    const small = w < 470
    left = small ? 29 : 41
    width = w - left - (small ? 10 : 17)
    end = live ? Math.max(extent(c), 4) : extent(c)
    start = live ? Math.max(0, end - 6) : 0
    if (focus) {
      start = Math.max(0, focus.start - 0.08)
      end = Math.min(end, focus.end + 0.08)
    }
    const visible = focus ? [focus] : parts.filter((s) => s.end >= start)
    const points = visible.flatMap((s) => s.points).filter((p) => p.t >= start)
    const low = Math.min(profile?.low ?? 500, points.length ? Math.min(...points.map((p) => p.hz)) : 100)
    const high = Math.max(profile?.high ?? 65, points.length ? Math.max(...points.map((p) => p.hz)) : 250)
    const step = [20, 25, 40, 50, 75, 100, 150, 200].find((v) => v * 3 >= high - low + 16)!
    const min = Math.max(0, Math.floor((low + high - 3 * step) / 2 / 10) * 10)
    const max = min + 3 * step
    const top = small ? 35 : 43,
      bottom = h - (small ? 67 : 82)
    const y = (hz: number) => bottom - ((hz - min) * (bottom - top)) / (max - min)
    const line = (x1: number, y1: number, x2: number, y2: number, color: string, size = 1) => {
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.lineWidth = size
      ctx.strokeStyle = color
      ctx.stroke()
    }
    const label = (s: string, l: number, t: number, color = '#888ea2', size = 11, weight = 500) => {
      ctx.fillStyle = color
      ctx.font = weight + ' ' + size + 'px Inter, sans-serif'
      ctx.textBaseline = 'middle'
      ctx.fillText(s, l, t)
    }
    ctx.textAlign = 'right'
    label(translate('hz'), left - 8, 14)
    for (let i = 0; i < 4; i++) {
      const hz = min + i * step
      label(String(hz), left - 8, y(hz))
      ctx.setLineDash([4, 4])
      line(left, y(hz), left + width, y(hz), grid)
      ctx.setLineDash([])
    }
    ctx.textAlign = 'center'
    if (profile) {
      ctx.setLineDash([6, 4])
      line(left, y(profile.high), left + width, y(profile.high), '#9480ed', 1.5)
      line(left, y(profile.low), left + width, y(profile.low), '#36ac9c', 1.5)
      ctx.setLineDash([])
    }
    const waveMid = (bottom + h - 18) / 2
    const tick = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 15].find(
      (d) => (end - start) / d <= (small ? 5 : 9),
    )!
    for (let t = Math.ceil(start / tick) * tick; t <= end + 0.0001; t += tick) {
      ctx.setLineDash([3, 5])
      line(x(t), top, x(t), bottom, '#eceef5')
      ctx.setLineDash([])
      label(translate('seconds', Number(t.toFixed(2))), x(t), h - 7, undefined, small ? 10 : 11)
    }
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    let previousLabel = -Infinity
    for (const s of visible) {
      const index = s.tone ?? 0,
        color = colors[index]
      const middle = x((s.start + s.end) / 2)
      const length = small ? 44 : 62
      if (
        middle > previousLabel + length + 4 &&
        middle > left + length / 2 - 5 &&
        middle < w - length / 2 + 2
      ) {
        ctx.fillStyle = tints[index]
        ctx.beginPath()
        ctx.roundRect(middle - length / 2, 1, length, small ? 22 : 25, 7)
        ctx.fill()
        label(
          index ? translate(s.reason ? 'uncertainTone' : 'tone', index) : '?',
          middle,
          small ? 12 : 14,
          color,
          small ? 11 : 12,
          600,
        )
        previousLabel = middle
      }
      const gradient = ctx.createLinearGradient(0, top, 0, bottom)
      gradient.addColorStop(0, color + '2b')
      gradient.addColorStop(1, color + '02')
      const points = s.points.filter((p) => p.t >= start)
      for (let i = 0; i < points.length;) {
        let j = i
        while (j + 1 < points.length && points[j + 1].t - points[j].t < 0.015) j++
        const path = new Path2D()
        path.moveTo(x(points[i].t), y(points[i].hz))
        for (let k = i + 1; k <= j; k++) path.lineTo(x(points[k].t), y(points[k].hz))
        ctx.strokeStyle = color
        ctx.lineWidth = small ? 2.6 : 3.3
        ctx.stroke(path)
        path.lineTo(x(points[j].t), bottom)
        path.lineTo(x(points[i].t), bottom)
        ctx.fillStyle = gradient
        ctx.fill(path)
        if (x(s.end) - x(s.start) > 28)
          for (const k of [i, j]) {
            ctx.beginPath()
            ctx.arc(x(points[k].t), y(points[k].hz), small ? 2.4 : 3.4, 0, Math.PI * 2)
            ctx.lineWidth = 2
            ctx.strokeStyle = color
            ctx.fillStyle = 'white'
            ctx.fill()
            ctx.stroke()
          }
        i = j + 1
      }
    }
    line(left, waveMid, left + width, waveMid, '#d7dae7')
    const bars = Math.floor(width / (small ? 2.5 : 3))
    const heights: number[] = []
    for (let i = 0; i < bars; i++) {
      const a = Math.floor((start + (i * (end - start)) / bars) * c.rate)
      const b = Math.min(c.pcm.length, Math.floor((start + ((i + 1) * (end - start)) / bars) * c.rate))
      let peak = 0
      for (let j = a; j < b; j++) peak = Math.max(peak, Math.abs(c.pcm[j]))
      heights.push(peak)
    }
    const scale = (small ? 15 : 21) / Math.max(0.001, ...heights)
    let k = 0
    heights.forEach((v, i) => {
      const t = start + ((i + 0.5) * (end - start)) / bars
      while (k < visible.length && t > visible[k].end + 0.01) k++
      const color = visible[k] && t >= visible[k].start - 0.015 ? colors[visible[k].tone ?? 0] : '#b5baca'
      if (v * scale > 0.2)
        line(x(t), waveMid - v * scale, x(t), waveMid + v * scale, color + 'bf', small ? 1.5 : 1.9)
    })
  }
  return { draw, move, time }
}
