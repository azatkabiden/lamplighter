import type { Sim } from '../core/api.ts';
import type { Stage } from '../view/stage/index.ts';
import { startGame } from './game/index.ts';

declare global {
  /** Для проверок: место открыто и нарисовано; мир и сцена есть только при разработке и с ?dev. */
  interface Window { __ready?: boolean; __sim?: Sim; __stage?: Stage }
}

startGame(document.querySelector('canvas')!).catch((e: unknown) => {
  console.error(e);
  const p = document.createElement('p');
  p.setAttribute('role', 'alert');
  p.style.cssText = 'position:fixed;inset:0;margin:0;display:grid;place-content:center;text-align:center;padding:24px;background:#1b1512;color:#f3e3c3;font:20px/1.5 system-ui;z-index:9999';
  p.textContent = `Игра не запустилась: ${e instanceof Error ? e.message : String(e)}`;
  document.body.append(p);
});
