import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import type { Id } from '../../src/core/types.ts';
import { ROOM } from '../../src/data/worlds/norms.ts';
import { within } from '../../src/data/worlds/place.ts';
import type { Fault } from './ledger.ts';

/** Сколько шагов событию можно запаздывать, и через сколько секунд рядом с героем обязан начаться бой со стражем. */
const LATE = 5, SOON = 3;
/** Что открывает дверь тайника и в каком состоянии. */
const KEYS: Record<string, string> = { lever: 'open', crack: 'open', deadlamp: 'lit' };

/** Ход уровня: ворота, двери тайников, страж, маяк, волны. */
export function makeRooms() {
  let shut = 0, wait = 0, paid = 0;
  /** Двери, которые уже должны стоять открытыми. */
  const opened = new Map<Id, string>();

  function check(s: Sim, events: readonly GameEvent[]): string {
    const { run, walls, mod } = s.w, me = s.hero.actor(), { rooms } = mod.level;
    // Ворота держит только идущий бой с живым героем.
    const busy = me.hp > 0 && rooms.some((r) => r.state === 'fight'), gate = walls.find((w) => w.def === 'gate' && !w.dead);
    shut = gate && !busy ? shut + 1 : 0;
    if (shut > LATE) return `ворота у (${gate!.x.toFixed(1)}, ${gate!.z.toFixed(1)}) закрыты, а боя нет`;

    for (const e of events) {
      if (e.type !== 'prop' || !KEYS[e.def] || KEYS[e.def] !== e.state) continue;
      const room = s.prop(e.prop)?.data.room;
      for (const id of rooms[room ?? -1]?.doors ?? []) opened.set(id, e.def);
    }
    for (const w of walls) if (!w.dead && opened.has(w.id)) return `${opened.get(w.id)} сработал, а дверь ${w.def} закрыта`;

    // Подошёл к стражу: бой начинается.
    const at = s.map.pieces.findIndex((p) => within(p, me.x, me.z, ROOM.gate + 1.5)), spot = at >= 0 && me.hp > 0 && ['asleep', 'ready'].includes(rooms[at]?.state) && s.map.spots.some((p) => p.kind === 'boss' && p.tags.includes(`room=${at}`) && p.tags.some((t) => !t.includes('=')));
    wait = spot ? wait + 1 : 0;
    if (wait > SOON * 60) return `герой ${SOON} с на арене, а страж не появился`;
    for (const e of events) if (e.type === 'bossStart' && !s.actor(e.actor)) return `бой с ${e.def} объявлен, а его нет`;

    // Страж или босс повержен: маяк горит.
    if (run.kind === 'campaign' && events.some((e) => e.type === 'kill' && e.reward > 0 && (e.rank === 'guard' || e.rank === 'boss'))) paid = 1;
    if (paid && !run.done && ++paid > LATE) return 'страж повержен, а маяк не загорелся';
    if (run.done || run.over) paid = 0;
    if (events.some((e) => e.type === 'beacon') && !run.done) return 'маяк объявлен, а вылазка не пройдена';
    return '';
  }

  return {
    enter(): void { shut = wait = paid = 0; opened.clear(); },
    after(s: Sim, events: readonly GameEvent[]): Fault {
      const what = check(s, events);
      return what ? { kind: 'room', what } : null;
    },
  };
}
