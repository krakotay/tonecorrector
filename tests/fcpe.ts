import { demo } from '../src/demo'
import { wav } from '../src/audio'
import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

process.env.TMPDIR = resolve('.test-output')
mkdirSync(process.env.TMPDIR, { recursive: true })
const requests: string[] = []
const server = Bun.serve({
  hostname: '127.0.0.1', port: 0,
  fetch(req) {
    const path = new URL(req.url).pathname
    requests.push(path)
    if (!path.startsWith('/tonecorrector/')) return new Response(null, {status: 404})
    return new Response(Bun.file('dist/' + (path.slice('/tonecorrector/'.length) || 'index.html')))
  },
})
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome' })
try {
  const page = await browser.newPage()
  page.on('console', msg => console.log(msg.text()))
  page.on('pageerror', console.error)
  page.on('request', r => assert.equal(new URL(r.url()).origin, server.url.origin))
  await page.goto(server.url.href + 'tonecorrector/')
  const check = async (label: string) => {
    await page.waitForSelector('#detector:enabled')
    assert.equal(await page.innerText('#error'), '')
    const log = await page.innerText('#log')
    console.log(log.split('\n').slice(0,2))
    assert.ok(log.includes('mono  ' + label + ' '))
    assert.match(log, /tones=1 2 3 4/)
  }
  await check('pYIN')
  await page.selectOption('#detector', 'YIN')
  await check('YIN')
  assert.deepEqual(requests, ['/tonecorrector/'])
  for (let i = 0; i < 2; i++) {
    await page.selectOption('#detector', 'FCPE')
    await check('FCPE')
    for (const ext of ['.onnx', '.wasm']) assert.equal(requests.filter(p => p.endsWith(ext)).length, 1)
    if (!i) {
      const { pcm, rate } = demo()
      const twice = new Float32Array(pcm.length * 2)
      twice.set(pcm)
      twice.set(pcm, pcm.length)
      await page.setInputFiles('#file', {
        name: 'twice.wav', mimeType: 'audio/wav', buffer: Buffer.from(wav({ pcm: twice, rate })),
      })
      await page.waitForSelector('.row:nth-child(8)')
      await check('FCPE')
      assert.match(await page.innerText('#log'), /tones=1 2 3 4 1 2 3 4/)
    }
    await page.reload()
    await check('pYIN')
  }
} finally {
  console.log(requests)
  await browser.close()
  server.stop()
}
