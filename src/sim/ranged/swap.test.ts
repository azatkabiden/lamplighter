import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { data } from '../../data/index.ts';
import { makeItem } from '../loot/index.ts';
import { held, of, range, run, tap } from './stand.test.ts';

const OTHERS = Object.keys(data.ranged).filter((id) => id !== 'disc');
/** Бой без конца и по одной вещи каждого вида в сумке. */
function fight(family: string, ammo: number): { s: Sim; wear: (id: string) => void } {
  const s = range(family), uid: Record<string, string> = { [family]: s.hero.weapon('ranged')!.uid };
  for (const id of Object.keys(data.ranged)) if (id !== family) { const it = makeItem(s.w.profile, 'ranged', id, 1); s.w.profile.bag.push(it); uid[id] = it.uid; }
  s.w.hero.combatUntil = 1e9;
  s.w.hero.ammo = ammo;
  return { s, wear: (id) => s.command({ type: 'equip', uid: uid[id] }) };
}
const flying = (s: Sim): boolean => s.w.shots.some((o) => !o.dead);

/** 60 с: сколько зарядов оружия id потрачено, считая от трёх. discs: сколько дисков бросать перед каждой сменой, 0 без смен. */
function spent(id: string, discs: number): number {
  const { s, wear } = fight(discs ? 'disc' : id, 3), h = s.w.hero, end = s.w.time + 60;
  let used = 0;
  const empty = (): void => {
    while (s.w.time < end) {
      const was = h.ammo, need = data.ranged[id].mode === 'beam' ? data.ranged[id].time : 1;
      if (was < need - 1e-6 && !flying(s)) return;
      run(s, 1, was >= need - 1e-6 ? { held: held('ranged'), pressed: ['ranged'], aimX: 4 } : { aimX: 4 });
      used += Math.max(0, was - h.ammo);
    }
  };
  while (s.w.time < end) {
    if (!discs) { empty(); run(s, 1); continue; }
    wear('disc');
    // Меньше целого диска: ждать, пока вырастет.
    while (h.ammo < 1 - 1e-6 && s.w.time < end) run(s, 1);
    for (let n = 0; n < discs && h.ammo >= 1 - 1e-6; n++) while (s.w.time < end && !of(tap(s, { aimX: 8 }), 'shot').length);
    wear(id);
    empty();
  }
  return used;
}

test('диск в полёте, смена на другое оружие в бою: возвращается один заряд, а не доля нового запаса', () => {
  for (const id of OTHERS) {
    const { s, wear } = fight('disc', 3);
    tap(s, { aimX: 8 });
    assert.equal(s.w.hero.ammo, 2);
    wear(id);
    const had = s.w.hero.ammo;
    assert.ok(had <= 2, id);
    while (flying(s)) run(s, 1);
    assert.ok(s.w.hero.ammo <= had + 1 + 1e-9 && s.w.hero.ammo > had, `${id}: было ${had}, стало ${s.w.hero.ammo}`);
  }
});

test('вне боя пойманный под другим оружием диск отдаёт ту же долю', () => {
  const { s, wear } = fight('disc', 3);
  s.w.hero.combatUntil = 0;
  tap(s, { aimX: 8 });
  wear('bow');
  while (flying(s)) run(s, 1);
  assert.ok(Math.abs(s.w.hero.ammo - s.w.hero.ammoMax) < 1e-6, `${s.w.hero.ammo}`);
});

test('обходы через диски за 60 с дают не больше зарядов, чем одно оружие без смен', () => {
  const out: string[] = [], bad: string[] = [];
  for (const id of OTHERS) {
    const alone = spent(id, 0), trips = [1, 2, 3].map((n) => spent(id, n));
    out.push(`${id}: без смен ${alone.toFixed(2)}, через 1–3 диска ${trips.map((v) => v.toFixed(2)).join(', ')}`);
    if (Math.max(...trips) > alone + 1e-6) bad.push(id);
  }
  console.log(out.join('\n'));
  assert.deepEqual(bad, [], out.join('\n'));
});
