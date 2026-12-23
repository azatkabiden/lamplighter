import {build} from 'vite'
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'

const dir=resolve('.cache/T32')
mkdirSync(dir,{recursive:true})
mkdirSync('shots/T32',{recursive:true})
process.env.TMPDIR=dir
const built=await build({configFile:false,logLevel:'error',build:{write:false,
  lib:{entry:'tools/audio/musicScene.ts',name:'scene',formats:['iife']}}})
const bundle=Array.isArray(built)?built[0]:built
if(!('output' in bundle)) throw Error('Сборка')
const browser=await chromium.launch({executablePath:process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.env.HOME+'/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome',
  env:{...process.env,TMPDIR:dir,XDG_CACHE_HOME:dir,XDG_CONFIG_HOME:dir}})
try {
  const page=await browser.newPage()
  const chunks:Buffer[]=[]
  await page.exposeFunction('send',(s:string)=>{chunks.push(Buffer.from(s,'base64'))})
  await page.addScriptTag({content:bundle.output[0].code})
  for(const name of ['stump','camp','forest','combat']) {
    chunks.length=0
    const mix=name==='combat'
    const result=await page.evaluate(`scene.render('${mix?'forest':name}',${mix})`) as {prep:number}
    console.log(name,result)
    assert(result.prep<=1500)
    const path=mix?dir+'/combat.ogg':'shots/T32/'+name+'.ogg'
    const args=['-threads','1','-filter_threads','1','-y']
    const enc=spawnSync('ffmpeg',[...args,'-f','s16le','-ar','44100','-ac','2','-i','-','-c:a','libvorbis','-q:a','5',path],{input:Buffer.concat(chunks)})
    assert.equal(enc.status,0,enc.stderr.toString())
    for(const filter of ['','highpass=f=180,']) {
      const stats=spawnSync('ffmpeg',[...args,'-i',path,'-af',filter+'ebur128=peak=true:framelog=verbose','-f','null','-'])
      const summary=stats.stderr.toString().split('Summary:').at(-1)!
      const lufs=Number(summary.match(/I: +([-0-9.]+) LUFS/)?.[1])
      const peak=Number(summary.match(/Peak: +([-0-9.]+) dBFS/)?.[1])
      console.log(filter,lufs,'LUFS',peak,'dBTP')
      if(!filter) {
        assert(peak<=-1)
        assert(mix?lufs<=-14:Math.abs(lufs+20)<=2)
      }
    }
  }
} finally { await browser.close() }
