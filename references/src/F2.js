// Variant F2 "Rich". Modes: ?m=model (viewer) or ?shot=0|1|hero|ruins (frame).
const Q = new URLSearchParams(location.search), log = (t) => fetch('/log', { method: 'POST', body: t });
const send = async () => { const c = document.querySelector('canvas'), b = await new Promise((r) => c.toBlob(r, 'image/png')); await fetch('/save?n=' + (Q.get('out') || 'x'), { method: 'POST', body: b }); };
addEventListener('error', (e) => log('ERROR ' + e.message)); addEventListener('unhandledrejection', (e) => log('ERROR ' + (e.reason?.stack || e.reason)));
const ce = console.error, cw = console.warn; console.error = (...a) => { ce(...a); log('E ' + a.join(' ').slice(0, 1800)); }; console.warn = (...a) => { cw(...a); log('W ' + a.join(' ').slice(0, 400)); }; console.info = (...a) => log(a.join(' '));
import { view } from './F2/view.js';
import { shot } from './F2/scene.js';
(async () => { const t = performance.now(); try { await (Q.has('m') ? view() : shot(Q)); await send(); } catch (e) { await log('ERROR ' + (e.stack || e)); } await log((Q.get('out') || 'x') + ' in ' + ((performance.now() - t) / 1000).toFixed(1) + 's'); await fetch('/next', { method: 'POST' }).then((r) => r.text()).then((u) => { if (u) location.href = u; }); })();
