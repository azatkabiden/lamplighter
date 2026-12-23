import { build } from 'vite'
import { chromium } from 'playwright-core'
import { mkdirSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { catalog } from '../../src/audio/sfx/catalog.ts'
import { rate } from '../../src/audio/sfx/synth.ts'

function wav(samples:Buffer,hz:number,channels:number) {
  const h = Buffer.alloc(44)
  h.write('RIFF')
  h.writeUInt32LE(samples.length+36,4)
  h.write('WAVEfmt ',8)
  h.writeUInt32LE(16,16)
  h.writeUInt16LE(1,20)
  h.writeUInt16LE(channels,22)
  h.writeUInt32LE(hz,24)
  h.writeUInt32LE(hz*channels*2,28)
  h.writeUInt16LE(channels*2,32)
  h.writeUInt16LE(16,34)
  h.write('data',36)
  h.writeUInt32LE(samples.length,40)
  return Buffer.concat([h,samples])
}
const dir = resolve('.cache/T31')
mkdirSync(dir,{recursive:true})
process.env.TMPDIR = dir
mkdirSync('shots/T31',{recursive:true})
if(process.argv.includes('--all')) {
  for(const [id,s] of catalog) for(let i=0;i<4;i++) {
    const data = s.patch.render(i,s.peak)
    const pcm = Int16Array.from(data,x=>Math.round(x*32767))
    writeFileSync(`${dir}/${id}.${i}.wav`,wav(Buffer.from(pcm.buffer),rate,1))
  }
}
const built = await build({configFile:false,logLevel:'error',build:{write:false,
  lib:{entry:'tools/audio/scenes.ts',name:'scenes',formats:['iife']}}})
const bundle = Array.isArray(built) ? built[0] : built
if(!('output' in bundle)) throw Error('Сборка')
const browser = await chromium.launch({executablePath:process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.env.HOME+'/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome',
  env:{...process.env,TMPDIR:dir,XDG_CACHE_HOME:dir,XDG_CONFIG_HOME:dir}})
try {
  const page = await browser.newPage()
  await page.addScriptTag({content:bundle.output[0].code})
  const result = await page.evaluate('scenes.render()') as {ms:number,bytes:number,pcm:string,burst:string,errors:string[],levels:number[],fights:string[],drop:number,repeated:string,matches:unknown[],five:string}
  console.log(result.ms,'мс',result.bytes,'байт')
  const path = 'shots/T31/demo.wav'
  writeFileSync(path,wav(Buffer.from(result.pcm,'base64'),48000,2))
  console.log(result.errors,result.levels,result.drop)
  console.log(result.matches)
  writeFileSync(dir+'/five.wav',wav(Buffer.from(result.five,'base64'),48000,2))
  const burst = dir+'/burst.wav'
  writeFileSync(burst,wav(Buffer.from(result.burst,'base64'),48000,2))
  function measure(file:string,start:number,end:number) {
    const log = spawnSync('ffmpeg',['-threads','1','-ss',String(start),'-t',String(end-start),'-i',file,
      '-filter_threads','1','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],{stdio:['ignore','pipe','pipe']})
    const summary = log.stderr.toString().split('Summary:').at(-1)!
    const loudness = Number(summary.match(/I: +([-0-9.]+) LUFS/)?.[1])
    const peak = Number(summary.match(/Peak: +([-0-9.]+) dBFS/)?.[1])
    console.log(start,end,loudness,'LUFS',peak,'dBTP')
    assert(loudness<=-14 && Number.isFinite(loudness) && peak<=-1,summary)
    return loudness
  }
  const repeat = dir+'/sword.wav'
  writeFileSync(repeat,wav(Buffer.from(result.repeated,'base64'),48000,2))
  measure(repeat,0,40)
  measure(burst,0,3)
  for(const [start,end] of [[0,4.6],[4.6,7.5],[7.5,10.7],[10.7,16],[0,16]]) measure(path,start,end)
  const levels = result.fights.map((data,i)=>{
    const file = dir+'/fight'+i+'.wav'
    writeFileSync(file,wav(Buffer.from(data,'base64'),48000,2))
    return measure(file,0,3)
  })
  assert(Math.min(...levels)>=levels[0]-1)
  assert(Math.max(...levels.slice(4))<=levels[1]+3)
  assert.deepEqual(result.errors,[])
  assert(result.ms<=1000 && result.bytes<=60e6)
} finally { await browser.close() }
