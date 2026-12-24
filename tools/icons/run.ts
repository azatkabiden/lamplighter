// node tools/icons/run.ts [--force] [--sheet T41/all.png]
// Картинки интерфейса с моделей: public/icons/<вид>/<имя>.webp и список src/ui/kit/pictures.ts. Снимается только то, что изменилось.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { open, serve } from '../browser.ts';
import { cameraPrint, jobs, printOf, ROOT, type Job } from './jobs.ts';

const OUT = join(ROOT, 'public/icons'), LIST = join(ROOT, 'src/ui/kit/pictures.ts'), MADE = join(import.meta.dirname, 'made.json');
const nameOf = (j: Job): string => `${j.kind}/${j.id}`;
const fileOf = (name: string): string => join(OUT, name + '.webp');
const read = <T>(path: string, or: T): T => (existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : or);

const { values: o } = parseArgs({ options: { force: { type: 'boolean' }, sheet: { type: 'string' } } });
const all = jobs(), camera = cameraPrint(), was = read<Record<string, string>>(MADE, {});
const made = Object.fromEntries(all.map((j) => [nameOf(j), printOf(j, camera)]));
const stale = all.filter((j) => o.force || was[nameOf(j)] !== made[nameOf(j)] || !existsSync(fileOf(nameOf(j))));

if (stale.length || o.sheet) {
  const server = await serve(), { browser, page, problems } = await open(400, 300);
  try {
    await page.goto(`${server.url}/tools/icons/page.html`);
    await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready === true, undefined, { timeout: 120_000 });
    for (const job of stale) {
      const url = await page.evaluate((j) => (window as unknown as { shoot: (j: Job) => Promise<string> }).shoot(j), job);
      if (!url.startsWith('data:image/webp')) throw new Error(`${nameOf(job)}: браузер не отдал webp`);
      mkdirSync(dirname(fileOf(nameOf(job))), { recursive: true });
      writeFileSync(fileOf(nameOf(job)), Buffer.from(url.split(',')[1], 'base64'));
    }
    if (o.sheet) {
      const cells = all.map((j) => ({ name: nameOf(j), url: `data:image/webp;base64,${readFileSync(fileOf(nameOf(j))).toString('base64')}` }));
      const png = await page.evaluate((c) => (window as unknown as { sheet: (c: unknown, n: number) => Promise<string> }).sheet(c, 8), cells);
      const file = join(ROOT, 'shots', o.sheet);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
    }
  } finally {
    await browser.close();
    await server.close();
  }
  if (problems.length) throw new Error(problems.slice(0, 5).join('\n'));
}
// То, чего больше нет, убрать вместе с файлом.
for (const name of Object.keys(was)) if (!(name in made)) rmSync(fileOf(name), { force: true });
const list: Record<string, string[]> = {};
for (const j of all) (list[j.kind] ??= []).push(j.id);
writeFileSync(LIST, `/** Имена снимков с моделей по видам. Пишет tools/icons/run.ts, руками не править. */\nexport const pictures: Readonly<Record<string, readonly string[]>> = ${JSON.stringify(list)};\n`);
writeFileSync(MADE, JSON.stringify(made, null, 1) + '\n');
const bytes = all.reduce((n, j) => n + readFileSync(fileOf(nameOf(j))).length, 0);
console.log(`картинок ${all.length}, переснято ${stale.length}, всего ${(bytes / 1024 / 1024).toFixed(2)} МБ`);
