// Враги страницы просмотра и проверок: движения и числа из данных игры. Новый враг это новая строка.
import { foeAttacks, foes, guardAttacks, guards } from '../../src/data/foes.ts';
import type { Clip, MobKind } from '../../src/view/anim/clips.ts';
import { plevunKind } from '../../src/view/mobs/common/plevun.ts';
import { schitnikKind } from '../../src/view/mobs/common/schitnik.ts';
import { shorohKind } from '../../src/view/mobs/common/shoroh.ts';
import { svechkoduvKind } from '../../src/view/mobs/common/svechkoduv.ts';
import { kosolapKind } from '../../src/view/mobs/forest/kosolap.ts';
import { kustarKind } from '../../src/view/mobs/forest/kustar.ts';
import { matkaKind } from '../../src/view/mobs/forest/matka.ts';
import { rogachKind } from '../../src/view/mobs/forest/rogach.ts';
import { sporovikKind } from '../../src/view/mobs/forest/sporovik.ts';
import { bossAttacks } from '../../src/data/bosses.ts';
import { stumpKind } from '../../src/view/boss/stump/moves.ts';
import { drillKind } from '../../src/view/boss/drill/moves.ts';
import { owlKind } from '../../src/view/boss/owl/moves.ts';
import { snufferKind } from '../../src/view/boss/snuffer/moves.ts';
import { toadKind } from '../../src/view/boss/toad/moves.ts';
import { horKind } from '../../src/view/mobs/mines/hor.ts';
import { kamenschikKind } from '../../src/view/mobs/mines/kamenschik.ts';
import { letuchkaKind } from '../../src/view/mobs/mines/letuchka.ts';
import { ledorubKind } from '../../src/view/mobs/pass/ledorub.ts';
import { bliznetsyKind } from '../../src/view/mobs/city/bliznetsy.ts';
import { dvornikKind } from '../../src/view/mobs/city/dvornik.ts';
import { fonarnikKind } from '../../src/view/mobs/city/fonarnik.ts';
import { manekenKind } from '../../src/view/mobs/city/maneken.ts';
import { tenKind } from '../../src/view/mobs/city/ten.ts';
import { konduktorKind } from '../../src/view/mobs/pass/konduktor.ts';
import { lavinschikKind } from '../../src/view/mobs/pass/lavinschik.ts';
import { snezhnikKind } from '../../src/view/mobs/pass/snezhnik.ts';
import { vyugaKind } from '../../src/view/mobs/pass/vyuga.ts';
import { oskolokKind } from '../../src/view/mobs/mines/oskolok.ts';
import { prikazchikKind } from '../../src/view/mobs/mines/prikazchik.ts';
import { gnilushkaKind } from '../../src/view/mobs/swamp/gnilushka.ts';
import { golovastikKind } from '../../src/view/mobs/swamp/golovastik.ts';
import { omutnikKind } from '../../src/view/mobs/swamp/omutnik.ts';
import { utopetsKind } from '../../src/view/mobs/swamp/utopets.ts';
import { zvonarKind } from '../../src/view/mobs/swamp/zvonar.ts';
import type { Bone } from '../../src/view/render/model.ts';

export type MobShow = { kind: (bones: readonly Bone[]) => MobKind; /** Скорость бега, м/с, и прыжок в ударе, м. */ speed: number; leap: number; /** Когда касание и сколько всего, с. */ times: Record<string, { touch: number; total: number }> };
/** Страница сама крутит по кругу только idle и run. Сон, оглушение и прочие круги видны как sleep.show: один круг от начала до конца. */
const shown = (kind: MobShow['kind']): MobShow['kind'] => (bones) => { const k = kind(bones), extra: Record<string, Clip> = {}; for (const [id, c] of Object.entries(k.clips)) if (c.loop && id !== 'idle' && id !== 'run') extra[id + '.show'] = { ...c, loop: false }; return { ...k, clips: { ...k.clips, ...extra } }; };
const ROUND = { 'sleep.show': { touch: 0.001, total: 2.4 }, 'stun.show': { touch: 0.001, total: 1.4 }, spawn: { touch: 0.3, total: 0.6 } };
/** Время гибели: общее для мелких врагов. */
export const DEATH = { touch: 0.3, total: 0.9 };
const show = (id: string, kind: MobShow['kind']): MobShow => {
  const foe = foes[id], attacks = foeAttacks.filter((a) => a.id.startsWith(id + '.'));
  if (!foe) throw new Error(`врага «${id}» нет в данных`);
  return { kind: shown(kind), speed: foe.speed, leap: attacks[0]?.numbers?.leap ?? 0, times: { ...ROUND, death: DEATH, ...Object.fromEntries(attacks.map((a) => [a.id, { touch: a.windup, total: a.windup + a.tail }])) } };
};
/** Страж: атаки основы и свои, гибель дольше. */
const guard = (id: string, kind: MobShow['kind'], speed: number): MobShow => {
  const all = [...foeAttacks, ...guardAttacks], g = guards[id];
  return { kind: shown(kind), speed, leap: 0, times: { ...ROUND, death: { touch: 0.8, total: 2.4 }, ...Object.fromEntries(g.attacks.map((a) => { const x = all.find((q) => q.id === a)!; return [a, { touch: x.windup, total: x.windup + x.tail }]; })) } };
};
/** Вид, его облик в мирах и элитный с узором: движения общие. */
const kin = (name: string, show: MobShow, worlds: readonly string[] = ['']): Record<string, MobShow> => Object.fromEntries(worlds.flatMap((w) => [[name + w, show], [`${name + w}-elite`, show]]));
const WORLDS = ['', '-swamp', '-mines', '-pass', '-city'];
/** Босс: длинные сцены в своих долях, круги видны как <имя>.show. */
const boss = (id: string, kind: MobShow['kind'], speed: number, scenes: MobShow['times']): MobShow => ({ kind: shown(kind), speed, leap: 0, times: { ...ROUND, ...scenes, ...Object.fromEntries(bossAttacks.filter((a) => a.id.startsWith(id + '.')).map((a) => [a.id, { touch: a.windup, total: a.windup + a.tail + (a.numbers.dash ?? 0) }])) } });
/** Имя модели → враг. */
export const MOBS: Readonly<Record<string, MobShow>> = {
  ...kin('mobs/common/shoroh', show('shoroh', shorohKind), WORLDS), ...kin('mobs/common/plevun', show('plevun', plevunKind), WORLDS), ...kin('mobs/common/schitnik', show('schitnik', schitnikKind), WORLDS), ...kin('mobs/common/svechkoduv', show('svechkoduv', svechkoduvKind), WORLDS),
  ...kin('mobs/forest/kustar', show('kustar', kustarKind)), ...kin('mobs/forest/rogach', show('rogach', rogachKind)), ...kin('mobs/forest/sporovik', show('sporovik', sporovikKind)),
  'mobs/forest/kosolap': guard('kosolap', kosolapKind, foes.rogach.speed), 'mobs/forest/matka': guard('matka', matkaKind, foes.sporovik.speed * 0.6),
  'boss/stump/stump': boss('stump', stumpKind, 2.2, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.6, total: 3.2 }, call: { touch: 0.4, total: 1.2 }, death: { touch: 1.6, total: 5 }, 'bound.show': { touch: 0.001, total: 3.4 }, 'kind.show': { touch: 0.001, total: 3.4 } }),
  'boss/toad/toad': boss('toad', toadKind, 0.8, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.9, total: 3.2 }, call: { touch: 0.3, total: 1.4 }, choke: { touch: 0.3, total: 1.8 }, 'toad.gulp': { touch: 0.9, total: 2.8 }, death: { touch: 1.4, total: 5 }, 'kind.show': { touch: 0.001, total: 3.2 } }),
  'boss/drill/drill': boss('drill', drillKind, 0.7, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.6, total: 3.2 }, call: { touch: 0.3, total: 1.4 }, 'drill.dig': { touch: 0.6, total: 0.65 }, 'drill.bell': { touch: 0.9, total: 2.3 }, death: { touch: 1.4, total: 5 }, 'kind.show': { touch: 0.001, total: 3.2 } }),
  'boss/owl/owl': boss('owl', owlKind, 2.2, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.9, total: 3.2 }, 'owl.snuff': { touch: 1.7, total: 2.7 }, death: { touch: 1.6, total: 5 }, 'kind.show': { touch: 0.001, total: 3.2 } }),
  'boss/snuffer/snuffer': boss('snuffer', snufferKind, 1.6, { wake: { touch: 1.75, total: 3 }, change: { touch: 1.7, total: 3.2 }, 'combo.1': { touch: 0.5, total: 0.65 }, 'combo.2': { touch: 0.5, total: 0.65 }, 'snuffer.roll': { touch: 0.25, total: 0.67 }, lower: { touch: 0.9, total: 1.4 }, free: { touch: 0.9, total: 6.4 }, death: { touch: 1, total: 2.4 }, 'tired.show': { touch: 0.001, total: 1.1 }, 'ask.show': { touch: 0.001, total: 4.2 }, 'kind.show': { touch: 0.001, total: 6 } }),
  ...kin('mobs/swamp/utopets', show('utopets', utopetsKind)), ...kin('mobs/swamp/golovastik', show('golovastik', golovastikKind)), ...kin('mobs/swamp/gnilushka', show('gnilushka', gnilushkaKind)),
  'mobs/swamp/omutnik': guard('omutnik', omutnikKind, foes.utopets.speed), 'mobs/swamp/zvonar': guard('zvonar', zvonarKind, foes.schitnik.speed),
  ...kin('mobs/mines/oskolok', show('oskolok', oskolokKind)), ...kin('mobs/mines/kamenschik', show('kamenschik', kamenschikKind)), ...kin('mobs/mines/letuchka', show('letuchka', letuchkaKind)),
  'mobs/mines/prikazchik': guard('prikazchik', prikazchikKind, foes.kamenschik.speed), 'mobs/mines/hor': guard('hor', horKind, foes.oskolok.speed),
  ...kin('mobs/pass/snezhnik', show('snezhnik', snezhnikKind)), ...kin('mobs/pass/ledorub', show('ledorub', ledorubKind)), ...kin('mobs/pass/vyuga', show('vyuga', vyugaKind)),
  'mobs/pass/konduktor': guard('konduktor', konduktorKind, foes.ledorub.speed), 'mobs/pass/lavinschik': guard('lavinschik', lavinschikKind, foes.snezhnik.speed),
  ...kin('mobs/city/ten', show('ten', tenKind)), ...kin('mobs/city/maneken', show('maneken', manekenKind)), ...kin('mobs/city/fonarnik', show('fonarnik', fonarnikKind)),
  'mobs/city/dvornik': guard('dvornik', dvornikKind, foes.fonarnik.speed), 'mobs/city/bliznetsy': guard('bliznetsy', bliznetsyKind, foes.maneken.speed),
};
