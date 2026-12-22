import {extra,paint} from '../worlds/sound.ts'
import {makeRng,next} from '../../core/rng.ts'

const specs = {
  ...extra,
  keys:[43,6,4], bass:[33,3,3], flute:[57,4,4], guitar:[50,5,3],
  cello:[43,4,4], log:[60,1,.95], creak:[60,1,1.3], strings:[43,6,5], bell:[62,4,3], wood:[60,1,.28], brush:[60,1,.48], kick:[60,1,.55],
  tape:[60,1,7], cold:[60,1,13], warm:[60,1,13], fire:[60,1,11]
}
export type Instrument = keyof typeof specs
export type Bank = Map<Instrument,AudioBuffer[]>
const hz = 22050
const tau = Math.PI*2
const {sin,exp,min} = Math

export function sample(bank:Bank, voice:Instrument, pitch:number) {
  const [base,count] = specs[voice]
  const index = Math.max(0,min(count-1,Math.round((pitch-base)/7)))
  return {buffer:bank.get(voice)![index],rate:2**((pitch-base-index*7)/12)}
}

function* synth(ctx:BaseAudioContext,bank:Bank) {
  for(const name of Object.keys(specs) as Instrument[]) {
    const [base,count,duration] = specs[name]
    const list:AudioBuffer[] = []
    bank.set(name,list)
    for(let n=0;n<count;n++) {
      if(name in extra) {
        list.push(yield* paint(ctx,name as keyof typeof extra,base+7*n,duration))
        continue
      }
      const buf = ctx.createBuffer(1,Math.ceil(hz*duration),hz)
      list.push(buf)
      const pcm = buf.getChannelData(0)
      const random = makeRng(n,name)
      const freq = 440*2**((base+7*n-69)/12)
      let low=0, mid=0, high=0, spark=0
      for(let i=0;i<pcm.length;i++) {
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
          case 'guitar':
            x=(sin(p)+.52*sin(2.001*p)*exp(-1.8*t)+.26*sin(3.003*p)+.23*sin(5.02*p)*bite+.17*sin(4.01*p)*exp(-4*t)+.09*sin(7.03*p)*bite
              +.28*air*exp(-54*t))*exp(-2.2*t)
            break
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
        if(i%8192===8191) yield
      }
      yield
    }
  }
}

export async function prepareMusic(ctx:BaseAudioContext,measure?:(ms:number)=>void) {
  const bank:Bank=new Map()
  // Таймеры во вложенных вызовах получают лишние 4 мс на каждую порцию.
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
