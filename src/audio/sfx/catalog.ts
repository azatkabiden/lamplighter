import { Patch, type Span } from './synth.ts'

export type Bus = 'music' | 'combat' | 'ambient' | 'ui' | 'voices'
type Sound = { patch: Patch, peak: number, bus: Bus, priority: number }
/** Sounds of one folder: a name like 'bushling.windup' and a preset from synth.ts. Usually peak .22, bus 'combat', priority 1 (windup 3). */
export type SoundContent = Readonly<Record<string, Pick<Sound,'patch'> & Partial<Sound>>>
export const catalog = new Map<string, Sound>()
/**
 * Who gets how much loudness. Foe warnings are always louder than hits, rustles and steps always quieter.
 * Inside the corridor a sound stays as peak set it.
 */
export function spanOf(id: string, {bus,priority}: Pick<Sound,'bus'|'priority'>): Span {
  if (bus==='ui') return [-36,-24]
  if (priority>=3) return bus==='voices' ? [-25.5,-20.5] : [-21.5,-18.5]
  if (priority===0) return [-36.5,-29]
  if (id.startsWith('hit.')) return id.endsWith('.crit') ? [-24.5,-23] : id.endsWith('.heavy') ? [-26.5,-24.5] : [-29.5,-27]
  return bus==='voices' ? [-31,-25] : bus==='ambient' ? [-34,-24] : [-35,-23.5]
}
function add(id: string, patch: Patch, peak = .22, bus: Bus = 'combat', priority = 1) {
  catalog.set(id, {patch, peak, bus, priority})
}
const sound = () => new Patch()
const weapons = {
  sword: [155,.17], daggers: [221,.095], hammer: [89,.33], spear: [182,.19],
  scythe: [123,.29], axe: [108,.225], censer: [139,.23], gloves: [101,.09]
}
const materials = ['bark','stone','ice','cloth','metal']
function contact(p: Patch, material: string) {
  switch (material) {
    case 'bark':
      p.air(0,.034,1570,3.8).tone(0,.052,465,.71,310)
        .air(.041,.045,1260,3.8).tone(.041,.055,372,.75,288).tone(0,.15,236,1.1,188)
      break
    case 'stone':
      for(const [at,hz,level] of [[0,567,1],[.066,715,.69],[.095,526,.51]])
        p.air(at,.055,1220,2.4*level).tone(at,.073,hz,.69*level,hz*.92)
      // Crumbs trickle after.
      for(const [at,level] of [[.15,1],[.185,.6],[.21,.8],[.26,.45],[.29,.35]]) p.air(at,.03,1500,2.6*level).tone(at,.03,880,.3*level,760)
      break
    case 'ice':
      for(const [at,hz] of [[0,2390],[.027,2150],[.048,1980],[.071,1830],[.095,1670]])
        p.air(at,.038,1640,1.04).tone(at,.059,hz,.29,hz*.994,.001)
      // Shards ring longer than the hit itself.
      p.tone(.01,.42,1318,.42).tone(.03,.36,1976,.24).tone(.075,.3,1661,.26)
      break
    case 'cloth':
      p.air(0,.26,420,6.5,.02).air(.034,.18,760,2.4,.04).tone(0,.17,150,1.5,84,.008)
      break
    case 'metal':
      p.air(0,.051,1620,2.4).tone(0,.5,928,.8).tone(0,.38,1489,.55)
        .tone(0,.112,2168,.32)
  }
}

function signature(p: Patch, weapon: string) {
  switch(weapon) {
    case 'sword':
      p.air(0,.167,1610,2.9,.015).tone(0,.185,1510,.75,628,.019)
      break
    case 'daggers':
      p.air(0,.056,1580,3.1).tone(0,.076,813,.63,395)
        .air(.156,.061,1470,3.9).tone(.156,.083,566,.95,302)
      break
    case 'hammer':
      p.tone(.009,.5,112,.84,59,.015).air(.02,.42,515,3,.035)
      break
    case 'spear':
      p.air(0,.027,1840,3.5).tone(.084,.202,303,.81,251).tone(.084,.158,606,.46,502)
      break
    case 'scythe':
      p.air(.006,.43,1480,2.9,.08,43).tone(.02,.33,776,.29,357,.06,47)
      break
    case 'axe':
      p.air(.013,.113,970,3.7).tone(.013,.161,416,.91,105).air(.087,.176,950,3.2,.014,32).tone(.087,.194,465,.83,154,.006,29)
      break
    case 'censer':
      for(let i=0;i<6;i++) {
        const at = .044+i*.032
        p.air(at,.045,1510,2.2).tone(at,.056,1420-i*147,.51-i*.032)
      }
      break
    case 'gloves':
      p.air(0,.059,625,3.2).tone(0,.066,215,1.18,94)
  }
}
for (const [weapon,[body,time]] of Object.entries(weapons)) {
  const swing = weapon==='sword' ? sound().air(.057,.215,1230,2,.097).tone(.048,.172,364,.14,151,.079) : sound().air(0,time*1.35,body*6,2,time*.53)
    .tone(.01,time,body*1.6,.09,body*.63,time*.45)
  swing.vary = true
  if (weapon==='sword') swing.accents = [.57,1,.76,.43]
  if (weapon === 'censer') swing.air(.05,.21,1800,.9,.025,23)
  add('swing.'+weapon,swing,weapon==='sword' ? .106 : .16,'combat',2)
  for (const material of materials) {
    for (const kind of ['light','heavy','crit']) {
      const hit = sound().tone(.004,time+.055,body*1.36,.42,body*.49)
        .voice(.034,time+.06,163,78,.14)
      hit.vary = true
      contact(hit,material)
      signature(hit,weapon)
      if (kind==='heavy') hit.tone(.065,.285,147,.95,68).air(.065,.21,705,3.3)
      if (kind==='crit') {
        hit.air(.018,.056,1750,2.6).tone(.014,.062,658,.62,723)
        // The hammer's long bass and chain grind mask the second accent more.
        const lift = weapon==='hammer' ? 1.52 : ['axe','censer','gloves'].includes(weapon) ? 1.18 : weapon==='sword' ? 1.09 : 1
        const at = weapon==='daggers' ? .184 : weapon==='censer' ? .171 : .144
        const level = lift*({metal:1.3,ice:1.16,cloth:1.66,bark:1.15}[material] ?? 1.05)
        hit.tone(at,.169,1020,1.14*level,1180,.011)
          .tone(at,.123,1530,.31*level,1770,.013)
          .air(at,.072,1030,1.45*level,.006)
      }
      add(`hit.${weapon}.${material}.${kind}`,hit,kind==='crit' ? .56 : kind==='heavy' ? .49 : .32)
    }
  }
}

for (const [name,hz] of Object.entries({bow:330,crossbow:182,sling:102,wand:580,disc:427})) {
  const launch = sound().air(0,.14,1350,2).tone(.006,.24,hz,.45,hz*.61)
  if (name === 'crossbow') launch.air(.032,.065,850,3)
  if (name === 'wand') launch.tone(.01,.17,242,.5,780)
  add(name+'.launch',launch,.24,'combat',2)
  add(name+'.flight',sound().air(0,.48,Math.max(470,hz*2),2,.12,name === 'disc' ? 18 : 0)
    .tone(0,.43,hz,.062,hz*.63,.14),.09,'combat',0)
  const impact = sound().air(0,.125,1440,2).tone(0,.19,hz,.55,94)
  if (name === 'sling') impact.air(.012,.65,520,4).tone(.015,.6,109,.72,42)
  add(name+'.impact',impact,.32)
}

for (const [name,[hz,time]] of Object.entries({
  rustle:[308,.4], spitter:[214,.6], shield:[138,.55], snuffer:[255,.8], heavy:[87,.7], boss:[65,.78]
})) {
  const warning = sound().voice(0,time*.78,hz,hz*1.32,.37,19).air(.01,time*.92,820,2,time*.42)
  if (name==='spitter') warning.tone(.05,.18,312,.47,574).air(.11,.18,1430,1.5, .012,41)
  if (name==='shield') warning.tone(0,.15,485,.58,421).air(.073,.14,1270,2.1)
  if (name==='snuffer') warning.tone(.05,.51,384,.36,455,.095).tone(.17,.43,522,.22,610,.09)
  if (name==='rustle') warning.air(0,.16,1580,1.5,.004,51)
  if (hz<100) warning.tone(0,.26,235,.73,115).tone(.16,.33,180,.92,73)
  if (name === 'boss') warning.tone(.28,.43,345,.8,170)
  add(name+'.windup',warning,.32,'combat',3)
  add(name+'.voice',sound().voice(0,.34,hz*1.24,hz*.81,.61,12+hz*.09).air(0,.28,hz*4,1.7),.135,'voices',0)
  add(name+'.death',sound().voice(0,.56,hz*1.15,hz*.51,.42,16).air(.025,.54,720,2.8),.19,'voices')
}
for (const [name,hz] of Object.entries({grass:870,wood:340,stone:1370,snow:1650,mud:490,water:1160})) {
  const step = sound().air(0,.105,hz,2).air(.053,.13,hz,.95).tone(.004,.123,148,.33,68)
  step.vary = true
  if (name === 'wood') step.tone(.005,.15,381,.33).tone(.013,.09,842,.18).air(0,.041,1250,1.2)
  if (name === 'mud') step.air(.027,.106,1130,1.68).tone(.064,.066,367,.24,703)
  if (name === 'water') step.air(.03,.2,1500,1.5,.05).tone(.06,.07,420,.4,900,.006).tone(.12,.06,560,.28,1150,.006)
  if (name === 'water' || name === 'mud') step.tone(.04,.09,hz*.34,.18,hz*.75)
  if (name === 'stone') step.tone(0,.035,1050,.3,820,.001)
  if (name === 'grass') step.air(.02,.17,1500,.55,.06,23)
  if (name === 'snow') step.air(.03,.16,980,1.8,.03,51)
  add('step.'+name,step,.104,'ambient',0)
}
add('roll',sound().air(0,.38,770,2,.08).air(.2,.21,430,2).tone(.23,.18,132,.35,55),.21,'combat',2)
add('hurt',sound().voice(.008,.33,226,104,.58).air(0,.14,820,2).tone(0,.26,165,.9,53),.36,'combat',2)
add('death',sound().voice(0,.7,186,63,.58).tone(.14,1.3,124,.68,48),.32,'combat',2)
add('fire',sound().air(0,.47,640,2,.055).air(.08,.27,1650,.54,.01,37))
add('ice',sound().air(0,.38,1490,2,.04).tone(.02,.23,807,.24,521).air(.12,.12,1900,1))
function bubbles(hz: number) {
  const p = sound().air(0,.45,780,1,.04)
  for (let i=0;i<5;i++) {
    const f = hz*[1,.6,1.27,.85,1.5][i]
    p.tone(i*.073,.103,f,.26,f*1.94)
  }
  return p
}
add('poison',bubbles(119))
add('potion',bubbles(266).tone(.28,.48,524,.14),.23,'combat',2)
add('water',bubbles(185).air(0,.64,1250,2,.07),.16,'ambient',0)
add('wood',sound().tone(0,.17,318,.6,238).air(.002,.18,830,2).air(.07,.12,1280,1),.21,'ambient',0)
add('door',sound().air(0,.45,640,2,.08,34).tone(.01,.41,199,.18,119,.06,28)
  .tone(.34,.24,144,.72,66).air(.33,.16,910,2),.25,'ambient')
add('chest',sound().tone(0,.12,639,.35,420).air(.018,.09,1300,2).air(.08,.38,560,2,.043,38)
  .tone(.09,.34,164,.22,274,.04,24).tone(.36,.23,213,.58,91).air(.35,.17,1100,2),.29,'ui')
add('salvage',sound().air(0,.16,1240,2).tone(.012,.17,360,.32,117).air(.12,.22,780,2,.01,31),.21,'ui')
const fire = sound().air(0,3,380,2,.84).air(.41,2.58,750,.7,.98)
for (let i=1;i<23;i++) fire.air(i*.119+.099*Math.sin(i*17),.014+i%4*.009,1840,.12+i%5*.065)
add('campfire',fire,.116,'ambient',0)
add('purr',sound().voice(0,1.47,96,81,.63,24).voice(1,1.32,82,102,.51,26),.125,'voices',0)
add('meow',sound().voice(0,.25,391,648,.64,6).voice(.095,.59,624,312,.83,7),.18,'voices',0)

// Common intonation of light. The beacon keeps a warm fifth after the rise.
function motif(notes: number[], interval: number, tail: number) {
  const p = sound()
  notes.forEach((f,i)=>{
    const at = i*interval
    // A pluck, not a squeak: overtones die before the fundamental, a nail tap on the string at the start.
    p.tone(at,tail,f,.6,f,.005).tone(at,tail*.55,f*2.003,.27,f*2.003,.003).tone(at,tail*.32,f*3.008,.15,f*3.008,.002)
      .tone(at,tail*.2,f*4.02,.09,f*4.02,.002).tone(at+.018,tail*.91,f*.997,.2,f*.997,.035).air(at,.045,1350,1.1,.001)
  })
  return p
}
add('flash',motif([294,588],.04,.36).air(0,.43,1260,3,.035),.31,'combat',2)
add('ui.focus',motif([330],0,.092),.093,'ui')
add('ui.accept',motif([392,494],.048,.17),.15,'ui')
add('ui.back',motif([392,294],.046,.16),.14,'ui')
add('ui.error',motif([220,196],.074,.18),.16,'ui')
add('embers',motif([587,784],.034,.106).air(0,.097,1430,1.5),.132,'ui')
add('loot.common',motif([392,494],.078,.31),.19,'ui')
add('loot.rare',motif([392,494,587],.086,.53),.22,'ui')
add('loot.legendary',motif([196,392,494,587,784,988],.102,1.25).air(0,1.3,880,1,.32),.27,'ui',2)
add('upgrade',motif([294,392,587],.134,.69).air(0,.12,1200,2),.24,'ui')
add('level',motif([330,392,494,659],.128,.95),.26,'ui',2)
add('lantern',motif([196,294,392],.11,.82).air(0,.68,810,1.9,.075),.26,'ambient',2)
add('beacon',motif([196,294,392,494,587,784],.184,2.45)
  .air(0,1.84,620,2.5,.38).tone(.12,3.54,98,.62,98,.4)
  .tone(.88,3,147,.42,147,.32).tone(.79,2.8,392,.31,392,.23)
  .tone(1.05,2.2,494,.21,494,.24).air(.67,2.75,1160,.46,.54),.37,'ambient',2)
