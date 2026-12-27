import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .36): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .4): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .34): Entry => ({patch, peak, bus: 'voices', priority: 3})

/** Hoot: a hollow breathy tone, slightly down. */
const hoot = (p: Patch, at: number, dur: number, hz: number, level = 1) => p.tone(at,dur,hz,level,hz*.9,.03,5).tone(at,dur,hz*2,level*.22,hz*1.84,.04,5).air(at,dur,hz*2.4,level*.9,.04,5)
/** Wingbeat: air drawn in and given out. */
const flap = (p: Patch, at: number, k = 1, hz = 420) => p.air(at,.26,hz,2.4*k,.09).air(at+.08,.2,hz*2.6,1.1*k,.05)
/** Ice crunched. */
function crack(p: Patch, at: number, k = 1) {
  p.air(at,.05,2100,3*k,.002).tone(at,.14,1500,.5*k,600,.002)
  for (let i=0;i<5;i++) p.tone(at+.03+i*.035,.08,1100+(i*7%4)*330,.3*k,700,.002)
  return p
}
/** Starlets: glass notes upward. */
function chime(p: Patch, at: number, count: number, step: number, level: number) {
  const scale=[587,698,880,1047,1175,1397,1760,2093]
  for (let i=0;i<count;i++) p.tone(at+i*step,.42,scale[i%8],level*(1-i/count*.4),undefined,.004).tone(at+i*step,.2,scale[i%8]*2.76,level*.25,undefined,.003)
  return p
}

export const sounds: SoundContent = {
  // snuffles, neck creaks, "Don't breathe on the stars": two long ears and fluff
  'owl.wake': voice(chime(hoot(hoot(hoot(sound().air(0,.9,500,1.2,.2).voice(.75,.5,150,210,.35,17),1.35,.22,300,.7),1.7,.7,262,1.5),2.45,.4,233,1),1.8,6,.09,.12).air(1.7,.8,900,1.6,.05),.46),
  'owl.voice': voice(hoot(hoot(sound(),0,.16,330,.8),.22,.34,290),.2),

  // three upward beats, froze, and a whistle
  'owl.dive.windup': windup(flap(flap(flap(sound(),0,.9),.24,1),.46,.7).air(.55,.33,2400,2,.2).tone(.55,.33,900,.4,1700,.2)),
  'owl.dive': touch(sound().air(0,.5,1500,3.4,.01).air(0,.6,500,2.4,.03).tone(0,.45,1500,.5,300,.01).voice(0,.26,520,390,.7,19),.46),
  'owl.cross.windup': windup(flap(flap(sound(),0,1),.2,.8).air(.36,.42,1250,2.2,.26).tone(.36,.42,700,.5,1350,.26)),
  // rustles, draws in, opens with a jerk: seven icy notes
  'owl.feathers.windup': windup(sound().air(.02,.6,1700,1.8,.4,23).air(.1,.52,2200,1,.4,31).tone(.1,.56,420,.35,880,.3)),
  'owl.feathers': touch([0,1,2,3,4,5,6].reduce((p,i) => p.tone(i*.014,.18,1300+i*170,.34,700+i*80,.003),flap(sound().air(0,.16,1900,2.8,.003),0,1.2,700)),.38),
  'owl.burst': touch(crack(sound().air(0,.22,1400,2.8,.003).tone(0,.24,240,.9,90),0,1),.36),
  'owl.melt': {patch: sound().air(0,.5,1500,1.8,.02).tone(0,.14,620,.4,980), peak: .16, priority: 1},
  // drew back a wing with a creak, swept
  'owl.wing.windup': windup(sound().air(0,.72,360,2,.5).tone(.05,.68,190,.5,330,.4).air(.3,.44,1100,1.2,.36)),
  'owl.wing': touch(sound().air(0,.34,620,4,.03).air(.03,.3,2000,2,.05).tone(0,.24,210,.8,90,.01),.44),
  'owl.bump': touch(crack(sound().air(0,.16,420,3.2,.003).tone(0,.3,130,1.2,50),.02,.7),.42),
  // beak into ice, a boom across the roof, ringing in ears
  'owl.stuck': touch(crack(crack(sound().air(0,.2,600,3.6,.003).tone(0,.5,110,1.5,42),.01,1.1),.12,.7).tone(.3,.8,880,.3,820,.02,7).tone(.36,.8,988,.24,930,.02,7).voice(.2,.3,330,250,.6,23),.5),
  'owl.snuff.windup': windup(flap(flap(flap(flap(sound().air(0,1.68,700,2.6,1.4).tone(.4,1.28,230,.4,520,1.1),0,.8),.34,.9),.66,1),.98,1)),
  'owl.snuff': touch(sound().air(0,1.1,540,4,.05).air(.04,1.3,1500,2.2,.1).air(.2,1.4,2100,1,.3).tone(0,.5,150,1.1,60),.52),
  'owl.fire': touch(sound().air(0,.18,900,3,.004).air(.05,.7,420,2.2,.05,27).tone(0,.3,180,.7,320,.02).tone(.12,.5,392,.24,undefined,.03).tone(.24,.6,523,.24,undefined,.03),.34),
  'owl.hiss': touch(sound().air(0,.7,1700,2.4,.01).air(0,.4,900,1.9,.01).tone(0,.2,300,.3,140),.24),
  'owl.mirrors': touch(crack(chime(sound().air(0,.8,2400,1.2,.3),.1,5,.1,.24),.02,.4),.28),
  'owl.shatter': touch(chime(crack(crack(sound().air(0,.3,1900,3,.002),0,1.2),.09,.8),.1,6,.045,.3),.42),
  // soared, spun a storm, hooted at full force
  'owl.phase': voice(hoot(flap(flap(flap(flap(sound().air(0,1.9,600,2.6,1.5).tone(.5,1.4,196,.5,392,1.2),0,1),.4,1),.8,1),1.2,1),1.86,1,247,1.6).air(1.9,1.1,900,3,.04),.5),
  'owl.clear': touch(chime(sound().air(0,1.2,1800,1.6,.05),0,8,.085,.32),.36),
  // a sigh, stars go up, a sleepy hoot
  'owl.death': voice(hoot(hoot(chime(chime(hoot(sound(),0,.6,300,1.2).air(1.5,1.2,700,1.8,.3),1.55,8,.12,.3),2.5,6,.13,.18),3.5,.4,220,.6),4.05,.8,196,.5),.44),
}
