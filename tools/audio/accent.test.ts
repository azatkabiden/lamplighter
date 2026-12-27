import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../../src/audio/sfx/catalog.ts'
import {Patch} from '../../src/audio/sfx/synth.ts'

// Before the second accent starts both renders differ only in peak normalization.
function ratio(hit:Patch,i:number) {
  const body = new Patch()
  body.vary = hit.vary
  body.layers = hit.layers.slice(0,-3)
  const full = hit.render(i,1)
  const base = body.render(i,1)
  let scale = 0
  for(let n=0;n<1024;n++) scale = Math.max(scale,Math.abs(full[n]))
  let peak = 0
  for(let n=0;n<1024;n++) peak = Math.max(peak,Math.abs(base[n]))
  scale /= peak
  let accent = 0, energy = 0
  for(let n=0;n<full.length;n++) {
    const x = (base[n]??0)*scale
    accent += (full[n]-x)**2
    energy += x*x
  }
  return 10*Math.log10(accent/energy)
}

test('Second crit accent energy relative to the rest of the hit',()=>{
  const results: Record<string,number[]> = {}
  for(const [id,s] of catalog) if(id.endsWith('.crit')) {
    const [,weapon] = id.split('.')
    const values = [0,1,2,3].map(i=>ratio(s.patch,i))
    ;(results[weapon]??=[]).push(Math.min(...values))
  }
  for(const [name,row] of Object.entries(results)) console.log(name,row.map(v=>v.toFixed(1)).join(' '))
  assert.equal(Object.values(results).flat().length,40)
  assert(Math.min(...Object.values(results).flat())>=-3.5)
})
