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
 * Input record: first line "fonar-bot 2", data and code fingerprints, plan; then compressed text of space-separated words.
 *   C{…}, R, Z, W — command, exit with return, pause, minimized window before the next tick;
 *   #1abc — world fingerprint before the next move: shows where the game diverged from recording;
 *   12M5A3,-4H1P04 — 12 unchanged ticks (base-36 numbers), then a tick: direction, aim shift, held, pressed;
 *   S — aim assist changed; =12 — 12 more unchanged ticks at the end.
 */
const n36 = (v: number): string => v.toString(36);
const LETTER = { reload: 'R', pause: 'Z', hide: 'W' } as const;
/** World fingerprint every this many ticks. */
const EVERY = 600;

/** Quick fingerprint: randomness, hero and everything on the field. Any game divergence soon reaches them. */
export function markOf(s: Sim): number {
  const { tick, nextId, rng, hero: h, profile: p, actors } = s.w;
  return hashText(JSON.stringify([tick, nextId, rng, h.flash, h.ammo, h.dodge.charges, p.embers, p.xp, actors.map((a) => [a.id, a.x, a.z, a.hp])]));
}
let known = '';
/** Game data fingerprint, same in Node and browser. */
export function dataMark(): string {
  fillWorlds();
  return (known ||= n36(hashText(JSON.stringify(data))));
}

export function makeRecorder() {
  const words: string[] = [];
  let gap = 0, dir = 4, x = 0, z = 0, held = 0, assist = true, count = 0;
  return {
    /** s — world before the move: marks come from it. */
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
    /** code — source fingerprint, only Node knows it. */
    text(plan: Plan, code = '-'): string { return `fonar-bot 2 ${dataMark()} ${code || '-'} ${writePlan(plan)}\n${pack([...words, `=${n36(gap)}`].join(' '))}`; },
  };
}

/** changed — what changed since: data, code or ''. */
export function readRecord(text: string, code = '-'): { plan: Plan; turns: Generator<Turn>; changed: string } {
  const cut = text.indexOf('\n'), head = text.slice(0, cut).split(' ');
  if (head[0] !== 'fonar-bot') throw new Error('This is not a bot recording');
  if (head[1] !== '2') throw new Error(`Recording of version ${head[1]}, 2 is needed: repeat the run by the plan`);
  const changed = [head[2] !== dataMark() && 'data', head[3] !== '-' && code !== '-' && head[3] !== code && 'code'].filter((v) => v).join(' and ');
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
    if (!m) throw new Error(`The recording is corrupted: “${word}”`);
    for (let n = parseInt(m[1] || '0', 36); n > 0; n--) yield turn();
    if (word[0] === '=') continue;
    if (m[2]) dir = Number(m[2]);
    if (m[3]) { x += parseInt(m[3], 36); z += parseInt(m[4], 36); }
    if (m[5]) held = parseInt(m[5], 36);
    if (m[7]) assist = !assist;
    yield turn(m[6]);
  }
}
