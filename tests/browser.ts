import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { wav } from '../src/audio'
import { demo } from '../src/demo'
const dir = resolve('.test-output')
mkdirSync(dir, { recursive: true })
process.env.TMPDIR = dir
const file = dir + '/voice.wav'
await Bun.write(file, wav(demo()))
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=' + file,
  ],
})
try {
  const page = await browser.newPage({ locale: 'ru-RU', viewport: { width: 1440, height: 960 } })
  const errors: string[] = [],
    requests: string[] = []
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  const url = pathToFileURL(resolve('dist/index.html')).href
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  const log = () => page.innerText('#log')
  const noError = async () => assert.equal(await page.textContent('#error'), '')
  const source = () => page.innerText('#source')
  await noError()
  assert.match(await log(), /tones=1 2 3 4/)
  await page.screenshot({ path: dir + '/main.png' })
  await page.click('#play')
  await page.waitForSelector('#cursor:visible')
  await page.click('#play')
  await page.click('#expand')
  await page.keyboard.press('Escape')
  const raw = (await log()).split('F0 Hz')[1]
  await page.fill('#phrase', 'ma4 ma3 ma2 ma1')
  assert.equal(await page.locator('.miss').count(), 4)
  assert.equal((await log()).split('F0 Hz')[1], raw)
  await page.click('#fast')
  await page.click('#examples')
  await page.getByText('Привет', { exact: true }).click()
  assert.match(await page.innerText('#notice'), /отключена/)
  await page.setInputFiles('#textFile', {
    name: 'reference.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('zhōngguó'),
  })
  await page.waitForFunction(() => document.querySelector('#preview')?.textContent === 'zhōngguó')
  await page.fill('#phrase', 'abc')
  assert.match(await page.innerText('#hint'), /Проверьте/)
  await page.click('#clear')
  assert.equal(await page.locator('.verdict').count(), 0)
  await page.click('#help')
  await page.click('#demo')
  await page.click('#copy')
  await page.waitForSelector('text=Скопировано')
  await page.click('#fold')
  assert.ok(await page.isHidden('#log'))
  await page.click('#fold')
  const long = new Float32Array(48000 * 8)
  long.set(demo().pcm)
  long.set(demo().pcm, 48000 * 4)
  await page.setInputFiles('#file', {
    name: 'long.wav',
    mimeType: 'audio/wav',
    buffer: Buffer.from(wav({ pcm: long, rate: 48000 })),
  })
  await page.waitForSelector('.row:nth-child(8)')
  await page.click('.row:nth-child(7)')
  await page.click('#all')
  await page.setInputFiles('#file', file)
  await page.waitForSelector('.row:nth-child(8)', { state: 'detached' })
  await page.waitForSelector('text=Аудиофайл')
  assert.match(await log(), /tones=1 2 3 4/)
  await page.click('.row:nth-child(3)')
  await page.waitForSelector('#cursor:visible')
  const [saved] = await Promise.all([page.waitForEvent('download'), page.click('#save')])
  assert.match(saved.suggestedFilename(), /\.wav$/)
  await page.setInputFiles('#file', { name: 'bad.wav', mimeType: 'audio/wav', buffer: Buffer.from('bad') })
  await page.waitForSelector('#error:visible')
  assert.match(await log(), /ERROR/)
  await page.setInputFiles('#file', {
    name: 'silent.wav',
    mimeType: 'audio/wav',
    buffer: Buffer.from(wav({ pcm: new Float32Array(48000), rate: 48000 })),
  })
  await page.waitForSelector('text=Нет устойчивых голосовых участков', { state: 'visible' })
  assert.equal(await page.locator('.row').count(), 0)
  await noError()
  for (let i = 0; i < 2; i++) {
    await page.click('#record')
    if (i === 0) await page.click('#calSkip')
    await page.waitForFunction(
      () =>
        document.querySelector('#source')?.textContent === 'Идёт запись' ||
        document.querySelector('#error')?.textContent,
    )
    await noError()
    await page.waitForTimeout(i === 0 ? 4050 : 600)
    await page.click('#record')
    await page.waitForSelector('#record:not([disabled])')
    await noError()
    assert.equal(await source(), 'Микрофон')
    console.log('AudioWorklet', (await log()).split('\n').slice(0, 2))
    assert.ok((await page.locator('.row').count()) > 0)
    if (i === 0) assert.match(await log(), /tones=1 2 3 4/)
  }
  await page.click('#help')
  await page.click('#demo')
  for (const width of [320, 390, 690, 691, 851, 1021]) {
    await page.setViewportSize({ width, height: 844 })
    await page.waitForTimeout(100)
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'overflow ' + width,
    )
    if (width === 390) await page.screenshot({ path: dir + '/mobile.png', fullPage: true })
  }
  for (const path of process.argv.slice(2)) {
    await page.setInputFiles('#file', path)
    await page.waitForSelector('#record:not([disabled])')
    await noError()
    console.log(path, (await log()).split('\n').slice(0, 7))
  }
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied in test', 'NotAllowedError')
    }
  })
  const before = await source()
  await page.click('#record')
  await page.waitForSelector('#error:visible')
  assert.equal(await source(), before)
  assert.match(await log(), /NotAllowedError/)
  const localized = await browser.newPage({ locale: 'zh-CN', viewport: { width: 320, height: 844 } })
  localized.on('pageerror', (e) => errors.push(String(e)))
  localized.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await localized.goto(url)
  const checkLanguage = async (lang: string, heading: string) => {
    await localized.waitForSelector('html[lang="' + lang + '"]')
    assert.equal(await localized.innerText('h1'), heading)
    for (const width of [320, 390, 690, 691, 851, 1021, 1440]) {
      await localized.setViewportSize({ width, height: 844 })
      await localized.evaluate(() => document.fonts.ready)
      assert.ok(
        await localized.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        lang + ' overflow ' + width,
      )
    }
  }
  await checkLanguage('zh-CN', '普通话声调练习')
  assert.equal(await localized.inputValue('#language'), 'auto')
  assert.equal(await localized.getAttribute('#play', 'aria-label'), '播放录音')
  assert.match(await localized.innerText('.row:first-child strong'), /第 1 声/)
  await localized.hover('#plot')
  assert.match(await localized.innerText('#tip'), /秒/)
  await localized.click('#examples')
  await localized.getByText('问候', { exact: true }).click()
  assert.match(await localized.innerText('#notice'), /已跳过比对/)
  await localized.click('#help')
  assert.match(await localized.innerText('#guide'), /音高曲线/)
  await localized.click('#close')
  await localized.click('#calibrate')
  assert.match(await localized.innerText('#calibration'), /校准/)
  await localized.click('#calClose')
  await localized.fill('#phrase', 'ma4 ma3 ma2 ma1')
  await localized.click('.row:first-child')
  const localizedLog = await localized.innerText('#log')
  assert.match(localizedLog, /目标为/)
  const f0 = localizedLog.split(' | ').at(-1)
  await localized.selectOption('#language', 'en')
  await checkLanguage('en', 'Mandarin Tone Trainer')
  assert.equal(await localized.inputValue('#phrase'), 'ma4 ma3 ma2 ma1')
  assert.match(await localized.innerText('.row.selected strong'), /Tone 1/)
  assert.match(await localized.innerText('#detail'), /Target:/)
  assert.equal((await localized.innerText('#log')).split(' | ').at(-1), f0)
  await localized.reload()
  await checkLanguage('en', 'Mandarin Tone Trainer')
  assert.equal(await localized.inputValue('#language'), 'en')
  await localized.selectOption('#language', 'auto')
  await checkLanguage('zh-CN', '普通话声调练习')
  await localized.reload()
  await checkLanguage('zh-CN', '普通话声调练习')
  await localized.setInputFiles('#file', { name: 'bad.wav', mimeType: 'audio/wav', buffer: Buffer.from('bad') })
  await localized.waitForSelector('#error:visible')
  assert.match(await localized.innerText('#error'), /无法打开音频文件/)
  await localized.selectOption('#language', 'en')
  assert.match(await localized.innerText('#error'), /Could not open the audio file/)
  await localized.close()

  const fallback = await browser.newPage({ locale: 'fr-FR' })
  await fallback.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { value: ['fr-FR', 'de-DE'], configurable: true })
  })
  await fallback.goto(url)
  await fallback.waitForSelector('html[lang="en"]')
  assert.equal(await fallback.innerText('h1'), 'Mandarin Tone Trainer')
  assert.equal(await fallback.inputValue('#language'), 'auto')
  await fallback.close()

  const secondPreference = await browser.newPage()
  await secondPreference.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { value: ['fr-FR', 'zh-TW', 'en-US'] })
  })
  await secondPreference.goto(url)
  await secondPreference.waitForSelector('html[lang="zh-CN"]')
  assert.equal(await secondPreference.innerText('h1'), '普通话声调练习')
  await secondPreference.close()

  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  console.log('Browser smoke OK. No HTTP requests.')
} finally {
  await browser.close()
}
