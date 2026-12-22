import {createMixer,prepare} from '../../src/audio/core/mixer.ts'

export async function render() {
  const ctx = new OfflineAudioContext(2,48000*16,48000)
  const start = performance.now()
  const bank = prepare(ctx)
  const ms = performance.now()-start
  let bytes = 0
  for (const variants of bank.values()) for (const buffer of variants) bytes+=buffer.length*4
  const mixer = createMixer(ctx,bank)
  const enemies = ['rustle','spitter','shield','snuffer','heavy']
  const queue: {at:number,id:string,pan:number,gain:number}[] = []
  const counts = new Map<string,number>()
  const cue = (at:number,id:string,pan=0,gain=1)=>{
    queue.push({at,id,pan,gain})
  }
  for(let i=0;i<20;i++) {
    const t = i*.168+.054*Math.sin(i*3.71)
    const pan = ((i*7)%11-5)/6
    const name = enemies[[0,2,1,0,3,4,1,2,0,4,1,3,0,2,1,2,3,0,4,1][i]]
    cue(t,name+'.windup',pan)
    cue(t+.015,name+'.voice',pan,.56)
    cue(t+.45,i%3===0?'hit.axe.stone.heavy':'hit.sword.bark.light',pan)
    cue(t+.52,name+'.death',pan,.74)
  }
  for(let i=0;i<3;i++) {
    const t = 4.65+i*.75
    cue(t,'swing.hammer')
    cue(t+(i===2?.45:.3375),'hit.hammer.stone.'+['light','heavy','crit'][i])
  }
  cue(7.5,'chest')
  for(let i=0;i<5;i++) cue(7.95+i*.088,'embers',(i-2)*.24)
  cue(8.47,'loot.legendary')
  cue(10.7,'campfire',-.48)
  cue(10.9,'lantern')
  cue(11.62,'beacon')
  for(const {at,id,pan,gain} of queue.sort((a,b)=>a.at-b.at)) {
    const variation = counts.get(id)??1
    counts.set(id,(variation+1)%4)
    if(mixer.play(id,{at,pan,gain,variation})===undefined) throw Error(id)
  }
  const result = await ctx.startRendering()
  const errors: string[] = []
  const invalid = createMixer(new OfflineAudioContext(2,48000,48000),bank)
  for(const key of ['gain','pan','at']) for(const value of [NaN,Infinity,-Infinity]) {
    try {
      if(invalid.play('boss.windup',{[key]:value})!==undefined) errors.push(key)
    } catch { errors.push('Исключение '+key) }
  }
  if(invalid.active || invalid.play('roll')===undefined) errors.push('Зависшие голоса')
  const stressContext = new OfflineAudioContext(2,48000,48000)
  const stress = createMixer(stressContext,bank)
  for(let i=0;i<32;i++) stress.play('swing.hammer',{pan:-1,at:0})
  if(stress.active!==32 || stress.play('hit.sword.bark.light')!==undefined) throw Error('Приоритет')
  stress.play('ui.focus',{at:.9})
  if(stress.play('hit.sword.bark.light',{at:0})!==undefined || stress.active!==32) errors.push('Пересечение интервалов')
  const reverse = createMixer(new OfflineAudioContext(2,48000,48000),bank)
  for(let i=0;i<32;i++) reverse.play('swing.hammer',{at:.15})
  if(reverse.active!==0 || reverse.play('hit.sword.bark.light',{at:0})!==undefined) errors.push('Будущие голоса')
  stress.play('heavy.windup',{pan:-1})
  if(stress.active!==32) errors.push('Лимит')
  const loud = await stressContext.startRendering()
  if(loud.getChannelData(0).some(x=>Math.abs(x)>.89)) throw Error('Ограничитель')
  if(loud.getChannelData(1).subarray(0,40000).some(x=>Math.abs(x)>1e-6)) errors.push('Лишний голос справа')
  async function measure(state: Parameters<typeof mixer.setState>[0], id='roll') {
    const check = new OfflineAudioContext(2,48000,48000)
    const m = createMixer(check,bank)
    m.setState(state)
    m.play(id,{at:.25,pan:-1,variation:1})
    const data = await check.startRendering()
    if(data.getChannelData(1).some(x=>Math.abs(x)>1e-6)) throw Error('Панорама')
    return data.getChannelData(0).reduce((sum,x)=>sum+x*x,0)
  }
  const base = await measure({})
  if(!base || await measure({paused:true})>base*.02 || await measure({menu:true})>base*.02
    || await measure({lowHealth:true})>base*.7
    || await measure({paused:true},'ui.accept')!==await measure({},'ui.accept')) throw Error('Приглушение')
  const crowdContext = new OfflineAudioContext(2,48000*3,48000)
  const crowd = createMixer(crowdContext,bank)
  for(let i=0;i<30;i++) for(let j=0;j<32;j++) crowd.play('rustle.windup',{at:i/10,variation:j%2})
  const crowdAudio = await crowdContext.startRendering()
  const stereo = new OfflineAudioContext(2,24000,48000)
  const directions = createMixer(stereo,bank)
  for(let i=0;i<32;i++) directions.play('rustle.windup',{pan:i===31?1:-1,variation:i%4})
  if(directions.active!==2) errors.push('Дубли замаха')
  const pair = await stereo.startRendering()
  const levels = [0,1].map(c=>10*Math.log10(pair.getChannelData(c).reduce((a,x)=>a+x*x,0)/pair.length))
  if(Math.abs(levels[0]-levels[1])>4 || Math.min(...levels)<-36) errors.push('Направление')
  const menu = new OfflineAudioContext(2,48000,48000)
  const ui = createMixer(menu,bank)
  for(const [at,variation] of [[0,0],[.4,1],[.52,0]]) ui.play('ui.focus',{at,variation})
  const clicks = (await menu.startRendering()).getChannelData(0)
  const energy = (start:number)=>clicks.subarray(start,start+4800).reduce((a,x)=>a+x*x,0)
  const drop = 10*Math.log10(energy(24960)/energy(0))
  if(!(Math.abs(drop+3)<.1)) errors.push('Быстрый перебор')
  const long = new OfflineAudioContext(2,48000*40,48000)
  const sword = createMixer(long,bank)
  for(let i=0,t=0;t<39.8;i++) {
    const duration = i%3===2 ? .54 : .38
    const variation = [0,2,1,3,2,0,3,1][i%8]
    sword.play('swing.sword',{at:t,variation})
    sword.play('hit.sword.bark.'+(i%3===2?'heavy':'light'),{at:t+.45*duration,variation})
    t+=duration
  }
  const repeated = encode(await long.startRendering())
  const fights = []
  const types = [...enemies,'boss']
  const five = new OfflineAudioContext(2,48000,48000)
  const warningMix = createMixer(five,bank)
  enemies.forEach((name,j)=>warningMix.play(name+'.windup',{pan:j%3-1,variation:j%4}))
  if(warningMix.active!==5) errors.push('Число замахов')
  const combined = await five.startRendering()
  // Ищем каждый исходный сигнал в обоих каналах нормированной корреляцией.
  const matches = []
  for(const [j,name] of enemies.entries()) {
    const single = new OfflineAudioContext(2,48000,48000)
    createMixer(single,bank).play(name+'.windup',{pan:-1,variation:j%4})
    const ref = (await single.startRendering()).getChannelData(0)
    const power = ref.reduce((a,x)=>a+x*x,0)
    const [left,right] = [0,1].map(c=>{
      const channel = combined.getChannelData(c)
      const energy = channel.reduce((a,x)=>a+x*x,0)
      return ref.reduce((a,x,i)=>a+x*channel[i],0)/Math.sqrt(power*energy)
    })
    matches.push([name,left,right])
    const side = j%3-1
    if(Math.max(left,right)<.25 || (side===0 ? Math.min(left,right)<.2 : side*(right-left)<.2))
      errors.push('Слабый сигнал или потеря стороны '+name)
  }
  for(const count of [0,1,8,32,5,8,32]) {
    const mixed = fights.length>=4
    const arena = new OfflineAudioContext(2,48000*3,48000)
    const battle = createMixer(arena,bank)
    for(let i=0;i<30;i++) {
      const options = {at:i/10,variation:i%4}
      for(let j=0;j<count;j++) {
        const name = mixed ? types[j%6] : 'rustle'
        const pan = count===5 ? j%3-1 : mixed ? Math.floor(j/6)%3-1 : 0
        if(battle.play(name+'.windup',{...options,pan})===undefined && count===5) errors.push('Пропал '+name)
      }
      if(i%3===0 && battle.play('swing.sword',options)===undefined) errors.push('Взмах')
      if(i%3===1 && battle.play('hit.sword.bark.heavy',options)===undefined) errors.push('Попадание')
    }
    fights.push(encode(await arena.startRendering()))
  }
  return {ms,bytes,repeated,drop,matches,five:encode(combined),pcm:encode(result),burst:encode(crowdAudio),errors,levels,fights}
}

function encode(buffer: AudioBuffer) {
  const pcm = new Int16Array(buffer.length*2)
  for(let c=0;c<2;c++) buffer.getChannelData(c).forEach((x,i)=>pcm[i*2+c]=Math.round(x*32767))
  const raw = new Uint8Array(pcm.buffer)
  let binary = ''
  for(let i=0;i<raw.length;i+=16384) binary += String.fromCharCode(...raw.subarray(i,i+16384))
  return btoa(binary)
}
