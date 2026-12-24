// Запуск Chrome для проверок ui и app. Обновление Chrome на диске или занятая машина роняют запуск: у него есть предел времени и один повтор.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import type { Browser, BrowserServer } from 'playwright-core';

const LIMIT = 40_000, PAUSE = 2000;
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).concat('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome').find(existsSync);
/** Настоящая видеокарта на Mac, программная на Linux. */
export const GPU: readonly string[] = process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

export async function twice<T>(go: () => Promise<T>, pause = PAUSE): Promise<T> {
  try { return await go(); } catch (e) {
    console.error(`повтор запуска: ${(e as Error).message.split('\n')[0]}`);
    await new Promise((ok) => setTimeout(ok, pause));
    return go();
  }
}
export const launch = (args: readonly string[] = []): Promise<Browser> => twice(() => chromium.launch({ executablePath: bin, args: [...args], timeout: LIMIT }));
/** Отдельным процессом: его можно убить посреди записи. */
export const launchServer = (): Promise<BrowserServer> => twice(() => chromium.launchServer({ executablePath: bin, timeout: LIMIT }));
