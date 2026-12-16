import { applyRegister, hold, readRegister, separation } from '../src/register'
import { describe, expect, test } from 'bun:test'
import { analyze, Tracker, segments } from '../src/analysis'
import { align, parse, compare } from '../src/reference'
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
  test('Сильная вторая гармоника сохраняет основной тон, чистый высокий голос не понижается', () => {
    for (const rate of [22050, 44100, 48000]) {
      for (const fundamental of [0.2, 0]) {
        const pcm = Float32Array.from({ length: rate / 3 }, (_, i) => {
          const phase = (2 * Math.PI * 130 * i) / rate
          return 0.3 * (fundamental * Math.sin(phase) + Math.sin(2 * phase))
        })
        const { frames } = analyze(pcm, rate, 'slow')
        expect(frames[15].level).toBeGreaterThan(0)
        expect(Math.round(frames[15].hz!)).toBe(fundamental ? 130 : 260)
      }
    }
  })
  test('Новый слог после ровного участка и короткий спад после подъёма', () => {
    const riseFall = [120, 128, 134, 143, 147, 149, 151, 156, 156, 155, 153, 147, 139, 135]
    const frames = [...Array<number>(22).fill(115), ...riseFall].map((hz, i) => ({
      t: i / 100,
      hz,
      rms: 0.04,
      level: i < 22 ? 0.06 : 0.25,
      quality: 0.99,
    }))
    for (const mode of ['slow', 'fast'] as const) {
      const parts = segments(frames, mode)
      expect(parts.map((s) => s.tone)).toEqual([1, 4])
      expect(compare(parts[1], parse('re4')[0]).kind).toBe('info')
      expect(
        segments(
          frames.map((p) => ({ ...p, level: 0.06 })),
          mode,
        ),
      ).toHaveLength(1)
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
  test('Нейтральное чтение зависит от слова и явной разметки', () => {
    for (const word of ['谢谢', '謝謝', 'xièxie', 'xie4xie5', 'xie4xie0'])
      expect(parse(word).map((t) => t.mark)).toEqual(['xiè', 'xie'])
    expect(parse('谢谢谢谢你').map((t) => t.tone)).toEqual([4, 0, 4, 0, 3])
    expect(parse('天天 想想 朋友 妈妈').map((t) => t.tone)).toEqual([1, 1, 3, 0, 2, 0, 1, 0])
    expect(parse('xie4xie4').map((t) => t.tone)).toEqual([4, 4])
  })
  test('Сверка повторов и слабый звук без измеренной высоты', () => {
    const frames = Array.from({ length: 55 }, (_, i) => {
      const voiced = i < 20
      const hiss = i >= 24 && i < 32
      const weak = i >= 36 && i < 42
      return {
        t: i / 100,
        hz: voiced ? 210 - i * 6 : null,
        quality: voiced ? 0.96 : 0,
        level: voiced ? 0.3 : hiss ? 0.03 : weak ? 0.02 : 0,
        rms: voiced ? 0.1 : hiss ? 0.003 : weak ? 0.008 : 0,
      }
    })
    const targets = parse('谢谢')
    const parts = segments(frames, 'slow')
    expect(parts.map((s) => s.tone)).toEqual([4, 5])
    expect(parts[1].points).toHaveLength(0)
    expect(compare(parts[1], targets[1]).kind).toBe('info')
    expect(segments(frames.slice(0, 36), 'slow')).toHaveLength(1)
    const repeats = [...parts, ...parts.map((s) => ({ ...s, start: s.start + 2, end: s.end + 2 }))]
    expect(align(repeats, targets)).toEqual([...targets, ...targets])
    expect(align(repeats.slice(0, 3), targets)).toEqual(targets)
    for (let i = 36; i < 42; i++) {
      frames[i].hz = 125 - (i - 36) * 3
      frames[i].quality = 0.95
    }
    const measured = segments(frames, 'slow')
    expect(compare(measured[1], targets[1]).kind).toBe('match')
  })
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

describe('Калибровка', () => {
  test('Две секунды ровной высоты, пропуски и разница регистров', () => {
    const frames = Array.from({ length: 200 }, (_, i) => ({
      hz: 180 + (i % 3),
      t: i / 100,
      quality: 1,
      rms: 0.1,
    }))
    expect(hold(frames.slice(1)).complete).toBeFalse()
    expect(hold(frames).hz).toBe(181)
    expect(hold(frames).complete).toBeTrue()
    expect(hold(frames, 181 / separation).complete).toBeFalse()
    expect(hold(frames.map((f, i) => (i > 50 && i < 70 ? { ...f, hz: null } : f))).complete).toBeFalse()
    expect(hold(frames.map((f, i) => ({ ...f, hz: 120 + i }))).complete).toBeFalse()
    for (const text of ['{}', '{"version":1,"low":170,"high":180}', '{"version":1,"low":80,"high":501}'])
      expect(() => readRegister(text)).toThrow()
  })
  test('Низкий участок перед более высоким слогом зависит от регистра', () => {
    const pcm = new Float32Array(48000)
    pcm.set(synth(48000, () => 110, 0.3))
    pcm.set(
      synth(48000, () => 170, 0.3),
      24000,
    )
    const { parts } = analyze(pcm, 48000, 'slow')
    applyRegister(parts, { version: 1, low: 75, high: 150 })
    expect(parts[0].tone).toBe(1)
    applyRegister(parts, readRegister('{"version":1,"low":100,"high":200}'))
    expect(parts[0].tone).toBe(3)
    expect(compare(parts[0], parse('hen3')[0]).kind).toBe('info')
  })
})

test('Потеря F0 внутри гласной и настоящая пауза различаются без подсказки', () => {
  for (const tone of [3, 4] as const) {
    const frames = Array.from({ length: 44 }, (_, i) => ({
      t: i / 100, rms: 0.05, level: 0.1, quality: 0.93,
      hz: i < 20 ? (tone === 3 ? 115 - i : 155 - i) : i < 30 ? null : (tone === 3 ? 105 : 100),
    }))
    const parts = segments(frames, 'slow')
    expect(parts.map(s => s.tone)).toEqual([tone])
    expect(parts[0].interrupted).toBe(true)
    expect(parts[0].points.length).toBe(34)
    expect(compare(parts[0], parse('ma' + tone)[0]).kind).toBe('info')
    for (const f of frames) if (!f.hz) f.rms = f.level = 0
    expect(segments(frames, 'slow')).toHaveLength(2)
  }
})

test('Цифровая тишина внутри записи сохраняется с точным числом отсчётов', () => {
  const pcm = new Float32Array(48000)
  pcm.set(synth(48000, () => 180), 4800)
  pcm.fill(0, 16000, 16960)
  const c = clip(pcm, 48000, 'mic')
  expect(c.zeroRuns).toEqual([{ start: 16000 / 48000, samples: 960 }])
  expect(report(c, 'slow', [], '', [], '')).toContain('0.3333/960')
  expect(c.pcm.subarray(16000, 16960).every(v => v === 0)).toBe(true)
  expect(clip(new Float32Array(48000), 48000, 'mic').zeroRuns).toEqual([])
})

test('pYIN измеряет остаточные гармоники после ослабления основного тона', () => {
  const rate = 48000
  const pcm = Float32Array.from({ length: rate }, (_, i) => {
    const phase = 2 * Math.PI * 100 * i / rate
    if (i < rate * 0.3) return 0.16 * Math.sin(phase)
    if (i < rate * 0.44) return 0.012 * (Math.sin(10 * phase) + Math.sin(11 * phase))
    return 0
  })
  const { frames } = analyze(pcm, rate, 'slow')
  const recovered = frames.filter(f => f.recovered)
  expect(recovered.length).toBeGreaterThan(4)
  for (const f of recovered) expect(Math.abs(f.hz! - 100)).toBeLessThan(2)
  expect(frames.filter(f => f.t > 0.5).every(f => !f.hz)).toBe(true)
  const stream = new Tracker(rate)
  for (let i = 4800; i <= pcm.length; i += 4800) stream.update(pcm, i)
  expect(stream.frames).toEqual(frames)
})
