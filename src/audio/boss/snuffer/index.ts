import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .36): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .4): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .34): Entry => ({patch, peak, bus: 'voices', priority: 3})

/** Iron on stone: the snuffer knocked on the floor. */
const knock = (p: Patch, at: number, k = 1) => p.air(at,.05,1800,2.4*k,.002).tone(at,.5,196,.8*k,190,.002).tone(at,.36,523,.3*k,517,.002).tone(at,.22,1318,.14*k,1300,.002)
/** The old one breathes: a hoarse exhale. */
const breath = (p: Patch, at: number, dur: number, k = 1) => p.air(at,dur,900,1.6*k,dur*.3).voice(at+dur*.1,dur*.8,128,104,.3*k,24)
/** Darkness: a low hum that sucks in air. */
const hum = (p: Patch, at: number, dur: number, from: number, to: number, k = 1) => p.tone(at,dur,from,.9*k,to,dur*.6,7).tone(at,dur,from*1.5,.3*k,to*1.48,dur*.6,5)
/** Warm chord note by note, like a lamp. */
function glow(p: Patch, at: number, notes: readonly number[], step: number, dur: number, k = 1) { notes.forEach((hz,i) => p.tone(at+i*step,dur,hz,k*(1-i*.08),undefined,.02).tone(at+i*step,dur*.6,hz*2,k*.22,undefined,.01)); return p }

export const sounds: SoundContent = {
  // got up with a grunt, knocked, raised the head
  'snuffer.wake': voice(hum(knock(breath(breath(sound(),0,.7,.8),.8,.6),1.72,1.3),1.75,1.1,110,73,.8),.46),
  'snuffer.voice': voice(breath(sound(),0,.6),.2),

  // snuffer whistle: short wind-up, wide sweep
  'snuffer.combo.windup': windup(sound().air(0,.44,700,1.8,.32).tone(.02,.42,220,.4,370,.3).air(0,.05,2600,1,.003)),
  'snuffer.combo': touch(sound().air(0,.24,1500,3.6,.02).air(.02,.22,520,2.4,.03).tone(0,.16,330,.5,140,.004).tone(.03,.3,1046,.1,1040,.003)),
  // lantern draws in light, then spits darkness
  'snuffer.bolt.windup': windup(hum(sound().air(0,.52,2400,1.5,.42),0,.56,150,330,.8)),
  'snuffer.bolt': touch(sound().air(0,.2,480,3,.004).tone(0,.34,300,1,82,.004).tone(.02,.3,455,.4,120,.004),.38),
  'snuffer.bolt.end': touch(sound().air(0,.22,800,2,.003).tone(0,.2,160,.7,70),.24),
  'snuffer.snuff.windup': windup(sound().tone(0,.44,523,.3,392,.05,9).air(.04,.42,1300,1.4,.3).tone(0,.3,784,.12,740,.004)),
  // the cap came down: the flame hissed
  'snuffer.snuff': touch(sound().air(0,.05,2000,2.4,.002).tone(0,.3,659,.5,640,.002).tone(.02,.5,392,.5,262,.004).air(.05,.7,1700,1.7,.01).air(.05,.4,900,1.4,.01),.36),

  // memory: voices of those you know, but muffled, from the dark
  'snuffer.roots.windup': windup(sound().voice(0,.7,82,64,.9,17).air(.1,.62,260,2.2,.4,21).tone(.05,.68,65,.7,98,.4)),
  'snuffer.roots': touch(sound().air(0,.4,420,3.6,.004).tone(0,.4,98,1.3,46).air(.05,.24,1900,1.4,.01,37),.46),
  'snuffer.jump.windup': windup(sound().voice(0,.34,98,150,1,31).air(.34,.6,620,2,.45).tone(.34,.62,165,.5,392,.4)),
  'snuffer.burrow.windup': windup(sound().air(0,.84,300,2.8,.4,26).tone(0,.84,62,.9,110,.5,19).air(.1,.7,1500,.9,.4,33)),
  'snuffer.dive.windup': windup(sound().tone(0,.36,277,.7,247,.03,5).air(0,.36,660,1.4,.05).air(.4,.46,2300,2.2,.34).tone(.4,.46,740,.35,1480,.34)),
  'snuffer.dive': touch(sound().air(0,.5,1300,3.4,.01).air(0,.6,430,2.6,.03).tone(0,.45,1100,.4,220,.01),.44),
  'snuffer.slam': touch(sound().air(0,.3,380,3.8,.003).tone(0,.5,110,1.6,38).tone(.01,.3,220,.5,70).air(.06,.4,1600,1.2,.02),.5),

  // spent: leans on the snuffer gasping
  'snuffer.tired': voice(breath(breath(knock(sound(),0,.6),.12,.55,1.2),.85,.6,1.1),.36),
  'snuffer.blind': voice(glow(sound().voice(0,.5,190,120,1,27).air(0,.3,2200,2,.003),0,[784,988,1175],.03,.5,.4),.44),
  'snuffer.roll': touch(sound().air(0,.4,520,3,.05).air(.12,.26,1300,1.4,.05).tone(.3,.14,120,.7,70),.32),
  'snuffer.call': voice(hum(hum(sound().air(0,.9,520,1.8,.3),0,.9,98,147),.16,.8,117,175,.7),.38),
  'snuffer.phase': voice(hum(hum(sound().air(0,1.7,500,2.4,1.4),0,1.7,73,196,1),.3,1.4,110,294,.6).voice(.2,1.2,120,170,.4,23),.44),
  // light left the hall: a thud and a long drop
  'snuffer.dark': touch(knock(sound().air(0,1.2,420,4,.02).tone(0,1.5,98,1.6,31).tone(0,1.1,147,.7,41).air(.1,1.5,2600,1,.1),0,1),.54),
  'snuffer.recall': touch(hum(sound().air(0,.8,900,3,.6).air(.78,.6,420,3.4,.01).tone(.78,1,92,1.5,40,.004),0,.8,65,262),.5),

  // lowered the snuffer: iron clanked on the floor, and it grew quiet
  'snuffer.ask': voice(breath(knock(sound().air(0,.5,700,1.3,.02),.5,.7),.9,.9,.9),.38),
  // warmth, mask crack at 0.9 s, a sigh and lamps one by one
  'snuffer.offer': touch((() => {
    const p=glow(sound(),0,[262,330,392],.16,1.1,.5)
    p.air(.9,.06,3600,3.4,.002).tone(.9,.2,1700,.7,900,.002).air(.94,.5,700,2.6,.01)
    for (let i=0;i<4;i++) p.tone(.94+i*.05,.09,1400+(i*7%4)*420,.35,900,.002)
    glow(p,1,[523,659,784,1047],.09,1.8,.6); breath(p,1.7,.8,.8)
    ;[392,440,523,587,659,784,880,1047].forEach((hz,i) => p.tone(2.6+i*.3,.9,hz,.42,undefined,.01).tone(2.6+i*.3,.4,hz*2,.12,undefined,.005))
    return glow(p,5,[262,392,523,659],.05,1.3,.5)
  })(),.5),
  'snuffer.death': voice(breath(hum(sound(),0,1.2,147,55,.6),.1,1.3),.34),
}
