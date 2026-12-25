import assert from 'node:assert/strict'
import {test} from 'node:test'
import {foeAttacks,guardAttacks,guards} from '../../../data/foes.ts'
import {sounds} from './index.ts'

const attacksOf = (id: string) => guards[id] ? [...foeAttacks,...guardAttacks].filter(a => guards[id].attacks.includes(a.id)) : foeAttacks.filter(a => a.id.startsWith(id+'.'))
test('звуки леса: не хрипят, не молчат, начинаются сразу и кончаются тишиной', () => {
  for (const [id,s] of Object.entries(sounds)) for (let v=0;v<4;v++) {
    const data = s.patch.render(v,s.peak!), top = (from: number, to: number) => data.subarray(from,to).reduce((m,x) => Math.max(m,Math.abs(x)),0)
    assert(data.every(Number.isFinite) && top(0,data.length) <= .891,id)
    assert(top(0,2646) > s.peak!*.03,id+' начинается с тишины')
    assert(top(data.length-60,data.length) < s.peak!*.1,id+' обрывается')
  }
})
test('замах звучит не дольше самого замаха', () => {
  const own: Record<string,string> = {'kustar.spin':'kustar.spin.windup','rogach.gore':'rogach.gore.windup','rogach.stomp':'rogach.stomp.windup','kosolap.roar':'kosolap.breath','matka.ring':'matka.ring','guard.swing':'kosolap.windup'}
  for (const id of ['kustar','rogach','sporovik','kosolap','matka']) for (const a of attacksOf(id)) {
    const s = sounds[own[a.id] ?? a.id.split('.')[0]+'.windup']
    const time = Math.max(...s.patch.layers.map(l => l.at+l.duration))
    assert(time <= a.windup+.02 && time > a.windup*.7,`${a.id}: ${time}`)
  }
})
