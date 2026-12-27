import {arrange,tempos,tonic,ending} from '../worlds/arrange.ts'
import {makeRng,next,pick} from '../../core/rng.ts'
import type {Instrument} from './bank.ts'

export const bpm = {...tempos,camp:72,forest:78,stump:102}
export type Theme = keyof typeof bpm
export type Intensity = 'calm'|'alert'|'combat'|'boss'
export type Stage = 0|1|2|3|4|5
export type State = {theme:Theme,intensity:Intensity,warm:boolean,stage:Stage,floor?:number,bossPhase?:1|2|3}
export type Note = {voice:Instrument,pitch:number,time:number,length:number,gain:number,pan:number,melody?:boolean}

// Eighths, degrees from the tonic upward. A hyphen holds the sound, a dot gives a breath.
const camp = [
  ['03510430','4--577-9 8--5-4.. 2-4-7--8 6---..12 4--577-9 b--9-8-7 5-4-2--1 0----...'],
  ['50313400','9--b-a-9 7--42-.. 5-7-8--a 8---754- 5--457-8 6-4-1-2- 4---21-2 0----..4'],
  ['32510430','5---3-45 6-9--7-6 7--9-c-a 8--5-... 7-42--12 4-6--8-4 5--3-1-2 4----...'],
  ['23145030','9-799--4 a--975-- 8-5-3-45 6----..8 9--bca-9 7--421-- 3-5-4--1 2----...'],
  ['13450240','3-..5-8- a--8-75- 6-4--..1 2---5-7- 9--7-4-2 6--4-2.. 1-4-68-6 7----.42'],
  ['50321540','2--5-7-9 b---.97- a--85--3 4---..24 5--8-5-3 2-5--9-7 8-6-4--1 2----...'],
  ['03521340','4--577-9 8--a-9-7 5-429--8 7----.42 3--5-8-7 5-3-1--2 4--6-8-6 7----...'],
  ['30531400','a--85-3- 9---.74- 5--7-25- 3-5--8-a 8--5-3.. 4-1--6-8 7--42--1 0-------']
]
const forest = [
  ['05530260','4-.2-17- 5---.24- 5-7-9--7 8-5--... 4-.2-17- 6---4-2- 3-1--6-1 0----...'],
  ['35062040','5-8--75- 2---.12- 4--7-9-8 6---3-1- 2-469--6 7-4--..2 1--4-6-8 7----...'],
  ['32356040','3--5-8-a 9--6-4.. 5-31--35 7---..97 6-3--1-3 4-7--4-2 1---4-68 7----.42'],
  ['20365340','9--6-42- 4---7--8 a-8-5--3 6---..34 5-7-9--c a-8--5-3 4--6-8-6 7----...'],
  ['53026340','2---.57- 8--5-3-1 2-4--..7 9-6-4-2- 3--61--3 5---.83- 4-8--6-4 2----...'],
  ['35620340','a--8-53- 7-9--c-a 8-6--3.. 4-2-6--9 b---9-74 5-8--5-3 1--46--8 7----...'],
  ['05635060','4-.2-17- 9---.75- 6-8-a--8 5-3--... 2-.5-79- 7---4-2- 1--3-6-1 0----...'],
  ['23560340','6--49--7 8--a-8-5 7---52-- 3-6--..1 2-4--7-9 8-5--3-1 4---.61- 0-------']
]
// v is the lower dominant, an answer from a hollow.
const stump = [
  ['00530640','44.2-17- 0--v-... 5--7-95- 3---.... 4-.2--10 3--1-.6- 4-v--.1- 0----...'],
  ['50362040','9--7-5-2 0--.44.. a--8-5-3 6---3... 2-46--9- 7--4-2.. 1--4--v- 0---.04-'],
  ['30563040','3-..35-8 7--4--2- 5-2--v.. 1---.... 3--5-8-5 4-2-0--4 6--4-1-v 0---..2-'],
  ['23065640','9-6--4-2 a-8-5--3 b--97-44 6---.... 9-7-55-2 8-5--3-1 4-6-88-6 7---..44'],
  ['06052340','7--42-10 6-3--1-v 0-4-7--b 9--5.... 6-2-46-9 a--8-53- 1-4--6-8 7----...'],
  ['53606040','55-7-9-c a-5--3-5 6-1-3-66 4---.... 8--5-3-1 2-4-77-9 8-6-4--1 0--v..04'],
  ['05635060','4-.2-17- 55-.77-9 a-8-66-3 5--3-1.. 22-5-79- 77-.44-2 1-3-66-1 0----...'],
  ['03605040','44-7-9-b a--5-8-3 6--3-1-6 7---.... 5-97--52 4--21-0- v---.14- 0-------']
]
const songs={camp,forest,stump}
export const barLength=(theme:Theme)=>(theme==='city'?180:240)/bpm[theme]

/** Each theme has a second voice of its own color. The Abyss empties with depth, it has no place there. */
const second:Partial<Record<Theme,Instrument>>={camp:'strings',forest:'cello',marsh:'flute',mine:'flute',pass:'bell',city:'cello'}
/**
 * Eight-part form: intro, tale, backing, silence, backing, tale, silence, all together.
 * Quiet parts keep melody, chords and one bass, so the loop is not a flat ribbon. In combat the form leaves rhythm alone.
 */
function form(notes:Note[],bar:number,state:State,previous:State):Note[] {
  const {theme}=state,part=Math.floor(bar/8)%8,voice=second[theme]
  if(!voice) return notes
  const calm=state.intensity==='calm'&&previous.intensity==='calm'
  if(part===3||part===6)
    return calm?notes.filter(n=>n.melody||n.voice==='harp'||n.voice==='keys'||n.voice==='guitar'||(n.voice==='bass'&&n.time===0)):notes
  if((part===2||part===4||part===7)&&(theme!=='camp'||state.stage>=4)) {
    const long=barLength(theme)*.22, warm=theme==='camp'||state.warm
    for(const n of notes.filter(n=>n.melody&&n.length>=long)) {
      const base=TONIC[theme]??60, scale=warm?MAJOR:MINOR, step=scale.indexOf(((n.pitch-base)%12+12)%12)
      if(step<0) continue
      // A third down the mode: voices converge rather than argue.
      const under=step>=2?scale[step-2]-scale[step]:scale[step+5]-12-scale[step]
      notes.push({voice,pitch:n.pitch+under-(voice==='cello'?12:0),time:n.time+.018,length:n.length*.92,gain:n.gain*(voice==='bell' ? .34:.46),pan:-n.pan-.22})
    }
  }
  return notes.sort((a,b)=>a.time-b.time)
}
const MAJOR=[0,2,4,5,7,9,11],MINOR=[0,2,3,5,7,8,10]
const TONIC:Partial<Record<Theme,number>>={camp:55,forest:62,...tonic}

export function score(seed:number,bar:number,state:State,previous=state):Note[] {
  const notes=form(compose(seed,bar,state,previous),bar,state,previous)
  const home=state.theme==='camp'||state.theme==='finale'||state.theme==='credits'
  // Piano is only in the City. Elsewhere its part is plucked on harp.
  if(state.theme!=='city'&&state.theme!=='snuffer') for(const n of notes) if(n.voice==='keys') {
    n.voice='harp'
    // In camp the harp leads almost alone: it needs headroom so the place is not quieter than levels.
    if(home) n.gain*=1.4
  }
  return notes
}
function compose(seed:number,bar:number,state:State,previous:State):Note[] {
  const {theme,warm,stage}=state
  if(theme==='credits'||theme==='finale')
    return ending(compose(seed,bar,{...state,theme:'camp',stage:5},{...state,theme:'camp',stage:5}),theme,bar)
  if(theme!=='camp'&&theme!=='forest'&&theme!=='stump')
    return arrange(seed,bar,theme,state,previous)
  const home=theme==='camp', boss=theme==='stump'
  const beat=barLength(theme)/4
  const section=Math.floor(bar/8)%8, k=bar%8
  const [chords,song]=songs[theme][section]
  const root=Number(chords[k])
  const scale=home||warm?[0,2,4,5,7,9,11]:[0,2,3,5,7,8,10]
  const pitch=(d:number)=>(home?55:62)+scale[(d%7+7)%7]+12*Math.floor(d/7)
  const rng=makeRng(seed,theme+bar)
  const notes:Note[]=[]
  const level=(s:State)=>s.theme==='stump'?3:['calm','alert','combat','boss'].indexOf(s.intensity)
  const old=level(previous), now=level(state)
  const trim=(home?[1.32,1.08,1,.98,.95,.93][stage]:[1.23,1.15,1.08,boss ? .88:1][now])
  function add(voice:Instrument,t:number,d:number,len:number,volume:number,pan=0,layer=0,melody=false) {
    const phase=Math.min(1,(t+len*.5)/4)
    const weight=(old>=layer?1:0)*(1-phase)+(now>=layer?1:0)*phase
    const time=t*beat+(t%1===.5 ? .036:0)+(next(rng)-.36)*.024
    const gain=volume*trim*weight*(.91+.16*next(rng))
    if(gain>0) notes.push({voice,pitch:pitch(d),time:t===0 && (voice==='bass'||voice==='keys') ? 0 : Math.max(0,time),length:len*beat,gain,pan,melody})
  }
  const line=song.split(' ')[k]
  const lead=home?'keys':boss?'cello':'flute'
  for(let i=0;i<8;i++) {
    const d=line[i]==='v'?-3:parseInt(line[i],16)
    if(!Number.isFinite(d)) continue
    let l=1
    while(line[i+l]==='-') l++
    const turn=!boss && l>2 && next(rng)<.32 && k!==7
    add(lead,i/2,d-(boss?7:0),(l-(turn?1:0))*.46,home ? .146:boss ? .158:.115,.12,0,true)
    if(turn) add(lead,(i+l-1)/2,d+pick(rng,[-1,1]),.34,.073,.18)
    if(boss && (i===0||l>=3)) add('guitar',i/2,d-7,l*.42,.105,-.17)
    if(home && stage>=2 && (k%2===1||section===4)) add('flute',i/2,d+7,l*.42,.061,.32)
  }
  const r=root>=4?root-7:root
  if(boss) {
    const pressure=state.bossPhase ? state.bossPhase-1 : bar<16?0:bar<40?1:2
    const breath=k%4===3
    const foot=root-14
    add('bass',0,foot,breath?1.35:2.6,.18)
    add('strings',0,r,breath?1.5:3.6,.072,-.36)
    if(!breath) {
      add('keys',.06,r+2,2,.054,.25)
      add('keys',.09,r+4,2,.046,.33)
      if(k%2===0) add('creak',pick(rng,[1.25,2.25]),-1,1.22,.144,-.31)
      if(pressure>=1) {
        add('strings',1.5,r+4,2,.063,.34)
        add('bass',2.75,foot+4,.72,.126)
      }
      if(pressure===2) {
        for(const t of [.5,1,1.5,2.5,3,3.5])
          add('strings',t,r+(t<2?2:4),.26,t%1===0 ? .077:.056,.23)
        add('brush',3.5,0,.4,.117,-.31)
        add('wood',3.5,-4,.32,.113,.32)
      }
    }
    const steps=breath?[0]:k%2?[0,2.5]:pressure===0?[0,1.5]:[0,1.5,3]
    for(const t of steps) {
      add('kick',t,-1,.72,breath ? .31:t===0 ? .245:.164)
      add('wood',t,-10,.6,breath ? .25:.181,.19)
      if(t===0||pressure>0) add('log',t,-1,.88,breath ? .2:t===0 ? .145:.096,-.16)
    }
    return notes.sort((a,b)=>a.time-b.time)
  }
  const voicing=[r,r+2,r+4,r+pick(rng,[6,8])].map(d=>d>5?d-7:d).sort((a,b)=>a-b)
  voicing.forEach((d,i)=>add('keys',i*.018,d,2.55,.065,-.29+i*.11))
  const answer=pick(rng,[2,2.5,3])
  for(const d of voicing.slice(1,3)) add('keys',answer,d,.78,.046,-.25)
  const bass=root-14+(home&&root<3?7:0)
  const hush=k===7 && section%2===1
  add(home&&!stage?'keys':'bass',0,bass,1.79,.154)
  if(!hush) add(home&&!stage?'keys':'bass',pick(rng,[2,2.5]),bass+(k===7?0:pick(rng,[0,4])),1.15,.12)
  if(!hush&&(!home||stage>=1)) {
    for(const t of [1,3]) add('brush',t,home?3:0,.45,.083,.23)
    add('brush',pick(rng,[.5,1.5,2.5]),4,.24,.062,-.35)
  }
  if(!home&&!hush) {
    add('wood',1.5,0,.26,.086,-.38)
    add('wood',3+(k%2 ? .5:0),-2,.26,.064,.31)
    for(const t of [.5,1.5,2.5,3.5]) add('brush',t,4,.28,.068,-.24,1)
    add('strings',0,r-7,3.7,.063,.24,1)
    for(const t of [0,1.5,3]) add('kick',t,0,.55,.177,0,2)
    for(const t of [1,3]) add('wood',t,-5,.25,.115,-.1,2)
    for(const t of [.75,1.5,2,3]) add('bass',t,bass+(t===2?4:0),.34,.107,0,3)
    add('strings',.5,r+2,3.2,.066,-.33,3)
  }
  const rest=line.indexOf('..')
  if(home&&stage>=3&&rest>=0) add('bell',rest/2,r+18,.92,.052,-.36)
  if(home&&stage>=4) {
    add('strings',0,r,2.15,.062,.36)
    add('strings',2.25,r+(k%2?2:4),1.42,.057,.27)
  }
  if(!hush&&(home?stage>=5:warm)) {
    const pattern=pick(rng,[[0,4,2,7,4],[0,2,4,8,7],[0,4,7,2,4]])
    pattern.forEach((d,i)=>add('guitar',[0,.5,1.5,2.5,3][i],r+d,1.2,.092,-.39))
  }
  return notes.sort((a,b)=>a.time-b.time)
}
