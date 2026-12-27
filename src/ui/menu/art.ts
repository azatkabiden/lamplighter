import { color } from '../kit/tokens.ts';
import type { Place } from './host.ts';

/**
 * Place drawings: world map, save cards, loading. Until there are shots from real worlds, they stand in.
 * Same technique as the kit glyphs: hewn patches, one dark outline, light side on the left.
 */
interface Paint { sky: [string, string]; far: string; mid: string; near: string; leaf: string; leaf2: string; trunk: string; spark: string }
/** Cold and warm look from STYLE. */
const LOOK: Record<Place, [cold: Paint, warm: Paint]> = {
  forest: [{ sky: ['#172a4e', '#3b6f86'], far: '#2a5264', mid: '#214a4c', near: '#173536', leaf: '#2f6b5c', leaf2: '#4b9078', trunk: '#4a3328', spark: '#8fe6e0' },
    { sky: ['#e98b4a', '#ffd98c'], far: '#c98f4c', mid: '#8d8a3c', near: '#566327', leaf: '#6f8f38', leaf2: '#b3b84f', trunk: '#7a4a29', spark: '#ffe9a8' }],
  swamp: [{ sky: ['#17302f', '#6f8d7c'], far: '#4d6f63', mid: '#2f5148', near: '#1b3531', leaf: '#3f6a50', leaf2: '#6b8f66', trunk: '#3a3027', spark: '#c4f0a8' },
    { sky: ['#e58f8a', '#ffd9b0'], far: '#cf9a84', mid: '#8f8a5e', near: '#56643f', leaf: '#7c9150', leaf2: '#b9bd70', trunk: '#6d4634', spark: '#fff0b8' }],
  mines: [{ sky: ['#1d1430', '#4a3a72'], far: '#40325f', mid: '#2f2448', near: '#1d1730', leaf: '#7a5cc4', leaf2: '#b49af0', trunk: '#4a3a3a', spark: '#c9b0ff' },
    { sky: ['#5a3340', '#eea85a'], far: '#8d5a4c', mid: '#66403c', near: '#3f2a2c', leaf: '#e59a3c', leaf2: '#ffd98a', trunk: '#7a4a29', spark: '#ffe0a0' }],
  pass: [{ sky: ['#2b4a78', '#b4d2e6'], far: '#9db9d3', mid: '#7f9fc0', near: '#567799', leaf: '#dfeaf4', leaf2: '#ffffff', trunk: '#5a4a48', spark: '#ffffff' },
    { sky: ['#3c5a8c', '#f0a9b4'], far: '#c9a6bd', mid: '#a98db0', near: '#76678f', leaf: '#ffeede', leaf2: '#ffffff', trunk: '#7a4a3a', spark: '#bff5cf' }],
  city: [{ sky: ['#20283c', '#66768c'], far: '#4c5a70', mid: '#39455a', near: '#232c3c', leaf: '#55647c', leaf2: '#8796ab', trunk: '#3a3f4c', spark: '#a8c4dc' },
    { sky: ['#4a2f56', '#ec9c62'], far: '#8a5a68', mid: '#67465a', near: '#402f42', leaf: '#a8624a', leaf2: '#dc9660', trunk: '#5a3a3a', spark: '#ffd98a' }],
  camp: [{ sky: ['#101a33', '#2c4a66'], far: '#1f3d4e', mid: '#19333c', near: '#12262b', leaf: '#24504a', leaf2: '#3d7564', trunk: '#4a3328', spark: '#8fd0f5' },
    { sky: ['#2c3560', '#e08a54'], far: '#6a5a5c', mid: '#4d5a3e', near: '#34432b', leaf: '#5f7a3a', leaf2: '#a0a850', trunk: '#7a4a29', spark: '#ffe0a0' }],
  abyss: [{ sky: ['#0a0810', '#2a1c40'], far: '#251a38', mid: '#1a1228', near: '#100b19', leaf: '#4a357a', leaf2: '#7c5cc0', trunk: '#2a2030', spark: '#9a7cf0' },
    { sky: ['#1a1024', '#7a4048'], far: '#4a2c40', mid: '#33203a', near: '#1f1426', leaf: '#8a5a5a', leaf2: '#dc9660', trunk: '#4a3038', spark: '#ffbe58' }],
};

function dice(seed: number): (a: number, b: number) => number {
  let t = seed;
  return (a, b) => { t = (t * 1664525 + 1013904223) >>> 0; return a + (t / 4294967296) * (b - a); };
}
const n1 = (v: number): string => String(Math.round(v * 10) / 10);
const path = (d: string, fill: string, more = ''): string => `<path d="${d}" fill="${fill}"${more}/>`;
const at = (x: number, y: number, k: number, inner: string): string => `<g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(k * 10) === '0' ? k : Math.round(k * 100) / 100})">${inner}</g>`;

/** Place item, stands at (0, 0), about 40 tall. */
const GLYPH: Record<'fir' | 'willow' | 'reed' | 'crystal' | 'peak' | 'house' | 'mushroom' | 'tent', (p: Paint, lit: boolean) => string> = {
  fir: (p) => path('M-3 0h6v-8h-6z', p.trunk) + path('M0-44l9 15-4-1 9 13-5-1 7 12c-10 4-22 4-32 0l7-12-5 1 9-13-4 1z', p.leaf) + path('M0-44l-9 15 4-1-9 13 5-1-7 12c4 1.500 8 2.500 11 2.500C-3-8-2-24 0-44z', p.leaf2, ' stroke="none" opacity=".75"'),
  willow: (p) => path('M-3 0c2-10 1-16-3-22l5 3 3-7 1 9 5-3c-5 6-5 12-4 20z', p.trunk) + path('M0-42c14-1 22 8 21 20l-3 12-3-9-4 13-3-14-6 10-4-11-6 12-3-12-5 9-4-11C-21-34-12-42 0-42z', p.leaf) + path('M-2-38c-9 1-14 6-15 13l4-5 3 5 5-7 5 4c2-5 2-9-2-10z', p.leaf2, ' stroke="none" opacity=".75"'),
  reed: (p) => `<path d="M-6 0c0-9-2-14-5-19M0 0v-24M6 0c0-8 2-13 6-17" fill="none" stroke="${p.leaf2}" stroke-width="2.500"/>` + path('M-13-19l3-7 2 7-2 4zM-2-22l2-9 2 9-2 5zM10-15l3-7 2 6-3 5z', p.trunk),
  crystal: (p) => path('M-4 0l-13-4 1-13 7-7 7 8z', p.leaf) + path('M4 0l12-5 2-12-6-6-7 7z', p.leaf) + path('M-8 0l-1-26 9-16 9 16-1 26z', p.leaf) + path('M-8 0l-1-26 9-16-2 17-1 25z', p.leaf2, ' stroke="none" opacity=".8"'),
  peak: (p) => path('M-34 0l22-40 8 10 10-16 28 46z', p.far) + path('M-12-40l8 10 10-16 9 15-6-2-4 7-6-6-6 7-7-6-7 3z', p.leaf2),
  house: (p, lit) => path('M-13 0v-23h26v23z', p.leaf) + path('M-17-22L-2-42 17-22z', p.near) + path('M5-40h6v13l-6-6z', p.trunk) + path('M-8-17h6v8h-6zM3-17h6v8h-6z', lit ? '#ffc766' : '#182030'),
  mushroom: (p, lit) => path('M-3 0c1-6 0-9-1-13h8c-1 4-1 8 0 13z', '#e9dcc0') + path('M-14-12c1-16 27-16 28 0-8 4-20 4-28 0z', p === SKETCH ? '#d3ba84' : lit ? '#dc6a3c' : '#3aa7a4') + path('M-7-17l4-2 1 4-4 1zM3-20l4 1-1 4-4-1z', '#ffffffcc', ' stroke="none"'),
  tent: (p, lit) => path('M-26 0L0-34 26 0z', lit ? '#c4763c' : '#5a5264') + path('M0-34L-8 0h16z', lit ? '#ffcf7a' : '#241c2c') + path('M-26 0L0-34-14 0z', '#ffffff', ' stroke="none" opacity=".16"'),
};
const KIND: Record<Place, (keyof typeof GLYPH)[]> = {
  forest: ['fir', 'fir', 'fir', 'mushroom'], swamp: ['willow', 'reed', 'willow', 'reed'], mines: ['crystal', 'peak', 'crystal'], pass: ['peak', 'fir', 'peak'], city: ['house', 'house', 'house'], camp: ['fir', 'fir'], abyss: ['crystal'],
};

/** Beacon at (0, 0), 74 tall. */
const tower = (lit: boolean): string => (lit ? `<path d="M0-57l-190-34v62zM0-57l190-30v54z" fill="url(#beam)" stroke="none"/><circle cy="-57" r="52" fill="url(#glow)" stroke="none"/>` : '')
  + path('M-13 0l4-48h18l4 48z', '#8d7f92') + path('M-13 0l4-48h7l-2 48z', '#b9a9b6', ' stroke="none" opacity=".7"') + path('M-12-14h24l1 8h-26zM-10-34h20l.6 7h-21.200z', '#5f5266', ' stroke="none" opacity=".55"')
  + path('M-13-48h26v-4h-26z', '#6d4327') + path('M-8-52h16v-12h-16z', lit ? '#ffd98a' : '#22202c') + path('M-12-63L0-76 12-63z', color.hood) + path('M-4 0v-9c0-5 8-5 8 0v9z', '#3a2418');

const GLOW = '<radialGradient id="glow"><stop stop-color="#ffe09a" stop-opacity=".85"/><stop offset=".35" stop-color="#ffb04a" stop-opacity=".45"/><stop offset="1" stop-color="#ff9d3a" stop-opacity="0"/></radialGradient><radialGradient id="beam" gradientUnits="userSpaceOnUse" cx="0" cy="-57" r="190"><stop stop-color="#ffe9a8" stop-opacity=".7"/><stop offset="1" stop-color="#ffe09a" stop-opacity="0"/></radialGradient>';
const FRAME = (w: number, h: number, inner: string, cls = ''): string => `<svg viewBox="0 0 ${w} ${h}" class="${cls}" preserveAspectRatio="xMidYMid slice" stroke="${color.night}" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;
let ids = 0;

/** Place view 320 × 180: sky, distance, beacon, near row. lit: beacon burns, warm light. */
export function scene(place: Place, lit: boolean): string {
  const p = LOOK[place][lit ? 1 : 0], r = dice(place.length * 977 + place.charCodeAt(0)), id = `sky${++ids}`, kinds = KIND[place];
  const hill = (y: number, wave: number, fill: string): string => { let d = `M-6 186V${n1(y)}`; for (let x = 0; x < 330; x += 54) d += `Q${x + 27} ${n1(y - r(wave * 0.3, wave))} ${x + 54} ${n1(y + r(-3, 5))}`; return path(`${d}V186z`, fill); };
  const row = (n: number, y: number, k: number, clear: [number, number], tint = ''): string => {
    let out = '';
    for (let i = 0; i < n; i++) { const x = ((i + r(0.15, 0.85)) / n) * 330 - 5; if (x < clear[0] || x > clear[1]) out += at(x, y + r(-4, 5), k * r(0.8, 1.2), GLYPH[kinds[i % kinds.length]](p, lit)); }
    return tint ? `<g opacity="${tint}">${out}</g>` : out;
  };
  let dots = '';
  for (let i = 0; i < 34; i++) dots += `<circle cx="${n1(r(0, 320))}" cy="${n1(r(6, 176))}" r="${n1(r(0.5, 1.7))}" fill="${p.spark}" opacity="${n1(r(0.3, 0.95))}"/>`;
  const fire = place === 'camp' ? at(196, 146, 1.15, GLYPH.tent(p, lit)) + (lit ? '<ellipse cx="142" cy="146" rx="92" ry="62" fill="url(#glow)" stroke="none"/>' : '')
    + at(142, 152, 1, path('M-15 0l26-7 3 4-27 7zM15 0l-26-7-3 4 27 7z', p.trunk) + (lit ? path('M1-32c9 9 12 15 9 22-3 7-17 7-20 0-2-7 2-10 5-14l3 4c0-4 1-8 3-12z', '#ff8d3a') + path('M0-18c5 5 5 9 2 13h-6c-2-5 1-8 4-13z', '#ffe3a0') : '')) : '';
  const water = place === 'swamp' ? path('M-6 186v-26c40-7 70 4 120-2s120-6 212 0v28z', lit ? '#d99a90' : '#3f6b66') + `<path d="M40 168h40M130 172h60M220 166h46" stroke="${p.spark}" opacity=".5"/>` : '';
  return FRAME(320, 180, `<defs>${GLOW}<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${p.sky[0]}"/><stop offset=".75" stop-color="${p.sky[1]}"/></linearGradient></defs><path d="M-6-6h332v192h-332z" fill="url(#${id})" stroke="none"/>`
    + hill(104, 26, p.far) + row(9, 112, 0.62, [0, 0], '.8') + hill(128, 16, p.mid)
    + (place === 'camp' || place === 'abyss' ? '' : at(212, 132, 1.18, tower(lit))) + row(7, 140, 0.95, place === 'camp' ? [104, 236] : [176, 246]) + hill(158, 8, p.near) + water + fire
    + row(6, 184, 1.5, place === 'camp' ? [70, 250] : [92, 262]) + `<g stroke="none">${dots}</g>`, 'scene');
}

/** Sign lantern on a chain, 120 × 150: burns if the world has at least one beacon. */
export const lantern = (lit: boolean): string => `<svg viewBox="0 0 120 150" stroke="${color.night}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><defs><radialGradient id="lamp-glow"><stop stop-color="#ffe7ac" stop-opacity=".95"/><stop offset=".3" stop-color="#ffb04a" stop-opacity=".5"/><stop offset="1" stop-color="#ff9d3a" stop-opacity="0"/></radialGradient></defs>`
  + '<path d="M60-900V40" stroke-width="7"/><path d="M60-900V40" stroke="#b08a50" stroke-width="3" stroke-dasharray="5 4"/>'
  + (lit ? '<circle class="glow" cx="60" cy="104" r="104" fill="url(#lamp-glow)" stroke="none"/>' : '')
  + '<path d="M47 56c0-22 26-22 26 0" fill="none" stroke-width="8"/><path d="M47 56c0-22 26-22 26 0" fill="none" stroke="#c99242" stroke-width="3.500"/>'
  + path('M38 76h44v50H38z', lit ? '#ffb347' : '#2a2630') + (lit ? path('M60 82c11 12 13 20 9 32H51c-4-12-2-18 3-23l3 6c1-5 0-9 3-15z', '#fff0c0', ' stroke="none"') : path('M57 126v-14h6v14z', '#5a5264', ' stroke-width="2"'))
  + path('M36 74h6v54h-6zM78 74h6v54h-6zM57 74h6v8h-6zM57 120h6v8h-6z', lit ? '#b0762c' : '#6b5a48') + path('M28 78l12-20h40l12 20z', lit ? '#d99a3e' : '#7c6a55') + path('M28 78l12-20h13L43 78z', '#ffffff', ' stroke="none" opacity=".25"')
  + path('M32 126h56l4 12H28z', lit ? '#cf9739' : '#7c6a55') + path('M32 126h18l-4 12H28z', '#ffffff', ' stroke="none" opacity=".2"') + '</svg>';

/** Compass rose, 110 × 110. */
const ROSE = `<circle r="38" fill="none" stroke="#6a4a2a" stroke-width="2"/><circle r="31" fill="none" stroke="#6a4a2a" stroke-width="1"/>${path('M0-30l5 25 25 5-25 5-5 25-5-25-25-5 25-5z', '#a8713f', ' transform="rotate(45)" stroke-width="1.200"')}${path('M0-52l8 44 44 8-44 8-8 44-8-44-44-8 44-8z', '#d9a65c')}${path('M0-52l8 44-8 8zM52 0l-44 8-8-8zM0 52l-8-44 8-8zM-52 0l44-8 8 8z', '#6b4220')}`;
export const rose = `<svg viewBox="-55 -55 110 110" stroke="${color.ink}" stroke-width="1.600" stroke-linejoin="round">${ROSE}</svg>`;

// ───────────── World map

export const MAP = { w: 1000, h: 580 };
/** Spots of 15 beacons in order: snaking from forest to city. */
export const NODES: readonly [number, number][] = [[118, 446], [196, 372], [296, 432], [398, 452], [500, 388], [604, 446], [712, 442], [812, 412], [892, 328], [862, 208], [758, 134], [646, 190], [520, 226], [404, 146], [282, 212]];
/** Camp: the road starts here. */
const CAMP: [number, number] = [64, 516];
/** Land middle, half sides, label spot. */
const LAND: Record<Exclude<Place, 'camp' | 'abyss'>, { x: number; y: number; w: number; h: number; name: [number, number] }> = {
  forest: { x: 192, y: 424, w: 150, h: 104, name: [208, 530] }, swamp: { x: 500, y: 446, w: 152, h: 88, name: [500, 536] }, mines: { x: 814, y: 408, w: 148, h: 122, name: [826, 530] },
  pass: { x: 762, y: 172, w: 166, h: 100, name: [762, 60] }, city: { x: 400, y: 186, w: 172, h: 104, name: [400, 60] },
};
export const LANDS = LAND;
type Land = keyof typeof LAND;
export const WORLDS = Object.keys(LAND) as Land[];
/** Land paint on the map: night and light. Darker than the pictures: light beacons stand on it. */
const TINT: Record<Land, [cold: string, warm: string]> = { forest: ['#5c8f83', '#b7bf62'], swamp: ['#7d9c84', '#b5bb80'], mines: ['#8576ac', '#dfb06c'], pass: ['#a5c0d6', '#e6dcea'], city: ['#75869f', '#dfa27a'] };
/** Where light hasn't reached, the land is only sketched in pen. */
const SKETCH: Paint = { sky: ['#dcc592', '#dcc592'], far: '#d3ba84', mid: '#dcc592', near: '#cbb07a', leaf: '#dfca99', leaf2: '#e9d8ae', trunk: '#c4a870', spark: '#e9d8ae' };
/** Big landmark of each land. */
const MARK: Record<Land, [x: number, y: number, k: number, what: keyof typeof GLYPH]> = { forest: [246, 356, 1.2, 'fir'], swamp: [452, 390, 1.1, 'willow'], mines: [760, 372, 1.25, 'crystal'], pass: [698, 128, 1.35, 'peak'], city: [462, 226, 1.2, 'house'] };

function blob(x: number, y: number, w: number, h: number, r: (a: number, b: number) => number): string {
  const n = 14, pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = r(0.9, 1.08); return [x + Math.cos(a) * w * k, y + Math.sin(a) * h * k] as const; });
  const mid = (i: number): string => { const a = pts[i % n], b = pts[(i + 1) % n]; return `${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`; };
  return `M${mid(n - 1)}${pts.map((p, i) => `Q${n1(p[0])} ${n1(p[1])} ${mid(i)}`).join('')}z`;
}

/** done: how many beacons burn on this difficulty, open: how far the road is open. A lit land is warm, open is cold, closed not painted yet. */
export function worldMap(done: number, open: number): string {
  const r = dice(77), INK = color.ink, coast = dice(5);
  // Land in one piece: countries with margins and isthmuses between.
  const land = [...WORLDS.map((id) => { const l = LAND[id]; return blob(l.x, l.y, l.w + 30, l.h + 26, coast); }), blob(344, 446, 90, 70, coast), blob(660, 452, 90, 74, coast), blob(858, 290, 96, 80, coast), blob(582, 178, 90, 62, coast), blob(78, 500, 62, 52, coast)].join('');
  let out = '';
  for (let i = 0; i < 70; i++) { const x = r(24, 960), y = r(28, 556); out += `<path d="M${n1(x)} ${n1(y)}q6-6 12 0t12 0" fill="none" stroke="#4f6a5c" opacity="${n1(r(0.25, 0.55))}"/>`; }
  // Shallows: rings lighten toward shore.
  for (const [w, paint] of [[46, '#b9c2a4'], [30, '#c8ccaa'], [14, '#dad4ac']] as const) out += `<path d="${land}" fill="${paint}" stroke="${paint}" stroke-width="${w}"/>`;
  out += `<path d="${land}" fill="${INK}" stroke="${INK}" stroke-width="6"/><path d="${land}" fill="#ecd7a4" stroke="none"/>`;
  // Boat in the bay.
  out += at(92, 270, 0.95, `${path('M-24 0h48l-9 13h-30z', '#8a5a34')}${path('M-2-4v-40l24 36z', '#f6e8c6')}${path('M-6-4v-32l-15 28z', '#d4502f')}<path d="M-2 0v-46M-40 18q7-6 14 0t14 0 14 0 14 0 14 0" fill="none"/>`);
  WORLDS.forEach((id, i) => {
    const l = LAND[id], lit = done >= i * 3 + 3, closed = open < i * 3, p = closed ? SKETCH : LOOK[id][lit ? 1 : 0], q = dice(31 + i * 17), shape = blob(l.x, l.y, l.w, l.h, q), tint = closed ? '#e2cd99' : TINT[id][lit ? 1 : 0];
    let inner = path(shape, tint, ' stroke="none"') + `<path d="${blob(l.x - 10, l.y - 8, l.w * 0.72, l.h * 0.66, q)}" fill="#fff" opacity="${closed ? 0.12 : 0.16}" stroke="none"/>`;
    if (id === 'swamp') for (let n = 0; n < 6; n++) inner += path(blob(l.x + q(-110, 110), l.y + q(-42, 50), q(18, 32), q(7, 12), q), closed ? '#d3ba84' : lit ? '#8fb3ae' : '#4d7f80', ' stroke-width="1.200"');
    // Items stand in rows top to bottom and don't climb onto beacons, their numbers and land label.
    const [mx, my, mk, what] = MARK[id], spots: [number, number][] = [], room = id === 'pass' ? 46 : id === 'city' ? 34 : 31;
    for (let n = 0; n < 420; n++) {
      const a = q(0, 6.283), k = Math.sqrt(q(0, 1)) * 0.88, x = l.x + Math.cos(a) * l.w * k, y = l.y + Math.sin(a) * l.h * k + 11;
      if (NODES.some(([nx, ny]) => Math.abs(nx - x) < 46 && y - ny > -34 && y - ny < 78) || spots.some(([sx, sy]) => Math.hypot(sx - x, (sy - y) * 1.5) < room) || (Math.abs(x - l.name[0]) < 118 && y > l.name[1] - 20 && y < l.name[1] + 56) || Math.hypot(x - mx, (y - my) * 1.2) < 44) continue;
      spots.push([x, y]);
    }
    const all = [...spots.map(([x, y], n) => ({ y, art: at(x, y, 0.7 * q(0.82, 1.18), GLYPH[KIND[id][n % KIND[id].length]](p, lit)) })), { y: my, art: at(mx, my, mk, GLYPH[what](p, lit)) }];
    for (const it of all.sort((a, b) => a.y - b.y)) inner += it.art;
    out += `<g${closed ? ' stroke="#8a6a3c" stroke-width="1.300" opacity=".85"' : ''}>${inner}<path d="${shape}" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="9 6" opacity=".6"/></g>`;
  });
  // Light from lit beacons falls on the ground.
  out += NODES.slice(0, done).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="78" fill="url(#glow)" opacity=".55" stroke="none"/>`).join('');
  out += at(...CAMP, 0.9, GLYPH.tent(LOOK.camp[1], true)) + at(CAMP[0] + 28, CAMP[1] + 10, 0.55, path('M-15 0l26-7 3 4-27 7zM15 0l-26-7-3 4 27 7z', '#7a4a29') + path('M1-32c9 9 12 15 9 22-3 7-17 7-20 0-2-7 2-10 5-14l3 4c0-4 1-8 3-12z', '#ff8d3a'));
  let under = '', road = '';
  [CAMP, ...NODES].forEach(([x, y], i, all) => {
    if (!i) return;
    const [a, b] = i === 1 ? [CAMP[0] + 26, CAMP[1] - 14] : all[i - 1], n = i - 1, lit = n < done, d = `M${a} ${b}Q${n1((a + x) / 2 + (b - y) * 0.18)} ${n1((b + y) / 2 + (x - a) * 0.18)} ${x} ${y}`;
    if (n > open && !lit) { road += `<path d="${d}" fill="none" stroke="#8a6a3c" stroke-width="3" stroke-dasharray="1 10"/>`; return; }
    under += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="9"/>`;
    road += `<path d="${d}" fill="none" stroke="${lit ? '#ffcf6a' : color.paper}" stroke-width="4.500"/>`;
  });
  // Old map frame: checkers along the edge.
  const edge = `M9 9h${MAP.w - 18}v${MAP.h - 18}h${18 - MAP.w}z`, frame = `<path d="${edge}" fill="none" stroke="${INK}" stroke-width="11"/><path d="${edge}" fill="none" stroke="#ecd7a4" stroke-width="7"/><path d="${edge}" fill="none" stroke="#8a5a34" stroke-width="7" stroke-dasharray="28 28" stroke-linecap="butt"/>`;
  return FRAME(MAP.w, MAP.h, `<defs>${GLOW}</defs>${out}${under}${road}${at(104, 128, 1.05, ROSE)}${frame}`, 'chart');
}
