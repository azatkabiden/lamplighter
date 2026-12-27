import { Patch } from './synth.ts'
import type { SoundContent } from './catalog.ts'

const sound = () => new Patch()
type Entry = SoundContent[string]
const deed = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 2})
const soft = (patch: Patch, peak = .2): Entry => ({patch, peak, priority: 1})
const warn = (patch: Patch, peak = .3): Entry => ({patch, peak, priority: 3})
const thing = (patch: Patch, peak = .2): Entry => ({patch, peak, bus: 'ambient', priority: 1})

/** String pluck: overtones die before the fundamental. */
const pluck = (p: Patch, at: number, hz: number, long: number, k = 1) => p.tone(at,long,hz,.6*k,hz,.003).tone(at,long*.5,hz*2.004,.3*k,undefined,.002).tone(at,long*.3,hz*3.01,.16*k,undefined,.002).air(at,.03,1500,1.2*k,.001)
/** Glass or cup: slightly out of tune. */
const glass = (p: Patch, at: number, hz: number, long: number, k = 1) => p.tone(at,long,hz,.5*k,hz*.998,.002).tone(at,long*.55,hz*2.32,.22*k,undefined,.002).air(at,.025,1900,1.6*k,.001)
/** Wooden knock. */
const wood = (p: Patch, at: number, hz: number, k = 1) => p.tone(at,.11,hz,.7*k,hz*.8,.002).tone(at,.06,hz*2.4,.3*k,undefined,.001).air(at,.035,hz*3.4,2*k,.001)
/** Gust. */
const puff = (p: Patch, at: number, long: number, hz: number, k = 1, rise = .3) => p.air(at,long,hz,2.4*k,long*rise).air(at,long*.8,hz*2.1,.9*k,long*rise)

/** Sounds by event name: no need to add them to kind tables. The name matches the event key in app. */
export const sounds: SoundContent = {
  // ─── Artifacts: each recognizable with eyes closed
  'artifact.top': deed([0,.09,.18,.27,.36,.45].reduce((p,at,i) => p.tone(at,.1,392+i*14,.4,430+i*14,.01,23),wood(sound().air(0,.6,900,1.5,.1,21),0,420))),
  'artifact.bell': deed(glass(glass(sound().tone(0,1.1,392,.6,391,.003).air(0,.05,1700,3,.001),0,784,.9),.02,1175,.6,.6),.34),
  'artifact.fireflies': deed([523,659,587,784,698].reduce((p,hz,i) => pluck(p,i*.055,hz,.34,.55),puff(sound(),0,.4,1200,.6))),
  'artifact.hook': deed([.05,.09,.13,.17,.21].reduce((p,at) => p.air(at,.03,1600,1.6,.001).tone(at,.04,980,.3,900,.001),puff(sound().tone(0,.2,240,.5,520,.02),0,.24,1100,1.1))),
  'artifact.thunder-jar': deed(glass(sound().air(.03,.5,1300,3.4,.002,37).tone(.03,.4,160,1,58,.002),0,880,.2,1),.38),
  'artifact.tar': deed([.1,.2,.31].reduce((p,at,i) => p.tone(at,.12,170-i*22,.6,280,.02),puff(sound().air(0,.36,520,3,.02,17),0,.3,420,.9))),
  'artifact.owl-feather': deed(puff(puff(sound().tone(.02,.4,494,.22,740,.12),0,.26,900,1),.16,.34,1300,.8,.5),.26),
  'artifact.mirror': deed(glass(glass(sound(),0,988,.6),.07,1319,.7,.8)),
  'artifact.seed': deed([.12,.2,.27,.33].reduce((p,at,i) => wood(p,at,260+i*70,.5),sound().air(0,.4,620,2.6,.14,27).tone(.05,.4,110,.6,220,.2))),
  'artifact.hourglass': deed(glass(sound().air(0,.9,1900,1.6,.3).tone(0,.9,587,.4,294,.02),0,784,.4,.7)),
  'artifact.warm-stone': deed(pluck(pluck(sound().air(0,.5,520,2,.1).tone(0,.14,150,1,90),.05,262,.7,.8),.12,392,.7,.7)),
  'artifact.drum': deed([0,.17,.34,.425].reduce((p,at,i) => p.tone(at,.24,i===3?150:122,1.1,84,.002).air(at,.05,900,2.6,.001),sound()),.38),
  'artifact.burrow': deed([.05,.13,.22,.3].reduce((p,at) => p.air(at,.08,740,2.4,.004,43),sound().air(0,.42,420,2.8,.04,19).tone(0,.3,130,.6,80))),
  'artifact.glow-jar': deed(pluck(glass(sound().air(0,.2,1400,2,.002),0,1047,.3,.8),.08,523,.6,.8)),
  'cue.artifact.top.end': soft(wood(wood(sound().air(0,.2,700,1.2,.02,23),.04,330,.8),.15,280,.6)),
  'cue.artifact.tar.fire': deed(sound().air(0,.7,520,3.4,.02,13).air(.02,.5,1500,1.4,.03,29).tone(0,.3,120,.8,60)),
  'cue.artifact.hourglass.end': soft(glass(sound().air(0,.3,1500,1.2,.1),0,587,.4,.8)),
  'cue.artifact.owl-feather.end': soft(puff(sound(),0,.3,800,.8)),
  'cue.artifact.drum.end': soft(sound().tone(0,.26,112,1,70,.003).air(0,.05,700,1.6)),
  'cue.artifact.mirror.end': soft(glass(glass(sound(),0,880,.24),.05,659,.24,.7)),
  'cue.artifact.burrow.in': soft(sound().air(0,.26,620,2.8,.02,31).tone(0,.2,210,.5,90)),
  'cue.artifact.burrow.out': soft(sound().air(0,.24,820,2.8,.01,27).tone(0,.18,110,.5,260,.02)),
  'cue.artifact.thunder-jar': deed(sound().air(0,.22,1500,3.4,.001,53).tone(0,.18,330,.6,120,.001),.28),
  'cue.artifact.hook': deed(wood(sound().tone(0,.14,740,.4,700,.001).air(0,.06,1700,2.6,.001),.01,300,1),.3),

  // ─── Special foes
  'cue.elite.blink': warn(puff(sound().tone(0,.24,330,.5,660,.03,19),0,.26,1000,1,.5),.26),
  'cue.elite.twin': warn(pluck(pluck(sound().voice(0,.4,170,240,.5,21),0,294,.4,.7),.08,311,.4,.7),.28),
  'cue.elite.mirror': warn(glass(glass(sound().tone(0,.4,392,.3,523,.1),0,880,.4),.09,932,.4,.8),.28),
  // exhales: about to blow
  'cue.elite.last-breath': warn([0,.17,.32,.45,.56,.65].reduce((p,at,i) => p.tone(at,.1,300+i*46,.8,340+i*46,.004),sound().air(0,.8,760,2.4,.5,19)),.32),
  'zone.elite.magnet': warn(sound().tone(0,.7,130,.7,330,.4,11).tone(0,.7,196,.4,495,.4,11).air(0,.7,620,1.8,.4,11),.3),
  'shield.on': soft(glass(sound().tone(0,.3,262,.5,392,.08),.06,784,.3,.6),.18),
  'shield.broken': deed([.02,.05,.09,.14].reduce((p,at,i) => glass(p,at,[1319,988,1175,784][i],.16,.6),sound().air(0,.14,1500,3.4,.001).tone(0,.16,330,.8,120)),.3),
  'parry': deed(glass(sound().air(0,.05,1700,3.4,.001).tone(0,.2,494,.6,480,.001),0,988,.3,.9),.32),
  'stun': soft(wood(sound().tone(.02,.34,330,.4,262,.02,9),0,360,.9),.2),
  'cue.mother.spore': soft(puff(sound().tone(0,.2,210,.5,320,.04),0,.26,640,1.1,.3),.2),
  'cue.lurker.hand': warn([.06,.15,.23].reduce((p,at,i) => p.tone(at,.1,190+i*40,.5,330+i*50,.01),sound().air(0,.42,560,2.6,.2,14)),.26),
  'cue.choir.beat': warn(sound().tone(0,.34,165,.8,247,.18,9).tone(0,.34,330,.35,494,.18,9).air(0,.3,700,1.6,.15),.26),

  // ─── Places
  'prop.lever.open': thing(wood(wood(sound().air(.04,.24,700,2.4,.05,29).tone(.05,.2,190,.4,150,.03,27),0,300,.8),.28,210,1.2),.26),
  'prop.note.open': thing(sound().air(0,.12,1500,2.2,.03,33).air(.13,.17,1150,2.4,.04,41).air(.32,.05,1700,1.6),.2),
  'prop.crack.open': thing([0,.06,.11,.19,.3,.42].reduce((p,at,i) => p.air(at,.09,[900,1400,700,1100,1500,800][i],2.6-i*.3,.001).tone(at,.09,[240,410,180,330,460,220][i],.5,120,.002),sound().tone(0,.4,130,.9,60)),.3),
  'cue.secret.hum': {patch: pluck(pluck(sound().tone(0,1.2,196,.3,196,.4,4),.1,294,.9,.35),.4,392,.8,.3), peak: .13, bus: 'ambient', priority: 0},
  'cue.secret.reveal': deed(pluck(pluck(pluck(sound().air(0,.34,820,1.6,.08,21),.08,294,.5),.17,440,.6),.27,588,.8,.7),.24),
  'cue.lesson.flash': deed(pluck(pluck(sound().air(0,.4,1200,1.4,.1),0,294,.5),.08,588,.6,.7),.24),
  // ─── Camp and things
  'cue.loot.upgrade': deed(wood(pluck(pluck(wood(wood(sound(),0,520),.16,560,1.1),.3,294,.5),.38,440,.7),.3,620,.6),.3),
  'cue.loot.transfer': deed(pluck(pluck(sound().air(0,.5,900,2.4,.2,17).tone(0,.45,196,.5,392,.2),.4,392,.6),.48,587,.7,.7),.28),
  'cue.loot.gift': deed(pluck(pluck(pluck(sound().air(0,.16,1100,2,.03,29),.1,392,.5),.19,494,.5),.28,587,.8),.24),
  'cue.map.open': thing(sound().air(0,.2,1100,2.4,.05,37).air(.18,.14,1500,1.8,.02).tone(.2,.12,196,.4,165),.2),
  'cue.abyss.rest': thing(pluck(pluck(sound().air(0,1,480,2,.3).tone(0,1.3,147,.5,147,.3),.15,220,1,.8),.4,330,1.1,.7),.26),
  // ─── Foes lost the hero and regrouped
  'cue.foe.scatter': soft(puff(puff(sound(),0,.34,620),.12,.3,480,.8),.2),
  'cue.foe.gather': deed(sound().tone(0,.4,110,.7,165,.1,9).air(0,.4,520,1.8,.2,13),.24),
  'cue.kit.chain': deed(glass(glass(glass(sound().tone(0,.3,147,.8,82),0,620,.3),.05,700,.28,.8),.11,560,.4,.8),.3),
  'cue.potion.broken': deed(glass(glass(glass(sound().air(0,.06,1700,3,.001).air(.05,.4,700,1.8,.05),0,1040,.25),.04,1320,.2,.7),.09,880,.3,.6),.3),
  'wave.start': warn(sound().tone(0,.5,98,.9,73,.01).tone(.02,.5,196,.5,147,.02,7).air(0,.4,520,2.4,.08),.3),
  'wave.clear': thing(pluck(pluck(pluck(sound(),0,294,.7),.11,370,.7),.22,440,.9),.22),
  // the world sighed: the fire was carried back
  'lost': thing(sound().air(0,1.3,520,2.4,.3).tone(0,1.2,220,.5,147,.05).tone(.2,1.2,330,.3,220,.08),.26),
}
