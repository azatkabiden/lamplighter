// Armor perk sounds. It speaks quieter than weapons: mostly a "ready" sign, and only rescue, chime and spark sound at full voice.
import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'

const sound = () => new Patch()
const add = (patch: Patch, peak = .2, priority = 2): SoundContent[string] => ({patch, peak, priority})
/** Notes one after another gap seconds apart: up is good, down is loss. */
const notes = (p: Patch, at: number, hz: readonly number[], gap: number, dur: number, level: number) => { for (const [i,h] of hz.entries()) p.tone(at+i*gap,dur,h,level/(1+i*.2),h,.006).tone(at+i*gap,dur*.5,h*2.01,level*.36/(1+i*.2),h*2,.004).tone(at+i*gap,dur*.25,h*3.02,level*.2/(1+i*.2),h*3,.002).air(at+i*gap,.03,1200,level*1.3,.001); return p }
/** Bell: fundamental and its uneven partials. */
const bell = (p: Patch, at: number, hz: number, dur: number, k = 1) => p.tone(at,dur,hz,1.1*k,hz*.995,.003).tone(at,dur*.7,hz*2.02,.5*k,hz*2,.003).tone(at,dur*.45,hz*2.76,.28*k,hz*2.74,.002).air(at,.05,1500,2.4*k)
const wind = (p: Patch, at: number, dur: number, k = 1) => p.air(at,dur,620,3*k,dur*.18,11).air(at+.03,dur*.8,1250,1.6*k,dur*.25,7)
const stone = (p: Patch, at: number, k = 1) => p.air(at,.07,520,3.6*k).tone(at,.2,118,1.1*k,64).air(at+.03,.16,980,1.5*k,.004,31)

export const sounds: SoundContent = {
  'legend.first-fire': add(notes(sound().air(0,.55,480,3.2,.03,8).air(.05,.3,1100,1.4,.02,19),.04,[220,330],.09,.4,.7),.26),
  'legend.ignat-cloak': add(notes(sound().air(0,.3,700,1.4,.03),0,[294,392,494],.08,.38,.7),.2),
  'legend.draft': add(wind(sound().tone(0,.3,420,.5,240,.02),0,.42),.25),
  'legend.draft.end': add(wind(sound().air(0,.05,900,2.4),0,.26,.8),.14,1),
  // Letter unfolded; then snatched from the hands
  'legend.blank-letter': add(notes(sound().air(0,.05,1500,2.4).air(.08,.06,1300,2,.004),.05,[392,523],.1,.3,.6),.18),
  'legend.blank-letter.lost': add(sound().air(0,.1,1450,2.6,.003,41).air(.05,.22,900,1.8,.01,23).tone(0,.24,392,.6,262),.17,1),
  'legend.stone-word': add(stone(stone(sound(),0,.8),.09).tone(.1,.4,98,.8,98,.02),.24),
  // Door slammed right before the darkness, and light behind it
  'legend.beacon-door': add(notes(sound().air(0,.12,420,5).tone(0,.4,104,1.7,48).air(.05,.7,1000,1.4,.06),.12,[294,440,587],.06,.8,.75),.46,3),
  'legend.evening-bell': add(bell(bell(sound(),0,262,1.1),.14,196,.9,.6),.34),
  'legend.third-blow.ready': add(sound().air(0,.03,1300,2.2).tone(0,.16,208,.9,233).tone(.09,.2,277,.8,294).tone(0,.3,104,.6,104,.03),.2),
  'legend.third-blow': add(bell(sound().air(0,.09,1000,5,.001).tone(0,.3,150,1.5,52),.01,370,.35,.6),.38,3),
  // Short howl on the shot's exhale
  'legend.wolf-shadow': add(sound().voice(0,.36,262,392,.8,17).air(0,.2,820,2.4,.01).tone(0,.2,131,.6,98),.26),
  'legend.good-hunt': add(notes(sound().air(0,.04,1200,2).air(.1,.04,1300,1.8),.01,[330,494],.1,.24,.8),.2),
  'legend.mint-wind': add(notes(wind(sound(),0,.6,1.1),.06,[392,523,659],.07,.5,.36),.27),
  // Second glass clinked against the first
  'legend.tea-for-two': add(notes(sound().air(0,.03,1700,2.2).air(.13,.03,1500,1.8).air(.15,.4,520,1.2,.06),0,[659,523],.13,.36,.7).tone(.13,.5,262,.5,262,.02),.22),
  'legend.last-lamp': add(notes(sound().air(0,.04,1500,3).air(.04,.4,560,1.7,.04,13),.05,[262,392],.11,.6,.85),.28,3),
  'legend.bedrock': add(notes(stone(stone(sound(),0),.12,1.1),.14,[330,494,659],.07,.6,.5),.28),
  'legend.short-circuit': add(sound().air(0,.04,1900,5,.001).air(.02,.12,1300,3.6,.002,37).tone(0,.18,466,.9,196,.002,53).tone(.01,.22,110,.8,70),.27),
  'legend.fox-stars.1': add(notes(sound(),0,[440],.1,.26,.8),.13,1),
  'legend.fox-stars.2': add(notes(sound(),0,[440,554],.08,.28,.8),.15,1),
  'legend.fox-stars': add(notes(sound().air(0,.4,1300,1.3,.06,9),0,[440,554,659,880],.07,.6,.75),.28,3),
}
