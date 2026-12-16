import {
  describeError, initLanguage, language, languageChoice, LocalizedError,
  saveLanguage, syllableCount, t, type MessageKey,
} from './i18n'
import { calibration } from './calibration'
import { applyRegister } from './register'
import interLicense from '../node_modules/@fontsource/inter/LICENSE' with { type: 'text' }
import lucideLicense from '../node_modules/lucide/LICENSE' with { type: 'text' }
import pinyinLicense from '../node_modules/pinyin-pro/LICENSE' with { type: 'text' }
import {
  createIcons,
  createElement,
  CircleHelp,
  Turtle,
  Rabbit,
  Languages,
  X,
  BookOpen,
  ChevronDown,
  AudioLines,
  Maximize2,
  Minimize2,
  Mic,
  Play,
  Pause,
  Upload,
  Download,
  ScanLine,
  Headphones,
  Terminal,
  Copy,
  ChevronUp,
  Square,
  CircleCheck,
  CircleAlert,
} from 'lucide'
import { infer } from './fcpe'
import { type Detector, segments, limit, type Segment, type Mode } from './analysis'
import { clip, audio, capture, loadFile, wav, type Clip } from './audio'
import { align, parse, compare, segmentReason, type Target } from './reference'
import { chart, extent, colors, tints } from './chart'
import { demo } from './demo'
import { report } from './report'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => el<HTMLButtonElement>(id)
const make = (tag: string, cls: string, content = '') => {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = content
  return e
}
const error = el('error'),
  log = el('log'),
  source = el('source'),
  phrase = el<HTMLInputElement>('phrase')
const plot = chart(el('plot')),
  guide = el<HTMLDialogElement>('guide')
const rec = button('record'),
  playButton = button('play'),
  detail = el('detail'),
  results = el('results')
initLanguage()
const toneNames = ['flat', 'rising', 'dipRise', 'falling', 'neutral'] as const
const file = el<HTMLInputElement>('file')
let mode: Mode = 'slow',
  current: Clip,
  parts: Segment[] = []
let targets: Target[] = [],
  refError = ''
let lastError: { error: unknown; prefix?: MessageKey } | undefined
let live = false,
  busy = false,
  stopMic: (() => void) | undefined
let position = 0,
  player: AudioBufferSourceNode | undefined,
  playing = false,
  animation = 0
let playToken = 0
let focus: Segment | undefined
let selected: Segment | undefined

function errorText() {
  if (!lastError) return ''
  const description = describeError(lastError.error)
  return lastError.prefix ? t(lastError.prefix, description) : description
}
function message(node: HTMLElement, text: string) {
  node.hidden = !text
  node.textContent = text
}
function fail(e: unknown, prefix?: MessageKey) {
  console.error(e)
  lastError = { error: e, prefix }
  message(error, errorText())
  if (current && !live) updateLog()
  else log.textContent = 'ERROR ' + errorText()
}
window.addEventListener('error', (e) => fail(e.error || e.message))
window.addEventListener('unhandledrejection', (e) => fail(e.reason))
function clearError() {
  lastError = undefined
  message(error, '')
}
function iconButton(b: HTMLButtonElement, icon: typeof Play, title: string) {
  b.replaceChildren(createElement(icon))
  b.title = title
  b.setAttribute('aria-label', title)
}
const detectorSelect = el<HTMLSelectElement>('detector')
let detector: Detector = 'pYIN'
function state() {
  detectorSelect.disabled = live || busy
  for (const id of ['slow', 'fast', 'upload', 'play', 'save', 'copy', 'demo', 'calibrate'])
    button(id).disabled = live || busy
  rec.disabled = busy
  rec.classList.toggle('live', live)
  rec.replaceChildren(
    createElement(live ? Square : Mic),
    make('span', '', live ? t('stopRecording') : busy ? t('preparing') : t('startRecording')),
  )
}
function clock(sec: number) {
  const n = Math.floor(sec)
  return [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':')
}
function timeline() {
  const time = el('time'),
    duration = extent(current)
  time.replaceChildren(
    document.createTextNode(clock(live ? duration : position) + ' '),
    make('span', '', '/ ' + clock(live ? limit : Math.ceil(duration))),
  )
  plot.move(!live && (playing || position > 0) ? position : undefined)
}
function stopPlay(reset = true) {
  playToken++
  cancelAnimationFrame(animation)
  if (player) {
    player.onended = null
    player.stop()
    player.disconnect()
    player = undefined
  }
  playing = false
  if (reset) position = 0
  iconButton(playButton, Play, t('playRecording'))
  if (current) timeline()
}
async function play(from: number, to: number) {
  if (live || busy || from >= to) return
  stopPlay()
  const token = playToken
  try {
    const ctx = await audio()
    if (token !== playToken) return
    const buffer = ctx.createBuffer(1, current.pcm.length, current.rate)
    buffer.getChannelData(0).set(current.pcm)
    player = ctx.createBufferSource()
    player.buffer = buffer
    player.connect(ctx.destination)
    const begin = ctx.currentTime
    player.onended = () => {
      if (token === playToken) stopPlay()
    }
    player.start(0, from, to - from)
    playing = true
    iconButton(playButton, Pause, t('pause'))
    function tick() {
      position = Math.min(to, from + ctx.currentTime - begin)
      timeline()
      animation = requestAnimationFrame(tick)
    }
    tick()
  } catch (e) {
    stopPlay()
    fail(e)
  }
}
function readPhrase() {
  refError = ''
  try {
    targets = parse(phrase.value)
  } catch (e) {
    targets = []
    refError = describeError(e)
  }
  const preview = el('preview')
  preview.replaceChildren()
  for (const t of targets) {
    const tag = make('b', '', t.mark + (t.ambiguous ? '?' : ''))
    tag.style.color = colors[t.ambiguous ? 0 : t.tone || 5]
    tag.title = t.label + ' · ' + (t.base !== t.tone ? t.base + ' → ' : '') + (t.tone || 5)
    preview.append(tag)
  }
  phrase.style.width = phrase.value
    ? Math.min(
        42,
        Math.max(
          4,
          [...phrase.value].reduce(
            (n, ch) => n + (/\p{Script=Han}/u.test(ch) ? 1.07 : ch === ' ' ? 0.35 : 0.64),
            0.25,
          ),
        ),
      ) + 'em'
    : '100%'
  el('clear').hidden = !phrase.value
  phrase.setAttribute('aria-invalid', String(!!refError))
  const changes = targets
    .filter((t) => t.tone !== t.base)
    .map((t) => t.label + ' ' + t.base + ' → ' + (t.tone || 5))
  message(
    el('hint'),
    refError ||
      (targets.some((t) => t.ambiguous)
        ? t('thirdToneChain')
        : changes.length
          ? t('sandhi', changes.join(', '))
          : ''),
  )
}
function warning() {
  const gap = current.zeroRuns?.[0]
  return [
    gap && t('digitalSilence', gap.start.toFixed(3), Math.round(gap.samples * 1000 / current.rate)),
    analysisWarning(),
  ].filter(Boolean).join(' ')
}
function analysisWarning() {
  if (!parts.length) return t('noVoiced')
  const aligned = align(parts, targets)
  if (aligned.length && aligned.length < parts.length)
    return t('firstPhraseOnly')
  if (targets.length && !aligned.length) return t('countMismatch', parts.length, targets.length)
  if (current.pcm.some((v) => Math.abs(v) >= 0.999)) return t('clipping')
  return ''
}
function updateLog() {
  const range = register()
  log.textContent =
    report(current, mode, parts, phrase.value, targets, [refError, warning()].filter(Boolean).join(' ')) +
    (range ? '\nregister Hz low=' + range.low.toFixed(1) + ' high=' + range.high.toFixed(1) : '') +
    (lastError ? '\nERROR ' + errorText() : '')
}
function glyph(part: Segment) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 34 28')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  if (part.first === null) return make('span', 'glyph', '·')
  const points = part.points
  const min = Math.min(...points.map((p) => p.hz)),
    max = Math.max(...points.map((p) => p.hz))
  const range = Math.max(max - min, max * 0.18)
  path.setAttribute(
    'd',
    points
      .map(
        (p, i) =>
          (i && p.t - points[i - 1].t < 0.015 ? 'L' : 'M') +
          (4 + (26 * i) / (points.length - 1)).toFixed(2) +
          ' ' +
          (14 - (16 * (p.hz - (max + min) / 2)) / range).toFixed(2),
      )
      .join(' '),
  )
  path.setAttribute('stroke', 'currentColor')
  path.setAttribute('fill', 'none')
  path.setAttribute('stroke-width', '2.8')
  path.setAttribute('stroke-linecap', 'round')
  path.setAttribute('stroke-linejoin', 'round')
  svg.append(path)
  const box = make('span', 'glyph')
  box.append(svg)
  return box
}
function renderRows() {
  const scroll = results.scrollTop
  results.replaceChildren()
  detail.textContent = live ? t('preliminary') : t('selectSyllable')
  message(el('notice'), live ? '' : warning())
  const aligned = live ? [] : align(parts, targets)
  const n = parts.length
  el('count').textContent = syllableCount(n)
  if (!n) detail.textContent = live ? t('listening') : t('noSyllables')
  parts.forEach((s, i) => {
    if (live && i < n - 10) return
    const tone = s.tone ?? 0
    const target = aligned[i]
    const v = compare(s, target)
    const row = document.createElement('button')
    row.className = 'row'
    row.style.setProperty('--tone', colors[tone])
    row.style.setProperty('--tint', tints[tone])
    row.disabled = live
    const label = make('span', 'infoText')
    const hz =
      s.first === null
        ? t('unstablePitch')
        : Math.round(s.first) +
          ' → ' +
          (s.tone === 3 && !s.shortThird
            ? Math.round(s.bottom) + ' → '
            : s.tone === 4 && s.top > s.first * 1.12
              ? Math.round(s.top) + ' → '
              : '') +
          Math.round(s.last) +
          ' ' + t('hz')
    const title = tone
      ? t(s.reason ? 'uncertainTone' : 'tone', tone) + ' · ' +
        t(s.first !== null && s.shortThird ? 'low' : toneNames[tone - 1])
      : t('unidentifiedTone')
    label.append(
      make('strong', '', title),
      make(
        'small',
        v.kind === 'miss' ? 'missText' : '',
        v.kind === 'miss' ? t('targetSummary', target!.mark, target!.tone, hz) : !tone ? segmentReason(s) : hz,
      ),
    )
    row.append(glyph(s), label)
    if (target) row.append(make('span', 'syllable', target.mark))
    const icon = createElement(
      v.kind === 'match' ? CircleCheck : v.kind === 'miss' ? CircleAlert : CircleHelp,
    )
    icon.classList.add('verdict', v.kind)
    if (target || !tone || s.reason) row.append(icon)
    row.title = '#' + (i + 1) + ' · ' + hz + ' · ' + v.message
    const selectionDetail = t('seconds', s.start.toFixed(2) + '–' + s.end.toFixed(2)) + ' · ' + v.message
    if (s === selected) {
      row.classList.add('selected')
      detail.textContent = selectionDetail
    }
    row.onclick = () => {
      selected = s
      results.querySelector('.selected')?.classList.remove('selected')
      row.classList.add('selected')
      detail.textContent = selectionDetail
      if (extent(current) > 6 || n > 8) {
        focus = s
        redraw()
      }
      void play(Math.max(0, s.start - 0.04), Math.min(extent(current), s.end + 0.04))
    }
    results.append(row)
  })
  results.scrollTop = live ? results.scrollHeight : scroll
}
function redraw() {
  if (!current) return
  el('all').hidden = !focus
  source.hidden = !!focus
  plot.draw(current, parts, live, focus, register())
  timeline()
}
function renderSource() {
  source.textContent = live
    ? t('recording')
    : current.source === 'demo'
      ? t('demo')
      : current.source === 'file'
        ? t('audioFile')
        : t('microphone')
  source.title = current.source === 'demo' ? t('demoTitle') : ''
  source.classList.toggle('live', live)
}
function render() {
  focus = selected = undefined
  renderSource()
  parts = segments(current.tracker.frames, mode)
  const range = register()
  if (range) applyRegister(parts, range)
  redraw()
  renderRows()
  if (!live) updateLog()
}
function setClip(c: Clip) {
  stopPlay()
  current = c
  busy = live = false
  stopMic = undefined
  clearError()
  state()
  render()
  results.scrollTop = log.scrollTop = 0
}
function setMode(m: Mode) {
  mode = m
  for (const id of ['slow', 'fast']) el(id).setAttribute('aria-pressed', String(m === id))
  if (current) render()
}
async function finishClip(c: Clip, next = detector) {
  if (next === 'FCPE') {
    busy = true
    live = false
    stopMic = undefined
    state()
    el('inference').hidden = false
    try {
      await infer(c)
    } catch (error) {
      // Preserve a new microphone recording even if inference fails.
      if (c.source === 'mic' && detector === 'FCPE') {
        detector = 'pYIN'
        setClip({ ...clip(c.pcm, c.rate, c.source), date: c.date })
      }
      detectorSelect.value = detector
      busy = false
      state()
      fail(error)
      return
    } finally {
      el('inference').hidden = true
    }
  }
  detector = next
  setClip(c)
}
detectorSelect.onchange = () => {
  stopPlay()
  clearError()
  const next = detectorSelect.value as Detector
  const { pcm, rate, source, date } = current
  void finishClip({ ...clip(pcm, rate, source, next), date }, next)
}
function setDemo() {
  guide.close()
  phrase.value = '妈 麻 马 骂'
  readPhrase()
  setMode('slow')
  const { pcm, rate } = demo()
  void finishClip(clip(pcm, rate, 'demo', detector))
}
const calibrationPanel = calibration(render, () => rec.click())
function register() {
  return current.source === 'demo' ? undefined : calibrationPanel.profile
}
el('calibrate').onclick = () => {
  stopPlay()
  calibrationPanel.open()
}
rec.onclick = async () => {
  if (calibrationPanel.needed) {
    stopPlay()
    calibrationPanel.open(true)
    return
  }
  if (stopMic) {
    busy = true
    state()
    stopMic()
    return
  }
  stopPlay()
  clearError()
  busy = true
  state()
  const beforeRecording = current
  let processed = 0
  let predicting = false
  let previewFailed = false
  function preview(c: Clip) {
    current = c
    render()
    if (detector !== 'FCPE' || predicting || previewFailed || busy) return
    const end = c.tracker.frames.length
    if (end - processed < 20) return
    // Revisit the trailing 150 ms with fresh right context. If inference
    // lags behind, the next request includes every still-unprocessed frame.
    predicting = true
    void infer(c, Math.max(0, processed - 15)).then(() => {
      processed = end
      if (live && current.tracker === c.tracker) render()
    }).catch(() => {
      previewFailed = true
      if (live && current.tracker === c.tracker) message(error, t('previewFailed'))
    }).finally(() => { predicting = false })
  }
  const failed = (e: unknown) => {
    current = beforeRecording
    busy = live = false
    stopMic = undefined
    state()
    render()
    fail(e)
  }
  try {
    stopMic = await capture(
      preview,
      (c) => void finishClip(c),
      failed,
      detector,
    )
    live = true
    busy = false
    state()
    log.textContent = t('recordingLimit', mode, limit)
  } catch (e) {
    failed(e)
  }
}
function showAll() {
  focus = selected = undefined
  results.querySelector('.selected')?.classList.remove('selected')
  detail.textContent = t('selectSyllable')
  redraw()
}
el('all').onclick = showAll
playButton.onclick = () => {
  if (playing) return stopPlay(false)
  if (focus) showAll()
  void play(position, extent(current))
}
el('plot').onclick = (e) =>
  void play(plot.time(e), focus ? Math.min(extent(current), focus.end + 0.08) : extent(current))
el('upload').onclick = () => file.click()
file.onchange = async () => {
  const selected = file.files?.[0]
  if (!selected) return
  file.value = ''
  stopPlay()
  busy = true
  state()
  try {
    await finishClip(await loadFile(selected, detector))
  } catch (e) {
    busy = false
    state()
    fail(e, 'cannotOpenAudio')
  }
}
el('save').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([wav(current)], { type: 'audio/wav' }))
  a.download = 'ToneLab-' + current.source + '-' + current.date.replace(/[:.]/g, '-') + '.wav'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
let copyTimer: number | undefined
button('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(log.textContent!)
    button('copy').querySelector('span')!.textContent = t('copied')
    clearTimeout(copyTimer)
    copyTimer = window.setTimeout(
      () => {
        copyTimer = undefined
        button('copy').querySelector('span')!.textContent = t('copy')
      },
      1800,
    )
  } catch (e) {
    fail(e, 'clipboardUnavailable')
  }
}
button('fold').onclick = () => {
  log.hidden = !log.hidden
  button('fold').setAttribute('aria-expanded', String(!log.hidden))
  iconButton(
    button('fold'),
    log.hidden ? ChevronDown : ChevronUp,
    log.hidden ? t('expandLog') : t('collapseLog'),
  )
}
button('expand').onclick = () => {
  const expanded = el('plot').parentElement!.classList.toggle('expanded')
  iconButton(
    button('expand'),
    expanded ? Minimize2 : Maximize2,
    expanded ? t('collapseGraph') : t('expandGraph'),
  )
}
el('slow').onclick = () => setMode('slow')
el('fast').onclick = () => setMode('fast')
el('help').onclick = () => guide.showModal()
el('close').onclick = () => guide.close()
el('demo').onclick = setDemo
function edit() {
  if (selected) showAll()
  readPhrase()
  if (!live) {
    renderRows()
    updateLog()
  }
}
phrase.oninput = edit
phrase.parentElement!.onclick = () => phrase.focus()
el('clear').onclick = () => {
  phrase.value = ''
  edit()
  phrase.focus()
}
function menu(open: boolean) {
  el('choices').hidden = !open
  el('examples').setAttribute('aria-expanded', String(open))
}
const examples = [
  ['妈 麻 马 骂', 'fourTones'],
  ['你好', 'hello'],
  ['谢谢', 'thanks'],
  ['我爱中国', 'loveChina'],
  ['今天很热', 'hotToday'],
  ['我想喝茶', 'wantTea'],
  ['你叫什么名字？', 'yourName'],
] as const
for (const [text, key] of examples) {
  const b = document.createElement('button')
  const meaning = make('small', '')
  meaning.dataset.i18n = key
  b.append(text, meaning)
  b.onclick = () => {
    phrase.value = text
    edit()
    menu(false)
  }
  el('choices').append(b)
}
const textFile = el<HTMLInputElement>('textFile')
const importText = document.createElement('button')
importText.id = 'importText'
const importLabel = make('span', '')
importLabel.dataset.i18n = 'openTxt'
importText.append(importLabel, createElement(Upload))
importText.onclick = () => {
  menu(false)
  textFile.click()
}
el('choices').append(importText)
textFile.onchange = async () => {
  const selected = textFile.files?.[0]
  if (!selected) return
  textFile.value = ''
  try {
    if (selected.size > 4096) throw new LocalizedError('txtTooLarge')
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await selected.arrayBuffer()).trim()
    if (!text) throw new LocalizedError('emptyFile')
    phrase.value = text.replace(/\r?\n/g, ', ')
    clearError()
    edit()
  } catch (e) {
    fail(e, 'cannotReadTxt')
  }
}
el('examples').onclick = () => menu(Boolean(el('choices').hidden))
document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('.examples')) menu(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    menu(false)
    if (document.querySelector('.expanded')) button('expand').click()
  }
})
createIcons({
  icons: {
    CircleHelp,
    Turtle,
    Rabbit,
    Languages,
    X,
    BookOpen,
    ChevronDown,
    AudioLines,
    Maximize2,
    Mic,
    Play,
    Upload,
    Download,
    ScanLine,
    Headphones,
    Terminal,
    Copy,
    ChevronUp,
  },
})
el('licenses').textContent = [
  'Inter',
  interLicense,
  'Lucide',
  lucideLicense,
  'pinyin-pro',
  pinyinLicense,
].join('\n')
const languageSelect = el<HTMLSelectElement>('language')
function translatePage() {
  document.documentElement.lang = language
  languageSelect.value = languageChoice
  for (const node of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const value = t(node.dataset.i18n as MessageKey)
    if (node.dataset.i18n === 'guideDemo' || node.dataset.i18n === 'guideTargetInput') {
      node.replaceChildren(...value.split('*').map((part, i) => i % 2 ? make('b', '', part) : part))
    } else {
      node.textContent = value
    }
  }
  for (const attribute of ['title', 'aria-label', 'placeholder']) {
    const marker = 'data-i18n-' + attribute
    for (const node of document.querySelectorAll<HTMLElement>('[' + marker + ']')) {
      const value = t(node.getAttribute(marker) as MessageKey)
      node.setAttribute(attribute, value)
      if (attribute === 'title' && node instanceof HTMLButtonElement) node.setAttribute('aria-label', value)
    }
  }
  calibrationPanel.refresh()
  iconButton(playButton, playing ? Pause : Play, t(playing ? 'pause' : 'playRecording'))
  iconButton(button('fold'), log.hidden ? ChevronDown : ChevronUp, t(log.hidden ? 'expandLog' : 'collapseLog'))
  const expanded = el('plot').parentElement!.classList.contains('expanded')
  iconButton(button('expand'), expanded ? Minimize2 : Maximize2, t(expanded ? 'collapseGraph' : 'expandGraph'))
  if (copyTimer !== undefined) button('copy').querySelector('span')!.textContent = t('copied')
  if (!current) return
  state()
  readPhrase()
  renderSource()
  renderRows()
  el('tip').hidden = true
  redraw()
  message(error, errorText())
  if (live) log.textContent = lastError ? 'ERROR ' + errorText() : t('recordingLimit', mode, limit)
  else updateLog()
}
languageSelect.onchange = () => {
  saveLanguage(languageSelect.value as typeof languageChoice)
  translatePage()
}
translatePage()
new ResizeObserver(redraw).observe(el('plot'))
document.fonts.ready.then(redraw)
setDemo()
