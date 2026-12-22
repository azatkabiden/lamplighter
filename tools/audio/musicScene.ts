import {createMixer} from '../../src/audio/core/mixer.ts'
import {createMusic,prepareMusic,type Stage,type Theme} from '../../src/audio/music/index.ts'
import {barLength} from '../../src/audio/music/score.ts'

export async function render(theme:Theme,combat=false) {
  const count=theme==='stump'?56:theme==='camp'?40:48
  const length=barLength(theme)
  const ctx=new OfflineAudioContext(2,Math.ceil((count*length+1)*44100),44100)
  const mixer=createMixer(ctx,combat?undefined:new Map())
  const start=performance.now()
  let slice=0
  const bank=await prepareMusic(ctx,ms=>{slice=Math.max(ms,slice)})
  const prep=performance.now()-start
  const bytes=[...bank.values()].flat().reduce((s,b)=>s+b.length*4,0)
  const starts:number[]=[]
  const create=ctx.createBufferSource.bind(ctx)
  ctx.createBufferSource=()=>{
    const source=create()
    const play=source.start.bind(source)
    source.start=(when=0,offset=0,duration)=>{
      starts.push(when)
      play(when,offset,duration)
    }
    return source
  }
  const music=createMusic(ctx,mixer.buses,bank,321)
  let sum=0,max=0,drift=0
  music.setTheme(theme)
  const points=Array.from({length:count},(_,i)=>ctx.suspend(.04+(i+1)*length-.075))
  const begin=performance.now()
  const rendered=ctx.startRendering()
  for(let i=1;i<=count;i++) {
    await points[i-1]
    if(theme==='camp') music.setCampStage(Math.min(5,Math.floor(i/6)) as Stage)
    if(theme==='forest') {
      if(i===8) music.setIntensity('alert')
      if(i===16) music.setIntensity('combat')
      if(i===24) music.setIntensity('boss')
      if(i===32) {
        music.setIntensity('calm')
        music.setWarm(true)
        music.stinger()
      }
    }
    if(combat&&i>=16&&i<32) {
      music.duck(1.7)
      for(let j=0;j<4;j++) {
        const at=ctx.currentTime+j*.63
        mixer.play(j%2?'swing.hammer':'heavy.windup',{at,variation:i%4})
        mixer.play('hit.sword.bark.light',{at:at+.35,variation:j,pan:j%2?.4:-.4})
      }
    }
    starts.length=0
    const before=performance.now()
    if(i===count) music.stop()
    else music.tick()
    const cost=performance.now()-before
    if(i<count) {
      const first=Math.min(...starts)
      const error=first-(.04+i*length)
      if(Math.abs(error)>1/44100) throw Error('Сдвиг такта '+i+': '+error)
      drift=Math.max(drift,Math.abs(error)*1000)
    }
    max=Math.max(cost,max)
    sum+=cost
    await ctx.resume()
  }
  const result=await rendered
  const ms=performance.now()-begin
  const pcm=new Int16Array(result.length*2)
  let delta=0
  for(let c=0;c<2;c++) result.getChannelData(c).forEach((x,i,a)=>{
    if(i) delta=Math.max(delta,Math.abs(x-a[i-1]))
    pcm[i*2+c]=Math.round(x*32767)
  })
  const raw=new Uint8Array(pcm.buffer)
  for(let i=0;i<raw.length;i+=524288) {
    let binary=''
    for(let j=i;j<Math.min(i+524288,raw.length);j+=16384)
      binary+=String.fromCharCode(...raw.subarray(j,j+16384))
    await (window as unknown as {send:(s:string)=>Promise<void>}).send(btoa(binary))
  }
  return {prep,slice,drift,bytes,mean:sum/count,max,ms,seconds:result.duration,delta}
}
