import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const windup = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 3})
const touch = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 2})
const voice = (patch: Patch, peak = .14): Entry => ({patch, peak, bus: 'voices', priority: 0})
const death = (patch: Patch, peak = .22): Entry => ({patch, peak, bus: 'voices'})

/** Бульканье: пузырь это короткий тон, что резко лезет вверх. */
function gulps(p: Patch, from: number, count: number, step: number, hz: number, level: number) {
  for (let i=0;i<count;i++) p.tone(from+i*step,.07+i%3*.015,hz*[1,1.4,.85,1.25,1.1][i%5],level*(.7+i%2*.3),hz*[2.2,2.6,2][i%3])
  return p
}
/** Шлепок по воде. */
const slap = (p: Patch, at: number, level: number) => p.air(at,.06,1500,3.4*level).tone(at,.12,230,.8*level,95).air(at+.03,.28,900,1.6*level,.02)
/** Треснувший колокол: неровные обертоны, верхние гаснут раньше. */
function bell(p: Patch, at: number, hz: number, long: number) {
  for (const [k,level,time] of [[.5,.5,1],[1,.8,.85],[1.19,.42,.6],[1.53,.3,.45],[2.03,.34,.34],[2.74,.2,.2]]) p.tone(at,long*time,hz*k,level,hz*k*.995,.004)
  return p.air(at,.05,2300,2.4)
}

export const sounds: SoundContent = {
  'utopets.windup': windup(gulps(sound().voice(0,.56,98,168,.42,14).air(.05,.5,620,1.7,.35),0,6,.085,300,.3)),
  'utopets.grab': touch(slap(sound().tone(0,.2,240,.6,620,.01).air(0,.2,1250,2.6,.05),.13,.8)),
  'utopets.hold': touch(gulps(sound().air(0,.09,1100,3.6).tone(0,.16,300,.8,130).tone(.12,.8,150,.3,210,.2,13),.15,7,.11,260,.24),.32),
  'utopets.release': touch(sound().tone(0,.12,420,.7,170).air(0,.12,1400,2.4),.2),
  // вода отходит назад и встаёт стеной
  'utopets.wave.windup': windup(gulps(sound().air(0,.67,900,2.4,.5).voice(.1,.5,120,84,.4,10).tone(.05,.6,150,.3,240,.4),.05,5,.11,240,.24)),
  'utopets.wave': touch(slap(sound().air(0,.55,1100,3.4,.06).tone(0,.35,160,.8,64),.05,.8),.33),
  'utopets.voice': voice(gulps(sound().voice(0,.42,104,82,.6,11),.05,4,.1,280,.3),.16),
  'utopets.death': death(gulps(sound().voice(0,.6,150,62,.5,12).air(.1,.5,700,1.8,.05),.18,8,.065,340,.3),.25),

  'golovastik.windup': windup(gulps(sound().voice(0,.3,420,640,.4,27),0,5,.06,520,.3),.22),
  'golovastik.leap': touch(sound().air(0,.05,2100,3).tone(0,.05,900,.7,380).tone(.05,.09,330,.6,150).air(.04,.12,1200,1.6),.24),
  'golovastik.voice': voice(sound().voice(0,.1,520,700,.5,0).voice(.13,.13,640,430,.5,24),.12),
  'golovastik.death': death(gulps(sound().voice(0,.26,640,240,.5,29).air(0,.12,1500,2.4),.06,4,.05,480,.4),.17),

  // чавкает в кувшине, бросок со свистом, пока ком летит, хихикает
  'gnilushka.windup': windup(gulps(sound().air(0,.09,700,2.6).tone(.02,.14,190,.6,110).air(.17,.16,1300,2.4,.05),.36,5,.06,380,.24).voice(.4,.12,330,420,.5,0).voice(.54,.13,370,480,.5,0),.29),
  'gnilushka.splash': touch(gulps(slap(sound(),0,1),.12,6,.075,310,.3),.33),
  'gnilushka.fire': touch(sound().air(0,.7,620,3.2,.05,17).air(0,.12,1500,2.6).tone(0,.4,120,.7,72),.34),
  'gnilushka.slap.windup': windup(gulps(sound().voice(0,.24,300,250,.45,15).voice(.26,.36,360,590,.45,0).air(.24,.38,1200,1.8,.22),0,4,.06,340,.22)),
  'gnilushka.slap': touch(gulps(slap(slap(sound(),0,1),.05,.7),.12,5,.06,360,.3),.33),
  'gnilushka.voice': voice(sound().voice(0,.12,310,390,.5,0).voice(.15,.12,330,420,.5,0).voice(.3,.2,360,240,.5,17),.14),
  'gnilushka.death': death(gulps(sound().voice(0,.5,360,120,.5,19).air(.05,.4,900,1.8),.1,7,.06,360,.32),.21),

  // четыре вдоха один выше другого: по ним считают руки
  'omutnik.hands': windup([0,.2,.4,.6].reduce((p,at,i) => p.voice(at,.22,70+i*14,96+i*18,.5,13).air(at,.18,520+i*140,2,.05),gulps(sound().tone(0,.86,130,.45,260,.5,8),.1,7,.1,240,.2)),.35),
  'omutnik.slap': touch([0,.02,.045,.07].reduce((p,at) => slap(p,at,.7),sound().tone(0,.4,120,1.1,46)),.44),
  'omutnik.windup': windup(gulps(sound().voice(0,.5,74,118,.5,12).air(.08,.44,600,2.4,.3),.05,5,.09,220,.26),.33),
  'omutnik.voice': voice(gulps(sound().voice(0,.7,84,58,.7,9),.1,5,.12,200,.34),.2),
  'omutnik.death': death(gulps(sound().voice(0,1,128,44,.6,11).tone(1,.4,150,1,54).air(1,.3,720,3).air(1.05,.6,420,1.6),.25,11,.08,230,.34),.36),

  // верёвка скрипит, колокол гудит всё громче: удар слышно заранее
  'zvonar.bell': windup(sound().tone(.02,1.44,174,.5,177,1.25,6).tone(.05,1.41,266,.3,270,1.25,9).air(0,.45,1500,.8,.1,31).air(.6,.39,1700,.8,.08,34).voice(0,.75,82,104,.35,10),.32),
  'zvonar.toll': touch(bell(sound(),0,174,1.5),.42),
  'zvonar.windup': windup(sound().voice(0,.46,80,122,.45,13).air(.08,.44,700,2.4,.3).tone(.04,.48,174,.3,186,.3,8),.32),
  'zvonar.voice': voice(sound().voice(0,.5,92,66,.6,12).tone(.05,.5,349,.16,347,.01),.18),
  'zvonar.death': death(bell(bell(sound().voice(0,.8,124,50,.5,12).air(.95,.4,520,3),.5,164,.6),1,131,1.1),.36),
}
