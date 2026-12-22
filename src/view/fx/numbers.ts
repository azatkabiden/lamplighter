// Числа урона. Частые удары по одной цели складываются в одно число, удар по толпе даёт одну общую сумму.
import type { Engine } from './engine.ts';
import type { Ink } from './inks.ts';

const SLOTS = 40, JOIN = 0.35, LIFE = 0.85, CROWD = 4;
type Num = { target: number; value: number; ink: Ink; mark: '' | '+' | '!'; big: boolean; born: number; hitAt: number; x: number; y: number; z: number; side: number };

export function makeNumbers(fx: Engine) {
  const list: Num[] = Array.from({ length: SLOTS }, () => ({ target: 0, value: 0, ink: 'number', mark: '', big: false, born: -9, hitAt: -9, x: 0, y: 0, z: 0, side: 0 }));
  /** Удары этого кадра: решаем, толпа ли это, когда собраны все. */
  const fresh: Num[] = Array.from({ length: 64 }, () => ({ ...list[0] }));
  let n = 0, turn = 0;
  const out = { on: true, crit: false };

  const free = (): Num => { let o = list[0]; for (const it of list) if (it.hitAt < o.hitAt) o = it; return o; };
  function show(f: Num): void {
    const now = fx.now;
    // Крит всегда сам по себе: его читают отдельно.
    let o = f.big || f.mark ? undefined : list.find((it) => it.target === f.target && it.ink === f.ink && !it.big && now - it.hitAt < (f.ink === 'tick' ? 0.8 : JOIN) && now - it.born < (f.ink === 'tick' ? 3 : 1.2));
    if (o) { o.value += f.value; o.hitAt = now; o.x = f.x; o.z = f.z; return; }
    // Старые числа рядом уступают место, строчка вверх.
    for (const it of list) if (now - it.hitAt < LIFE && Math.abs(it.x - f.x) < 0.8 && Math.abs(it.z - f.z) < 0.5) it.y += f.big || it.big ? 0.42 : 0.3;
    o = free();
    Object.assign(o, f);
    o.born = o.hitAt = now; o.side = ((turn++ % 3) - 1) * 0.12;
  }
  return Object.assign(out, {
    add(target: number, value: number, x: number, y: number, z: number, ink: Ink, big = false, mark: Num['mark'] = ''): void {
      if (!out.on || (value < 0.5 && mark !== '!')) return;
      const f = fresh[n < fresh.length ? n++ : n - 1];
      f.target = target; f.value = value; f.x = x; f.y = y; f.z = z; f.ink = ink; f.big = big; f.mark = mark;
    },
    clear(): void { n = 0; for (const o of list) o.hitAt = o.born = -9; },
    frame(): void {
      let crowd = 0, sum = 0, x = 0, y = 0, z = 0, big = false;
      for (let i = 0; i < n; i++) if (fresh[i].ink === 'number' || fresh[i].ink === 'crit') { const f = fresh[i]; crowd++; sum += f.value; x += f.x; y = Math.max(y, f.y); z += f.z; big ||= f.big; }
      for (let i = 0; i < n; i++) { const f = fresh[i]; if (crowd < CROWD || (f.ink !== 'number' && f.ink !== 'crit')) show(f); }
      if (crowd >= CROWD) { const f = fresh[0]; f.target = -1; f.value = sum; f.x = x / crowd; f.y = y + 0.5; f.z = z / crowd; f.ink = big ? 'crit' : 'number'; f.big = true; f.mark = ''; show(f); }
      n = 0;
      const { now } = fx, still = fx.tuning.still;
      for (const o of list) {
        const age = now - o.hitAt, whole = now - o.born;
        if (age >= LIFE) continue;
        const pop = still || o.ink === 'tick' ? 1 : 1 + 0.4 * Math.exp(-age * 16), k = age / LIFE, alpha = Math.min(1, (1 - k) * 3), size = (o.big ? 0.5 : o.mark === '!' ? 0.7 : o.ink === 'wound' ? 0.46 : o.ink === 'tick' ? 0.23 : 0.32) * pop, y0 = o.y + (still ? 0 : 0.75 * (1 - Math.exp(-whole * 3.2)));
        let digits = 1, v = Math.max(1, Math.round(o.value));
        for (let t = v; t >= 10; t = Math.floor(t / 10)) digits++;
        if (o.mark === '!') { fx.digit(11, o.ink, o.x, y0, o.z, size, 0, 0, alpha); continue; }
        const step = 0.68, all = digits + (o.mark ? 1 : 0);
        for (let i = digits - 1; i >= 0; i--) { fx.digit(v % 10, o.ink, o.x, y0, o.z, size, (i + (o.mark ? 1 : 0) - (all - 1) / 2) * step + o.side / size, 0, alpha, o.big ? 0.12 : 0); v = Math.floor(v / 10); }
        if (o.mark) fx.digit(10, o.ink, o.x, y0, o.z, size, -((all - 1) / 2) * step + o.side / size, 0, alpha);
      }
    },
    /** Для проверок: что сейчас показано. */
    shown(): { value: number; big: boolean; ink: Ink }[] { return list.filter((o) => fx.now - o.hitAt < LIFE).map((o) => ({ value: Math.round(o.value), big: o.big, ink: o.ink })); },
  });
}
