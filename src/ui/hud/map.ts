import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import { makeWake } from './wake.ts';
import { drawAll, drawPaper, paperOf, work } from './chart.ts';
import type { GameMap } from '../../core/types.ts';
import { color } from '../kit/tokens.ts';
import { cell, counter, el, icons, textCell, WORDS } from '../kit/index.ts';
import { tasks } from '../../data/tasks.ts';
import type { Goal } from './marks.ts';

/** Meters from hero to minimap edge. */
const REACH = 26;
/** Hero walked this many meters: time to redraw. */
const MOVE = 0.35;
/** Margin around level on the sheet, m. */
const PAD = 2;
/** How many ms of a frame can go to a new place. */
const SLICE = 1;
const SIGNS: Record<string, string> = { beacon: 'beacon', rest: 'rest', chest: 'chest', rescue: 'person', descent: 'key' };

/** Minimap in a thin brass rim, below it embers and the run line. A new place wakes the map, embers wake on arrival. */
export function makeMap() {
  const canvas = el('canvas'), embers = counter('ember', WORDS.ember), note = el('p', 'note'), disc = el('div', 'compass', canvas), purse = el('div', 'purse', embers.root), root = el('div', 'corner', disc, purse, note);
  const mapWake = makeWake(disc), purseWake = makeWake(purse), roomNews = cell((_: number) => mapWake.poke()), emberNews = cell((_: number) => purseWake.poke());
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', t('Minimap'));
  const say = textCell(note), show = cell((on: boolean) => { root.classList.toggle('nomap', !on); });
  const images = new Map<string, HTMLImageElement>();
  for (const id of new Set([...Object.values(SIGNS), ...Object.values(tasks).map((t) => t.icon)])) {
    const img = new Image();
    // Without a size SVG doesn't draw onto canvas in WebKit.
    img.src = `data:image/svg+xml;utf8,${encodeURIComponent(icons[id].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '))}`;
    img.onload = () => { stale = true; };
    images.set(id, img);
  }
  const c = canvas.getContext('2d')!, sheet = document.createElement('canvas'), art = document.createElement('canvas');
  let map: GameMap | null = null, rooms = -1, size = 0, stale = true, x = NaN, z = NaN, face = 0, used = -1, k = 1, job: ReturnType<typeof paperOf> | null = null, paper: Path2D | null = null, goalX = NaN, goalZ = NaN;

  /** A hidden canvas (camp, screen on top) measures zero: no size yet, the first show takes it. */
  function measure(): void {
    size = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio));
    if (size) canvas.width = canvas.height = size;
    map = null; stale = true;
  }

  /** Sheet of open places: outline and finished picture inside. */
  function lay(s: Sim, path: Path2D): void {
    const b = s.map.bounds, g = sheet.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, sheet.width, sheet.height);
    g.translate((PAD - b.x0) * k, (PAD - b.z0) * k);
    drawPaper(g, path, k, () => g.drawImage(art, b.x0 - PAD, b.z0 - PAD, art.width / k, art.height / k));
    stale = true;
  }
  /** Expensive for the whole level at once: behind the loading screen or after a size change. */
  function build(s: Sim): void {
    const b = s.map.bounds, seen = s.w.mod.level.seen;
    map = s.map; rooms = seen.length; job = paper = null; k = size / 2 / REACH;
    for (const q of [art, sheet]) { q.width = Math.max(1, Math.ceil((b.x1 - b.x0 + 2 * PAD) * k)); q.height = Math.max(1, Math.ceil((b.z1 - b.z0 + 2 * PAD) * k)); }
    const g = art.getContext('2d')!;
    g.translate((PAD - b.x0) * k, (PAD - b.z0) * k);
    drawAll(g, s.map, k);
    lay(s, work(paperOf(s.map, seen))!);
  }
  /** New place opened: outline computed in batches, drawn on a separate frame. Till then the old map shows. */
  function reveal(s: Sim): void {
    const seen = s.w.mod.level.seen;
    if (rooms !== seen.length) { rooms = seen.length; paper = null; job = paperOf(s.map, seen); }
    if (paper) { lay(s, paper); paper = null; } else if (job) { paper = work(job, SLICE) ?? null; if (paper) job = null; }
  }

  function redraw(s: Sim, goal: Goal): void {
    const b = s.map.bounds, me = s.actor(s.w.hero.id)!, seen = s.w.mod.level.seen;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = color.paperDark;
    c.fillRect(0, 0, size, size);
    c.drawImage(sheet, size / 2 - (me.x - b.x0 + PAD) * k, size / 2 - (me.z - b.z0 + PAD) * k);
    const mark = size * 0.13;
    for (const p of s.w.props) {
      // Its circle draws the goal itself below.
      if (goal.on && p.x === goal.x && p.z === goal.z) continue;
      const img = images.get(SIGNS[p.def]);
      if (!img?.complete || p.dead || p.uses > 0 || (p.def !== 'beacon' && p.def !== 'rest' && p.state !== 'idle') || !seen.includes(p.data.room ?? 0)) continue;
      const px = size / 2 + (p.x - me.x) * k, py = size / 2 + (p.z - me.z) * k;
      if (Math.hypot(px - size / 2, py - size / 2) < size * 0.5) c.drawImage(img, px - mark / 2, py - mark / 2, mark, mark);
    }
    // Goal always visible: a far one sits at the edge in its direction.
    goalX = goal.x; goalZ = goal.z;
    const sign = goal.on ? images.get(goal.icon) : null;
    if (sign?.complete) {
      const dx = (goal.x - me.x) * k, dz = (goal.z - me.z) * k, near = Math.min(1, (size * 0.4) / Math.max(1, Math.hypot(dx, dz))), px = size / 2 + dx * near, py = size / 2 + dz * near;
      c.beginPath(); c.arc(px, py, mark * 0.72, 0, Math.PI * 2); c.fillStyle = color.lamp; c.fill(); c.strokeStyle = color.night; c.lineWidth = size / 90; c.stroke();
      c.drawImage(sign, px - mark / 2, py - mark / 2, mark, mark);
    }
    // Hero: red arrowhead toward facing.
    c.translate(size / 2, size / 2);
    c.rotate(me.face + Math.PI / 2);
    c.beginPath(); c.moveTo(0, -size * 0.06); c.lineTo(size * 0.042, size * 0.045); c.lineTo(0, size * 0.022); c.lineTo(-size * 0.042, size * 0.045); c.closePath();
    c.fillStyle = color.hoodLight; c.strokeStyle = color.night; c.lineWidth = size / 80; c.lineJoin = 'round'; c.stroke(); c.fill();
    x = me.x; z = me.z; face = me.face; stale = false;
  }

  const shows = (s: Sim): boolean => s.w.run.kind !== 'camp' && !!s.w.mod.level && s.map.pieces.length > 0;
  return {
    root,
    resize: measure,
    /** New place: drawing ready before the loading screen leaves. */
    world(s: Sim): void { show(shows(s)); measure(); if (size && shows(s)) build(s); },
    wake(): void { mapWake.poke(); purseWake.poke(); },
    /** goal: where the goal mark leads, level task or beacon. */
    update(s: Sim, text: string, dt: number, goal: Goal): void {
      const me = s.actor(s.w.hero.id), level = s.w.mod.level;
      embers.set(s.w.profile.embers);
      emberNews(s.w.profile.embers); purseWake.tick(dt);
      roomNews(level?.seen.length ?? 0); mapWake.tick(dt);
      say(text);
      const on = shows(s);
      show(on);
      if (!on || !me) return;
      if (!size) measure();
      if (!size) return;
      if (map !== s.map) build(s); else reveal(s);
      let count = 0;
      for (const p of s.w.props) if (SIGNS[p.def] && (p.uses > 0 || p.state !== 'idle')) count++;
      if (!stale && used === count && (goal.on ? Math.abs(goal.x - goalX) + Math.abs(goal.z - goalZ) < MOVE : Number.isNaN(goalX)) && Math.abs(me.x - x) + Math.abs(me.z - z) < MOVE && Math.abs(Math.sin((me.face - face) / 2)) < 0.06) return;
      used = count;
      redraw(s, goal);
    },
  };
}
