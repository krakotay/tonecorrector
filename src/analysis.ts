import { Pyin, harmonicPeak } from './pyin'
export type Detector = 'pYIN' | 'YIN' | 'FCPE'
import { LocalizedError } from './i18n'

// The acoustic path has no text input or dictionary dependencies.
export type Mode = 'slow' | 'fast'
type SegmentReason =
  | 'tooFewFrames' | 'unclearBoundaries' | 'octaveJump' | 'manyGaps' | 'unclearShape'
  | 'pitchGap' | 'shortFall' | 'riseThenFlat' | 'riseBeforeFall' | 'possibleNeutral'
  | 'possibleShortThird' | 'flatLow'

export type Tone = 1 | 2 | 3 | 4 | 5
export type Frame = { t: number; hz: number | null; rms: number; level?: number; recovered?: boolean; quality: number }
export type Voice = Frame & { hz: number }
type Pitched = {
  start: number
  end: number
  points: Voice[]
  shortThird?: boolean
  tone: Tone | null
  reason: SegmentReason | ''
  interrupted: boolean
  first: number
  last: number
  bottom: number
  top: number
  delta: number
  quality: number
}
export type Segment =
  | Pitched
  | {
      start: number
      end: number
      tone: 5
      points: []
      first: null
      interrupted: false
      reason: SegmentReason | ''
    }
export const hop = 0.01
export const limit = 60
export const settings = {
  slow: { gap: 7, min: 11, side: 13, valley: 0.28 },
  fast: { gap: 3, min: 6, side: 7, valley: 0.52 },
}

function quantile(values: number[], p: number) {
  return values.slice().sort((a, b) => a - b)[Math.round((values.length - 1) * p)]
}
const st = (to: number, from: number) => 12 * Math.log2(to / from)

// Second-order Butterworth section, applied continuously before decimation.
// This attenuates rumble and vowel formants that can mask the pitch period.
function section(rate: number, cutoff: number, high = false) {
  const w = (2 * Math.PI * cutoff) / rate
  const cos = Math.cos(w),
    norm = 1 + Math.sin(w) / Math.SQRT2
  const a1 = (-2 * cos) / norm,
    a2 = (2 - norm) / norm
  const b = (1 + (high ? cos : -cos)) / (2 * norm),
    b1 = (high ? -2 : 2) * b
  let z1 = 0,
    z2 = 0
  return (v: number) => {
    const y = b * v + z1
    z1 = b1 * v - a1 * y + z2
    z2 = b * v - a2 * y
    return y
  }
}

// YIN difference function and cumulative mean normalization. Check the double
// period when a strong harmonic gives a shallow first minimum.
export class Tracker {
  private cursor = 0
  private count = 0
  private readonly filter: (v: number) => number
  private readonly ring: Float32Array
  private readonly lag: number
  private readonly stride: number
  private readonly rate: number
  private readonly window: Float32Array
  private readonly diff: Float32Array
  readonly frames: Frame[] = []
  private readonly pyin?: Pyin
  private envelope = 0.035
  private readonly peaks = new Map<number, ReturnType<typeof harmonicPeak>>()
  constructor(readonly sampleRate: number, readonly detector: Detector = 'pYIN') {
    if (detector === 'pYIN') this.pyin = new Pyin()
    if (sampleRate < 8000 || sampleRate > 192000) throw new LocalizedError('unsupportedRate')
    this.stride = Math.max(1, Math.floor(sampleRate / 12000))
    this.rate = sampleRate / this.stride
    this.lag = Math.ceil(this.rate / 65)
    this.window = new Float32Array(Math.round(this.rate * 0.021) + this.lag + 1)
    const hp = section(sampleRate, 65, true),
      cutoff = this.pyin ? 500 : 320,
      lp1 = section(sampleRate, cutoff),
      lp2 = section(sampleRate, cutoff)
    this.filter = (v) => lp2(lp1(hp(v)))
    this.ring = new Float32Array(this.window.length * this.stride)
    this.diff = new Float32Array(this.lag + 2)
  }
  // Pass the same growing PCM buffer for live analysis and for finalization.
  update(pcm: Float32Array, length: number) {
    const { window: w, stride, sampleRate } = this
    const width = w.length * stride
    while (this.count < length) {
      this.ring[this.count % width] = this.filter(pcm[this.count])
      this.count++
      if (this.count < this.cursor + width) continue
      let sum = 0
      for (let i = 0, j = this.cursor; i < w.length; i++) {
        let v = 0
        for (let k = 0; k < stride; k++) v += this.ring[j++ % width]
        w[i] = v / stride
        sum += w[i] * w[i]
      }
      const rms = Math.sqrt(sum / w.length)
      const t = (this.cursor + width / 2) / sampleRate
      // Full-band energy retains vowel onsets even when F0 weakens.
      const half = Math.round(sampleRate * hop)
      const center = this.cursor + Math.floor(width / 2)
      let energy = 0
      for (let i = center - half; i < center + half; i++) energy += pcm[i] ** 2
      const level = Math.sqrt(energy / (2 * half))
      // Scale only the detection gates. Leave the PCM and measured levels untouched.
      this.envelope = Math.max(level, this.envelope * 0.999)
      const scale = this.pyin ? Math.min(4, Math.max(0.35, this.envelope / 0.09)) : 1
      let pitch = this.detector !== 'FCPE' && rms >= 0.002 * scale ? this.pitch() : null
      const previous = this.frames.at(-1)?.hz
      const earlier = this.frames.at(-2)?.hz
      if (this.detector === 'YIN' && !pitch && previous && earlier && previous < earlier && rms >= 0.002) {
        // A rapid fall can lose periodicity over 21 ms. Require continuity
        // with the measured descent before accepting a shorter window.
        const short = this.pitch(Math.round(this.rate * 0.012))
        if (short && short.hz < previous && st(previous, short.hz) < 3) pitch = short
      }
      this.frames.push({ t, rms, level, hz: pitch ? pitch.hz : null, quality: pitch ? pitch.quality : 0 })
      this.pyin?.update(this.frames, rms >= 0.002 * scale && level >= 0.005 * scale ? this.diff : null, this.rate)
      if (this.pyin) this.recover(pcm, this.frames.length - 9)
      this.cursor = Math.round(this.frames.length * hop * sampleRate)
    }
  }
  // Only inspect frames that have left the Viterbi lookahead. Require a
  // nearby pYIN anchor and several consistent period estimates.
  private recover(pcm: Float32Array, i: number) {
    const f = this.frames[i]
    if (!f || f.hz || level(f) < Math.max(0.002, 0.05 * this.envelope) || this.frames.slice(i + 1, i + 7).some(p => p.hz)) return
    const anchor = this.frames.slice(Math.max(0, i - 16), i).reverse()
      .find(p => !p.recovered && p.hz && p.quality >= 0.75)
    if (!anchor?.hz) return
    const peak = (k: number) => {
      const frame = this.frames[k]
      if (!frame || level(frame) < 0.002) return
      if (!this.peaks.has(k))
        this.peaks.set(k, harmonicPeak(pcm, Math.floor(frame.t * this.sampleRate), this.sampleRate))
      return this.peaks.get(k)
    }
    const candidate = peak(i)
    if (!candidate || Math.abs(st(candidate.hz, anchor.hz)) > 9) return
    let support = 0, adjacent = false
    for (let j = i - 4; j <= i + 4; j++) {
      const other = peak(j)
      if (other && Math.abs(st(candidate.hz, other.hz)) < 1.5) {
        support++
        if (Math.abs(j - i) === 1) adjacent = true
      }
    }
    if (adjacent && support >= 4) Object.assign(f, candidate, { recovered: true })
  }
  private pitch(n = this.window.length - this.lag - 1) {
    const { window: w, lag, diff: d, rate } = this
    let first: { hz: number; quality: number } | null = null
    let total = 0
    d[0] = 1
    for (let i = 1; i <= lag + 1; i++) {
      if (first && i > (2.15 * rate) / first.hz + 1) break
      let sum = 0
      for (let j = 0; j < n; j++) {
        const a = w[j] - w[j + i]
        sum += a * a
      }
      total += sum
      d[i] = total > 0 ? (i * sum) / total : 1
      if (this.pyin) continue
      const k = i - 1
      if (k < 2 || d[k] >= 0.26 || d[k] > d[k - 1] || d[k] >= d[i]) continue
      const shift = (0.5 * (d[k - 1] - d[i])) / (d[k - 1] + d[i] - 2 * d[k])
      const hz = rate / (k + shift)
      if (hz < 65 || hz > 500) return first
      const candidate = { hz, quality: 1 - d[k] }
      if (!first) {
        if (hz < 130 || candidate.quality > 0.94) return candidate
        first = candidate
      } else if (Math.abs(st(first.hz, hz) - 12) < 1 && candidate.quality > first.quality + 0.06) {
        return candidate
      }
    }
    return first
  }
}

export function classify(points: Voice[], mode: Mode): Pitched {
  const hz = points.map((p) => p.hz)
  const n = hz.length
  const side = Math.max(2, Math.round(n * 0.2))
  const first = quantile(hz.slice(0, side), 0.5)
  const last = quantile(hz.slice(-side), 0.5)
  const bottom = quantile(hz, 0.08),
    top = quantile(hz, 0.92)
  const delta = st(last, first),
    span = st(top, bottom)
  const pos = hz.indexOf(Math.min(...hz)) / (n - 1)
  const quality = quantile(
    points.map((p) => p.quality),
    0.5,
  )
  const start = points[0].t,
    end = points[n - 1].t
  const interrupted = points.some((p, i) => i > 0 && p.t - points[i - 1].t > 0.08)
  const crest = hz.indexOf(Math.max(...hz))
  const peakAt = crest / (n - 1)
  const tail = hz.slice(Math.floor(0.4 * n))
  const plateau = st(quantile(tail, 0.9), quantile(tail, 0.1))
  // A voiced consonant may rise into the vowel. Measure the fall from
  // a sustained crest near the loud part, before averaging the endpoints.
  const fall = st(top, hz[n - 1])
  const fallingVowel =
    crest >= 2 &&
    crest <= n - 5 &&
    level(points[crest]) >= 0.45 * Math.max(...points.map(level)) &&
    fall > 2.4 &&
    st(top, hz[n - 3]) > 0.9 &&
    hz.slice(-4).every((v, i) => v <= hz[n - 5 + i] * 1.01)
  let reason: Segment['reason'] = '',
    tone: Tone | null = null
  if (n < settings[mode].min) reason = 'tooFewFrames'
  else if (end - start > (mode === 'slow' ? 1.6 : 0.85)) reason = 'unclearBoundaries'
  else if (hz.some((h, i) => i && Math.abs(st(h, hz[i - 1])) > 5))
    reason = 'octaveJump'
  else if ((n * hop) / (end - start + hop) < (interrupted ? 0.52 : 0.7)) reason = 'manyGaps'
  else if (pos > 0.15 && pos < 0.85 && st(first, bottom) > 1.65 && st(last, bottom) > 1.65) tone = 3
  else if (fallingVowel) tone = 4
  else if (peakAt > 0.18 && peakAt < 0.8 && st(top, last) > 4 && st(top, quantile(hz.slice(-side), 0.25)) > 5)
    tone = 4
  else if (
    (span < 1.7 && Math.abs(delta) < 1.3) ||
    (n >= 16 && delta > 0 && plateau < 1.1 && st(top, last) < 1.25 && st(top, quantile(tail, 0.5)) < 0.8)
  )
    tone = 1
  else if (delta > 1.8 && st(top, last) < 1.4 && st(first, bottom) < 1.65) tone = 2
  else if (delta < -1.8 && st(top, first) < 1.4 && st(last, bottom) < 1.65) tone = 4
  else reason = 'unclearShape'
  if (tone && interrupted) reason = 'pitchGap'
  else if (tone === 4 && fallingVowel && fall < 4) reason = 'shortFall'
  else if (tone === 1 && delta > 1.8) reason = 'riseThenFlat'
  else if (tone === 4 && st(top, first) > 2) reason = 'riseBeforeFall'
  return { start, end, points, interrupted, first, last, bottom, top, delta, quality, tone, reason }
}

const level = (p: Frame) => p.level ?? p.rms

// A connected syllable can start without a pause. Look for an abrupt
// increase in energy and pitch after a sustained, stable vowel.
function newOnset(run: Voice[], i: number) {
  const base = run[i - 1]
  if (level(run[i]) < 1.15 * level(base)) return false
  const before = run.slice(i - 15, i)
  const after = run.slice(i, i + 6)
  return (
    Math.max(...after.map(level)) > 3 * Math.max(...before.map(level)) &&
    st(after[5].hz, base.hz) > 3 &&
    before.every((p) => Math.abs(st(p.hz, base.hz)) < 1.6)
  )
}

// Short gaps may occur inside a creaky vowel. Keep missing frames missing.
function divide(run: Voice[], mode: Mode) {
  const { side, valley, min } = settings[mode]
  const cuts = [0]
  for (let i = min; i <= run.length - min; i++) {
    const sinceCut = i - cuts[cuts.length - 1]
    if (sinceCut >= 16 && newOnset(run, i)) {
      cuts.push(i)
      continue
    }
    if (sinceCut < side || run.length - i < side) continue
    const before = run.slice(i - side, i),
      after = run.slice(i, i + side)
    const v = run[i].rms
    const peak = (a: Voice[]) => Math.max(...a.map((p) => p.rms))
    const dip = v < run[i - 1].rms && v <= run[i + 1].rms && v < valley * Math.min(peak(before), peak(after))
    const reset =
      mode === 'fast' &&
      Math.abs(st(run[i].hz, run[i - 1].hz)) > 3.5 &&
      Math.abs(st(run[i].hz, run[i - 1].hz)) < 9 &&
      v < 0.85 * Math.min(peak(before), peak(after))
    if (dip || reset) cuts.push(i)
  }
  return cuts.map((start, i) => classify(run.slice(start, cuts[i + 1]), mode))
}

export function segments(frames: Frame[], mode: Mode): Segment[] {
  const runs: Voice[][] = []
  let previous = -Infinity
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i]
    if (f.hz === null) continue
    // Reject weak echoes and residual pitch in the aspiration between vowels.
    if (!f.recovered && f.quality < 0.95) {
      let localPeak = 0
      for (let j = Math.max(0, i - 12); j <= Math.min(frames.length - 1, i + 12); j++)
        localPeak = Math.max(localPeak, level(frames[j]))
      if (level(f) < localPeak * 0.16) continue
    }
    const prev = frames[previous]
    const reset =
      prev?.hz && i - previous > 1 && level(f) > 2 * level(prev) && Math.abs(st(f.hz, prev.hz)) > 3.5
    if (reset || i - previous > settings[mode].gap) runs.push([])
    const a = frames[i - 1]?.hz,
      b = frames[i + 1]?.hz
    const hz = a && b ? quantile([a, f.hz, b], 0.5) : f.hz
    runs[runs.length - 1].push({ ...f, hz })
    previous = i
  }
  // Reject short, isolated frequency jumps at an edge. Keep the original
  // estimates for inspection in the diagnostic track.
  const groups = runs
    .map((run) => {
      let a = 0,
        b = run.length
      const broken = (i: number) => Math.abs(st(run[i].hz, run[i - 1].hz)) > 5
      for (let i = 1; i <= 2 && i < run.length - 2; i++) {
        if (broken(i)) a = i
        if (broken(run.length - i)) b = run.length - i
      }
      return run.slice(a, b)
    })
    .filter((r) => r.length >= 3)
    .flatMap((r) => divide(r, mode))
  if (mode === 'fast') return neutralTones(groups, frames)
  const result: Pitched[] = []
  for (const s of groups) {
    const prev = result.at(-1)
    // A continuous vowel can lose periodicity without an acoustic pause.
    // Keep only measured points. A contour inferred across the gap is
    // always reported as uncertain, never as a successful match.
    if (prev && !prev.interrupted && !s.interrupted && prev.points.length >= settings.slow.min &&
        s.start - prev.end > 0.08 && s.start - prev.end <= 0.16 && s.end - prev.start < 0.85) {
      const gap = frames.slice(Math.round((prev.end - frames[0].t) / hop) + 1,
        Math.round((s.start - frames[0].t) / hop))
      const floor = 0.12 * Math.min(quantile(prev.points.map(level), 0.5), quantile(s.points.map(level), 0.5))
      const recovery = st(s.last, prev.last)
      const dip = prev.delta < -2 && recovery > 0.8 && recovery < 5 && s.delta > -1
      const edge = prev.points.at(-1)!.hz
      const drop = st(edge, s.first)
      const fall = s.points.length >= 4 && drop > 2 && drop < 9 && s.delta < 1 &&
        st(prev.top, edge) > 0.75 && edge < prev.points.at(-3)!.hz && st(prev.top, prev.first) < 2
      if ((dip || fall) && gap.length && gap.every(f => level(f) >= floor)) {
        const merged = classify([...prev.points, ...s.points], mode)
        result[result.length - 1] = { ...merged, tone: dip ? 3 : 4, interrupted: true, reason: 'pitchGap' }
        continue
      }
    }
    // Creaky voice can suppress periodicity near the bottom of T3.
    // Only group a descent and recovery if energy persists through the gap.
    if (
      prev &&
      !prev.interrupted &&
      s.start - prev.end <= 0.3 &&
      s.start - prev.end > 0.08 &&
      prev.delta < -1.5 &&
      s.delta > 1 &&
      s.end - prev.start < 1.1 &&
      frames.slice(Math.round(prev.end / hop), Math.floor(s.start / hop) - 1).every((f) => f.rms > 0.002)
    ) {
      const merged = classify([...prev.points, ...s.points], mode)
      if (merged.tone === 3) {
        result[result.length - 1] = merged
        continue
      }
    }
    result.push(s)
  }
  return neutralTones(result, frames)
}

// A reduced vowel may be too weak for YIN. Look for a new short burst
// after consonant noise and a minimum in both bands. Never invent F0.
function weakVowel(frames: Frame[], prev: Pitched, until: number): Segment | undefined {
  const offset = Math.round((prev.end - frames[0].t) / hop)
  const peak = Math.max(...prev.points.map(level))
  const stop = Math.min(frames.length, offset + 40)
  for (let i = offset + 9; i < stop && frames[i].t < until; i++) {
    const floor = frames[i]
    if (level(floor) > peak * 0.04 || floor.rms > 0.004) continue
    const noise = frames.slice(i - 8, i).filter((f) => level(f) > 0.009 && level(f) > 1.8 * f.rms)
    if (noise.length < 3) continue
    let j = i + 1
    while (j < stop && frames[j].t < until && level(frames[j]) > Math.max(0.005, level(floor) * 2)) j++
    const burst = frames.slice(i + 1, j)
    if (burst.length < 4 || burst.length > 13 || j === stop || frames[j].t >= until) continue
    const loudest = Math.max(...burst.map(level))
    if (loudest < 0.012 || loudest > peak * 0.45 || burst.filter((f) => f.rms > 0.004).length < 3) continue
    if (Math.max(...burst.map((f) => f.rms)) < 2 * floor.rms) continue
    return {
      start: burst[0].t,
      end: burst.at(-1)!.t,
      tone: 5,
      points: [],
      first: null,
      interrupted: false,
      reason: 'possibleNeutral',
    }
  }
}

function neutralTones(groups: Pitched[], frames: Frame[]): Segment[] {
  const result: Segment[] = []
  for (let i = 0; i < groups.length; i++) {
    const current = groups[i]
    result.push(current)
    if (!current.tone || current.tone === 5 || current.interrupted) continue
    const next = groups[i + 1]
    const peak = Math.max(...current.points.map(level))
    if (next && next.start - current.end < 0.4) {
      const nextPeak = Math.max(...next.points.map(level))
      const ratio = nextPeak / peak
      // Ignore residual pitch in a fricative only if a separate vowel follows.
      if (next.points.length < 5 && ratio < 0.12) {
        const weak = weakVowel(frames, current, groups[i + 2]?.start ?? Infinity)
        if (weak && weak.start > next.end) {
          result.push(weak)
          i++
          continue
        }
      }
      const gapStart = Math.round((current.end - frames[0].t) / hop) + 1
      const gapEnd = Math.round((next.start - frames[0].t) / hop)
      const valley = Math.min(...frames.slice(gapStart, gapEnd).map(level))
      const duration = next.end - next.start + hop
      if (
        next.start - current.end >= 0.04 &&
        next.points.length >= 5 &&
        duration <= 0.14 &&
        duration < 0.7 * (current.end - current.start + hop) &&
        nextPeak > valley * 1.8 &&
        ratio < 0.75 &&
        next.quality >= 0.78 &&
        !next.interrupted &&
        (current.tone !== 4 || next.first < current.top * 0.8) &&
        next.points.every((p, k) => !k || Math.abs(st(p.hz, next.points[k - 1].hz)) < 4)
      ) {
        result.push({ ...next, tone: 5, reason: '' })
        i++
        continue
      }
    }
    const weak = weakVowel(frames, current, next?.start ?? Infinity)
    if (weak) result.push(weak)
  }
  return result
}

export function analyze(pcm: Float32Array, sampleRate: number, mode: Mode) {
  const tracker = new Tracker(sampleRate)
  tracker.update(pcm, pcm.length)
  return { frames: tracker.frames, parts: segments(tracker.frames, mode) }
}
