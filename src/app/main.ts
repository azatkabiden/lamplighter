import type { Sim } from '../core/api.ts';
import { starter } from '../sim/loot/index.ts';
import { createSim, loadSim, newProfile } from '../sim/sim.ts';
import { makeCapsules } from './capsules.ts';
import { findHost } from './host.ts';
import { makeInput } from './input.ts';
import { makeLoop } from './loop.ts';

declare global {
  interface Window { __ready?: boolean; __sim?: Sim }
}

const SLOT = 'slot1';
const query = new URLSearchParams(location.search);

async function main(): Promise<void> {
  const host = await findHost();
  const fresh = (): Sim => createSim({ kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed: Number(query.get('seed') ?? 1), conditions: [] }, starter(newProfile()));
  const text = query.has('new') ? null : await host.load(SLOT);
  let sim: Sim;
  // Временная проверка: перенос версий, суммы и копии делает T20 в app/save.
  try { sim = text ? loadSim(text) : fresh(); } catch (e) { console.info(`Сохранение не подошло: ${String(e)}`); sim = fresh(); }

  const canvas = document.querySelector('canvas')!;
  const view = makeCapsules(canvas, sim);
  view.resize();
  addEventListener('resize', view.resize);
  view.draw(0);
  const input = makeInput(view.ground);
  const loop = makeLoop(() => sim.step(input.read()), view.draw);

  const save = (last = false): Promise<void> => host.save(SLOT, sim.save(), last);
  host.listen((e) => {
    if (e.type === 'blur') loop.paused = true;
    else if (e.type === 'focus') loop.paused = false;
    else if (e.type === 'before-quit') void save(true).catch(() => {}).then(async () => { if ((await host.info()).kind === 'mac') await host.quit(); });
  });
  // Потерю видеокарты оболочка не видит: сохраняем и открываем страницу заново.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); void save().catch(() => {}).then(() => location.reload()); });

  const frame = (now: number): void => { loop.frame(now); window.__ready = true; requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  if (import.meta.env.DEV || query.has('dev')) window.__sim = sim;
}

void main();
