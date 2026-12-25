import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .14): Entry => ({patch, peak, bus: 'voices', priority: 0})
const death = (patch: Patch, peak = .22): Entry => ({patch, peak, bus: 'voices'})

/** Шёпот: шипит и дрожит. */
const whisper = (p: Patch, at: number, long: number, hz: number, level: number, rise = .3) => p.air(at,long,hz,3*level,long*rise,17).air(at,long,hz*1.9,1.4*level,long*rise,23)
/** Деревяшка о деревяшку. */
const knock = (p: Patch, at: number, hz: number, level: number) => p.tone(at,.07,hz,.8*level,hz*.8,.002).air(at,.03,hz*2.6,2.6*level)
/** Шарниры скрипят. */
const creak = (p: Patch, at: number, long: number, hz: number, level: number, to = 1.4) => p.tone(at,long,hz,.4*level,hz*to,.03,29).air(at,long,hz*3,1.2*level,.03,31)
/** Сталь о сталь. */
const steel = (p: Patch, at: number, hz: number, level: number, long = .3) => p.tone(at,long,hz,.4*level,hz*.997,.002).tone(at,long*.7,hz*1.52,.3*level,hz*1.51,.002).tone(at,long*.4,hz*2.63,.2*level,hz*2.6,.002).air(at,.04,2400,3*level)
/** Метла по булыжнику. */
const broom = (p: Patch, at: number, long: number, level: number) => p.air(at,long,1500,3.4*level,long*.3,37).air(at,long,620,2*level,long*.4,19)
/** Жесть с фонарями гремит. */
function rattle(p: Patch, at: number, count: number, gap: number, level: number) {
  for (let i=0;i<count;i++) p.tone(at+i*gap,.08,[620,910,740,1080][i%4],.3*level*(1-i/count*.5),[610,900,730,1070][i%4],.002).air(at+i*gap,.035,1900,1.8*level*(1-i/count*.5))
  return p
}
/** Музыкальная шкатулка. */
const tune = (p: Patch, at: number, notes: readonly number[], gap: number, level: number) => { notes.forEach((hz,i) => p.tone(at+i*gap,gap*2,hz,.5*level,hz,.002).tone(at+i*gap,gap,hz*3.01,.15*level,undefined,.002)); return p }

export const sounds: SoundContent = {
  'ten.windup': windup(whisper(sound().tone(0,.42,240,.4,420,.12,13),0,.43,900,.9,.8),.26),
  'ten.strike': touch(steel(whisper(sound(),0,.16,1300,1.1,.06),.01,1240,.6,.22),.28),
  // стекает вниз: тон падает, шёпот уходит в землю и поднимается снова
  'ten.sink': windup(whisper(whisper(sound().tone(0,.4,420,.45,110,.03,11).tone(.5,.32,110,.45,360,.26,13),0,.42,800,.9,.1),.42,.42,1100,1,.9),.27),
  'ten.stab': touch(steel(whisper(sound().tone(0,.14,380,.6,140),0,.2,1500,1.2,.04),0,1480,.7,.26),.3),
  'ten.mark': touch(whisper(sound().tone(0,.3,180,.4,120,.03,9),0,.36,520,.7,.2),.2),
  'ten.roll': touch(whisper(sound().tone(0,.3,300,.5,120,.02,9),0,.34,600,1.1,.1),.24),
  'ten.fade': touch(whisper(sound().tone(0,.4,900,.45,340,.004,31).tone(0,.3,1410,.25,500,.004,27),0,.42,1500,.7,.04),.26),
  'ten.voice': voice(whisper(whisper(sound(),0,.22,1100,.7),.26,.3,800,.7),.13),
  'ten.death': death(whisper(sound().tone(0,.6,460,.6,80,.01,11).tone(.02,.56,230,.5,50,.01,7),0,.7,900,1,.06),.22),

  'maneken.windup': windup(creak(creak(knock(sound(),0,420,.6),.04,.3,190,.9),.34,.32,240,1,1.7),.33),
  'maneken.slam': touch(knock(knock(sound().tone(0,.36,118,1.2,62).air(0,.24,460,3.2),.01,340,1),.06,280,.7),.43),
  // пружина заводится: щелчки всё чаще
  'maneken.coil': windup([0,.2,.36,.49,.59,.67,.74].reduce((p,at,i) => knock(p,at,320+i*35,.5+i*.05),creak(sound(),.02,.78,170,.7,2)),.32),
  'maneken.spin': touch(knock([0,.16,.32].reduce((p,at,i) => p.air(at,.15,640-i*90,3.6-i*.8,.05),sound().tone(0,.3,130,.9,70)),.02,300,.9),.4),
  // замер: два сухих щелчка
  'maneken.freeze': touch(knock(knock(sound(),0,520,.8),.09,430,.8),.24),
  'maneken.wake': touch(knock(creak(sound(),0,.26,210,.8,.7),.24,380,.6),.22),
  'maneken.voice': voice(creak(knock(sound(),.0,460,.4),.04,.34,170,.7,1.2),.13),
  'maneken.death': death([0,.13,.22,.36,.44,.6,.7].reduce((p,at,i) => knock(p,at,[420,330,500,280,390,240,310][i],1-i*.09),creak(sound().tone(.3,.3,110,.9,46),0,.3,260,1,.5)),.3),

  'fonarnik.windup': windup(creak(steel(sound(),0,520,.4,.2),.03,.44,310,.9,1.6),.27),
  'fonarnik.strike': touch(steel(sound().air(0,.16,1100,3,.012),.02,680,.8,.3),.29),
  // фонарь гудит над головой кругами и улетает
  'fonarnik.whirl': windup(creak([0,.18,.34].reduce((p,at,i) => p.air(at,.16,700+i*160,2.4,.07),sound().air(.5,.48,900,1.8,.1,15).tone(.5,.48,520,.3,240,.05,12)),0,.4,280,.7,1.5),.28),
  'fonarnik.crash': touch(whisper(steel(steel(sound().air(0,.08,2300,3.8).tone(0,.2,160,.8,70),0,1650,.6,.2),.05,2150,.4,.2),.04,.5,560,1,.08),.33),
  // долгий вдох: успей сбить
  'fonarnik.breath': windup(sound().air(0,1.44,1000,2.6,1.1).air(.4,1.04,1700,1.4,.8,13).tone(.02,1.42,190,.3,330,.9,6),.27),
  'fonarnik.out': touch(whisper(sound().air(0,.12,2100,3.4).tone(0,.5,520,.5,130,.004),.02,.6,700,.9,.05),.28),
  'fonarnik.voice': voice(creak(steel(sound(),0,430,.35,.26),.08,.3,260,.5,.8),.13),
  'fonarnik.death': death(steel(steel(creak(sound(),0,.34,420,.9,.4),.34,360,1,.6),.52,470,.6,.4).tone(.34,.24,120,.9,50),.27),

  'dvornik.windup': windup(broom(rattle(sound().voice(0,.6,86,140,.6,11),.02,4,.12,.5),.1,.78,.7),.34),
  'dvornik.sweep': touch(rattle(broom(broom(sound().tone(0,.4,110,.8,52),0,.42,1.3),.06,.5,.8),.1,5,.07,.6),.42),
  'dvornik.dark': touch(whisper(sound().tone(0,.8,150,.7,62,.03,6),0,.85,480,.9,.1),.25),
  'dvornik.voice': voice(rattle(sound().voice(0,.3,96,78,.7,11).voice(.34,.22,110,84,.7,11),.1,3,.12,.25),.18),
  'dvornik.death': death(rattle(sound().voice(0,.9,140,46,.7,10).tone(.8,.4,86,1.2,38).air(.8,.3,420,3),.8,9,.075,1),.36),

  'bliznetsy.windup': windup(steel(tune(sound(),0,[1047,1175,1319],.13,.5),.02,900,.4,.44),.28),
  // ножницы раскрываются: нота ползёт вверх
  'bliznetsy.open': windup(tune(steel(sound().tone(.02,.84,620,.4,1240,.5,9).air(.02,.84,1700,2.4,.6,21),0,1100,.5,.4),.1,[1319,1047,1319,1568],.18,.4),.31),
  'bliznetsy.snip': touch(steel(steel(sound().air(0,.06,1700,3.6),0,1120,1,.34),.05,1480,.9,.42),.38),
  'bliznetsy.voice': voice(tune(sound(),0,[1319,1047,1175,784],.12,.5),.13),
  'bliznetsy.death': death(steel(tune(sound().voice(0,.5,330,120,.4,17),.1,[1319,1175,1047,880,784,587],.14,.5),1.0,700,.7,.5).tone(1.0,.25,110,.8,48),.3),
}
