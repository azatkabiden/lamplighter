import {makeRng,next} from '../../core/rng.ts'
import type {Theme,Note} from '../music/score.ts'

const beds={
  marsh:['reeds','pond'],mine:['shaft','vein'],pass:['snow','air'],
  city:['rain','street'],abyss:['void','embers']
} as const
const places={toad:'marsh',drill:'mine',owl:'pass',snuffer:'city'} as const

export function bedFor(theme:Theme,warm:boolean) {
  if(theme==='camp'||theme==='finale'||theme==='credits') return 'fire'
  const place=theme in places?places[theme as keyof typeof places]:theme
  if(place in beds) return beds[place as keyof typeof beds][+warm]
  return warm?'warm':'cold'
}

const loop=[60,1,13]
export const extra={
  reeds:loop,pond:loop,shaft:loop,vein:loop,snow:loop,air:loop,rain:loop,street:loop,void:loop,embers:loop,
  crystal:[57,4,2],drop:[60,1,.6],reed:[43,4,2],gust:[60,1,3],steel:[60,1,.52]
}
const {sin,exp,min}=Math
const tau=2*Math.PI
export function* paint(ctx:BaseAudioContext,name:keyof typeof extra,base:number,seconds:number) {
  const hz=11025
  const buffer=ctx.createBuffer(1,Math.ceil(hz*seconds),hz)
  const pcm=buffer.getChannelData(0)
  const rng=makeRng(base,name)
  const freq=440*2**((base-69)/12)
  let low=0,mid=0,pop=0,age=0,tone=0
  // compute in a plain function: inside a generator every sample left garbage
  const fill=(from:number,to:number)=>{
    for(let i=from;i<to;i++) {
      const t=i/hz,noise=next(rng)*2-1
      low+=.032*(noise-low)
      mid+=.27*(noise-mid)
      if(next(rng)<.00015) {
        pop=next(rng)
        age=0
        tone=220*2**(Math.floor(4*next(rng))/2)
      }
      age+=1/hz
      const swell=.77+.28*sin(1.46*t+.6*sin(3*t))+.17*sin(2.94*t)
      const glint=pop*sin(tau*tone*age)*exp(-4*age)*min(1,age*70)
      let x=0
      switch(name) {
        case 'reeds': case 'pond':
          x=low*swell+mid*.12+pop*.21*sin(tau*age*(tone+420*age))*exp(-13*age)
          if(name==='pond') x+=.046*sin(64*t)**8*sin(6100*t+4*sin(40*t))
          break
        case 'shaft': case 'vein':
          x=low*.72+.043*sin(342*t+sin(t))*swell+glint*(name==='vein'?.16:.054)
          break
        case 'snow': case 'air':
          x=(low+mid*.18+.035*sin(1220*t+28*sin(1.46*t)))*swell*swell
          if(name==='air') x+=glint*.11
          break
        case 'rain': case 'street':
          x=low*.68+mid*(name==='rain'?.29:.12)+noise*pop*exp(-48*age)*.34
          if(name==='street') x+=glint*.09
          break
        case 'void': case 'embers':
          x=low*swell+.056*sin(410*t+sin(2*t))*sin(.97*t)
          if(name==='embers') x+=pop*mid*.7
          break
        case 'gust': x=(low+mid*.34)*sin(Math.PI*t/seconds)**2; break
        case "crystal": {
          const p=t*tau*freq
          x=(sin(p)+.42*sin(2.003*p)*exp(-2*t)+.21*sin(3.017*p)*exp(-5*t)+.24*sin(1.006*p))*exp(-1.78*t)
          break
        }
        case 'drop': x=sin(tau*t*(335+660*t))*exp(-14*t); break
        case 'steel': x=(mid+sin(1950*t)+.47*sin(4970*t))*exp(-20*t); break
        case 'reed': {
          const p=tau*t*freq+1.6*exp(-19*t)+.16*sin(t*31)
          x=(sin(p)+.44*sin(2*p)+.53*sin(3*p+.63*sin(p))+.19*sin(5*p))*exp(-1.6*t)*min(1,t*28)
        }
      }
      pcm[i]=x*min(1,t*250,(seconds-t)*20)
    }
  }
  for(let i=0;i<pcm.length;i+=8192) {
    fill(i,min(pcm.length,i+8192))
    yield
  }
  return buffer
}

const voices={
  zahar:['bass',.083,[43,38],[0,.24]],
  galka:['wood',.12,[57,63,61,68],[0,.091,.272,.328]],
  mint:['flute',.095,[71,74,76],[0,.105,.215]],
  spark:['bell',.102,[67,71,74],[0,.165,.33]],
  tikhon:['strings',.116,[52,59,57],[0,.24,.51]],
  ignat:['guitar',.114,[62,55],[0,.34]]
} as const
export type Resident=keyof typeof voices
export function syllables(who:Resident,variant:number):Note[] {
  const [voice,gain,pitches,times]=voices[who]
  return pitches.map((pitch,i)=>({voice,gain,pan:0,time:times[i],
    pitch:pitch+[0,2,-2,5][variant&3],length:who==='mint'?.065:who==='tikhon'?.2:.112}))
}
