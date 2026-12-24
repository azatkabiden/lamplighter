// node tools/bot/replay.ts scene=1-1 bot=medium seed=7 [--stop 1234] [--browser | --page]
// node tools/bot/replay.ts .cache/bot/….rec …            повтор по записи ввода
// node --inspect-brk tools/bot/replay.ts … --stop 1234    отладчик встаёт прямо перед шагом
// Без ключей: дойти до шага, показать мир и сделать шаг. --browser: то же в Chromium и сверить. --page: страница, где шагают кнопкой. Код 1: ошибка есть или Chromium разошёлся с Node.
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { open as chromium, ROOT, serve } from '../browser.ts';
import { describe, follow, goTo, open } from './follow.ts';
import type { Trail } from './follow.ts';
import { readSave } from './save.ts';
import { codeMark } from './stamp.ts';

/** Прервали на полпути: свой кеш сервера за собой убрать. Chromium закроется вместе с процессом. */
function tidyUp(): void {
  for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]] as const) process.once(signal, () => process.exit(code));
  process.on('exit', () => rmSync(join(ROOT, `.cache/vite-${process.pid}`), { recursive: true, force: true }));
}

/** Тот же путь в Chromium. */
export async function inBrowser(what: string, stop: number): Promise<Trail> {
  const server = await serve(), { browser, page } = await chromium();
  try {
    await page.goto(`${server.url}/@vite/client`);
    return await page.evaluate(async ([url, text, n]) => ((await import(/* @vite-ignore */ url as string)) as typeof import('./follow.ts')).follow(text as string, n as number), [`${server.url}/tools/bot/follow.ts`, what, stop] as const);
  } finally {
    await browser.close();
    await server.close();
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2), flag = (key: string): boolean => { const i = args.indexOf(key); if (i >= 0) args.splice(i, 1); return i >= 0; };
  const at = args.indexOf('--stop'), stop = at < 0 ? 1e9 : Number(args.splice(at, 2)[1]), browser = flag('--browser'), page = flag('--page');
  const what = args.length === 1 && existsSync(args[0]) ? readFileSync(args[0], 'utf8') : args.join(' ');
  readSave(/(?:^|\s)save=(\S+)/.exec(what)?.[1]);
  if (page || browser) tidyUp();
  if (page) {
    const server = await serve();
    console.log(`${server.url}/tools/bot/page.html?stop=${stop}#${encodeURIComponent(what)}\nCtrl+C — закрыть`);
  } else {
    const play = open(what, codeMark());
    goTo(play, stop);
    console.log(describe(play));
    debugger;
    play.step();
    const f = play.result.found;
    console.log(f ? `шаг ${f.step}, ${f.kind}: ${f.what}${f.stack ? `\n${f.stack}` : ''}` : `шаг ${play.game.steps - 1} прошёл без ошибок`);
    if (f) process.exitCode = 1;
    if (browser) {
      const own = follow(what, stop), theirs = await inBrowser(what, stop), same = JSON.stringify([own.marks, own.steps, own.last, own.found?.kind, own.found?.step]) === JSON.stringify([theirs.marks, theirs.steps, theirs.last, theirs.found?.kind, theirs.found?.step]);
      console.log(`Chromium: шаг ${theirs.steps}, отпечаток ${theirs.last}, ${theirs.found ? `${theirs.found.kind}: ${theirs.found.what}` : 'без ошибок'}\nNode:     шаг ${own.steps}, отпечаток ${own.last}\n${same ? `совпало, отметок ${own.marks.length}` : `разошлось на отметке ${own.marks.findIndex((v, i) => v !== theirs.marks[i])}`}`);
      if (!same) process.exitCode = 1;
    }
  }
}
