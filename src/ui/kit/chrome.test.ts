// Chrome launch for ui and app checks. A Chrome update on disk or a busy machine breaks the launch: it has a time limit and one retry.
import { CHROME } from '../../../tools/chrome.ts';
import { chromium } from 'playwright-core';
import type { Browser, BrowserServer } from 'playwright-core';

const LIMIT = 40_000, PAUSE = 2000;
/** Real GPU on Mac, software on Linux. */
export const GPU: readonly string[] = process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

export async function twice<T>(go: () => Promise<T>, pause = PAUSE): Promise<T> {
  try { return await go(); } catch (e) {
    console.error(`launch retry: ${(e as Error).message.split('\n')[0]}`);
    await new Promise((ok) => setTimeout(ok, pause));
    return go();
  }
}
export const launch = (args: readonly string[] = []): Promise<Browser> => twice(() => chromium.launch({ executablePath: CHROME, args: [...args], timeout: LIMIT }));
/** Separate process: it can be killed mid-write. */
export const launchServer = (): Promise<BrowserServer> => twice(() => chromium.launchServer({ executablePath: CHROME, timeout: LIMIT }));
