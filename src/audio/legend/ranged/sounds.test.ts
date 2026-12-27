import assert from 'node:assert/strict'
import {test} from 'node:test'
import {sounds} from './index.ts'

test('legendary sounds: no clipping, no ringing, start at once and end in silence', () => {
  for (const [id,s] of Object.entries(sounds)) for (let v=0;v<4;v++) {
    const data = s.patch.render(v,s.peak!), top = (from: number, to: number) => data.subarray(from,to).reduce((m,x) => Math.max(m,Math.abs(x)),0)
    assert(data.every(Number.isFinite) && top(0,data.length) <= .891,id)
    assert(top(0,2646) > s.peak!*.03,id+' starts with silence')
    assert(top(data.length-60,data.length) < s.peak!*.1,id+' cuts off')
    // The higher the sound, the larger the difference of adjacent samples next to the samples: 3 kHz is 0.83
    let step = 0, all = 0
    for (let i=1;i<data.length;i++) { step += (data[i]-data[i-1])**2; all += data[i]**2 }
    assert(Math.sqrt(step/all) < .83,id+' rings')
  }
})
test('count is audible: Clockmaker and Galka higher each time', () => {
  for (const [id,n] of [['clockmaker',2],['galka-boomerang',3]] as const) {
    const hz = Array.from({length:n},(_,i) => sounds[`legend.${id}.${i+1}`].patch.layers.find(l => !l.noise)!.hz)
    for (let i=1;i<n;i++) assert(hz[i] > hz[i-1],id)
  }
})
