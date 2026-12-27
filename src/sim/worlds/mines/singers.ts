import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { openGate, roomOf } from '../common/gate.ts';

export const NOTES = data.levels['3-2'].numbers.notes;
/** One crystal sounds NOTE s, pause between showings SHOW s, showing starts when the hero is closer than HEAR m. A mistake silences WRONG s. */
const NOTE = 0.7, SHOW = 6, HEAR = 11, WRONG = 1.2, GLOW = 5;
const PREFIX = 'mines.singer.';
interface Song { melody: number[]; done: number; at: number; next: number; show: number; quiet: number }
declare module '../../../core/types.ts' {
  interface ModuleState { mines?: { songs: Record<string, Song> } }
}
const noteOf = (p: Prop): number => Number(p.def.slice(PREFIX.length));
const choir = (s: Sim, room: number): Prop[] => s.w.props.filter((p) => p.def.startsWith(PREFIX) && !p.dead && roomOf(p) === room);

/** Each piece and seed has its own melody, no two identical notes in a row. The song opens the singing.gate wall. */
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
/** Hint: crystals light up in turn themselves. The melody is seen and heard, so it can be played without sound. */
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
  // One swing touches a crystal once, but the sound still plays: no second note sooner.
  if (now < (p.data.next ?? 0)) return;
  p.data.next = now + 0.35;
  // Hero started playing: the hint goes quiet, not to confuse.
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
  openGate(s, GATE, roomOf(p));
  // The song opens the piece's stash too, whatever closed it.
  for (const id of s.w.mod.level.rooms[roomOf(p)]?.doors ?? []) s.level.dropWall(id);
  s.emit('cue', { id: 'mines.song', actor: 0, x: p.x, z: p.z, value: m.melody.length });
}
export const GATE = 'mines.song-gate';
/** Singing crystal: hit it or press E. */
export const singer: PropBehaviour = {
  usable: (s, p) => { const m = s.w.mod.mines?.songs[roomOf(p)]; return !!m && m.at < m.melody.length && p.state !== 'wrong'; },
  use: (s, p) => play(s, p),
  hit(s, p, hit) { if (hit.source === s.w.hero.id) play(s, p); },
  expire(s, p) { p.light = 0; s.level.setProp(p, 'idle'); },
};
