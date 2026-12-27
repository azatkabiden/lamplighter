import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { data } from '../../src/data/index.ts';
import { content } from '../../src/sim/content.ts';
import { modules } from '../../src/sim/modules.ts';
import { knows } from './blows.ts';
import { options } from './scene.ts';
import type { Turn } from './words.ts';

/** What of the game the bot met: by section, unique ids. What wasn't met the bots didn't test. */
export type Met = Record<string, string[]>;

const COMMANDS = ['equip', 'take', 'scrap', 'scrapUndo', 'scrapCommit', 'upgrade', 'transfer', 'buy', 'refreshShop', 'lock', 'seen', 'charmPick', 'charmLevel', 'charmsReset', 'recut', 'recutPick', 'potion', 'lens', 'artifactSlot', 'travel', 'goHome', 'abyssStart', 'abyssChoice', 'trialStart', 'trialPick', 'decor', 'clock'];

/** Hit tags whose strength the watchdog doesn't know: they need adding to blows.ts. */
const BLIND = 'no table';

export function makeCover() {
  const met: Record<string, Set<string>> = {};
  let bag = '';
  const add = (group: string, id: string): void => { if (id) (met[group] ??= new Set()).add(id); };

  return {
    get met(): Met { return Object.fromEntries(Object.entries(met).map(([k, v]) => [k, [...v]])); },
    add(s: Sim, events: readonly GameEvent[], turn: Turn): void {
      const p = s.w.profile, denied = new Set(events.flatMap((e) => (e.type === 'denied' ? [e.what] : [])));
      for (const o of turn.ops) if (o.op !== 'command') add('app', o.op); else if (!denied.has(o.c.type)) add('commands', o.c.type);
      if (!turn.input.assist) add('app', 'no fine-tuning');
      for (const e of events) {
        if (e.type === 'hit' && !knows(e.tag)) add(BLIND, e.tag);
        if (e.type === 'artifact') add('artifacts', e.id);
        if (e.type === 'flash') add('lensTypes', e.lens);
        if (e.type === 'potion') add('potions', e.id);
        if (e.type === 'kill') { add('foes', e.def); for (const id of e.elite) add('traits', id.slice('elite.'.length)); }
        if (e.type === 'windup') add('foe hits', e.id);
        if (e.type === 'status' && e.on) add('statuses', e.status);
        if (e.type === 'embers' && e.amount < 0) add('embers on', e.why);
        if (e.type === 'secret') add('stashes', s.map.spots.find((it) => it.id === e.spot)?.tags.find((t) => !t.includes('=')) ?? '?');
        if (e.type === 'prop' && ['crack', 'lever', 'deadlamp', 'thicket'].includes(e.def) && e.state !== 'idle') add('stash doors', e.def);
      }
      const worn = Object.values(p.worn).join();
      if (worn === bag && s.w.tick % 600) return;
      bag = worn;
      for (const slot of ['melee', 'ranged', 'armor'] as const) {
        const it = s.hero.weapon(slot);
        if (!it) continue;
        add('items', it.family);
        add('legendaries', it.legend);
        for (const c of it.charms) if (c.pick >= 0 && c.level > 0) add('charms', c.options[c.pick as 0 | 1]);
      }
    },
  };
}

/** Behavior already written: shows what from data isn't in the game yet. */
export const written = () => [...content, ...(options().extra ?? []), ...modules.map((m) => m.content)];

/** Everything described in the game, and what isn't there yet: in data but behavior not written. */
function world(code: ReturnType<typeof written>): { all: Record<string, string[]>; draft: Record<string, (id: string) => boolean> } {
  const lacks = (kind: 'mobs' | 'attacks' | 'bosses' | 'perks', head = ''): ((id: string) => boolean) => { const has = new Set(code.flatMap((c) => Object.keys(c?.[kind] ?? {}))); return (id) => !has.has(head + id); };
  const mobs = lacks('mobs'), bosses = lacks('bosses'), orders = new Set(modules.flatMap((m) => Object.keys(m.commands ?? {})));
  return {
    all: {
      'foes': [...Object.keys(data.foes), ...Object.keys(data.guards), ...Object.keys(data.bosses)], 'foe hits': Object.keys(data.attacks), 'traits': Object.keys(data.elites), 'statuses': Object.keys(data.statuses),
      'items': [data.melee, data.ranged, data.armor].flatMap((o) => Object.keys(o)), 'legendaries': Object.keys(data.legends), 'charms': Object.keys(data.charms), 'artifacts': Object.keys(data.artifacts),
      'lensTypes': Object.keys(data.lenses), 'potions': Object.keys(data.potions), 'embers on': ['upgrade', 'transfer', 'shop', 'refresh', 'recut'],
      'stashes': ['tracks', 'sound', 'bush', 'crack', 'lever', 'lamp'], 'stash doors': ['crack', 'lever', 'deadlamp', 'thicket'],
      'commands': COMMANDS, 'app': ['reload', 'pause', 'hide', 'no fine-tuning'],
    },
    draft: { 'foes': (id) => (data.foes[id] ? mobs(id) : bosses(id)), 'foe hits': lacks('attacks'), 'legendaries': lacks('perks', 'legend.'), 'charms': lacks('perks', 'charm.'), 'commands': (id) => !orders.has(id) },
  };
}

/** Set result: how much was met, what wasn't and what isn't in the game yet. */
export function covered(results: readonly { met: Met }[], code = written()): string {
  const { all, draft } = world(code), rows: string[] = [], seen = (group: string): Set<string> => new Set(results.flatMap((r) => r.met[group] ?? []));
  for (const [group, ids] of Object.entries(all)) {
    const met = seen(group), wait = ids.filter((id) => draft[group]?.(id)), real = ids.filter((id) => !wait.includes(id)), none = real.filter((id) => !met.has(id));
    rows.push(`  ${group}: ${real.length - none.length} of ${real.length}${none.length ? `, never happened: ${none.join(', ')}` : ''}${wait.length ? `; not in the game yet: ${wait.join(', ')}` : ''}`);
  }
  const blind = [...seen(BLIND)];
  if (blind.length) rows.push(`  the watchdog doesn't know the strength of hits: ${blind.join(', ')}`);
  return `encountered:\n${rows.join('\n')}`;
}
