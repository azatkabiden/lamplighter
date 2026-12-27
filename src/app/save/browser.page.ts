// Page for browser.test.ts: real writing and loading in Chromium via serve.py.
import type { Sim } from '../../core/api.ts';
import { emptyInput } from '../../sim/examples/fight.ts';
import { findHost } from '../host.ts';
import type { Host } from '../host.ts';
import { crowded } from './crowd.ts';
import { unseal } from './format.ts';
import { makeSaves } from './index.ts';
import type { Saves } from './index.ts';

const query = new URLSearchParams(location.search);
/** Written to disk for sure: the check takes this before the interruption. */
declare function acked(count: number): void;

/** One progress step: chest mark, item and counter must be saved together. */
function progress(s: Sim): void {
  const c = s.w.profile.counters;
  c.try = (c.try ?? 0) + 1;
  s.w.run.opened.push(`try-${c.try}`);
  s.w.profile.embers = c.try * 10;
}

/** Handover: a window waits to be called, and on leaving adds 1 at the very last moment. */
function relay(host: Host, saves: Saves): void {
  const grab = async (): Promise<number> => {
    const got = await saves.open(1);
    if (got.state !== 'ok' || !got.loaded.sim) throw new Error(got.state);
    const { writer, loaded: { sim } } = got, c = sim.w.profile.counters, came = c.try ?? 0;
    host.listen((e) => { if (e.type === 'before-quit') { c.try = came + 1; writer.last(); } });
    writer.use(sim);
    void writer.flush();
    return came;
  };
  Object.assign(window, { grab, result: {} });
}

async function main(): Promise<void> {
  const host = await findHost(), saves = makeSaves(host);
  if (query.has('relay')) return relay(host, saves);
  const opening = await saves.open(1);
  if (opening.state === 'busy') return void Object.assign(window, { result: { state: 'busy', removed: (await saves.remove(1)).state, created: (await saves.create(1)).state } });
  let sim: Sim, writer;
  if (opening.state === 'empty') {
    const made = await saves.create(1);
    if (made.state !== 'ok') throw new Error(made.state);
    writer = made.writer;
    sim = crowded();
    sim.w.profile.embers = 0;
    sim.w.run.opened.length = 0;
  } else if (opening.state === 'ok' && opening.loaded.sim) { writer = opening.writer; sim = opening.loaded.sim; } else throw new Error(JSON.stringify(opening));
  const { profile, hero } = sim.w, me = sim.hero.actor();
  Object.assign(window, { sim, writer, result: { state: 'ok', count: profile.counters.try ?? 0, tick: sim.w.tick, hp: me.hp, flash: hero.flash } });

  host.listen((e) => {
    if (e.type !== 'before-quit') return;
    // Damage taken after the last common write.
    sim.hero.actor().hp = 12.5;
    sim.w.hero.flash = 3;
    localStorage.setItem('left', JSON.stringify({ tick: sim.w.tick, count: sim.w.profile.counters.try ?? 0 }));
    writer.last();
  });
  if (query.has('hold')) { writer.use(sim); await writer.flush(); return; }

  /** A write takes four frames in a row, between writes a frame costs nothing. costs[step] are the costs of that step. */
  const costs: number[][] = [[], [], [], []];
  let step = 0;
  Object.assign(window, { costs });
  writer.use(sim);
  // Frames more often than the screen: an interruption should hit a write, not the gap between.
  let now = 0;
  const loop = new MessageChannel();
  loop.port1.onmessage = () => {
    if (!query.has('calm')) { progress(sim); writer.use(sim); }
    if (query.has('steps')) sim.step(emptyInput());
    const t = performance.now();
    writer.frame((now += 1000));
    const spent = performance.now() - t;
    if (spent > 0.05) costs[step++ % 4].push(spent); else step = 0;
    setTimeout(() => loop.port2.postMessage(0), 1);
  };
  loop.port2.postMessage(0);
  // What is surely on disk we ask the disk itself.
  if (!query.has('calm')) {
    for (;;) {
      const f = unseal((await host.load('slot1')) ?? '');
      if (f.state === 'ok') acked((JSON.parse(f.body) as { w: Sim['w'] }).w.profile.counters.try ?? 0);
      await new Promise((r) => setTimeout(r, 15));
    }
  }
}
void main();
