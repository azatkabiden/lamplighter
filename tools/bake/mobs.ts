// Foes for preview page and checks: motions and numbers from game data. A new foe is a new line.
import { foeAttacks, foes, guardAttacks, guards } from '../../src/data/foes.ts';
import type { Clip, MobKind } from '../../src/view/anim/clips.ts';
import { spitterKind } from '../../src/view/mobs/common/spitter.ts';
import { shieldbearerKind } from '../../src/view/mobs/common/shieldbearer.ts';
import { rustleKind } from '../../src/view/mobs/common/rustle.ts';
import { candlesnuffKind } from '../../src/view/mobs/common/candlesnuff.ts';
import { bruinKind } from '../../src/view/mobs/forest/bruin.ts';
import { bushlingKind } from '../../src/view/mobs/forest/bushling.ts';
import { motherKind } from '../../src/view/mobs/forest/mother.ts';
import { antlerbackKind } from '../../src/view/mobs/forest/antlerback.ts';
import { sporelingKind } from '../../src/view/mobs/forest/sporeling.ts';
import { bossAttacks } from '../../src/data/bosses.ts';
import { stumpKind } from '../../src/view/boss/stump/moves.ts';
import { drillKind } from '../../src/view/boss/drill/moves.ts';
import { owlKind } from '../../src/view/boss/owl/moves.ts';
import { snufferKind } from '../../src/view/boss/snuffer/moves.ts';
import { toadKind } from '../../src/view/boss/toad/moves.ts';
import { choirKind } from '../../src/view/mobs/mines/choir.ts';
import { stonemasonKind } from '../../src/view/mobs/mines/stonemason.ts';
import { flitterKind } from '../../src/view/mobs/mines/flitter.ts';
import { icepickKind } from '../../src/view/mobs/pass/icepick.ts';
import { twinsKind } from '../../src/view/mobs/city/twins.ts';
import { sweeperKind } from '../../src/view/mobs/city/sweeper.ts';
import { lampthiefKind } from '../../src/view/mobs/city/lampthief.ts';
import { mannequinKind } from '../../src/view/mobs/city/mannequin.ts';
import { shadeKind } from '../../src/view/mobs/city/shade.ts';
import { conductorKind } from '../../src/view/mobs/pass/conductor.ts';
import { avalancherKind } from '../../src/view/mobs/pass/avalancher.ts';
import { snowlingKind } from '../../src/view/mobs/pass/snowling.ts';
import { blizzardKind } from '../../src/view/mobs/pass/blizzard.ts';
import { shardKind } from '../../src/view/mobs/mines/shard.ts';
import { overseerKind } from '../../src/view/mobs/mines/overseer.ts';
import { rotlingKind } from '../../src/view/mobs/swamp/rotling.ts';
import { tadpoleKind } from '../../src/view/mobs/swamp/tadpole.ts';
import { lurkerKind } from '../../src/view/mobs/swamp/lurker.ts';
import { drownerKind } from '../../src/view/mobs/swamp/drowner.ts';
import { bellringerKind } from '../../src/view/mobs/swamp/bellringer.ts';
import type { Bone } from '../../src/view/render/model.ts';

export type MobShow = { kind: (bones: readonly Bone[]) => MobKind; /** Run speed, m/s, and hop on hit, m. */ speed: number; leap: number; /** When contact and total, s. */ times: Record<string, { touch: number; total: number }> };
/** The page itself loops only idle and run. Sleep, stun and other loops show as sleep.show: one loop start to end. */
const shown = (kind: MobShow['kind']): MobShow['kind'] => (bones) => { const k = kind(bones), extra: Record<string, Clip> = {}; for (const [id, c] of Object.entries(k.clips)) if (c.loop && id !== 'idle' && id !== 'run') extra[id + '.show'] = { ...c, loop: false }; return { ...k, clips: { ...k.clips, ...extra } }; };
const ROUND = { 'sleep.show': { touch: 0.001, total: 2.4 }, 'stun.show': { touch: 0.001, total: 1.4 }, spawn: { touch: 0.3, total: 0.6 } };
/** Death time: shared for small foes. */
export const DEATH = { touch: 0.3, total: 0.9 };
const show = (id: string, kind: MobShow['kind']): MobShow => {
  const foe = foes[id], attacks = foeAttacks.filter((a) => a.id.startsWith(id + '.'));
  if (!foe) throw new Error(`foe “${id}” is not in the data`);
  return { kind: shown(kind), speed: foe.speed, leap: attacks[0]?.numbers?.leap ?? 0, times: { ...ROUND, death: DEATH, ...Object.fromEntries(attacks.map((a) => [a.id, { touch: a.windup, total: a.windup + a.tail }])) } };
};
/** Guardian: base attacks and own, longer death. */
const guard = (id: string, kind: MobShow['kind'], speed: number): MobShow => {
  const all = [...foeAttacks, ...guardAttacks], g = guards[id];
  return { kind: shown(kind), speed, leap: 0, times: { ...ROUND, death: { touch: 0.8, total: 2.4 }, ...Object.fromEntries(g.attacks.map((a) => { const x = all.find((q) => q.id === a)!; return [a, { touch: x.windup, total: x.windup + x.tail }]; })) } };
};
/** Kind, its looks across worlds and patterned elite: motions shared. */
const kin = (name: string, show: MobShow, worlds: readonly string[] = ['']): Record<string, MobShow> => Object.fromEntries(worlds.flatMap((w) => [[name + w, show], [`${name + w}-elite`, show]]));
const WORLDS = ['', '-swamp', '-mines', '-pass', '-city'];
/** Boss: long scenes in their fractions, loops show as <name>.show. */
const boss = (id: string, kind: MobShow['kind'], speed: number, scenes: MobShow['times']): MobShow => ({ kind: shown(kind), speed, leap: 0, times: { ...ROUND, ...scenes, ...Object.fromEntries(bossAttacks.filter((a) => a.id.startsWith(id + '.')).map((a) => [a.id, { touch: a.windup, total: a.windup + a.tail + (a.numbers.dash ?? 0) }])) } });
/** Model name → foe. */
export const MOBS: Readonly<Record<string, MobShow>> = {
  ...kin('mobs/common/rustle', show('rustle', rustleKind), WORLDS), ...kin('mobs/common/spitter', show('spitter', spitterKind), WORLDS), ...kin('mobs/common/shieldbearer', show('shieldbearer', shieldbearerKind), WORLDS), ...kin('mobs/common/candlesnuff', show('candlesnuff', candlesnuffKind), WORLDS),
  ...kin('mobs/forest/bushling', show('bushling', bushlingKind)), ...kin('mobs/forest/antlerback', show('antlerback', antlerbackKind)), ...kin('mobs/forest/sporeling', show('sporeling', sporelingKind)),
  'mobs/forest/bruin': guard('bruin', bruinKind, foes.antlerback.speed), 'mobs/forest/mother': guard('mother', motherKind, foes.sporeling.speed * 0.6),
  'boss/stump/stump': boss('stump', stumpKind, 2.2, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.6, total: 3.2 }, call: { touch: 0.4, total: 1.2 }, death: { touch: 1.6, total: 5 }, 'bound.show': { touch: 0.001, total: 3.4 }, 'kind.show': { touch: 0.001, total: 3.4 } }),
  'boss/toad/toad': boss('toad', toadKind, 0.8, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.9, total: 3.2 }, call: { touch: 0.3, total: 1.4 }, choke: { touch: 0.3, total: 1.8 }, 'toad.gulp': { touch: 0.9, total: 2.8 }, death: { touch: 1.4, total: 5 }, 'kind.show': { touch: 0.001, total: 3.2 } }),
  'boss/drill/drill': boss('drill', drillKind, 0.7, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.6, total: 3.2 }, call: { touch: 0.3, total: 1.4 }, 'drill.dig': { touch: 0.6, total: 0.65 }, 'drill.bell': { touch: 0.9, total: 2.3 }, death: { touch: 1.4, total: 5 }, 'kind.show': { touch: 0.001, total: 3.2 } }),
  'boss/owl/owl': boss('owl', owlKind, 2.2, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.9, total: 3.2 }, 'owl.snuff': { touch: 1.7, total: 2.7 }, death: { touch: 1.6, total: 5 }, 'kind.show': { touch: 0.001, total: 3.2 } }),
  'boss/snuffer/snuffer': boss('snuffer', snufferKind, 1.6, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.7, total: 3.2 }, 'combo.1': { touch: 0.5, total: 0.65 }, 'combo.2': { touch: 0.5, total: 0.65 }, 'snuffer.roll': { touch: 0.25, total: 0.67 }, lower: { touch: 0.9, total: 1.4 }, free: { touch: 0.9, total: 6.4 }, death: { touch: 1, total: 2.4 }, 'tired.show': { touch: 0.001, total: 1.1 }, 'ask.show': { touch: 0.001, total: 4.2 }, 'kind.show': { touch: 0.001, total: 6 } }),
  ...kin('mobs/swamp/drowner', show('drowner', drownerKind)), ...kin('mobs/swamp/tadpole', show('tadpole', tadpoleKind)), ...kin('mobs/swamp/rotling', show('rotling', rotlingKind)),
  'mobs/swamp/lurker': guard('lurker', lurkerKind, foes.drowner.speed), 'mobs/swamp/bellringer': guard('bellringer', bellringerKind, foes.shieldbearer.speed),
  ...kin('mobs/mines/shard', show('shard', shardKind)), ...kin('mobs/mines/stonemason', show('stonemason', stonemasonKind)), ...kin('mobs/mines/flitter', show('flitter', flitterKind)),
  'mobs/mines/overseer': guard('overseer', overseerKind, foes.stonemason.speed), 'mobs/mines/choir': guard('choir', choirKind, foes.shard.speed),
  ...kin('mobs/pass/snowling', show('snowling', snowlingKind)), ...kin('mobs/pass/icepick', show('icepick', icepickKind)), ...kin('mobs/pass/blizzard', show('blizzard', blizzardKind)),
  'mobs/pass/conductor': guard('conductor', conductorKind, foes.icepick.speed), 'mobs/pass/avalancher': guard('avalancher', avalancherKind, foes.snowling.speed),
  ...kin('mobs/city/shade', show('shade', shadeKind)), ...kin('mobs/city/mannequin', show('mannequin', mannequinKind)), ...kin('mobs/city/lampthief', show('lampthief', lampthiefKind)),
  'mobs/city/sweeper': guard('sweeper', sweeperKind, foes.lampthief.speed), 'mobs/city/twins': guard('twins', twinsKind, foes.mannequin.speed),
};
