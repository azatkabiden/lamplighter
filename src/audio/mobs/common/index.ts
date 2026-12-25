import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .28): Entry => ({patch, peak, priority: 2})

/** Первые удары общих врагов звучат голосами из catalog.ts, здесь вторые: их слышно иначе с первого мига замаха. */
export const sounds: SoundContent = {
  // сжимается с урчанием и взвизгивает, взлетая
  'shoroh.leap.windup': windup(sound().voice(0,.24,190,150,.4,23).air(0,.2,900,1.4,.05).voice(.27,.3,420,760,.45,0).air(.27,.31,1500,2.2,.12)),
  'shoroh.leap': touch(sound().air(0,.08,1100,3).tone(0,.14,210,.9,88).air(.03,.2,1500,1.4,.01,29)),

  // три коротких «ап» и долгий вдох
  'plevun.fan.windup': windup([0,.16,.32].reduce((p,at,i) => p.tone(at,.12,260+i*70,.5,420+i*90).air(at,.1,1300,1.2),sound().voice(.44,.38,180,300,.4,17).air(.44,.39,900,2,.3))),
  'plevun.fan': touch([0,.05,.1].reduce((p,at) => p.air(at,.08,1350,2.4).tone(at,.13,240,.6,110),sound())),
  'plevun.shove.windup': windup(sound().voice(0,.3,230,140,.45,14).air(.02,.44,600,1.8,.25).tone(.2,.28,190,.3,300,.1),.27),
  'plevun.shove': touch(sound().tone(0,.2,170,1,330,.004,11).air(0,.08,800,2.8).tone(.2,.12,240,.4,420)),

  // щит скребёт по земле, потом топот
  'schitnik.rush.windup': windup(sound().tone(0,.12,420,.5,360).air(0,.4,1500,1.7,.06,33).tone(.05,.36,176,.35,168,.05,19).voice(.38,.38,120,210,.45,18)),
  'schitnik.rush': touch([0,.1,.2,.3].reduce((p,at) => p.tone(at,.09,170,.8,92).air(at,.06,760,1.6),sound().air(0,.4,620,1.6,.08)),.3),

  // долгий вдох и выдох ветром
  'svechkoduv.gust.windup': windup(sound().air(0,.57,1500,2.2,.42).voice(0,.5,260,430,.3,9).tone(.04,.5,390,.2,620,.3)),
  'svechkoduv.gust': touch(sound().air(0,.55,760,3.2,.03,8).air(.02,.35,1650,1.6,.04).tone(0,.3,300,.3,140)),
}
