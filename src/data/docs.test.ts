import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import * as F from './formulas.ts';
import { data } from './index.ts';
import * as R from './rules.ts';
import { BIG_SLOW } from './statuses.ts';

/** Checking data against documents. Every data number is either verified here or named auxiliary at the end of the file. */

const doc = (name: string): string => readFileSync(join(import.meta.dirname, '../../docs', `${name}.md`), 'utf8');
const STORY = doc('STORY'), ITEMS = doc('ITEMS'), ENEMIES = doc('ENEMIES'), WORLDS = doc('WORLDS'), GAME = doc('GAME'), BALANCE = doc('BALANCE');

const { HERO, FLASH, AMMO, COMBAT, FOES, DIFFICULTY, LEVEL, LOOT, START, EARLY, FIRST_RUN, STORAGE, SHOP, ABYSS, TRIALS } = R;
const { RARITY, WEIGHT, FULL_WEIGHT, CHARGE, SCRAP, REFUND, MAX_UPGRADES, INCOME } = F;
const { pieces: _p, text: _t, unlocks: _u, ...tables } = data;
const root = { ...tables, HERO, FLASH, AMMO, COMBAT, FOES, DIFFICULTY, LEVEL, LOOT, START, EARLY, FIRST_RUN, STORAGE, SHOP, ABYSS, TRIALS, RARITY, WEIGHT, FULL_WEIGHT, CHARGE, SCRAP, REFUND, MAX_UPGRADES, INCOME, BIG_SLOW };

// ───────────── Verification

const seen = new Set<string>();
type Want = number | string | null | readonly Want[] | { [k: string]: Want };
const get = (path: string): unknown => path.split('/').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], root);
/** Checks a number or everything named in want, and marks paths. */
function is(path: string, want: Want): void {
  if (want && typeof want === 'object') {
    if (Array.isArray(want)) assert.equal((get(path) as unknown[]).length, want.length, path);
    for (const [k, v] of Object.entries(want)) is(`${path}/${k}`, v);
    return;
  }
  const got = get(path);
  if (typeof want !== 'number') { assert.equal(got, want, path); return; }
  assert.ok(typeof got === 'number' && Math.abs(got - want) < 1e-9, `${path}: data has ${got}, the document ${want}`);
  seen.add(path);
}

/** Text numbers in order: percents as fractions, degrees in radians, "5 / 10 / 15%" as one triple. */
function numbers(text: string): number[][] {
  const out: number[][] = [];
  for (const m of text.matchAll(/(?<![\p{L}\d.])([−-]?\d+(?:\.\d+)?(?: \/ \d+(?:\.\d+)?)*)\s*([%°])?/gu)) {
    const k = m[2] === '%' ? 0.01 : m[2] === '°' ? Math.PI / 180 : 1;
    out.push(m[1].split(' / ').map((v) => Number(v.replace('−', '-')) * k));
  }
  return out;
}
/** One spec word per text number: field from base, '/path' from root, 'a|b' two fields at once, '-' verified elsewhere. */
function read(base: string, text: string, spec: string, signed = false): void {
  const got = numbers(text), names = spec.split(' ').filter(Boolean);
  assert.equal(got.length, names.length, `${base}: ${got.length} numbers in “${text}”, ${names.length} fields`);
  names.forEach((name, i) => {
    if (name === '-') return;
    const v = signed ? got[i] : got[i].map(Math.abs);
    for (const p of name.split('|')) {
      const path = p.startsWith('/') ? p.slice(1) : `${base}/${p}`, field = get(path);
      is(path, v.length > 1 ? v : Array.isArray(field) ? field.map(() => v[0]) : v[0]);
    }
  });
}

/** Rows of tables whose first column is named head: name → column → text. */
function rows(text: string, head: string): Map<string, Record<string, string>> {
  const out = new Map<string, Record<string, string>>();
  const cells = (l: string): string[] => l.split('|').slice(1, -1).map((c) => c.trim().replaceAll('**', ''));
  let cols: string[] | null = null;
  for (const l of text.split('\n')) {
    if (!l.startsWith('|')) { cols = null; continue; }
    const c = cells(l);
    if (!cols) { cols = c; continue; }
    if (cols[0] !== head || /^-+$/.test(c[0])) continue;
    assert.ok(!out.has(c[0]), `repeated row ${c[0]}`);
    out.set(c[0], Object.fromEntries(cols.map((k, i) => [k, c[i]])));
  }
  assert.ok(out.size, `no table “${head}”`);
  return out;
}
/** Document rows against a data table: names must all match. */
function match(text: string, head: string, table: keyof typeof tables, each: (id: string, row: Record<string, string>) => void): void {
  const byName = new Map(Object.values(data[table] as Record<string, { id: string; name: string }>).map((r) => [r.name, r.id]));
  const found = rows(text, head);
  assert.deepEqual([...found.keys()].sort(), [...byName.keys()].sort(), `${table}: names`);
  for (const [name, row] of found) each(byName.get(name)!, row);
}
/** Document slice from from to to (exclusive). */
function part(text: string, from: string, to = '\n'): string {
  const a = text.indexOf(from);
  assert.ok(a >= 0, `no “${from}”`);
  const b = text.indexOf(to, a + from.length);
  return text.slice(a + from.length, b < 0 ? undefined : b);
}
const idOf = (table: keyof typeof tables, name: string): string => {
  const row = Object.values(data[table] as Record<string, { id: string; name: string }>).find((r) => r.name === name);
  assert.ok(row, `${table}: no “${name}”`);
  return row.id;
};
const TAU = 2 * Math.PI, deg = (v: number): number => (v * Math.PI) / 180;
const FROM: Record<string, string> = { '': 'dusk', N: 'night', D: 'dark', Dusk: 'dusk', Night: 'night', Darkness: 'dark' };

// ───────────── ITEMS

test('ITEMS: melee', () => {
  const special: Record<string, string> = { sword: 'walk -', daggers: 'walk bonus', hammer: '/melee/hammer/hits/2/reach', spear: '', scythe: 'bonus', axe: 'steady from bonus', censer: 'now smolder time', gloves: 'walk /HERO/comboReset' };
  match(part(ITEMS, '## Melee', '## Ranged'), 'Family', 'melee', (id, row) => {
    const times = row['Hit times, s'].replace(/([\d.]+) ×(\d+)/, (_m, v: string, n: string) => Array(Number(n)).fill(v).join(' '));
    const damage = numbers(row['Combo damage']).flat(), time = numbers(times).flat(), [reach, arc] = numbers(row['Length, arc']).flat();
    assert.equal(data.melee[id].hits.length, damage.length, id);
    damage.forEach((d, i) => {
      const last = i === damage.length - 1;
      is(`melee/${id}/hits/${i}`, { damage: d, time: time[i], shape: last && (id === 'hammer' || id === 'censer') ? 'circle' : 'sector' });
      if (!(id === 'hammer' && last)) is(`melee/${id}/hits/${i}/reach`, reach);
      if (id !== 'censer' || last) is(`melee/${id}/hits/${i}/arc`, id === 'sword' && last ? arc * 1.3 : id === 'hammer' && last ? TAU : arc);
    });
    read(`melee/${id}/numbers`, row['Family feature'], special[id].replace('walk', `/melee/${id}/walk`));
    is(`melee/${id}`, { touch: numbers(part(ITEMS, 'Contact at about'))[0][0] });
    if (!special[id].includes('walk')) is(`melee/${id}/walk`, id === 'axe' ? 0 : 0.4);
  });
});

test('ITEMS: ranged', () => {
  const none = { drawnDamage: 0, drawTime: 0, burst: 1, spread: 0, spreadMoving: 0, area: 0 };
  const spec: Record<string, { cols: [string, string, string, string, string, string]; rest: Want }> = {
    bow: { cols: ['damage drawnDamage', 'time drawTime', 'ammo', 'ammoPerSwing', 'speed range', ''], rest: { mode: 'draw', burst: 1, spread: 0, spreadMoving: 0, area: 0, numbers: { targets: 2 } } },
    crossbow: { cols: ['damage burst', 'time', 'ammo', 'ammoPerSwing', 'speed range spread spreadMoving', 'numbers/targets numbers/share numbers/splash'], rest: { mode: 'burst', drawnDamage: 0, drawTime: 0, area: 0 } },
    sling: { cols: ['damage area', 'time', 'ammo', 'ammoPerSwing', 'numbers/flight range', 'numbers/core numbers/edge'], rest: { ...none, area: 2.2, mode: 'lob', speed: 0 } },
    // 5 ticks per second.
    wand: { cols: ['damage -', '', 'ammo', 'ammoPerSwing', 'range', 'numbers/chain numbers/share'], rest: { ...none, mode: 'beam', time: 1 / 5, speed: 0 } },
    disc: { cols: ['damage damage', 'time', 'ammo', '', 'speed range', 'numbers/seek'], rest: { ...none, mode: 'disc', ammoPerSwing: 0, numbers: { bounce: 1 } } },
  };
  // Ranged table in its own section: melee has the same first column.
  match(part(ITEMS, '## Ranged', '## Armor'), 'Family', 'ranged', (id, row) => {
    ['Damage', 'Tempo', 'Ammo', 'Return per swing', 'Speed, range', 'Feature'].forEach((col, i) => read(`ranged/${id}`, row[col], spec[id].cols[i]));
    is(`ranged/${id}`, spec[id].rest);
  });
  assert.match(rows(part(ITEMS, '## Ranged', '## Armor'), 'Family').get('Spark Wand')!['Damage'], /5 ticks per second/);
  read('AMMO', part(ITEMS, 'by itself one charge per', '.'), 'refill');
  read('AMMO', part(ITEMS, 'bounces, at most'), 'maxShare');
});

test('ITEMS: armor', () => {
  const spec: Record<string, string> = { cloak: 'flashGain', jacket: '', shell: '', chain: 'radius cooldown', hunter: 'ammo', herbalist: 'potion', miner: 'areaTaken', mantle: 'artifactRate' };
  match(ITEMS, 'Set', 'armor', (id, row) => {
    read(`armor/${id}`, row['Health'], 'health');
    read(`armor/${id}`, row['Run'], 'move', true);
    read(`armor/${id}/numbers`, row['Property'], spec[id]);
  });
  is('armor/jacket/numbers/dodges', 1);
  is('armor/shell/numbers/steady', 1);
});

const FAMILY: Record<string, string> = {
  hammer: 'hammer', sword: 'sword', daggers: 'daggers', spear: 'spear', scythe: 'scythe', axe: 'axe', censer: 'censer', gloves: 'gloves', bow: 'bow', crossbow: 'crossbow', sling: 'sling', wand: 'wand', discs: 'disc',
  cloak: 'cloak', jacket: 'jacket', shell: 'shell', mail: 'chain', coat: 'hunter', robe: 'herbalist', overalls: 'miner', mantle: 'mantle',
};
test('ITEMS: legendary items', () => {
  const spec: Record<string, string> = {
    forge: 'radius time', 'deep-breath': 'hold radius damage', dawn: 'reach share', debt: 'mul window', whisper: 'every share window radius', wasp: 'stacks damage', needle: 'reach', hitch: 'pin share',
    harvest: 'radius', 'moon-sickle': 'speed max', woodcutter: 'damage max', 'two-smokes': 'delay share', 'easter-smoke': 'time weaken', constellation: 'time share every', 'ember-fists': 'time', thunderclap: 'radius cooldown',
    fan: 'from arrows share damage', thread: 'share time', clockmaker: '', 'nail-puller': 'share', pumpkin: 'count share', firefly: 'time', wick: 'time', 'north-wire': 'hold targets', 'moon-pair': 'time', 'galka-boomerang': 'damage max',
    'first-fire': 'time heal', 'ignat-cloak': '', draft: 'time', 'blank-letter': 'wait move|damage', 'stone-word': 'wait taken', 'beacon-door': 'cooldown - safe', 'evening-bell': 'cooldown', 'third-blow': 'share',
    'wolf-shadow': 'damage', 'good-hunt': 'ammo', 'mint-wind': '', 'tea-for-two': 'shield time', 'last-lamp': 'below radius weaken', bedrock: 'health max', 'short-circuit': 'targets damage', 'fox-stars': 'window cooldown',
  };
  match(ITEMS, 'Item', 'legends', (id, row) => {
    read(`legends/${id}/numbers`, row['Special property'], spec[id]);
    is(`legends/${id}`, { family: FAMILY[row['Family'] ?? row['Set']], difficulty: FROM[row['From']] });
  });
  // In words: third burst, two charges (one extra), every third, third artifact.
  is('legends/clockmaker/numbers/every', 3);
  is('legends/ignat-cloak/numbers/charges', 1);
  is('legends/third-blow/numbers/every', 3);
  is('legends/fox-stars/numbers/count', 3);
  // Ordinary slow and stun from GAME.
  for (const id of ['evening-bell', 'mint-wind']) is(`legends/${id}/numbers/slow`, 0.3);
  is('legends/thunderclap/numbers/stun', 1);
});

test('ITEMS: artifacts, charms, lenses; GAME: potions', () => {
  const artifacts: Record<string, string> = {
    top: 'reach time radius', bell: 'stacks radius', fireflies: 'count damage time', hook: 'reach', 'thunder-jar': 'reach damage targets falloff', tar: 'reach radius time burn damage', 'owl-feather': 'time move', mirror: 'time',
    seed: 'distance length thickness time', hourglass: 'time slow boss', 'warm-stone': 'radius time heal', drum: 'time speed', burrow: 'time', 'glow-jar': 'radius time',
  };
  match(ITEMS, 'Artifact', 'artifacts', (id, row) => {
    read(`artifacts/${id}`, row['Cooldown'], 'cooldown');
    read(`artifacts/${id}/numbers`, row['Action'], artifacts[id]);
  });
  is('artifacts/mirror/numbers/melee', 0.5);
  is('artifacts/warm-stone/numbers/reach', 0);
  is('artifacts/tar/numbers/slow', 0.3);

  const charms: Record<string, string> = {
    sharp: 'damage', tempo: 'speed', precise: 'crit', finale: 'damage', coal: 'chance fire', frost: 'chance', venom: 'chance', sweep: 'area damage', 'life-spark': 'heal', execute: 'below damage', opener: 'above damage', 'lantern-steel': 'gain time damage',
    aim: 'damage', stock: 'ammo back', ricochet: 'chance radius share', pierce: 'targets share', fuel: 'chance fire', 'ice-tip': 'chance', farsight: 'from damage', 'quick-hands': 'speed', mark: 'chance',
    tough: 'health', temper: 'taken', 'light-step': 'move', nimble: 'rate', 'second-wind': 'regen spark', thorns: 'share', mastery: 'rate', bounty: 'embers', calm: 'time',
  };
  match(ITEMS, 'Charm', 'charms', (id, row) => read(`charms/${id}/levels`, row['Ranks 1 / 2 / 3'], charms[id]));
  for (const [slot, from, to] of [['melee', '**Melee (12)**', '**Ranged'], ['ranged', '**Ranged (9)**', '**Armor'], ['armor', '**Armor (9)**', '## Lenses']]) {
    for (const name of rows(part(ITEMS, from, to), 'Charm').keys()) assert.equal(data.charms[idOf('charms', name)].slot, slot, name);
  }

  const lenses: Record<string, string> = { plain: 'damage', heat: 'damage numbers/time', tide: 'damage push numbers/time', prism: 'numbers/rays damage numbers/width', rime: 'damage numbers/stacks', sunrise: 'damage numbers/time numbers/heal' };
  match(ITEMS, 'Lens', 'lenses', (id, row) => {
    read(`lenses/${id}`, row['Flash'], lenses[id]);
    is(`lenses/${id}/boss`, row['Boss'] ? idOf('bosses', row['Boss']) : '');
    if (id !== 'plain' && id !== 'tide') is(`lenses/${id}/push`, 0);
  });
  read('', part(GAME, '- **Flash**: circle', ', reveals'), '/FLASH/radius /lenses/plain/damage /lenses/plain/push');
  is('lenses/tide/numbers/slow', 0.3);
  is('lenses/prism/numbers', { bounce: 1, perTarget: 2 });

  read('potions/resin', part(GAME, '- **Potion**: '), 'heal time numbers/cooldown');
  read('potions/mint-ice', part(GAME, 'Mint Ice (', ')'), 'heal numbers/immune');
  read('potions/boiler', part(GAME, 'Boiling Water (', ')'), 'heal numbers/speedTime numbers/move');
  read('potions/long-tea', part(GAME, 'Long Tea (', ')'), 'heal time');
  is('potions/long-tea/numbers/breaks', 1);
  for (const id of ['mint-ice', 'boiler']) is(`potions/${id}/time`, 1);
  for (const id of ['mint-ice', 'boiler', 'long-tea']) is(`potions/${id}/numbers/cooldown`, 25);
});

// ───────────── ENEMIES

const WEIGHTS: Record<string, string> = { small: 'small', normal: 'normal', heavy: 'heavy' };
test('ENEMIES: foes', () => {
  const a = (id: string, field = 'windup'): string => `/attacks/${id}/${field}`;
  const spec: Record<string, string> = {
    rustle: `${a('rustle.bite', 'numbers/leap')} ${a('rustle.bite')} ${a('rustle.leap', 'warn/r')} ${a('rustle.leap')} ${a('rustle.leap', 'damage')}`,
    spitter: `${a('spitter.spit', 'numbers/speed')} ${a('spitter.spit')} near far ${a('spitter.fan', 'numbers/shots')} ${a('spitter.fan', 'numbers/spread')} ${a('spitter.fan', 'numbers/speed')} ${a('spitter.fan')} ${a('spitter.fan', 'damage')} ${a('spitter.shove')} ${a('spitter.shove', 'damage')} ${a('spitter.shove', 'numbers/back')}`,
    shieldbearer: `${a('shieldbearer.push', 'warn/arc')} ${a('shieldbearer.push')} ${a('shieldbearer.rush', 'warn/len')} ${a('shieldbearer.rush')} ${a('shieldbearer.rush', 'damage')} guard hold -`,
    candlesnuff: `every heal|shield elite ${a('candlesnuff.thread')} ${a('candlesnuff.gust', 'warn/arc')} ${a('candlesnuff.gust')}`,
    bushling: `reach|${a('bushling.lunge', 'warn/len')} ${a('bushling.lunge')} ${a('bushling.spin', 'warn/r')} ${a('bushling.spin')} ${a('bushling.spin', 'damage')}`,
    antlerback: `${a('antlerback.charge', 'warn/len')} ${a('antlerback.charge')} wallStun ${a('antlerback.gore', 'warn/arc')} ${a('antlerback.gore')} ${a('antlerback.gore', 'damage')} ${a('antlerback.stomp', 'warn/r')} ${a('antlerback.stomp')} ${a('antlerback.stomp', 'damage')} ${a('antlerback.stomp', 'numbers/stones')}`,
    sporeling: `${a('sporeling.cloud', 'warn/r')} ${a('sporeling.cloud')}`,
    drowner: `${a('drowner.grab', 'warn/len')} ${a('drowner.grab')} hold|${a('drowner.grab', 'numbers/hold')} ${a('drowner.wave', 'warn/arc')} ${a('drowner.wave')} ${a('drowner.wave', 'damage')}`,
    tadpole: `swarm ${a('tadpole.leap')}`,
    rotling: `${a('rotling.puddle', 'warn/r')} ${a('rotling.puddle', 'numbers/time')} ${a('rotling.puddle')} ${a('rotling.slap', 'warn/r')} ${a('rotling.slap')} ${a('rotling.slap', 'damage')}`,
    shard: `${a('shard.lunge')} shardHp ${a('shard.fan', 'numbers/shots')} ${a('shard.fan', 'numbers/spread')} ${a('shard.fan', 'numbers/speed')} ${a('shard.fan')} ${a('shard.fan', 'damage')}`,
    stonemason: `${a('stonemason.slam', 'warn/r')} ${a('stonemason.slam')} ${a('stonemason.throw', 'warn/r')} ${a('stonemason.throw')} ${a('stonemason.throw', 'damage')} ${a('stonemason.sweep', 'warn/arc')} ${a('stonemason.sweep')} ${a('stonemason.sweep', 'damage')}`,
    flitter: a('flitter.dive'),
    snowling: a('snowling.ball'),
    icepick: `${a('icepick.lunge', 'warn/len')}|${a('icepick.second', 'warn/len')} ${a('icepick.lunge')} ${a('icepick.second')} ${a('icepick.leap', 'warn/r')} ${a('icepick.leap')} ${a('icepick.leap', 'damage')}`,
    blizzard: `${a('blizzard.field', 'warn/r')} ${a('blizzard.field', 'numbers/stacks')}|${a('blizzard.field', 'numbers/every')} ${a('blizzard.field', 'numbers/time')} ${a('blizzard.field', 'numbers/rest')} ${a('blizzard.field')} ${a('blizzard.icicles', 'numbers/count')} ${a('blizzard.icicles', 'numbers/r')} ${a('blizzard.icicles')} ${a('blizzard.icicles', 'damage')}`,
    shade: `delay ${a('shade.strike')} ${a('shade.blink', 'warn/len')} ${a('shade.blink')} ${a('shade.blink', 'damage')}`,
    mannequin: `view ${a('mannequin.slam')} ${a('mannequin.spin', 'warn/r')} ${a('mannequin.spin')} ${a('mannequin.spin', 'damage')}`,
    lampthief: `${a('lampthief.snuff')} damage ${a('lampthief.toss', 'warn/r')} ${a('lampthief.toss')} ${a('lampthief.toss', 'damage')}`,
  };
  const worlds: Record<string, string> = { forest: 'forest', marshes: 'swamp', mines: 'mines', pass: 'pass', city: 'city' };
  match(ENEMIES, 'Foe', 'foes', (id, row) => {
    const damage = numbers(row['Damage'])[0][0];
    is(`foes/${id}`, { hp: numbers(row['HP'])[0][0], damage, speed: numbers(row['Speed'])[0][0], weight: WEIGHTS[row['Weight']], world: row['World'] ? worlds[row['World']] : 'all' });
    read(`foes/${id}/numbers`, row['Habit, windup'] ?? `${row['Attack and windup']} ${row['How to beat']}`, spec[id]);
    // Assist, wall and snuffing do not wound. A hit with its own damage names it in the row.
    for (const at of data.foes[id].attacks) if (!spec[id].includes(a(at, 'damage'))) is(`attacks/${at}/damage`, ['candlesnuff.thread', 'snowling.wall', 'lampthief.snuff'].includes(at) ? 0 : damage);
  });
  // In words: twice as slow, two small.
  is('foes/tadpole/numbers/land', 0.5);
  is('foes/shard/numbers/shards', 2);
  is('attacks/rotling.puddle/numbers/puddle', 4);
  // Projectile can be deflected, spores wound all.
  is('attacks/spitter.spit/numbers/parry', 1);
  is('attacks/sporeling.cloud/numbers/everyone', 1);
  is('attacks/lampthief.strike/warn/kind', 'sector');
  for (const at of ['antlerback.charge', 'stonemason.slam', 'mannequin.slam', 'mannequin.spin']) assert.ok(data.attacks[at].heavy, at);
});

test('ENEMIES: guardians', () => {
  const own: Record<string, [attack: string, spec: string, words?: Want]> = {
    bruin: ['bruin.roar', 'numbers/summon windup'],
    mother: ['mother.ring', 'numbers/spores windup'],
    lurker: ['lurker.hands', 'windup', { numbers: { hands: 4 } }],
    bellringer: ['bellringer.bell', 'windup', { numbers: { waves: 3 } }],
    overseer: ['overseer.whistle', 'windup'],
    choir: ['choir.beat', 'windup', { numbers: { hits: 3 } }],
    conductor: ['conductor.run', 'windup', { numbers: { runs: 3 }, warn: { len: 20 } }],
    avalancher: ['avalancher.ball', 'windup', { warn: { len: 20 } }],
    sweeper: ['sweeper.sweep', 'warn/arc windup'],
    twins: ['twins.pincer', 'windup'],
  };
  const base: Record<string, string> = { 'one Sporeling three times larger; releases the cloud without dying': 'Sporeling', 'three Shards': 'Shard', 'two Mannequins': 'Mannequin' };
  const hp = numbers(part(ENEMIES, '## Guardians\n\nHealth', ','))[0][0];
  match(ENEMIES, 'Guardian', 'guards', (id, row) => {
    is(`guards/${id}`, { hp, base: idOf('foes', base[row['Base']] ?? row['Base']) });
    read(`attacks/${own[id][0]}`, row['Own attack'], own[id][1]);
    is(`attacks/${own[id][0]}`, own[id][2] ?? {});
    is(`attacks/${own[id][0]}/damage`, id === 'bruin' ? 0 : id === 'bellringer' ? 10 : 22);
  });
  is('guards/mother/numbers/scale', 3);
  is('guards/choir/numbers/bodies', 3);
  is('guards/twins/numbers', { bodies: 2, view: deg(100) });
  // Same as the base.
  is('guards/bruin/numbers/wallStun', 2.5);
  is('guards/bellringer/numbers/guard', 0.8);
  read('', part(ENEMIES, 'arena ', ' and one of its own'), '/LEVEL/arena /attacks/guard.swing/warn/arc /attacks/guard.swing/windup /attacks/guard.swing/damage');
});

test('ENEMIES: elites', () => {
  const spec: Record<string, string> = { fast: 'rate', 'fire-trail': 'time', 'light-shield': 'shield every', twin: 'share', thrower: 'every radius damage windup', leader: 'damage', vampire: 'heal', icy: 'radius windup', teleport: 'every windup', magnet: 'every time windup', mirror: 'time damage', 'last-breath': 'time' };
  match(part(ENEMIES, '## Elites', '## Guardians'), 'Trait', 'elites', (id, row) => {
    read(`elites/${id}/numbers`, row['What it does'], spec[id]);
    is(`elites/${id}/from`, FROM[row['From difficulty']]);
    assert.equal(data.elites[id].bossAllowed, !['twin', 'icy', 'teleport', 'last-breath'].includes(id), id);
  });
  is('elites/twin/numbers/at', 0.5);
  is('elites/fire-trail/numbers/damage', 4);
  read('elites', part(ENEMIES, '**On a guardian and a boss**', ', the traits'), 'light-shield/numbers/bossShield light-shield/numbers/bossEvery vampire/numbers/bossHeal');
  const pairs = part(ENEMIES, 'Incompatible: ', '.').split(', ').map((p) => p.split(' + ').map((n) => idOf('elites', n)).sort().join(' '));
  assert.deepEqual(Object.values(data.elites).flatMap((e) => e.forbids.map((f) => [e.id, f].sort().join(' '))).sort(), [...pairs, ...pairs].sort());
});

// ───────────── WORLDS

test('WORLDS: bosses', () => {
  const start: Record<string, [arena: string, ...phases: string[]]> = {
    stump: ['arena', '/attacks/stump.roots/numbers/lines /attacks/stump.roots/windup /attacks/stump.fist/warn/r /attacks/stump.fist/windup /attacks/stump.cones/numbers/shots /attacks/stump.cones/windup',
      '/attacks/stump.roll/windup numbers/stun|/attacks/stump.roll/numbers/stun numbers/summon', '/attacks/stump.ring/windup'],
    toad: ['arena', '/attacks/toad.tongue/warn/len /attacks/toad.tongue/windup /attacks/toad.jump/warn/r /attacks/toad.jump/windup /attacks/toad.spit/numbers/puddles /attacks/toad.spit/windup',
      'numbers/eatAfter numbers/eatHeal numbers/gasStun', '/attacks/toad.inhale/windup numbers/mouth numbers/mouthCooldown'],
    drill: ['arena', '/attacks/drill.surface/warn/r /attacks/drill.surface/windup /attacks/drill.claws/warn/arc /attacks/drill.claws/windup /attacks/drill.rocks/numbers/count /attacks/drill.rocks/windup',
      'numbers/stun numbers/summon', '/attacks/drill.rush/numbers/lines /attacks/drill.rush/windup'],
    owl: ['arena', '/attacks/owl.dive/windup /attacks/owl.feathers/numbers/shots /attacks/owl.feathers/windup /attacks/owl.wing/warn/arc /attacks/owl.wing/windup',
      'numbers/hold /attacks/owl.feathers/numbers/blast', '/attacks/owl.cross/windup numbers/stun|/attacks/owl.cross/numbers/stun'],
    snuffer: ['arena', '/attacks/snuffer.combo/numbers/hits /attacks/snuffer.combo/windup /attacks/snuffer.bolt/windup numbers/snuffEvery|/attacks/snuffer.snuff/numbers/every',
      'numbers/hold numbers/lampTime numbers/darkGuard numbers/summon', 'numbers/offer'],
  };
  for (const [id, [arena, ...phases]] of Object.entries(start)) {
    const text = part(WORLDS, `**${data.bosses[id].name}.**`, '\n## ');
    read(`bosses/${id}`, text.split('\n')[0], arena);
    phases.forEach((spec, i) => {
      const m = new RegExp(`\\n${i + 1}\\. \\*(\\d+)–(\\d+)%\\.\\*(.*)`).exec(text);
      assert.ok(m, `${id}: phase ${i + 1}`);
      if (i < 2) is(`bosses/${id}/phases/${i}`, Number(m[2]) / 100);
      read(`bosses/${id}`, m[3], spec);
    });
  }
  read('bosses/owl', part(part(WORLDS, '**Ice Owl.**', '\n## '), '*Darkness:*'), 'numbers/brazierDark');
  // In words.
  is('bosses/stump/numbers', { trunks: 4, sprout: 2 });
  is('attacks/stump.ring/numbers', { gaps: 2, repeat: 3 });
  is('attacks/toad.jump/numbers', { repeat: 3, wave: 14 });
  is('bosses/toad/numbers/shrink', 0.25);
  is('bosses/drill/numbers', { bells: 4, bellUses: 2 });
  is('bosses/owl/numbers/braziers', 3);
  is('attacks/owl.cross/numbers/repeat', 3);
  is('bosses/snuffer/numbers', { lamps: 8 });
  is('attacks/toad.spit/numbers/puddle', 4);

  const [hp, light, heavy] = numbers(part(BALANCE, 'Boss base:', '.')).flat();
  // Jump, dash, dive, circle and fist hit hard; puddles, inhale and snuffing do not wound by themselves.
  const strong = ['stump.fist', 'stump.roll', 'toad.jump', 'drill.surface', 'drill.rush', 'owl.dive', 'owl.cross', 'snuffer.jump', 'snuffer.burrow', 'snuffer.dive'], quiet = ['toad.spit', 'toad.inhale', 'snuffer.snuff'];
  for (const b of Object.values(data.bosses)) {
    is(`bosses/${b.id}`, { hp: b.id === 'drill' ? numbers(part(BALANCE, 'Blind Drill\'s health is', '.')).flat()[0] : hp, light, heavy });
    for (const at of b.attacks) {
      is(`attacks/${at}/damage`, strong.includes(at) ? heavy : quiet.includes(at) ? 0 : light);
      assert.equal(data.attacks[at].heavy, strong.includes(at), at);
    }
  }
  // Lines across the whole arena.
  for (const at of ['stump.roll', 'drill.rush', 'owl.dive', 'owl.cross']) is(`attacks/${at}/warn/len`, data.bosses[at.split('.')[0]].arena);
  // The Snuffer repeats others' attacks exactly.
  for (const [mine, from] of [['roots', 'stump.roots'], ['jump', 'toad.jump'], ['burrow', 'drill.surface'], ['dive', 'owl.dive']]) {
    const a = data.attacks[`snuffer.${mine}`], b = data.attacks[from];
    is(`attacks/snuffer.${mine}`, { windup: b.windup, warn: b.warn as Want });
    for (const [k, v] of Object.entries(a.numbers)) { assert.equal(v, b.numbers[k], `${mine}.${k}`); seen.add(`attacks/snuffer.${mine}/numbers/${k}`); }
  }
});

test('WORLDS: levels and worlds', () => {
  const levels = rows(WORLDS, 'Level');
  assert.equal(levels.size, 15);
  const list = (from: string): number[] => numbers(part(BALANCE, from, '.\n')).flat();
  const dusk = list('- Dusk: '), [from, to, step] = list('- Night: '), dark = numbers(part(BALANCE, ' Darkness: from')).flat();
  assert.equal(from + 14 * step, to);
  assert.equal(dark[0] + 14 * dark[2], dark[1]);
  let n = 0;
  for (const [name, row] of levels) {
    const [id, title] = [name.slice(0, 3), name.slice(4)], l = data.levels[id];
    assert.equal(l?.name, title);
    is(`levels/${id}`, { number: n, power: { dusk: dusk[n], night: from + step * n, dark: dark[0] + dark[2] * n } });
    assert.equal(numbers(row['P'])[0][0], dusk[n]);
    if (row['Guardian'] === 'boss') assert.ok(l.boss, id); else is(`levels/${id}/guard`, idOf('guards', row['Guardian']));
    n++;
  }
  const special = (id: string): string => [...levels].find(([name]) => name.startsWith(id))![1]['Special'];
  read('levels/2-1/numbers', special('2-1'), 'time');
  read('levels/3-1/numbers', special('3-1'), 'stops -');
  read('levels/3-2/numbers', special('3-2'), 'notes');
  read('levels/4-2/numbers', special('4-2'), 'time');
  read('levels/4-3/numbers', special('4-3'), 'mirrors');
  is('levels/1-3/numbers', { fires: 6, need: 4 });
  assert.match(STORY, /no one is closer than 16 m to the start/);
  is('levels/1-1/numbers', { quiet: 16 });
  is('levels/2-2/numbers/bells', 3);
  assert.match(WORLDS, /the raft, the cage and the avalanche are half as long/);
  for (const id of ['2-1', '3-1', '4-2']) is(`levels/${id}/numbers/repeat`, 0.5);

  const mechanics = (n: number): string => part(part(WORLDS, `\n## ${n}. `, '\n## '), '**Mechanic:**');
  read('worlds/swamp/numbers', mechanics(2), 'shallowSlow gasRadius');
  read('worlds/mines/numbers', mechanics(3), 'sight crystalTime cartFoe cartElite cartBig cartHero');
  read('worlds/pass/numbers', mechanics(4), 'gustFrom gustTo gustTime wind brazierFire');
  read('worlds/city/numbers', mechanics(5), 'shadowDelay shadowDamage shadowEvery windowWeaken hold windowTime');
  read('', part(WORLDS, '- **Attack damage**', 'blizzard'), '- - - - - /COMBAT/puddle|/elites/fire-trail/numbers/damage /worlds/swamp/numbers/gasDamage|/worlds/mines/numbers/rockDamage');
  read('LEVEL', part(WORLDS, '- A level has', '(return point'), 'pieces/0 pieces/1 secrets/0 secrets/1 chests/0 chests/1 rests/0 rests/1');
  read('LEVEL', part(WORLDS, '- Foes on Dusk'), 'foes/small foes/normal foes/heavy /DIFFICULTY/dusk/elites/0 /DIFFICULTY/dusk/elites/1 /FOES/alive');
  read('LEVEL', part(WORLDS, 'A fight has ', 'fights'), 'fight/0 fight/1 waves/0 waves/1');
  read('LEVEL', part(WORLDS, 'passages are at least', ','), 'passage');
  read('', part(WORLDS, 'Water, chasms and lava do not kill:'), '/HERO/fallDamage /COMBAT/fall/normal|/COMBAT/fall/heavy /COMBAT/fall/elite');
  read('FOES', part(WORLDS, 'Summoned at once: at most', '.'), 'summoned');
});

// ───────────── GAME and BALANCE

test('GAME: statuses and conditions', () => {
  const spec: Record<string, string> = { fire: 'power time', cold: 'power max /statuses/frozen/time time /statuses/chill-immune/time', poison: 'power time max', stun: 'time numbers/window', slow: 'power', light: 'power time' };
  for (const [name, row] of rows(GAME, 'Status')) { const id = idOf('statuses', name); read(`statuses/${id}`, `${row['What it does']} ${row['Limit']}`, spec[id]); }
  for (const id of ['fire', 'frozen', 'chill-immune', 'stun', 'slow', 'light', 'smolder']) is(`statuses/${id}/max`, 1);
  for (const id of ['frozen', 'chill-immune', 'stun']) is(`statuses/${id}/power`, 0);
  is('statuses/stun/numbers/half', 0.5);
  is('statuses/smolder', { time: 3, power: 0.4 });
  read('', part(GAME, 'On the hero: ', ' for the same time'), '/statuses/frozen/heroTime /BIG_SLOW');
  for (const id of ['fire', 'cold', 'poison', 'slow', 'chill-immune'] as const) is(`statuses/${id}/heroTime`, data.statuses[id].time);
  is('statuses/stun/heroTime', 0);

  const conditions: Record<string, string> = { draught: '', crowd: 'count health', iron: '', fog: 'sight shoot', 'black-ice': 'time usual', hotheads: 'delay radius damage', hunger: 'spark /HERO/spark/chance', echo: 'delay', nomads: '', 'long-night': 'from to time', swap: '', silence: 'windup' };
  match(GAME, 'Condition', 'conditions', (id, row) => read(`conditions/${id}/numbers`, row['What it does'], conditions[id]));
  is('conditions/draught/numbers/flashGain', 0.5);
  is('conditions/iron/numbers/shields', 2);
  is('conditions/hunger/numbers/potions', 1);
  is('conditions/echo/numbers/every', 3);
  is('conditions/nomads/numbers/elites', 2);
  const pairs = Object.values(data.conditions).flatMap((c) => c.forbids.map((f) => [c.id, f].sort().join(' ')));
  assert.deepEqual([...new Set(pairs)].sort(), ['fog long-night', 'fog silence', 'long-night silence']);
});

/** The numbers below are copied from GAME, BALANCE and ENEMIES by hand. */
test('GAME: hero, difficulties, the Abyss, trials, shop', () => {
  is('HERO', {
    health: 100, run: 5.2, attackWalk: 0.4, maxLevel: 60, tries: 3, reviveDelay: 2, dodge: { distance: 4, time: 0.38, safe: 0.25, charges: 2, refill: 2.5 },
    safeAfterHit: 0.35, downTime: 0.6, downEvery: 3, combatTime: 3, lowHealth: 0.25, spark: { chance: 0.08, heal: 0.06 },
    buffer: 0.15, comboReset: 0.8, swapTouch: 0.18, aimArc: deg(25), aimReach: 1.3, artifactSlotLevels: [1, 5, 12],
  });
  is('FLASH', { radius: 5, cost: 100, every: 8, bigCharge: 5, bigShare: 0.02 });
  is('CHARGE', { small: 3, normal: 6, heavy: 10, elite: 25 });
  is('COMBAT/interrupt', { small: 0.6, normal: 25, every: 3 });
  is('DIFFICULTY', {
    dusk: { elites: [3, 4], traits: [1, 1], big: 0, windup: 1, minWindup: 0, above: 0 }, night: { elites: [5, 6], traits: [1, 2], big: 1, windup: 0.9, minWindup: 0.35, above: 7 }, dark: { elites: [6, 7], traits: [2, 2], big: 2, windup: 0.8, minWindup: 0.35, above: 7 },
  });
  is('FOES/boss', { darkRest: 1 - numbers(part(GAME, 'new attack, pauses', 'shorter'))[0][0], reviveHeal: 0.15 });
  is('LEVEL', { beaconWalk: 60, warmTime: 4, beaconSafe: 3, farewell: { guard: 2.5, boss: 5.2, snuffer: 0 } });
  is('ABYSS/climb', { first: 50, step: 4, until: 19, then: 0.4 });
  is('EARLY', { '1-2': 0.9, '1-3': 0.75 });
  is('FIRST_RUN', { alive: 5, few: 3, lessons: 3, damage: 0.6 });
  is('START', { power: 1, gear: { melee: 'sword', ranged: 'bow', armor: 'cloak' }, potion: 'resin', lens: 'plain', firstChest: { slot: 'melee', family: 'hammer', rarity: 'rare', power: 3 } });
  is('STORAGE', { bag: 60, chest: 120, wagon: 20 });
  is('SHOP', { items: 3, artifacts: 1, power: [-1, 3], rare: 0.4, refreshes: 1 });
  is('ABYSS', { restEvery: 3, share: 1 / 3, elites: 2, risk: 0.25, riskMax: 1, loss: 0.75, bossEvery: 10, bossTraits: 1, shadowFloor: 50, shadowTraits: 2, pieces: [3, 5], checkpoint: 10, conditionEvery: 5, conditionFrom: 6, conditionMax: 3, lootCap: [60, 95], opens: [11, 21] });
  read('ABYSS/lootCap', part(GAME, 'Power of Abyss finds', 'after Darkness'), '0 1');
  is('TRIALS', { power: [-5, 0, 5], conditions: [1, 2, 3], resetHours: 20, choice: 3, decorInstead: 2000 });
  assert.deepEqual(R.ARTIFACT_GIFTS, { '1-1': 'top', '1-3': 'bell', '2-1': 'thunder-jar' });
});

test('GAME: achievements, decorations, campaign order', () => {
  const goals: Record<string, number> = {
    'first-beacon': 1, 'world-forest': 3, 'world-swamp': 3, 'world-mines': 3, 'world-pass': 3, 'world-city': 3, 'all-night': 15, 'all-dark': 15,
    thousand: 1000, 'big-flash': 10, 'clean-combo': 30, 'clean-guard': 1, 'dry-boss': 1, 'clean-boss': 1, dodger: 50, 'others-hands': 100, 'quick-elite': 1, 'no-ranged': 1,
    'first-legend': 1, 'melee-legends': 8, 'ranged-legends': 5, 'all-kits': 8, 'all-artifacts': 14, 'all-lenses': 6, 'max-upgrade': 12, 'full-charms': 1,
    'secrets-10': 10, 'secrets-50': 50, 'all-notes': 30, 'all-foes': 19, 'all-cats': 4, 'all-pieces': 105,
    'floor-10': 10, 'floor-20': 20, 'floor-30': 30, 'floor-50': 50, 'risk-4': 4, 'trials-7': 7, 'trials-30': 30, 'trials-day': 3,
  };
  assert.deepEqual(Object.keys(goals).sort(), Object.keys(data.achievements).sort());
  for (const [id, goal] of Object.entries(goals)) is(`achievements/${id}/goal`, goal);
  assert.deepEqual(Object.values(data.achievements).filter((a) => a.star).map((a) => a.id), ['all-night', 'all-dark', 'clean-boss', 'all-kits', 'secrets-50', 'all-cats', 'all-pieces', 'floor-30', 'floor-50', 'trials-30']);
  // End prices from BALANCE, the rest in between.
  is('decor', { flags: { price: 0 }, bench: { price: 0 }, flowerbed: { price: 500 }, garland: { price: 8000 }, pond: { price: 12000 }, fountain: { price: 18000 }, statue: { price: 25000 } });
  for (const d of Object.values(data.decor)) assert.ok(d.price === 0 || (d.price >= 500 && d.price <= 25000), d.id);

  const doc = [...rows(GAME, 'After').keys()].map((k) => (/\((\d-\d)\)/.exec(k)?.[1] ?? '5-3') + (k.endsWith('on Night') ? ' night' : ' dusk'));
  assert.deepEqual(data.unlocks.map((u) => `${u.level} ${u.difficulty}`), doc);
  const lens = data.unlocks.flatMap((u) => u.gives.filter((g) => g.startsWith('lens:')).map((g) => [u.level, g.slice(5)]));
  assert.deepEqual(lens, Object.values(data.bosses).map((b) => [b.level, b.lens]));
});

test('ENEMIES and BALANCE: behavior, caps, loot', () => {
  is('FOES', {
    rest: [0.8, 1.6], seats: { melee: 3, ranged: 2 }, circle: [3, 5], reroute: 6, scatter: 12, leash: 25, kinds: 4, summonedCharge: 0.5,
    elite: { scale: 1.25, health: { small: 300, normal: 450, heavy: 560 }, damage: 1.3, stun: 0.5, escort: 3 }, boss: { phaseSafe: 1.5, rest: [1.5, 2.5] },
  });
  is('COMBAT', {
    critChance: 0.05, critMul: 1.5, caps: { critChance: 0.4, critMul: 2, attackSpeed: 0.5, damage: 1, cond: 1, taken: 0.6, cooldown: 0.4, move: 0.3, hitHeal: 0.02, heal: 0.05 },
    area: { full: 5, falloff: 0.15, min: 0.4 }, percentCaps: { plain: 0.4, elite: 0.1, big: 0.06, bigEvery: 12 }, fall: { small: 1 },
  });
  is('LOOT', {
    perRun: [6, 9], power: { plain: [-3, 4], elite: [1, 5], guard: [1, 5], boss: [1, 5] }, cap: [50, 85, 130], artifact: { chest: 0.03, guard: 0.25 }, pity: 5, recent: 3, recentWeight: 0.5, newLegendWeight: 3, charms: { common: 1, rare: 2, legendary: 3 },
    chance: { plain: { common: 0.7, rare: 0.27, legendary: 0.03 }, elite: { common: 0, rare: 0.9, legendary: 0.1 }, guard: { common: 0, rare: 0.9, legendary: 0.1 }, boss: { common: 0, rare: 0.8, legendary: 0.2 } },
  });
  is('RARITY', { common: 1, rare: 1.06, legendary: 1.1 });
  read('WEIGHT', part(BALANCE, '**Foe weight**', '. With a boss'), 'small normal heavy elite guard boss /FULL_WEIGHT');
  read('', part(BALANCE, '- Salvage: ', 'of what was invested'), '/SCRAP/common /SCRAP/rare /SCRAP/legendary - /REFUND');
  read('', part(BALANCE, '- Upgrade at most', '.'), '/MAX_UPGRADES');
  is('INCOME', { foes: 0.45, chests: 0.2, scrap: 0.25, beacon: 0.1 });
  const night = numbers(part(BALANCE, '**On Night and Darkness** chests give', '.')).map(([v]) => v);
  for (const [i, want] of [F.NIGHT_INCOME.chests, F.NIGHT_INCOME.beacon].entries()) assert.ok(Math.abs(night[i] - want) < 1e-9, `Night shares: ${night[i]} and ${want}`);
  assert.deepEqual(F.FADE, { from: 45, least: 0.5 });
});

test('BALANCE: formulas and prices', () => {
  const eq = (got: number, want: number, what: string): void => assert.ok(Math.abs(got / want - 1) < 1e-9, `${what}: ${got}, need ${want}`);
  eq(F.growth(20), 2, 'growth');
  eq(F.growth(10), Math.SQRT2, 'growth');
  // Expected level 13: 12 points of 54.
  eq(F.expectedLevel(23), 13, 'level');
  eq(F.charmFactor(23), 1 + (0.45 * 12) / 54, 'charms');
  eq(F.foeHealth(23), 2 ** 1.15 * 1.1, 'foe health');
  eq(F.foeDamage(23), 2 ** 1.15 * (1 + (0.12 * 12) / 54), 'foe damage');
  eq(F.charmFactor(200), 1.45, 'charms, limit');
  assert.equal(F.expectedLevel(200), 60);
  assert.equal(F.expectedLevel(0), 1);
  assert.equal(F.charmFactor(0), 1);
  eq(F.xpToNext(1), 100, 'xp');
  eq(F.xpToNext(3), 134.56, 'xp');
  eq(F.xpPerRun(1), 140, 'run xp');
  assert.equal(F.xpPerWeight(20, 29.5), F.xpPerWeight(20));
  eq(F.xpPerWeight(20, 30), F.xpPerWeight(20) / 4, 'a quarter');
  eq(F.coin(2), 1.0609, 'prices');
  eq(F.incomePerRun(0), 1000, 'income');
  // Power 0 gives the pure base, 100 catches growth; price rounds up, salvage down.
  for (const [name, f, base] of [['shop', F.shopCost, 800], ['artifact', F.artifactCost, 1200], ['restock', F.refreshCost, 150], ['recut', F.recutCost, 450], ['transfer', (p: number) => F.transferCost(0, p), 600], ['upgrade', (p: number) => F.upgradeCost(p, 0), 220]] as const) {
    assert.equal(f(0), base, name);
    assert.equal(f(100), Math.ceil(base * 1.03 ** 100), name);
  }
  assert.equal(F.transferCost(100, 0), F.transferCost(0, 100));
  assert.equal(F.upgradeCost(0, 11), Math.ceil(220 * 1.12 ** 11));
  assert.equal(F.scrapValue({ power: 100, rarity: 'legendary', invested: 1000 }), Math.floor((130 * 1.03 ** 100 + 350) / 2));
  assert.equal(F.scrapValue({ power: 0, rarity: 'common', invested: 0 }), 15);
  assert.equal(F.scrapValue({ power: 50, rarity: 'legendary', invested: 9999, starter: true }), 0, 'starter replacement');
  assert.equal(F.achievementReward(0), 80);
  assert.deepEqual([1, 2, 3].map(F.charmCost), [1, 3, 6]);
  assert.deepEqual([1, 2, 19, 20, 50].map((f) => Math.round(F.abyssPower(f) * 10) / 10), [50, 54, 122, 122.4, 134.4]);
  assert.deepEqual([8, 9].map(F.abyssRules), ['night', 'dark']);
  assert.deepEqual([5, 6, 10, 11, 15, 16, 90].map(F.abyssConditions), [0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual([45, 45.1, 80, 80.1].map((p) => F.trialRules(p, 'dark')), ['dusk', 'night', 'night', 'dark']);
  assert.equal(F.trialRules(100, 'night'), 'night');
});

test('BALANCE: real level weight', () => {
  const { small, normal, heavy } = LEVEL.foes, crowd = small * WEIGHT.small + normal * WEIGHT.normal + heavy * WEIGHT.heavy;
  const weight = (d: 'dusk' | 'night' | 'dark', last: 'guard' | 'boss'): number => crowd + ((DIFFICULTY[d].elites[0] + DIFFICULTY[d].elites[1]) / 2) * WEIGHT.elite + WEIGHT[last];
  assert.deepEqual((['dusk', 'night', 'dark'] as const).flatMap((d) => [weight(d, 'guard'), weight(d, 'boss')]), [303.5, 343.5, 333.5, 373.5, 348.5, 388.5]);
  assert.ok(Math.abs(weight('dusk', 'guard') / FULL_WEIGHT - 1) < 0.03);
  const more = numbers(part(BALANCE, 'also higher, by up to', ','))[0][0];
  assert.equal(Math.round((weight('dark', 'boss') / FULL_WEIGHT - 1) * 100) / 100, more);
});

// ───────────── Auxiliary

/** Numbers not in the documents: sizes, speeds, recoveries and radii chosen during porting. Free to change, but a new number must go either here or into verification. */
const OWN = `
attacks/*:tail attacks/*/numbers:from,to foes/*:r guards/*:r bosses/*:r
HERO:light,radius
armor/chain/numbers:push armor/miner/numbers:light
artifacts/burrow/numbers:reach artifacts/fireflies/numbers:radius artifacts/glow-jar/numbers:reach artifacts/hook/numbers:time artifacts/thunder-jar/numbers:radius
attacks/twins.pincer/warn:r attacks/drill.claws/warn:r attacks/drill.rocks/numbers:radius attacks/drill.rush/numbers:dash attacks/drill.rush/warn:w attacks/sweeper.sweep/numbers:dark
attacks/sweeper.sweep/warn:r attacks/lampthief.snuff/numbers:reach attacks/lampthief.strike/warn:arc,r attacks/lampthief.strike:windup attacks/rotling.puddle/numbers:flight
attacks/tadpole.leap/numbers:leap attacks/tadpole.leap/warn:arc,r attacks/guard.swing/warn:r attacks/choir.beat/numbers:gap attacks/choir.beat/warn:r
attacks/stonemason.slam/numbers:crack,crackWidth attacks/conductor.run/numbers:dash attacks/conductor.run/warn:w attacks/bushling.lunge/numbers:dash attacks/bushling.lunge/warn:w
attacks/avalancher.ball/numbers:speed attacks/avalancher.ball/warn:w attacks/icepick.lunge/numbers:dash attacks/icepick.lunge/warn:w attacks/icepick.second/numbers:dash,follow
attacks/icepick.second/warn:w attacks/flitter.dive/numbers:dash attacks/flitter.dive/warn:len,w attacks/mannequin.slam/warn:arc,r attacks/mother.ring/numbers:distance,radius
attacks/lurker.hands/numbers:len,width attacks/shard.lunge/numbers:dash attacks/shard.lunge/warn:len,w attacks/owl.cross/numbers:dash attacks/owl.cross/warn:w
attacks/owl.dive/numbers:dash attacks/owl.dive/warn:w attacks/owl.feathers/numbers:radius,range,speed,spread attacks/owl.wing/warn:r attacks/spitter.spit/numbers:range
attacks/overseer.whistle/numbers:speed,width attacks/antlerback.charge/numbers:dash attacks/antlerback.charge/warn:w attacks/shieldbearer.push/numbers:push attacks/shieldbearer.push/warn:r
attacks/rustle.bite/warn:arc,r attacks/snowling.ball/numbers:parry,range,speed,stacks attacks/snowling.wall/numbers:every,length,time attacks/snowling.wall:windup
attacks/snuffer.bolt/numbers:range,speed attacks/snuffer.combo/warn:arc,r attacks/snuffer.snuff:windup attacks/stump.cones/numbers:range,speed,spread
attacks/stump.ring/numbers:gap,radius,width attacks/stump.roll/numbers:dash attacks/stump.roll/warn:w attacks/stump.roots/numbers:len,spread,width attacks/shade.strike/warn:arc,r
attacks/toad.inhale/numbers:pull,radius attacks/toad.jump/numbers:waveSpeed attacks/toad.spit/numbers:radius,time attacks/toad.tongue/numbers:pull attacks/toad.tongue/warn:w
attacks/drowner.grab/warn:w attacks/bellringer.bell/numbers:gap,radius,speed
attacks/rustle.leap/numbers:dash,rest attacks/spitter.fan/numbers:parry,range,rest attacks/spitter.shove/numbers:push,rest attacks/spitter.shove/warn:arc,r attacks/shieldbearer.rush/numbers:dash,push,rest
attacks/shieldbearer.rush/warn:w attacks/candlesnuff.gust/numbers:near,push,rest attacks/candlesnuff.gust/warn:r attacks/bushling.spin/numbers:rest attacks/antlerback.gore/numbers:push,rest attacks/antlerback.gore/warn:r
attacks/antlerback.stomp/numbers:delay,len,rest,skip,spread,width attacks/drowner.wave/numbers:push,rest attacks/drowner.wave/warn:r attacks/rotling.slap/numbers:push,rest
attacks/shard.fan/numbers:parry,range,rest,width attacks/stonemason.throw/numbers:rest attacks/stonemason.sweep/numbers:push,rest attacks/stonemason.sweep/warn:r attacks/icepick.leap/numbers:dash,rest
attacks/blizzard.icicles/numbers:follow,gap,lead,pause,rest attacks/shade.blink/numbers:back,rest,slide attacks/shade.blink/warn:w attacks/mannequin.spin/numbers:push,rest attacks/lampthief.toss/numbers:rest
bosses/owl/numbers:light bosses/snuffer/numbers:light bosses/toad/numbers:summon
decor/birdhouse:price decor/kite:price decor/scarecrow:price decor/snowman:price decor/swing:price
elites/fire-trail/numbers:width elites/icy/numbers:stacks elites/leader/numbers:radius elites/magnet/numbers:pull,radius elites/teleport/numbers:distance
foes/lampthief/numbers:dark foes/rotling/numbers:far,near foes/shieldbearer/numbers:arc foes/snowling/numbers:far,near foes/sporeling/numbers:near foes/candlesnuff/numbers:radius,targets,time
foes/blizzard/numbers:drift
guards/bellringer/numbers:arc
legends/clockmaker/numbers:window legends/constellation/numbers:radius legends/dawn/numbers:speed,width legends/draft/numbers:radius legends/easter-smoke/numbers:radius
legends/evening-bell/numbers:time legends/fan/numbers:spread legends/firefly/numbers:light,radius legends/forge/numbers:damage legends/harvest/numbers:stop,time legends/hitch/numbers:radius
legends/mint-wind/numbers:radius,time legends/moon-pair/numbers:every,radius,share legends/nail-puller/numbers:max,time legends/needle/numbers:speed legends/north-wire/numbers:damage,radius
legends/pumpkin/numbers:distance,radius legends/short-circuit/numbers:radius legends/thread/numbers:radius legends/wick/numbers:damage,width
lenses/prism/numbers:reach
levels/1-2/numbers:heal,push levels/5-2/numbers:close,shade
melee/censer/hits/0:arc melee/censer/hits/1:arc melee/daggers/numbers:backArc melee/scythe/numbers:edge
ranged/crossbow/numbers:gap ranged/disc/numbers:radius ranged/wand/numbers:radius
statuses/light:heroTime statuses/slow:time statuses/smolder:heroTime
`;
test('every number is checked against a document or named auxiliary', () => {
  const all: string[] = [];
  const walk = (v: unknown, at: string): void => {
    if (typeof v === 'number') all.push(at);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, at ? `${at}/${k}` : k);
  };
  walk(root, '');
  const own = OWN.trim().split(/\s+/).filter(Boolean).flatMap((line) => {
    const [base, list] = line.split(':');
    return list.split(',').map((k) => `${base}/${k}`);
  });
  const known = new Set(own.filter((p) => !p.includes('*'))), masks = own.filter((p) => p.includes('*')).map((p) => new RegExp(`^${p.replaceAll('.', '\\.').replaceAll('*', '[^/]+')}$`));
  const isOwn = (p: string): boolean => known.has(p) || masks.some((m) => m.test(p));
  assert.deepEqual(all.filter((p) => !seen.has(p) && !isOwn(p)), [], 'neither checked nor named');
  assert.deepEqual([...known].filter((p) => seen.has(p) || !all.includes(p)), [], 'extra in the auxiliary list');
});
