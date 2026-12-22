import {randomInt} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {catalog} from '../../src/audio/sfx/catalog.ts'
import {rate} from '../../src/audio/sfx/synth.ts'

const dir = '.cache/T31'
mkdirSync(dir,{recursive:true})
const axes = [1,2,3].map(i=>[...new Set([...catalog.keys()].filter(k=>k.startsWith('hit.')).map(k=>k.split('.')[i]))])
const pick = (a:string[])=>a[randomInt(a.length)]
function track(name:string,ids:string[]) {
  const pcm = new Float32Array(ids.length*rate*.8)
  ids.forEach((id,i)=>{
    const s = catalog.get(id)!
    pcm.set(s.patch.render(randomInt(4),s.peak),i*rate*.8)
  })
  execFileSync('ffmpeg',['-y','-loglevel','error','-f','f32le','-ar',String(rate),'-i','-',dir+'/'+name+'.wav'],{input:Buffer.from(pcm.buffer)})
}
for(const [name,index,reps] of [['A',1,4],['B',0,4],['C',2,14]] as const) {
  const pool = Array.from({length:reps},()=>axes[index]).flat()
  const pairs = axes[0].flatMap(w=>axes[1].map(m=>[w,m]))
  if(name==='C') while(pool.length>pairs.length) pool.splice(randomInt(pool.length),1)
  const ids = []
  while(pool.length) {
    const parts = name==='C' ? pairs.splice(randomInt(pairs.length),1)[0] : axes.map(pick)
    parts[index] = pool.splice(randomInt(pool.length),1)[0]
    ids.push('hit.'+parts.join('.'))
  }
  track(name,ids)
  writeFileSync(dir+'/'+name+'.ids',ids.join(' '))
  writeFileSync(dir+'/'+name+'.key',ids.map(id=>id.split('.')[index+1]).join(' '))
}
track('examples',[...axes[0].map(w=>'hit.'+w+'.bark.light'),...axes[1].map(m=>'hit.sword.'+m+'.light'),
  ...axes[2].map(k=>'hit.sword.bark.'+k),'step.wood','step.mud','swing.sword','ui.focus'])
