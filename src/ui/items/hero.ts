import { svg } from '../kit/index.ts';

/** Рисованный герой: стоит, пока сборка не даст живую модель. Приметы те же: красный капюшон, жёлтый шарф, фонарь. */
const HERO = `<svg viewBox="0 0 240 320" fill="none" stroke="#130c11" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
<defs><radialGradient id="hero-glow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".85"/><stop offset=".4" stop-color="#ffb04a" stop-opacity=".28"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient>
<linearGradient id="hero-cape" x1="0" x2="1"><stop offset="0" stop-color="#8f2618"/><stop offset=".55" stop-color="#c23f25"/><stop offset="1" stop-color="#e8693a"/></linearGradient>
<linearGradient id="hero-face" x1="0" x2="1"><stop offset="0" stop-color="#d99a72"/><stop offset="1" stop-color="#ffd3a4"/></linearGradient></defs>
<ellipse cx="116" cy="304" rx="76" ry="9" fill="#130c1188" stroke="none"/>
<path fill="#5a3a4c" d="M86 232h29l-3 48H88zM121 232h29l-4 48h-24z"/>
<path fill="#7d4322" d="M84 268h32v22c0 6-3 10-9 10H76c-3-9 2-15 10-18zM120 268h32l-1 14c8 3 13 9 10 18h-32c-6 0-9-4-9-10z"/>
<path fill="#a8602f" d="M82 262h36v11H82zM118 262h36v11h-36z"/>
<path fill="#2c3540" d="M78 168h78l6 74c-26 8-64 8-90 0z"/>
<path fill="#7d4322" d="M75 214h84l1 11H74z"/><path fill="#e0a53f" d="M106 210h22v19h-22z"/><path fill="#2c3540" d="M112 215h10v9h-10z"/>
<path fill="#33505a" d="M70 176c-15 12-22 28-22 44l17 5c3-14 9-24 18-32zM164 176c14 4 26 9 36 4l5 15c-14 8-30 6-43 1z"/>
<path fill="#7d4322" d="M46 214l21 6-4 20c-3 8-19 6-20-3zM194 176l12-5c10-1 16 12 8 19l-12 8z"/>
<path fill="url(#hero-cape)" d="M84 142c-24 14-37 38-41 66 18 9 38 11 55 5l19-46 20 46c18 6 37 3 54-7-4-27-19-50-41-64z"/>
<path stroke="#ffc24a" stroke-width="3" d="M49 201c16 7 31 8 45 4M143 205c14 4 28 1 42-6"/>
<path fill="#e0a53f" d="M78 143c16 14 62 14 78 0l4 15c-20 18-66 18-86 0z"/>
<path fill="#f2bd54" d="M128 160l20-4 16 50-7 5-6-4-4 7-6-5-5 5z"/><path stroke="#b67a22" stroke-width="3" d="M137 180l17-5M141 193l17-5"/>
<path fill="url(#hero-cape)" d="M117 14c-14-2-24 5-32 15-22 20-32 48-29 77 3 25 23 44 61 44s58-19 61-44c3-32-10-62-33-80-8-8-17-11-28-12z"/>
<path fill="#7a2014" d="M117 42c-27 0-41 24-41 52 0 27 16 45 41 45s41-18 41-45c0-28-14-52-41-52z"/>
<path fill="url(#hero-face)" d="M117 52c-22 0-33 20-33 43 0 24 14 39 33 39s33-15 33-39c0-23-11-43-33-43z"/>
<path fill="#6e3420" d="M84 92c-3-28 14-43 34-43 20 0 34 16 32 43-6-5-9-12-10-20-6 7-14 9-21 8l4-8c-9 9-22 11-31 8-3 4-5 8-8 12z"/>
<path fill="#fff6e4" stroke-width="3" d="M92 99c0-8 4-13 9-13s9 5 9 13-4 12-9 12-9-4-9-12zM125 99c0-8 4-13 9-13s9 5 9 13-4 12-9 12-9-4-9-12z"/>
<g stroke="none"><ellipse cx="102" cy="100" rx="6" ry="8" fill="#2f7d86"/><ellipse cx="134" cy="100" rx="6" ry="8" fill="#2f7d86"/><ellipse cx="102" cy="101" rx="3" ry="5" fill="#130c11"/><ellipse cx="134" cy="101" rx="3" ry="5" fill="#130c11"/><circle cx="104" cy="96" r="2.3" fill="#fff"/><circle cx="136" cy="96" r="2.3" fill="#fff"/><circle cx="92" cy="115" r="5" fill="#e8794a66"/><circle cx="143" cy="115" r="5" fill="#ff9a5a88"/></g>
<path stroke="#7a3a22" stroke-width="3" d="M110 122c5 4 11 4 16 0M117 108l-2 5h4"/>
<path stroke="#ffc24a" stroke-width="3" stroke-dasharray="2 9" d="M69 104c-3-34 16-72 48-76 32 4 51 42 48 76"/>
<circle class="glow" cx="209" cy="228" r="66" fill="url(#hero-glow)" stroke="none"/>
<path stroke="#6b451a" stroke-width="5" d="M196 208c0-22 26-22 26 0"/><path fill="#6b451a" d="M190 212l19-12 19 12-3 6h-32z"/><path fill="#ffe3a0" d="M193 218h32l3 32h-38z"/><path fill="#ff8d3a" stroke="none" d="M209 224c8 8 9 13 6 19-3 5-10 5-12 0-2-6 5-9 6-19z"/><path stroke="#6b451a" d="M204 218l-2 32M214 218l2 32"/><path fill="#6b451a" d="M187 249h44v8h-44z"/>
</svg>`;
export const drawnHero = (): HTMLElement => svg(HERO, 'drawn');
