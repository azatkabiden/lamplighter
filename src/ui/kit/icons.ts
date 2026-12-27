import { pictures } from './pictures.ts';
import { color } from './tokens.ts';

/**
 * 48 × 48 drawings: interface glyphs and fallback pictures where there's no model shot (tools/icons shoots them).
 * Paint: w wood, m metal, l light metal, g brass, f fire, r red, b cold, p green, k dark slot, + better and ! worse per color scheme. All share one outline.
 * A screen draws its own glyph the same way: draw(['w', 'M4 5h40v5H4z'], ['-', 'M8 8v9']), a leading minus means a line without fill. So
 * button, counter and picture find it, put it into icons['my-glyph'] before first show.
 */
export const INK: Readonly<Record<string, string>> = { w: '#9a6236', m: '#8f9bb0', l: '#dfe7f2', g: '#e0a53f', f: '#ffb347', r: '#d4502f', b: '#8fd0f5', p: '#94c455', k: '#3a2418', v: '#8d64c9', c: '#f5e3bd', '+': 'var(--good)', '!': 'var(--bad)' };
export type Part = [ink: string, d: string];
export const draw = (...parts: Part[]): string => `<svg viewBox="0 0 48 48" fill="none" stroke="${color.night}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${parts.map(([i, d]) => (i === '-' ? `<path d="${d}"/>` : i.startsWith('-') ? `<path stroke="${INK[i[1]]}" d="${d}"/>` : `<path fill="${INK[i]}" d="${d}"/>`)).join('')}</svg>`;
/** Circle for draw. */
export const ball = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

const drawn = {
  // Level tasks
  lever: draw(['w', 'M31 6l5 4-13 25-6-3z'], ['r', ball(34, 9, 6)], ['m', 'M6 33h34v9H6z'], ['-', 'M13 37h6M27 37h6']),
  crystal: draw(['b', 'M24 3l10 12-4 27H18l-4-27z'], ['l', 'M24 3l4 13-4 26-4-26z'], ['v', 'M12 22l5 6v14H7l-2-10zM36 22l-5 6v14h10l2-10z']),
  shelter: draw(['w', 'M9 22h30v21H9z'], ['k', 'M18 28h12v15H18z'], ['l', 'M24 5l21 16-4 6-17-13L7 27l-4-6z']),
  frame: draw(['w', 'M8 44V20C8 0 40 0 40 20v24h-7V21c0-11-18-11-18 0v23z'], ['v', 'M15 44V21c0-11 18-11 18 0v23z'], ['f', ball(24, 28, 4)]),
  ride: draw(['w', 'M5 17h38v15H5z'], ['-', 'M15 17v15M24 17v15M33 17v15'], ['m', ball(14, 37, 6)], ['m', ball(34, 37, 6)], ['g', 'M24 2l9 8h-6v5h-6v-5h-6z']),
  lift: draw(['g', 'M24 3l11 12h-6v11H19V15h-6z'], ['w', 'M4 30h40v8H4z'], ['m', ball(13, 40, 5)], ['m', ball(35, 40, 5)]),
  // Melee
  sword: draw(['l', 'M39 5l4 1-1 6-20 21-6-6z'], ['m', 'M43 6l-1 6-20 21-3-3z'], ['g', 'M11 24l4-2 11 11-2 4-4-1-9-9z'], ['w', 'M13 31l4 4-7 8-5-5z']),
  daggers: draw(['l', 'M42 5l-3 12-13 13-5-5L34 9z'], ['g', 'M18 24l9 9-3 3-9-9z'], ['w', 'M15 31l4 4-6 7-5-5z'], ['l', 'M6 5l3 12 9 9 4-6L14 9z'], ['g', 'M29 30l4-4 3 3-4 4z'], ['w', 'M33 33l3-3 6 7-4 5z']),
  hammer: draw(['w', 'M24 20l5 4-15 20-6-5z'], ['m', 'M17 6l25 15-8 13L9 19z'], ['l', 'M17 6l25 15-2 4L14 10z'], ['g', 'M24 10l8 5-8 13-8-5z']),
  spear: draw(['w', 'M29 16l3 3L9 44l-5-1 1-4z'], ['l', 'M44 4l-3 15-8 5-9-9 5-8z'], ['r', 'M22 20l6 6-6 3-3-3z']),
  scythe: draw(['w', 'M31 11l5 2-16 32-5-2z'], ['l', 'M37 14C28 4 14 4 4 15c11-3 20-2 30 6z'], ['g', 'M30 9l8 4-3 8-8-4z']),
  axe: draw(['w', 'M29 9l5 3-18 33-6-3z'], ['m', 'M27 9c-7-5-15-3-19 5 1 7 5 12 12 14l3-6 6-7z'], ['l', 'M8 14c1 7 5 12 12 14l-2 3C9 29 4 22 4 15z'], ['g', 'M30 7l7 4-4 8-7-4z']),
  censer: draw(['-g', 'M10 5c4 2 2 7 8 8s8 3 11 7'], ['g', 'M20 26c1-6 17-6 18 0z'], ['f', ball(29, 34, 9)], ['g', 'M19 32h20l-4 10H23z'], ['k', 'M25 35h2v4h-2zM31 35h2v4h-2z'], ['g', ball(9, 6, 3)]),
  gloves: draw(['w', 'M7 22c0-4 4-4 5-1V11c0-4 5-4 5 0V9c0-4 6-4 6 0v3c0-3 5-3 5 0v12c0 7-3 9-4 11H12c-1-4-5-7-5-13z'], ['r', 'M11 35h14v8H11z'], ['f', 'M33 22c4 3 8 7 6 13-2 5-9 5-11 0-1-4 3-5 5-13z'], ['-', 'M17 11v9M23 12v8']),
  // Ranged
  bow: draw(['w', 'M12 5c18 2 29 13 31 31l-5 1C35 22 26 13 11 10z'], ['-c', 'M12 8l28 28'], ['l', 'M8 32l8 8-10 3z'], ['w', 'M13 33l16-16 3 3-16 16z'], ['r', 'M27 17l7-5 2 2-5 7z']),
  crossbow: draw(['w', 'M20 21l7 7L12 45l-8-8z'], ['m', 'M14 9c13-4 27 10 24 25l-5-1c0-10-8-19-18-19z'], ['-c', 'M15 12l3 18 17 3'], ['l', 'M43 4l-3 9-15 15-4-4L36 9z']),
  sling: draw(['w', 'M20 26l8 2-2 16-7-1z'], ['w', 'M22 30C13 25 9 17 10 8l5-1c0 8 4 14 10 17 5-4 8-9 8-16l5 1c0 10-4 17-12 21z'], ['-r', 'M12 9c7 10 17 10 24 0'], ['k', ball(24, 15, 6)], ['f', 'M26 9l3-5 2 4z']),
  wand: draw(['w', 'M24 21l5 5L10 44l-5-5z'], ['g', 'M22 19l9 9-4 3-8-8z'], ['b', 'M35 5l8 8-9 13-10-10z'], ['l', 'M35 5l1 9-12 2z'], ['f', 'M9 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z']),
  disc: draw(['m', ball(19, 27, 14)], ['l', ball(19, 27, 8)], ['g', ball(19, 27, 3)], ['-', 'M19 13v6M5 27h6M19 35v6M27 27h6'], ['-g', 'M27 6c8 1 13 7 14 15M41 21l3-5M41 21l-6-2']),
  // Armor
  cloak: draw(['r', 'M24 4c8 0 11 6 11 12 6 6 8 16 7 26-6 3-30 3-36 0-1-10 1-20 7-26 0-6 3-12 11-12z'], ['k', 'M24 10c5 0 7 4 7 8s-3 6-7 6-7-2-7-6 2-8 7-8z'], ['g', 'M15 24c5 4 13 4 18 0l1 5c-6 4-14 4-20 0z'], ['-', 'M24 30v13']),
  jacket: draw(['w', 'M16 6l8 4 8-4 10 8-4 11-4-2v19H14V23l-4 2-4-11z'], ['c', 'M17 6l7 9 7-9 3 2-10 13L14 8z'], ['-', 'M24 21v21M14 29h20M14 36h20']),
  shell: draw(['m', 'M12 7l12 4 12-4 6 10-4 6v14l-14 7-14-7V23l-4-6z'], ['l', 'M12 7l12 4v9L10 23l-4-6z'], ['g', 'M24 20l7 6-7 10-7-10z'], ['-', 'M24 36v7']),
  artifact: draw(['v', 'M24 4l14 12-5 22-9 6-9-6-5-22z'], ['c', 'M24 4l6 13-6 27-6-27z']),
  // Potions
  resin: draw(['g', 'M19 5h10v5H19z'], ['r', 'M20 10h8v7c8 3 12 9 11 16-1 8-7 11-15 11S10 41 9 33c-1-7 3-13 11-16z'], ['f', 'M12 30c6-4 14 4 24 0 1 8-5 11-12 11s-13-3-12-11z']),
  'mint-ice': draw(['g', 'M19 5h10v5H19z'], ['b', 'M20 10h8v7c8 3 12 9 11 16-1 8-7 11-15 11S10 41 9 33c-1-7 3-13 11-16z'], ['p', 'M24 22c7 3 7 11 0 16-7-5-7-13 0-16z'], ['-', 'M24 26v12']),
  boiler: draw(['g', 'M19 5h10v5H19z'], ['f', 'M20 10h8v7c8 3 12 9 11 16-1 8-7 11-15 11S10 41 9 33c-1-7 3-13 11-16z'], ['r', 'M24 21c6 6 7 9 6 13-2 5-10 5-12 0-1-3 1-4 2-6l3 2c0-3-1-5 1-9z']),
  'long-tea': draw(['w', 'M8 17h27v13c0 8-6 13-13 13S8 38 8 30z'], ['p', 'M11 17h21v4H11z'], ['-w', 'M36 21c8-2 8 12-1 11'], ['-c', 'M16 12c-3-4 3-5 0-9M26 12c-3-4 3-5 0-9']),
  // Glyphs
  lamp: draw(['-g', 'M17 11c0-8 14-8 14 0'], ['g', 'M12 13h24l3 5H9z'], ['f', 'M12 18h24v19H12z'], ['c', 'M24 21c5 5 5 9 4 12h-8c-1-3-1-6 1-7z'], ['g', 'M10 37h28v6H10z'], ['-', 'M18 18v19M30 18v19']),
  'lamp-off': draw(['-m', 'M17 11c0-8 14-8 14 0'], ['m', 'M12 13h24l3 5H9z'], ['k', 'M12 18h24v19H12z'], ['m', 'M10 37h28v6H10z'], ['-', 'M18 18v19M30 18v19']),
  ember: draw(['r', 'M6 30l8-12 17-3 11 13-6 13-22 3z'], ['f', 'M14 31l7-9 11-1 5 8-5 8-13 2z'], ['c', 'M20 31l4-4 6 1 1 4-5 4-5-1z'], ['f', 'M26 14c-7-4-3-8-1-12 7 5 7 8 1 12z']),
  beacon: draw(['r', 'M13 15L24 4l11 11z'], ['f', 'M16 15h16v9H16z'], ['c', 'M15 24h18l3 20H12z'], ['w', 'M21 36c0-5 6-5 6 0v8h-6z'], ['f', 'M12 20L2 12v15zM36 20l10-8v15z'], ['-', 'M15 30h18']),
  rest: draw(['w', 'M6 38l34-7 2 5-34 7z'], ['w', 'M42 38L8 31l-2 5 34 7z'], ['f', 'M25 5c10 10 12 15 9 22-3 6-17 6-20 0-2-6 1-8 4-12l3 4c1-5 0-9 4-14z'], ['c', 'M24 19c5 5 5 8 3 11h-7c-2-4 1-6 4-11z']),
  chest: draw(['w', 'M7 21c0-15 34-15 34 0z'], ['w', 'M6 21h36v21H6z'], ['g', 'M19 19h10v11H19z'], ['k', 'M23 22h2v5h-2z'], ['-', 'M13 21v21M35 21v21']),
  note: draw(['c', 'M10 5h22l7 7v31H10z'], ['w', 'M32 5l7 7h-7z'], ['-w', 'M16 19h16M16 26h16M16 33h10']),
  lens: draw(['g', ball(24, 24, 19)], ['b', ball(24, 24, 13)], ['l', 'M15 22c1-5 5-8 9-8l-5 12z']),
  level: draw(['g', 'M24 3l6 13 14 2-10 10 3 15-13-7-13 7 3-15L4 18l14-2z'], ['c', 'M24 3l6 13-6 20-6-20z']),
  star: draw(['g', 'M9 5h30l-3 20c-2 8-22 8-24 0z'], ['c', 'M24 9l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z'], ['g', 'M20 31h8v6h7v6H13v-6h7z']),
  person: draw(['w', 'M8 44c0-12 6-17 16-17s16 5 16 17z'], ['c', ball(24, 16, 11)], ['r', 'M13 15C13 4 35 4 35 15c-7-4-15-4-22 0z']),
  key: draw(['g', ball(15, 15, 11)], ['k', ball(15, 15, 5)], ['g', 'M21 25l4-4 18 18-1 5h-5v-5h-5v-5h-4z']),
  tool: draw(['w', 'M20 24l5 5L10 44l-6-6z'], ['m', 'M42 6l-8 8 1 5 5 1 6-7c2 11-8 17-15 13l-4 4-6-6 4-4C21 12 30 3 42 6z']),
  world: draw(['c', 'M5 11l12-5 14 5 12-5v32l-12 5-14-5-12 5z'], ['p', 'M5 11l12-5v10L5 23z'], ['b', 'M31 11l12-5v13l-12 6z'], ['-', 'M17 6v32M31 11v32'], ['-r', 'M10 32l8-6 9 3 10-9']),
  secret: draw(['c', 'M4 24c9-14 31-14 40 0-9 14-31 14-40 0z'], ['v', ball(24, 24, 8)], ['k', ball(24, 24, 3)]),
  skull: draw(['v', 'M6 5l8 8c6-4 14-4 20 0l8-8-2 16c3 13-6 22-16 22S5 34 8 21z'], ['b', 'M13 22l8 4-7 4zM35 22l-8 4 7 4z'], ['c', 'M18 34h12l-3 5-3-3-3 3z']),
  bag: draw(['w', 'M12 18c-8 10-8 25 2 26h20c10-1 10-16 2-26z'], ['g', 'M12 12h24v6H12z'], ['w', 'M14 12l3-8 7 4 7-4 3 8z'], ['-', 'M17 27h14v9H17z']),
  clock: draw(['g', ball(24, 24, 20)], ['c', ball(24, 24, 14)], ['-', 'M24 15v9l6 5']),
  xp: draw(['b', 'M24 4l12 16-12 24-12-24z'], ['l', 'M24 4l4 17-4 23-4-23z']),
  warn: draw(['f', 'M24 4l21 38H3z'], ['k', 'M22 17h4l-1 13h-2zM22 34h4v4h-4z']),
  lock: draw(['-g', 'M15 22v-7c0-12 18-12 18 0v7'], ['g', 'M9 21h30v22H9z'], ['k', 'M22 28h4v8h-4z']),
  sun: draw(['f', ball(24, 24, 10)], ['-f', 'M24 3v6M24 39v6M3 24h6M39 24h6M9 9l4 4M35 35l4 4M39 9l-4 4M9 39l4-4']),
  // Statuses
  fire: draw(['r', 'M25 3c12 12 17 19 13 30-4 13-24 13-28 0-3-9 2-13 6-18l4 5c2-6 1-11 5-17z'], ['f', 'M24 20c7 7 8 11 6 16-2 5-11 5-13 0-2-6 4-8 7-16z']),
  cold: draw(['-b', 'M24 4v40M7 14l34 20M41 14L7 34M24 12l-5-5M24 12l5-5M24 36l-5 5M24 36l5 5M14 18l-7 1M14 18l0-7M34 30l7-1M34 30l0 7M34 18l7 1M34 18l0-7M14 30l-7-1M14 30l0 7']),
  frozen: draw(['b', 'M13 5h22l8 12-6 23-13 5-13-5L5 17z'], ['l', 'M13 5l11 11L5 17zM24 16l11-11 8 12z'], ['-', 'M24 16v29']),
  poison: draw(['p', 'M24 4c10 13 14 19 14 26 0 18-28 18-28 0 0-7 4-13 14-26z'], ['k', 'M16 27h5v5h-5zM27 27h5v5h-5zM20 36h8v3h-8z']),
  slow: draw(['w', 'M4 38c4-6 5-9 10-9h18c5 0 7-4 7-10l5 1c1 12-3 20-12 20H6z'], ['g', ball(21, 21, 12)], ['-', 'M21 21c0-5 7-3 6 2-1 6-12 6-12-2'], ['-w', 'M40 19l-2-8M43 20l3-7']),
  'chill-immune': draw(['f', ball(24, 24, 18)], ['r', 'M24 38C10 28 13 16 20 16c3 0 4 3 4 3s1-3 4-3c7 0 10 12-4 22z']),
  up: draw(['+', 'M24 5l17 19H31v19H17V24H7z']),
  down: draw(['!', 'M24 43L7 24h10V5h14v19h10z']),
  /** Unknown: in the book, in a slot, instead of a portrait. */
  unknown: draw(['-c', 'M15 17c0-15 20-14 19-1-1 7-10 7-10 16'], ['c', ball(24, 41, 2.6)]),
  same: draw(['g', 'M7 14h34v7H7zM7 27h34v7H7z']),
  check: draw(['p', 'M5 26l8-8 7 8L36 8l7 7-23 26z']),
  cross: draw(['r', 'M12 5l12 12L36 5l7 7-12 12 12 12-7 7-12-12-12 12-7-7 12-12L5 12z']),
  // Artifacts
  top: draw(['r', 'M7 17c8-6 26-6 34 0-1 9-8 15-14 18l-3 9-3-9C15 32 8 26 7 17z'], ['g', 'M7 17c8 6 26 6 34 0l-2 7c-9 5-21 5-30 0z'], ['w', 'M22 3h4v11h-4z']),
  bell: draw(['b', 'M24 6c10 0 12 9 12 17 0 7 4 8 5 13H7c1-5 5-6 5-13 0-8 2-17 12-17z'], ['l', 'M20 38h8c0 7-8 7-8 0z'], ['g', 'M20 3h8v5h-8z'], ['-l', 'M18 14c-2 5-1 9-2 14']),
  fireflies: draw(['f', ball(14, 16, 6)], ['f', ball(33, 12, 5)], ['f', ball(31, 33, 7)], ['f', ball(12, 36, 4)], ['l', 'M10 10c-6-4-7 3-2 4zM37 8c6-3 6 4 1 4zM36 27c7-4 8 4 2 5z']),
  hook: draw(['-w', 'M43 4c-9 0-6 8-15 9'], ['m', 'M22 10l8 5-6 8c8 5 6 19-6 20C6 43 2 32 8 25l5 4c-3 4-1 8 4 8s8-6 2-10l-3-3z']),
  'thunder-jar': draw(['w', 'M15 4h18v7H15z'], ['b', 'M13 11h22c6 6 6 27 0 33H13c-6-6-6-27 0-33z'], ['f', 'M27 15L16 29h6l-3 12 13-16h-7z']),
  tar: draw(['w', 'M12 6h24c5 11 5 25 0 36H12C7 31 7 17 12 6z'], ['m', 'M9 14h30l1 5H8zM8 30h32l-1 5H9z'], ['k', 'M17 6h15v13c0 5-5 5-5 0-1-4-4-2-4 2 0 7-6 7-6 0z']),
  'owl-feather': draw(['l', 'M42 4C22 5 9 18 11 36l5 1C34 36 44 23 42 4z'], ['b', 'M42 4C28 12 17 24 13 36l3 1C34 36 44 23 42 4z'], ['-', 'M32 14C20 24 12 33 6 44M22 23v8M29 17v9']),
  mirror: draw(['w', 'M21 34h6v11h-6z'], ['g', ball(24, 20, 17)], ['b', ball(24, 20, 11)], ['l', 'M15 18c1-4 4-7 8-7l-4 14z']),
  seed: draw(['w', 'M24 22c11 3 14 12 8 19-5 5-13 5-17 0-5-7-1-16 9-19z'], ['p', 'M24 22C23 11 30 5 42 5c0 11-7 17-18 17zM24 22C22 14 16 10 7 11c1 8 8 12 17 11z']),
  hourglass: draw(['w', 'M9 4h30v6H9zM9 38h30v6H9z'], ['b', 'M13 10h22c0 8-7 10-7 14s7 6 7 14H13c0-8 7-10 7-14s-7-6-7-14z'], ['g', 'M17 15h14l-7 7zM24 28l8 9H16z']),
  'warm-stone': draw(['m', 'M7 33l5-14 13-7 14 6 4 14-9 10H15z'], ['f', 'M24 18c7 6 7 14 0 18-7-4-7-12 0-18z'], ['-f', 'M12 9c-3-3 3-3 0-6M24 8c-3-3 3-3 0-6M36 10c-3-3 3-3 0-6']),
  drum: draw(['r', 'M7 18h34v18c0 9-34 9-34 0z'], ['c', 'M7 18c0-9 34-9 34 0s-34 9-34 0z'], ['-g', 'M7 24l9 16 8-15 8 15 9-16'], ['w', 'M36 3l4 2-12 13-3-2z']),
  burrow: draw(['w', 'M3 38c4-20 14-26 21-26s17 6 21 26z'], ['k', 'M12 38c0-18 24-18 24 0z'], ['c', 'M18 30h4v3h-4zM26 30h4v3h-4z'], ['p', 'M4 38h40v5H4z']),
  'glow-jar': draw(['w', 'M15 4h18v7H15z'], ['b', 'M13 11h22c6 6 6 27 0 33H13c-6-6-6-27 0-33z'], ['f', ball(20, 22, 4)], ['f', ball(29, 29, 5)], ['f', ball(18, 36, 3)]),
};
const same = { chain: drawn.shell, hunter: drawn.jacket, herbalist: drawn.cloak, miner: drawn.jacket, mantle: drawn.cloak };
/** Glyph name from the set: the type checker catches typos in a button and message. */
export type IconName = keyof typeof drawn | keyof typeof same;
/** An item or object id may have no drawing: svg() then leaves the spot empty. */
export const icons: Record<string, string> = { ...drawn, ...same };

/** Picture kind: item by family or legend, the rest by id. */
export type PictureKind = 'item' | 'artifact' | 'lens' | 'potion' | 'foe' | 'person' | 'decor';
type Finder = (kind: PictureKind, id: string, size: 48 | 96) => string | null;
const photos: Readonly<Record<string, readonly string[] | undefined>> = pictures;
/** Model shots, list written by tools/icons. One file for both sizes. */
const source: { find: Finder } = { find: (kind, id) => (photos[kind]?.includes(id) ? `./icons/${kind}/${id}.webp` : null) };
/** Own picture source instead of shots, null: no picture, the drawing remains. */
export const setPictures = (find: Finder): void => { source.find = find; };
export function picture(kind: PictureKind, id: string, size: 48 | 96, fallback = id): HTMLElement {
  const url = source.find(kind, id, size), box = document.createElement('span');
  box.className = `picture p${size}`;
  box.setAttribute('aria-hidden', 'true');
  const drawn = icons[fallback] ?? icons[{ item: 'bag', artifact: 'artifact', lens: 'lens', potion: 'resin', foe: 'skull', person: 'person', decor: 'star' }[kind]];
  if (!url) { box.innerHTML = drawn; return box; }
  const img = new Image();
  img.alt = '';
  img.onerror = () => { box.innerHTML = drawn; };
  img.src = url;
  box.append(img);
  return box;
}
