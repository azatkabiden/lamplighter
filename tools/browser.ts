// Shared for screenshots and checks: dev server and headless Chromium on SwiftShader.
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import { CHROME } from './chrome.ts';

export const ROOT = resolve(import.meta.dirname, '..');

export async function serve(): Promise<{ url: string; close: () => Promise<void> }> {
  // Own cache per process: parallel launches otherwise corrupt each other's.
  const server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: `.cache/vite-${process.pid}`, logLevel: 'warn', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  await server.listen();
  const at = server.httpServer!.address();
  return {
    url: `http://127.0.0.1:${typeof at === 'object' && at ? at.port : 0}`,
    close: async () => { await server.close(); rmSync(join(ROOT, `.cache/vite-${process.pid}`), { recursive: true, force: true }); },
  };
}

/** problems collects console errors, warnings and unserved files. */
export async function open(width = 1280, height = 720, scale = 1): Promise<{ browser: Browser; page: Page; problems: string[] }> {
  if (!CHROME) throw new Error('No Chromium: install it or set the path in FONAR_CHROME');
  const launch = (): Promise<Browser> => chromium.launch({ executablePath: CHROME, timeout: 40_000, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'] });
  // A Chrome update on disk or a busy machine breaks launch: one retry.
  const browser = await launch().catch(async () => { await new Promise((ok) => setTimeout(ok, 2000)); return launch(); });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  const problems: string[] = [];
  page.on('console', (m) => {
    // A /api check on the dev server honestly gets 404; slow readPixels exists only with SwiftShader.
    if (m.location().url.includes('/api/') || m.text().includes('GPU stall due to ReadPixels')) return;
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`exception: ${e.stack ?? e.message}`));
  return { browser, page, problems };
}
