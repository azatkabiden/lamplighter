import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import { tasks } from '../../data/tasks.ts';
import { drawRooms, taskOf, wordsOf } from '../hud/index.ts';
import { placeName } from '../hud/words.ts';
import { button, el, icons, num, panel, roll, svg } from '../kit/index.ts';
import { color } from '../kit/tokens.ts';
import { rose } from './art.ts';
import type { MenuKit } from './host.ts';
import { difficultyName } from './words.ts';

const SIGNS: Record<string, [icon: string, word: string]> = { beacon: ['beacon', t('Beacon')], rest: ['rest', t('Campfire')], chest: ['chest', t('Closed chest')], rescue: ['person', t('Someone needs help')], descent: ['key', t('Descent')] };
/** Map pixels per meter: no more needed even when one room is open. */
const CLOSE = 8;

const image = (id: string): Promise<HTMLImageElement | null> => {
  const img = new Image();
  // Without a size SVG doesn't draw onto canvas in WebKit.
  img.src = `data:image/svg+xml;utf8,${encodeURIComponent(icons[id].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '))}`;
  return new Promise((done) => { img.onload = () => done(img); img.onerror = () => done(null); });
};

/** What's on the map: glyphs of opened places and count. */
export function survey(s: Sim) {
  const { run, props, mod } = s.w, seen = mod.level?.seen ?? [], shut = (p: Sim['w']['props'][number]): boolean => p.uses === 0 && p.state === 'idle';
  const chests = props.filter((p) => p.def === 'chest' && !p.dead), here = props.filter((p) => SIGNS[p.def] && !p.dead && seen.includes(p.data.room ?? 0) && (p.def === 'beacon' || p.def === 'rest' || shut(p)));
  return { seen, marks: here, secrets: [run.secrets, s.map.spots.filter((p) => p.kind === 'secret').length] as const, chests: [chests.filter((p) => !shut(p)).length, chests.length] as const, rooms: [seen.length, s.map.pieces.length] as const };
}

/** Level map: opened places, chests, secrets. */
export function openLevelMap(s: Sim, { screens, options }: Pick<MenuKit, 'screens' | 'options'>): void {
  const { run } = s.w, info = survey(s), task = run.done ? null : taskOf(s), goal = task?.at && tasks[task.id], me = s.actor(s.w.hero.id), canvas = el('canvas'), wind = svg(rose, 'rose'), sheet = el('div', 'field', canvas, wind), signs = new Map<string, HTMLImageElement>();
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', t`Places discovered: ${info.rooms[0]} of ${info.rooms[1]}`);

  function draw(): void {
    const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)), h = Math.round(canvas.clientHeight * Math.min(2, devicePixelRatio)), rem = parseFloat(getComputedStyle(document.documentElement).fontSize) * Math.min(2, devicePixelRatio);
    if (!w || !h) return;
    canvas.width = w; canvas.height = h;
    const c = canvas.getContext('2d')!, box = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
    const put = (x: number, z: number, hw: number, hd: number): void => { box.x0 = Math.min(box.x0, x - hw); box.x1 = Math.max(box.x1, x + hw); box.z0 = Math.min(box.z0, z - hd); box.z1 = Math.max(box.z1, z + hd); };
    for (const i of info.seen) { const p = s.map.pieces[i]; if (p) { const flat = p.quarter % 2 === 0; put(p.x, p.z, (flat ? p.w : p.d) / 2, (flat ? p.d : p.w) / 2); } }
    if (me) put(me.x, me.z, 6, 6);
    if (box.x0 > box.x1) return;
    const edge = rem * 3, k = Math.min((w - edge * 2) / (box.x1 - box.x0), (h - edge * 2) / (box.z1 - box.z0), CLOSE * (rem / 10) * 1.4);
    const ox = w / 2 - ((box.x0 + box.x1) / 2) * k, oz = h / 2 - ((box.z0 + box.z1) / 2) * k, size = Math.min(rem * 3.4, Math.max(rem * 2.2, k * 5));
    // Compass rose stands in a corner without rooms; none such: not needed.
    const wide = rem * 11, spot = [[1, 0], [0, 0], [1, 1], [0, 1]].find(([right, low]) => !info.seen.some((i) => { const p = s.map.pieces[i]; if (!p) return false; const flat = p.quarter % 2 === 0, hw = ((flat ? p.w : p.d) / 2) * k, hd = ((flat ? p.d : p.w) / 2) * k, x = ox + p.x * k, z = oz + p.z * k; return (right ? x + hw > w - wide : x - hw < wide) && (low ? z + hd > h - wide : z - hd < wide); }));
    wind.hidden = !spot;
    if (spot) Object.assign(wind.style, { left: spot[0] ? 'auto' : '2.2rem', right: spot[0] ? '2.2rem' : 'auto', top: spot[1] ? 'auto' : '2.2rem', bottom: spot[1] ? '2.2rem' : 'auto' });
    c.save(); c.translate(ox, oz); drawRooms(c, s.map, info.seen, k); c.restore();
    for (const p of info.marks) { const img = signs.get(SIGNS[p.def][0]); if (!img) continue; c.globalAlpha = p.def === 'rest' && p.uses === 0 && p.state === 'idle' ? 0.75 : 1; c.drawImage(img, ox + p.x * k - size / 2, oz + p.z * k - size / 2, size, size); c.globalAlpha = 1; }
    // Level task: in an unopened place too, or it's unclear where to go.
    const flag = goal && signs.get(goal.icon);
    if (flag) {
      const x = Math.max(size, Math.min(w - size, ox + task!.at!.x * k)), z = Math.max(size, Math.min(h - size, oz + task!.at!.z * k));
      c.beginPath(); c.arc(x, z, size * 0.72, 0, Math.PI * 2); c.fillStyle = color.lamp; c.fill(); c.strokeStyle = color.night; c.lineWidth = rem * 0.2; c.stroke();
      c.drawImage(flag, x - size / 2, z - size / 2, size, size);
    }
    if (!me) return;
    // Hero: red arrowhead toward facing, as on the minimap.
    c.translate(ox + me.x * k, oz + me.z * k);
    c.rotate(me.face + Math.PI / 2);
    c.beginPath(); c.moveTo(0, -rem * 1.7); c.lineTo(rem * 1.2, rem * 1.3); c.lineTo(0, rem * 0.6); c.lineTo(-rem * 1.2, rem * 1.3); c.closePath();
    c.fillStyle = color.hoodLight; c.strokeStyle = color.night; c.lineWidth = rem * 0.5; c.lineJoin = 'round'; c.stroke(); c.fill();
  }

  const tally = (icon: string, name: string, [n, of]: readonly [number, number], word = t('of')): HTMLElement | null => (of ? el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', `${num(n)} ${word} ${num(of)}`)) : null);
  const kinds = [...new Set(info.marks.map((p) => p.def))], hero = svg(`<svg viewBox="0 0 24 24"><path d="M12 2l8 20-8-5-8 5z" fill="${color.hoodLight}" stroke="${color.night}" stroke-width="3" stroke-linejoin="round"/></svg>`, 'glyph');
  const side = el('div', 'paper', roll(el('div', 'rest', task && el('p', 'task', el('b', '', wordsOf(task)[0] && `${wordsOf(task)[0]}. `), `${wordsOf(task)[1]}.`), el('div', 'facts', tally('world', t('Places'), info.rooms), tally('chest', t('Chests'), info.chests), tally('secret', t('Secrets'), info.secrets)),
    info.secrets[1] > info.secrets[0] && el('p', '', t('Cracks in the wall, footprints and dead lamps give secrets away.')),
    el('ul', 'signs', el('li', '', hero, t('You are here')), goal && el('li', '', svg(icons[goal.icon], 'glyph'), goal.mark), ...kinds.map((d) => el('li', '', svg(icons[SIGNS[d][0]], 'glyph'), SIGNS[d][1]))))));
  const root = panel({
    title: placeName(run), note: run.kind === 'campaign' ? difficultyName(run.difficulty) : '', cls: 'menu level-map', body: [el('div', 'plan', sheet, side)],
    foot: [button({ label: t('Close'), kind: 'quiet', key: () => options.keys.label('Escape'), onPress: () => { screens.sound('ui.back'); screens.close('level-map'); } })],
  });
  const watch = new ResizeObserver(draw);
  screens.show({ id: 'level-map', key: 'map', root, onClose: () => watch.disconnect() });
  watch.observe(canvas);
  draw();
  void Promise.all([...new Set([...kinds.map((d) => SIGNS[d][0]), ...(goal ? [goal.icon] : [])])].map(async (id) => { const img = await image(id); if (img) signs.set(id, img); })).then(() => { root.dataset.drawn = ''; draw(); });
}

