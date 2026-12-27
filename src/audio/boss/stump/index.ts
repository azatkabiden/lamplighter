import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .36): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .4): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .34): Entry => ({patch, peak, bus: 'voices', priority: 3})

/** Old man's voice: a low creak and muttering into the moustache. */
const growl = (p: Patch, at: number, dur: number, hz: number, end: number, level = .8) => p.voice(at,dur,hz,end,level,13).voice(at,dur*.9,hz*1.5,end*1.4,level*.4,21).tone(at,dur*.8,hz*2.6,level*.35,end*2.4,.05,17)
/** Hit with full weight: bass, crack, scree. */
const slam = (p: Patch, at: number, k = 1) => p.air(at,.1,1100,3.6*k).tone(at,.36,142,1.3*k,48).air(at+.02,.5,440,3*k).tone(at+.01,.1,300,.6*k,150)
/** Wood creaks: rapid clicks, higher toward the end. */
function creak(p: Patch, from: number, count: number, step: number, hz: number, level: number) {
  for (let i=0;i<count;i++) p.tone(from+i*step,.07,hz*(1+.05*i),level*(.7+i%3*.2),hz*(.8+.03*i),.004,38)
  return p
}
/** Roots tear the turf: dull pops at random. */
function rip(p: Patch, from: number, count: number, step: number, level: number) {
  for (let i=0;i<count;i++) p.air(from+i*step,.1,620+i%4*170,level*(.7+i%3*.25),.006).tone(from+i*step,.08,190+i%3*40,level*.35,90)
  return p
}

export const sounds: SoundContent = {
  // "Who's stomping?": stirs, creaks, wakes and roars
  'stump.wake': voice(growl(growl(rip(creak(sound().air(0,.9,420,2.4,.05),.7,8,.09,210,.4),.05,7,.1,1.5),.8,.5,70,92,.5),1.68,1.1,96,58,1.1).air(1.68,1,620,2.6,.04,19),.46),
  'stump.voice': voice(growl(sound(),0,.6,88,60),.22),
  'stump.call': voice(growl(sound().air(0,.6,700,1.6,.04),0,.7,104,76,.9),.34),

  'stump.roots.windup': windup(growl(creak(sound(),0,8,.085,240,.4),.05,.68,74,122,.7)),
  'stump.roots': touch(rip(slam(sound(),0),.03,8,.045,1.8)),
  'stump.fist.windup': windup(creak(sound().voice(.02,.8,68,132,.8,15).air(.2,.66,560,2.6,.5),0,7,.11,170,.45)),
  'stump.fist': touch(rip(slam(sound(),0,1.35),.02,6,.05,2),.5),
  'stump.cones.windup': windup(sound().air(0,.66,900,3,.55).voice(.05,.58,110,196,.4,9).tone(0,.64,240,.4,420,.4)),
  'stump.cones': touch([0,.035,.07,.1,.14].reduce((p,at,i) => p.tone(at,.09,[420,520,380,560,460][i],.8,190).air(at,.07,1500,1.6),sound()),.34),
  'stump.cone.end': {patch: sound().tone(0,.08,520,.8,240).air(0,.06,1300,1.6), peak: .12, priority: 0},
  'stump.roll.windup': windup(growl(creak(rip(sound(),.05,8,.12,1.1),.1,9,.1,150,.4),.1,.96,62,118,.8)),
  // rolls: bark hits the ground, ever faster
  'stump.roll': touch([0,.17,.33,.48,.62,.75,.87,.98].reduce((p,at) => p.tone(at,.15,120,1,62).air(at,.1,560,2),sound().air(0,1.08,340,2.2,.08)),.42),
  'stump.crash': touch(creak(slam(sound().air(.01,.24,1700,3.4),0,1.4),.16,6,.075,260,.5).air(.35,.12,1200,1.6).air(.56,.1,1350,1.1),.52),
  'stump.bump': touch(slam(sound(),0,1),.38),
  'stump.ring.windup': windup(growl(creak(sound().air(.1,1.05,480,2.2,.9),0,12,.09,190,.36),.1,1.06,60,140,.8)),
  'stump.ring': touch(rip(slam(sound(),0,1.3),.05,14,.06,1.7),.48),
  'stump.hide': touch(rip(sound().air(0,.4,520,2.8,.03).tone(0,.3,170,.7,70),.02,6,.05,1.4),.3),
  'stump.sprout': touch([0,.09,.18,.27].reduce((p,at,i) => p.tone(at,.4,[392,494,587,784][i],.5,undefined,.01),sound()),.24),
  'stump.fire': touch(sound().air(0,.8,700,3.2,.05,17).air(.1,.7,1400,1.4,.1,29).tone(0,.3,160,.6,80),.34),
  // bark splits for a second and a half, then a roar
  'stump.phase': voice(growl(slam(creak(growl(sound(),0,1.3,82,64,.6),.1,16,.085,170,.5),1.55,1.1),1.55,1.2,110,60,1.2).air(1.55,1.1,680,2.8,.03,23),.5),
  // anger leaves as a sigh, then a yawn and a quiet three-note "thank you"
  'stump.death': voice(growl(sound(),0,1.1,104,52,1).air(0,1,520,2.4,.04).tone(1.4,.32,118,1,50).voice(2.4,.9,96,148,.4,5).voice(3.2,.8,146,70,.4,5).tone(4,.7,262,.3,undefined,.03).tone(4.2,.7,330,.3,undefined,.03).tone(4.4,.9,392,.3,undefined,.03),.44),
}
