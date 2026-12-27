import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .36): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .4): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .34): Entry => ({patch, peak, bus: 'voices', priority: 3})

/** Snuffles: two short breaths through the nose. */
const sniff = (p: Patch, at: number, k = 1) => p.air(at,.11,1700,1.6*k,.05).air(at+.16,.13,2100,1.9*k,.06)
/** Grumbles under its breath, nasally. */
const grumble = (p: Patch, at: number, dur: number, hz: number, k = 1) => p.voice(at,dur,hz,hz*.8,k,14).voice(at,dur,hz*2.02,hz*1.5,k*.4,14).air(at,dur,420,k*.5,.05,14)
/** Digs: rock crunches under the shovels, rate strokes per second. */
const dig = (p: Patch, at: number, dur: number, k = 1, rate = 9) => p.air(at,dur,520,2.4*k,.08,rate).air(at,dur,1500,1.1*k,.1,rate*2).tone(at,dur,58,.8*k,74,.08,rate)
/** Boulder to the ground and crumbs after. */
const slam = (p: Patch, at: number, k = 1) => p.air(at,.16,480,3.6*k,.003).tone(at,.38,104,1.5*k,36).air(at+.05,.5,1700,1.1*k,.02,23)
/** Bell: fundamental and inharmonic partials. */
const bell = (p: Patch, at: number, hz: number, dur: number, k = 1) => p.tone(at,dur,hz,k,undefined,.003).tone(at,dur*.8,hz*2.02,k*.5,undefined,.003).tone(at,dur*.55,hz*2.74,k*.35,undefined,.003).tone(at,dur*.3,hz*5.1,k*.2,undefined,.002).air(at,.05,2000,k*2.2,.002)
/** Crystals: a ringing scatter. */
function glass(p: Patch, at: number, count: number, step: number, k: number) {
  for (let i=0;i<count;i++) p.tone(at+i*step,.12,1300+(i*7%5)*310,k*(.4+i%3*.25),undefined,.002)
  return p
}

export const sounds: SoundContent = {
  // rumble under the floor, burst out, flopped; "Shhh!"
  'drill.wake': voice(slam(dig(sound(),0,.92,1.1,7),.95,1.1).air(1.7,.95,2100,3.4,.12).air(1.75,.85,1500,1.4,.2),.48),
  'drill.voice': voice(sniff(sound(),0,.8).voice(.34,.2,112,96,.5,14),.2),
  'drill.call': voice(grumble([0,.28,.56].reduce((p,at) => p.tone(at,.12,190,1.4,90,.002).air(at,.07,1200,1.8,.003),sound()),.75,.4,104,.7),.36),
  'drill.hark': voice(sniff(sound(),0,1.2).voice(.34,.28,130,230,1,9),.36),

  'drill.dig.windup': windup(dig(grumble(sound(),0,.25,118,.6),.05,.53,1,8)),
  'drill.dig': touch(slam(sound(),0,.6).air(.05,.6,300,1.6,.05,9),.34),
  // rumble underfoot grows and breaks up faster
  'drill.surface.windup': windup(sound().air(0,.9,220,3,.65,11).tone(0,.9,42,1.2,92,.4,11).air(.3,.6,1300,1.2,.45,19),.42),
  'drill.surface': touch(slam(sound().air(0,.3,1100,2.4,.004),0,1.3).voice(.02,.3,150,96,.8,17),.52),
  'drill.claws.windup': windup(grumble(sound(),0,.42,108,.8).air(.08,.5,900,1.4,.35)),
  'drill.claws': touch([0,.03,.06].reduce((p,at) => p.air(at,.13,2900,1.9,.003).tone(at,.1,1500,.25,700,.002),sound()).air(0,.22,800,2.4,.01).tone(0,.14,170,.9,70),.42),
  // two paw strikes, cracking above
  'drill.rocks.windup': windup(sound().tone(0,.2,96,1.2,50).air(0,.12,600,2,.003).tone(.4,.2,96,1.4,50).air(.4,.12,600,2.4,.003).air(.35,.6,1500,1.5,.35,27).tone(.5,.46,1900,.12,700,.2)),
  'drill.rock': touch(glass(slam(sound(),0,.75),.03,3,.05,.2),.24),
  // crack crawls across the hall, crystals sing upward
  'drill.rush.windup': windup(sound().air(0,.98,700,2,.6,31).tone(0,.98,392,.4,1175,.5).tone(.1,.86,494,.3,1480,.5).tone(0,.98,52,1,86,.4,13)),
  'drill.rush': touch(glass(dig(sound().air(0,.9,380,3.2,.03),0,.88,1.3,17),.02,9,.09,.25),.44),
  'drill.bell.windup': windup(dig(sniff(sound(),0,.8).voice(.3,.55,120,200,.9,17),.26,.62,1,11)),
  'drill.bump': touch(slam(sound(),0,1).voice(.1,.3,170,90,.8,13),.4),
  'drill.ring': {patch: bell(sound(),0,392,1.6), peak: .34, priority: 2},
  // head into the bell: everything booms, then ringing in the ears
  'drill.crash': touch(bell(slam(sound(),0,1.2),0,196,2.6,1.6).tone(.3,1.6,784,.25,760,.2,6).voice(.25,.9,180,74,.9,8),.56),
  'drill.gloom': {patch: sound().tone(0,.5,880,.6,220,.02).air(0,.5,900,1.2,.2).tone(.02,.4,1320,.3,330,.02), peak: .22, priority: 1},
  // back swells, crystals broke through the hide
  'drill.phase': voice(glass(slam(grumble(sound().air(0,1.6,480,2,.9,9),0,1.5,96,1),1.6,1.2),1.6,16,.07,.45).voice(1.6,1.1,150,210,1.1,15).tone(1.6,1,523,.35,784,.05),.5),
  // crystals crumbled, sneezed, yawned, three warm notes
  'drill.death': voice(glass(grumble(sound(),0,.5,120,.9),.3,14,.07,.4).air(2.1,.4,1200,1.4,.35).air(2.62,.2,2400,3.6,.004).voice(2.6,.22,260,130,1.2,5).voice(3.4,1,150,72,.6,5).tone(4,.7,294,.3,undefined,.03).tone(4.2,.7,370,.3,undefined,.03).tone(4.4,.9,440,.3,undefined,.03),.44),
}
