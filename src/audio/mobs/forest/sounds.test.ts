import assert from 'node:assert/strict'
import {test} from 'node:test'
import {foeAttacks,guardAttacks,guards} from '../../../data/foes.ts'
import {sounds} from './index.ts'

const attacksOf = (id: string) => guards[id] ? [...foeAttacks,...guardAttacks].filter(a => guards[id].attacks.includes(a.id)) : foeAttacks.filter(a => a.id.startsWith(id+'.'))
test('forest sounds: no clipping, not mute, start at once and end in silence', () => {
  for (const [id,s] of Object.entries(sounds)) for (let v=0;v<4;v++) {
    const data = s.patch.render(v,s.peak!), top = (from: number, to: number) => data.subarray(from,to).reduce((m,x) => Math.max(m,Math.abs(x)),0)
    assert(data.every(Number.isFinite) && top(0,data.length) <= .891,id)
    assert(top(0,2646) > s.peak!*.03,id+' starts with silence')
    assert(top(data.length-60,data.length) < s.peak!*.1,id+' cuts off')
  }
})
test('windup sound lasts no longer than the windup', () => {
  const own: Record<string,string> = {'bushling.spin':'bushling.spin.windup','antlerback.gore':'antlerback.gore.windup','antlerback.stomp':'antlerback.stomp.windup','bruin.roar':'bruin.breath','mother.ring':'mother.ring','guard.swing':'bruin.windup'}
  for (const id of ['bushling','antlerback','sporeling','bruin','mother']) for (const a of attacksOf(id)) {
    const s = sounds[own[a.id] ?? a.id.split('.')[0]+'.windup']
    const time = Math.max(...s.patch.layers.map(l => l.at+l.duration))
    assert(time <= a.windup+.02 && time > a.windup*.7,`${a.id}: ${time}`)
  }
})
