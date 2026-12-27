import assert from 'node:assert/strict'
import {test} from 'node:test'
import {foeAttacks,guardAttacks,guards} from '../../../data/foes.ts'
import {sounds} from './index.ts'

const attacksOf = (id: string) => guards[id] ? guardAttacks.filter(a => guards[id].attacks.includes(a.id)) : foeAttacks.filter(a => a.id.startsWith(id+'.'))
test('mine sounds: no clipping, not mute, start at once and end in silence', () => {
  for (const [id,s] of Object.entries(sounds)) for (let v=0;v<4;v++) {
    const data = s.patch.render(v,s.peak!), top = (from: number, to: number) => data.subarray(from,to).reduce((m,x) => Math.max(m,Math.abs(x)),0)
    assert(data.every(Number.isFinite) && top(0,data.length) <= .891,id)
    assert(top(0,2646) > s.peak!*.03,id+' starts with silence')
    assert(top(data.length-60,data.length) < s.peak!*.1,id+' cuts off')
  }
})
/** What a windup sounds like if not the foe's common sound. */
const OWN: Record<string,string> = {'overseer.whistle': 'overseer.breath', 'choir.beat': 'choir.low', 'shard.fan': 'shard.crackle', 'stonemason.throw': 'stonemason.heave', 'stonemason.sweep': 'stonemason.drag'}
test('windup sound lasts no longer than the windup', () => {
  for (const id of ['shard','stonemason','flitter','overseer','choir']) for (const a of attacksOf(id)) {
    const s = sounds[OWN[a.id] ?? id+'.windup'], time = Math.max(...s.patch.layers.map(l => l.at+l.duration))
    assert(time <= a.windup+.1 && time > a.windup*.6,`${a.id}: ${time}`)
  }
})
test("the Choir's three notes go up", () => {
  const hz = ['choir.low','choir.mid','choir.high'].map(id => sounds[id].patch.layers[0].hz)
  assert(hz[0] < hz[1] && hz[1] < hz[2])
})
