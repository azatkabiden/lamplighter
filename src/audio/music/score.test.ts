import type {Instrument} from './bank.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {barLength,score,type State} from './score.ts'

const base:State={theme:'forest',intensity:'calm',warm:false,stage:0}
for(const theme of ['camp','forest','stump'] as const) {
  test(theme+' — form longer than two minutes, repeatable by seed',()=>{
    const s={...base,theme}
    const bars=Array.from({length:64},(_,i)=>score(81,i,s))
    assert.deepEqual(bars,bars.map((_,i)=>score(81,i,s)))
    assert.notDeepEqual(bars,bars.map((_,i)=>score(82,i,s)))
    assert.ok(barLength(theme)*bars.length>120)
    const phrases=new Set<string>()
    for(let i=0;i<64;i+=8) {
      // Compare notes without dynamics and micro offsets.
      phrases.add(JSON.stringify(bars.slice(i,i+8).map(bar=>bar.map(n=>
        [Math.round(n.time*16/barLength(theme)),n.voice,n.pitch]).sort())))
    }
    assert.equal(phrases.size,8)
    for(const n of bars.flat()) {
      assert.ok(n.time>=0 && n.time<barLength(theme))
      assert.ok(n.length>0 && n.gain>0 && Number.isFinite(n.pitch))
    }
  })
}
test('Villagers add parts in order of arrival',()=>{
  const heard=new Set<Instrument>()
  const added=[]
  for(const stage of [0,1,2,3,4,5] as const) {
    const voices=new Set(score(12,1,{...base,theme:'camp',stage}).map(n=>n.voice))
    for(const v of heard) assert.ok(voices.has(v))
    added.push([...voices].filter(v=>!heard.has(v)).sort())
    for(const v of voices) heard.add(v)
  }
  assert.deepEqual(added,[['harp'],['bass','brush'],['flute'],['bell'],['strings'],['guitar']])
})
test('The beacon raises a third, keeps rhythm and adds a guitar',()=>{
  const cold=score(5,0,base), warm=score(5,0,{...base,warm:true})
  const lead=(bar:typeof cold)=>bar.filter(n=>n.voice==='flute')
  assert.deepEqual(lead(cold).map(n=>n.time),lead(warm).map(n=>n.time))
  assert.ok(lead(cold).some((n,i)=>n.pitch===65 && lead(warm)[i].pitch===66))
  assert.equal(cold.some(n=>n.voice==='guitar'),false)
  assert.ok(warm.some(n=>n.voice==='guitar'))
})
test('Rise and fall over a bar do not interrupt the melody',()=>{
  const combat:State={...base,intensity:'combat'}
  const kicks=(s:State,p:State)=>score(12,1,s,p).filter(n=>n.voice==='kick').map(n=>n.gain)
  assert.deepEqual(kicks(base,base),[])
  const up=kicks(combat,base),down=kicks(base,combat)
  assert.ok(up[0]<up[1] && up[1]<up[2])
  assert.ok(down[0]>down[1] && down[1]>down[2])
  for(const intensity of ['alert','combat','boss'] as const) {
    const melody=(s:State)=>score(12,1,s).filter(n=>n.voice==='flute').map(n=>[n.pitch,n.time])
    assert.deepEqual(melody({...base,intensity}),melody(base))
  }
})

for(const theme of ['camp','forest','stump'] as const) {
  test(theme+' — melody develops without repeating eight bars even without ornaments',()=>{
    for(const seed of [81,321]) {
      const parts=Array.from({length:8},(_,part)=>Array.from({length:8},(_,k)=>
        score(seed,8*part+k,{...base,theme}).filter(n=>n.melody).map(n=>n.pitch).join(',')))
      for(let i=1;i<8;i++) for(let j=0;j<i;j++)
        assert.ok(parts[i].filter((notes,k)=>notes!==parts[j][k]).length>=6,`${i+1} and ${j+1}`)
    }
  })
}

test('Old Man Stump: low answer, heavy step and breath',()=>{
  const bar=(i:number)=>score(321,i,{...base,theme:'stump'})
  const melody=(i:number)=>bar(i).filter(n=>n.melody).map(n=>n.pitch)
  assert.deepEqual(melody(0).slice(0,2),[57,57])
  assert.deepEqual(melody(1),[50,45])
  assert.equal(bar(3).filter(n=>n.voice==='kick').length,1)
  assert.ok(bar(3).every(n=>n.time+n.length<barLength('stump')*.65))
  const bows=(i:number)=>bar(i).filter(n=>n.voice==='strings').length
  assert.ok(bows(0)<bows(16)&&bows(16)<bows(40))
})

test('Health phase drives the push regardless of bar number',()=>{
  const boss={...base,theme:'stump'} as const
  assert.deepEqual(score(9,0,{...boss,bossPhase:1}),score(9,0,boss))
  assert.ok(score(9,0,{...boss,bossPhase:3}).length>score(9,0,boss).length)
  assert.deepEqual(score(9,64,boss),score(9,64,{...boss,bossPhase:3}))
})
