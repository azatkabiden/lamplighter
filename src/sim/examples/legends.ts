import type { Content } from '../../core/api.ts';
import { blow, status } from '../../core/make.ts';
import { data } from '../../data/index.ts';

const pin = data.legends.hitch.numbers, door = data.legends['beacon-door'].numbers, fox = data.legends['fox-stars'].numbers;
const share = blow({ tag: 'legend.hitch', kind: 'echo', scale: 'raw', base: 1, secondary: true });
const pinned = status({ id: 'stun', time: pin.pin });

/** Наброски трёх легендарных вещей: образец для T80–T82. Настоящие лягут в sim/legend под теми же id. */
export const legends: Content = {
  perks: {
    // Коновязь: третий удар прибивает врага к земле, соседи получают 30% его урона.
    'legend.hitch': {
      dealt(s, me, _perk, hit, target) {
        if (hit.blow.kind !== 'melee' || !hit.blow.last || hit.blow.secondary) return;
        s.combat.status(target, pinned, me.id, 0);
        for (const a of [...s.near(target.x, target.z, pin.radius)]) {
          if (a.id !== target.id) s.combat.hit(a, share, { source: me.id, team: me.team, x: target.x, z: target.z, swing: hit.swing, mul: hit.amount * pin.share });
        }
      },
    },
    // Дверь маяка: раз в 30 с смертельный удар оставляет 1 здоровья и даёт 2 с неуязвимости.
    'legend.beacon-door': {
      lethal(s, me, perk) {
        const key = `${perk.from}:door`;
        if (!s.ready(key)) return;
        s.cooldown(key, door.cooldown);
        me.hp = 1;
        me.safeUntil = s.w.time + door.safe;
      },
    },
    // Созвездие лиса: третий артефакт за 10 с перезаряжается сразу, раз в 20 с.
    'legend.fox-stars': {
      artifact(s, _me, perk, ctx) {
        const d = perk.data, now = s.w.time, never = -fox.window - 1;
        const third = d.second ?? never;
        d.second = d.last ?? never;
        d.last = now;
        if (now - third > fox.window || !s.ready(`${perk.from}:fox`)) return;
        s.cooldown(`artifact:${ctx.id}`, 0);
        s.cooldown(`${perk.from}:fox`, fox.cooldown);
        d.last = d.second = never;
      },
    },
  },
};
