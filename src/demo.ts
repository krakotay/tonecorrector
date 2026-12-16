// Four synthetic vowel-like sounds. No labels or expected contours are
// passed to the detector. Playback and visualization use this very PCM.
export function demo() {
  const rate = 48000
  const pcm = new Float32Array(4 * rate)
  const curves = [
    (x: number) => 222 + 3 * Math.sin(5 * x) - 2 * x,
    (x: number) => 145 + 79 * x ** 1.65 - 4 * Math.sin(6 * x),
    (x: number) => 114 + 65 * (2 * x - 1) ** 2 + 20 * x,
    (x: number) => 231 - 108 * x ** 1.24 + 3 * Math.sin(6 * x),
  ]
  curves.forEach((curve, k) => {
    let phase = 0
    for (let i = 0; i < rate * 0.78; i++) {
      const t = i / rate,
        x = t / 0.78
      phase += (2 * Math.PI * curve(x)) / rate
      const env =
        Math.sin(Math.PI * x) ** 0.64 * (0.8 + 0.13 * Math.sin(x * 11 + k) + 0.055 * Math.cos(x * 31 + k))
      const sound =
        Math.sin(phase) + 0.47 * Math.sin(2 * phase) + 0.31 * Math.sin(3 * phase) + 0.16 * Math.sin(5 * phase)
      pcm[Math.round((k + 0.11) * rate) + i] = 0.52 * env * sound
    }
  })
  return { pcm, rate }
}
