// Ranged weapon perk sounds. Shots and impacts sound as the family's, here only what the legendary adds.
import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
const add = (patch: Patch, peak = .28, priority = 2): SoundContent[string] => ({patch, peak, priority})

/** Fan: five spoke clicks in a row and a sigh of cloth. */
const slats = () => { const p = sound().air(0,.3,760,2.4,.02); for (let i=0;i<5;i++) p.air(i*.022,.02,1150+i*90,2.4,.001).tone(i*.022,.05,330+i*38,.45,300+i*38); return p }
/** Pendulum: tick, tock, and on the third a chime. */
const tick = (hz: number) => add(sound().air(0,.02,1500,2.4,.001).tone(0,.07,hz,1,hz*.9).tone(.09,.05,hz*.75,.5,hz*.7).air(.09,.016,1100,1.4,.001),.22)
/** Jackdaw: a short "kya", higher each time. */
const caw = (n: number) => add(sound().tone(0,.12,[390,440,494][n-1],1,[330,372,420][n-1],.008).tone(.004,.1,[585,660,740][n-1],.4,[500,560,630][n-1]).air(0,.09,1100,1.6,.004),.2+.03*n)

export const sounds: SoundContent = {
  'legend.fan': add(slats(),.3),
  'legend.fan.far': add(sound().air(0,.22,1350,2.8,.004).tone(0,.2,440,.8,330).tone(.01,.28,294,.5,220),.28),
  // A string stretched between two
  'legend.thread': add(sound().tone(0,.5,370,.9,392,.006).tone(.012,.42,554,.45,587,.008).tone(.02,.3,740,.16).air(0,.05,1300,1.6),.25),
  'legend.clockmaker.1': tick(440),
  'legend.clockmaker.2': tick(494),
  'legend.clockmaker': add(sound().air(0,.03,1400,2).tone(0,.75,523,.9,519,.003).tone(.004,.6,784,.42,780,.003).tone(.17,.7,523,.6,519,.003).tone(.174,.5,784,.28,780,.003).tone(0,.3,1443,.26,1440,.002).tone(.17,.28,1443,.18,1440,.002).air(.17,.03,1200,1.5),.32,3),
  // Nails torn out at once: iron squeal and a dull thud
  'legend.nail-puller': add(sound().air(0,.1,1500,3,.002).tone(0,.13,520,.7,240).tone(.01,.1,690,.35,330).air(.05,.3,520,3,.004).tone(.05,.3,140,1.3,52),.38,3),
  'legend.pumpkin': add(sound().air(0,.12,700,3.2,.002).tone(0,.2,190,1.2,84).air(.05,.05,1200,1.6).air(.11,.05,1000,1.4).air(.17,.05,1150,1.2).tone(.06,.16,247,.4,165),.34),
  // Firefly lit and hums
  'legend.firefly': add(sound().tone(0,.7,392,.6,440,.05).tone(.03,.6,494,.4,554,.06).tone(.1,.5,659,.16,698,.06).air(0,.3,900,.8,.03),.24),
  'legend.wick': add(sound().air(0,.45,420,3.2,.02,7).air(0,.24,1000,1.6,.01).air(.12,.03,1350,1.3,.001).air(.21,.03,1500,1.1,.001).air(.3,.03,1250,.9,.001),.28),
  'legend.north-wire': add(sound().air(0,.05,1500,3.4,.001).air(.03,.3,1100,2.4,.003,38).tone(0,.24,310,.8,92).tone(.02,.4,147,.8,73),.38,3),
  'legend.moon-pair': add(sound().tone(0,.8,440,.6,466,.04).tone(.03,.75,659,.34,698,.05).tone(.06,.6,330,.4,330,.04).air(0,.6,1200,1,.05,6),.25),
  'legend.galka-boomerang.1': caw(1),
  'legend.galka-boomerang.2': caw(2),
  'legend.galka-boomerang.3': caw(3),
  'legend.galka-boomerang': add(sound().air(0,.16,1050,2.6,.004,27).tone(0,.12,392,.7,494).tone(.02,.1,587,.3,740),.25),
}
