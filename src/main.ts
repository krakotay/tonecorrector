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
import { segments, limit, type Segment, type Mode } from './analysis'
import { clip, audio, capture, loadFile, wav, type Clip } from './audio'
import { align, parse, compare, names, type Target } from './reference'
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
const instruction = detail.textContent!
const file = el<HTMLInputElement>('file')
let mode: Mode = 'slow',
  current: Clip,
  parts: Segment[] = []
let targets: Target[] = [],
  refError = '',
  lastError = ''
let live = false,
  busy = false,
  stopMic: (() => void) | undefined
let position = 0,
  player: AudioBufferSourceNode | undefined,
  playing = false,
  animation = 0
let playToken = 0
let focus: Segment | undefined

function describe(e: unknown) {
  if (e instanceof Error || e instanceof DOMException)
    return e.name === 'Error' ? e.message : e.name + ' — ' + e.message
  return String(e)
}
function message(node: HTMLElement, text: string) {
  node.hidden = !text
  node.textContent = text
}
function fail(e: unknown) {
  console.error(e)
  lastError = describe(e)
  message(error, lastError)
  if (current && !live) updateLog()
  else log.textContent = 'ERROR ' + lastError
}
window.addEventListener('error', (e) => fail(e.error || e.message))
window.addEventListener('unhandledrejection', (e) => fail(e.reason))
function clearError() {
  lastError = ''
  message(error, '')
}
function iconButton(b: HTMLButtonElement, icon: typeof Play, title: string) {
  b.replaceChildren(createElement(icon))
  b.title = title
  b.setAttribute('aria-label', title)
}
function state() {
  for (const id of ['slow', 'fast', 'upload', 'play', 'save', 'copy', 'demo', 'calibrate'])
    button(id).disabled = live || busy
  rec.disabled = busy
  rec.classList.toggle('live', live)
  rec.replaceChildren(
    createElement(live ? Square : Mic),
    make('span', '', live ? 'Остановить' : busy ? 'Подготовка…' : 'Начать запись'),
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
  iconButton(playButton, Play, 'Прослушать запись')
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
    iconButton(playButton, Pause, 'Пауза')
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
    refError = describe(e)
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
        ? 'Несколько третьих тонов подряд. Отделите группы запятыми.'
        : changes.length
          ? 'Изменение тонов в речи · ' + changes.join(', ')
          : ''),
  )
}
function warning() {
  if (!parts.length) return 'Нет устойчивых голосовых участков (65–500 Гц). Проверьте микрофон и громкость.'
  const aligned = align(parts, targets)
  if (aligned.length && aligned.length < parts.length)
    return 'Сверена первая фраза. Дополнительные слоги показаны отдельно.'
  if (targets.length && !aligned.length)
    return (
      'Участков в записи — ' + parts.length + ', слогов в цели — ' + targets.length + '. Сверка отключена.'
    )
  if (current.pcm.some((v) => Math.abs(v) >= 0.999)) return 'Возможна перегрузка. Отодвиньтесь от микрофона.'
  return ''
}
function updateLog() {
  const range = register()
  log.textContent =
    report(current, mode, parts, phrase.value, targets, [refError, warning()].filter(Boolean).join(' ')) +
    (range ? '\nregister Hz low=' + range.low.toFixed(1) + ' high=' + range.high.toFixed(1) : '') +
    (lastError ? '\nERROR ' + lastError : '')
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
  detail.textContent = live ? 'Предварительный анализ во время записи' : instruction
  message(el('notice'), live ? '' : warning())
  const aligned = live ? [] : align(parts, targets)
  const n = parts.length
  el('count').textContent =
    n +
    ' ' +
    (n % 10 === 1 && n % 100 !== 11
      ? 'слог'
      : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
        ? 'слога'
        : 'слогов')
  if (!n) detail.textContent = live ? 'Слушаю микрофон…' : 'Запишите голос или откройте аудиофайл'
  parts.forEach((s, i) => {
    if (live && i < n - 10) return
    const t = s.tone ?? 0
    const target = aligned[i]
    const v = compare(s, target)
    const row = document.createElement('button')
    row.className = 'row'
    row.style.setProperty('--tone', colors[t])
    row.style.setProperty('--tint', tints[t])
    row.disabled = live
    const label = make('span', 'infoText')
    const hz =
      s.first === null
        ? 'Без устойчивой F0'
        : Math.round(s.first) +
          ' → ' +
          (s.tone === 3 && !s.shortThird
            ? Math.round(s.bottom) + ' → '
            : s.tone === 4 && s.top > s.first * 1.12
              ? Math.round(s.top) + ' → '
              : '') +
          Math.round(s.last) +
          ' Гц'
    const title = t
      ? t +
        ' тон' +
        (s.reason ? '?' : '') +
        ' · ' +
        (s.first !== null && s.shortThird ? 'Низкий' : t === 3 ? 'Спад и подъём' : names[t])
      : 'Тон не определён'
    label.append(
      make('strong', '', title),
      make(
        'small',
        v.kind === 'miss' ? 'missText' : '',
        v.kind === 'miss' ? 'Цель ' + target!.mark + ' · Т' + target!.tone + ' · ' + hz : !t ? s.reason : hz,
      ),
    )
    row.append(glyph(s), label)
    if (target) row.append(make('span', 'syllable', target.mark))
    const icon = createElement(
      v.kind === 'match' ? CircleCheck : v.kind === 'miss' ? CircleAlert : CircleHelp,
    )
    icon.classList.add('verdict', v.kind)
    if (target || !t || s.reason) row.append(icon)
    row.title = '#' + (i + 1) + ' · ' + hz + ' · ' + v.message
    row.onclick = () => {
      results.querySelector('.selected')?.classList.remove('selected')
      row.classList.add('selected')
      detail.textContent = s.start.toFixed(2) + '–' + s.end.toFixed(2) + ' с · ' + v.message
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
function render() {
  focus = undefined
  source.textContent = live
    ? 'Идёт запись'
    : current.source === 'demo'
      ? 'Демо'
      : current.source === 'file'
        ? 'Аудиофайл'
        : 'Микрофон'
  source.title = current.source === 'demo' ? 'Синтетический пример четырёх контуров' : ''
  source.classList.toggle('live', live)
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
function setDemo() {
  guide.close()
  phrase.value = '妈 麻 马 骂'
  readPhrase()
  setMode('slow')
  const { pcm, rate } = demo()
  setClip(clip(pcm, rate, 'demo'))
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
  const failed = (e: unknown) => {
    busy = live = false
    stopMic = undefined
    state()
    render()
    fail(e)
  }
  try {
    let last = -Infinity
    stopMic = await capture(
      (c) => {
        current = c
        if (performance.now() - last >= 100) {
          last = performance.now()
          render()
        }
      },
      setClip,
      failed,
    )
    live = true
    busy = false
    state()
    log.textContent = 'REC · ' + mode + ' · максимум ' + limit + ' с'
  } catch (e) {
    failed(e)
  }
}
function showAll() {
  focus = undefined
  results.querySelector('.selected')?.classList.remove('selected')
  detail.textContent = instruction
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
    setClip(await loadFile(selected))
  } catch (e) {
    busy = false
    state()
    fail(Error('Не удалось открыть файл. ' + describe(e)))
  }
}
el('save').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([wav(current)], { type: 'audio/wav' }))
  a.download = 'ToneLab-' + current.source + '-' + current.date.replace(/[:.]/g, '-') + '.wav'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
let copyTimer: number
button('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(log.textContent!)
    button('copy').querySelector('span')!.textContent = 'Скопировано'
    clearTimeout(copyTimer)
    copyTimer = window.setTimeout(
      () => (button('copy').querySelector('span')!.textContent = 'Скопировать'),
      1800,
    )
  } catch (e) {
    fail(Error('Буфер обмена недоступен. ' + describe(e)))
  }
}
button('fold').onclick = () => {
  log.hidden = !log.hidden
  button('fold').setAttribute('aria-expanded', String(!log.hidden))
  iconButton(
    button('fold'),
    log.hidden ? ChevronDown : ChevronUp,
    log.hidden ? 'Развернуть лог' : 'Свернуть лог',
  )
}
button('expand').onclick = () => {
  const expanded = el('plot').parentElement!.classList.toggle('expanded')
  iconButton(
    button('expand'),
    expanded ? Minimize2 : Maximize2,
    expanded ? 'Свернуть график' : 'Развернуть график',
  )
}
el('slow').onclick = () => setMode('slow')
el('fast').onclick = () => setMode('fast')
el('help').onclick = () => guide.showModal()
el('close').onclick = () => guide.close()
el('demo').onclick = setDemo
function edit() {
  if (focus) showAll()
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
for (const [text, meaning] of [
  ['妈 麻 马 骂', 'Четыре тона'],
  ['你好', 'Привет'],
  ['谢谢', 'Спасибо'],
  ['我爱中国', 'Я люблю Китай'],
  ['今天很热', 'Сегодня жарко'],
  ['我想喝茶', 'Я хочу чаю'],
  ['你叫什么名字？', 'Как тебя зовут?'],
]) {
  const b = document.createElement('button')
  b.append(text, make('small', '', meaning))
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
importText.append('Открыть TXT', createElement(Upload))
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
    if (selected.size > 4096) throw Error('Файл больше 4 КБ. Нужна одна фраза до 500 символов.')
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await selected.arrayBuffer()).trim()
    if (!text) throw Error('Файл пуст.')
    phrase.value = text.replace(/\r?\n/g, ', ')
    clearError()
    edit()
  } catch (e) {
    fail(Error('Не удалось прочитать TXT в UTF-8. ' + describe(e)))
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
for (const b of document.querySelectorAll<HTMLButtonElement>('button[title]'))
  b.setAttribute('aria-label', b.title)
el('licenses').textContent = [
  'Inter',
  interLicense,
  'Lucide',
  lucideLicense,
  'pinyin-pro',
  pinyinLicense,
].join('\n')
new ResizeObserver(redraw).observe(el('plot'))
document.fonts.ready.then(redraw)
setDemo()
