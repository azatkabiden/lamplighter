import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { codeMark } from '../bot/stamp.ts';

/** Замеры идут на неподвижной копии исходников: соседи правят игру и ботов, и посреди прогона числа бы поехали. */
const HERE = resolve(import.meta.dirname, '../..');
export const ROOT = process.env.BALANCE_ROOT ?? HERE;
export const OUT = join(ROOT, '.cache/balance');
export const frozen = (): boolean => !!process.env.BALANCE_ROOT;
export const version = (): string => process.env.BALANCE_VERSION ?? 'без копии';

const alive = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch { return false; } };
export async function runFrozen(args: string[]): Promise<number> {
  const dir = join(OUT, `copy-${process.pid}`), git = (...a: string[]): string => execFileSync('git', ['-C', HERE, ...a], { encoding: 'utf8' }).trim();
  // Копии прерванных прогонов.
  if (existsSync(OUT)) for (const f of readdirSync(OUT)) if (/^copy-\d+$/.test(f) && !alive(Number(f.slice(5)))) rmSync(join(OUT, f), { recursive: true });
  mkdirSync(join(dir, 'tools'), { recursive: true });
  const loose = readdirSync(join(HERE, 'tools')).filter((f) => f.endsWith('.ts')).map((f) => `tools/${f}`);
  for (const part of ['src', 'tools/bot', 'tools/balance', ...loose]) cpSync(join(HERE, part), join(dir, part), { recursive: true, filter: (f) => !f.endsWith('.test.ts') });
  const dirty = git('status', '--porcelain', '--', 'src', 'tools/bot').split('\n').filter(Boolean).length, version = `${git('rev-parse', '--short', 'HEAD')}, отпечаток игры ${codeMark(dir)}${dirty ? `, несохранённых в git файлов src и tools/bot: ${dirty}` : ''}`;
  const child = spawn(process.execPath, [join(dir, 'tools/balance/run.ts'), ...args], { cwd: dir, stdio: 'inherit', env: { ...process.env, BALANCE_ROOT: HERE, BALANCE_VERSION: version } });
  for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => child.kill(sig));
  const code = await new Promise<number>((ok) => { child.on('exit', (c) => ok(c ?? 1)); });
  if (dir.startsWith(OUT + sep)) rmSync(dir, { recursive: true, force: true });
  return code;
}
