import { expect, test } from 'bun:test'
import { runInNewContext } from 'node:vm'
import worklet from '../src/capture.worklet.js' with { type: 'text' }

function simulate(rate: number, capacity: number) {
  type Message = {type: string; pcm: Float32Array; length: number; elapsed: number}
  const messages: Message[] = []
  class Processor {
    port = {
      onmessage: () => {},
      postMessage(data: Message, transfer: ArrayBuffer[] = []) {
        // Queue previews without consuming them until recording has stopped.
        messages.push(structuredClone(data, { transfer }))
      },
    }
  }
  let capture!: Processor & { process(input: Float32Array[][]): boolean }
  const context = {
    currentFrame: 1024, sampleRate: rate, AudioWorkletProcessor: Processor,
    registerProcessor(_: string, Capture: new (options: unknown) => typeof capture) {
      capture = new Capture({ processorOptions: { capacity } })
    },
  }
  runInNewContext(worklet, context)
  return { capture, context, messages }
}

test('AudioWorklet сохраняет каждый отсчёт без чтения предпросмотра, включая конец', () => {
  for (const rate of [44100, 48000]) {
    for (const manual of [true, false]) {
      const capacity = rate * 60
      const { capture, context, messages } = simulate(rate, capacity)
      const input = Float32Array.from({ length: capacity + 128 }, (_, i) => (i % 8191) / 8192)
      const stopAt = 128 * 151
      for (let i = 0; i < capacity; i += 128) {
        if (manual && i === stopAt) capture.port.onmessage()
        const running = capture.process([[input.subarray(i, i + 128)]])
        context.currentFrame += 128
        if (!running) break
      }
      const end = messages.at(-1)!
      const length = manual ? stopAt + Math.round(0.15 * rate) : capacity
      expect(end.type).toBe('end')
      expect(end.length).toBe(length)
      expect(end.elapsed).toBe(length)
      expect(Buffer.compare(Buffer.from(end.pcm.buffer, 0, length * 4),
        Buffer.from(input.buffer, 0, length * 4))).toBe(0)
    }
  }
})

test('AudioWorklet сообщает о пропуске блока или потере входа', () => {
  for (const missing of [true, false]) {
    const { capture, context, messages } = simulate(48000, 48000)
    const input = [[new Float32Array(128)]]
    capture.process(input)
    context.currentFrame += missing ? 128 : 256
    expect(capture.process(missing ? [[]] : input)).toBe(false)
    expect(messages.at(-1)?.type).toBe('gap')
  }
})
