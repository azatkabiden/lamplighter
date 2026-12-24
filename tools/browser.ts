// Общее для снимков и сверок: сервер разработки и Chromium без окна на SwiftShader.
import { existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';

export const ROOT = resolve(import.meta.dirname, '..');

export async function serve(): Promise<{ url: string; close: () => Promise<void> }> {
  // Свой кеш на процесс: параллельные запуски иначе портят его друг другу.
  const server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: `.cache/vite-${process.pid}`, logLevel: 'warn', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  await server.listen();
  const at = server.httpServer!.address();
  return {
    url: `http://127.0.0.1:${typeof at === 'object' && at ? at.port : 0}`,
    close: async () => { await server.close(); rmSync(join(ROOT, `.cache/vite-${process.pid}`), { recursive: true, force: true }); },
  };
}

/** problems собирает ошибки консоли, предупреждения и неотданные файлы. */
export async function open(width = 1280, height = 720, scale = 1): Promise<{ browser: Browser; page: Page; problems: string[] }> {
  const dir = join(homedir(), '.cache/ms-playwright/chromium-1260');
  const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(dir, p)).concat('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome').find(existsSync);
  if (!bin) throw new Error(`Нет Chromium в ${dir}`);
  const launch = (): Promise<Browser> => chromium.launch({ executablePath: bin, timeout: 40_000, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'] });
  // Обновление Chrome на диске или занятая машина роняют запуск: один повтор.
  const browser = await launch().catch(async () => { await new Promise((ok) => setTimeout(ok, 2000)); return launch(); });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  const problems: string[] = [];
  page.on('console', (m) => {
    // Проверка /api на сервере разработки честно получает 404; медленный readPixels есть только у SwiftShader.
    if (m.location().url.includes('/api/') || m.text().includes('GPU stall due to ReadPixels')) return;
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`исключение: ${e.stack ?? e.message}`));
  return { browser, page, problems };
}
