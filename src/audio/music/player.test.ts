import test from 'node:test'
import assert from 'node:assert/strict'
import {createMusic} from './index.ts'

function suspended() {
  const targets:number[][]=[]
  const gain={value:1,cancelScheduledValues(){},setValueAtTime(){},
    setTargetAtTime(...args:number[]){targets.push(args)}}
  const node={gain,delayTime:{value:0},pan:{value:0},connect(){return node}}
  const make=()=>node
  const ctx={currentTime:0,createGain:make,createDelay:make,createStereoPanner:make}
  const bus=node as unknown as GainNode
  const music=createMusic(ctx as unknown as BaseAudioContext,{music:bus,ambient:bus},new Map(),1)
  return {music,targets}
}

test('Смена темы после stop на паузе не оставляет таймеров',t=>{
  const {music}=suspended()
  const start=t.mock.method(globalThis,'setInterval',()=>123)
  const stop=t.mock.method(globalThis,'clearInterval',()=>{})
  music.stop()
  for(let i=0;i<20;i++) music.setTheme(i%2?'forest':'camp')
  music.stop()
  assert.equal(start.mock.callCount(),1)
  assert.equal(stop.mock.calls.at(-1)?.arguments[0],123)
})

test('Короткий повторный замах не сокращает приглушение',()=>{
  const {music,targets}=suspended()
  music.duck(1)
  music.duck(.4)
  assert.deepEqual(targets.slice(-2),[[.75,0,.012],[1,1,.075]])
})
