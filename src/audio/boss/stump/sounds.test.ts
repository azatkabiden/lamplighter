import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bossAttacks} from '../../../data/bosses.ts'
import {sounds} from './index.ts'

test('звуки деда: не хрипят, не молчат, начинаются сразу и кончаются тишиной', () => {
  for (const [id,s] of Object.entries(sounds)) for (let v=0;v<3;v++) {
    const data = s.patch.render(v,s.peak!), top = (from: number, to: number) => data.subarray(from,to).reduce((m,x) => Math.max(m,Math.abs(x)),0)
    assert(data.every(Number.isFinite) && top(0,data.length) <= .891,id)
    assert(top(0,2646) > s.peak!*.03,id+' начинается с тишины')
    assert(top(data.length-60,data.length) < s.peak!*.1,id+' обрывается')
  }
})
test('у каждой атаки слышны замах и удар, замах длится ровно сам замах', () => {
  for (const a of bossAttacks.filter(a => a.id.startsWith('stump.'))) {
    const s = sounds[a.id+'.windup'], time = Math.max(...s.patch.layers.map(l => l.at+l.duration))
    assert(time <= a.windup+.02 && time > a.windup*.7,`${a.id}: ${time}`)
    assert(sounds[a.id],a.id)
  }
})
