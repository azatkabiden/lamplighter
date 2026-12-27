// Test runner: each file its own process, with time limit and on-screen progress. node --test would wait for a hung file forever.
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';

export interface Ran { code: number; text: string; /** Killed: time ran out. */ late: boolean }
const alive = new Set<ChildProcess>();
/** The whole group: with Chrome and python the file spawned. */
const stop = (p: ChildProcess, how: NodeJS.Signals): void => { try { process.kill(-p.pid!, how); } catch { /* already gone */ } };
/** We were interrupted: leave nobody behind. */
for (const [how, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]] as const) process.once(how, () => { for (const p of alive) stop(p, 'SIGTERM'); setTimeout(() => process.exit(code), 1500); });
process.on('exit', () => { for (const p of alive) stop(p, 'SIGKILL'); });

/** Command in its own group. limit in seconds: first ask to quit so Chrome closes too, then kill. */
export function run(cmd: string, args: string[], cwd: string, limit = 900): Promise<Ran> {
  return new Promise((done) => {
    // Otherwise node --test inside a test decides it's nested and keeps silent.
    const { NODE_TEST_CONTEXT: _, ...env } = process.env, p = spawn(cmd, args, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '', late = false, hard: NodeJS.Timeout | undefined;
    alive.add(p);
    const soft = setTimeout(() => { late = true; stop(p, 'SIGTERM'); hard = setTimeout(() => stop(p, 'SIGKILL'), 4000); }, limit * 1000);
    const end = (code: number): void => { clearTimeout(soft); clearTimeout(hard); alive.delete(p); done({ code: late ? 1 : code, text, late }); };
    p.stdout.on('data', (d: Buffer) => { text += d; });
    p.stderr.on('data', (d: Buffer) => { text += d; });
    p.on('error', (e) => { text += String(e); end(1); });
    // The file ended but its children hold the output: don't wait for them.
    p.on('exit', (code) => { setTimeout(() => { stop(p, 'SIGKILL'); p.stdout.destroy(); p.stderr.destroy(); end(code ?? 1); }, 200); });
  });
}

/** A Mac dislikes more than two browsers at once: one GPU. */
const BROWSERS = 2;
/** One with Chrome takes two of ten slots. One measuring milliseconds goes last, when the machine is free. */
type Kind = 'chrome' | 'quiet' | 'plain';
const kindOf = (root: string, file: string): Kind => {
  const code = readFileSync(join(root, file), 'utf8');
  return /stand\.test\.ts'|chrome\.test\.ts'|tools\/browser\.ts'|playwright-core'|\.\/fingerprint\.ts'/.test(code) ? 'chrome' : /performance\.now\(|-ms\b|\bms'/.test(code) ? 'quiet' : 'plain';
};
export interface PoolOptions { /** Seconds per file. Timed out: one more try. */ limit: number; /** Slots. */ slots?: number; say?(line: string): void }

/** Files in a batch: long ones first, by past timings. Returns the failed. */
export async function pool(root: string, files: string[], o: PoolOptions): Promise<{ file: string; text: string }[]> {
  const memo = join(root, '.cache/check/times.json'), say = o.say ?? ((t: string): void => console.log(t)), slots = o.slots ?? Math.max(2, availableParallelism() - 2);
  let times: Record<string, number> = {};
  try { times = JSON.parse(readFileSync(memo, 'utf8')) as Record<string, number>; } catch { /* first run */ }
  const kinds = new Map(files.map((f) => [f, kindOf(root, f)])), left = [...files].sort((a, b) => (times[b] ?? 20) - (times[a] ?? 20)), bad: { file: string; text: string }[] = [], going = new Map<string, number>(), from = performance.now();
  const since = (t: number): number => Math.round((performance.now() - t) / 1000);
  let used = 0, browsers = 0, done = 0, wake = (): void => {};
  const one = async (file: string): Promise<void> => {
    const at = performance.now();
    going.set(file, at);
    const go = (): Promise<Ran> => run(process.execPath, ['--test-reporter=spec', file], root, o.limit);
    let r = await go();
    if (r.late) { say(`  ${file}: did not finish in ${o.limit} s, once more`); r = await go(); }
    going.delete(file);
    done++;
    times[file] = Math.round((performance.now() - at) / 100) / 10;
    if (r.code) { bad.push({ file, text: r.late ? `${file}: did not finish in ${o.limit} s twice\n${r.text.slice(-1500)}` : `${file}:\n${r.text.slice(Math.max(0, r.text.indexOf('failing tests:'))).trim()}` }); say(`  ✗ ${file}`); }
  };
  const beat = setInterval(() => say(`  ${done} of ${files.length}, ${since(from)} s. Running: ${[...going].sort((a, b) => a[1] - b[1]).slice(0, 4).map(([f, t]) => `${f} ${since(t)} s`).join(', ')}`), 15_000);
  for (const quiet of [false, true]) {
    const list = left.filter((f) => (kinds.get(f) === 'quiet') === quiet), room = quiet ? Math.min(2, slots) : slots;
    while (list.length || used) {
      const i = list.findIndex((f) => (kinds.get(f) !== 'chrome' || browsers < BROWSERS) && used + (kinds.get(f) === 'chrome' ? 2 : 1) <= Math.max(room, used ? 0 : 2));
      if (i < 0) { await new Promise<void>((ok) => { wake = ok; }); continue; }
      const [file] = list.splice(i, 1), cost = kinds.get(file) === 'chrome' ? 2 : 1;
      used += cost; browsers += cost - 1;
      void one(file).finally(() => { used -= cost; browsers -= cost - 1; wake(); });
    }
  }
  clearInterval(beat);
  mkdirSync(dirname(memo), { recursive: true });
  writeFileSync(memo, JSON.stringify(times));
  if (files.length > 1) say(`  checks: ${files.length} files in ${since(from)} s, the slowest ${[...files].sort((a, b) => times[b] - times[a]).slice(0, 5).map((f) => `${f} ${Math.round(times[f])} s`).join(', ')}`);
  return bad;
}
