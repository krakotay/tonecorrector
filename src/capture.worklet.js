class Capture extends AudioWorkletProcessor {
  pcm = new Float32Array(2048)
  n = 0
  active = true
  constructor() {
    super()
    this.port.onmessage = () => {
      this.active = false
      if (this.n > 0) this.port.postMessage(this.pcm.slice(0, this.n))
      this.port.postMessage('end')
    }
  }
  process(inputs) {
    if (!this.active) return false
    const input = inputs[0]?.[0]
    if (input) {
      for (const value of input) {
        this.pcm[this.n++] = value
        if (this.n === this.pcm.length) {
          this.port.postMessage(this.pcm)
          this.n = 0
        }
      }
    }
    return true // Unwritten output stays silent.
  }
}
registerProcessor('capture', Capture)
