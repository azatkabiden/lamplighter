import assert from 'node:assert/strict'
import {test} from 'node:test'
import {sounds} from './index.ts'

test('звуки легенд: не хрипят, не звенят, начинаются сразу и кончаются тишиной', () => {
  for (const [id,s] of Object.entries(sounds)) for (let v=0;v<4;v++) {
    const data = s.patch.render(v,s.peak!), top = (from: number, to: number) => data.subarray(from,to).reduce((m,x) => Math.max(m,Math.abs(x)),0)
    assert(data.every(Number.isFinite) && top(0,data.length) <= .891,id)
    assert(top(0,2646) > s.peak!*.03,id+' начинается с тишины')
    assert(top(data.length-60,data.length) < s.peak!*.1,id+' обрывается')
    // Чем выше звук, тем больше разница соседних отсчётов рядом с самими отсчётами: 3 кГц это 0,83
    let step = 0, all = 0
    for (let i=1;i<data.length;i++) { step += (data[i]-data[i-1])**2; all += data[i]**2 }
    assert(Math.sqrt(step/all) < .83,id+' звенит')
  }
})
test('зарубка Лесоруба слышна по счёту: каждая следующая выше', () => {
  const hz = [1,2,3].map(n => sounds['legend.woodcutter.'+n].patch.layers.find(l => !l.noise)!.hz)
  assert(hz[0] < hz[1] && hz[1] < hz[2])
})
