import test from 'node:test'
import assert from 'node:assert/strict'
import {barLength,score,type State,type Theme} from '../music/score.ts'
import {bedFor,syllables} from './sound.ts'
import {tempos} from './arrange.ts'

const base:State={theme:'marsh',intensity:'calm',warm:false,stage:0}
const bars=(s:State,seed=321)=>Array.from({length:64},(_,i)=>score(seed,i,s))
for(const theme of Object.keys(tempos) as Theme[]) {
  test(theme+' — eight different phrases, duration and seed',()=>{
    const s={...base,theme}
    const song=bars(s)
    assert.ok(64*barLength(theme)>120)
    assert.deepEqual(song,bars(s))
    assert.notDeepEqual(song,bars(s,42))
    for(const n of song.flat()) {
      assert.ok(n.time>=0&&n.time<barLength(theme))
      assert.ok(n.length>0&&n.gain>0&&Number.isFinite(n.pitch))
    }
    const melody=song.map(bar=>bar.filter(n=>n.melody).map(n=>n.pitch).join())
    for(let i=8;i<64;i+=8) for(let j=0;j<i;j+=8)
      assert.ok(melody.slice(i,i+8).filter((n,k)=>n!==melody[j+k]).length>=6)
  })
}
test('Waltz and light change, four levels without losing the melody',()=>{
  assert.equal(barLength('city'),180/88)
  const beds=new Set()
  for(const theme of ['marsh','mine','pass','city','abyss'] as const) {
    const s={...base,theme}
    for(const warm of [false,true]) {
      beds.add(bedFor(theme,warm))
      let count=0
      for(const intensity of ['calm','alert','combat','boss'] as const) {
        const notes=bars({...s,warm,intensity}).flat()
        assert.ok(notes.length>count)
        count=notes.length
        assert.equal(notes.some(n=>n.voice==='guitar'),warm)
        const melody=notes.filter(n=>n.melody)
        const cold=bars(s).flat().filter(n=>n.melody)
        assert.deepEqual(melody.map(n=>n.time),cold.map(n=>n.time))
        assert.equal(melody.some((n,i)=>n.pitch>cold[i].pitch),warm)
      }
    }
  }
  assert.equal(beds.size,10)
})
test('Every three floors the sound changes and grows sparser',()=>{
  let count=Infinity
  for(let floor=1;floor<=52;floor+=3) {
    const s={...base,theme:'abyss',floor} as const
    const song=bars(s)
    assert.deepEqual(song,bars({...s,floor:floor+2}))
    assert.ok(song.flat().length<count)
    count=song.flat().length
  }
})
test('Bosses develop on their own or by health',()=>{
  for(const theme of ['toad','drill','owl','snuffer'] as const) {
    const s={...base,theme}
    let count=0
    for(const bossPhase of [1,2,3] as const) {
      const song=bars({...s,bossPhase})
      const start=[0,16,40][bossPhase-1]
      assert.deepEqual(song[start],score(321,start,s))
      assert.ok(song.flat().length>count)
      count=song.flat().length
    }
  }
})
test('Each villager has their own voice and short phrase',()=>{
  const instruments=new Set()
  for(const who of ['zahar','galka','mint','spark','tikhon','ignat'] as const) {
    const line=syllables(who,0)
    instruments.add(line[0].voice)
    assert.ok(line.every(n=>n.time+n.length<.8))
    assert.notDeepEqual(line,syllables(who,1))
  }
  assert.equal(instruments.size,6)
})

test('The Drill listens before a series, the pickaxe answers between notes',()=>{
  const song=bars({...base,theme:'drill',bossPhase:3})
  for(const [i,bar] of song.entries()) {
    assert.equal(bar.filter(n=>n.voice==='cello').length,1)
    if(i%4===3) {
      assert.ok(bar.every(n=>n.time+n.length<barLength('drill')*.45))
    } else {
      const hits=bar.filter(n=>n.voice==='steel')
      assert.ok(hits.length>=(i%4===0?4:2))
      assert.ok(hits.every(hit=>bar.every(n=>!n.melody||Math.abs(n.time-hit.time)>.06)))
    }
  }
})

test("The Snuffer has the city's three notes, a low answer and four memories",()=>{
  const song=bars({...base,theme:'snuffer'})
  assert.deepEqual(song[0].filter(n=>n.melody).map(n=>n.pitch),[69,64,60])
  assert.ok(song[1].some(n=>n.voice==='guitar'&&n.pitch<57&&n.time>1))
  for(const [i,voice] of ['cello','reed','crystal','flute'].entries())
    assert.ok(song[40+i*2].filter(n=>n.voice===voice).length>=4)
})

test('Credits open with four bars of harp, the camp joins on the fifth',()=>{
  const song=bars({...base,theme:'credits'})
  assert.ok(song.slice(0,4).flat().every(n=>n.voice==='harp'))
  assert.ok(song[4].some(n=>n.voice==='guitar'))
})

test('In the Abyss after floor 22 only single plucks remain',()=>{
  const count=(floor:number)=>bars({...base,theme:'abyss',warm:true,floor}).flat().filter(n=>n.voice==='guitar').length
  assert.ok(count(21)>count(22)&&count(22)>count(40)&&count(40)>count(52))
})
