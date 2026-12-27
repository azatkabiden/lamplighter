// Headless browser for screenshots and checks. FONAR_CHROME sets a custom path.
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const cache = join(homedir(), '.cache/ms-playwright');
const played = (existsSync(cache) ? readdirSync(cache) : []).filter((d) => d.startsWith('chromium')).sort().reverse()
  .flatMap((d) => ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell', 'chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(cache, d, p)));
export const CHROME = [process.env.FONAR_CHROME ?? '', join(homedir(), '.local/bin/chrome-headless-shell'), ...played, '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p));
