class Capture extends AudioWorkletProcessor {
  length = 0
  sent = 0
  start = -1
  active = true
  constructor({ processorOptions }) {
    super()
    // The audio thread owns the entire recording. Preview delivery never
    // controls the write position or the final buffer.
    this.end = processorOptions.capacity
    this.pcm = new Float32Array(this.end)
    this.port.onmessage = () => {
      // Allow the microphone pipeline to drain after the stop gesture.
      this.end = Math.min(this.end, this.length + Math.round(sampleRate * 0.15))
    }
  }
  process(inputs) {
    if (!this.active) return false
    const input = inputs[0]?.[0]
    if (this.start < 0) {
      if (!input?.length) return true
      this.start = currentFrame
    }
    if (!input?.length || currentFrame !== this.start + this.length) {
      this.port.postMessage({ type: 'gap' })
      this.active = false
      return false
    }
    const n = Math.min(input.length, this.end - this.length)
    this.pcm.set(n === input.length ? input : input.subarray(0, n), this.length)
    this.length += n
    if (this.length === this.end) {
      this.active = false
      this.port.postMessage({
        type: 'end', pcm: this.pcm, length: this.length, elapsed: currentFrame + n - this.start,
      }, [this.pcm.buffer])
      return false
    }
    if (this.length - this.sent >= sampleRate / 10) {
      const pcm = this.pcm.slice(this.sent, this.length)
      this.port.postMessage({ type: 'preview', pcm, offset: this.sent }, [pcm.buffer])
      this.sent = this.length
    }
    return true
  }
}
registerProcessor('capture', Capture)
