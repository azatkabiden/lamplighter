import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import * as F from './formulas.ts';
import { data } from './index.ts';
import * as R from './rules.ts';
import { BIG_SLOW } from './statuses.ts';

/** Сверка данных с документами. Каждое число данных либо сверено здесь, либо названо служебным в конце файла. */

const doc = (name: string): string => readFileSync(join(import.meta.dirname, '../../docs', `${name}.md`), 'utf8');
const STORY = doc('STORY'), ITEMS = doc('ITEMS'), ENEMIES = doc('ENEMIES'), WORLDS = doc('WORLDS'), GAME = doc('GAME'), BALANCE = doc('BALANCE');

const { HERO, FLASH, AMMO, COMBAT, FOES, DIFFICULTY, LEVEL, LOOT, START, EARLY, FIRST_RUN, STORAGE, SHOP, ABYSS, TRIALS } = R;
const { RARITY, WEIGHT, FULL_WEIGHT, CHARGE, SCRAP, REFUND, MAX_UPGRADES, INCOME } = F;
const { pieces: _p, text: _t, unlocks: _u, ...tables } = data;
const root = { ...tables, HERO, FLASH, AMMO, COMBAT, FOES, DIFFICULTY, LEVEL, LOOT, START, EARLY, FIRST_RUN, STORAGE, SHOP, ABYSS, TRIALS, RARITY, WEIGHT, FULL_WEIGHT, CHARGE, SCRAP, REFUND, MAX_UPGRADES, INCOME, BIG_SLOW };

// ───────────── Сверка

const seen = new Set<string>();
type Want = number | string | null | readonly Want[] | { [k: string]: Want };
const get = (path: string): unknown => path.split('/').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], root);
/** Сверяет число или всё, что названо в want, и отмечает пути. */
function is(path: string, want: Want): void {
  if (want && typeof want === 'object') {
    if (Array.isArray(want)) assert.equal((get(path) as unknown[]).length, want.length, path);
    for (const [k, v] of Object.entries(want)) is(`${path}/${k}`, v);
    return;
  }
  const got = get(path);
  if (typeof want !== 'number') { assert.equal(got, want, path); return; }
  assert.ok(typeof got === 'number' && Math.abs(got - want) < 1e-9, `${path}: в данных ${got}, в документе ${want}`);
  seen.add(path);
}

/** Числа текста по порядку: проценты долями, градусы в радианах, «5 / 10 / 15%» одной тройкой. */
function numbers(text: string): number[][] {
  const out: number[][] = [];
  for (const m of text.matchAll(/(?<![\p{L}\d,])([−-]?\d+(?:,\d+)?(?: \/ \d+(?:,\d+)?)*)\s*([%°])?/gu)) {
    const k = m[2] === '%' ? 0.01 : m[2] === '°' ? Math.PI / 180 : 1;
    out.push(m[1].split(' / ').map((v) => Number(v.replace('−', '-').replace(',', '.')) * k));
  }
  return out;
}
/** Каждому числу текста по слову в spec: поле от base, '/путь' от корня, 'a|b' сразу два поля, '-' сверено в другом месте. */
function read(base: string, text: string, spec: string, signed = false): void {
  const got = numbers(text), names = spec.split(' ').filter(Boolean);
  assert.equal(got.length, names.length, `${base}: чисел в «${text}» ${got.length}, полей ${names.length}`);
  names.forEach((name, i) => {
    if (name === '-') return;
    const v = signed ? got[i] : got[i].map(Math.abs);
    for (const p of name.split('|')) {
      const path = p.startsWith('/') ? p.slice(1) : `${base}/${p}`, field = get(path);
      is(path, v.length > 1 ? v : Array.isArray(field) ? field.map(() => v[0]) : v[0]);
    }
  });
}

/** Строки таблиц, у которых первый столбец назван head: имя → столбец → текст. */
function rows(text: string, head: string): Map<string, Record<string, string>> {
  const out = new Map<string, Record<string, string>>();
  const cells = (l: string): string[] => l.split('|').slice(1, -1).map((c) => c.trim().replaceAll('**', ''));
  let cols: string[] | null = null;
  for (const l of text.split('\n')) {
    if (!l.startsWith('|')) { cols = null; continue; }
    const c = cells(l);
    if (!cols) { cols = c; continue; }
    if (cols[0] !== head || /^-+$/.test(c[0])) continue;
    assert.ok(!out.has(c[0]), `повтор строки ${c[0]}`);
    out.set(c[0], Object.fromEntries(cols.map((k, i) => [k, c[i]])));
  }
  assert.ok(out.size, `нет таблицы «${head}»`);
  return out;
}
/** Строки документа против таблицы данных: имена должны совпасть все до одного. */
function match(text: string, head: string, table: keyof typeof tables, each: (id: string, row: Record<string, string>) => void, names: Record<string, string> = {}): void {
  const byName = new Map(Object.values(data[table] as Record<string, { id: string; name: string }>).map((r) => [names[r.id] ?? r.name, r.id]));
  const found = rows(text, head);
  assert.deepEqual([...found.keys()].sort(), [...byName.keys()].sort(), `${table}: имена`);
  for (const [name, row] of found) each(byName.get(name)!, row);
}
/** Кусок документа от from до to (без него). */
function part(text: string, from: string, to = '\n'): string {
  const a = text.indexOf(from);
  assert.ok(a >= 0, `нет «${from}»`);
  const b = text.indexOf(to, a + from.length);
  return text.slice(a + from.length, b < 0 ? undefined : b);
}
const idOf = (table: keyof typeof tables, name: string): string => {
  const row = Object.values(data[table] as Record<string, { id: string; name: string }>).find((r) => r.name === name);
  assert.ok(row, `${table}: нет «${name}»`);
  return row.id;
};
const TAU = 2 * Math.PI, deg = (v: number): number => (v * Math.PI) / 180;
const FROM: Record<string, string> = { '': 'dusk', Н: 'night', Т: 'dark', Сумерки: 'dusk', Ночь: 'night', Тьма: 'dark' };

// ───────────── ITEMS

test('ITEMS: ближний бой', () => {
  const special: Record<string, string> = { sword: 'walk -', daggers: 'walk bonus', hammer: '/melee/hammer/hits/2/reach', spear: '', scythe: 'bonus', axe: 'steady from bonus', censer: 'now smolder time', gloves: 'walk /HERO/comboReset' };
  match(part(ITEMS, '## Ближний бой', '## Дальний бой'), 'Семейство', 'melee', (id, row) => {
    const times = row['Время ударов, с'].replace(/([\d,]+) ×(\d+)/, (_m, v: string, n: string) => Array(Number(n)).fill(v).join(' '));
    const damage = numbers(row['Урон серии']).flat(), time = numbers(times).flat(), [reach, arc] = numbers(row['Длина, сектор']).flat();
    assert.equal(data.melee[id].hits.length, damage.length, id);
    damage.forEach((d, i) => {
      const last = i === damage.length - 1;
      is(`melee/${id}/hits/${i}`, { damage: d, time: time[i], shape: last && (id === 'hammer' || id === 'censer') ? 'circle' : 'sector' });
      if (!(id === 'hammer' && last)) is(`melee/${id}/hits/${i}/reach`, reach);
      if (id !== 'censer' || last) is(`melee/${id}/hits/${i}/arc`, id === 'sword' && last ? arc * 1.3 : id === 'hammer' && last ? TAU : arc);
    });
    read(`melee/${id}/numbers`, row['Особенность семейства'], special[id].replace('walk', `/melee/${id}/walk`));
    is(`melee/${id}`, { touch: numbers(part(ITEMS, 'Касание примерно на'))[0][0] });
    if (!special[id].includes('walk')) is(`melee/${id}/walk`, id === 'axe' ? 0 : 0.4);
  });
});

test('ITEMS: дальний бой', () => {
  const none = { drawnDamage: 0, drawTime: 0, burst: 1, spread: 0, spreadMoving: 0, area: 0 };
  const spec: Record<string, { cols: [string, string, string, string, string, string]; rest: Want }> = {
    bow: { cols: ['damage drawnDamage', 'time drawTime', 'ammo', 'ammoPerSwing', 'speed range', ''], rest: { mode: 'draw', burst: 1, spread: 0, spreadMoving: 0, area: 0, numbers: { targets: 2 } } },
    crossbow: { cols: ['damage burst', 'time', 'ammo', 'ammoPerSwing', 'speed range spread spreadMoving', 'numbers/targets numbers/share numbers/splash'], rest: { mode: 'burst', drawnDamage: 0, drawTime: 0, area: 0 } },
    sling: { cols: ['damage area', 'time', 'ammo', 'ammoPerSwing', 'numbers/flight range', 'numbers/core numbers/edge'], rest: { ...none, area: 2.2, mode: 'lob', speed: 0 } },
    // 5 тиков в секунду.
    wand: { cols: ['damage -', '', 'ammo', 'ammoPerSwing', 'range', 'numbers/chain numbers/share'], rest: { ...none, mode: 'beam', time: 1 / 5, speed: 0 } },
    disc: { cols: ['damage damage', 'time', 'ammo', '', 'speed range', 'numbers/seek'], rest: { ...none, mode: 'disc', ammoPerSwing: 0, numbers: { bounce: 1 } } },
  };
  // Таблица дальнего боя в своём разделе: у ближнего тот же первый столбец.
  match(part(ITEMS, '## Дальний бой', '## Броня'), 'Семейство', 'ranged', (id, row) => {
    ['Урон', 'Темп', 'Запас', 'Возврат за взмах', 'Скорость, дальность', 'Особенность'].forEach((col, i) => read(`ranged/${id}`, row[col], spec[id].cols[i]));
    is(`ranged/${id}`, spec[id].rest);
  });
  assert.match(rows(part(ITEMS, '## Дальний бой', '## Броня'), 'Семейство').get('Жезл искр')!['Урон'], /5 тиков в секунду/);
  read('AMMO', part(ITEMS, 'сам по одному заряду за', '.'), 'refill');
  read('AMMO', part(ITEMS, 'отскоками не больше'), 'maxShare');
});

test('ITEMS: броня', () => {
  const spec: Record<string, string> = { cloak: 'flashGain', jacket: '', shell: '', chain: 'radius cooldown', hunter: 'ammo', herbalist: 'potion', miner: 'areaTaken', mantle: 'artifactRate' };
  match(ITEMS, 'Комплект', 'armor', (id, row) => {
    read(`armor/${id}`, row['Здоровье'], 'health');
    read(`armor/${id}`, row['Бег'], 'move', true);
    read(`armor/${id}/numbers`, row['Свойство'], spec[id]);
  });
  is('armor/jacket/numbers/dodges', 1);
  is('armor/shell/numbers/steady', 1);
});

const FAMILY: Record<string, string> = {
  молот: 'hammer', меч: 'sword', кинжалы: 'daggers', копьё: 'spear', коса: 'scythe', топор: 'axe', кадило: 'censer', перчатки: 'gloves', лук: 'bow', арбалет: 'crossbow', праща: 'sling', жезл: 'wand', диски: 'disc',
  плащ: 'cloak', стёганка: 'jacket', панцирь: 'shell', кольчуга: 'chain', куртка: 'hunter', 'роба травника': 'herbalist', шахтёрская: 'miner', мантия: 'mantle',
};
test('ITEMS: легендарные вещи', () => {
  const spec: Record<string, string> = {
    forge: 'radius time', 'deep-breath': 'hold radius damage', dawn: 'reach share', debt: 'mul window', whisper: 'every share window radius', wasp: 'stacks damage', needle: 'reach', hitch: 'pin share',
    harvest: 'radius', 'moon-sickle': 'speed max', woodcutter: 'damage max', 'two-smokes': 'delay share', 'easter-smoke': 'time weaken', constellation: 'time share every', 'ember-fists': 'time', thunderclap: 'radius cooldown',
    fan: 'from arrows share damage', thread: 'share time', clockmaker: '', 'nail-puller': 'share', pumpkin: 'count share', firefly: 'time', wick: 'time', 'north-wire': 'hold targets', 'moon-pair': 'time', 'galka-boomerang': 'damage max',
    'first-fire': 'time heal', 'ignat-cloak': '', draft: 'time', 'blank-letter': 'wait move|damage', 'stone-word': 'wait taken', 'beacon-door': 'cooldown - safe', 'evening-bell': 'cooldown', 'third-blow': 'share',
    'wolf-shadow': 'damage', 'good-hunt': 'ammo', 'mint-wind': '', 'tea-for-two': 'shield time', 'last-lamp': 'below radius weaken', bedrock: 'health max', 'short-circuit': 'targets damage', 'fox-stars': 'window cooldown',
  };
  match(ITEMS, 'Вещь', 'legends', (id, row) => {
    read(`legends/${id}/numbers`, row['Особое свойство'], spec[id]);
    is(`legends/${id}`, { family: FAMILY[row['Семейство'] ?? row['Комплект']], difficulty: FROM[row['Когда']] });
  });
  // Словами: третья очередь, два заряда (один сверх обычного), каждый третий, третий артефакт.
  is('legends/clockmaker/numbers/every', 3);
  is('legends/ignat-cloak/numbers/charges', 1);
  is('legends/third-blow/numbers/every', 3);
  is('legends/fox-stars/numbers/count', 3);
  // Обычное замедление и оглушение из GAME.
  for (const id of ['evening-bell', 'mint-wind']) is(`legends/${id}/numbers/slow`, 0.3);
  is('legends/thunderclap/numbers/stun', 1);
});

test('ITEMS: артефакты, чары, линзы; GAME: зелья', () => {
  const artifacts: Record<string, string> = {
    top: 'reach time radius', bell: 'stacks radius', fireflies: 'count damage time', hook: 'reach', 'thunder-jar': 'reach damage targets falloff', tar: 'reach radius time burn damage', 'owl-feather': 'time move', mirror: 'time',
    seed: 'distance length thickness time', hourglass: 'time slow boss', 'warm-stone': 'radius time heal', drum: 'time speed', burrow: 'time', 'glow-jar': 'radius time',
  };
  match(ITEMS, 'Артефакт', 'artifacts', (id, row) => {
    read(`artifacts/${id}`, row['Перезарядка'], 'cooldown');
    read(`artifacts/${id}/numbers`, row['Действие'], artifacts[id]);
  });
  is('artifacts/mirror/numbers/melee', 0.5);
  is('artifacts/warm-stone/numbers/reach', 0);
  is('artifacts/tar/numbers/slow', 0.3);

  const charms: Record<string, string> = {
    sharp: 'damage', tempo: 'speed', precise: 'crit', finale: 'damage', coal: 'chance fire', frost: 'chance', venom: 'chance', sweep: 'area damage', 'life-spark': 'heal', execute: 'below damage', opener: 'above damage', 'lantern-steel': 'gain time damage',
    aim: 'damage', stock: 'ammo back', ricochet: 'chance radius share', pierce: 'targets share', fuel: 'chance fire', 'ice-tip': 'chance', farsight: 'from damage', 'quick-hands': 'speed', mark: 'chance',
    tough: 'health', temper: 'taken', 'light-step': 'move', nimble: 'rate', 'second-wind': 'regen spark', thorns: 'share', mastery: 'rate', bounty: 'embers', calm: 'time',
  };
  match(ITEMS, 'Чара', 'charms', (id, row) => read(`charms/${id}/levels`, row['Ступени 1 / 2 / 3'], charms[id]));
  for (const [slot, from, to] of [['melee', '**Ближний бой (12)**', '**Дальний'], ['ranged', '**Дальний бой (9)**', '**Броня'], ['armor', '**Броня (9)**', '## Линзы']]) {
    for (const name of rows(part(ITEMS, from, to), 'Чара').keys()) assert.equal(data.charms[idOf('charms', name)].slot, slot, name);
  }

  const lenses: Record<string, string> = { plain: 'damage', heat: 'damage numbers/time', tide: 'damage push numbers/time', prism: 'numbers/rays damage numbers/width', rime: 'damage numbers/stacks', sunrise: 'damage numbers/time numbers/heal' };
  match(ITEMS, 'Линза', 'lenses', (id, row) => {
    read(`lenses/${id}`, row['Вспышка'], lenses[id]);
    is(`lenses/${id}/boss`, row['Босс'] ? idOf('bosses', row['Босс']) : '');
    if (id !== 'plain' && id !== 'tide') is(`lenses/${id}/push`, 0);
  }, { plain: 'обычная' });
  read('', part(GAME, '- **Вспышка**: круг', ', показывает'), '/FLASH/radius /lenses/plain/damage /lenses/plain/push');
  is('lenses/tide/numbers/slow', 0.3);
  is('lenses/prism/numbers', { bounce: 1, perTarget: 2 });

  read('potions/resin', part(GAME, '- **Зелье**: '), 'heal time numbers/cooldown');
  read('potions/mint-ice', part(GAME, 'Мятный лёд (', ')'), 'heal numbers/immune');
  read('potions/boiler', part(GAME, 'Кипяток (', ')'), 'heal numbers/speedTime numbers/move');
  read('potions/long-tea', part(GAME, 'Долгий чай (', ')'), 'heal time');
  is('potions/long-tea/numbers/breaks', 1);
  for (const id of ['mint-ice', 'boiler']) is(`potions/${id}/time`, 1);
  for (const id of ['mint-ice', 'boiler', 'long-tea']) is(`potions/${id}/numbers/cooldown`, 25);
});

// ───────────── ENEMIES

const WEIGHTS: Record<string, string> = { мелкий: 'small', обычный: 'normal', тяжёлый: 'heavy' };
test('ENEMIES: враги', () => {
  const a = (id: string, field = 'windup'): string => `/attacks/${id}/${field}`;
  const spec: Record<string, string> = {
    shoroh: `${a('shoroh.bite', 'numbers/leap')} ${a('shoroh.bite')} ${a('shoroh.leap', 'warn/r')} ${a('shoroh.leap')} ${a('shoroh.leap', 'damage')}`,
    plevun: `${a('plevun.spit', 'numbers/speed')} ${a('plevun.spit')} near far ${a('plevun.fan', 'numbers/shots')} ${a('plevun.fan', 'numbers/spread')} ${a('plevun.fan', 'numbers/speed')} ${a('plevun.fan')} ${a('plevun.fan', 'damage')} ${a('plevun.shove')} ${a('plevun.shove', 'damage')} ${a('plevun.shove', 'numbers/back')}`,
    schitnik: `${a('schitnik.push', 'warn/arc')} ${a('schitnik.push')} ${a('schitnik.rush', 'warn/len')} ${a('schitnik.rush')} ${a('schitnik.rush', 'damage')} guard hold -`,
    svechkoduv: `every heal|shield elite ${a('svechkoduv.thread')} ${a('svechkoduv.gust', 'warn/arc')} ${a('svechkoduv.gust')}`,
    kustar: `reach|${a('kustar.lunge', 'warn/len')} ${a('kustar.lunge')} ${a('kustar.spin', 'warn/r')} ${a('kustar.spin')} ${a('kustar.spin', 'damage')}`,
    rogach: `${a('rogach.charge', 'warn/len')} ${a('rogach.charge')} wallStun ${a('rogach.gore', 'warn/arc')} ${a('rogach.gore')} ${a('rogach.gore', 'damage')} ${a('rogach.stomp', 'warn/r')} ${a('rogach.stomp')} ${a('rogach.stomp', 'damage')} ${a('rogach.stomp', 'numbers/stones')}`,
    sporovik: `${a('sporovik.cloud', 'warn/r')} ${a('sporovik.cloud')}`,
    utopets: `${a('utopets.grab', 'warn/len')} ${a('utopets.grab')} hold|${a('utopets.grab', 'numbers/hold')} ${a('utopets.wave', 'warn/arc')} ${a('utopets.wave')} ${a('utopets.wave', 'damage')}`,
    golovastik: `swarm ${a('golovastik.leap')}`,
    gnilushka: `${a('gnilushka.puddle', 'warn/r')} ${a('gnilushka.puddle', 'numbers/time')} ${a('gnilushka.puddle')} ${a('gnilushka.slap', 'warn/r')} ${a('gnilushka.slap')} ${a('gnilushka.slap', 'damage')}`,
    oskolok: `${a('oskolok.lunge')} shardHp ${a('oskolok.fan', 'numbers/shots')} ${a('oskolok.fan', 'numbers/spread')} ${a('oskolok.fan', 'numbers/speed')} ${a('oskolok.fan')} ${a('oskolok.fan', 'damage')}`,
    kamenschik: `${a('kamenschik.slam', 'warn/r')} ${a('kamenschik.slam')} ${a('kamenschik.throw', 'warn/r')} ${a('kamenschik.throw')} ${a('kamenschik.throw', 'damage')} ${a('kamenschik.sweep', 'warn/arc')} ${a('kamenschik.sweep')} ${a('kamenschik.sweep', 'damage')}`,
    letuchka: a('letuchka.dive'),
    snezhnik: a('snezhnik.ball'),
    ledorub: `${a('ledorub.lunge', 'warn/len')}|${a('ledorub.second', 'warn/len')} ${a('ledorub.lunge')} ${a('ledorub.second')} ${a('ledorub.leap', 'warn/r')} ${a('ledorub.leap')} ${a('ledorub.leap', 'damage')}`,
    vyuga: `${a('vyuga.field', 'warn/r')} ${a('vyuga.field', 'numbers/stacks')}|${a('vyuga.field', 'numbers/every')} ${a('vyuga.field', 'numbers/time')} ${a('vyuga.field', 'numbers/rest')} ${a('vyuga.field')} ${a('vyuga.icicles', 'numbers/count')} ${a('vyuga.icicles', 'numbers/r')} ${a('vyuga.icicles')} ${a('vyuga.icicles', 'damage')}`,
    ten: `delay ${a('ten.strike')} ${a('ten.blink', 'warn/len')} ${a('ten.blink')} ${a('ten.blink', 'damage')}`,
    maneken: `view ${a('maneken.slam')} ${a('maneken.spin', 'warn/r')} ${a('maneken.spin')} ${a('maneken.spin', 'damage')}`,
    fonarnik: `${a('fonarnik.snuff')} damage ${a('fonarnik.toss', 'warn/r')} ${a('fonarnik.toss')} ${a('fonarnik.toss', 'damage')}`,
  };
  const worlds: Record<string, string> = { лес: 'forest', топи: 'swamp', штольни: 'mines', перевал: 'pass', город: 'city' };
  match(ENEMIES, 'Враг', 'foes', (id, row) => {
    const damage = numbers(row['Урон'])[0][0];
    is(`foes/${id}`, { hp: numbers(row['Зд.'])[0][0], damage, speed: numbers(row['Скорость'])[0][0], weight: WEIGHTS[row['Вес']], world: row['Мир'] ? worlds[row['Мир']] : 'all' });
    read(`foes/${id}/numbers`, row['Повадка, замах'] ?? `${row['Атака и замах']} ${row['Как бить']}`, spec[id]);
    // Помощь, стенка и гашение не ранят. У удара со своим уроном он назван в строке.
    for (const at of data.foes[id].attacks) if (!spec[id].includes(a(at, 'damage'))) is(`attacks/${at}/damage`, ['svechkoduv.thread', 'snezhnik.wall', 'fonarnik.snuff'].includes(at) ? 0 : damage);
  });
  // Словами: вдвое медленнее, два малых.
  is('foes/golovastik/numbers/land', 0.5);
  is('foes/oskolok/numbers/shards', 2);
  is('attacks/gnilushka.puddle/numbers/puddle', 4);
  // Снаряд отбивается, споры ранят всех.
  is('attacks/plevun.spit/numbers/parry', 1);
  is('attacks/sporovik.cloud/numbers/everyone', 1);
  is('attacks/fonarnik.strike/warn/kind', 'sector');
  for (const at of ['rogach.charge', 'kamenschik.slam', 'maneken.slam', 'maneken.spin']) assert.ok(data.attacks[at].heavy, at);
});

test('ENEMIES: стражи', () => {
  const own: Record<string, [attack: string, spec: string, words?: Want]> = {
    kosolap: ['kosolap.roar', 'numbers/summon windup'],
    matka: ['matka.ring', 'numbers/spores windup'],
    omutnik: ['omutnik.hands', 'windup', { numbers: { hands: 4 } }],
    zvonar: ['zvonar.bell', 'windup', { numbers: { waves: 3 } }],
    prikazchik: ['prikazchik.whistle', 'windup'],
    hor: ['hor.beat', 'windup', { numbers: { hits: 3 } }],
    konduktor: ['konduktor.run', 'windup', { numbers: { runs: 3 }, warn: { len: 20 } }],
    lavinschik: ['lavinschik.ball', 'windup', { warn: { len: 20 } }],
    dvornik: ['dvornik.sweep', 'warn/arc windup'],
    bliznetsy: ['bliznetsy.pincer', 'windup'],
  };
  const base: Record<string, string> = { 'один Споровик втрое крупнее; облако выпускает, не погибая': 'Споровик', 'три Осколка': 'Осколок', 'два Манекена': 'Манекен' };
  const hp = numbers(part(ENEMIES, '## Стражи\n\nЗдоровье', ','))[0][0];
  match(ENEMIES, 'Страж', 'guards', (id, row) => {
    is(`guards/${id}`, { hp, base: idOf('foes', base[row['Основа']] ?? row['Основа']) });
    read(`attacks/${own[id][0]}`, row['Своя атака'], own[id][1]);
    is(`attacks/${own[id][0]}`, own[id][2] ?? {});
    is(`attacks/${own[id][0]}/damage`, id === 'kosolap' ? 0 : id === 'zvonar' ? 10 : 22);
  });
  is('guards/matka/numbers/scale', 3);
  is('guards/hor/numbers/bodies', 3);
  is('guards/bliznetsy/numbers', { bodies: 2, view: deg(100) });
  // То же, что у основы.
  is('guards/kosolap/numbers/wallStun', 2.5);
  is('guards/zvonar/numbers/guard', 0.8);
  read('', part(ENEMIES, 'арена ', ' и одна своя'), '/LEVEL/arena /attacks/guard.swing/warn/arc /attacks/guard.swing/windup /attacks/guard.swing/damage');
});

test('ENEMIES: элитные', () => {
  const spec: Record<string, string> = { fast: 'rate', 'fire-trail': 'time', 'light-shield': 'shield every', twin: 'share', thrower: 'every radius damage windup', leader: 'damage', vampire: 'heal', icy: 'radius windup', teleport: 'every windup', magnet: 'every time windup', mirror: 'time damage', 'last-breath': 'time' };
  match(part(ENEMIES, '## Элитные', '## Стражи'), 'Свойство', 'elites', (id, row) => {
    read(`elites/${id}/numbers`, row['Что делает'], spec[id]);
    is(`elites/${id}/from`, FROM[row['С какой сложности']]);
    assert.equal(data.elites[id].bossAllowed, !['twin', 'icy', 'teleport', 'last-breath'].includes(id), id);
  });
  is('elites/twin/numbers/at', 0.5);
  is('elites/fire-trail/numbers/damage', 4);
  read('elites', part(ENEMIES, '**У стража и босса**', ', свойства'), 'light-shield/numbers/bossShield light-shield/numbers/bossEvery vampire/numbers/bossHeal');
  const pairs = part(ENEMIES, 'Несовместимы: ', '.').split(', ').map((p) => p.split(' + ').map((n) => idOf('elites', n === 'Щит' ? 'Щит светом' : n)).sort().join(' '));
  assert.deepEqual(Object.values(data.elites).flatMap((e) => e.forbids.map((f) => [e.id, f].sort().join(' '))).sort(), [...pairs, ...pairs].sort());
});

// ───────────── WORLDS

test('WORLDS: боссы', () => {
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
      assert.ok(m, `${id}: фаза ${i + 1}`);
      if (i < 2) is(`bosses/${id}/phases/${i}`, Number(m[2]) / 100);
      read(`bosses/${id}`, m[3], spec);
    });
  }
  read('bosses/owl', part(part(WORLDS, '**Ледяная Сова.**', '\n## '), '*Тьма:*'), 'numbers/brazierDark');
  // Словами.
  is('bosses/stump/numbers', { trunks: 4, sprout: 2 });
  is('attacks/stump.ring/numbers', { gaps: 2, repeat: 3 });
  is('attacks/toad.jump/numbers', { repeat: 3, wave: 14 });
  is('bosses/toad/numbers/shrink', 0.25);
  is('bosses/drill/numbers', { bells: 4, bellUses: 2 });
  is('bosses/owl/numbers/braziers', 3);
  is('attacks/owl.cross/numbers/repeat', 3);
  is('bosses/snuffer/numbers', { lamps: 8 });
  is('attacks/toad.spit/numbers/puddle', 4);

  const [hp, light, heavy] = numbers(part(BALANCE, 'База босса:', '.')).flat();
  // Прыжок, рывок, пике, круг и кулак бьют тяжело; лужи, вдох и гашение сами не ранят.
  const strong = ['stump.fist', 'stump.roll', 'toad.jump', 'drill.surface', 'drill.rush', 'owl.dive', 'owl.cross', 'snuffer.jump', 'snuffer.burrow', 'snuffer.dive'], quiet = ['toad.spit', 'toad.inhale', 'snuffer.snuff'];
  for (const b of Object.values(data.bosses)) {
    is(`bosses/${b.id}`, { hp: b.id === 'drill' ? numbers(part(BALANCE, 'У Слепого Бура здоровье', '.')).flat()[0] : hp, light, heavy });
    for (const at of b.attacks) {
      is(`attacks/${at}/damage`, strong.includes(at) ? heavy : quiet.includes(at) ? 0 : light);
      assert.equal(data.attacks[at].heavy, strong.includes(at), at);
    }
  }
  // Линии через всю арену.
  for (const at of ['stump.roll', 'drill.rush', 'owl.dive', 'owl.cross']) is(`attacks/${at}/warn/len`, data.bosses[at.split('.')[0]].arena);
  // Гасильщик повторяет чужие атаки один в один.
  for (const [mine, from] of [['roots', 'stump.roots'], ['jump', 'toad.jump'], ['burrow', 'drill.surface'], ['dive', 'owl.dive']]) {
    const a = data.attacks[`snuffer.${mine}`], b = data.attacks[from];
    is(`attacks/snuffer.${mine}`, { windup: b.windup, warn: b.warn as Want });
    for (const [k, v] of Object.entries(a.numbers)) { assert.equal(v, b.numbers[k], `${mine}.${k}`); seen.add(`attacks/snuffer.${mine}/numbers/${k}`); }
  }
});

test('WORLDS: уровни и миры', () => {
  const levels = rows(WORLDS, 'Уровень');
  assert.equal(levels.size, 15);
  const list = (from: string): number[] => numbers(part(BALANCE, from, '.\n')).flat();
  const dusk = list('- Сумерки: '), [from, to, step] = list('- Ночь: '), dark = numbers(part(BALANCE, ' Тьма: от')).flat();
  assert.equal(from + 14 * step, to);
  assert.equal(dark[0] + 14 * dark[2], dark[1]);
  let n = 0;
  for (const [name, row] of levels) {
    const [id, title] = [name.slice(0, 3), name.slice(4)], l = data.levels[id];
    assert.equal(l?.name, title);
    is(`levels/${id}`, { number: n, power: { dusk: dusk[n], night: from + step * n, dark: dark[0] + dark[2] * n } });
    assert.equal(numbers(row['С'])[0][0], dusk[n]);
    if (row['Страж'] === 'босс') assert.ok(l.boss, id); else is(`levels/${id}/guard`, idOf('guards', row['Страж']));
    n++;
  }
  const special = (id: string): string => [...levels].find(([name]) => name.startsWith(id))![1]['Уникальное'];
  read('levels/2-1/numbers', special('2-1'), 'time');
  read('levels/3-1/numbers', special('3-1'), 'stops -');
  read('levels/3-2/numbers', special('3-2'), 'notes');
  read('levels/4-2/numbers', special('4-2'), 'time');
  read('levels/4-3/numbers', special('4-3'), 'mirrors');
  is('levels/1-3/numbers', { fires: 6, need: 4 });
  assert.match(STORY, /ближе 16 м от старта нет никого/);
  is('levels/1-1/numbers', { quiet: 16 });
  is('levels/2-2/numbers/bells', 3);
  assert.match(WORLDS, /плот, клеть и лавина вдвое короче/);
  for (const id of ['2-1', '3-1', '4-2']) is(`levels/${id}/numbers/repeat`, 0.5);

  const mechanics = (n: number): string => part(part(WORLDS, `\n## ${n}. `, '\n## '), '**Механика:**');
  read('worlds/swamp/numbers', mechanics(2), 'shallowSlow gasRadius');
  read('worlds/mines/numbers', mechanics(3), 'sight crystalTime cartFoe cartElite cartBig cartHero');
  read('worlds/pass/numbers', mechanics(4), 'gustFrom gustTo gustTime wind brazierFire');
  read('worlds/city/numbers', mechanics(5), 'shadowDelay shadowDamage shadowEvery windowWeaken hold windowTime');
  read('', part(WORLDS, '- **Урон атак**', 'метель'), '- - - - - /COMBAT/puddle|/elites/fire-trail/numbers/damage /worlds/swamp/numbers/gasDamage|/worlds/mines/numbers/rockDamage');
  read('LEVEL', part(WORLDS, '- На уровне', '(точка'), 'pieces/0 pieces/1 secrets/0 secrets/1 chests/0 chests/1 rests/0 rests/1');
  read('LEVEL', part(WORLDS, '- Врагов на Сумерках'), 'foes/small foes/normal foes/heavy /DIFFICULTY/dusk/elites/0 /DIFFICULTY/dusk/elites/1 /FOES/alive');
  read('LEVEL', part(WORLDS, 'Бой в ', 'боя'), 'fight/0 fight/1 waves/0 waves/1');
  read('LEVEL', part(WORLDS, 'ширина прохода от', ','), 'passage');
  read('', part(WORLDS, 'Вода, пропасть и лава не убивают:'), '/HERO/fallDamage /COMBAT/fall/normal|/COMBAT/fall/heavy /COMBAT/fall/elite');
  read('FOES', part(WORLDS, 'Призванных одновременно не больше', '.'), 'summoned');
});

// ───────────── GAME и BALANCE

test('GAME: состояния и условия', () => {
  const spec: Record<string, string> = { fire: 'power time', cold: 'power max /statuses/frozen/time time /statuses/chill-immune/time', poison: 'power time max', stun: 'time numbers/window', slow: 'power', light: 'power time' };
  for (const [name, row] of rows(GAME, 'Состояние')) { const id = idOf('statuses', name); read(`statuses/${id}`, `${row['Что делает']} ${row['Предел']}`, spec[id]); }
  for (const id of ['fire', 'frozen', 'chill-immune', 'stun', 'slow', 'light', 'smolder']) is(`statuses/${id}/max`, 1);
  for (const id of ['frozen', 'chill-immune', 'stun']) is(`statuses/${id}/power`, 0);
  is('statuses/stun/numbers/half', 0.5);
  is('statuses/smolder', { time: 3, power: 0.4 });
  read('', part(GAME, 'На герое: ', ' на то же время'), '/statuses/frozen/heroTime /BIG_SLOW');
  for (const id of ['fire', 'cold', 'poison', 'slow', 'chill-immune'] as const) is(`statuses/${id}/heroTime`, data.statuses[id].time);
  is('statuses/stun/heroTime', 0);

  const conditions: Record<string, string> = { draught: '', crowd: 'count health', iron: '', fog: 'sight shoot', 'black-ice': 'time usual', hotheads: 'delay radius damage', hunger: 'spark /HERO/spark/chance', echo: 'delay', nomads: '', 'long-night': 'from to time', swap: '', silence: 'windup' };
  match(GAME, 'Условие', 'conditions', (id, row) => read(`conditions/${id}/numbers`, row['Что делает'], conditions[id]));
  is('conditions/draught/numbers/flashGain', 0.5);
  is('conditions/iron/numbers/shields', 2);
  is('conditions/hunger/numbers/potions', 1);
  is('conditions/echo/numbers/every', 3);
  is('conditions/nomads/numbers/elites', 2);
  const pairs = Object.values(data.conditions).flatMap((c) => c.forbids.map((f) => [c.id, f].sort().join(' ')));
  assert.deepEqual([...new Set(pairs)].sort(), ['fog long-night', 'fog silence', 'long-night silence']);
});

/** Числа ниже выписаны из GAME, BALANCE и ENEMIES руками. */
test('GAME: герой, сложности, Бездна, испытания, лавка', () => {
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
  is('FOES/boss', { darkRest: 1 - numbers(part(GAME, 'передышки на', 'короче'))[0][0], reviveHeal: 0.15 });
  is('LEVEL', { beaconWalk: 60, warmTime: 4, beaconSafe: 3, farewell: { guard: 2.5, boss: 5.2, snuffer: 0 } });
  is('ABYSS/climb', { first: 50, step: 4, until: 19, then: 0.4 });
  is('EARLY', { '1-2': 0.9, '1-3': 0.75 });
  is('FIRST_RUN', { alive: 5, few: 3, lessons: 3, damage: 0.6 });
  is('START', { power: 1, gear: { melee: 'sword', ranged: 'bow', armor: 'cloak' }, potion: 'resin', lens: 'plain', firstChest: { slot: 'melee', family: 'hammer', rarity: 'rare', power: 3 } });
  is('STORAGE', { bag: 60, chest: 120, wagon: 20 });
  is('SHOP', { items: 3, artifacts: 1, power: [-1, 3], rare: 0.4, refreshes: 1 });
  is('ABYSS', { restEvery: 3, share: 1 / 3, elites: 2, risk: 0.25, riskMax: 1, loss: 0.75, bossEvery: 10, bossTraits: 1, shadowFloor: 50, shadowTraits: 2, pieces: [3, 5], checkpoint: 10, conditionEvery: 5, conditionFrom: 6, conditionMax: 3, lootCap: [60, 95], opens: [11, 21] });
  read('ABYSS/lootCap', part(GAME, 'Сила находок в Бездне', 'после Тьмы'), '0 1');
  is('TRIALS', { power: [-5, 0, 5], conditions: [1, 2, 3], resetHours: 20, choice: 3, decorInstead: 2000 });
  assert.deepEqual(R.ARTIFACT_GIFTS, { '1-1': 'top', '1-3': 'bell', '2-1': 'thunder-jar' });
});

test('GAME: достижения, украшения, ход кампании', () => {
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
  // Крайние цены из BALANCE, остальные между ними.
  is('decor', { flags: { price: 0 }, bench: { price: 0 }, flowerbed: { price: 500 }, garland: { price: 8000 }, pond: { price: 12000 }, fountain: { price: 18000 }, statue: { price: 25000 } });
  for (const d of Object.values(data.decor)) assert.ok(d.price === 0 || (d.price >= 500 && d.price <= 25000), d.id);

  const doc = [...rows(GAME, 'После').keys()].map((k) => (/\((\d-\d)\)/.exec(k)?.[1] ?? '5-3') + (k.endsWith('на Ночи') ? ' night' : ' dusk'));
  assert.deepEqual(data.unlocks.map((u) => `${u.level} ${u.difficulty}`), doc);
  const lens = data.unlocks.flatMap((u) => u.gives.filter((g) => g.startsWith('lens:')).map((g) => [u.level, g.slice(5)]));
  assert.deepEqual(lens, Object.values(data.bosses).map((b) => [b.level, b.lens]));
});

test('ENEMIES и BALANCE: поведение, потолки, лут', () => {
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
  read('WEIGHT', part(BALANCE, '**Вес врага**', '. С боссом'), 'small normal heavy elite guard boss /FULL_WEIGHT');
  read('', part(BALANCE, '- Разбор: ', 'вложенного'), '/SCRAP/common /SCRAP/rare /SCRAP/legendary - /REFUND');
  read('', part(BALANCE, '- Улучшать не больше', '.'), '/MAX_UPGRADES');
  is('INCOME', { foes: 0.45, chests: 0.2, scrap: 0.25, beacon: 0.1 });
  const night = numbers(part(BALANCE, '**На Ночи и Тьме** сундуки дают', '.')).map(([v]) => v);
  for (const [i, want] of [F.NIGHT_INCOME.chests, F.NIGHT_INCOME.beacon].entries()) assert.ok(Math.abs(night[i] - want) < 1e-9, `доли Ночи: ${night[i]} и ${want}`);
  assert.deepEqual(F.FADE, { from: 45, least: 0.5 });
});

test('BALANCE: формулы и цены', () => {
  const eq = (got: number, want: number, what: string): void => assert.ok(Math.abs(got / want - 1) < 1e-9, `${what}: ${got}, нужно ${want}`);
  eq(F.growth(20), 2, 'рост');
  eq(F.growth(10), Math.SQRT2, 'рост');
  // Ожидаемый уровень 13: 12 очков из 54.
  eq(F.expectedLevel(23), 13, 'уровень');
  eq(F.charmFactor(23), 1 + (0.45 * 12) / 54, 'чары');
  eq(F.foeHealth(23), 2 ** 1.15 * 1.1, 'здоровье врага');
  eq(F.foeDamage(23), 2 ** 1.15 * (1 + (0.12 * 12) / 54), 'урон врага');
  eq(F.charmFactor(200), 1.45, 'чары, предел');
  assert.equal(F.expectedLevel(200), 60);
  assert.equal(F.expectedLevel(0), 1);
  assert.equal(F.charmFactor(0), 1);
  eq(F.xpToNext(1), 100, 'опыт');
  eq(F.xpToNext(3), 134.56, 'опыт');
  eq(F.xpPerRun(1), 140, 'опыт вылазки');
  assert.equal(F.xpPerWeight(20, 29.5), F.xpPerWeight(20));
  eq(F.xpPerWeight(20, 30), F.xpPerWeight(20) / 4, 'четверть');
  eq(F.coin(2), 1.0609, 'цены');
  eq(F.incomePerRun(0), 1000, 'доход');
  // Сила 0 даёт чистую базу, 100 ловит рост; цена округляется вверх, разбор вниз.
  for (const [name, f, base] of [['лавка', F.shopCost, 800], ['артефакт', F.artifactCost, 1200], ['обновить', F.refreshCost, 150], ['перековка', F.recutCost, 450], ['переплавка', (p: number) => F.transferCost(0, p), 600], ['улучшение', (p: number) => F.upgradeCost(p, 0), 220]] as const) {
    assert.equal(f(0), base, name);
    assert.equal(f(100), Math.ceil(base * 1.03 ** 100), name);
  }
  assert.equal(F.transferCost(100, 0), F.transferCost(0, 100));
  assert.equal(F.upgradeCost(0, 11), Math.ceil(220 * 1.12 ** 11));
  assert.equal(F.scrapValue({ power: 100, rarity: 'legendary', invested: 1000 }), Math.floor((130 * 1.03 ** 100 + 350) / 2));
  assert.equal(F.scrapValue({ power: 0, rarity: 'common', invested: 0 }), 15);
  assert.equal(F.scrapValue({ power: 50, rarity: 'legendary', invested: 9999, starter: true }), 0, 'стартовая замена');
  assert.equal(F.achievementReward(0), 80);
  assert.deepEqual([1, 2, 3].map(F.charmCost), [1, 3, 6]);
  assert.deepEqual([1, 2, 19, 20, 50].map((f) => Math.round(F.abyssPower(f) * 10) / 10), [50, 54, 122, 122.4, 134.4]);
  assert.deepEqual([8, 9].map(F.abyssRules), ['night', 'dark']);
  assert.deepEqual([5, 6, 10, 11, 15, 16, 90].map(F.abyssConditions), [0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual([45, 45.1, 80, 80.1].map((p) => F.trialRules(p, 'dark')), ['dusk', 'night', 'night', 'dark']);
  assert.equal(F.trialRules(100, 'night'), 'night');
});

test('BALANCE: настоящий вес уровня', () => {
  const { small, normal, heavy } = LEVEL.foes, crowd = small * WEIGHT.small + normal * WEIGHT.normal + heavy * WEIGHT.heavy;
  const weight = (d: 'dusk' | 'night' | 'dark', last: 'guard' | 'boss'): number => crowd + ((DIFFICULTY[d].elites[0] + DIFFICULTY[d].elites[1]) / 2) * WEIGHT.elite + WEIGHT[last];
  assert.deepEqual((['dusk', 'night', 'dark'] as const).flatMap((d) => [weight(d, 'guard'), weight(d, 'boss')]), [303.5, 343.5, 333.5, 373.5, 348.5, 388.5]);
  assert.ok(Math.abs(weight('dusk', 'guard') / FULL_WEIGHT - 1) < 0.03);
  const more = numbers(part(BALANCE, 'тоже больше, до', ','))[0][0];
  assert.equal(Math.round((weight('dark', 'boss') / FULL_WEIGHT - 1) * 100) / 100, more);
});

// ───────────── Служебные

/** Чисел нет в документах: размеры, скорости, хвосты и радиусы выбраны при переносе. Меняются свободно, но новое число должно попасть либо сюда, либо в сверку. */
const OWN = `
attacks/*:tail attacks/*/numbers:from,to foes/*:r guards/*:r bosses/*:r
HERO:light,radius
armor/chain/numbers:push armor/miner/numbers:light
artifacts/burrow/numbers:reach artifacts/fireflies/numbers:radius artifacts/glow-jar/numbers:reach artifacts/hook/numbers:time artifacts/thunder-jar/numbers:radius
attacks/bliznetsy.pincer/warn:r attacks/drill.claws/warn:r attacks/drill.rocks/numbers:radius attacks/drill.rush/numbers:dash attacks/drill.rush/warn:w attacks/dvornik.sweep/numbers:dark
attacks/dvornik.sweep/warn:r attacks/fonarnik.snuff/numbers:reach attacks/fonarnik.strike/warn:arc,r attacks/fonarnik.strike:windup attacks/gnilushka.puddle/numbers:flight
attacks/golovastik.leap/numbers:leap attacks/golovastik.leap/warn:arc,r attacks/guard.swing/warn:r attacks/hor.beat/numbers:gap attacks/hor.beat/warn:r
attacks/kamenschik.slam/numbers:crack,crackWidth attacks/konduktor.run/numbers:dash attacks/konduktor.run/warn:w attacks/kustar.lunge/numbers:dash attacks/kustar.lunge/warn:w
attacks/lavinschik.ball/numbers:speed attacks/lavinschik.ball/warn:w attacks/ledorub.lunge/numbers:dash attacks/ledorub.lunge/warn:w attacks/ledorub.second/numbers:dash,follow
attacks/ledorub.second/warn:w attacks/letuchka.dive/numbers:dash attacks/letuchka.dive/warn:len,w attacks/maneken.slam/warn:arc,r attacks/matka.ring/numbers:distance,radius
attacks/omutnik.hands/numbers:len,width attacks/oskolok.lunge/numbers:dash attacks/oskolok.lunge/warn:len,w attacks/owl.cross/numbers:dash attacks/owl.cross/warn:w
attacks/owl.dive/numbers:dash attacks/owl.dive/warn:w attacks/owl.feathers/numbers:radius,range,speed,spread attacks/owl.wing/warn:r attacks/plevun.spit/numbers:range
attacks/prikazchik.whistle/numbers:speed,width attacks/rogach.charge/numbers:dash attacks/rogach.charge/warn:w attacks/schitnik.push/numbers:push attacks/schitnik.push/warn:r
attacks/shoroh.bite/warn:arc,r attacks/snezhnik.ball/numbers:parry,range,speed,stacks attacks/snezhnik.wall/numbers:every,length,time attacks/snezhnik.wall:windup
attacks/snuffer.bolt/numbers:range,speed attacks/snuffer.combo/warn:arc,r attacks/snuffer.snuff:windup attacks/stump.cones/numbers:range,speed,spread
attacks/stump.ring/numbers:gap,radius,width attacks/stump.roll/numbers:dash attacks/stump.roll/warn:w attacks/stump.roots/numbers:len,spread,width attacks/ten.strike/warn:arc,r
attacks/toad.inhale/numbers:pull,radius attacks/toad.jump/numbers:waveSpeed attacks/toad.spit/numbers:radius,time attacks/toad.tongue/numbers:pull attacks/toad.tongue/warn:w
attacks/utopets.grab/warn:w attacks/zvonar.bell/numbers:gap,radius,speed
attacks/shoroh.leap/numbers:dash,rest attacks/plevun.fan/numbers:parry,range,rest attacks/plevun.shove/numbers:push,rest attacks/plevun.shove/warn:arc,r attacks/schitnik.rush/numbers:dash,push,rest
attacks/schitnik.rush/warn:w attacks/svechkoduv.gust/numbers:near,push,rest attacks/svechkoduv.gust/warn:r attacks/kustar.spin/numbers:rest attacks/rogach.gore/numbers:push,rest attacks/rogach.gore/warn:r
attacks/rogach.stomp/numbers:delay,len,rest,skip,spread,width attacks/utopets.wave/numbers:push,rest attacks/utopets.wave/warn:r attacks/gnilushka.slap/numbers:push,rest
attacks/oskolok.fan/numbers:parry,range,rest,width attacks/kamenschik.throw/numbers:rest attacks/kamenschik.sweep/numbers:push,rest attacks/kamenschik.sweep/warn:r attacks/ledorub.leap/numbers:dash,rest
attacks/vyuga.icicles/numbers:follow,gap,lead,pause,rest attacks/ten.blink/numbers:back,rest,slide attacks/ten.blink/warn:w attacks/maneken.spin/numbers:push,rest attacks/fonarnik.toss/numbers:rest
bosses/owl/numbers:light bosses/snuffer/numbers:light bosses/toad/numbers:summon
decor/birdhouse:price decor/kite:price decor/scarecrow:price decor/snowman:price decor/swing:price
elites/fire-trail/numbers:width elites/icy/numbers:stacks elites/leader/numbers:radius elites/magnet/numbers:pull,radius elites/teleport/numbers:distance
foes/fonarnik/numbers:dark foes/gnilushka/numbers:far,near foes/schitnik/numbers:arc foes/snezhnik/numbers:far,near foes/sporovik/numbers:near foes/svechkoduv/numbers:radius,targets,time
foes/vyuga/numbers:drift
guards/zvonar/numbers:arc
legends/clockmaker/numbers:window legends/constellation/numbers:radius legends/dawn/numbers:speed,width legends/draft/numbers:radius legends/easter-smoke/numbers:radius
legends/evening-bell/numbers:time legends/fan/numbers:spread legends/firefly/numbers:light,radius legends/forge/numbers:damage legends/harvest/numbers:stop,time legends/hitch/numbers:radius
legends/mint-wind/numbers:radius,time legends/moon-pair/numbers:every,radius,share legends/nail-puller/numbers:max,time legends/needle/numbers:speed legends/north-wire/numbers:damage,radius
legends/pumpkin/numbers:distance,radius legends/short-circuit/numbers:radius legends/thread/numbers:radius legends/wick/numbers:damage,width
lenses/prism/numbers:reach
levels/1-2/numbers:heal,push levels/5-2/numbers:close,ten
melee/censer/hits/0:arc melee/censer/hits/1:arc melee/daggers/numbers:backArc melee/scythe/numbers:edge
ranged/crossbow/numbers:gap ranged/disc/numbers:radius ranged/wand/numbers:radius
statuses/light:heroTime statuses/slow:time statuses/smolder:heroTime
`;
test('каждое число сверено с документом или названо служебным', () => {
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
  assert.deepEqual(all.filter((p) => !seen.has(p) && !isOwn(p)), [], 'не сверены и не названы');
  assert.deepEqual([...known].filter((p) => seen.has(p) || !all.includes(p)), [], 'лишние в списке служебных');
});
