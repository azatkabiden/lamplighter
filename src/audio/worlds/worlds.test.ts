import test from 'node:test'
import assert from 'node:assert/strict'
import {barLength,score,type State,type Theme} from '../music/score.ts'
import {bedFor,syllables} from './sound.ts'
import {tempos} from './arrange.ts'

const base:State={theme:'marsh',intensity:'calm',warm:false,stage:0}
const bars=(s:State,seed=321)=>Array.from({length:64},(_,i)=>score(seed,i,s))
for(const theme of Object.keys(tempos) as Theme[]) {
  test(theme+' — восемь разных фраз, длительность и зерно',()=>{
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
test('Вальс и смена света, четыре уровня без потери мелодии',()=>{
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
test('Каждые три этажа звучание меняется и становится реже',()=>{
  let count=Infinity
  for(let floor=1;floor<=52;floor+=3) {
    const s={...base,theme:'abyss',floor} as const
    const song=bars(s)
    assert.deepEqual(song,bars({...s,floor:floor+2}))
    assert.ok(song.flat().length<count)
    count=song.flat().length
  }
})
test('Боссы развиваются сами или по здоровью',()=>{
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
test('У каждого жителя свой голос и короткая фраза',()=>{
  const instruments=new Set()
  for(const who of ['zakhar','galka','myata','iskra','tikhon','ignat'] as const) {
    const line=syllables(who,0)
    instruments.add(line[0].voice)
    assert.ok(line.every(n=>n.time+n.length<.8))
    assert.notDeepEqual(line,syllables(who,1))
  }
  assert.equal(instruments.size,6)
})
