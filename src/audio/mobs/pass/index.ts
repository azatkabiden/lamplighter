import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .14): Entry => ({patch, peak, bus: 'voices', priority: 0})
const death = (patch: Patch, peak = .22): Entry => ({patch, peak, bus: 'voices'})

/** Snow creaks under the hand: short dry rustles. */
function creak(p: Patch, at: number, count: number, gap: number, level: number, hz = 1500) {
  for (let i=0;i<count;i++) p.air(at+i*gap,gap*.8,hz*[1,1.25,.9,1.15][i%4],2.4*level,.008,41).tone(at+i*gap,gap*.6,hz*.22*[1,1.1,.95,1.2][i%4],.25*level,hz*.26,.006,37)
  return p
}
/** Soft muffled snow slap. */
const thud = (p: Patch, at: number, level: number) => p.tone(at,.2,130,1.1*level,52).air(at,.16,520,3*level).air(at,.05,1500,1.8*level)
/** Ice rings thin and brittle. */
const ice = (p: Patch, at: number, hz: number, level: number) => p.tone(at,.26,hz,.5*level,hz*.995,.002).tone(at,.14,hz*2.41,.17*level,hz*2.4,.002).air(at,.03,1900,2.6*level)
/** Wind rises and falls. */
const gust = (p: Patch, at: number, long: number, hz: number, level: number, rise = .4) => p.air(at,long,hz,3*level,long*rise,5).air(at,long,hz*2.1,1.3*level,long*rise,7)
/** Train bell: two cups in turn. */
function bell(p: Patch, at: number, count: number, gap: number, level: number) {
  for (let i=0;i<count;i++) p.tone(at+i*gap,gap*1.5,i%2?1180:1480,.6*level,i%2?1178:1478,.002).tone(at+i*gap,gap*.8,i%2?3010:3780,.2*level,undefined,.002)
  return p
}

export const sounds: SoundContent = {
  'snowling.windup': windup(creak(sound().voice(0,.5,120,180,.35,13),.02,6,.09,.8),.26),
  'snowling.throw': touch(sound().air(0,.2,900,3,.02).voice(0,.14,190,120,.4,14),.25),
  'snowling.splat': touch(creak(thud(sound(),0,.8),.05,3,.05,.4),.24),
  'snowling.dig': windup(creak(sound().tone(0,.52,90,.5,130,.2),0,5,.11,1,1100),.27),
  'snowling.wall': touch(creak(thud(thud(sound(),0,1),.07,.6),.12,5,.06,.6,1000),.34),
  'snowling.melt': touch(creak(ice(thud(sound(),0,.8),.03,1250,.5),.06,6,.07,.6),.28),
  'snowling.voice': voice(creak(sound().voice(0,.2,150,118,.6,14).voice(.22,.16,130,150,.5,14),.05,3,.1,.3),.14),
  'snowling.death': death(creak(thud(sound().voice(0,.36,180,70,.6,12),.3,.9),.36,5,.07,.6),.24),

  'icepick.windup': windup(ice(sound().voice(0,.36,170,260,.4,24).air(.04,.36,1300,2.2,.26),.02,1900,.5),.26),
  'icepick.lunge': touch(ice(ice(sound().air(0,.12,1700,3.4,.006).tone(0,.1,360,.6,160),.01,1320,.8),.05,1760,.4),.28),
  // second lunge heard at once: beak clangs on beak
  'icepick.second': windup(ice(ice(sound().air(.03,.3,1500,2.4,.2),0,1660,.8),.07,1870,.6),.27),
  'icepick.strike': touch(ice(ice(thud(sound(),0,.7),.01,1420,.9),.06,1870,.5),.31),
  // crouches, crust crunches, and takes off with a whistle
  'icepick.crouch': windup(creak(sound().voice(0,.34,140,110,.4,22).air(.42,.34,1500,2.8,.3),.02,4,.09,.7,1200),.27),
  'icepick.slam': touch(ice(ice(ice(thud(sound(),0,1.1),0,1320,.9),.03,1760,.7),.32,1500,.3),.35),
  'icepick.voice': voice(ice(sound().voice(0,.12,240,300,.5,28).voice(.14,.12,280,210,.5,28),.04,2500,.2),.13),
  'icepick.death': death(ice(ice(ice(sound().voice(0,.34,300,110,.5,22),.12,1900,.5),.22,1500,.5),.34,1150,.5),.22),

  'blizzard.windup': windup(gust(sound().tone(0,.66,420,.4,760,.3,6),0,.68,700,.9,.8),.28),
  'blizzard.field': touch(gust(ice(ice(sound(),0,1330,.5),.08,1760,.4),0,.9,620,1.1,.08),.32),
  // draws a note upward, ringing builds in the sky
  'blizzard.call': windup(ice(ice(sound().tone(0,.7,520,.4,1180,.3,7).tone(.1,.6,784,.25,1568,.3,7).air(0,.7,1400,1.4,.5,9),.3,1900,.25),.5,2200,.25),.27),
  'blizzard.drop': touch(gust(sound().tone(0,.22,1180,.4,520,.01,7),0,.3,900,.6,.1),.22),
  'blizzard.icicle': touch(ice(ice(thud(sound().tone(0,.24,1900,.3,900,.02).air(0,.24,2000,1.4,.2),.25,.6),.25,1420,.9),.28,1980,.6),.28),
  'blizzard.calm': touch(gust(sound().tone(0,.6,700,.35,280,.02,6),0,.7,900,.7,.05),.2),
  'blizzard.voice': voice(gust(sound().tone(0,.7,520,.4,640,.2,5).tone(.05,.6,784,.2,940,.2,5),0,.7,800,.5,.5),.13),
  'blizzard.death': death(ice(ice(gust(sound().tone(0,.9,880,.6,210,.02,7),0,.9,900,.8,.1),.5,1500,.4),.62,1150,.4),.22),

  'conductor.windup': windup(ice(sound().voice(0,.38,140,210,.5,18).air(.02,.38,1200,2.3,.28),.02,1700,.4),.3),
  // bell hurries: the run is now
  'conductor.bell': windup(creak(bell(sound(),0,7,.1,.8),.05,4,.16,.4),.34),
  'conductor.run': touch(gust(sound().tone(0,.5,620,.35,430,.02,11).air(0,.5,2100,2.4,.03,23),0,.55,800,.9,.06),.36),
  'conductor.stop': touch(creak(sound().air(0,.34,1700,4,.012,29).tone(0,.16,150,.7,70),.1,4,.05,.5),.3),
  'conductor.voice': voice(bell(sound().voice(0,.16,170,150,.6,19).voice(.2,.22,150,190,.6,19),.44,2,.1,.18),.17),
  'conductor.death': death(ice(ice(bell(sound().voice(0,.8,230,64,.6,15),.35,6,.13,.4),.8,1400,.5).tone(.95,.3,110,.9,48),1.0,1050,.5),.32),

  'avalancher.windup': windup(creak(sound().voice(0,.5,84,132,.6,10).tone(0,.5,70,.5,104,.2),.02,5,.1,.6,1000),.33),
  // mountain trembles ever harder
  'avalancher.rumble': windup([0,.16,.31,.45,.58,.7,.8,.89,.97].reduce((p,at,i) => p.tone(at,.14,96+i*4,.5+i*.06,70).air(at,.12,340+i*30,1.2+i*.2),sound().tone(0,1.08,72,.8,98,.7,9).air(0,1.08,260,2.6,.8,13)),.38),
  'avalancher.heave': touch(creak(thud(thud(sound().voice(0,.4,150,80,.6,12),0,1.2),.09,.9),.16,4,.07,.5,1000),.42),
  'avalancher.roll': touch([0,.13,.26,.39,.52,.65,.78,.91,1.04,1.17].reduce((p,at,i) => p.tone(at,.13,88-i,.7*(1-i*.07),52).air(at,.1,600,1.5*(1-i*.07)),sound().air(0,1.4,300,3.4,.06,8).tone(0,1.4,58,.8,48,.05,8)),.36),
  'avalancher.burst': touch(creak(ice(ice(thud(thud(sound().air(0,.4,700,3.6),0,1.4),.06,1),.04,1100,.6),.12,1500,.4),.15,7,.07,.7,1100),.42),
  'avalancher.voice': voice(sound().voice(0,.5,78,62,.7,9).voice(.55,.12,120,86,.6,12).air(0,.6,400,1.2,.1,11),.18),
  'avalancher.death': death(creak(thud(thud(sound().voice(0,.9,130,44,.7,10),.75,1.2),.95,.9),1.05,6,.08,.5,900),.35),
}
