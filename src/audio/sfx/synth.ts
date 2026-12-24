export const rate = 22050
const sine = Float32Array.from({length: 16384}, (_,i) => Math.sin(i*2*Math.PI/16384))
export const pitches = [.94, .98, 1.02, 1.06]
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

  /** Отсчётов в готовом звуке. */
  get size() { return Math.ceil(rate*Math.max(...this.layers.map(l => l.at+l.duration))) }

  /** room: готовое место под звук, чтобы на полтысячи звуков подряд не заводить полтысячи массивов. */
  render(variation: number, peak: number, room?: Float32Array<ArrayBuffer>) {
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
          // Верхние обертоны баса сохраняют контур атаки на маленьких динамиках.
          if (l.hz<240 && l.end<180) {
            const n = Math.ceil(340/l.hz)
            sample += .84*sine[(phase*n)&16383] + .58*sine[(phase*(n+1))&16383]
          }
        }
        if (l.pulse) sample *= .64+.36*sine[(4096+i*16384/rate*l.pulse*pitch)&16383]
        data[start+i] += l.level*env*sample
      }
    }
    peak *= this.accents?.[variation] ?? 1
    let max = 0
    for (let i=0; i<data.length; i++) max = Math.max(max, Math.abs(data[i]))
    for (let i=0; i<data.length; i++) data[i] *= peak/max
    return data
  }
}
