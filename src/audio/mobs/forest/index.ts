import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .31): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .14): Entry => ({patch, peak, bus: 'voices', priority: 0})
const death = (patch: Patch, peak = .22): Entry => ({patch, peak, bus: 'voices'})

/** Листва: короткие шорохи вразнобой. */
function leaves(p: Patch, from: number, count: number, step: number, level: number) {
  for (let i=0;i<count;i++) p.air(from+i*step+.4*step*Math.sin(i*5),.05+i%3*.018,1300+i%4*190,level*(.7+i%3*.2),.008)
  return p
}
function pops(p: Patch, from: number, count: number, step: number, hz: number, level: number) {
  for (let i=0;i<count;i++) p.tone(from+i*step,.09,hz*[1,1.3,.8,1.5,1.1][i%5],level,hz*2.1)
  return p
}

/** Имена на .windup, .voice, .death игра находит сама и у стражей: удар лапой звучит их же замахом. */
export const sounds: SoundContent = {
  'kustar.rustle': {patch: leaves(sound(),0,9,.066,1.6), peak: .15, bus: 'ambient', priority: 2},
  'kustar.windup': windup(leaves(sound(),0,6,.05,1.5).voice(.05,.42,236,372,.4,26).tone(.02,.4,420,.24,690,.12)),
  'kustar.lunge': touch(leaves(sound().air(0,.17,1500,3.2,.01).tone(0,.15,410,.6,170),.05,4,.045,1.5)),
  // ветки скручиваются с хрустом, потом свист
  'kustar.spin.windup': windup(leaves(sound().tone(0,.5,190,.4,310,.15,21).air(.05,.5,700,1.6,.35),0,8,.065,1.4)),
  'kustar.spin': touch(leaves(sound().air(0,.42,1350,3,.03,12).tone(0,.3,340,.4,180),.03,6,.05,1.4)),
  'kustar.voice': voice(leaves(sound().voice(0,.3,270,190,.6,31),.02,4,.06,.9)),
  'kustar.death': death(leaves(sound().voice(0,.5,290,120,.45,21),.08,9,.055,1.5)),

  // роет землю дважды, потом ревёт на разгоне
  'rogach.windup': windup(sound().air(0,.17,560,3,.03).tone(0,.13,170,.7,96).air(.24,.17,600,3,.03).tone(.24,.13,180,.75,98).voice(.3,.48,92,158,.5,17).tone(.3,.46,250,.4,410,.16),.34),
  'rogach.charge': touch([0,.13,.26,.4,.54].reduce((p,at)=>p.tone(at,.12,138,.9,74).air(at,.09,680,1.9),sound().air(0,.68,500,1.7,.1)),.33),
  // сопит, отводя рога, и метёт
  'rogach.gore.windup': windup(sound().voice(0,.42,86,122,.5,14).air(.06,.6,520,2.2,.35).tone(.3,.42,230,.4,330,.16),.33),
  'rogach.gore': touch(sound().air(0,.3,820,3.6,.02).tone(0,.24,180,.8,84).tone(.02,.1,520,.5,330),.34),
  // встаёт с рёвом, замирает и рушится
  'rogach.stomp.windup': windup(sound().voice(0,.72,96,214,.6,19).tone(.02,.68,192,.4,420,.2).air(.1,.7,700,2,.4).air(.8,.2,430,2.2,.14),.35),
  'rogach.stomp': touch([.16,.21,.27].reduce((p,at,i) => p.air(at,.08,1000+i*160,1.8).tone(at,.07,360+i*50,.4,190),sound().tone(0,.45,118,1.3,44).air(0,.14,900,3.6).air(.03,.5,420,3)),.42),
  'rogach.crash': touch(sound().air(0,.1,1300,4).tone(0,.32,150,1.1,60).air(.03,.5,480,3).tone(.02,.12,410,.8,260).air(.16,.1,1100,1.6).air(.29,.09,1240,1.2).air(.41,.07,1350,.8),.42),
  'rogach.voice': voice(sound().voice(0,.42,112,78,.65,15).air(0,.34,430,1.7,.05),.17),
  'rogach.death': death(sound().voice(0,.75,118,52,.5,13).tone(.42,.4,120,1,52).air(.42,.38,520,2.6),.28),

  'sporovik.windup': windup(pops(sound().voice(0,.8,205,330,.26,11).air(0,.88,900,1.8,.75).tone(.04,.82,300,.34,640,.5),.2,5,.12,360,.2),.3),
  'sporovik.cloud': touch(pops(sound().air(0,.1,1250,3.6).tone(0,.13,360,.8,130).air(.03,.7,820,2.6,.03),.06,5,.07,430,.22),.32),
  'sporovik.voice': voice(sound().voice(0,.13,370,520,.5,0).voice(.15,.2,470,330,.6,19)),
  'sporovik.death': death(sound().voice(0,.34,430,180,.5,23).air(.02,.3,1000,2),.18),

  // взмах лапой: тяжёлый вдох и свист
  'kosolap.windup': windup(sound().voice(0,.44,78,112,.5,16).tone(.02,.46,215,.6,330,.2).air(.1,.48,620,2.6,.32),.34),
  'kosolap.breath': windup(sound().air(0,.95,520,3,.72).tone(.05,.9,150,.6,265,.6).voice(.35,.6,72,104,.3,12),.32),
  'kosolap.roar': touch(sound().voice(0,.95,124,66,.9,23).voice(.02,.8,187,98,.5,31).tone(0,.8,310,.7,170,.03,27).air(0,.9,700,3.2,.03,21),.5),
  'kosolap.voice': voice(sound().voice(0,.6,92,64,.7,14).air(0,.5,400,1.8,.06),.2),
  'kosolap.death': death(sound().voice(0,.9,132,48,.6,17).tone(.95,.6,118,1.3,46).air(.95,.55,500,3.4).air(1.15,.3,1200,1.1),.36),

  'matka.windup': windup(sound().tone(0,.5,196,.6,140,.2,9).air(.05,.5,700,2.4,.3,24).voice(.05,.45,98,142,.35,11),.32),
  'matka.ring': windup(pops(sound().tone(0,.95,165,.5,330,.5,7).air(0,.98,880,1.9,.8).voice(.1,.8,110,178,.3,9),.1,6,.14,290,.34),.32),
  'matka.burst': touch(pops(sound().air(0,.12,1150,3.6).tone(0,.22,210,1,84).air(.02,.8,760,2.6,.03),.05,6,.055,380,.3),.4),
  'matka.voice': voice(pops(sound().voice(0,.55,128,92,.6,9),.08,3,.14,240,.3),.19),
  'matka.death': death(pops(sound().voice(0,1,164,58,.5,10).air(.1,1,680,2.4,.06).tone(.9,.55,122,1.1,48),.2,7,.11,340,.24),.34),
}
