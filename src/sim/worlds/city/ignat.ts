import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';
import { roomOf } from '../common/gate.ts';
import { PREFIX } from './portals.ts';

export const IGNAT = 'city.ignat';
/** Заговорит, когда герой подошёл на NEAR м. Сказал последнее слово и LEAVE с ещё стоит. */
const NEAR = 11, LEAVE = 4, GLOW = 4;
/** Этажи пройдены: все рамы куска погасли. */
const climbed = (s: Sim, room: number): boolean => { const all = s.w.props.filter((q) => q.def.startsWith(PREFIX) && roomOf(q) === room); return all.length > 0 && all.every((q) => q.state === 'done'); };
/** Кто уже зовёт Игната к костру и кто спускается в Бездну, на башне его не встретит. */
const away = (s: Sim): boolean => s.w.run.kind !== 'campaign' || s.campaign.unlocked('person:ignat');
/** Имени он пока не называет: говорит голосом Гасильщика. */
function speak(s: Sim, p: Prop, state: string, id: string): void { s.level.setProp(p, state); s.emit('say', { who: 'snuffer', id }); }

/** 5-3: Игнат стоит с фонарём наверху винтовой лестницы. Видит героя, ждёт, пока тот пройдёт этажи, и уходит наверх. idle, met, leave. */
export const ignat: PropBehaviour = {
  step(s, p) {
    if (away(s)) { p.dead = true; return; }
    if (p.state === 'leave') return;
    p.light = GLOW;
    const me = s.hero.actor();
    if (climbed(s, roomOf(p))) { speak(s, p, 'leave', 'climb'); p.until = s.w.time + LEAVE; return; }
    if (p.state === 'idle' && me.hp > 0 && hypot(me.x - p.x, me.z - p.z) < NEAR) speak(s, p, 'met', 'tower');
  },
  expire(s, p) { p.dead = true; s.emit('cue', { id: 'city.ignat.gone', actor: 0, x: p.x, z: p.z, value: 1 }); },
};
