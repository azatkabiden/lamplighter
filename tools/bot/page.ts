import { describe, goTo, open } from './follow.ts';

/** Повтор на странице: план или запись после #, ?stop — шаг, перед которым встать. play в консоли — весь прогон. */
const play = open(decodeURIComponent(location.hash.slice(1))), stop = Number(new URLSearchParams(location.search).get('stop') ?? 0);
const text = document.getElementById('text')!, canvas = document.getElementById('map') as HTMLCanvasElement, c = canvas.getContext('2d')!;
/** Точек в метре. */
const ZOOM = 22;

/** Вид сверху: стены, зоны, предметы, снаряды, существа. */
function draw(): void {
  const { s } = play.game, me = s.hero.actor(), X = (x: number): number => (x - me.x) * ZOOM + canvas.width / 2, Z = (z: number): number => (z - me.z) * ZOOM + canvas.height / 2;
  const disc = (x: number, z: number, r: number, color: string): void => { c.fillStyle = color; c.beginPath(); c.arc(X(x), Z(z), Math.max(2, r * ZOOM), 0, 7); c.fill(); };
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.lineCap = 'round';
  for (const w of [...s.map.walls, ...s.w.walls]) {
    c.strokeStyle = 'def' in w ? '#b08040' : w.low ? '#4a5266' : '#6d7690';
    c.lineWidth = Math.max(2, w.r * 2 * ZOOM);
    c.beginPath(); c.moveTo(X(w.x), Z(w.z)); c.lineTo(X(w.x2) + 0.01, Z(w.z2)); c.stroke();
  }
  for (const p of s.w.platforms) { c.strokeStyle = '#8f7f5a'; c.lineWidth = 2; c.strokeRect(X(p.x - p.hw), Z(p.z - p.hd), p.hw * 2 * ZOOM, p.hd * 2 * ZOOM); }
  for (const z of s.w.zones) disc(z.x, z.z, Math.max(z.shape.r, 0.3), z.blow || z.def === 'warn' ? '#c0392b55' : '#5f8f6f44');
  for (const p of s.w.props) if (!p.dead) disc(p.x, p.z, p.r, '#c9a227');
  for (const d of s.w.drops) disc(d.x, d.z, 0.15, '#f1e4a0');
  for (const o of s.w.shots) disc(o.x, o.z, o.r, '#ff7a59');
  for (const a of s.w.actors) {
    disc(a.x, a.z, a.r, a.id === me.id ? '#7fd1ff' : '#e06666');
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(a.x), Z(a.z)); c.lineTo(X(a.x + Math.cos(a.face) * a.r), Z(a.z + Math.sin(a.face) * a.r)); c.stroke();
  }
}
function show(): void {
  const f = play.result.found;
  text.textContent = `${describe(play)}${f ? `\n\nшаг ${f.step}, ${f.kind}: ${f.what}\n${f.stack}` : play.end ? '\n\nпрогон кончился' : ''}`;
  draw();
}
document.querySelector('header')!.addEventListener('click', (e) => {
  const n = Number((e.target as HTMLElement).dataset.steps);
  if (!n) return;
  // С открытым отладчиком «Шаг» останавливается перед самым шагом.
  if (n === 1) debugger;
  goTo(play, play.game.steps + n);
  show();
});
Object.assign(window, { play });
setTimeout(() => { goTo(play, stop); show(); });
