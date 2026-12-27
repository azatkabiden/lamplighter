import assert from 'node:assert/strict'
import {test} from 'node:test'
import {foeAttacks,guardAttacks,guards} from '../../../data/foes.ts'
import {sounds} from './index.ts'

const attacksOf = (id: string) => guards[id] ? guardAttacks.filter(a => guards[id].attacks.includes(a.id)) : foeAttacks.filter(a => a.id.startsWith(id+'.'))
test('marsh sounds: no clipping, not mute, start at once and end in silence', () => {
  for (const [id,s] of Object.entries(sounds)) for (let v=0;v<4;v++) {
    const data = s.patch.render(v,s.peak!), top = (from: number, to: number) => data.subarray(from,to).reduce((m,x) => Math.max(m,Math.abs(x)),0)
    assert(data.every(Number.isFinite) && top(0,data.length) <= .891,id)
    assert(top(0,2646) > s.peak!*.03,id+' starts with silence')
    assert(top(data.length-60,data.length) < s.peak!*.1,id+' cuts off')
  }
})
test('windup sound lasts no longer than the windup', () => {
  for (const id of ['drowner','tadpole','rotling','lurker','bellringer']) for (const a of attacksOf(id)) {
    const s = sounds[a.id+'.windup'] ? sounds[a.id+'.windup'] : sounds[a.id] && a.id !== 'drowner.grab' ? sounds[a.id] : sounds[(guards[id] ? id : a.id.split('.')[0])+'.windup']
    if (a.id === 'tadpole.leap') { assert(Math.max(...sounds['tadpole.windup'].patch.layers.map(l => l.at+l.duration)) <= a.windup+.02); continue }
    const time = Math.max(...s.patch.layers.map(l => l.at+l.duration))
    assert(time <= a.windup+.02 && time > a.windup*.7,`${a.id}: ${time}`)
  }
})
