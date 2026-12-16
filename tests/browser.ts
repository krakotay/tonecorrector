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
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  const errors: string[] = [],
    requests: string[] = []
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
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
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  console.log('Browser smoke OK. No HTTP requests.')
} finally {
  await browser.close()
}
