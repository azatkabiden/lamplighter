import assert from 'node:assert/strict'
import {test} from 'node:test'
import {foeAttacks,guardAttacks,guards} from '../../../data/foes.ts'
import {sounds} from './index.ts'

const attacksOf = (id: string) => guards[id] ? guardAttacks.filter(a => guards[id].attacks.includes(a.id)) : foeAttacks.filter(a => a.id.startsWith(id+'.'))
test('звуки штолен: не хрипят, не молчат, начинаются сразу и кончаются тишиной', () => {
  for (const [id,s] of Object.entries(sounds)) for (let v=0;v<4;v++) {
    const data = s.patch.render(v,s.peak!), top = (from: number, to: number) => data.subarray(from,to).reduce((m,x) => Math.max(m,Math.abs(x)),0)
    assert(data.every(Number.isFinite) && top(0,data.length) <= .891,id)
    assert(top(0,2646) > s.peak!*.03,id+' начинается с тишины')
    assert(top(data.length-60,data.length) < s.peak!*.1,id+' обрывается')
  }
})
/** Чем звучит замах, если не общим звуком врага. */
const OWN: Record<string,string> = {'prikazchik.whistle': 'prikazchik.breath', 'hor.beat': 'hor.low', 'oskolok.fan': 'oskolok.crackle', 'kamenschik.throw': 'kamenschik.heave', 'kamenschik.sweep': 'kamenschik.drag'}
test('замах звучит не дольше самого замаха', () => {
  for (const id of ['oskolok','kamenschik','letuchka','prikazchik','hor']) for (const a of attacksOf(id)) {
    const s = sounds[OWN[a.id] ?? id+'.windup'], time = Math.max(...s.patch.layers.map(l => l.at+l.duration))
    assert(time <= a.windup+.1 && time > a.windup*.6,`${a.id}: ${time}`)
  }
})
test('три ноты Хора идут вверх', () => {
  const hz = ['hor.low','hor.mid','hor.high'].map(id => sounds[id].patch.layers[0].hz)
  assert(hz[0] < hz[1] && hz[1] < hz[2])
})
