import assert from 'node:assert/strict'
import {test} from 'node:test'
import {data} from '../../../data/index.ts'
import {sounds} from './index.ts'

test('second strikes of common foes: no clipping, not mute, end in silence, windup sound no longer than windup', () => {
  for (const [id,s] of Object.entries(sounds)) {
    const out = s.patch.render(0,s.peak!), top = (from: number, to: number) => out.subarray(from,to).reduce((m,x) => Math.max(m,Math.abs(x)),0)
    assert(out.every(Number.isFinite) && top(0,out.length) <= .891,id)
    assert(top(0,2646) > s.peak!*.03,id+' starts with silence')
    assert(top(out.length-60,out.length) < s.peak!*.1,id+' cuts off')
    if (!id.endsWith('.windup')) continue
    const time = Math.max(...s.patch.layers.map(l => l.at+l.duration)), row = data.attacks[id.slice(0,-7)]
    assert(time <= row.windup+.02 && time > row.windup*.7,`${id}: ${time}`)
  }
})
