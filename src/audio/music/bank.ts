import {extra,paint} from '../worlds/sound.ts'
import {makeRng,next} from '../../core/rng.ts'

const specs = {
  ...extra,
  keys:[43,6,4], harp:[43,6,3.6], bass:[33,3,3], flute:[57,4,4], guitar:[50,5,3],
  cello:[43,4,4], log:[60,1,.95], creak:[60,1,1.3], strings:[43,6,5], bell:[62,4,3], wood:[60,1,.28], brush:[60,1,.48], kick:[60,1,.55],
  tape:[60,1,7], cold:[60,1,13], warm:[60,1,13], fire:[60,1,11]
}
export type Instrument = keyof typeof specs
export type Bank = Map<Instrument,AudioBuffer[]>
const hz = 22050
const tau = Math.PI*2
const {sin,exp,min} = Math

/** Place ambience loops. The buffer end is blended into the start, so there is no dip at the seam. */
export const SEAM = .5
function wrap(pcm:Float32Array,rate=hz) {
  const n=Math.round(rate*SEAM), from=pcm.length-n
  for(let i=0;i<n;i++) pcm[i]=pcm[i]*Math.sqrt(i/n)+pcm[from+i]*Math.sqrt(1-i/n)
}

export function sample(bank:Bank, voice:Instrument, pitch:number) {
  const [base,count] = specs[voice]
  const index = Math.max(0,min(count-1,Math.round((pitch-base)/7)))
  return {buffer:bank.get(voice)![index],rate:2**((pitch-base-index*7)/12)}
}

/** Plucked string (Karplus–Strong): noise circles with the period length and loses its top by itself, like real gut. */
function string(pcm:Float32Array,freq:number,random:ReturnType<typeof makeRng>,soft:boolean) {
  const damp=soft ? .5:.38, period=hz/freq-damp, size=Math.ceil(period)+2
  const line=new Float32Array(size), fall=10**(-3/((soft ? 3.4:2.3)*(220/freq)**.35*freq))
  // Soft finger: the higher the string, the less we smooth. A second noise a fifth of the string along gives the pluck point.
  const passes=soft?3:1
  for(let i=0;i<size;i++) line[i]=next(random)*2-1
  for(let k=0;k<passes;k++) for(let i=1;i<size;i++) line[i]=.5*(line[i]+line[i-1])
  const mean=line.reduce((s,v)=>s+v,0)/size, pick=Math.floor(size*(soft ? .31:.18)), raw=line.slice()
  for(let i=0;i<size;i++) line[i]=(raw[i]-mean)-.7*(raw[(i+pick)%size]-mean)
  let at=0, was=0, body=0, box=0, peak=0
  for(let i=0;i<pcm.length;i++) {
    const back=at-period+2*size, whole=Math.floor(back), part=back-whole
    const now=line[whole%size]*(1-part)+line[(whole+1)%size]*part
    const y=fall*((1-damp)*now+damp*was)
    was=now
    line[at]=y
    at=(at+1)%size
    // Soundboard: a warm resonance near 200 Hz.
    body+=.057*(y-body-box)
    box+=.057*body
    pcm[i]=y+.9*body
    peak=Math.max(peak,Math.abs(pcm[i]))
  }
  const k=(soft?2.15:1.6)/peak
  for(let i=0;i<pcm.length;i++) pcm[i]*=k*min(1,i/(soft?50:24),(pcm.length-i)/1000)
}

function* synth(ctx:BaseAudioContext,bank:Bank) {
  for(const name of Object.keys(specs) as Instrument[]) {
    const [base,count,duration] = specs[name]
    const list:AudioBuffer[] = []
    bank.set(name,list)
    for(let n=0;n<count;n++) {
      if(name in extra) {
        const made=yield* paint(ctx,name as keyof typeof extra,base+7*n,duration)
        if(duration>=7) wrap(made.getChannelData(0),made.sampleRate)
        list.push(made)
        continue
      }
      const buf = ctx.createBuffer(1,Math.ceil(hz*duration),hz)
      list.push(buf)
      const pcm = buf.getChannelData(0)
      const random = makeRng(n,name)
      const freq = 440*2**((base+7*n-69)/12)
      if(name==='harp'||name==='guitar') {
        string(pcm,freq,random,name==='harp')
        yield
        continue
      }
      let low=0, mid=0, high=0, spark=0
      // compute in a plain function: inside a generator every sample left garbage
      const fill=(from:number,to:number)=>{
        for(let i=from;i<to;i++) {
          const t=i/hz, p=t*tau*freq
          const noise=next(random)*2-1
          low+=(noise-low)*.024
          mid+=(noise-mid)*.16
          high+=(noise-high)*.54
          const air=high-mid
          const wobble=p+.048*sin(24*t)+.09*sin(4*t)
          const bite=exp(-9*t)
          let x=0, attack=.005
          switch(name) {
            case 'keys':
              x=(sin(wobble+(.15+.65*bite)*sin(p*2.002))+.18*sin(2*p)*exp(-2*t)
                +.21*sin(p*1.002)+.08*sin(p*5.01)*bite)*exp(-1.32*t)
              attack=.012
              break
            case 'bass':
              x=(sin(p+.24*(1-exp(-40*t)))+.35*sin(2*p)+.14*sin(3*p)*exp(-3*t))*exp(-.85*t)
              attack=.016
              break
            case 'flute': {
              const v=p+.26*sin(32*t)*(1-exp(-4*t))+.55*exp(-35*t)
              x=(sin(v)+.16*sin(v*2)+.08*sin(v*3)+air*(.13+.5*bite))*(.82+.08*sin(17*t))*exp(-.21*t)
              attack=.074
              break
            }
            case 'strings':
            case 'cello': {
              const solo=name==='cello'
              const v=p+.21*sin(31*t+.28*sin(5*t))*(1-exp(-5*t))+.45*exp(-20*t)
              const bow=(.14+1.6*exp(-21*t))*air
              const body=sin(v)+.54*sin(2*v)+.31*sin(3*v)+.21*sin(4*v)+.12*sin(5*v)
              x=(body+(solo?0:.65*sin(p*1.003)+.58*sin(p*.996))+bow)
                *(solo ? .76:.44)*(.89+.1*sin(6*t)+.06*sin(17*t))*exp(-.19*t)
              attack=solo ? .044:.095
              break
            }
            case 'log':
              x=(sin(p*.42+1.4*exp(-32*t))+.55*sin(p*.73)+.35*sin(p*1.24)*bite+mid)*exp(-6*t)
              break
            case 'creak': {
              const slip=sin(97*t+5*sin(18*t)+28*t*t)
              const v=tau*(208*t-36*t*t)+1.2*sin(21*t)+.25*slip
              x=(sin(v)+.46*sin(2.37*v)+.42*air)*(.52+.48*slip)*exp(-2.6*t)
              attack=.082
              break
            }
              case 'bell':
              x=sin(p)*exp(-2*t)+.26*sin(p*2.69)*exp(-5*t)+.12*sin(p*4.11)*bite
              break
            case 'wood':
              x=(sin(p*1.7)+.62*sin(p*2.68)+air)*exp(-34*t)
              attack=.001
              break
            case 'brush':
              x=(air+.54*(mid-low))*exp(-10*t)*(1+.2*sin(t*132))
              attack=.024
              break
            case 'kick':
              x=sin(tau*53*t+11*(1-exp(-38*t)))*exp(-9*t)
              break
            case 'tape': x=air*.4+mid; break
            case 'fire':
              if(next(random)<.00033) spark=next(random)**3
              spark*=.993
              x=low+(high-low)*spark*1.04+.16*mid
              break
            case 'cold':
            case 'warm': {
              const sun=name==='warm'
              x=(low+mid*(sun ? .24:.08))*(.85+.28*sin(1.48*t)+.15*sin(3.4*t))
              const u=t%(sun?4.7:8.7)
              if(u<.55) x+=.055*sin(18*u)**4*sin(tau*u*(sun?1620+220*sin(9*u):530-145*u))*sin(Math.PI*u/.55)
            }
          }
          pcm[i]=x*min(1,t/attack,(duration-t)/.045)
        }
      }
      for(let i=0;i<pcm.length;i+=8192) {
        fill(i,min(pcm.length,i+8192))
        yield
      }
      if(duration>=7) wrap(pcm)
      yield
    }
  }
}

export async function prepareMusic(ctx:BaseAudioContext,measure?:(ms:number)=>void) {
  const bank:Bank=new Map()
  // Timers in nested calls get an extra 4 ms per portion.
  const {port1,port2}=new MessageChannel()
  let start=performance.now()
  for(const _ of synth(ctx,bank)) {
    const elapsed=performance.now()-start
    if(elapsed<5) continue
    measure?.(elapsed)
    await new Promise<void>(resolve=>{
      port1.onmessage=()=>resolve()
      port2.postMessage(0)
    })
    start=performance.now()
  }
  measure?.(performance.now()-start)
  port1.close()
  port2.close()
  return bank
}
