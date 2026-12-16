import { describe, expect, test } from 'bun:test'
import { analyze, Tracker, segments } from '../src/analysis'
import { parse, compare } from '../src/reference'
import { demo } from '../src/demo'
import { wav, clip } from '../src/audio'
import { report } from '../src/report'

function synth(rate: number, hz: (x: number) => number, seconds = 0.6) {
  let phase = 0
  return Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => {
    const x = i / (rate * seconds)
    phase += (2 * Math.PI * hz(x)) / rate
    return 0.31 * Math.sin(Math.PI * x) ** 0.4 * (Math.sin(phase) + 0.44 * Math.sin(2 * phase))
  })
}
describe('Акустика без подсказки', () => {
  test('Различает четыре контура при 44,1 и 48 кГц', () => {
    for (const rate of [44100, 48000]) {
      const contours = [
        () => 198,
        (x: number) => 118 + x * 80,
        (x: number) => 100 + 72 * (2 * x - 1) ** 2,
        (x: number) => 206 - 99 * x,
      ]
      for (const [i, fn] of contours.entries()) {
        const { parts } = analyze(synth(rate, fn), rate, 'slow')
        expect(parts.map((p) => p.tone)).toEqual([([1, 2, 3, 4] as const)[i]])
      }
    }
  })
  test('Границы диапазона и отсутствие частоты вне него', () => {
    for (const freq of [50, 70, 100, 250, 450, 620]) {
      const { frames } = analyze(
        synth(48000, () => freq),
        48000,
        'slow',
      )
      if (freq < 65 || freq > 500) expect(frames[20].hz).toBeNull()
      else expect(Math.abs(frames[20].hz! - freq)).toBeLessThan(1)
    }
  })
  test('Поток совпадает с анализом целого файла', () => {
    const { pcm, rate } = demo(),
      tracker = new Tracker(rate)
    for (let i = 2048; i < pcm.length; i += 2048) tracker.update(pcm, i)
    tracker.update(pcm, pcm.length)
    expect(tracker.frames).toEqual(analyze(pcm, rate, 'slow').frames)
    expect(segments(tracker.frames, 'fast').map((s) => s.tone)).toEqual([1, 2, 3, 4])
  })
  test('Тишина, шум и длительное гудение не дают тонов', () => {
    let seed = 42
    const noise = Float32Array.from(
      { length: 48000 },
      () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.1,
    )
    for (const input of [noise, new Float32Array(48000), synth(48000, () => 180, 2)]) {
      expect(analyze(input, 48000, 'slow').parts.filter((s) => s.tone)).toHaveLength(0)
    }
  })
  test('Быстрый режим делит на коротких паузах', () => {
    const rate = 48000,
      pcm = new Float32Array(0.43 * rate)
    pcm.set(synth(rate, () => 196, 0.18))
    pcm.set(
      synth(rate, () => 196, 0.18),
      Math.round(0.195 * rate),
    )
    const { frames, parts } = analyze(pcm, rate, 'fast')
    expect(parts.map((p) => p.tone)).toEqual([1, 1])
    expect(segments(frames, 'slow')).toHaveLength(1)
  })
  test('WAV и лимит длительности', () => {
    const { pcm, rate } = demo(),
      view = new DataView(wav({ pcm, rate }))
    expect(view.getUint32(24, true)).toBe(rate)
    expect(view.getUint32(40, true)).toBe(pcm.length * 2)
    expect(() => clip(new Float32Array(61 * 8000), 8000, 'file')).toThrow()
  })
})
describe('Сверка', () => {
  test('Чтение и изменения тонов', () => {
    for (const text of ['你好', 'ni3hao3', 'nǐ hǎo', 'nǐhǎo'])
      expect(parse(text).map((t) => t.mark)).toEqual(['ní', 'hǎo'])
    expect(parse('Zhōngguó').map((t) => t.mark)).toEqual(['zhōng', 'guó'])
    expect(parse('你，好').map((t) => t.tone)).toEqual([3, 3])
    expect(parse('不是一个').map((t) => t.tone)).toEqual([2, 4, 2, 4])
    expect(parse('我很好')[0].ambiguous).toBe(true)
    expect(parse('nv3 lü4 ma5').map((t) => t.mark)).toEqual(['nǚ', 'lǜ', 'ma'])
    for (const text of ['abc', 'ni', 'ma7', 'nǐ4', '𠀀']) expect(() => parse(text)).toThrow()
  })
  test('Подсказка не меняет тон и F0', () => {
    const { pcm, rate } = demo(),
      c = clip(pcm, rate, 'demo')
    const s = segments(c.tracker.frames, 'slow')
    const raw = JSON.stringify(s)
    expect(compare(s[0], parse('ma2')[0]).kind).toBe('miss')
    expect(compare(s[0], parse('ma5')[0]).kind).toBe('info')
    const logs = ['ma1 ma2 ma3 ma4', 'ma4 ma3 ma2 ma1', '你好', ''].map((ref) =>
      report(c, 'slow', s, ref, parse(ref), ''),
    )
    expect(logs.every((v) => v.includes('tones=1 2 3 4'))).toBeTrue()
    expect(new Set(logs.map((v) => v.split('F0 Hz')[1])).size).toBe(1)
    expect(JSON.stringify(s)).toBe(raw)
  })
})
