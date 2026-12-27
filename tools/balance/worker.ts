import { parentPort, workerData } from 'node:worker_threads';
import type { Job } from './jobs.ts';

/** Measurement thread. Numbers change before loading sim, so it's imported here, not at the top. */
export interface Setup { set: string[]; plant: string }
const { set, plant } = workerData as Setup, port = parentPort!;
const { change } = await import('./change.ts');
set.forEach(change);
const patch = plant ? (await import('./plant.ts')).plant(plant) : null;
const { patches } = await import('./build.ts');
if (patch) patches.push(patch);
const { runJob } = await import('./jobs.ts');
port.on('message', (job: Job) => {
  try { port.postMessage([runJob(job)]); } catch (e) { port.postMessage([null, `${JSON.stringify(job)}: ${(e as Error).stack}`]); }
});
