import { mkdirSync, copyFileSync } from 'node:fs'

const runtime = 'node_modules/onnxruntime-web/dist/'
const assets: Record<string, string> = {
  'fcpe.onnx': 'models/fcpe.onnx',
  'LICENSE': 'models/LICENSE',
  'ORT-LICENSE.txt': 'models/ORT-LICENSE.txt',
  'fcpe.worker.js': 'src/fcpe.worker.js',
  'ort.wasm.min.mjs': runtime + 'ort.wasm.min.mjs',
  'ort-wasm-simd-threaded.mjs': runtime + 'ort-wasm-simd-threaded.mjs',
  'ort-wasm-simd-threaded.wasm': runtime + 'ort-wasm-simd-threaded.wasm',
}
if (Bun.argv.includes('--dev')) {
  const { default: page } = await import('./src/index.html')
  const server = Bun.serve({
    port: Number(process.env.PORT ?? 0),
    routes: {
      '/': page,
      ...Object.fromEntries(Object.entries(assets).map(([name, path]) =>
        ['/fcpe/' + name, () => new Response(Bun.file(path))])),
    },
    development: { hmr: true },
  })
  console.log(server.url.href)
} else {
  mkdirSync('dist/fcpe', { recursive: true })
  for (const [name, path] of Object.entries(assets)) copyFileSync(path, 'dist/fcpe/' + name)
}
