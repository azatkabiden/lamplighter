// F1 «Верный»: мир D и герой A2. Режимы: ?m=модель (просмотр) или ?shot=0|1|hero|ruins (кадр).
const Q = new URLSearchParams(location.search), log = (t) => fetch('/log', { method: 'POST', body: t });
const send = async () => { const c = document.querySelector('canvas'), b = await new Promise((r) => c.toBlob(r, 'image/png')); await fetch('/save?n=' + (Q.get('out') || 'x'), { method: 'POST', body: b }); };
addEventListener('error', (e) => log('ОШИБКА ' + e.message)); addEventListener('unhandledrejection', (e) => log('ОШИБКА ' + (e.reason?.stack || e.reason)));
const ce = console.error, cw = console.warn; console.error = (...a) => { ce(...a); log('E ' + a.join(' ').slice(0, 1800)); }; console.warn = (...a) => { cw(...a); log('W ' + a.join(' ').slice(0, 400)); }; console.info = (...a) => log(a.join(' '));
import { view } from './F1/view.js';
import { shot } from './F1/scene.js';
import { sheet } from './F1/sheet.js';
(async () => { const t = performance.now(); try { await (Q.has('sheet') ? sheet(Q) : Q.has('m') ? view() : shot(Q)); await send(); } catch (e) { await log('ОШИБКА ' + (e.stack || e)); } await log((Q.get('out') || 'x') + ' за ' + ((performance.now() - t) / 1000).toFixed(1) + 's'); await fetch('/next', { method: 'POST' }).then((r) => r.text()).then((u) => { if (u) location.href = u; }); })();
