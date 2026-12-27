// Perk sounds: each tells of itself by ear. Hits sound as the family's, here only what the legendary adds.
import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
const add = (patch: Patch, peak = .28, priority = 2): SoundContent[string] => ({patch, peak, priority})

/** Fire catches: a hollow inhale and scattered crackle. */
function fire(p: Patch, at: number, dur: number, k = 1) {
  p.air(at,dur,380,3.4*k,.03,7).air(at,dur*.6,900,1.5*k,.02)
  for (let i=0;i<6;i++) p.air(at+.05+i*dur*.13,.03,1300+i%3*260,(1.5-.12*i)*k,.001)
  return p
}
/** Choir of two or three voices: soft, low. */
const chord = (p: Patch, at: number, dur: number, hz: readonly number[], level: number, attack = .02) => { for (const [i,h] of hz.entries()) p.tone(at+i*.012,dur,h,level/(1+i*.35),h,attack); return p }
/** Hit on the ground. */
const thud = (p: Patch, at: number, k = 1) => p.air(at,.09,900,3*k).tone(at,.34,128,1.3*k,46).air(at+.02,.34,420,2.4*k)
/** Axe chops live wood: the deeper the notch, the higher and drier. */
const chop = (n: number) => add(sound().air(0,.035,1300,3).tone(0,.13,[262,330,415][n-1],1.1,[240,305,385][n-1]).tone(.002,.09,[524,660,830][n-1],.4).air(.03,.12,700,1.6+.5*n),.2+.05*n)

export const sounds: SoundContent = {
  'legend.forge': add(fire(thud(sound(),0),.02,.95),.36),
  // Bellows full: a short leather creak and a quiet "now" tone
  'legend.deep-breath.full': add(sound().air(0,.16,520,2.6,.02,31).tone(.02,.42,294,.9,302,.012).tone(.02,.36,441,.5,447,.02),.3,3),
  'legend.deep-breath': add(thud(sound(),0,1.2).air(0,.85,560,4,.012).air(.05,.7,1150,1.7,.05,9).tone(0,.5,92,1.2,38),.42),
  'legend.dawn': add(chord(sound().air(0,.55,1250,2.6,.03),0,.7,[294,370,440],.62).tone(0,.3,147,.6,196),.27),
  // Debt opened: an abacus bead clicked. Paid: a stamp with a swing
  'legend.debt': add(sound().air(0,.03,1500,3).tone(0,.09,620,.8,560).air(.09,.03,1300,2.4).tone(.09,.16,466,.8,440).tone(.02,.4,116,.7,110,.03),.28,3),
  'legend.debt.paid': add(thud(sound(),.01,1.1).air(0,.2,1600,2.6,.006).tone(0,.24,233,.9,116).tone(.05,.32,349,.4,174),.4),
  // Whisper on the inhale, scream on the exhale
  'legend.whisper': add(sound().air(0,.2,1700,2.2,.07,37).air(.12,.34,1150,3.2,.012).voice(.13,.32,330,247,.75,23),.29),
  'legend.wasp': add(sound().tone(0,.2,196,.8,233,.008,61).tone(0,.2,392,.5,466,.008,61).air(.12,.03,1700,2.6).tone(.12,.12,540,.7,320).air(.14,.24,650,1.5,.02,17),.24),
  'legend.needle': add(sound().air(0,.42,1350,3,.018,13).tone(0,.36,247,.7,185,.01).tone(.01,.5,370,.32,370,.03),.25),
  // Smith drove a nail: two blows, the chain went taut
  'legend.hitch': add(thud(sound(),0,.9).tone(0,.2,415,.9,392).tone(0,.13,871,.4).air(.1,.05,1400,2.4).tone(.1,.22,349,.8,330).air(.16,.22,1000,1.6,.02,33),.36),
  'legend.harvest': add(sound().air(0,.42,760,3.8,.2,19).air(.06,.3,1450,2,.16,31).tone(0,.4,110,.9,220,.2).air(.36,.12,500,3),.31),
  'legend.moon-sickle': add(chord(sound().air(0,.26,1500,1.8,.05),0,.55,[330,494,659],.5,.015),.21),
  'legend.woodcutter.1': chop(1), 'legend.woodcutter.2': chop(2), 'legend.woodcutter.3': chop(3),
  // Same hit, but from behind a wall of smoke
  'legend.two-smokes': add(sound().air(0,.06,640,3).tone(0,.3,156,1.1,62).air(.02,.5,360,3.2,.03,5),.3),
  'legend.easter-smoke': add(chord(sound().air(0,.5,560,2,.09),0,.75,[262,330,392],.34,.05),.13,1),
  'legend.constellation': add(chord(sound().air(0,.6,1300,1.3,.12,9),0,1,[220,330,440,587],.5,.02),.25),
  'legend.ember-fists': add(fire(sound().tone(0,.5,98,1.2,147,.04).air(0,.1,1100,2.4),0,.8,1.2),.36),
  'legend.thunderclap': add(sound().air(0,.03,1900,6,.001).air(.004,.13,1050,5).tone(0,.75,86,1.7,34).air(.03,.8,300,4,.01,11),.46,3),
}
