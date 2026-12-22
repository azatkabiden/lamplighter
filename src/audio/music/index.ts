import {bedFor,syllables,type Resident} from '../worlds/sound.ts'
import {sample,type Bank,type Instrument} from './bank.ts'
import {barLength,score,type State,type Theme,type Stage,type Intensity,type Note} from './score.ts'

export {prepareMusic} from './bank.ts'
export type {Theme,Stage,Intensity} from './score.ts'

type Buses = {music:GainNode,ambient:GainNode,voices?:GainNode}

export function createMusic(ctx:BaseAudioContext,buses:Buses,bank:Bank,seed:number) {
  const wanted:State={theme:'forest',intensity:'calm',stage:0,warm:false}
  let last:State|undefined
  let bar=0, boundary=Infinity, ready=0
  let timer:ReturnType<typeof setInterval>|undefined
  const active=new Set<AudioBufferSourceNode>()
  const beds=new Map<Instrument,GainNode>()
  const master=ctx.createGain()
  const low=ctx.createGain()
  low.connect(master)
  let duckUntil=0
  function duck(seconds:number) {
    if(!Number.isFinite(seconds)||seconds<=0) return
    const now=ctx.currentTime
    duckUntil=Math.max(duckUntil,now+seconds)
    low.gain.cancelScheduledValues(now)
    low.gain.setTargetAtTime(wanted.theme==='drill'?.55:.75,now,.012)
    low.gain.setTargetAtTime(1,duckUntil,.075)
  }
  master.connect(buses.music)
  // Два ранних отражения и дальний ответ с разными сторонами.
  for(const [seconds,pan,level] of [[.047,.62,.14],[.079,-.7,.11],[.36,-.4,.09]]) {
    const delay=ctx.createDelay(), side=ctx.createStereoPanner(), gain=ctx.createGain()
    delay.delayTime.value=seconds
    side.pan.value=pan
    gain.gain.value=level
    master.connect(delay).connect(side).connect(gain).connect(buses.music)
  }
  function source(voice:Instrument,pitch:number) {
    const s=ctx.createBufferSource()
    const {buffer,rate}=sample(bank,voice,pitch)
    s.buffer=buffer
    s.playbackRate.value=rate
    active.add(s)
    s.onended=()=>active.delete(s)
    return s
  }
  function play(start:number,n:Note,bus?:GainNode) {
    const s=source(n.voice,n.pitch)
    const gain=ctx.createGain(), side=ctx.createStereoPanner()
    const at=start+n.time, end=at+n.length
    const release=n.voice==='strings' ? .38:n.voice==='bass' ? .09:.21
    gain.gain.setValueAtTime(n.gain,at)
    gain.gain.setValueAtTime(n.gain,end)
    gain.gain.linearRampToValueAtTime(0,end+release)
    side.pan.value=n.pan
    s.connect(gain).connect(side).connect(bus??(n.voice==='bass'||n.voice==='kick'?low:master))
    s.start(at)
    s.stop(end+release+.01)
  }
  function ambience(at:number) {
    const bed=bedFor(wanted.theme,wanted.warm)
    for(const voice of [bed,'tape'] as const) {
      if(beds.has(voice)) continue
      const gain=ctx.createGain(), s=source(voice,60)
      gain.gain.value=0
      gain.connect(voice==='tape'?master:buses.ambient)
      s.loop=true
      s.connect(gain)
      s.start(at)
      beds.set(voice,gain)
    }
    for(const [voice,node] of beds)
      node.gain.setTargetAtTime(voice===bed ? .095:voice==='tape' ? .012:0,at,.36)
  }
  function tick() {
    const now=ctx.currentTime
    if(boundary>now+.12) return
    if(boundary<now) boundary=now+.025
    if(last?.theme!==wanted.theme) bar=0
    if(!bar||last?.warm!==wanted.warm) ambience(boundary)
    for(const n of score(seed,bar,wanted,last)) play(boundary,n)
    last={...wanted}
    bar++
    boundary+=barLength(last.theme)
  }
  function setTheme(theme:Theme) {
    wanted.theme=theme
    if(last || timer!==undefined) return
    boundary=Math.max(ctx.currentTime+.04,ready)
    tick()
    if (!('startRendering' in ctx)) timer=setInterval(tick,32)
  }
  function stop() {
    clearInterval(timer)
    timer=undefined
    const at=ctx.currentTime
    for(const node of [master,...beds.values()]) {
      node.gain.cancelScheduledValues(at)
      node.gain.setTargetAtTime(0,at,.025)
    }
    for(const s of active) s.stop(at+.18)
    active.clear()
    beds.clear()
    duckUntil=0
    low.gain.cancelScheduledValues(at)
    low.gain.setTargetAtTime(1,at,.025)
    ready=at+.19
    master.gain.setValueAtTime(1,ready)
    boundary=Infinity
    last=undefined
  }
  function stinger(kind:'beacon'|'danger'='beacon') {
    const pitches=kind==='danger'?[50,45,38]:wanted.theme==='camp'?[67,74,78,79]:[62,69,73,74]
    pitches.forEach((pitch,i)=>play(Math.max(ctx.currentTime+.01,ready),{
      voice:kind==='danger'?'strings':'bell',pitch,time:i*.16,length:1.24,gain:.112,pan:i*.12-.2
    }))
  }
  let phrase=seed
  function speak(who:Resident) {
    for(const n of syllables(who,phrase++)) play(ctx.currentTime+.01,n,buses.voices)
  }
  return {speak,setAbyssFloor:(floor:number)=>{wanted.floor=Math.max(1,Math.floor(floor))},
    setTheme,setIntensity:(level:Intensity)=>{wanted.intensity=level},
    setWarm:(warm:boolean)=>{wanted.warm=warm},setCampStage:(stage:Stage)=>{wanted.stage=stage},
    setBossPhase:(phase?:1|2|3)=>{wanted.bossPhase=phase},stinger,duck,stop,tick}
}
