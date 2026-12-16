import type { Frame } from './analysis'

type Candidate = { hz: number | null; quality: number; probability: number }
type State = { candidate: Candidate; score: number; parent?: State }

// Integrate the Beta(2,18) threshold prior exactly between trough depths.
// For each threshold, earlier eligible troughs have a Boltzmann prior.
function observations(diff: Float32Array, rate: number): Candidate[] {
  const dips: Candidate[] = []
  for (let k = 2; k < diff.length - 1; k++) {
    const a = diff[k - 1], b = diff[k], c = diff[k + 1]
    if (b >= 1 || b > a || b >= c) continue
    const hz = rate / (k + 0.5 * (a - c) / (a + c - 2 * b))
    dips.push({ hz, quality: 1 - b, probability: 0 })
  }
  const depths = [...new Set(dips.map(d => d.quality))].sort((a, b) => a - b)
  const survival = (q: number) => q ** 18 * (19 - 18 * q)
  let integrated = 0
  for (const q of depths) {
    const mass = survival(q)
    const eligible = dips.filter(d => d.quality >= q)
    let weight = (mass - integrated) * (1 - Math.exp(-2)) / (1 - Math.exp(-2 * eligible.length))
    for (const d of eligible) {
      d.probability += weight
      weight *= Math.exp(-2)
    }
    integrated = mass
  }
  // With no eligible trough, assign a small prior to the global minimum.
  if (dips.length) dips.find(d => d.quality === depths.at(-1))!.probability += (1 - integrated) * 0.01
  if (dips.some(d => d.hz! > 500 && d.probability > 0.5)) return [{ hz: null, quality: 0, probability: 1 }]
  // Spread unvoiced likelihood over the roughly three-octave search range.
  const voiced = dips.filter(d => d.hz! >= 65 && d.hz! <= 500 && d.probability > 1e-6)
  return [...voiced, { hz: null, quality: 0, probability: (1 - voiced.reduce((s,d) => s + d.probability, 0)) / 32 }]
}

// Sparse Viterbi lattice over actual interpolated pitches and an unvoiced
// state. Revise only the last 80 ms so live and batch tracking agree.
export class Pyin {
  private states: State[] = []
  update(frames: Frame[], diff: Float32Array | null, rate: number) {
    const candidates = diff ? observations(diff, rate) : [{ hz: null, quality: 0, probability: 1 }]
    this.states = candidates.map(candidate => {
      let parent: State | undefined
      let score = this.states.length ? -Infinity : 0
      for (const prev of this.states) {
        const a = prev.candidate.hz, b = candidate.hz
        const cost = a && b ? Math.abs(12 * Math.log2(a / b)) * 0.8 : a === b ? 0 : 2
        if (prev.score - cost > score) {
          score = prev.score - cost
          parent = prev
        }
      }
      return { candidate, parent, score: score + Math.log(Math.max(1e-12, candidate.probability)) }
    })
    let best = this.states.reduce((a,b) => a.score > b.score ? a : b)
    for (let i = frames.length - 1; i >= 0 && i >= frames.length - 9; i--) {
      frames[i].hz = best.candidate.hz
      frames[i].quality = best.candidate.quality
      if (!best.parent) break
      best = best.parent
    }
    for (const state of this.states) {
      let tail = state
      for (let i = 0; i < 8 && tail.parent; i++) tail = tail.parent
      tail.parent = undefined
    }
  }
}
