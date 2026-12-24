import type { Sim } from '../../core/api.ts';
import { makeWake } from './wake.ts';
import type { GameMap, Ground } from '../../core/types.ts';
import { color } from '../kit/tokens.ts';
import { cell, counter, el, icons, textCell, WORDS } from '../kit/index.ts';

const WATER: Partial<Record<Ground['kind'], string>> = { shallow: '#9fb8a8', deep: '#6f97a3', pit: '#4b3a30', lava: '#d4502f', ice: '#dbe6e4', rail: '#b98f5a' };

/** Рисованная карта открытых мест. Точка мира (x, z) попадает в (x · k, z · k): сдвиг ставит вызвавший. Её же берёт карта уровня. */
export function drawRooms(c: CanvasRenderingContext2D, map: GameMap, seen: readonly number[], k: number): void {
  const at = (room: number): [number, number, number, number] => { const p = map.pieces[room], flat = p.quarter % 2 === 0, w = flat ? p.w : p.d, d = flat ? p.d : p.w; return [(p.x - w / 2) * k, (p.z - d / 2) * k, w * k, d * k]; };
  const rooms = seen.filter((i) => map.pieces[i]);
  c.save();
  c.beginPath();
  for (const i of rooms) c.rect(...at(i));
  c.lineJoin = 'round';
  c.strokeStyle = color.inkSoft; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#e9cf98'; c.fill();
  c.clip();
  for (const g of map.grounds) {
    const paint = WATER[g.kind];
    if (!paint) continue;
    c.save(); c.translate(g.x * k, g.z * k); c.rotate(g.face); c.fillStyle = paint; c.fillRect(-g.hw * k, -g.hd * k, g.hw * 2 * k, g.hd * 2 * k); c.restore();
  }
  c.lineCap = 'round';
  for (const w of map.walls) {
    c.strokeStyle = w.low ? color.inkSoft : color.ink;
    c.lineWidth = Math.max(1.6, w.r * 2 * k);
    c.beginPath(); c.moveTo(w.x * k, w.z * k); c.lineTo(w.x2 * k + 0.01, w.z2 * k); c.stroke();
  }
  c.restore();
}

/** Метров от героя до края мини-карты. */
const REACH = 26;
/** Герой прошёл столько метров: пора перерисовать. */
const MOVE = 0.35;
const SIGNS: Record<string, string> = { beacon: 'beacon', rest: 'rest', chest: 'chest', rescue: 'person', descent: 'key' };

/** Мини-карта в тонком латунном ободке, под ней угольки и строка вылазки. Карту будит новое место, угольки их приход. */
export function makeMap() {
  const canvas = el('canvas'), embers = counter('ember', WORDS.ember), note = el('p', 'note'), disc = el('div', 'compass', canvas), purse = el('div', 'purse', embers.root), root = el('div', 'corner', disc, purse, note);
  const mapWake = makeWake(disc), purseWake = makeWake(purse), roomNews = cell((_: number) => mapWake.poke()), emberNews = cell((_: number) => purseWake.poke());
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Мини-карта');
  const say = textCell(note), show = cell((on: boolean) => { root.classList.toggle('nomap', !on); });
  const images = new Map<string, HTMLImageElement>();
  for (const id of new Set(Object.values(SIGNS))) {
    const img = new Image();
    // Без размера SVG в WebKit на холст не ложится.
    img.src = `data:image/svg+xml;utf8,${encodeURIComponent(icons[id].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '))}`;
    img.onload = () => { stale = true; };
    images.set(id, img);
  }
  const c = canvas.getContext('2d')!, sheet = document.createElement('canvas');
  let map: GameMap | null = null, rooms = -1, size = 0, stale = true, x = NaN, z = NaN, face = 0, used = -1, k = 1;

  /** Спрятанный холст (лагерь, экран поверх) меряется нулём: тогда размера ещё нет, его возьмёт первый показ. */
  function measure(): void {
    size = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio));
    if (size) canvas.width = canvas.height = size;
    stale = true;
  }

  function redraw(s: Sim): void {
    const b = s.map.bounds, me = s.actor(s.w.hero.id)!, seen = s.w.mod.level.seen;
    k = size / 2 / REACH;
    if (map !== s.map || rooms !== seen.length || stale) {
      map = s.map; rooms = seen.length;
      sheet.width = Math.max(1, Math.ceil((b.x1 - b.x0 + 4) * k)); sheet.height = Math.max(1, Math.ceil((b.z1 - b.z0 + 4) * k));
      const g = sheet.getContext('2d')!;
      g.translate((2 - b.x0) * k, (2 - b.z0) * k);
      drawRooms(g, s.map, seen, k);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = color.paperDark;
    c.fillRect(0, 0, size, size);
    c.drawImage(sheet, size / 2 - (me.x - b.x0 + 2) * k, size / 2 - (me.z - b.z0 + 2) * k);
    const mark = size * 0.13;
    for (const p of s.w.props) {
      const img = images.get(SIGNS[p.def]);
      if (!img?.complete || p.dead || p.uses > 0 || (p.def !== 'beacon' && p.def !== 'rest' && p.state !== 'idle') || !seen.includes(p.data.room ?? 0)) continue;
      const px = size / 2 + (p.x - me.x) * k, py = size / 2 + (p.z - me.z) * k;
      if (Math.hypot(px - size / 2, py - size / 2) < size * 0.5) c.drawImage(img, px - mark / 2, py - mark / 2, mark, mark);
    }
    // Герой: красный наконечник в сторону взгляда.
    c.translate(size / 2, size / 2);
    c.rotate(me.face + Math.PI / 2);
    c.beginPath(); c.moveTo(0, -size * 0.06); c.lineTo(size * 0.042, size * 0.045); c.lineTo(0, size * 0.022); c.lineTo(-size * 0.042, size * 0.045); c.closePath();
    c.fillStyle = color.hoodLight; c.strokeStyle = color.night; c.lineWidth = size / 80; c.lineJoin = 'round'; c.stroke(); c.fill();
    x = me.x; z = me.z; face = me.face; stale = false;
  }

  return {
    root,
    resize: measure,
    wake(): void { mapWake.poke(); purseWake.poke(); },
    update(s: Sim, text: string, dt: number): void {
      const me = s.actor(s.w.hero.id), level = s.w.mod.level;
      embers.set(s.w.profile.embers);
      emberNews(s.w.profile.embers); purseWake.tick(dt);
      roomNews(level?.seen.length ?? 0); mapWake.tick(dt);
      say(text);
      const on = s.w.run.kind !== 'camp' && !!level && s.map.pieces.length > 0;
      show(on);
      if (!on || !me) return;
      if (!size) measure();
      if (!size) return;
      let count = 0;
      for (const p of s.w.props) if (SIGNS[p.def] && (p.uses > 0 || p.state !== 'idle')) count++;
      if (!stale && map === s.map && rooms === level.seen.length && used === count && Math.abs(me.x - x) + Math.abs(me.z - z) < MOVE && Math.abs(Math.sin((me.face - face) / 2)) < 0.06) return;
      used = count;
      redraw(s);
    },
  };
}
