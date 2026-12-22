import { color } from './tokens.ts';
import type { Color } from './tokens.ts';

/** Материалы рисуются один раз при запуске: доски, латунь, бумага. Ни одной готовой картинки. */
type Ctx = CanvasRenderingContext2D;
/** Точек рисунка на точку страницы: хватает на 4K и на Retina. */
const K = 3;

/** Своя случайность: рисунок одинаков при каждом запуске. */
function dice(seed: number): (a: number, b: number) => number {
  let t = seed;
  return (a, b) => { t = (t * 1664525 + 1013904223) >>> 0; return a + (t / 4294967296) * (b - a); };
}
const mix = (a: string, b: string, k: number): string => {
  const at = (h: string, i: number): number => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * k).toString(16).padStart(2, '0')).join('')}`;
};
const alpha = (hex: string, a: number): string => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`;

/** Рубленый прямоугольник: углы срезаны чуть по-разному, как у доски из-под топора. */
function hewn(c: Ctx, x: number, y: number, w: number, h: number, cut: number, r: (a: number, b: number) => number): void {
  const v = (): number => cut * r(0.75, 1.25);
  const p: [number, number][] = [[x + v(), y], [x + w - v(), y], [x + w, y + v()], [x + w, y + h - v()], [x + w - v(), y + h], [x + v(), y + h], [x, y + h - v()], [x, y + v()]];
  c.beginPath();
  p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
  c.closePath();
}

/** Доска вдоль x: волокна крупным мазком, светлое потёртое ребро сверху, тёмное снизу. */
function plank(c: Ctx, x: number, y: number, w: number, h: number, seed: number, dark: string, light: string, o: { cut?: number; edge?: string; grain?: number } = {}): void {
  const r = dice(seed), cut = o.cut ?? 3, grain = o.grain ?? 1;
  c.save();
  hewn(c, x, y, w, h, cut, r);
  c.fillStyle = color.night;
  c.fill();
  hewn(c, x + 1, y + 1, w - 2, h - 2, cut, r);
  c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, light); g.addColorStop(0.35, mix(dark, light, 0.55)); g.addColorStop(1, dark);
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  c.lineCap = 'round';
  for (let i = 0; i < (h / 3) * grain; i++) {
    const yy = y + r(2, h - 2), len = r(w * 0.25, w * 0.9), xx = x + r(-len * 0.4, w - len * 0.4), bend = r(-1.6, 1.6);
    c.strokeStyle = i % 3 ? alpha(color.night, r(0.1, 0.3)) : alpha(color.brassLight, r(0.03, 0.09));
    c.lineWidth = r(0.5, 1.7);
    c.beginPath();
    c.moveTo(xx, yy);
    c.bezierCurveTo(xx + len * 0.3, yy + bend, xx + len * 0.6, yy - bend, xx + len, yy + bend * 0.5);
    c.stroke();
  }
  // Фаска: светлая сверху и слева с потёртыми разрывами, тень снизу.
  c.lineWidth = 1.6;
  c.strokeStyle = o.edge ?? color.edge;
  for (let xx = x + cut; xx < x + w - cut;) { const len = r(10, 34); c.globalAlpha = r(0.55, 1); c.beginPath(); c.moveTo(xx, y + 1.8); c.lineTo(Math.min(x + w - cut, xx + len), y + 1.8 + r(-0.3, 0.3)); c.stroke(); xx += len + r(0, 4); }
  c.globalAlpha = 0.5;
  c.beginPath(); c.moveTo(x + 1.6, y + cut); c.lineTo(x + 1.6, y + h - cut); c.stroke();
  c.globalAlpha = 0.55;
  c.strokeStyle = color.night;
  c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(x + cut, y + h - 2); c.lineTo(x + w - cut, y + h - 2); c.stroke();
  c.restore();
}

function rivet(c: Ctx, x: number, y: number, r: number): void {
  c.fillStyle = color.night;
  c.beginPath(); c.arc(x, y + 0.5, r + 0.9, 0, 7); c.fill();
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.5, 0, x, y, r);
  g.addColorStop(0, color.brassLight); g.addColorStop(0.5, color.brass); g.addColorStop(1, color.brassDark);
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}

/** Латунная накладка на левый верхний угол; остальные углы зеркалом. */
function corner(c: Ctx, size: number, wide: number): void {
  c.beginPath();
  c.moveTo(1, 4); c.lineTo(4, 1); c.lineTo(size, 1); c.lineTo(size + 3, wide * 0.5); c.lineTo(size - 1, wide);
  c.quadraticCurveTo(wide + 3, wide + 1, wide, size - 1);
  c.lineTo(wide * 0.5, size + 3); c.lineTo(1, size); c.closePath();
  c.lineJoin = 'round';
  const g = c.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, color.brassLight); g.addColorStop(0.35, color.brass); g.addColorStop(1, color.brassDark);
  c.fillStyle = g; c.strokeStyle = color.night; c.lineWidth = 1.6;
  c.fill(); c.stroke();
  c.strokeStyle = alpha(color.brassLight, 0.75); c.lineWidth = 1;
  c.beginPath(); c.moveTo(3, size - 1); c.lineTo(3, 5); c.lineTo(5, 3); c.lineTo(size - 1, 3); c.stroke();
  rivet(c, wide * 0.55, wide * 0.55, 2.6);
}

function sheet(w: number, h: number, draw: (c: Ctx) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = w * K; canvas.height = h * K;
  const c = canvas.getContext('2d')!;
  c.scale(K, K);
  draw(c);
  return `url(${canvas.toDataURL()})`;
}
/** Повёрнутая доска: стойка рамы. */
const upright = (c: Ctx, x: number, y: number, w: number, h: number, seed: number, dark: string, light: string): void => {
  c.save(); c.translate(x + w, y); c.rotate(Math.PI / 2); plank(c, 0, 0, h, w, seed, dark, light, { cut: 2 }); c.restore();
};

const dark = '#3a2015', mid = '#7a4a29';
/** Рама с латунными углами. Срез 26 точек, середина прозрачная. */
const frame = (): string => sheet(120, 120, (c) => {
  upright(c, 0, 8, 15, 104, 11, dark, mid);
  c.save(); c.translate(120, 0); c.scale(-1, 1); upright(c, 0, 8, 15, 104, 17, dark, mid); c.restore();
  plank(c, 2, 0, 116, 16, 5, dark, '#8a5630', { cut: 3 });
  plank(c, 2, 105, 116, 15, 8, '#321b12', '#6b3f23', { cut: 3 });
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [120, 0, -1, 1], [0, 120, 1, -1], [120, 120, -1, -1]]) { c.save(); c.translate(x, y); c.scale(sx, sy); corner(c, 23, 14); c.restore(); }
});
/** Тёмный щит внутри рамы: широкие доски со щелями. Повторяется. */
const boards = (): string => sheet(320, 168, (c) => {
  c.fillStyle = color.night;
  c.fillRect(0, 0, 320, 168);
  for (let i = 0; i < 3; i++) {
    const y = i * 56, r = dice(40 + i * 7), g = c.createLinearGradient(0, y, 0, y + 56);
    g.addColorStop(0, '#3a2116'); g.addColorStop(0.12, '#301b13'); g.addColorStop(1, '#26150f');
    c.fillStyle = g;
    c.fillRect(0, y + 1, 320, 54);
    for (let n = 0; n < 22; n++) {
      const yy = y + r(5, 51), len = r(60, 240), x = r(0, 320), bend = r(-3, 3);
      c.strokeStyle = n % 4 ? alpha(color.night, r(0.15, 0.4)) : alpha(color.edge, r(0.06, 0.14));
      c.lineWidth = r(0.6, 2);
      // Дважды, чтобы края листа сошлись.
      for (const dx of [0, -320]) { c.beginPath(); c.moveTo(x + dx, yy); c.bezierCurveTo(x + dx + len * 0.3, yy + bend, x + dx + len * 0.7, yy - bend, x + dx + len, yy); c.stroke(); }
    }
    c.fillStyle = alpha(color.edge, 0.28);
    c.fillRect(0, y + 1, 320, 1);
  }
});
/** Полка под гнёздами и таблички. */
const shelf = (): string => sheet(120, 40, (c) => { plank(c, 0, 0, 120, 40, 23, dark, '#7d4c2a', { cut: 5 }); rivet(c, 8, 20, 2.8); rivet(c, 112, 20, 2.8); });
const button = (seed: number, a: string, b: string, edge: string): string => sheet(120, 44, (c) => {
  plank(c, 0, 2, 120, 42, seed, color.night, color.night, { cut: 6, edge: color.night, grain: 0 });
  plank(c, 0, 0, 120, 41, seed, a, b, { cut: 6, edge });
});
/** Лист: рваный край, подпалины по краям. Срез 14. */
const paper = (seed: number, core: string, rim: string): string => sheet(120, 90, (c) => {
  const r = dice(seed), pts: [number, number][] = [];
  const side = (n: number, f: (k: number) => [number, number]): void => { for (let i = 0; i < n; i++) pts.push(f(i / n)); };
  side(26, (k) => [3 + k * 114, 3 + r(-1.3, 1.3)]); side(18, (k) => [117 + r(-1.3, 1.3), 3 + k * 84]);
  side(26, (k) => [117 - k * 114, 87 + r(-1.3, 1.3)]); side(18, (k) => [3 + r(-1.3, 1.3), 87 - k * 84]);
  const path = (): void => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  c.shadowColor = alpha(color.night, 0.8); c.shadowBlur = 3 * K; c.shadowOffsetY = 1.5 * K;
  path(); c.fillStyle = core; c.fill();
  c.shadowColor = 'transparent';
  c.save(); path(); c.clip();
  // Подпалина от края внутрь.
  for (let wide = 13; wide > 1; wide -= 1.5) { path(); c.strokeStyle = alpha(rim, 0.03 + 0.1 / wide); c.lineWidth = wide * 2; c.stroke(); }
  path(); c.strokeStyle = alpha(rim, 0.8); c.lineWidth = 2.6; c.stroke();
  c.restore();
});
/** Гнездо вещи: углубление и ободок. Редкость видна и по ободу, и по ромбикам снизу. */
const nest = (a: string, b: string, gems: number, gem: string): string => sheet(60, 60, (c) => {
  const r = dice(3);
  hewn(c, 0, 0, 60, 60, 8, r); c.fillStyle = color.night; c.fill();
  hewn(c, 1.5, 1.5, 57, 57, 7.5, r);
  const g = c.createLinearGradient(0, 0, 20, 60); g.addColorStop(0, b); g.addColorStop(0.5, a); g.addColorStop(1, mix(a, color.night, 0.45));
  c.fillStyle = g; c.fill();
  hewn(c, 5.5, 5.5, 49, 49, 6, r); c.fillStyle = color.night; c.fill();
  const inner = c.createRadialGradient(30, 24, 4, 30, 30, 36); inner.addColorStop(0, mix('#4d3122', gem, gems ? 0.18 : 0)); inner.addColorStop(1, '#1f120d');
  hewn(c, 7, 7, 46, 46, 5.5, r); c.fillStyle = inner; c.fill();
  c.strokeStyle = alpha(color.brassLight, 0.6); c.lineWidth = 1; c.beginPath(); c.moveTo(10, 2.8); c.lineTo(50, 2.8); c.stroke();
  for (let i = 0; i < gems; i++) {
    const x = 30 + (i - (gems - 1) / 2) * 11, y = 56;
    c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 4); c.lineTo(x - 5, y); c.closePath();
    c.fillStyle = gem; c.strokeStyle = color.night; c.lineWidth = 1.4; c.fill(); c.stroke();
    c.fillStyle = '#ffffffb0'; c.beginPath(); c.moveTo(x, y - 3.4); c.lineTo(x + 1.6, y - 0.6); c.lineTo(x - 2.4, y - 0.4); c.fill();
  }
});
/** Жёлоб полосы с латунными концами. Срез 9 на 14. */
const trough = (): string => sheet(100, 26, (c) => {
  const r = dice(6);
  hewn(c, 0, 0, 100, 26, 5, r); c.fillStyle = color.night; c.fill();
  hewn(c, 1.5, 1.5, 97, 23, 4.5, r); const g = c.createLinearGradient(0, 0, 0, 26); g.addColorStop(0, color.brassLight); g.addColorStop(0.4, color.brass); g.addColorStop(1, color.brassDark); c.fillStyle = g; c.fill();
  hewn(c, 4, 4, 92, 18, 3, r); c.fillStyle = color.night; c.fill();
  c.clearRect(10, 5.5, 80, 15);
  c.fillStyle = '#1a0f0c'; c.fillRect(10, 5.5, 80, 15);
});
/** Краска в полосе: крупные мазки и блик сверху. */
const liquid = (a: string, b: string, seed: number): string => sheet(160, 20, (c) => {
  const r = dice(seed), g = c.createLinearGradient(0, 0, 0, 20);
  g.addColorStop(0, b); g.addColorStop(0.4, a); g.addColorStop(1, mix(a, color.night, 0.4));
  c.fillStyle = g; c.fillRect(0, 0, 160, 20);
  c.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const x = r(-10, 160), y = r(3, 18), len = r(8, 34); c.strokeStyle = alpha(i % 2 ? color.night : color.brassLight, r(0.05, 0.16)); c.lineWidth = r(1, 3); c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y + r(-1.5, 1.5)); c.stroke(); }
  c.fillStyle = '#ffffff50'; c.fillRect(0, 2.4, 160, 2);
});

/** Имена переменных CSS, под которыми материалы доступны стилям. */
export function materials(): Record<string, string> {
  return {
    frame: frame(), boards: boards(), shelf: shelf(),
    button: button(31, '#5a3520', '#9a6237', '#d9a066'), 'button-lit': button(31, '#8a5526', '#d9964a', '#ffe3a0'), 'button-main': button(37, '#8a2618', '#c94a2c', '#ffab7d'),
    'button-main-lit': button(37, '#b03a1e', '#ec7442', '#ffe3a0'), 'button-off': button(31, '#33231b', '#4a362a', '#5d4636'),
    paper: paper(9, color.paper, '#8a5a2c'), note: paper(21, '#e6cd9b', '#6b4220'),
    'nest-common': nest('#7b5537', '#a87c52', 0, color.common), 'nest-rare': nest('#3d6cb0', '#9cc8ff', 1, color.rare), 'nest-legendary': nest('#c98420', '#ffe08c', 2, color.legendary), 'nest-empty': nest('#46301f', '#624630', 0, color.common),
    trough: trough(), 'fill-health': liquid(color.health, color.healthLight, 12), 'fill-shield': liquid('#8fb6ea', '#eaf4ff', 14), 'fill-lamp': liquid('#f0a02c', '#ffe08c', 15), 'fill-boss': liquid('#8c4bd0', '#c896ff', 16), 'fill-wound': liquid('#f2c37a', '#ffe9bf', 18),
  };
}

/** Ободки редкости для схемы, где цвета редкости другие. Остальные материалы общие. */
export function schemeMaterials(own: Partial<Record<Color, string>>): Record<string, string> {
  const rim = (id: 'rare' | 'legendary', gems: number): Record<string, string> => { const c = own[id]; return c ? { [`nest-${id}`]: nest(mix(c, color.night, 0.3), mix(c, '#ffffff', 0.45), gems, c) } : {}; };
  return { ...rim('rare', 1), ...rim('legendary', 2) };
}
