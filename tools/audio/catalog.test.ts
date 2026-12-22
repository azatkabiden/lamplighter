import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../../src/audio/sfx/catalog.ts'
import {rate,pitches} from '../../src/audio/sfx/synth.ts'
import {choose} from '../../src/audio/core/mixer.ts'
import {eventSound} from '../../src/audio/sfx/events.ts'

const size = 1024
const cos = Float64Array.from({length:size},(_,i)=>Math.cos(2*Math.PI*i/size))
const sin = Float64Array.from({length:size},(_,i)=>Math.sin(2*Math.PI*i/size))
function spectrum(samples: Float32Array) {
  const re = new Float64Array(size), im = new Float64Array(size)
  const power = new Float64Array(size/2)
  for(let offset=-size/2;offset<samples.length;offset+=size/2) {
    im.fill(0)
    for(let i=0,j=0;i<size;i++) {
      re[j] = (samples[offset+i]??0)*(1-cos[i])
      let bit = size/2
      while(j&bit) { j^=bit; bit>>=1 }
      j|=bit
    }
    for(let step=1;step<size;step*=2) {
      for(let base=0;base<size;base+=2*step) for(let j=0;j<step;j++) {
        const a = base+j, b = a+step, k = j*size/(2*step)
        const x = re[b]*cos[k]+im[b]*sin[k], y = im[b]*cos[k]-re[b]*sin[k]
        re[b] = re[a]-x
        im[b] = im[a]-y
        re[a] += x
        im[a] += y
      }
    }
    for(let i=0;i<power.length;i++) power[i]+=re[i]*re[i]+im[i]*im[i]
  }
  let peak=0, high=0,total=0
  for(let i=0;i<power.length;i++) {
    if(power[i]>power[peak]) peak=i
    if(i*rate/size>8000) high+=power[i]
    total+=power[i]
  }
  return {hz:peak*rate/size,ratio:high/total}
}

test('Каталог, спектр, пики и четыре различимых варианта',()=>{
  let highest=0, brightest=0, largest=0, bytes=0
  assert.deepEqual(pitches,[.94,.98,1.02,1.06])
  for(const [id,s] of catalog) {
    const variants: Float32Array[] = []
    for(let i=0;i<4;i++) {
      const data = s.patch.render(i,s.peak)
      bytes+=data.byteLength
      let peak=0,energy=0
      for(let j=0;j<data.length;j++) {
        peak=Math.max(peak,Math.abs(data[j]))
        energy+=data[j]*data[j]
      }
      assert(peak>0 && 20*Math.log10(peak)<=-1,id)
      for(const prev of variants) {
        let diff=0
        for(let j=0;j<data.length;j++) diff+=(data[j]-prev[j])**2
        assert(diff/energy>.01,id)
      }
      variants.push(data)
      const {hz,ratio} = spectrum(data)
      highest=Math.max(highest,hz)
      brightest=Math.max(brightest,ratio)
      largest=Math.max(largest,peak)
      assert(hz<3000 && ratio<.01,`${id} ${hz} ${ratio}`)
    }
  }
  console.log({sounds:catalog.size,highest,brightest,largest,bytes})
  assert(bytes<=60e6)
})
test('Вариант не повторяется даже при явном запросе',()=>{
  for(let i=0;i<4;i++) for(let j=0;j<4;j++) {
    assert.notEqual(choose(i,j),i)
    if(i!==j) assert.equal(choose(i,j),j)
  }
})
test('Покрытие событий боя',()=>{
  for(const weapon of ['sword','daggers','hammer','spear','scythe','axe','censer','gloves']) {
    assert(catalog.has(eventSound.swing(weapon)))
    for(const material of ['bark','ice','stone','metal','cloth']) for(const kind of ['light','heavy','crit'])
      assert(catalog.has(eventSound.hit(weapon,material,kind)))
  }
  for(const weapon of ['bow','crossbow','sling','wand','disc'])
    for(const f of [eventSound.shoot,eventSound.flight,eventSound.impact]) assert(catalog.has(f(weapon)))
  for(const enemy of ['rustle','spitter','shield','snuffer','heavy','boss'])
    for(const f of [eventSound.windup,eventSound.alert,eventSound.kill]) assert(catalog.has(f(enemy)))
  for(const id of Object.values(eventSound)) if(typeof id==='string') assert(catalog.has(id))
})

// Фильтр Баттерворта четвёртого порядка, две секции второго порядка.
function laptopLoss(data: Float32Array) {
  const energy = (x: Float32Array)=>x.reduce((sum,v)=>sum+v*v,0)
  const filtered = data.slice()
  const w = 2*Math.PI*180/rate
  for(const q of [.5411961,1.306563]) {
    const alpha = Math.sin(w)/(2*q)
    const b = (1+Math.cos(w))/2
    let x1=0,x2=0,y1=0,y2=0
    for(let i=0;i<data.length;i++) {
      const x = filtered[i]
      const y = (b*(x-2*x1+x2)+2*Math.cos(w)*y1-(1-alpha)*y2)/(1+alpha)
      filtered[i]=y
      x2=x1
      x1=x
      y2=y1
      y1=y
    }
  }
  return 10*Math.log10(energy(data)/energy(filtered))
}

test('Слышимость на динамиках с частотой среза 180 Гц',()=>{
  const losses: Record<string,number> = {}
  for(const [id,s] of catalog) {
    losses[id] = Math.max(...pitches.map((_,i)=>laptopLoss(s.patch.render(i,s.peak))))
  }
  for(const id of ['death','boss.voice','boss.windup','heavy.voice','heavy.windup','purr','hit.hammer.cloth.heavy'])
    console.log(id,losses[id].toFixed(2),'дБ')
  const fails = Object.entries(losses).filter(([id,loss])=>loss>(/^(death|(heavy|boss)\.(voice|windup))$/.test(id)?3:4))
  console.log(Object.entries(losses).sort((a,b)=>b[1]-a[1]).slice(0,8))
  assert.deepEqual(fails,[])
})
