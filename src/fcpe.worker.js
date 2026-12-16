// Served beside the pinned WASM-only ONNX Runtime build.
import * as ort from './ort.wasm.min.mjs'

async function binary(name, version) {
  const url = new URL(name + '?v=' + version, self.location.href).href
  let cache
  try {
    cache = await caches.open('tonelab-fcpe-v1')
    const hit = await cache.match(url)
    if (hit) return await hit.arrayBuffer()
  } catch { /* Private browsing can disable Cache Storage. */ }
  const response = await fetch(url)
  if (!response.ok) throw new Error(name + ' HTTP ' + response.status)
  const data = await response.arrayBuffer()
  if (name.endsWith('.onnx') && data.byteLength !== 47798721) throw new Error(name)
  try {
    await cache?.put(url, new Response(data))
  } catch { /* A full cache must not prevent inference. */ }
  return data
}

let session
async function predict(samples) {
  const result = []
  // Bound memory for minute-long recordings. Keep 300 ms of context
  // on either side of internal boundaries, on the same 160-sample grid.
  for (let start = 0; start < samples.length; start += 64000) {
    const offset = Math.max(0, start - 4800)
    const audio = samples.subarray(offset, start + 64000 + 4800)
    const { salience } = await session.run({ audio: new ort.Tensor('float32', audio, [1, audio.length]) })
    const values = salience.data
    const first = (start - offset) / 160
    for (let i = first; i < Math.min(first + 400, values.length / 360); i++) {
      const row = values.subarray(i * 360, (i + 1) * 360)
      let peak = 0
      for (let j = 1; j < 360; j++) if (row[j] > row[peak]) peak = j
      let weight = 0, sum = 0
      for (let j = Math.max(0, peak - 4); j <= Math.min(359, peak + 4); j++) {
        sum += j * row[j]
        weight += row[j]
      }
      const hz = 32.7 * (1975.5 / 32.7) ** (sum / weight / 359)
      result.push(row[peak] > 0.33 && hz >= 65 && hz <= 500 ? { hz, quality: row[peak] } : null)
    }
  }
  return result
}

self.onmessage = async ({ data }) => {
  try {
    if (!session) {
      ort.env.wasm.numThreads = 1
      ort.env.wasm.wasmPaths = new URL('./', self.location.href).href
      const [model, wasm] = await Promise.all([
        binary('fcpe.onnx', '1a36aeb24b86'),
        binary('ort-wasm-simd-threaded.wasm', '1.22.0'),
      ])
      ort.env.wasm.wasmBinary = wasm
      session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] })
    }
    self.postMessage(await predict(data))
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
