import { hop, type Frame, type Segment } from './analysis'

export type Register = { version: 1; low: number; high: number }
export const separation = 2 ** (4 / 12)

export function readRegister(text: string): Register {
  const data = JSON.parse(text)
  if (
    data?.version !== 1 ||
    !Number.isFinite(data.low) ||
    !Number.isFinite(data.high) ||
    data.low < 65 ||
    data.high > 500 ||
    data.high < data.low * separation
  )
    throw Error('Нужен профиль ToneLab с двумя частотами от 65 до 500 Гц и разницей от четырёх полутонов.')
  return { version: 1, low: data.low, high: data.high }
}

// Keep the longest recent steady run, allowing brief losses of periodicity.
export function hold(frames: Frame[], ceiling = 500) {
  const required = Math.round(2 / hop)
  const recent = frames.slice(-required)
  const values: number[] = []
  let span = 0
  let missing = 0
  let sum = 0
  for (let i = recent.length - 1; i >= 0; i--) {
    const { hz, quality } = recent[i]
    if (!hz || quality < 0.8) {
      if (++missing > 5) break
      continue
    }
    missing = 0
    if (hz > ceiling || (values.length && Math.abs(12 * Math.log2(hz / (sum / values.length))) > 1.5)) break
    span = recent.length - i
    values.push(hz)
    sum += hz
  }
  values.sort((a, b) => a - b)
  return {
    hz: values[Math.floor(values.length / 2)],
    seconds: Math.min(span, values.length / 0.95) * hop,
    complete: span === required && values.length >= required * 0.95,
  }
}

export function applyRegister(parts: Segment[], profile: Register) {
  const lower = profile.low * (profile.high / profile.low) ** 0.33
  for (const [i, s] of parts.entries()) {
    if (s.first === null || s.tone !== 1 || s.reason || s.top > lower) continue
    const next = parts[i + 1]
    if (
      next &&
      next.first !== null &&
      next.start - s.end < 0.6 &&
      next.top > s.top * 1.15 &&
      s.end - s.start >= 0.12 &&
      s.delta <= 0.5
    ) {
      s.tone = 3
      s.shortThird = true
      s.reason = 'Низкий регистр перед более высоким слогом. Вероятен сокращённый третий тон'
    } else {
      s.reason = 'Ровный участок в нижней части вашего диапазона. Проверьте высоту первого тона'
    }
  }
}
