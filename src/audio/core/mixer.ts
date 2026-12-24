import { catalog, type Bus } from '../sfx/catalog.ts'
import { pitches, rate, type Patch } from '../sfx/synth.ts'

/** sounds: часть каталога, чтобы готовить его порциями и не держать кадр. */
export function prepare(context: BaseAudioContext, sounds: Iterable<[string, { patch: Patch, peak: number }]> = catalog) {
  const buffers = new Map<string, AudioBuffer[]>()
  for (const [id,s] of sounds) {
    buffers.set(id,pitches.map((_,i)=>variant(context,s,i)))
  }
  return buffers
}
/** Один вариант звука. Все варианты всего каталога весят 140 МБ, поэтому игра готовит первый, а прочие когда звук уже прозвучал. */
export function variant(context: BaseAudioContext, s: { patch: Patch, peak: number }, index: number) {
  const data = s.patch.render(index,s.peak)
  const buffer = context.createBuffer(1,data.length,rate)
  buffer.copyToChannel(data,0)
  return buffer
}

export function choose(previous = -1, requested = Math.floor(Math.random()*4)) {
  const index = Math.trunc(requested)&3
  return index === previous ? (index+1+Math.floor(Math.random()*3))%4 : index
}

type Options = {pan?: number, gain?: number, variation?: number, at?: number}
type Played = (id: string) => void
type Voice = { volume: GainNode, base: number, sector: number, source: AudioBufferSourceNode, priority: number, start: number, end: number, id: string }

export function createMixer(context: BaseAudioContext, buffers = prepare(context), played?: Played) {
  const limiter = context.createWaveShaper()
  limiter.curve = Float32Array.from({length:8193},(_,i)=>.88*Math.tanh((i-4096)/3604))
  limiter.connect(context.destination)
  const buses = {} as Record<Bus,GainNode>
  const duck = {} as Record<Bus,GainNode>
  const names: Bus[] = ['music','combat','ambient','ui','voices']
  for (const name of names) {
    buses[name] = context.createGain()
    duck[name] = context.createGain()
    buses[name].connect(duck[name]).connect(limiter)
  }
  const last = new Map<string,number>()
  let focusTime = -Infinity
  const voices = new Set<Voice>()
  function play(id: string, {pan=0,gain=1,variation,at=context.currentTime}: Options = {}) {
    const sound = catalog.get(id)
    const variants = buffers.get(id)
    if (!sound || !variants || gain<=0 || at<0 || ![gain,pan,at].every(Number.isFinite)) return
    const now = context.currentTime
    at = Math.max(at,now)
    played?.(id)
    const index = choose(last.get(id),variation)%variants.length
    const end = at+variants[index].duration
    if (end<=at) return
    const overlaps: Voice[] = []
    const sector = pan<-.33 ? -1 : pan>.33 ? 1 : 0
    const warning = sound.priority===3
    let similar = 0, coincident = 0, background = 0
    const rapid = id==='ui.focus' && Math.abs(at-focusTime)<.18
    for (const v of voices) {
      if (v.end<=now) voices.delete(v)
      else if (at<v.end && v.start<end) {
        overlaps.push(v)
        if (v.priority!==3) background++
        if (v.id===id && v.sector===sector) {
          if (warning && Math.abs(v.start-at)<.055) return
          similar++
          if (Math.abs(v.start-at)<.025) coincident++
        }
      }
    }
    if (similar>=3 && sound.priority<2) return
    // Плотность может вырасти только на старте очередного голоса.
    const cuts = new Map<Voice,number>()
    if (overlaps.length>=32 || (warning && overlaps.length-background>=20)) {
      const starts = [at,...overlaps.map(v=>v.start).filter(t=>t>at)].sort((a,b)=>a-b)
      for (const t of starts) {
        const playing = overlaps.filter(v=>v.start<=t && t<v.end && !cuts.has(v))
        if (warning) {
          const warnings = playing.filter(v=>v.priority===3)
          if (warnings.length>=20) {
            cuts.set(warnings.reduce((a,b)=>a.start<=b.start?a:b),t)
            continue
          }
        }
        if (playing.length<32) continue
        const victim = playing.reduce((a,b)=>a.priority<=b.priority?a:b)
        if (victim.priority>sound.priority) return
        cuts.set(victim,t)
      }
    }
    const source = context.createBufferSource()
    source.buffer = variants[index]
    const volume = context.createGain()
    const density = sound.priority<2 ? background*.19 : 0
    volume.gain.value = Math.min(1,gain)*(rapid ? .708 : 1)/((1+coincident)*Math.sqrt(1+similar+density))
    const stereo = context.createStereoPanner()
    stereo.pan.value = Math.min(1,Math.max(-1,pan))
    source.connect(volume).connect(stereo).connect(buses[sound.bus])
    const voice = {volume,base:volume.gain.value,sector,source,id,priority:sound.priority,start:at,end}
    source.onended = ()=>voices.delete(voice)
    source.start(at)
    for (const [v,time] of cuts) {
      v.source.stop(time)
      v.end = time
      if (time<=v.start || time<=now) voices.delete(v)
    }
    if (warning) {
      // Распределяем запас громкости между одновременными атаками с разных сторон.
      const group = overlaps.filter(v=>v.priority===3 && Math.abs(v.start-at)<.055 && v.end>at)
      if (group.length) {
        group.push(voice)
        const scale = 1/Math.sqrt(group.length)
        for (const v of group) {
          const danger = v.id==='boss.windup' ? 1.17 : v.id==='heavy.windup' ? 1.08 : 1
          v.volume.gain.value = v.base*scale*danger
        }
      }
    }
    if (id==='ui.focus') focusTime = at
    last.set(id,index)
    voices.add(voice)
    return index
  }
  function setState({paused=false,menu=false,lowHealth=false} = {}) {
    for (const name of names) {
      const level = name==='ui' ? 1 : paused || menu ? (name==='combat' ? .12 : .42)
        : lowHealth ? (name==='combat' ? .8 : .46) : 1
      duck[name].gain.setTargetAtTime(level,context.currentTime,.035)
    }
  }
  return {play,setState,buses,get active(){
    const now = context.currentTime
    let count = 0
    for (const v of voices) if (v.start<=now && now<v.end) count++
    return count
  }}
}
