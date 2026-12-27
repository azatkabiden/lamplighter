import type { Sim } from '../core/api.ts';
import { t } from '../core/text.ts';
import { choose, remember, use } from '../lang/index.ts';
import type { Stage } from '../view/stage/index.ts';
import { findHost } from './host.ts';
import { loadSettings } from './save/settings.ts';

declare global {
  /** For checks: the place is open and drawn; the world and the stage exist only in development and with ?dev. */
  interface Window { __ready?: boolean; __sim?: Sim; __stage?: Stage }
}

/** The language comes first: texts are read while the game modules load. */
async function start(): Promise<void> {
  const asked = new URLSearchParams(location.search).get('lang');
  await use(choose(null, navigator.languages));
  const host = await findHost().catch(() => null), settings = host && await loadSettings(host);
  const lang = asked === 'en' || asked === 'ru' ? asked : choose(settings, navigator.languages);
  await use(lang);
  if (settings && !asked) remember(settings, lang);
  document.title = t('Lamplighter');
  await (await import('./game/index.ts')).startGame(document.querySelector('canvas')!, host, settings);
}

start().catch((e: unknown) => {
  console.error(e);
  const p = document.createElement('p');
  p.setAttribute('role', 'alert');
  p.style.cssText = 'position:fixed;inset:0;margin:0;display:grid;place-content:center;text-align:center;padding:24px;background:#1b1512;color:#f3e3c3;font:20px/1.5 system-ui;z-index:9999';
  p.textContent = t`The game didn't start: ${e instanceof Error ? e.message : String(e)}`;
  document.body.append(p);
});
