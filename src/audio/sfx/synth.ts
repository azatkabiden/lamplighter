export const rate = 22050
const sine = Float32Array.from({length: 16384}, (_,i) => Math.sin(i*2*Math.PI/16384))
export const pitches = [.94, .98, 1.02, 1.06]
/** Sound loudness corridor, dB by K-weighting over 0.4 s: below the lower line raise, above the upper lower. */
export type Span = readonly [low: number, high: number]
/** A sound does not rise above this peak, beyond it the tops are compressed. */
const CEILING = .63
type Layer = {
  at: number, duration: number, hz: number, end: number, level: number,
  attack: number, noise: boolean, pulse: number
}

export class Patch {
  layers: Layer[] = []
  vary = false
  accents?: number[]

  tone(at: number, duration: number, hz: number, level: number, end = hz, attack = .003, pulse = 0) {
    this.layers.push({at, duration, hz, end, level, attack, noise: false, pulse})
    return this
  }

  air(at: number, duration: number, hz: number, level: number, attack = .002, pulse = 0) {
    this.layers.push({at, duration, hz, end: hz, level, attack, noise: true, pulse})
    return this
  }

  voice(at: number, duration: number, hz: number, end: number, level: number, pulse = 29) {
    for (const n of [1,2,3,4,5]) {
      this.tone(at, duration, hz*n, level/(n === 2 ? 1.3 : n), end*n, .018, pulse)
    }
    return this.air(at, duration, 850, level*.68, .022, pulse)
  }

  /** Samples in the finished sound. */
  get size() { return Math.ceil(rate*Math.max(...this.layers.map(l => l.at+l.duration))) }

  /** room: ready space for the sound, to avoid allocating half a thousand arrays for half a thousand sounds in a row. */
  render(variation: number, peak: number, room?: Float32Array<ArrayBuffer>, span?: Span) {
    let seed = 12683 + variation*757
    const pitch = pitches[variation]
    const data = room ? room.subarray(0,this.size).fill(0) : new Float32Array(this.size)
    const delay = this.vary ? [.88,1,.95,.83][variation] : 1
    const grit = this.vary ? [1.14,.91,.79,1.04][variation] : 1
    for (const l of this.layers) {
      const start = Math.round(l.at*rate*delay)
      const count = Math.floor(l.duration*rate)
      const attack = l.attack*rate*(this.vary ? [1.2,.72,1.45,.91][variation] : 1)
      const k = 2*Math.PI/rate
      const alpha = 1-Math.exp(-k*l.hz*pitch)
      let a = 0, b = 0, low = 0, phase = 0
      for (let i=0; i<count; i++) {
        const t = i/count
        const fade = (count-i)/(count-attack)
        const env = i<attack ? i/attack : fade*fade*fade
        let sample
        if (l.noise) {
          seed = (Math.imul(seed,1664525)+1013904223)|0
          a += alpha*(seed/2147483648-a)
          b += alpha*(a-b)
          low += alpha*.24*(b-low)
          sample = (b-low)*grit
        } else {
          const bend = (1-t)*(1-t)
          phase += 16384/rate*pitch*(l.end+(l.hz-l.end)*bend*bend)
          sample = sine[phase&16383]
          // Upper bass overtones keep the attack contour on small speakers.
          if (l.hz<240 && l.end<180) {
            const n = Math.ceil(340/l.hz)
            sample += .84*sine[(phase*n)&16383] + .58*sine[(phase*(n+1))&16383]
          }
        }
        if (l.pulse) sample *= .64+.36*sine[(4096+i*16384/rate*l.pulse*pitch)&16383]
        data[start+i] += l.level*env*sample
      }
    }
    if (span) cut(data,62)
    peak *= this.accents?.[variation] ?? 1
    let max = 0
    for (let i=0; i<data.length; i++) max = Math.max(max, Math.abs(data[i]))
    let gain = peak/max
    if (span) {
      const loud = heard(data)+20*Math.log10(gain), want = Math.min(span[1],Math.max(span[0],loud))
      gain *= 10**((want-loud)/20)
      // A sharp peak keeps a heavy hit from the needed loudness: softly compress the tops, the body stays.
      if (gain*max>CEILING) {
        for (let i=0; i<data.length; i++) data[i] = CEILING*Math.tanh(data[i]*gain/CEILING)
        gain = 1
      }
    }
    for (let i=0; i<data.length; i++) data[i] *= gain
    return data
  }
}

/** Low cut: a speaker does not play hum below 60 Hz, but it eats headroom. */
function cut(x: Float32Array, hz: number) {
  const w = 2*Math.PI*hz/rate, alpha = Math.sin(w)/Math.SQRT2, c = Math.cos(w), a0 = 1+alpha
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i=0; i<x.length; i++) {
    const v = x[i], y = ((1+c)/2*(v-2*x1+x2)+2*c*y1-(1-alpha)*y2)/a0
    x2 = x1; x1 = v; y2 = y1; y1 = y
    x[i] = y
  }
}
/** Loudest 0.4 seconds by K-weighting (BS.1770). */
function heard(x: Float32Array) {
  const n = Math.round(.4*rate), sums = new Float64Array(x.length+1)
  const f = Math.tan(Math.PI*1681.97/rate), q = .7072, v = 1.58486, b = 1.2587, a0 = 1+f/q+f*f
  const h = Math.tan(Math.PI*38.135/rate), p = .5003, c0 = 1+h/p+h*h
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, best = 0
  for (let i=0; i<x.length; i++) {
    const s = x[i]
    const y = ((v+b*f/q+f*f)*s+2*(f*f-v)*x1+(v-b*f/q+f*f)*x2-2*(f*f-1)*y1-(1-f/q+f*f)*y2)/a0
    const z = y-2*y1+y2-(2*(h*h-1)*z1+(1-h/p+h*h)*z2)/c0
    x2 = x1; x1 = s; y2 = y1; y1 = y; z2 = z1; z1 = z
    sums[i+1] = sums[i]+z*z
    best = Math.max(best,sums[i+1]-sums[Math.max(0,i+1-n)])
  }
  return -.691+10*Math.log10(best/n+1e-12)
}
