import { t } from './i18n'
import type { Clip } from './audio'
import type { Mode, Segment } from './analysis'
import { align, compare, segmentReason, type Target } from './reference'
export function report(
  c: Clip,
  mode: Mode,
  parts: Segment[],
  phrase: string,
  targets: Target[],
  issue: string,
) {
  const frames = c.tracker.frames
  const voiced = frames.filter((f) => f.hz !== null)
  let peak = 0,
    clipped = 0
  for (const a of c.pcm) {
    const v = Math.abs(a)
    peak = Math.max(v, peak)
    if (v >= 0.999) clipped++
  }
  const lines = [
    'ToneLab/1  ' +
      c.date +
      '  ' +
      c.source +
      '  ' +
      mode +
      '  ' +
      (c.pcm.length / c.rate).toFixed(3) +
      's  ' +
      c.rate +
      `Hz mono  ${c.tracker.detector} 65–500Hz / 10ms`,
    'peak=' +
      peak.toFixed(3) +
      '  clip=' +
      clipped +
      '  voiced=' +
      voiced.length +
      '/' +
      frames.length +
      '  segments=' +
      parts.length +
      '  tones=' +
      parts.map((s) => (s.first === null ? '5?' : (s.tone ?? '?'))).join(' '),
    'ref=' +
      JSON.stringify(phrase) +
      '  target=' +
      targets
        .map(
          (t) =>
            t.mark + '(' + (t.base === t.tone ? '' : t.base + '→') + (t.ambiguous ? '?' : t.tone || 5) + ')',
        )
        .join(' '),
  ]
  if (c.zeroRuns?.length)
    lines.push('PCM zeros (s/samples) ' + c.zeroRuns.map(g => g.start.toFixed(4) + '/' + g.samples).join(' '))
  const recovered = frames.filter(f => f.recovered).length
  if (recovered) lines.push('F0 from autocorrelation: ' + recovered)
  if (issue) lines.push('! ' + issue)
  const aligned = align(parts, targets)
  parts.forEach((s, i) => {
    const target = aligned[i]
    const v = compare(s, target)
    const reason = segmentReason(s)
    lines.push(
      '#' +
        (i + 1) +
        ' ' +
        s.start.toFixed(3) +
        '–' +
        s.end.toFixed(3) +
        's  T' +
        (s.first === null ? '5?' : (s.tone ?? '?')) +
        '  ' +
        (s.first === null
          ? 'F0=?  '
          : Math.round(s.first) +
            '→' +
            Math.round(s.last) +
            'Hz  p08–92=' +
            Math.round(s.bottom) +
            '–' +
            Math.round(s.top) +
            '  Δ=' +
            s.delta.toFixed(1) +
            'st  q=' +
            s.quality.toFixed(2) +
            '  ') +
        (target ? target.mark + ' ' + v.kind : '–') +
        (reason && s.tone ? '  ' + reason : '') +
        (v.kind === 'match' || (!target && s.tone) || v.message === t('reason', reason) ? '' : '  ' + v.message),
    )
  })
  // Lossless w.r.t. rounded raw Hz: zero runs are unvoiced, signed differences elsewhere.
  const values: string[] = []
  let prev = 0,
    gap = 0
  for (const f of frames) {
    if (f.hz === null) {
      gap++
      prev = 0
      continue
    }
    if (gap) {
      values.push('_' + gap)
      gap = 0
    }
    const h = Math.round(f.hz)
    values.push(prev ? (h >= prev ? '+' : '') + (h - prev) : ' ' + h)
    prev = h
  }
  if (gap) values.push('_' + gap)
  const track = values.join('').replace(/(?:\+0(?![0-9])){4,}/g, (run) => '=' + run.length / 2 + ' ')
  lines.push(
    'F0 Hz @' +
      (frames.length ? frames[0].t.toFixed(4) : '–') +
      's, ' + t('trackLegend') + ' | ' +
      track,
  )
  return lines.join('\n')
}
