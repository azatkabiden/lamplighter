/*
# World music

One player from `../music/index.ts` is used. Before the first `setTheme` set warmth, level and, for the Abyss, the floor counting from one. Later changes take effect from the next bar. Calling `setBossPhase()` restores bar-by-bar development, phases start at bars 1, 17 and 41. When switching between bosses reset the phase.

| World | setTheme | Boss |
|---|---|---|
| Marshes | marsh | toad |
| Mines | mine | drill |
| Pass | pass | owl |
| City | city | snuffer |
| Abyss | abyss | per encounter |

`setAbyssFloor(floor)` keeps a melody for three floors. At a campfire the soloist, key and form entry point change. With depth the answers and second notes go. In the limit the anchor bass and soloist remain. Warmth turns on the guitar and changes the ambience.

`finale` and `credits` take the full camp lineup regardless of stage. In the finale Ignat leads the first half of the phrase. In the credits keys alone play for four bars.

At the start of a line call `speak(who)` once. In order of appearance these are `zahar`, `galka`, `mint`, `spark`, `tikhon`, `ignat`. Pass the player the whole `mixer.buses` so the separate voice control works.

## T91 listening

In `shots/T91` recordings are named by theme keys. In the four worlds alert from bar 9, combat from 15, boss from 21, warm calm from 27. In the Abyss every eight bars show floors 1, 4, 7, 13, 22, 40 and 52, warmth is on from bar 33. In `voices.ogg` voices take turns 6.67 seconds apart from 3.3 seconds, camp music is ducked to 29%.

Form and transition check — `node --test src/audio/{music,worlds}/*.test.ts`. Rendering used the scheme from `tools/audio/musicScene.ts` with seed 321, 44.1 kHz, stereo, up to 64 bars within 143 seconds plus a second for the tail. Loudness is measured over the whole Ogg with `ffmpeg -i shots/T91/mine.ogg -af ebur128=peak=true:framelog=verbose -f null -`.
*/
import {makeRng,next,pick} from '../../core/rng.ts'
import type {Instrument} from '../music/bank.ts'
import type {State,Note} from '../music/score.ts'
import {lines} from './lines.ts'

export const tempos={marsh:70,mine:82,pass:66,city:88,abyss:92,toad:98,drill:112,owl:106,snuffer:96,finale:72,credits:72}
type Piece=keyof typeof lines
export const tonic={marsh:60,mine:59,pass:62,city:57,abyss:60,toad:60,drill:59,owl:62,snuffer:57}
const solos:Record<Piece,Instrument>={
  marsh:'bell',mine:'crystal',pass:'strings',city:'keys',abyss:'keys',
  toad:'reed',drill:'cello',owl:'flute',snuffer:'keys'
}
const rhythms={
  marsh:['','0','05','035','0347'],mine:['','0','03','036','0136'],
  pass:['','0','05'],city:['','0','03','034'],abyss:['','0','05'],
  toad:['','0','04','014','0146','01246'],drill:['','0','03','024','0236','01235'],
  owl:['','0','06','046','0346'],snuffer:['','0','05','035','0346']
}
const level=(s:State)=>['calm','alert','combat','boss'].indexOf(s.intensity)

export function arrange(seed:number,bar:number,theme:Piece,state:State,previous:State) {
  const boss=tempos[theme]>=96
  const phase=state.bossPhase??(bar<16?1:bar<40?2:3)
  const city=theme==='city',beats=city?3:4,beat=60/tempos[theme]
  const depth=theme==='abyss'?Math.floor(((state.floor??1)-1)/3):0
  const k=bar%8,part=(Math.floor(bar/8)+depth*3)%8
  const [chords,...phrase]=lines[theme][part].split(' ')
  const root=Number(chords[k]),r=root>=4?root-7:root,b=root-14
  const warm=state.warm&&!boss
  const scale=warm?[0,2,4,5,7,9,11]:[0,2,3,5,7,8,10]
  const key=tonic[theme]-depth%5
  const pitch=(d:number)=>key+12*Math.floor(d/7)+scale[(d+28)%7]
  const rng=makeRng(seed,theme+bar)
  const notes:Note[]=[]
  const trim=boss?1:[1.15,1.1,1,.95][level(state)]
  function add(voice:Instrument,t:number,d:number,len:number,volume:number,pan=0,layer=0,melody=false) {
    const blend=Math.min(1,(t+.5*len)/beats)
    const weight=boss?1:(1-blend)*+(level(previous)>=layer)+blend*+(level(state)>=layer)
    const time=t*beat+(t%1===.5?.03:0)+(next(rng)-.33)*.027
    const gain=volume*trim*weight*(.88+.22*next(rng))
    if(gain>0) notes.push({voice,pitch:pitch(d),length:len*beat,gain,pan,melody,
      time:t===0&&voice==='bass'?0:Math.max(0,time)})
  }
  const breath=k%4===3
  const line=phrase[k]
  const drill=theme==='drill',lastBoss=theme==='snuffer'
  const listen=drill&&breath
  const quote=lastBoss&&phase===3&&k%2===0
  const grid=listen?'012':drill&&line.length===5?pick(rng,['01235','02345','01356']):rhythms[theme][line.length]
  const swing=pick(rng,[0,0,.5])
  const lead=theme==='abyss'?(['keys','bell','cello','flute'] as const)[depth%4]:solos[theme]
  const down=theme==='toad'||theme==='drill'||lead==='cello'
  for(let i=0;i<line.length;i++) {
    if(line[i]==='.') continue
    const d=parseInt(line[i],16)-(down?7:0)
    const t=Number(grid[i])/2
    const duration=(Number(grid[i+1]??beats*2)/2-t)
    if(drill) {
      const voice=i===0?'cello':i===line.length-1||k%2?'crystal':'keys'
      add(voice,t,d+(voice==='cello'?0:7),listen?.32:Math.min(duration*.69,1.1),
        voice==='cello'?.157:voice==='keys'?.132:.143,i===0?-.16:.25,0,true)
      continue
    }
    if(quote&&i>0) break
    const len=Math.min(duration*(theme==='toad'?.5:.91),down?1.6:3.3)
    const force=lead==='bell'?.195:lead==='strings'?.156:lead==='flute'?.127:.157
    add(lastBoss&&k===1?'guitar':lead,t,d-(lastBoss&&k===1?7:0),quote?.57:len,force*(i===0?1:.87),.13,0,true)
    if(theme==='owl'&&i===0) add('bell',t,d,1,.11,-.33)
    if(lastBoss&&i===0&&k!==1&&!quote) add('cello',t,d-7,len,.125,-.23)
    if(theme==='mine'&&i===line.length-1) add('bell',t+.32,d,.37,.056,-.53)
    if(duration>=2&&k!==7&&next(rng)<.31&&theme!=='abyss'&&!lastBoss)
      add(lead,t+duration-.5,d+pick(rng,[-1,1]),.34,force*.5,.21)
  }
  add('bass',0,b,listen?.39:drill?1.08:city?1.15:breath?1.46:2.22,drill?.16:.182)
  const chord=(at:number,len:number,gain:number)=>{
    add('keys',at,r+2,len,gain,-.33)
    add('keys',at+.034,r+4,len,gain*.91,-.21)
  }
  if(city) {
    chord(1.07,.62,.084)
    if(!breath||part%2) chord(2.04,.45,.059)
    if(k%2) add('cello',.5,r-3,1.78,.082,-.33)
    add('brush',1.09,2,.48,.092,.35)
  } else if(!boss) {
    chord(.04,2.1,.059)
    if(theme==='marsh') {
      add('bass',2+swing,b+pick(rng,[4,7]),.67,.147)
      add('drop',pick(rng,[.5,1.5,3]),r,.61,.104,-.46)
      if(!breath) add('cello',1.5,r-5,1.41,.084,-.23)
      if(k%2) add('flute',2.5,r+4,1.13,.089,.42)
    }
    if(theme==='mine') {
      for(const t of breath?[0]:k%2?[0,2.5]:[0,1.5,3]) {
        add('steel',t,-3,.41,.109,-.32)
        add('wood',t,-7,.42,.134,.3)
      }
      if(!breath) add('bass',2+swing,b+4,.91,.128)
    }
    if(theme==='pass') {
      add('gust',0,1,3.8,.192,-.31)
      add('cello',.5,r-5,1.68,.112,-.37)
      if(!breath) add('cello',2.5,r-3,1.36,.097,-.31)
      else add('flute',2,r+7,1.5,.088,.36)
    }
    if(theme==='abyss') {
      add('strings',.5,r,2.9,.103,-.42)
      add('bell',2+swing,r+4,1.3,.118,.41)
      add('bass',3,b+4,.68,.097)
    }
    if(!breath) add('brush',1+swing,0,.48,.107,.24)
  }
  if(!boss) {
    const last=beats-1
    add('brush',last-.5,3,.32,.115,-.28,1)
    add('cello',last,r-3,.7,.109,.32,1)
    for(const t of breath?[0]:pick(rng,[[0,1.5],[0,last],[.5,last-.5]]))
      add('kick',t,0,.58,t===0?.194:.144,0,2)
    add('wood',1+swing,-4,.32,.119,-.2,2)
    add('strings',.5,r+2,.84,.105,-.23,3)
    add('bass',last+.5,b+4,.39,.135,0,3)
    if(theme!=='abyss'&&!breath) {
      add('brush',last,0,.4,.159,.3,2)
      add('bass',last-.5,b+4,.48,.129,0,2)
      add('wood',last,-6,.25,.128,-.23,2)
    }
    if(warm&&(depth<7||bar*37%64<64*7/depth)) {
      add('guitar',.5,r,.92,.116,-.4)
      if(!breath&&depth<7) {
        add('guitar',1+swing,r+4,.77,.081,-.34)
        add('guitar',last,r+pick(rng,[2,7]),.86,.099,-.42)
      }
    }
  } else {
    const accent=(t:number,d:number)=>{
      add('kick',t,-1,.6,t===0?.227:.161)
      add('log',t,d,.58,.128,.16)
    }
    if(theme==='toad') {
      accent(0,-3)
      if(!breath) accent(1.5+swing,1)
      chord(.5,.42,.093)
      add('drop',2.5,r,.52,.153,.44)
      if(phase>=2) add('bell',2,r+4,1,.17,-.37)
      if(phase===3) for(const t of [2.5,3,3.5]) add('reed',t,r-3,.25,.102,-.26)
    }
    if(drill&&!listen) {
      const burst=phase===3&&k%4===0
      if(k%2===0) accent(0,-5)
      const hits=burst?[.25,.75,1.25,2.75]:pick(rng,[[.75,2.25],[1.25,2.75,3.25],[.25,1.75,3.25]])
      for(const t of hits) {
        add('steel',t,r-2,.35,t===hits[0]?.193:.128,-.37)
        add('wood',t+.05,-5,.34,.134,.33)
      }
      if(k%2) add('kick',hits[0],-1,.54,.193)
      if(phase>=2&&k%2) for(const t of [2.25,3]) add('bell',t,r+4,.53,.141,-.43)
      if(phase===3) add('bass',hits[0],b+4,.55,.152)
    }
    if(theme==='owl') {
      add('gust',0,2,3.65,.23,.28)
      add('strings',0,r-3,2.84,.118,-.27)
      accent(breath?0:1.5+swing,0)
      if(phase>=2) add('cello',1,r,1.61,.116,-.4)
      if(phase===3&&k%2===0) for(const t of [2,2.5,3]) add('bell',t,r+12-2*t,.54,.129,.4)
    }
    if(lastBoss) {
      if(quote) {
        // Roots, double jump, drill spin, dive.
        const [voice,steps,times]=([
          ['cello',[-3,-3,-5,-6,0],[.5,1,2,3,3.5]],
          ['reed',[-5,-5,-3,0],[.5,1,2.5,3.5]],
          ['crystal',[0,4,7,4,4],[.5,1,1.5,2,3]],
          ['flute',[11,7,9,5,2],[.5,1.5,2,2.5,3]]
        ] as const)[k/2]
        steps.forEach((d,i)=>add(voice,times[i],d,.42,voice==='flute'?.125:.162,.32))
        if(k===0) add('wood',.5,-8,.42,.161,-.25)
        if(k===4) add('steel',3.25,-2,.34,.172,-.36)
      }
      if(k!==1) {
        accent(0,-3)
        if(!breath) {
          add('strings',.5,r-3,1.18,.096,.32)
          add('strings',2.5,r-5,.64,.105,.27)
          add('log',3+swing,-4,.59,.114,-.35)
        }
        chord(1.08,.61,.073)
        if(k!==0&&!quote) chord(2.08,.53,.064)
        if(phase>=2) add('guitar',1.5,parseInt(line[0],16),1.6,.126,-.47)
      }
    }
    if(phase>=2&&!breath&&!(lastBoss&&k===1)) add('bass',2+swing,b+4,.91,.147)
    if(phase===3&&!breath) accent(3.5,-4)
  }
  if(depth) {
    // Keep the anchor bass and first note, then gradually remove the answers.
    const spare=notes.filter(n=>!n.melody&&n.time>0&&n.voice!=='guitar')
    const count=Math.floor(spare.length*depth/(depth+5)+(bar*37%64)/64)
    for(let i=0;i<count;i++) notes.splice(notes.indexOf(spare[spare.length-1-i]),1)
    if(depth>4&&bar*17%64<64*(depth-4)/(depth+12))
      for(const n of notes.slice(1)) if(n.melody) notes.splice(notes.indexOf(n),1)
  }
  return notes.sort((a,b)=>a.time-b.time)
}

export function ending(notes:Note[],theme:'finale'|'credits',bar:number) {
  if(theme==='credits'&&bar%64<4) {
    const phrase=[[62,67,71],[69,66,62],[64,67,74,71],[69,66,62,59]][bar%64]
    const intro=notes.filter(n=>!n.melody&&n.voice==='keys').map(n=>({...n,gain:n.gain*.72}))
    phrase.forEach((pitch,i)=>intro.push({voice:'keys',pitch,time:[0,1.25,2.08,2.91][i],
      gain:i===0?.19:.154,length:1.04,pan:.1,melody:true}))
    return intro
  }
  for(const n of notes) {
    if(n.voice==='bell'||n.voice==='flute') n.gain*=1.43
    if(theme==='finale'&&n.melody&&bar%8<4) n.voice='guitar'
    if(theme==='credits'&&n.voice==='guitar'&&bar%4===3) n.gain*=.48
  }
  return notes
}
