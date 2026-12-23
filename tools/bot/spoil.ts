// node tools/bot/spoil.ts [--threads 3] [--only 05,17]     порчи sim по одной: сторож обязан поймать каждую
// Каждая порча меняет одно место в своей копии исходников (.cache/bot-spoil-…) и играет, пока сторож не найдёт ошибку. Код 1: порча прошла молча или место в sim сменилось.
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runAll, SLOW } from './run.ts';
import { readPlan } from './scene.ts';

const ROOT = resolve(import.meta.dirname, '../..');
/** Чем играют. Порча начинает со своих прогонов, потом идут остальные. */
const PLANS: Record<string, string> = {
  way: 'scene=1-1 bot=medium seed=501', story: 'scene=campaign bot=medium seed=507 until=4', dark: 'scene=3-3 diff=dark bot=medium seed=504', night: 'scene=2-1 diff=night bot=medium seed=502',
  camp: 'scene=camp bot=hooligan seed=505', mess: 'scene=1-3 bot=hooligan seed=503', chaos: 'scene=4-1 bot=hooligan diff=night seed=509', boss: 'scene=boss.snuffer bot=medium seed=510', final: 'scene=2-3 bot=medium seed=512', wall: 'scene=1-1 bot=medium seed=501 min=8 fault=wall:1 twin=0',
};
/** Имя, файл в src/sim, что, чем, с каких прогонов начать. */
export type Spoil = [name: string, file: string, from: string, to: string, plans?: string];
const HIT = 'let amount = unit * h.mul', RESUME = '  toRest(s, me);\n}\n\nfunction revive';
export const SPOILS: Spoil[] = [
  ['01 один вид врага неуязвим', 'combat/index.ts', 'if (warded || (direct', "if (target.def === 'plevun') { h.cancelled = true; return 0; }\n    if (warded || (direct"],
  ['02 каждый 15-й враг неуязвим', 'combat/index.ts', 'if (warded || (direct', 'if (!hero && target.id % 15 === 0) { h.cancelled = true; return 0; }\n    if (warded || (direct'],
  ['03 ворота боя не открываются', 'level/rooms.ts', 'if (shut && !want) {', 'if (shut && !want && s.w.time < 0) {'],
  ['04 рычаг и трещина не открывают дверь', 'level/furnish.ts', 'for (const id of s.w.mod.level.rooms[p.data.room].doors) s.level.dropWall(id);', '', 'mess,story'],
  ['05 каждая третья находка пропадает при подборе', 'loot/index.ts', "else if (d.kind === 'item') give(s, d.item!);", "else if (d.kind === 'item') { if (d.id % 3) give(s, d.item!); }"],
  ['06 находка удваивается', 'loot/bag.ts', "(room(p, 'bag') ? p.bag : p.wagon).push(item);", "(room(p, 'bag') ? p.bag : p.wagon).push(item); if (item.power % 3 === 0) p.wagon.push({ ...item, uid: item.uid + 'x' });"],
  ['07 покупка удваивается', 'loot/bag.ts', "(room(p, 'bag') ? p.bag : p.chest).push(item);\n  if", "(room(p, 'bag') ? p.bag : p.chest).push(item); p.chest.push({ ...item, uid: item.uid + 'x' });\n  if", 'camp,story'],
  ['08 к каждому доходу молча +1 уголёк', 'loot/smith.ts', 'p.embers += amount;', 'p.embers += amount + (amount > 0 ? 1 : 0);'],
  ['09 угольки с врагов ×10', 'loot/index.ts', 'amount: weight * embersPerWeight(run.power)', 'amount: 10 * weight * embersPerWeight(run.power)'],
  ['10 трата бесплатна', 'loot/smith.ts', 'if (amount > 0) earn(s, -amount, why, 0);', '', 'camp,story'],
  ['11 разбор платит, а вещь остаётся', 'loot/smith.ts', 'for (const list of lists(p)) list.splice(0, list.length, ...list.filter((it) => !gone.includes(it)));', '', 'camp,story'],
  ['12 разбор уносит чужую вещь', 'loot/smith.ts', 'const sum = (items', '{ const at = p.bag.findIndex((it) => !isWorn(p, it)); if (at >= 0) p.bag.splice(at, 1); }\n  const sum = (items', 'camp,story'],
  ['13 урон врагов вдвое', 'combat/damage.ts', HIT, 'let amount = (hero ? 2 : 1) * unit * h.mul'],
  ['14 урон героя вдвое', 'combat/damage.ts', HIT, 'let amount = (hero ? 1 : 2) * unit * h.mul'],
  ['15 враги не ранят героя', 'combat/damage.ts', HIT, 'let amount = (hero ? 0 : 1) * unit * h.mul'],
  ['16 возврат ставит героя за карту', 'hero/life.ts', 's.place(me, at.x, at.z);', 's.place(me, at.x + 300, at.z);', 'dark,chaos'],
  ['17 перекат сквозь стены', 'nav/walk.ts', '(a.id === s.w.hero.id ? slide : tread)(a, dx * (k - before), dz * (k - before));', 'if (a.id === s.w.hero.id) { P.jammed = P.hit = false; a.x += dx * (k - before); a.z += dz * (k - before); } else tread(a, dx * (k - before), dz * (k - before));'],
  ['18 NaN в толчке', 'combat/index.ts', 'target.kx += h.dirX * far * PUSH;', 'target.kx += h.dirX * far * PUSH; if (target.id % 40 === 0) target.kx = NaN;'],
  ['19 NaN в запасе вспышки', 'enchants/lenses.ts', 'h.flash = Math.max(0, h.flash - ctx.cost);', 'h.flash = NaN;'],
  ['20 зелье и вспышка заряжаются один раз', 'sim.ts', '{ w.cooldowns[key] = { from: w.time, ready: w.time + seconds }; }', "{ if (key === 'potion' || key === 'flash') seconds = 1e6; w.cooldowns[key] = { from: w.time, ready: w.time + seconds }; }"],
  ['21 перекаты не возвращаются', 'hero/move.ts', '{ d.charges++; d.refillAt = 0; }', '{}'],
  ['22 загрузка лечит врагов', 'sim.ts', 'w.shots = w.shots.map(', 'for (const a of w.actors) a.hp = a.maxHp;\n  w.shots = w.shots.map('],
  ['23 возврат лечит героя и заряжает вспышку', 'hero/life.ts', RESUME, '  toRest(s, me); me.hp = me.maxHp; s.w.hero.flash = 100;\n}\n\nfunction revive', 'mess,chaos'],
  ['24 возврат теряет артефакты', 'hero/life.ts', RESUME, "  toRest(s, me); s.w.profile.artifacts = []; s.w.profile.artifactSlots = ['', '', ''];\n}\n\nfunction revive", 'camp,mess'],
  ['25 маяк не загорается', 'campaign/index.ts', "&& (e.rank === 'boss' || e.rank === 'guard')) beacon(s);", "&& (e.rank === 'boss' || e.rank === 'guard')) return;"],
  ['26 страж и босс стоят', 'boss/core/fight.ts', 'if (s.ai.target(me)) b.think(', 'if (s.w.time < 0) b.think(', 'boss,final'],
  ['27 страж не появляется', 'level/rooms.ts', "if (r.state !== 'fight' && me.hp > 0 && plan.boss.tags", 'if (s.w.time < 0 && plan.boss.tags'],
  ['28 нет награды за первую победу над боссом', 'campaign/index.ts', 'if (first) prize(s);', '', 'final,dark'],
  ['29 сундуки пустые', 'level/furnish.ts', 'embers(s, p);\n      if (s.map', 'if (s.w.time < 0 && s.map'],
  ['30 нет опыта', 'loot/index.ts', 'p.xp += amount;', ''],
  ['31 погасшие зоны не убираются', 'sim.ts', 'sweep(w.zones, spare.zones);', ''],
  ['32 сработавшие таймеры не убираются', 'sim.ts', 'sweep(w.timers, null);', '', 'boss,chaos'],
  ['33 шаг дольше на 3 мс', 'sim.ts', 'newborn.clear();\n    w.tick++;', 'newborn.clear(); if (w.tick % 5 === 0) { const t = performance.now(); while (performance.now() - t < 15); }\n    w.tick++;'],
  ['34 лечение выше предела', 'combat/heal.ts', 'a.hp = before + amount >= top ? Math.max(before, top) : before + amount;', 'a.hp = before + amount;'],
  ['35 попытки не тратятся', 'hero/life.ts', 'triesLeft: --run.tries', 'triesLeft: run.tries', 'dark,chaos'],
  ['36 улучшение не улучшает', 'loot/smith.ts', '  item.power++;\n', '', 'camp,story'],
  ['37 каждый 200-й удар двойной, счёт вне мира', 'combat/damage.ts', HIT, 'let amount = (((globalThis as unknown as { n: number }).n = ((globalThis as unknown as { n?: number }).n ?? 0) + 1) % 200 === 0 ? 2 : 1) * unit * h.mul'],
  ['38 Math.random в уроне', 'combat/damage.ts', HIT, 'let amount = (0.9 + 0.2 * Math.random()) * unit * h.mul'],
  ['39 закрытая сложность открыта', 'campaign/rules.ts', "return !!def && (difficulty === 'dusk' ||", "return !!def && (def.number >= 0 || difficulty === 'dusk' ||", 'camp'],
  ['40 запас бесконечен', 'ranged/weapon.ts', 'h.ammo -= ctx.amount;', ''],
  ['41 вещь под замком разбирается', 'loot/smith.ts', '!it.locked && !it.temporary && !isWorn', '!it.temporary && !isWorn', 'camp'],
  ['42 враги бьют сквозь стены', 'ai/attack.ts', 'return ![0, k, -k].some(', 'return s.w.time < 0 && ![0, k, -k].some(', 'wall'],
  ['43 враги замирают через минуту', 'ai/brain.ts', 'if (me.dead || me.id === s.w.hero.id) continue;', 'if (me.dead || me.id === s.w.hero.id || s.w.time > 60) continue;'],
  ['44 шаг зависает', 'loot/index.ts', 'p.xp += amount;', 'p.xp += amount; if (p.level === 3) while (true);', 'story'],
  ['45 артефакт готов сразу', 'artifacts/index.ts', '  s.cooldown(key, own);\n', '  s.cooldown(key, 0);\n', 'chaos,mess'],
  ['46 перекат не тратится', 'hero/move.ts', '  h.dodge.charges--;\n', ''],
  ['47 герой не встаёт', 'hero/life.ts', '} else if (now >= h.reviveAt) {', '} else if (now >= h.reviveAt + 600) {', 'dark,chaos'],
  ['48 враги втрое крепче', 'ai/index.ts', 'hp: foe.hp * foeHealth(power) });', 'hp: 3 * foe.hp * foeHealth(power) });'],
];

/** Играет в копии, пока сторож молчит. */
async function hunt(names: string[]): Promise<void> {
  for (const name of [...new Set([...names, ...Object.keys(PLANS)])]) {
    const [r] = await runAll([readPlan(PLANS[name].split(' '))], 1, () => {}, 20);
    const what = r.found ? `${r.found.kind}, ${name}, шаг ${r.found.step}: ${r.found.what}` : r.ms > SLOW * 2 ? `предупреждение, ${name}: шаг ${r.ms.toFixed(1)} мс` : '';
    if (what) { console.log(what); return; }
  }
  process.exitCode = 2;
}

if (import.meta.main) {
  const args = process.argv.slice(2), opt = (key: string, or: string): string => { const i = args.indexOf(key); return i < 0 ? or : args.splice(i, 2)[1]; };
  const threads = Number(opt('--threads', '3')), only = opt('--only', '').split(',').filter(Boolean), plans = opt('--hunt', '-');
  if (plans !== '-') await hunt(plans.split(',').filter(Boolean));
  else {
    const list = SPOILS.filter(([name]) => !only.length || only.some((o) => name.startsWith(o))), home = join(ROOT, `.cache/bot-spoil-${process.pid}`);
    let at = 0, silent = 0;
    process.on('exit', () => rmSync(home, { recursive: true, force: true }));
    for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143]] as const) process.once(signal, () => process.exit(code));
    await Promise.all(Array.from({ length: Math.min(threads, list.length) }, async (_, k) => {
      const dir = join(home, String(k));
      mkdirSync(dir, { recursive: true });
      for (const f of ['src', 'tools', 'package.json', 'tsconfig.json']) cpSync(join(ROOT, f), join(dir, f), { recursive: true });
      symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
      while (at < list.length) {
        const [name, file, from, to, first = ''] = list[at++], path = join(dir, 'src/sim', file), was = readFileSync(path, 'utf8'), n = was.split(from).length - 1, start = performance.now();
        if (n !== 1) { silent++; console.log(`✗ ${name}: место в ${file} встретилось ${n} раз, поправь порчу`); continue; }
        writeFileSync(path, was.replace(from, () => to));
        const out = await new Promise<string>((ok) => {
          const p = spawn(process.execPath, ['--no-warnings', 'tools/bot/spoil.ts', '--hunt', first], { cwd: dir }), text: string[] = [];
          for (const io of [p.stdout, p.stderr]) io.on('data', (b: Buffer) => text.push(b.toString()));
          p.on('close', (code) => ok(code === 0 ? text.join('').trim() : code === 2 ? '' : `!${text.join('').trim().slice(-300)}`));
        });
        writeFileSync(path, was);
        const bad = !out || out[0] === '!';
        if (bad) silent++;
        console.log(`${bad ? '✗' : '✓'} ${name} (${((performance.now() - start) / 1000).toFixed(0)} с): ${out || 'прошла молча'}`);
      }
    }));
    console.log(`поймано ${list.length - silent} из ${list.length}`);
    process.exitCode = silent ? 1 : 0;
  }
}
