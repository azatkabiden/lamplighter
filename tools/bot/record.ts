import type { Command, Input } from '../../src/core/commands.ts';
import { BUTTONS } from '../../src/core/types.ts';
import { pack, unpack } from '../../src/app/save/format.ts';
import { readPlan, writePlan } from './scene.ts';
import type { Plan } from './scene.ts';
import { dirOf, DIRS, grains, metres, still } from './words.ts';
import type { Op, Turn } from './words.ts';

/*
 * Запись ввода: первая строка план, дальше сжатый текст из слов через пробел.
 *   C{…} и R — команда и выход с возвратом перед следующим шагом;
 *   12M5A3,-4H1P04 — 12 шагов без перемен (числа по основанию 36), потом шаг: сторона, сдвиг прицела, что держат, что нажали;
 *   S — сменилась доводка; =12 — ещё 12 шагов без перемен в конце.
 */
const n36 = (v: number): string => v.toString(36);

export function makeRecorder() {
  const words: string[] = [];
  let gap = 0, dir = 4, x = 0, z = 0, held = 0, assist = true;
  return {
    add({ ops, input }: Turn): void {
      for (const o of [...ops, ...input.commands.map((c): Op => ({ op: 'command', c }))]) {
        if (gap) { words.push(`=${n36(gap)}`); gap = 0; }
        words.push(o.op === 'reload' ? 'R' : `C${JSON.stringify(o.c).replaceAll(' ', '\\u0020')}`);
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
    text(plan: Plan): string { return `fonar-bot 1 ${writePlan(plan)}\n${pack([...words, `=${n36(gap)}`].join(' '))}`; },
  };
}

export function readRecord(text: string): { plan: Plan; turns: Generator<Turn> } {
  const cut = text.indexOf('\n'), head = text.slice(0, cut).split(' ');
  if (head[0] !== 'fonar-bot' || head[1] !== '1') throw new Error('Это не запись бота');
  return { plan: readPlan(head.slice(2)), turns: turnsOf(unpack(text.slice(cut + 1))) };
}

function* turnsOf(text: string): Generator<Turn> {
  let ops: Op[] = [], dir = 4, x = 0, z = 0, held = 0, assist = true;
  const input = (pressed = ''): Input => {
    const i = still(metres(x), metres(z));
    i.moveX = DIRS[dir].x; i.moveZ = DIRS[dir].z;
    BUTTONS.forEach((b, k) => { i.held[b] = (held & (1 << k)) > 0; });
    i.pressed = [...pressed].map((c) => BUTTONS[Number(c)]);
    i.assist = assist;
    return i;
  };
  const turn = (pressed?: string): Turn => { const t = { ops, input: input(pressed) }; ops = []; return t; };
  for (const word of text.split(' ')) {
    if (word === 'R') { ops.push({ op: 'reload' }); continue; }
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
