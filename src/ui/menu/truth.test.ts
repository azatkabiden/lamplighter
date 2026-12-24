// Правда карты мира: каждый уровень на каждой сложности в начале, середине и конце игры против настоящих игры, добычи и наград.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { go, page, problems, stand } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

interface Row {
  at: string; level: string; way: string; open: boolean; lit: boolean; button: string; off: boolean; state: string; why: string;
  need: string; own: string; word: string; wantNeed: number; wantOwn: number; foe: string; wantFoe: string; finds: string; wantFinds: string; gifts: string[]; wantGifts: string[]; again: boolean;
}
const STAGES: [string, [number, number, number], number][] = [['начало', [1, 0, 0], 3], ['середина', [15, 5, 0], 58], ['конец', [15, 15, 15], 128]];

test('свод: 15 уровней, 3 сложности, начало, середина, конец', { timeout: 100_000 }, async () => {
  await go('state=none');
  const rows = await page.evaluate(async (stages): Promise<Row[]> => {
    const load = (p: string): Promise<any> => import(p), m = (window as any).__menu, out: Row[] = [];
    const [{ createSim, newProfile }, { starter }, { levelRun, levelOpen, due, open }, { openWorldMap }, { data }, { ARTIFACT_GIFTS }, { LATE, newsLine }] = await Promise.all(['/src/sim/sim.ts', '/src/sim/loot/index.ts', '/src/sim/campaign/rules.ts', '/src/ui/menu/world.ts', '/src/data/index.ts', '/src/data/rules.ts', '/src/ui/hud/words.ts'].map(load));
    const profile = (dusk: number, night: number, dark: number): any => { const p = starter(newProfile()); p.beacons = { dusk, night, dark }; for (const id of due(p)) open(p, id); return p; };
    const levels: any[] = (Object.values(data.levels) as any[]).sort((a, b) => a.number - b.number), DIFF = ['dusk', 'night', 'dark'], NAMES = ['Сумерки', 'Ночь', 'Тьма'];
    // Награды: настоящая вылазка, в которой этот маяк загорается впервые.
    const prizes = new Map<string, string[]>();
    for (const [k, d] of DIFF.entries()) for (const l of levels) {
      const p = profile(...([0, 1, 2].map((i) => (i < k ? 15 : i > k ? 0 : l.number)) as [number, number, number])), got: string[] = [];
      const s = createSim(levelRun(l.id, d, 7), p, {}), now = s.w.profile, things = (): any[] => [...now.bag, ...now.wagon], had = new Set([...now.unlocked, ...things().map((it) => it.uid)]);
      s.campaign.beacon();
      // Кто сядет к костру после 5-3, карта заранее не выдаёт.
      for (const id of now.unlocked) if (!had.has(id) && !LATE.includes(id)) got.push(newsLine(id)?.title ?? `молча: ${id}`);
      for (const it of things()) if (!had.has(it.uid)) got.push(d === 'dusk' && it.rarity !== 'common' ? 'Вещь не хуже редкой' : it.rarity === 'legendary' ? 'Легендарная вещь' : `вещь ${it.rarity}`);
      if (d === 'dusk' && ARTIFACT_GIFTS[l.id]) got.push(data.artifacts[ARTIFACT_GIFTS[l.id]].name);
      prizes.set(`${l.id} ${d}`, got.sort());
    }
    for (const [name, lit, own] of stages) {
      const p = profile(...lit);
      for (const uid of Object.values(p.worn)) { const it = p.bag.find((x: any) => x.uid === uid); if (it) it.power = own; }
      const s = createSim({ kind: 'camp', level: 'camp', difficulty: 'dusk', power: 1, seed: 5, conditions: [] }, p, {});
      openWorldMap(s, m.kit);
      const root = [...document.querySelectorAll<HTMLElement>('.screen:not(.leaving)')].at(-1)!, words = (q: string): string => (root.querySelector(q)?.textContent ?? '').replaceAll('\u00a0', ' ').replaceAll('\u2060', '');
      for (const [k, d] of DIFF.entries()) {
        [...root.querySelectorAll<HTMLElement>('.tab')].find((t) => t.textContent!.includes(NAMES[k]))!.click();
        for (const l of levels) {
          const pin = [...root.querySelectorAll<HTMLElement>('.pin')].find((n) => n.textContent === l.id)!;
          pin.focus();
          // Находки: сколько Силы у вещей, которые и правда выпадают здесь со всех врагов.
          let low = Infinity, high = 0;
          for (const rank of ['plain', 'elite', 'guard', 'boss']) for (let i = 0; i < 60; i++) { const v = s.loot.rollItem(l.power[d], rank).power; low = Math.min(low, v); high = Math.max(high, v); }
          const was = levels[p.beacons[d]], shut = d !== 'dusk' && !p.unlocked.includes(`difficulty:${d}`), start = root.querySelector<HTMLButtonElement>('.deeds .main')!, nums = [...root.querySelectorAll('.power b')].map((b) => b.textContent!), rest = words('.rest');
          out.push({
            at: `${name} ${l.id} ${d}`, level: l.id, way: pin.dataset.way!, open: levelOpen(p, l.id, d), lit: l.number < p.beacons[d], button: start.querySelector('.label')?.textContent ?? start.textContent!, off: start.disabled, state: words('.state'),
            why: shut ? `Сначала победи Гасильщика ${d === 'night' ? 'на Сумерках' : 'на Ночи'}` : `Сначала зажги маяк «${was?.name}»`,
            need: nums[0], own: nums[1], word: words('.power .word'), wantNeed: Math.round(l.power[d]), wantOwn: Math.round(s.hero.power()),
            foe: /(Страж|Босс): [^.]+/.exec(rest)?.[0] ?? '', wantFoe: l.boss ? `Босс: ${data.bosses[l.boss].name}` : `Страж: ${data.guards[l.guard].name}`,
            finds: /Находки Силы ([\d–]+)/.exec(rest)?.[1] ?? '', wantFinds: `${low}–${high}`,
            gifts: [...root.querySelectorAll('.gift b')].map((b) => b.textContent!).sort(), wantGifts: prizes.get(`${l.id} ${d}`)!, again: rest.includes('Первые награды уже получены'),
          });
        }
      }
      m.kit.screens.closeAll();
    }
    return out;
  }, STAGES);
  assert.equal(rows.length, 135);
  const wrong: string[] = [], same = (at: string, what: string, a: unknown, b: unknown): void => { if (JSON.stringify(a) !== JSON.stringify(b)) wrong.push(`${at}, ${what}: на карте ${JSON.stringify(a)}, в игре ${JSON.stringify(b)}`); };
  for (const r of rows) {
    const way = !r.open ? 'closed' : r.lit ? 'done' : 'next', gap = r.wantOwn - r.wantNeed;
    same(r.at, 'открыто', r.way, way);
    same(r.at, 'слова', r.state, way === 'closed' ? r.why : way === 'done' ? 'Маяк горит, можно пройти снова' : 'Дорога открыта, маяк ждёт');
    same(r.at, 'кнопка', [r.button.replace(/Ввод|Enter|⏎|↵/, '').trim(), r.off], [way === 'done' ? 'Повторить' : 'В путь', way === 'closed']);
    same(r.at, 'враг', r.foe, r.wantFoe);
    same(r.at, 'Сила', [r.need, r.own], [String(r.wantNeed), String(r.wantOwn)]);
    same(r.at, 'по силам', r.word, gap >= 0 ? 'По силам' : gap <= -8 ? 'Очень тяжело' : 'Будет труднее');
    same(r.at, 'находки', r.finds, r.wantFinds);
    same(r.at, 'награды', r.gifts, way === 'done' ? [] : r.wantGifts);
    same(r.at, 'повтор', r.again, way === 'done');
  }
  assert.deepEqual(wrong, []);
  // Свод видел все случаи, а не один и тот же.
  assert.deepEqual([new Set(rows.map((r) => r.way)).size, new Set(rows.map((r) => r.word)).size, new Set(rows.map((r) => r.wantFoe)).size], [3, 3, 15]);
  assert.deepEqual(problems, []);
});

test('Сила рядом с нужной: слово меняется ровно на границе', async () => {
  await go('state=none');
  const got = await page.evaluate(async () => {
    const { openWorldMap } = await import('/src/ui/menu/world.ts' as string), { LEVELS } = await import('/src/ui/menu/words.ts' as string), m = (window as any).__menu, out: [number, string][] = [];
    for (const more of [-9, -8, -7, -1, 0, 1]) {
      const s = m.stage.world({ kind: 'camp', level: 'camp' }, (p: any) => { p.beacons.dusk = 8; });
      s.hero.power = () => Math.round(LEVELS[8].power.dusk) + more;
      s.w.run.difficulty = 'dusk';
      openWorldMap(s, m.kit);
      const root = [...document.querySelectorAll('.screen:not(.leaving)')].at(-1)!, [need, own] = [...root.querySelectorAll('.power b')].map((b) => Number(b.textContent));
      out.push([own - need, root.querySelector('.power .word')!.textContent!]);
      m.kit.screens.closeAll();
    }
    return out;
  });
  for (const [gap, word] of got) assert.equal(word, gap >= 0 ? 'По силам' : gap <= -8 ? 'Очень тяжело' : 'Будет труднее', String(gap));
  assert.ok(got.some(([g]) => g === -1) && got.some(([g]) => g === 0) && got.some(([g]) => g === -8), JSON.stringify(got));
});

test('карта уровня: стрелка смотрит туда же, куда герой', async () => {
  await go('state=none');
  const got = await page.evaluate(async () => {
    const { openLevelMap } = await import('/src/ui/menu/map.ts' as string), { color } = await import('/src/ui/kit/tokens.ts' as string), m = (window as any).__menu, want = [1, 3, 5].map((i) => parseInt(color.hoodLight.slice(i, i + 2), 16)), out: [number, number, number][] = [];
    for (const face of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7]) {
      const s = m.stage.world({ level: '1-1' });
      m.stage.explore(s, 1);
      s.hero.actor().face = face;
      openLevelMap(s, m.kit);
      const root = [...document.querySelectorAll('.screen:not(.leaving)')].at(-1)!, c = root.querySelector('canvas')!, { data, width } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height), at: [number, number][] = [];
      for (let i = 0; i < data.length; i += 4) if (want.every((v, k) => Math.abs(data[i + k] - v) < 5)) { const x = (i / 4) % width, y = Math.floor(i / 4 / width); at.push([x * Math.cos(face) + y * Math.sin(face), y * Math.cos(face) - x * Math.sin(face)]); }
      const along = at.map((p) => p[0]), a = Math.min(...along), b = Math.max(...along), wide = (from: number, to: number): number => { const q = at.filter((p) => p[0] >= from && p[0] <= to).map((p) => p[1]); return Math.max(...q) - Math.min(...q); };
      out.push([at.length, wide(b - (b - a) / 4, b), wide(a, a + (b - a) / 4)]);
      m.kit.screens.closeAll();
    }
    return out;
  });
  for (const [n, front, back] of got) assert.ok(n > 30 && front < back * 0.7, `спереди остриё, сзади крылья: ${JSON.stringify(got)}`);
});

test('карта уровня закрыта: за размером больше никто не следит', async () => {
  await go('state=none');
  const got = await page.evaluate(async () => {
    const w = window as any, m = w.__menu, { openLevelMap } = await import('/src/ui/menu/map.ts' as string), Real = w.ResizeObserver, live = new Map<object, Element[]>();
    w.ResizeObserver = class extends Real { observe(n: Element): void { live.set(this, [...(live.get(this) ?? []), n]); super.observe(n); } disconnect(): void { live.delete(this); super.disconnect(); } };
    const s = m.stage.world({ level: '1-1' }), count = (): number => [...live.values()].flat().filter((n) => n.tagName === 'CANVAS').length;
    openLevelMap(s, m.kit);
    const open = count();
    m.kit.screens.close('level-map');
    w.ResizeObserver = Real;
    return [open, count()];
  });
  assert.deepEqual(got, [1, 0]);
});
