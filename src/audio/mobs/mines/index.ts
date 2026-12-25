import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .14): Entry => ({patch, peak, bus: 'voices', priority: 0})
const death = (patch: Patch, peak = .22): Entry => ({patch, peak, bus: 'voices'})

/** Осыпь: камешки стучат всё реже. */
function rubble(p: Patch, from: number, count: number, level: number, hz = 520) {
  for (let i=0;i<count;i++) p.air(from+i*.045+i*i*.006,.05,hz*[1.7,1.2,2,1.4][i%4],2.2*level*(1-i/count*.6)).tone(from+i*.045+i*i*.006,.05,hz*[1,.8,1.25,.9][i%4],.5*level)
  return p
}
/** Кристалл: чистые высокие тоны, долго тают. */
const ring = (p: Patch, at: number, hz: number, long: number, level: number) => p.tone(at,long,hz,level,hz,.003).tone(at,long*.6,hz*2.76,level*.4,hz*2.75,.002)
/** Удар кувалды по камню: бас, треск, звон железа. */
const slam = (p: Patch, at: number, level: number) => p.tone(at,.42,96,1.2*level,38).air(at,.09,900,3.6*level).air(at,.3,420,2.6*level).tone(at,.16,740,.3*level,720)
/** Свисток: два тона рядом бьются, горошина трещит. */
const pea = (p: Patch, at: number, long: number, level: number) => p.tone(at,long,1480,level,1510,.01,31).tone(at,long,1570,level*.8,1585,.01,31).air(at,long,1500,level*1.6,.02,31)
/** Певчий тянет «о»: основной тон, октава и квинта чуть мимо строя. */
const sing = (p: Patch, at: number, hz: number, long: number, level: number) => p.tone(at,long,hz,level,hz*1.01,.07,5.5).tone(at,long,hz*2,level*.5,hz*2.02,.09,5.5).tone(at,long,hz*3.02,level*.22,hz*3,.1,6).air(at,long,hz*3,level*.5,.08)

export const sounds: SoundContent = {
  // половины скрежещут, расходясь, жила звенит
  'oskolok.windup': windup(ring(rubble(sound().air(0,.42,700,2.2,.02,34),0,3,.5),.02,1180,.44,.24).tone(.02,.44,300,.4,420,.05,21),.26),
  'oskolok.lunge': touch(ring(ring(sound().air(0,.05,1900,3),0,1560,.26,.5),.03,2080,.2,.35).tone(0,.09,420,.7,210),.27),
  // осколки отходят от спины один за другим, каждый звенит выше
  'oskolok.crackle': windup([0,.12,.24].reduce((p,at,i) => ring(p.air(at,.04,2000,2.4),at,1180+i*260,.24,.32),sound().tone(0,.52,210,.4,390,.2,27)),.26),
  'oskolok.fan': touch([0,.03,.06].reduce((p,at,i) => ring(p.air(at,.1,1500+i*300,2.6,.01),at,1700+i*280,.16,.35),sound().tone(0,.08,520,.6,260)),.27),
  'oskolok.split': touch(rubble(ring(ring(ring(sound().air(0,.09,1500,3.8),0,1320,.4,.5),.05,1760,.36,.4),.1,2200,.3,.3).tone(0,.2,220,.9,90),.06,7,.8),.32),
  'oskolok.voice': voice(ring(rubble(sound().voice(0,.16,210,170,.5,31),.05,3,.5),.12,1480,.22,.3),.13),
  'oskolok.death': death(rubble(sound().voice(0,.34,240,90,.5,23).air(0,.1,1300,2.6),.04,7,.6),.2),

  'kamenschik.windup': windup(rubble(sound().voice(0,.6,78,126,.5,11).air(.1,.72,460,2.2,.4),.02,5,.35,380).tone(.2,.64,118,.4,176,.3,7),.33),
  'kamenschik.slam': touch(rubble(slam(sound(),0,1),.1,6,.6,360),.44),
  // выворачивает глыбу, хекает, глыба свистит в воздухе
  'kamenschik.heave': windup(rubble(sound().voice(0,.5,70,112,.5,10).voice(.56,.2,150,90,.6,12).air(.7,.72,380,2.4,.5),.03,7,.5,300),.33),
  'kamenschik.boulder': touch(rubble(slam(sound().air(0,.16,700,3.2),0,.9),.06,9,.8,300),.42),
  'kamenschik.drag': windup(sound().voice(0,.4,96,140,.5,12).air(.02,.74,820,2.6,.6,29).tone(.05,.7,240,.35,330,.4,23),.31),
  'kamenschik.sweep': touch(rubble(sound().air(0,.34,520,3.8,.05).tone(0,.3,130,1,60).tone(.03,.2,820,.3,790),.12,4,.5,420),.4),
  'kamenschik.crack': touch(rubble(sound().air(0,.07,1300,3.6).tone(0,.14,180,.8,80),.03,6,.8,460),.3),
  'kamenschik.voice': voice(rubble(sound().voice(0,.46,92,70,.6,12),.1,4,.4,340),.17),
  'kamenschik.death': death(rubble(slam(sound().voice(0,.6,120,48,.5,11),.42,.8),.5,8,.6,330),.32),

  'letuchka.windup': windup([0,.07,.13,.18].reduce((p,at,i) => p.tone(at,.06,1020+i*115,.6,1290+i*130,.004,43),sound().air(.18,.3,800,2.4,.12)).tone(.24,.24,1160,.4,1560,.08,37),.22),
  'letuchka.dive': touch(sound().air(0,.18,1100,3,.012).tone(0,.09,1800,.5,820).air(0,.03,2300,2.4),.23),
  'letuchka.panic': touch([0,.09,.16,.27,.34,.46,.55,.68].reduce((p,at,i) => p.tone(at,.07,[1430,1160,1560,1020][i%4],.6,[1020,1500,1090,1430][i%4],.003,47),sound().air(0,.7,900,1.4,.02,19)),.2),
  'letuchka.voice': voice(sound().tone(0,.05,1160,.5,1430).tone(.07,.05,1290,.5,1020).air(0,.12,900,.8,.01,24),.1),
  'letuchka.death': death(sound().tone(0,.26,1500,.7,480,.003,39).air(.02,.2,900,1.6).tone(.24,.1,190,.8,90).air(.24,.12,620,2),.17),

  'prikazchik.windup': windup(sound().voice(0,.44,96,148,.5,14).air(.06,.52,620,2.4,.3),.33),
  // набирает воздух всей грудью, пуговицы скрипят
  'prikazchik.breath': windup(sound().air(0,1.14,900,2.6,.8).air(.3,.8,1500,.9,.5,17).tone(.02,1.1,140,.35,205,.6,9),.28),
  'prikazchik.whistle': touch(pea(pea(sound(),0,.2,.7),.24,.62,.8),.38),
  'prikazchik.cart': touch([0,.11,.22,.33,.44,.55,.66,.77,.88].reduce((p,at,i) => p.air(at,.05,i%2?1200:900,2.6*(1-i*.07)).tone(at,.07,i%2?620:480,.4*(1-i*.07)),sound().air(0,1,340,3,.05).tone(0,1,86,.5,64,.03,18)),.33),
  'prikazchik.crash': touch(rubble(slam(sound().air(0,.2,1200,3.4),0,.9).tone(.02,.4,930,.4,900).tone(.02,.3,1410,.25),.08,8,.8,420),.4),
  'prikazchik.voice': voice(sound().voice(0,.14,150,120,.6,17).voice(.2,.14,140,170,.6,17).voice(.4,.24,130,94,.6,15),.18),
  'prikazchik.death': death(pea(sound().voice(0,.8,170,56,.6,13).tone(.82,.4,100,1.2,40).air(.82,.3,480,3),1.05,.3,.18),.35),

  'hor.windup': windup(sing(sound().air(0,.54,700,1.8,.3),.02,147,.54,.5),.3),
  // три голоса трезвучия: по высоте слышно, какой это удар
  'hor.low': windup(sing(sound(),0,147,.86,.7),.34),
  'hor.mid': windup(sing(sound(),0,175,.86,.7),.34),
  'hor.high': windup(sing(sound(),0,220,.86,.7),.34),
  'hor.beat': touch(ring(ring(ring(sound().tone(0,.3,110,1,55).air(0,.12,1000,3),0,880,.5,.4),0,1047,.45,.3),0,1319,.4,.25),.36),
  'hor.voice': voice(sing(sing(sound(),0,220,.3,.5),.26,196,.42,.5),.15),
  'hor.death': death(sing(sound().tone(0,1.1,220,.6,70,.03,7).tone(.05,1.05,440,.3,128,.05,8).air(.9,.3,500,2.6),0,175,.5,.5),.32),
}
