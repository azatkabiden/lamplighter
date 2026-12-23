import type { Sim } from '../../src/core/api.ts';
import type { Command, Input } from '../../src/core/commands.ts';
import { hashText } from '../../src/core/rng.ts';
import { BUTTONS } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { pack, unpack } from '../../src/app/save/format.ts';
import { fillWorlds, readPlan, writePlan } from './scene.ts';
import type { Plan } from './scene.ts';
import { dirOf, DIRS, grains, metres, still } from './words.ts';
import type { Op, Turn } from './words.ts';

/*
 * Запись ввода: первая строка «fonar-bot 2», отпечатки данных и кода, план; дальше сжатый текст из слов через пробел.
 *   C{…}, R, Z, W — команда, выход с возвратом, пауза, свёрнутое окно перед следующим шагом;
 *   #1abc — отпечаток мира перед следующим ходом: по нему видно, где игра пошла не так, как при записи;
 *   12M5A3,-4H1P04 — 12 шагов без перемен (числа по основанию 36), потом шаг: сторона, сдвиг прицела, что держат, что нажали;
 *   S — сменилась доводка; =12 — ещё 12 шагов без перемен в конце.
 */
const n36 = (v: number): string => v.toString(36);
const LETTER = { reload: 'R', pause: 'Z', hide: 'W' } as const;
/** Отпечаток мира раз в столько шагов. */
const EVERY = 600;

/** Быстрый отпечаток: случайность, герой и все на поле. Любое расхождение игры скоро доходит до них. */
export function markOf(s: Sim): number {
  const { tick, nextId, rng, hero: h, profile: p, actors } = s.w;
  return hashText(JSON.stringify([tick, nextId, rng, h.flash, h.ammo, h.dodge.charges, p.embers, p.xp, actors.map((a) => [a.id, a.x, a.z, a.hp])]));
}
let known = '';
/** Отпечаток данных игры, одинаковый в Node и в браузере. */
export function dataMark(): string {
  fillWorlds();
  return (known ||= n36(hashText(JSON.stringify(data))));
}

export function makeRecorder() {
  const words: string[] = [];
  let gap = 0, dir = 4, x = 0, z = 0, held = 0, assist = true, count = 0;
  return {
    /** s — мир перед ходом: из него отметки. */
    add({ ops, input }: Turn, s: Sim | null = null): void {
      if (count++ % EVERY === 0 && s) {
        if (gap) { words.push(`=${n36(gap)}`); gap = 0; }
        words.push(`#${n36(markOf(s))}`);
      }
      for (const o of [...ops, ...input.commands.map((c): Op => ({ op: 'command', c }))]) {
        if (gap) { words.push(`=${n36(gap)}`); gap = 0; }
        words.push(o.op !== 'command' ? LETTER[o.op] : `C${JSON.stringify(o.c).replaceAll(' ', '\\u0020')}`);
      }
      let out = '';
      const d = dirOf(input.moveX, input.moveZ), ax = grains(input.aimX), az = grains(input.aimZ), mask = BUTTONS.reduce((m, b, i) => m + (input.held[b] ? 1 << i : 0), 0);
      if (d !== dir) out += `M${(dir = d)}`;
      if (ax !== x || az !== z) { out += `A${n36(ax - x)},${n36(az - z)}`; x = ax; z = az; }
      if (mask !== held) out += `H${n36((held = mask))}`;
      if (input.pressed.length) out += `P${input.pressed.map((b) => BUTTONS.indexOf(b)).join('')}`;
      if (input.assist !== assist) { out += 'S'; assist = input.assist; }
      if (out) { words.push(`${n36(gap)}${out}`); gap = 0; } else gap++;
    },
    /** code — отпечаток исходников, его знает только Node. */
    text(plan: Plan, code = '-'): string { return `fonar-bot 2 ${dataMark()} ${code || '-'} ${writePlan(plan)}\n${pack([...words, `=${n36(gap)}`].join(' '))}`; },
  };
}

/** changed — что с тех пор изменилось: данные, код или ''. */
export function readRecord(text: string, code = '-'): { plan: Plan; turns: Generator<Turn>; changed: string } {
  const cut = text.indexOf('\n'), head = text.slice(0, cut).split(' ');
  if (head[0] !== 'fonar-bot') throw new Error('Это не запись бота');
  if (head[1] !== '2') throw new Error(`Запись версии ${head[1]}, нужна 2: повтори прогон по плану`);
  const changed = [head[2] !== dataMark() && 'данные', head[3] !== '-' && code !== '-' && head[3] !== code && 'код'].filter((v) => v).join(' и ');
  return { plan: readPlan(head.slice(4)), turns: turnsOf(unpack(text.slice(cut + 1))), changed };
}

function* turnsOf(text: string): Generator<Turn> {
  let ops: Op[] = [], mark: number | undefined, dir = 4, x = 0, z = 0, held = 0, assist = true;
  const input = (pressed = ''): Input => {
    const i = still(metres(x), metres(z));
    i.moveX = DIRS[dir].x; i.moveZ = DIRS[dir].z;
    BUTTONS.forEach((b, k) => { i.held[b] = (held & (1 << k)) > 0; });
    i.pressed = [...pressed].map((c) => BUTTONS[Number(c)]);
    i.assist = assist;
    return i;
  };
  const turn = (pressed?: string): Turn => { const t: Turn = { ops, input: input(pressed) }; if (mark !== undefined) t.mark = mark; ops = []; mark = undefined; return t; };
  for (const word of text.split(' ')) {
    const op = (['reload', 'pause', 'hide'] as const).find((k) => LETTER[k] === word);
    if (op) { ops.push({ op }); continue; }
    if (word[0] === '#') { mark = parseInt(word.slice(1), 36); continue; }
    if (word[0] === 'C') { ops.push({ op: 'command', c: JSON.parse(word.slice(1)) as Command }); continue; }
    const m = /^=?([0-9a-z]*)(?:M(\d))?(?:A(-?[0-9a-z]+),(-?[0-9a-z]+))?(?:H([0-9a-z]+))?(?:P(\d+))?(S)?$/.exec(word);
    if (!m) throw new Error(`Запись испорчена: «${word}»`);
    for (let n = parseInt(m[1] || '0', 36); n > 0; n--) yield turn();
    if (word[0] === '=') continue;
    if (m[2]) dir = Number(m[2]);
    if (m[3]) { x += parseInt(m[3], 36); z += parseInt(m[4], 36); }
    if (m[5]) held = parseInt(m[5], 36);
    if (m[7]) assist = !assist;
    yield turn(m[6]);
  }
}
