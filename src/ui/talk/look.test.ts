// Hint and line look: tail, arrow, backing, panel visibility, screen reader, "less motion", cleanup.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { go, page, problems, run, shape, stand } from './stand.test.ts';

stand('look');
const live = (): Promise<string[]> => run(() => [...document.querySelectorAll('.talk>.talk-live')].map((n) => n.textContent!));

test('screen reader: two permanent spots, only the text changes', async () => {
  await go('hint-walk');
  assert.deepEqual(await live(), ['W A S D Move', '']);
  assert.deepEqual(await run(() => { const w = window as any; w.places = [...document.querySelectorAll('.talk>.talk-live')]; return w.places.map((n: Element) => [n.getAttribute('role'), getComputedStyle(n).display !== 'none']); }), [['status', true], ['status', true]]);
  await run((ui) => { ui.s.emit('say', { who: 'zahar', id: 'rescue' }); ui.run(2.5); });
  assert.deepEqual(await live(), ['', 'Zahar: Quiet. They gone? Good. Cart in one piece? Bad. All right, to the fire.']);
  assert.ok(await run(() => (window as any).places.every((n: Element, i: number) => n === document.querySelectorAll('.talk>.talk-live')[i])), 'the spot was recreated');
  // Second line in the same spot, and the picture is invisible to the reader.
  await run((ui) => { ui.s.emit('pickup', { kind: 'note', amount: 0, ref: '1-1.1', item: null }); for (let i = 0; i < 60 && !document.querySelector('.talk-line.note'); i++) ui.run(0.25); });
  assert.match((await live())[1], /^Note: “Out of oil/);
  assert.equal(await run(() => [...document.querySelectorAll('.talk>:not(.talk-live)')].every((n) => n.getAttribute('aria-hidden') === 'true')), true);
  await run((ui) => ui.run(9));
  assert.equal((await live())[1], '');
  await go('chat-zahar');
  assert.equal(await run(() => document.querySelector('.talk-said')!.getAttribute('aria-live')), 'polite');
});

test('the tail points at the target and only at it; a shifted plate has no tail', async () => {
  // Where the target is: world marks themselves, not what the plate thinks.
  const look = (): Promise<{ on: boolean; up: boolean; tip: number; above: boolean; below: boolean; at: number }> => run((ui) => {
    const tail = document.querySelector<HTMLElement>('.talk-tail')!, r = document.querySelector('.talk-hint')!.getBoundingClientRect(), hero = document.querySelector<HTMLElement>('.talk-hint')!.dataset.hint === 'dodge', b = ui.bodies().find((x: any) => x.name === (hero ? 'hero' : 'enemy'));
    const t = tail.getBoundingClientRect();
    return { on: !tail.hidden, up: tail.classList.contains('up'), tip: (t.left + t.right) / 2, above: r.bottom <= b.top + 20, below: r.top >= b.bottom - 20, at: (b.left + b.right) / 2 };
  });
  for (const [state, up] of [['hint-melee', false], ['hint-dodge', true]] as const) {
    await go(state);
    const l = await look();
    assert.ok(l.on && l.up === up && (up ? l.below : l.above) && Math.abs(l.tip - l.at) < 4, `${state}: ${JSON.stringify(l)}`);
  }
  // Tight above and below the target: the plate went sideways.
  await go('hint-melee');
  await run((ui) => { const me = ui.s.hero.actor(), foe = ui.s.w.actors.find((a: any) => a.team === 'foe'); foe.x = me.x; foe.z = me.z - 1.4; ui.near('rustle', 0, -4.4); ui.frame(); });
  const side = await look();
  assert.equal(side.on, false, JSON.stringify(side));
  // Target off edge: no tail, arrow to where the smith is.
  await go('hint-far');
  const far = await run(() => { const way = document.querySelector<HTMLElement>('.talk-way')!; return { way: !way.hidden, turn: Number(/-?\d+/.exec(way.style.transform)?.[0]), tail: !document.querySelector<HTMLElement>('.talk-tail')!.hidden }; });
  assert.ok(far.way && !far.tail && Math.abs(far.turn) <= 45, JSON.stringify(far));
  await go('hint-forge');
  assert.equal(await run(() => document.querySelector<HTMLElement>('.talk-way')!.hidden), true);
});

test('panel visibility changes the backing, and words read on snow too', async () => {
  const boards: number[] = [];
  for (const state of ['hint-melee', 'say-rescue', 'note']) {
    await go(state);
    await run(() => { for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish(); });
    const got = await run((ui) => [{ panels: 0.3 }, { panels: 0.55 }, { panels: 1 }, { panels: 1, less: true }].map((o) => {
      ui.set({ less: false, ...o });
      const box = document.querySelector<HTMLElement>('.talk-line') ?? document.querySelector<HTMLElement>('.talk-hint')!, css = getComputedStyle(box), note = box.matches('.note');
      const rgba = (s: string): number[] => { const n = s.match(/[\d.]+/g)!.map(Number); return n.length > 3 ? n : [...n, 1]; }, lum = (c: number[]): number => c.slice(0, 3).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const board = rgba(note ? css.backgroundImage.match(/rgba?\([^)]*\)/)![0] : css.backgroundColor);
      const worst = Math.min(...[...box.querySelectorAll('p,b,.talk-next,span')].filter((n) => n.textContent && n.getClientRects().length && !n.closest('.key')).map((n) => {
        // Most awkward background: snow under a dark backing, night under paper.
        const under = note ? 12 : 255, base = lum(board.slice(0, 3).map((v) => v * board[3] + under * (1 - board[3]))), ink = lum(rgba(getComputedStyle(n).color));
        return (Math.max(ink, base) + 0.05) / (Math.min(ink, base) + 0.05);
      }));
      return { alpha: board[3], worst, solid: Number(css.opacity) };
    }));
    for (const g of got) assert.ok(g.worst >= 4.5 && g.solid === 1, `${state}: ${JSON.stringify(got)}`);
    assert.ok(got[0].alpha < got[1].alpha - 0.03 && got[1].alpha < got[2].alpha - 0.03 && got[3].alpha <= got[0].alpha + 0.27, `${state}: ${JSON.stringify(got)}`);
    if (state !== 'note') assert.ok(got[3].alpha <= got[0].alpha + 0.01, 'less interface, but the backing is solid');
    boards.push(got[1].alpha);
  }
  assert.ok(boards.every((a) => a > 0.6));
});

test('less motion: nothing flies in; normally a hint fades in smoothly', async () => {
  const names = (): Promise<string[]> => run(() => ['.talk-hint', '.talk-line', '.talk-tick'].flatMap((q) => { const n = document.querySelector(q); return n ? [getComputedStyle(n).animationName] : []; }));
  for (const state of ['hint-done', 'say-rescue']) {
    await go(state);
    assert.ok((await names()).some((n) => n !== 'none'), state);
    await run((ui) => ui.set({ calm: true }));
    assert.ok((await names()).every((n) => n === 'none'), `${state}: ${await names()}`);
  }
});

test('at a chest the line has no key, stepped away: it returns and reads as “next”', async () => {
  const next = (): Promise<string> => run(() => { const n = document.querySelector<HTMLElement>('.talk-next')!; return getComputedStyle(n).visibility === 'hidden' ? '' : n.textContent!; });
  await go('say-chest');
  const wide = await run(() => document.querySelector('.talk-line')!.getBoundingClientRect().width);
  assert.equal(await next(), '');
  await run((ui) => { ui.s.w.props.length = 0; ui.run(0.2); });
  assert.equal(await next(), 'Enext');
  assert.equal(await run(() => document.querySelector('.talk-line')!.getBoundingClientRect().width), wide, 'the line jerked');
});

test('a big message and a line are never together, neither one nor several in a row', async () => {
  await go('hint-walk');
  const got = await run((ui) => {
    ui.s.emit('unlock', { id: 'person:zahar' });
    ui.s.emit('unlock', { id: 'service:upgrade' });
    ui.s.emit('levelUp', { level: 2 });
    ui.s.emit('say', { who: 'zahar', id: 'rescue' });
    let both = 0, big = 0, said = -1;
    for (let i = 0; i < 900 && said < 0; i++) {
      ui.run(1 / 60);
      const h = !document.querySelector<HTMLElement>('.herald')!.hidden, l = !!document.querySelector('.talk-line');
      if (h) big = i;
      if (h && l) both++;
      if (l) said = i;
    }
    return { both, big: big / 60, said: said / 60 };
  });
  assert.ok(got.both === 0 && got.big > 6 && got.said > got.big && got.said < got.big + 1, JSON.stringify(got));
});

test('a signature on a note stands apart and underlined, none without it', async () => {
  await go('note');
  await shape(1280, 720, 1, false);
  const sign = await run(() => { const n = document.querySelector<HTMLElement>('.talk-sign')!, p = document.querySelector('.talk-line p')!.firstChild!, r = document.createRange(); r.selectNode(p); return { text: n.textContent, lower: n.getBoundingClientRect().top >= r.getBoundingClientRect().bottom - 2, line: parseFloat(getComputedStyle(n).borderBottomWidth) > 0 }; });
  assert.deepEqual(sign, { text: 'I.', lower: true, line: true });
  await run((ui) => { ui.story.world(ui.s); ui.s.emit('pickup', { kind: 'note', amount: 0, ref: '1-2.2', item: null }); ui.run(1); });
  assert.deepEqual(await run(() => [document.querySelector('.talk-line p')!.textContent, !!document.querySelector('.talk-sign')]), ["Don't eat the glowing ones. I checked. The blue ones neither.Enext", false]);
});

test('the layer cleans up everything', async () => {
  await go('chat-zahar');
  assert.deepEqual(await run((ui) => { ui.story.dispose(); return [document.querySelectorAll('.talk,.talk-hint,.talk-line').length, ui.screens.top?.id ?? '']; }), [0, '']);
  await page.waitForFunction(() => !document.querySelector('.talk-chat'));
  // A new window size doesn't touch a removed layer.
  await page.setViewportSize({ width: 1100, height: 700 });
  assert.deepEqual(problems, []);
});
