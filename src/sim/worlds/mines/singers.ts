import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

export const NOTES = data.levels['3-2'].numbers.notes;
/** Один кристалл звучит NOTE с, пауза между показами SHOW с, показ начинается, когда герой ближе HEAR м. Ошибка гасит на WRONG с. */
const NOTE = 0.7, SHOW = 6, HEAR = 11, WRONG = 1.2, GLOW = 5;
const PREFIX = 'mines.singer.';
interface Song { melody: number[]; done: number; at: number; next: number; show: number; quiet: number }
declare module '../../../core/types.ts' {
  interface ModuleState { mines?: { songs: Record<string, Song> } }
}
const roomOf = (p: Prop): number => p.data.room ?? 0;
const noteOf = (p: Prop): number => Number(p.def.slice(PREFIX.length));
const choir = (s: Sim, room: number): Prop[] => s.w.props.filter((p) => p.def.startsWith(PREFIX) && !p.dead && roomOf(p) === room);

/** Мелодия своя у каждого куска и зерна, две одинаковые ноты подряд не встречаются. Стену singing.gate открывает песня. */
export function tune(s: Sim): void {
  const songs: Record<string, Song> = {};
  for (const p of s.w.props) {
    const room = roomOf(p);
    if (!p.def.startsWith(PREFIX) || songs[room]) continue;
    const have = [...new Set(choir(s, room).map(noteOf))].sort((a, b) => a - b), melody: number[] = [];
    while (melody.length < NOTES) {
      const free = have.length > 1 ? have.filter((n) => n !== melody[melody.length - 1]) : have;
      melody.push(free[Math.min(free.length - 1, Math.floor(s.rnd('level') * free.length))]);
    }
    songs[room] = { melody, done: 0, at: 0, next: 0, show: -1, quiet: 0 };
  }
  s.w.mod.mines = { songs };
}
function sing(s: Sim, p: Prop, time = NOTE): void {
  p.light = GLOW;
  s.level.setProp(p, 'lit', time);
  s.emit('cue', { id: `mines.note.${noteOf(p)}`, actor: 0, x: p.x, z: p.z, value: noteOf(p) });
}
/** Подсказка: кристаллы сами загораются по очереди. Мелодию видно и слышно, поэтому играть можно и без звука. */
export function stepSongs(s: Sim): void {
  const me = s.hero.actor(), now = s.w.time;
  for (const [room, m] of Object.entries(s.w.mod.mines?.songs ?? {})) {
    if (m.at >= m.melody.length || now < m.next || now < m.quiet) continue;
    const list = choir(s, Number(room));
    if (m.show < 0) {
      if (me.hp <= 0 || !list.some((p) => hypot(p.x - me.x, p.z - me.z) < HEAR)) continue;
      m.show = 0;
    }
    const p = list.find((q) => noteOf(q) === m.melody[m.show]);
    if (p) sing(s, p, NOTE * 0.85);
    m.show++;
    m.next = now + NOTE;
    if (m.show >= m.melody.length) { m.show = -1; m.next = now + SHOW; }
  }
}
function play(s: Sim, p: Prop): void {
  const m = s.w.mod.mines?.songs[roomOf(p)], now = s.w.time;
  if (!m || m.at >= m.melody.length || p.state === 'wrong') return;
  // Один взмах задевает кристалл раз, но звук ещё идёт: вторая нота не раньше.
  if (now < (p.data.next ?? 0)) return;
  p.data.next = now + 0.35;
  // Герой начал играть: подсказка молчит, чтобы не сбивать.
  m.show = -1;
  m.quiet = now + SHOW;
  if (noteOf(p) !== m.melody[m.at]) {
    m.at = 0;
    m.quiet = now + WRONG + 0.6;
    for (const q of choir(s, roomOf(p))) { q.light = 0; s.level.setProp(q, 'wrong', WRONG); }
    s.emit('cue', { id: 'mines.wrong', actor: 0, x: p.x, z: p.z, value: 0 });
    return;
  }
  m.at++;
  sing(s, p);
  if (m.at < m.melody.length) return;
  for (const q of choir(s, roomOf(p))) { q.light = GLOW; s.level.setProp(q, 'lit'); }
  for (const w of s.w.walls) if (w.def === GATE && !w.dead && near(s, w, roomOf(p))) s.level.dropWall(w.id);
  // Тайник куска, чем бы он ни был закрыт, песня открывает тоже.
  for (const id of s.w.mod.level.rooms[roomOf(p)]?.doors ?? []) s.level.dropWall(id);
  s.emit('cue', { id: 'mines.song', actor: 0, x: p.x, z: p.z, value: m.melody.length });
}
export const GATE = 'mines.song-gate';
/** Та же стена, что у места block этого куска. */
const near = (s: Sim, w: { x: number; z: number; x2: number; z2: number }, room: number): boolean =>
  s.map.spots.some((q) => q.kind === 'block' && q.tags.includes(GATE) && q.tags.includes(`room=${room}`) && hypot(q.x - (w.x + w.x2) / 2, q.z - (w.z + w.z2) / 2) < 1);
/** Поющий кристалл: бей или жми E. */
export const singer: PropBehaviour = {
  usable: (s, p) => { const m = s.w.mod.mines?.songs[roomOf(p)]; return !!m && m.at < m.melody.length && p.state !== 'wrong'; },
  use: (s, p) => play(s, p),
  hit(s, p, hit) { if (hit.source === s.w.hero.id) play(s, p); },
  expire(s, p) { p.light = 0; s.level.setProp(p, 'idle'); },
};
