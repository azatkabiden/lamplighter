// Combat screen in real Chromium: layout of all states, check against world, marks, map, frame cost.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HERO } from '../../data/rules.ts';
import { states } from '../kit/page/states.ts';
import { flat, go, layout, page, problems, run, stand, text, top } from '../kit/stand.test.ts';

stand('fight');

test('all combat states: nothing sticks out, clipped, covered or smaller than 14', { timeout: 180_000 }, async () => {
  // rest.test.ts checks the rest.
  assert.deepEqual(await layout(states.map((s) => s.id).filter((id) => !/^(pause|results|down)/.test(id))), []);
  assert.deepEqual(problems, []);
});

test('worst case: how many finds and lines are visible', async () => {
  const seen = (): Promise<number[]> => run(() => [[...document.querySelectorAll('.find')].filter((n) => getComputedStyle(n).visibility !== 'hidden').length, document.querySelectorAll('.herald .line').length]);
  for (const [query, want] of [['', [4, 3]], ['&scale=1.4&big', [2, 1]], ['&scale=1.4&big&long', [2, 1]]] as [string, number[]][]) {
    await go(`state=worst${query}`);
    await page.waitForFunction((n) => [...document.querySelectorAll('.find')].filter((f) => getComputedStyle(f).visibility !== 'hidden').length === n, want[0], { timeout: 5000 }).catch(() => {});
    assert.deepEqual(await seen(), want, query);
  }
  await go('state=loot');
  assert.deepEqual((await seen())[0], 4, 'without messages there is room for all four');
});

test('death, attempts, boss phases and traits', async () => {
  const down = async (state: string): Promise<[string, number, number]> => { await go(`state=${state}`); return [flat(await text('.fallen')), await page.locator('.fallen .lamp').count(), await page.locator('.fallen .lamp.lost').count()]; };
  assert.deepEqual(await down('down'), ['The fire still holds2 attempts left. Back to the campfire.', 3, 1]);
  assert.deepEqual(await down('down-last'), ['The fire still holdsLast attempt. Back to the entrance.', 3, 1]);
  assert.deepEqual(await down('down-over'), ['The fire went outYou keep your XP, embers and items.', 3, 1]);
  assert.match((await down('down-warm'))[0], /no attempt spent/);
  await go('state=boss');
  const gems = (): Promise<string[]> => run(() => [...document.querySelectorAll('.gems i')].map((g) => g.className));
  assert.deepEqual(await gems(), ['past', 'now', '']);
  await run((ui) => { ui.sim.boss.active().data.phase = 2; ui.hud.update(0); });
  assert.deepEqual(await gems(), ['past', 'past', 'now']);
  await go('state=boss-shield');
  assert.deepEqual([await text('.traits'), await text('.boss .line')], ['Fire Trail · Last Breath', 'Invulnerable']);
  const [fill, ward] = await run((ui) => { const a = ui.sim.boss.active(), x = (n: string): number => new DOMMatrix(getComputedStyle(document.querySelector(`.boss ${n}`)!).transform).m41 / document.querySelector<HTMLElement>('.boss .pipe')!.offsetWidth + 1; return [x('.fill') - a.hp / a.maxHp, x('.ward') - a.shield / a.maxHp]; });
  assert.ok(Math.abs(fill) < 0.003 && Math.abs(ward) < 0.003, `${fill} ${ward}`);
  await run((ui) => { ui.sim.boss.active().shieldUntil = 0; ui.hud.update(0); });
  assert.ok(await run(() => new DOMMatrix(getComputedStyle(document.querySelector('.boss .ward')!).transform).m41 <= -document.querySelector<HTMLElement>('.boss .pipe')!.offsetWidth + 1), 'the shield is not visible after expiry');
});

test('labels and veils match the world for the whole fight', async () => {
  await go('state=live');
  const { wrong, seen, maps, frames } = await run((ui) => {
    const { sim: s, hud, stage, still } = ui, { w } = s, me = s.hero.actor(), wrong = new Set<string>(), seen = new Set<string>(), $ = (q: string): HTMLElement => document.querySelector(q)!;
    still(true);
    const plain = (t: string | null): string => (t ?? '').replace(/\u00a0/g, ''), y = (n: Element): number => { const m = new DOMMatrix(getComputedStyle(n).transform); return m.m22; };
    const is = (what: string, got: unknown, want: unknown): void => { if (got !== want) wrong.add(`${what}: ${got} instead of ${want}`); };
    const near = (what: string, got: number, want: number): void => { if (Math.abs(got - want) > 0.02) wrong.add(`${what}: ${got.toFixed(3)} instead of ${want.toFixed(3)}`); };
    Object.assign(w.profile, { level: 14, artifacts: ['top', 'bell'], artifactSlots: ['top', 'bell', ''] });
    let maps = 0;
    // The first charge began filling before the fight: its start is unknown.
    let refill = w.hero.dodge.refillAt, from = 0;
    const born = new Map<any, number>();
    const c = $('.compass canvas') as HTMLCanvasElement, ctx = c.getContext('2d')!, draw = ctx.rotate.bind(ctx);
    ctx.rotate = (a) => { maps++; draw(a); };
    const frames = 3600, slots = [...document.querySelectorAll('.arts .slot')], ids = ['fire', 'cold', 'frozen', 'poison', 'slow', 'chill-immune'];
    for (let i = 0; i < frames; i++) {
      s.step(stage.t.fightInput(s, stage.t.emptyInput()));
      const t = w.time;
      if (me.hp < me.maxHp * 0.3) me.hp = me.maxHp;
      if (i % 500 === 100) { me.shield = 40.2; me.shieldUntil = t + 2; me.statuses.push({ id: 'slow', stacks: 1, until: t + 4, power: 0.1, source: 0, nextTick: 1e9, scripted: false }, { id: 'slow', stacks: 1, until: t + 1.5, power: 0.4, source: 0, nextTick: 1e9, scripted: false }); }
      if (i % 700 === 200) { w.cooldowns.potion = { from: t, ready: t + 5 }; w.cooldowns['artifact:bell'] = { from: t - 1, ready: t + 3 }; w.cooldowns.flash = { from: t, ready: t + 1 }; w.hero.flash = 100; w.hero.ammo = 1.4; }
      hud.update(1 / 60);
      const slow = me.statuses.filter((q: any) => q.id === 'slow' && q.until > t).sort((a: any, b: any) => b.power - a.power)[0];
      if (slow && !born.has(slow)) born.set(slow, t);
      const d = w.hero.dodge, pip = document.querySelectorAll('.dodges b')[d.charges];
      if (d.refillAt !== refill) { refill = d.refillAt; from = t; }
      if (pip && from && refill > t) near('rolls accumulate', y(pip), (t - from) / (refill - from));
      if (i % 3) continue;
      const hp = Math.min(Math.round(me.maxHp), Math.ceil(me.hp - 1e-6)), sh = me.shieldUntil > t ? Math.ceil(me.shield) : 0;
      if (me.hp > 0) is('health', plain($('.life .value').textContent), `${hp} / ${Math.round(me.maxHp)}${sh ? ` +${sh}` : ''}`);
      if (sh) seen.add('shield');
      is('reserve', $('.ammo').textContent, String(Math.floor(w.hero.ammo + 1e-3)));
      if (w.hero.ammo < 5) seen.add('reserve');
      is('coals', plain($('.purse b').textContent), String(w.profile.embers));
      const cool = (what: string, box: Element, key: string): void => {
        const k = w.cooldowns[key], on = !!k && k.ready > t;
        is(`${what}: running`, box.classList.contains('wait'), on);
        is(what, box.querySelector('.left')!.textContent, on ? String(Math.ceil(k.ready - t)) : '');
        if (on) { seen.add(what); near(`${what}: veil`, y(box.querySelector('.veil')!), 1 - (t - k.from) / (k.ready - k.from)); }
      };
      cool('potion', $('.life .slot'), 'potion'); cool('top', slots[0], 'artifact:top'); cool('bell', slots[1], 'artifact:bell');
      const v = Math.min(100, Math.floor(w.hero.flash + 1e-6));
      is('flash', $('.flash').getAttribute('aria-label'), `Flash: ${v}%`);
      is('flash ready', $('.flash').classList.contains('full'), v >= 100 && (w.cooldowns.flash?.ready ?? 0) <= t);
      is('rolls', document.querySelectorAll('.dodges .full').length, w.hero.dodge.charges);
      if (w.hero.dodge.charges < 2) seen.add('rolls');
      for (const id of ids) {
        const all = me.statuses.filter((q: any) => q.id === id && q.until > t), best = all.sort((a: any, b: any) => b.power - a.power)[0], node = $(`.status.${id}`);
        is(`status ${id}`, !node.hidden, !!best && me.hp > 0);
        if (best && id === 'slow') { seen.add('slow'); near('slow: strongest', y(node.querySelector('.drain')!), 1 - (t - born.get(best)!) / (best.until - born.get(best)!)); }
      }
    }
    return { wrong: [...wrong], seen: [...seen].sort(), maps, frames };
  });
  assert.deepEqual(wrong, []);
  assert.deepEqual(seen, ['top', 'reserve', 'potion', 'bell', 'slow', 'rolls', 'shield'].sort(), 'everything checked really happened');
  assert.ok(maps > 5 && maps < frames / 3, `map drawn ${maps} times in ${frames} frames`);
});

test('shield after expiry, fractional beam ammo, spent hold', async () => {
  await go('state=fight-huge');
  assert.equal(await text('.ammo'), '2.7');
  assert.match(await text('.life .value'), /\+2,450$/);
  await run((ui) => { ui.sim.hero.actor().shieldUntil = 0; ui.hud.update(0); });
  assert.doesNotMatch(await text('.life .value'), /\+/);
  await go('state=use');
  const strip = (): Promise<number> => run(() => new DOMMatrix(getComputedStyle(document.querySelector('.prompt .hold')!).transform).m11);
  assert.ok(Math.abs((await strip()) - 0.6) < 0.02);
  await run((ui) => { ui.sim.w.hero.useLeft = -1; ui.hud.update(0); });
  assert.equal(await strip(), 0);
});

test('a find lives three seconds by frames, waits on pause', async () => {
  await go('state=loot');
  const n = (dt: number, k: number): Promise<number> => run((ui, [d, times]) => { for (let i = 0; i < times; i++) { ui.sim.step(ui.stage.t.emptyInput()); ui.hud.update(d); } return document.querySelectorAll('.find:not(.leaving)').length; }, [dt, k]);
  assert.equal(await n(1 / 60, 150), 4);
  assert.equal(await run((ui) => { for (let i = 0; i < 600; i++) ui.hud.update(1 / 60); return document.querySelectorAll('.find:not(.leaving)').length; }), 4, 'the world stands');
  assert.equal(await n(1 / 60, 20), 0);
});

/** Runs frames of a still world: time passes only for the combat screen. */
const idle = (seconds: number): Promise<void> => run((ui, n) => { for (let i = 0; i < n; i++) { ui.sim.w.tick++; ui.hud.update(1 / 60); } }, Math.round(seconds * 60));
/** Which parts are solid now. */
const awake = (): Promise<string[]> => run(() => {
  const name = (n: Element): string => (n.closest('.weapons') ? (n.nextElementSibling ? 'melee' : 'ranged') : n.closest('.arts') && !n.matches('.flash') ? `artifact ${[...n.parentElement!.children].indexOf(n) + 1}`
    : n.matches('.life .bar') ? 'health' : n.matches('.status') ? `status ${n.className.split(' ')[1]}` : [['.potion', 'potion'], ['.flash', 'flash'], ['.compass', 'map'], ['.purse', 'coals'], ['.boss', 'a boss']].find(([q]) => n.matches(q))?.[1] ?? n.className);
  return [...document.querySelectorAll('.part.awake')].filter((n) => !n.closest('[hidden]')).map(name).sort();
});
const dense = (sel: string): Promise<number> => run((_ui, q) => { for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish(); return Number(getComputedStyle(document.querySelector(q)!).opacity); }, sel);

test('permanent panels take no more than 4% of the screen with the boss', async () => {
  await page.setViewportSize({ width: 1728, height: 1117 });
  await go('state=boss');
  const share = await run(() => {
    const of = (q: string): number => { const r = document.querySelector(q)!.getBoundingClientRect(); return (r.width * r.height * (q === '.compass' ? Math.PI / 4 : 1)) / innerWidth / innerHeight * 100; };
    return Object.fromEntries(['.compass', '.purse', '.weapons', '.life', '.arts', '.boss'].map((q) => [q, of(q)]));
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  const sum = Object.values(share).reduce((a, b) => a + b, 0);
  console.log(`panel area: ${sum.toFixed(2)}%, boss ${share['.boss'].toFixed(2)}% of it`);
  assert.ok(Object.values(share).every((v) => v > 0.05), JSON.stringify(share));
  assert.ok(sum <= 4 && sum - share['.boss'] <= 3.1, JSON.stringify(share));
});

test('each change makes only its own solid, then fades', async () => {
  await go('state=boss');
  assert.ok((await awake()).length > 8, 'on a new spot the shelf is fully visible');
  await idle(3.2);
  await run((ui) => ui.hud.world(ui.sim));
  await idle(0.05);
  assert.ok((await awake()).includes('a boss'), "a new world's boss introduces itself again, though the number is the same");
  const causes: [string, string, string[]][] = [
    ['damage', 'me.hp -= 20', ['health']],
    ['healing', 'me.hp += 10', ['health']],
    ['hero shield', 'me.shield = 30; me.shieldUntil = 1e9', ['health']],
    ['potion drunk', 'w.cooldowns.potion = { from: w.time, ready: w.time + 20 }', ['potion']],
    ['potion ready', 'w.cooldowns.potion.ready = w.time', ['potion']],
    ['flash spent', 'w.hero.flash = 0', ['flash']],
    ['flash ready', 'w.hero.flash = 100', ['flash']],
    ['artifact spent', "w.cooldowns['artifact:bell'] = { from: w.time, ready: w.time + 9 }", ['artifact 2']],
    ['artifact ready', "w.cooldowns['artifact:bell'].ready = w.time", ['artifact 2']],
    ['few shots', 'w.hero.ammo = 2', ['ranged']],
    ['shots left', 'w.hero.ammo = 7', ['ranged']],
    ['shot from a full ammo', 'w.hero.ammo = 6', []],
    ['swapped weapon', "const it = ui.stage.t.makeItem(w.profile, 'melee', 'axe', 20, 'rare', ''); w.profile.bag.push(it); w.profile.worn.melee = it.uid", ['melee']],
    ['new status', "me.statuses.push({ id: 'fire', stacks: 1, until: 1e9, power: 1, source: 0, nextTick: 1e9, scripted: false })", ['status fire']],
    ['one more', "me.statuses.push({ id: 'cold', stacks: 2, until: 1e9, power: 1, source: 0, nextTick: 1e9, scripted: false })", ['status cold']],
    ['coals', 'w.profile.embers += 5', ['coals']],
    ['new spot', 'w.mod.level.seen.pop()', ['map']],
    ['boss phase', 'ui.sim.boss.active().data.phase = 2', ['a boss']],
    ['boss damage', 'ui.sim.boss.active().hp *= 0.9', []],
    ['refusal', "ui.hud.event({ type: 'denied', what: 'potion' })", ['potion']],
  ];
  for (const [name, code, want] of causes) {
    await idle(3.2);
    assert.deepEqual(await awake(), [], `everything faded before “${name}”`);
    await run((ui, body) => { (0, eval)(`(ui, w, me) => { ${body} }`)(ui, ui.sim.w, ui.sim.hero.actor()); }, code);
    await idle(0.05);
    assert.deepEqual(await awake(), want, name);
    await idle(1.9);
    assert.deepEqual(await awake(), want, `${name}: lasts two seconds`);
  }
  await idle(3.2);
  await run((ui) => { const a = ui.sim.boss.active(); a.shield = 100; a.shieldUntil = 1e9; });
  await idle(8);
  assert.deepEqual(await awake(), ['a boss'], 'boss shield keeps the bar');
});

test('low health and empty ammo do not fade, frequent damage does not blink', async () => {
  await go('state=fight-full');
  await run((ui) => { const me = ui.sim.hero.actor(); me.hp = me.maxHp * 0.2; ui.sim.w.hero.ammo = 0; });
  await idle(20);
  assert.deepEqual(await awake(), ['health', 'ranged']);
  await run((ui) => { const me = ui.sim.hero.actor(); me.hp = me.maxHp; ui.sim.w.hero.ammo = 8; });
  await idle(4);
  assert.deepEqual(await awake(), []);
  const flips = await run((ui) => {
    const { sim, hud } = ui, bar = document.querySelector('.life .bar')!; let n = 0, was = bar.classList.contains('awake');
    for (let i = 0; i < 900; i++) { if (i < 600 && i % 40 === 0) sim.hero.actor().hp -= 3; sim.w.tick++; hud.update(1 / 60); const on = bar.classList.contains('awake'); if (on !== was) n++; was = on; }
    return n;
  });
  assert.equal(flips, 2, 'lit and faded once each');
  // Pause: the deadline stands.
  await run((ui) => { ui.sim.hero.actor().hp -= 3; });
  await idle(0.05);
  await run((ui) => { for (let i = 0; i < 900; i++) ui.hud.update(1 / 60); });
  assert.deepEqual(await awake(), ['health']);
});

test('panel visibility: 30%, normal, 100% and “less interface”', async () => {
  const rest = async (query: string): Promise<number[]> => { await go(`state=worst${query}`); await run((ui) => { ui.sim.hero.actor().statuses.length = 0; ui.sim.w.mod.boss.id && (ui.sim.boss.active().wardUntil = 0); }); await idle(4); return [await dense('.potion'), await dense('.compass'), await dense('.life .bar'), await dense('.boss')].map((v) => Math.round(v * 100)); };
  assert.deepEqual(await rest(''), [55, 55, 70, 70]);
  assert.deepEqual(await rest('&panels=0.3'), [30, 30, 45, 45]);
  assert.deepEqual(await rest('&panels=0'), [30, 30, 45, 45], 'never below 30%');
  assert.deepEqual(await rest('&panels=1'), [100, 100, 100, 100]);
  assert.deepEqual(await rest('&less'), [0, 0, 0, 0]);
  // Hint and save error are solid even then. The message still appears.
  await page.waitForFunction(() => document.querySelector('.notice')!.getAnimations().every((a) => a.playState === 'finished'));
  assert.deepEqual([await dense('.prompt'), await dense('.notice')], [1, 1]);
  await run((ui) => { ui.sim.hero.actor().hp -= 9; });
  await idle(0.05);
  assert.deepEqual([await dense('.life .bar'), await dense('.potion')], [1, 0], 'own event shows in this mode too');
  await run((ui) => { ui.sim.w.cooldowns.potion = { from: 0, ready: 1e6 }; });
  await idle(4);
  assert.deepEqual([await dense('.life .bar'), await dense('.potion')], [0, 0.55], 'a running cooldown does not hide');
  await go('state=fight-busy&panels=0.3');
  assert.equal(await dense('.edge.foe'), 1, 'an off-screen foe is solid');
});

test('scale and text size recompute the combat screen by themselves', async () => {
  await go('state=fight-full');
  const got = await run<[number, number, boolean]>((ui) => { const c = document.querySelector('.compass canvas') as HTMLCanvasElement, was = c.width; ui.ui.look({ scale: 1.4 }); return [was, c.width, document.querySelector('.dock')!.getBoundingClientRect().width <= innerWidth + 1]; });
  assert.ok(got[1] > got[0] * 1.3 && got[2], String(got));
});

test('nodes and listeners do not pile up', async () => {
  await go('state=results-win');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const count = async (): Promise<Record<string, number>> => { await page.waitForTimeout(150); await cdp.send('HeapProfiler.collectGarbage'); const { metrics } = await cdp.send('Performance.getMetrics'); return Object.fromEntries(metrics.filter((m) => m.name === 'Nodes' || m.name === 'JSEventListeners').map((m) => [m.name, m.value])); };
  const round = (n: number): Promise<void> => run(async (ui, times) => {
    for (let i = 0; i < times; i++) {
      ui.hud.world(ui.sim); ui.hud.update(1 / 60);
      ui.screens.close('results'); ui.hud.pause(); ui.screens.closeAll();
      for (let k = 0; k < 6; k++) { ui.stage.emit({ type: 'pickup', kind: 'note', amount: 1, ref: 'x', item: null }); ui.stage.emit({ type: 'levelUp', level: k }); }
      ui.notices.show({ id: 'n', text: 'One', action: { label: 'Yes', code: 'KeyZ', onPress() {} } }); ui.notices.drop('n');
      for (let k = 0; k < 900; k++) { ui.sim.w.tick++; ui.hud.update(1 / 60); }
    }
  }, n);
  await round(3);
  const from = await count();
  await round(25);
  const grown = (to: Record<string, number>): boolean => to.Nodes - from.Nodes >= 60 || to.JSEventListeners - from.JSEventListeners >= 6;
  // Under load one cleanup doesn't get everything: a real leak won't pass in six seconds.
  let to = await count();
  for (let i = 0; i < 20 && grown(to); i++) { await page.waitForTimeout(150); to = await count(); }
  assert.ok(!grown(to), `${JSON.stringify(from)} → ${JSON.stringify(to)}`);
});

test('a calm frame does not touch the page, a live fight costs under 0.3 ms', async () => {
  await go('state=fight-full');
  const { calm, hit } = await run((ui) => {
    const { sim, hud, stage } = ui, idle = stage.t.emptyInput(), log: string[] = [];
    for (const a of sim.w.actors) if (a.id !== sim.w.hero.id) a.hp = 0;
    // The task line on entry hangs 7 s and leaves itself.
    for (let i = 0; i < 480; i++) { sim.step(idle); hud.update(1 / 60); }
    const o = new MutationObserver(() => {});
    o.observe(document.querySelector('.ui')!, { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 0; i < 600; i++) { sim.step(idle); hud.update(1 / 60); }
    for (const m of o.takeRecords()) log.push(`${m.type} ${m.attributeName} ${(m.target as Element).className ?? m.target.parentElement?.className}`);
    sim.hero.actor().hp -= 5;
    hud.update(1 / 60);
    return { calm: [...new Set(log)], hit: o.takeRecords().map((m) => { const e = m.target instanceof Element ? m.target : m.target.parentElement!; return e.closest('.life') ? 'life' : String(e.className); }) };
  });
  assert.deepEqual(calm, []);
  assert.deepEqual([...new Set(hit)].sort(), ['life'], 'a hit on the hero changes only the bar');
  await go('state=live');
  const cost = await run((ui) => {
    const { sim, hud, stage, still } = ui, input = stage.t.emptyInput(), me = sim.hero.actor();
    still(true);
    let sum = 0;
    const n = 3000;
    for (let i = 0; i < n; i++) {
      if (me.hp < me.maxHp * 0.3) me.hp = me.maxHp;
      sim.step(stage.t.fightInput(sim, input));
      const from = performance.now();
      hud.update(1 / 60);
      sum += performance.now() - from;
    }
    return sum / n;
  });
  console.log(`frame: ${cost.toFixed(3)} ms`);
  assert.ok(cost <= 0.3, `frame ${cost.toFixed(3)} ms`);
});

test('boss bar is the same width for any name, in any window', async () => {
  const wrong: string[] = [];
  for (const query of ['', '&big', '&scale=1.3', '&scale=1.3&big', '&scale=1.4&big']) {
    await go(`state=guard${query}`);
    for (const [width, height] of [[1280, 720], [1728, 1117], [2560, 1440]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      const [same, share] = await run<[boolean, number]>((ui) => {
        const root = document.querySelector('.boss')!, name = root.querySelector('h2')!, bar = root.querySelector('.bar')!, was = name.textContent, wide = (t: string): number => { name.textContent = t; return bar.getBoundingClientRect().width; };
        const all = [wide(was!), wide('Z'), wide('Keeper of the Faded Beacons')];
        name.textContent = was;
        return [Math.max(...all) - Math.min(...all) < 0.5, all[0] / innerWidth];
      });
      if (!same || share < 0.24 || share > 0.47) wrong.push(`${query} ${width}: ${same} ${share.toFixed(3)}`);
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  assert.deepEqual(wrong, []);
});

test('a refusal shakes its slot, with “less motion” flashes and fades, the second shows anew', async () => {
  const deny = (what: string, slot = ''): Promise<string[]> => run((ui, [w, art]) => {
    const was = new Map([...document.querySelectorAll<HTMLElement>('.dock *')].map((n) => [n, n.dataset.play]));
    if (art) ui.sim.w.hero.buffered[art] = ui.sim.w.time;
    ui.hud.event({ type: 'denied', what: w });
    if (art) ui.sim.w.hero.buffered[art] = -1;
    return [...was].filter(([n, v]) => n.dataset.play !== v).map(([n]) => `${[...n.parentElement!.children].indexOf(n)}:${n.className.replace(/ (part|awake|busy|wait|common|rare|legendary|empty|full|few|dry)\b/g, '')}`);
  }, [what, slot]);
  /** Names of running refusal animations; done: let them finish. */
  const now = (done = false): Promise<string[]> => run((_ui, end) => { const all = document.getAnimations().filter((a) => /^deny/.test((a as CSSAnimation).animationName)), names = all.map((a) => (a as CSSAnimation).animationName); if (end) for (const a of all) a.finish(); return names; }, done);
  for (const query of ['', '&calm']) {
    await go(`state=fight-full${query}`);
    assert.deepEqual([await deny('potion'), await deny('flash'), await deny('ammo')], [['1:slot nest potion'], ['3:flash'], ['1:slot nest weapon']]);
    for (const [i, art] of ['art1', 'art2', 'art3'].entries()) assert.deepEqual(await deny('artifact', art), [`${i}:slot nest art`]);
    await now(true);
    const plain = await run(() => getComputedStyle(document.querySelector('.potion')!).filter);
    await deny('potion');
    const first = await now(true);
    assert.equal(first.length, 1);
    assert.equal(await run(() => getComputedStyle(document.querySelector('.potion')!).filter), plain, 'after a refusal the slot is as before');
    await deny('potion');
    const second = await now();
    assert.ok(second.length === 1 && second[0] !== first[0], `second refusal starts over: ${first} ${second}`);
    const lit = await run(() => { const n = document.querySelector('.potion')!, a = n.getAnimations().find((x) => /^deny/.test((x as CSSAnimation).animationName))!; a.pause(); a.currentTime = 60; const s = getComputedStyle(n); return [s.filter !== 'none', s.transform !== 'none']; });
    assert.deepEqual(lit, query ? [true, false] : [false, true], 'a calm refusal glows, a normal one shakes');
  }
});

/** Where the offscreen mark is and where its arrow points, turns: 0 right, 0.25 down. */
const edge = (cls: string, nth = 0): Promise<{ on: boolean; side: string; turn: number }> => run((_ui, [c, i]) => {
  const n = [...document.querySelectorAll<HTMLElement>(`.edge.${c}`)].filter((e, _k, all) => !e.hidden || all.every((a) => a.hidden))[i];
  if (!n || n.hidden) return { on: false, side: '', turn: 0 };
  const m = new DOMMatrix(getComputedStyle(n).transform), x = m.m41 / innerWidth, y = m.m42 / innerHeight, t = parseFloat(n.style.getPropertyValue('--turn')) / Math.PI / 2;
  return { on: true, side: `${x < 0.2 ? 'left' : x > 0.75 ? 'right' : ''}${y < 0.2 ? 'top' : y > 0.6 ? 'bottom' : ''}`, turn: Math.round((((t % 1) + 1) % 1) * 100) / 100 };
}, [cls, nth]);

test('windup marker: own edge, arrow to the foe, none for a dead one or after expiry', async () => {
  await go('state=fight-full');
  const windup = (dx: number, dz: number, time = 5): Promise<void> => run((ui, [x, z, t]) => {
    const { sim, hud } = ui, me = sim.hero.actor();
    sim.ai.spawn('rustle', me.x + x, me.z + z);
    const a = sim.w.actors.at(-1); (window as any).__foe = a;
    Object.assign(a, { x: me.x + x, z: me.z + z });
    hud.event({ type: 'windup', actor: a.id, def: 'rustle', id: 'rustle.bite', time: t, x: a.x, z: a.z }); hud.update(0);
  }, [dx, dz, time]);
  const kill = (): Promise<void> => run((ui) => { (window as any).__foe.dead = true; ui.hud.update(0); });
  assert.equal((await edge('foe')).on, false);
  await windup(-30, 0);
  let m = await edge('foe');
  assert.ok(m.on && m.side === 'left' && Math.abs(m.turn - 0.5) < 0.06, JSON.stringify(m));
  // Foe moved to the other side: the mark follows.
  await run((ui) => { (window as any).__foe.x = ui.sim.hero.actor().x + 30; ui.hud.update(0); });
  m = await edge('foe');
  assert.ok(m.on && m.side === 'right' && (m.turn < 0.06 || m.turn > 0.94), JSON.stringify(m));
  await kill();
  assert.equal((await edge('foe')).on, false, 'a dead one does not strike');
  await windup(0, -40);
  m = await edge('foe');
  assert.ok(m.on && m.side === 'top' && Math.abs(m.turn - 0.75) < 0.06, JSON.stringify(m));
  await run((ui) => { ui.sim.w.time += 5.1; ui.hud.update(0); });
  assert.equal((await edge('foe')).on, false, 'the hit passed');
  await windup(1, 1);
  assert.equal((await edge('foe')).on, false, 'on screen no marker is needed');
});

test('beacon marker: leads to it, fades after victory and in another world', async () => {
  await go('state=fight-start');
  const place = (dx: number): Promise<void> => run((ui, x) => { const { sim, hud } = ui, me = sim.hero.actor(); for (const p of sim.w.props) if (p.def === 'beacon') Object.assign(p, { x: me.x + x, z: me.z }); hud.update(0); }, dx);
  await run((ui) => { const { sim } = ui; if (!sim.w.props.some((p: any) => p.def === 'beacon')) { const me = sim.hero.actor(); sim.level.prop('beacon', me.x + 40, me.z); } });
  await place(40);
  assert.equal((await edge('goal')).side, 'right');
  await place(-40);
  assert.equal((await edge('goal')).side, 'left');
  // New world: under the same id there's another object, the beacon elsewhere.
  await run((ui) => {
    const { sim, hud } = ui, me = sim.hero.actor(), old = sim.w.props.find((p: any) => p.def === 'beacon');
    old.def = 'chest';
    sim.level.prop('beacon', me.x + 40, me.z);
    hud.world(sim); hud.update(0);
  });
  assert.equal((await edge('goal')).side, 'right', 'beacon number from the previous world forgotten');
  await run((ui) => { const { sim, hud } = ui, me = sim.hero.actor(); sim.ai.spawn('rustle', me.x, me.z); const a = sim.w.actors.at(-1); a.x = me.x - 30; hud.event({ type: 'windup', actor: a.id, def: 'rustle', id: 'x', time: 60, x: a.x, z: a.z }); hud.update(0); });
  assert.equal((await edge('foe')).on, true);
  await run((ui) => { ui.hud.world(ui.sim); ui.hud.update(0); });
  assert.equal((await edge('foe')).on, false, 'windup from the previous world forgotten');
  await run((ui) => { ui.sim.w.run.done = true; ui.hud.update(0); });
  assert.equal((await edge('goal')).on, false, 'the beacon is already lit');
});

test('level task: a line on entry and after each step, the marker leads to the nearest fire, then the beacon', async () => {
  await go('state=fight-start');
  const seen = await run((ui) => {
    const { sim, hud } = ui, me = sim.hero.actor(), out: string[] = [], $ = (q: string): HTMLElement => document.querySelector(q)!;
    const pass = (seconds: number): void => { for (let t = 0; t < seconds; t += 0.1) { sim.w.tick += 6; hud.update(0.1); } };
    const say = (): void => { const o = $('.order'), g = $('.edge.goal'); out.push(`${o.hidden ? '' : o.textContent!.replaceAll('\u00a0', ' ')}|${g.hidden ? '' : g.getAttribute('aria-label')}`); };
    sim.w.props.length = 0;
    sim.level.prop('beacon', me.x - 60, me.z);
    const fires = [40, 45, 50, 55].map((d) => sim.level.prop('watchfire', me.x + d, me.z));
    hud.world(sim); pass(0.2); say();
    pass(8); say();
    fires[0].state = 'lit'; pass(0.2); say();
    pass(6); say();
    for (const f of fires) f.state = 'lit';
    pass(0.2); say();
    return out;
  });
  assert.equal(seen[0].split('|')[1], 'Watch fire');
  assert.match(seen[0], /^Old Trail/);
  assert.deepEqual(seen.slice(1), ['|Watch fire', 'Fires: 1 of 4Briars block the clearing. Light the watch fires|Watch fire', '|Watch fire', 'Fires: 4 of 4The briars parted, the clearing is open|Beacon']);
});

test('low health: red edges exactly from the threshold, none for the dead', async () => {
  await go('state=fight-full');
  const pulse = (share: number): Promise<boolean> => run((ui, k) => { const me = ui.sim.hero.actor(); me.hp = me.maxHp * k; ui.hud.update(0); return document.querySelector('.pulse')!.classList.contains('on'); }, share);
  const low = HERO.lowHealth;
  assert.deepEqual([await pulse(1), await pulse(low + 0.01), await pulse(low - 0.01), await pulse(0.01), await pulse(0), await pulse(1)], [false, false, true, true, false, false]);
});

test('finale: no bars over the last line, finds and level three seconds after the scene', async () => {
  await go('state=boss-shield');
  const news = (): Promise<[boolean, number]> => run(() => [!!document.querySelector<HTMLElement>('.herald')!.hidden, document.querySelectorAll('.find').length]);
  await run((ui) => { ui.sim.boss.active().data.peace = 1; ui.hud.update(0); });
  assert.equal(await run(() => document.querySelector<HTMLElement>('.boss')!.hidden), true);
  await run((ui) => { ui.stage.emit({ type: 'cue', id: 'snuffer.offer', actor: 1, x: 0, z: 0, value: 6.4 }); });
  await idle(6.4);
  await run((ui) => { ui.stage.emit({ type: 'levelUp', level: 25 }); ui.stage.emit({ type: 'pickup', kind: 'artifact', amount: 1, ref: 'hourglass', item: null }); });
  await idle(2.8);
  assert.deepEqual(await news(), [true, 0]);
  await idle(0.4);
  assert.deepEqual(await news(), [false, 1]);
});

test('before the credits “Unlocked” and results are silent about Ignat and the Abyss, after them they speak', async () => {
  const seen = async (due: boolean): Promise<string> => {
    await go('state=results-full');
    await run((ui, wait) => {
      const { sim: s, screens, hud } = ui, p = s.w.profile;
      p.unlocked.push('person:ignat', 'service:abyss');
      p.parts.credits = wait ? 'due' : 'seen';
      screens.close('results'); hud.world(s);
      for (const id of ['difficulty:night', 'person:ignat', 'service:abyss']) ui.stage.emit({ type: 'unlock', id });
      hud.update(0.1);
    }, due);
    return run(() => `${document.querySelector('.herald')!.textContent} | ${[...document.querySelectorAll('.screen:not(.leaving) .fresh-news')].map((n) => n.textContent).join()}`);
  };
  const before = await seen(true), after = await seen(false);
  assert.match(before, /Night.*\|.*Darkness/s);
  assert.doesNotMatch(before, /Ignat|Abyss/);
  assert.match(after, /Ignat.*\|.*Ignat/s);
});

test('event line: groups in turn, secret count, walk countdown', async () => {
  await go('state=fight-full');
  const herald = (): Promise<string> => run(() => { const h = document.querySelector<HTMLElement>('.herald')!; return h.hidden ? '' : `${h.querySelector('.title')!.textContent}: ${[...h.querySelectorAll('.line b')].map((b) => b.textContent).join(', ')}`.replaceAll('\u00a0', ' '); });
  const all = await run((ui) => ui.sim.map.spots.filter((p: any) => p.kind === 'secret').length);
  await run((ui) => {
    ui.sim.w.run.secrets = 1;
    for (const e of [{ type: 'levelUp', level: 15 }, { type: 'unlock', id: 'camp:map' }, { type: 'unlock', id: 'service:scrap' }, { type: 'secret' }]) ui.stage.emit(e);
  });
  await idle(0.1);
  assert.equal(await herald(), 'Level up: Level 15');
  await idle(3);
  assert.equal(await herald(), 'Level up: Level 15', 'the first is still visible');
  await idle(0.3);
  assert.match(await herald(), /^Unlocked: [^,]+, [^,]+$/, 'two news in one group');
  await idle(4.1);
  assert.equal(await herald(), `Secret: Found 1 of ${all}`);
  await idle(3.3);
  assert.equal(await herald(), '');
  await go('state=walk');
  const note = async (left: number): Promise<string> => { await run((ui, k) => { ui.sim.w.mod.campaign.walkUntil = ui.sim.w.time + k; ui.hud.update(0); }, left); return text('.corner .note'); };
  assert.deepEqual([await note(20), await note(19.2), await note(0.5), await note(0)], ['Beacon lit. Home in 20 s', 'Beacon lit. Home in 20 s', 'Beacon lit. Home in 1 s', '']);
});

test('minimap: signs in place, the arrowhead looks where the hero does', async () => {
  await go('state=fight-full');
  await page.waitForTimeout(100);
  const got = await run((ui) => {
    const { sim, hud } = ui, me = sim.hero.actor(), canvas = document.querySelector('.compass canvas') as HTMLCanvasElement, c = canvas.getContext('2d')!, size = canvas.width;
    const signs: [string, number, number][] = [], turns: number[] = [], draw = c.drawImage.bind(c) as any, turn = c.rotate.bind(c);
    (c as any).drawImage = (...a: any[]) => { if (a[0] instanceof HTMLImageElement) signs.push([a[0].src, (a[1] + a[3] / 2) / size - 0.5, (a[2] + a[3] / 2) / size - 0.5]); draw(...a); };
    c.rotate = (a) => { turns.push(a); turn(a); };
    // Previous place's task forgotten: it's reread every six ticks.
    sim.w.props.length = 0; sim.w.tick += 6;
    const room = sim.w.mod.level.seen[0], put = (def: string, dx: number, dz: number, o = {}): void => { const p = sim.level.prop(def, me.x + dx, me.z + dz); p.data.room = room; Object.assign(p, o); };
    put('beacon', 13, 0); put('rest', 0, -13); put('chest', -13, 0); put('chest', 0, 13, { uses: 1 }); put('descent', 60, 0); put('mound', 5, 5);
    const look = (face: number): number => { me.face = face; me.x += 1; for (const p of sim.w.props) p.x += 1; hud.update(0); return turns.at(-1)!; };
    const faces = [0, 1.5, -2].map((f) => [f, look(f)]);
    // All glyphs once each: the set itself says what drawing it is.
    const name = (src: string): string => ['beacon', 'rest', 'chest', 'person', 'key'].find((id) => decodeURIComponent(src).endsWith(ui.parts.icons[id].slice(ui.parts.icons[id].indexOf('viewBox')))) ?? '?';
    const seen = signs.slice(-3).map(([s, x, y]) => `${name(s)} ${x.toFixed(2)} ${y.toFixed(2)}`).sort();
    // Turned in place: map redrawn without a step.
    const count = turns.length; me.face += 1; hud.update(0); hud.update(0);
    return { seen, faces, total: signs.length, spot: turns.length - count };
  });
  assert.deepEqual(got.seen, ['beacon 0.25 0.00', 'chest -0.25 0.00', 'rest 0.00 -0.25'], 'open chest, far descent and snowdrift not drawn');
  assert.deepEqual([got.total, got.spot], [12, 1]);
  // Arrowhead drawn pointing up, facing 0 is right.
  for (const [face, turn] of got.faces) assert.ok(Math.abs(Math.sin((turn - face - Math.PI / 2) / 2)) < 1e-6, `${face} ${turn}`);
});
