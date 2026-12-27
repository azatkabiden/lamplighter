import type { GameMap, Ground, Spot, Wall } from '../../src/core/types.ts';
import type { PieceDef } from '../../src/data/types.ts';
import { edges, groundOnMap, wallOnMap } from '../../src/data/worlds/place.ts';
import { blockOf } from '../../src/data/worlds/survey.ts';

/** Map and chunk to SVG: for eyeballing only. */
const GROUND: Record<string, string> = { deep: '#1d4f86', shallow: '#5b93b8', pit: '#120f1c', lava: '#d8481c', ice: '#a9d6e6', rail: '#7a5a3a', floor: '#3b4a3c' };
const ROLE: Record<string, string> = { entry: '#4c6b4c', fight: '#4d4a5e', rest: '#6b5a35', fork: '#38606b', danger: '#6b3535', calm: '#3f6b58', special: '#5d4a78', elite: '#7a4a26', arena: '#7a2f3a', camp: '#46583f', test: '#46505e' };
const MARK: Record<string, [string, string]> = {
  start: ['#ffffff', 'S'], rest: ['#ffd34d', 'G'], chest: ['#ffb300', '▣'], secret: ['#e25bff', '?'], note: ['#f4ecd0', 'n'], rescue: ['#7dff9a', 'V'], boss: ['#ff3b3b', '☠'], beacon: ['#fff29a', 'B'],
  descent: ['#9ad0ff', '↓'], door: ['#e25bff', '▮'], lever: ['#e25bff', 'l'], deadlamp: ['#e25bff', 'f'], track: ['#e25bff', '·'], prop: ['#c0c8d8', '■'], platform: ['#d0a060', '▦'], path: ['#d0a060', '·'], npc: ['#7dff9a', '☺'], decor: ['#7f8b7f', '·'],
};
const WAVE = ['#ff8080', '#ffb060', '#ff60c0'];
const S = 6;
const n = (v: number): string => (v * S).toFixed(1);
const tagOf = (s: { tags?: string[] }, name: string): string => s.tags?.find((t) => t.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';

const ground = (g: Ground): string => `<g transform="translate(${n(g.x)} ${n(g.z)}) rotate(${(g.face * 180) / Math.PI})"><rect x="${n(-g.hw)}" y="${n(-g.hd)}" width="${n(g.hw * 2)}" height="${n(g.hd * 2)}" fill="${GROUND[g.kind]}"/></g>`;
const wall = (w: Wall): string => `<line x1="${n(w.x)}" y1="${n(w.z)}" x2="${n(w.x2 + 0.001)}" y2="${n(w.z2)}" stroke="${w.low ? '#8c8474' : '#1b1a26'}" stroke-width="${n(w.r * 2)}" stroke-linecap="round"/>`;
const text = (x: number, z: number, t: string, color: string, size = 10): string => `<text x="${n(x)}" y="${n(z)}" fill="${color}" font-size="${size}" text-anchor="middle" dominant-baseline="central" font-family="DejaVu Sans, sans-serif" stroke="#000" stroke-width="2" paint-order="stroke">${t}</text>`;

function spot(s: Pick<Spot, 'kind' | 'x' | 'z'> & { tags?: string[] }): string {
  if (s.kind === 'foe') {
    const elite = s.tags?.includes('elite');
    return `<circle cx="${n(s.x)}" cy="${n(s.z)}" r="${elite ? 5 : 2.6}" fill="${WAVE[Number(tagOf(s, 'wave') || 1) - 1]}" stroke="${elite ? '#fff' : 'none'}"/>`;
  }
  if (s.kind === 'lamp') return `<circle cx="${n(s.x)}" cy="${n(s.z)}" r="${n(2.6)}" fill="#ffcf5a" opacity="0.18"/><circle cx="${n(s.x)}" cy="${n(s.z)}" r="2.4" fill="#ffe28a"/>`;
  if (s.kind === 'gate') return `<circle cx="${n(s.x)}" cy="${n(s.z)}" r="7" fill="none" stroke="#ff5050" stroke-width="2"/>`;
  if (s.kind === 'zone') return `<circle cx="${n(s.x)}" cy="${n(s.z)}" r="${n(Number(tagOf(s, 'r') || 2))}" fill="#5fae5f" opacity="0.4"/>`;
  if (s.kind === 'block') return wall(blockOf(s)) + text(s.x, s.z, s.tags?.find((t) => t.includes('.')) ?? '', '#fff', 7);
  if (s.kind === 'exit') return '';
  const [color, sign] = MARK[s.kind] ?? ['#ffffff', s.kind];
  return text(s.x, s.z, sign, color, s.kind === 'decor' ? 8 : 13);
}

const page = (x0: number, z0: number, w: number, d: number, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(d)}" viewBox="${n(x0)} ${n(z0)} ${n(w)} ${n(d)}"><rect x="${n(x0)}" y="${n(z0)}" width="100%" height="100%" fill="#0c0e14"/>${body}</svg>`;

export function drawMap(map: GameMap, title = ''): string {
  const { x0, z0, x1, z1 } = map.bounds;
  const floor = map.pieces.map((p) => { const [w, d] = p.quarter % 2 ? [p.d, p.w] : [p.w, p.d]; return `<rect x="${n(p.x - w / 2)}" y="${n(p.z - d / 2)}" width="${n(w)}" height="${n(d)}" fill="${ROLE[p.role] ?? '#444'}"/>`; }).join('');
  const names = map.pieces.map((p, i) => { const d = p.quarter % 2 ? p.w : p.d; return text(p.x, p.z - d / 2 + 2.2, `${i} ${p.role} · ${p.piece.split('.').at(-1)} ${p.layout + 1}`, '#fff', 9); }).join('');
  return page(x0 - 3, z0 - 8, x1 - x0 + 6, z1 - z0 + 11, floor + map.grounds.map(ground).join('') + map.walls.map(wall).join('') + map.spots.map(spot).join('') + names + text((x0 + x1) / 2, z0 - 5, title, '#fff', 14));
}

/** Chunk with coordinate grid: numbers on the edge are those written in places. */
export function drawPiece(p: PieceDef, layout: number, errors: string[] = []): string {
  const at = { x: p.w / 2, z: p.d / 2, quarter: 0, mirror: false, w: p.w, d: p.d } as const;
  let grid = '';
  for (let x = 0; x <= p.w; x += 4) grid += `<line x1="${n(x)}" y1="0" x2="${n(x)}" y2="${n(p.d)}" stroke="#fff" opacity="${x % 8 ? 0.06 : 0.16}"/>` + text(x, -1, String(x), '#aab', 7);
  for (let z = 0; z <= p.d; z += 4) grid += `<line x1="0" y1="${n(z)}" x2="${n(p.w)}" y2="${n(z)}" stroke="#fff" opacity="${z % 8 ? 0.06 : 0.16}"/>` + text(-1.2, z, String(z), '#aab', 7);
  const body = `<rect width="${n(p.w)}" height="${n(p.d)}" fill="#4d4a5e"/>` + p.grounds.map((g) => ground(groundOnMap(at, g))).join('') + [...p.walls, ...edges(p, p.exits)].map((w) => wall(wallOnMap(at, w))).join('') + grid
    + p.layouts[layout].spots.map((s) => spot({ ...s, tags: s.tags ?? [] })).join('') + text(p.w / 2, -3.4, `${p.id} ${layout + 1}`, '#fff', 10)
    + errors.slice(0, 4).map((e, i) => text(p.w / 2, p.d + 1.4 + i * 1.6, e.slice(0, 80).replace(/[<&]/g, ''), '#ff8080', 6)).join('');
  return page(-3, -5, p.w + 6, p.d + 13, body);
}
