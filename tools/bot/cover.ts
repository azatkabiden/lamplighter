import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { data } from '../../src/data/index.ts';
import { content } from '../../src/sim/content.ts';
import { modules } from '../../src/sim/modules.ts';
import { knows } from './blows.ts';
import { options } from './scene.ts';
import type { Turn } from './words.ts';

/** Что из игры встретилось боту: по разделам, id без повторов. Не встретившееся боты не проверили. */
export type Met = Record<string, string[]>;

const COMMANDS = ['equip', 'take', 'scrap', 'scrapUndo', 'scrapCommit', 'upgrade', 'transfer', 'buy', 'refreshShop', 'lock', 'seen', 'charmPick', 'charmLevel', 'charmsReset', 'recut', 'recutPick', 'potion', 'lens', 'artifactSlot', 'travel', 'goHome', 'abyssStart', 'abyssChoice', 'trialStart', 'trialPick', 'decor', 'clock'];

/** Метки ударов, силы которых сторож не знает: их надо внести в blows.ts. */
const BLIND = 'без таблицы';

export function makeCover() {
  const met: Record<string, Set<string>> = {};
  let bag = '';
  const add = (group: string, id: string): void => { if (id) (met[group] ??= new Set()).add(id); };

  return {
    get met(): Met { return Object.fromEntries(Object.entries(met).map(([k, v]) => [k, [...v]])); },
    add(s: Sim, events: readonly GameEvent[], turn: Turn): void {
      const p = s.w.profile, denied = new Set(events.flatMap((e) => (e.type === 'denied' ? [e.what] : [])));
      for (const o of turn.ops) if (o.op !== 'command') add('app', o.op); else if (!denied.has(o.c.type)) add('команды', o.c.type);
      if (!turn.input.assist) add('app', 'без доводки');
      for (const e of events) {
        if (e.type === 'hit' && !knows(e.tag)) add(BLIND, e.tag);
        if (e.type === 'artifact') add('артефакты', e.id);
        if (e.type === 'flash') add('линзы', e.lens);
        if (e.type === 'potion') add('зелья', e.id);
        if (e.type === 'kill') { add('враги', e.def); for (const id of e.elite) add('свойства', id.slice('elite.'.length)); }
        if (e.type === 'windup') add('удары врагов', e.id);
        if (e.type === 'status' && e.on) add('состояния', e.status);
        if (e.type === 'embers' && e.amount < 0) add('угольки на', e.why);
        if (e.type === 'secret') add('тайники', s.map.spots.find((it) => it.id === e.spot)?.tags.find((t) => !t.includes('=')) ?? '?');
        if (e.type === 'prop' && ['crack', 'lever', 'deadlamp', 'thicket'].includes(e.def) && e.state !== 'idle') add('двери тайников', e.def);
      }
      const worn = Object.values(p.worn).join();
      if (worn === bag && s.w.tick % 600) return;
      bag = worn;
      for (const slot of ['melee', 'ranged', 'armor'] as const) {
        const it = s.hero.weapon(slot);
        if (!it) continue;
        add('вещи', it.family);
        add('легенды', it.legend);
        for (const c of it.charms) if (c.pick >= 0 && c.level > 0) add('чары', c.options[c.pick as 0 | 1]);
      }
    },
  };
}

/** Поведение, которое уже написано: по нему видно, чего из data в игре ещё нет. */
export const written = () => [...content, ...(options().extra ?? []), ...modules.map((m) => m.content)];

/** Всё, что в игре описано, и чего в ней пока нет: в data есть, а поведения ещё не написали. */
function world(code: ReturnType<typeof written>): { all: Record<string, string[]>; draft: Record<string, (id: string) => boolean> } {
  const lacks = (kind: 'mobs' | 'attacks' | 'bosses' | 'perks', head = ''): ((id: string) => boolean) => { const has = new Set(code.flatMap((c) => Object.keys(c?.[kind] ?? {}))); return (id) => !has.has(head + id); };
  const mobs = lacks('mobs'), bosses = lacks('bosses'), orders = new Set(modules.flatMap((m) => Object.keys(m.commands ?? {})));
  return {
    all: {
      'враги': [...Object.keys(data.foes), ...Object.keys(data.guards), ...Object.keys(data.bosses)], 'удары врагов': Object.keys(data.attacks), 'свойства': Object.keys(data.elites), 'состояния': Object.keys(data.statuses),
      'вещи': [data.melee, data.ranged, data.armor].flatMap((o) => Object.keys(o)), 'легенды': Object.keys(data.legends), 'чары': Object.keys(data.charms), 'артефакты': Object.keys(data.artifacts),
      'линзы': Object.keys(data.lenses), 'зелья': Object.keys(data.potions), 'угольки на': ['upgrade', 'transfer', 'shop', 'refresh', 'recut'],
      'тайники': ['tracks', 'sound', 'bush', 'crack', 'lever', 'lamp'], 'двери тайников': ['crack', 'lever', 'deadlamp', 'thicket'],
      'команды': COMMANDS, 'app': ['reload', 'pause', 'hide', 'без доводки'],
    },
    draft: { 'враги': (id) => (data.foes[id] ? mobs(id) : bosses(id)), 'удары врагов': lacks('attacks'), 'легенды': lacks('perks', 'legend.'), 'чары': lacks('perks', 'charm.'), 'команды': (id) => !orders.has(id) },
  };
}

/** Итог набора: сколько встретилось, чего не было и чего в игре ещё нет. */
export function covered(results: readonly { met: Met }[], code = written()): string {
  const { all, draft } = world(code), rows: string[] = [], seen = (group: string): Set<string> => new Set(results.flatMap((r) => r.met[group] ?? []));
  for (const [group, ids] of Object.entries(all)) {
    const met = seen(group), wait = ids.filter((id) => draft[group]?.(id)), real = ids.filter((id) => !wait.includes(id)), none = real.filter((id) => !met.has(id));
    rows.push(`  ${group}: ${real.length - none.length} из ${real.length}${none.length ? `, не было: ${none.join(', ')}` : ''}${wait.length ? `; в игре ещё нет: ${wait.join(', ')}` : ''}`);
  }
  const blind = [...seen(BLIND)];
  if (blind.length) rows.push(`  сторож не знает силы ударов: ${blind.join(', ')}`);
  return `встретилось:\n${rows.join('\n')}`;
}
