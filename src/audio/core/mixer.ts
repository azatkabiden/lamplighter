import { catalog, spanOf, type Bus } from '../sfx/catalog.ts'
import { pitches, rate, type Patch, type Span } from '../sfx/synth.ts'

/** sounds: part of the catalog, to prepare it in portions and not hold the frame. */
export function prepare(context: BaseAudioContext, sounds: Iterable<[string, { patch: Patch, peak: number, bus: Bus, priority: number }]> = catalog) {
  const buffers = new Map<string, AudioBuffer[]>()
  for (const [id,s] of sounds) {
    buffers.set(id,pitches.map((_,i)=>variant(context,s,i,spanOf(id,s))))
  }
  return buffers
}
/** One sound variant. All variants of the catalog weigh 140 MB, so the game prepares the first, and the rest once the sound has played. */
export function variant(context: BaseAudioContext, s: { patch: Patch, peak: number }, index: number, span?: Span) {
  const data = s.patch.render(index,s.peak,undefined,span)
  const buffer = context.createBuffer(1,data.length,rate)
  buffer.copyToChannel(data,0)
  return buffer
}

export function choose(previous = -1, requested = Math.floor(Math.random()*4)) {
  const index = Math.trunc(requested)&3
  return index === previous ? (index+1+Math.floor(Math.random()*3))%4 : index
}

type Options = {pan?: number, gain?: number, variation?: number, at?: number, rate?: number}
type Played = (id: string) => void
type Voice = { volume: GainNode, base: number, sector: number, source: AudioBufferSourceNode, priority: number, start: number, end: number, id: string }

const HEADROOM = 2.5
/** Place echo: four reflections and a decaying loop. A hit gets a tail, a cave is heard at once. */
export type Room = 'open'|'camp'|'street'|'cave'|'abyss'
const ROOMS: Record<Room,[wet:number,tail:number,bright:number]> = {open:[.2,.16,1500],camp:[.16,.1,1700],street:[.34,.38,2100],cave:[.46,.56,1700],abyss:[.5,.62,1100]}
function makeRoom(context: BaseAudioContext, out: AudioNode) {
  const input = context.createGain(), tone = context.createBiquadFilter(), thin = context.createBiquadFilter(), again = context.createGain()
  tone.type = 'lowpass'
  thin.type = 'highpass'
  thin.frequency.value = 160
  input.connect(thin).connect(tone)
  for (const [seconds,pan,level] of [[.019,-.55,.6],[.031,.6,.5],[.053,-.3,.4],[.079,.35,.34]]) {
    const delay = context.createDelay(), side = context.createStereoPanner(), gain = context.createGain()
    delay.delayTime.value = seconds
    side.pan.value = pan
    gain.gain.value = level
    tone.connect(delay).connect(side).connect(gain).connect(out)
  }
  const loop = context.createDelay()
  loop.delayTime.value = .113
  tone.connect(loop).connect(again).connect(tone)
  function set(kind: Room) {
    const [wet,tail,bright] = ROOMS[kind], at = context.currentTime
    input.gain.setTargetAtTime(wet,at,.2)
    again.gain.setTargetAtTime(tail,at,.2)
    tone.frequency.setTargetAtTime(bright,at,.2)
  }
  set('open')
  return {input,set}
}

export function createMixer(context: BaseAudioContext, buffers = prepare(context), played?: Played) {
  // Soft ceiling −1.1 dB. The curve knows inputs up to 2.5: above one a bare WaveShaper would clip the wave flat.
  const limiter = context.createWaveShaper(), entry = context.createGain()
  entry.gain.value = 1/HEADROOM
  limiter.curve = Float32Array.from({length:8193},(_,i)=>.88*Math.tanh((i-4096)/4096*HEADROOM/.88))
  entry.connect(limiter).connect(context.destination)
  const room = makeRoom(context,entry)
  const buses = {} as Record<Bus,GainNode>
  const duck = {} as Record<Bus,GainNode>
  const names: Bus[] = ['music','combat','ambient','ui','voices']
  for (const name of names) {
    buses[name] = context.createGain()
    duck[name] = context.createGain()
    buses[name].connect(duck[name]).connect(entry)
  }
  duck.combat.connect(room.input)
  duck.voices.connect(room.input)
  const last = new Map<string,number>()
  let focusTime = -Infinity
  const voices = new Set<Voice>()
  function play(id: string, {pan=0,gain=1,variation,at=context.currentTime,rate:speed=1}: Options = {}) {
    const sound = catalog.get(id)
    const variants = buffers.get(id)
    if (!sound || !variants || gain<=0 || at<0 || ![gain,pan,at].every(Number.isFinite)) return
    const now = context.currentTime
    at = Math.max(at,now)
    played?.(id)
    const index = choose(last.get(id),variation)%variants.length
    // The ear recognizes four variants of frequent sounds. A small pitch shift hides the repeat.
    if (sound.priority<3 && sound.bus!=='ui') speed *= 1+(Math.random()-.5)*.09
    const end = at+variants[index].duration/speed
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
    // Density can grow only at the start of another voice.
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
    source.playbackRate.value = speed
    const volume = context.createGain()
    const density = sound.priority<2 ? background*.19 : 0
    volume.gain.value = Math.min(1,gain)*(rapid ? .708 : 1)/((1+coincident)*Math.sqrt(1+similar+density))
    const stereo = context.createStereoPanner()
    stereo.pan.value = Math.min(1,Math.max(-1,pan))
    source.connect(volume).connect(stereo).connect(buses[sound.bus])
    const voice = {volume,base:volume.gain.value,sector,source,id,priority:sound.priority,start:at,end}
    source.onended = ()=>{ voices.delete(voice); source.disconnect(); volume.disconnect(); stereo.disconnect() }
    source.start(at)
    for (const [v,time] of cuts) {
      v.source.stop(time)
      v.end = time
      if (time<=v.start || time<=now) voices.delete(v)
    }
    if (warning) {
      // Share loudness headroom between simultaneous attacks from different sides.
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
  return {play,setState,buses,setRoom:room.set,get active(){
    const now = context.currentTime
    let count = 0
    for (const v of voices) if (v.start<=now && now<v.end) count++
    return count
  }}
}
