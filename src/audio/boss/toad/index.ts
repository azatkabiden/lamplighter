import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .36): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .4): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .34): Entry => ({patch, peak, bus: 'voices', priority: 3})

/** Croak: a low voice, rattled by the throbbing throat, leaps at the end. */
const croak = (p: Patch, at: number, dur: number, hz: number, level = 1) => p.voice(at,dur*.6,hz,hz*.86,level,31).voice(at+dur*.55,dur*.45,hz*1.15,hz*1.9,level*1.1,27).tone(at,dur,hz*2,level*.35,hz*2.7,.02,29).air(at,dur,640,level*.8,.03,31)
/** Wet slap. */
const splat = (p: Patch, at: number, k = 1) => p.air(at,.12,900,2.8*k,.004).tone(at,.12,220,.9*k,70).air(at+.03,.22,2100,1.1*k,.01)
/** Jelly to the ground with full weight, then splashes. */
const flop = (p: Patch, at: number, k = 1) => p.air(at,.12,700,3.6*k).tone(at,.4,120,1.4*k,40).air(at+.03,.6,1500,1.7*k,.02).tone(at+.02,.16,240,.6*k,100)
/** Bubbles: short upward notes. */
function bubbles(p: Patch, from: number, count: number, step: number, hz: number, level: number) {
  for (let i=0;i<count;i++) { const f=hz*(1+(i*7%5)*.16); p.tone(from+i*step,.07,f,level*(.6+i%3*.25),f*1.7,.008) }
  return p
}

export const sounds: SoundContent = {
  // snoring, bubbles, one eyelid, the other; "Croak. I mean, mine."
  'toad.wake': voice(croak(croak(bubbles(sound().voice(0,.8,58,72,.5,9).air(0,1.4,360,1.6,.2),.3,12,.1,210,.4),1.7,.62,92,1.4),2.42,.34,120,.7).air(1.72,.9,520,2.2,.03,23),.48),
  'toad.voice': voice(croak(sound(),0,.42,96),.22),
  'toad.call': voice([0,.38,.76].reduce((p,at,i) => croak(p,at,.3,118+i*14,1),sound()),.36),

  // sucked in lips: a rising creak and a click
  'toad.tongue.windup': windup(sound().voice(.02,.62,82,176,.8,19).air(.05,.6,1100,1.6,.5).tone(.1,.55,300,.4,640,.3)),
  'toad.tongue': touch(splat(sound().air(0,.2,2600,3.2,.004).tone(0,.16,820,.9,190),.05,1),.4),
  'toad.catch': touch(splat(sound().tone(0,.1,520,.8,160),.02,1.1).tone(.12,.2,180,.6,340,.02),.36),
  // crouched with a creak, took off, shadow whistles down
  'toad.jump.windup': windup(croak(sound(),0,.3,84,.8).air(.3,.66,520,2.2,.5).tone(.34,.62,480,.4,150,.1)),
  'toad.jump': touch(flop(sound(),0,1.35),.52),
  'toad.spit.windup': windup(bubbles(sound().voice(.05,.68,96,128,.7,12).air(.1,.66,500,1.8,.5),.05,9,.075,260,.4)),
  'toad.spit': touch([0,.05,.1].reduce((p,at) => p.air(at,.14,1300,2.4,.004).tone(at,.14,360,.7,120),croak(sound(),0,.24,150,.8)),.4),
  'toad.splash': touch(bubbles(splat(sound(),0,.8),.1,6,.06,330,.3),.24),
  // three-second inhale: wind grows, the belly hums below
  'toad.inhale.windup': windup(sound().air(0,3,480,3.4,2.4).air(.2,2.8,1300,2.2,2.6,7).tone(0,3,62,.7,118,1.8,5).voice(.1,2.8,70,128,.5,6),.44),
  'toad.burp': touch(croak(sound(),0,.5,74,1.2).air(.02,.5,420,2.4,.02,19),.38),
  'toad.gulp.windup': windup(croak(sound(),0,.7,104,.8).air(.1,.7,700,1.6,.5)),
  'toad.eat': touch(splat(sound(),0,.9).tone(.12,.18,150,1,290,.02).tone(.24,.3,523,.3,784,.03),.34),
  // bomb in the belly: a muffled blast, coughing
  'toad.choke': touch([.42,.66,.94].reduce((p,at) => p.air(at,.14,800,2,.01,23).voice(at,.14,128,84,.8,23),flop(sound().air(0,.6,240,3.6,.01).tone(0,.7,74,1.6,34),0,.7)),.52),
  'toad.stun': touch(flop(sound(),0,1).tone(.3,.5,620,.35,380,.02,7).tone(.62,.5,540,.3,330,.02,7).voice(.2,.9,140,66,.7,11),.46),
  'toad.bubble': {patch: bubbles(sound().air(0,.4,480,1.2,.1),0,7,.055,240,.6), peak: .2, priority: 1},
  'toad.fuse': windup(sound().air(0,.7,3200,2.2,.5,33).tone(0,.68,420,.6,1100,.4,15),.3),
  'toad.blast': touch(sound().air(0,.2,900,4,.003).air(.04,.8,300,3.4,.02).tone(0,.5,96,1.5,36).air(.1,.7,1900,1,.05,27),.52),
  'toad.flood': touch(bubbles(sound().air(0,2.6,340,3.2,1.2,3).air(.3,2.4,1100,1.5,1.4).tone(0,2.4,82,.8,112,1),.4,16,.12,190,.35),.42),
  // flopped, bloats, then burst
  'toad.phase': voice(croak(bubbles(flop(sound().air(0,.7,520,2.2,.04).tone(0,.8,300,.6,130,.02),.9,1),1.05,14,.06,220,.5).voice(1.05,.85,66,160,.8,17),1.9,.95,88,1.5).air(1.9,1.1,760,2.8,.03,23).tone(1.92,1,392,.3,588,.1),.5),
  // light came out with a sigh, hiccuped, yawned, three warm notes
  'toad.death': voice(croak(croak(sound().air(1.4,1.1,620,2.6,.2),0,.6,100,1),2.9,.2,190,.7).voice(1.4,1,150,70,.8,7).voice(3.6,.9,120,64,.4,5).tone(4,.7,294,.3,undefined,.03).tone(4.2,.7,370,.3,undefined,.03).tone(4.4,.9,440,.3,undefined,.03),.44),
}
