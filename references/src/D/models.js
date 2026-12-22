// Каталог моделей: имя → функция, которая собирает и запекает.
import { build, pack } from './core.js';
import { hero, POSES } from './hero.js';
import { shoroh, SHOROH, brute } from './mobs.js';
export const MODELS = {};
const mk = (n, f, o) => (MODELS[n] = () => ({ groups: build(f(), o), meta: {} }));
for (const k of 'abc') mk('mob_' + k, () => shoroh(SHOROH[k]), { ground: SHOROH[k].lift ? -1 : 0, q: { a: 0.905, b: 0.76, c: 1 }[k] });
mk('mob_brute', brute, { ground: 0, ao: 1.7 });
for (const k of ['fight', 'calm']) MODELS['hero_' + k] = () => { const h = hero(POSES[k]); return { groups: build(h.parts, { ground: 0, q: 0.8 }), meta: { lamp: h.lamp } }; };
import { tower, ruins } from './arch.js';
mk('arch_tower', tower, { ground: 0, ao: 1.2 }); mk('arch_ruins', ruins, { ground: 0, ao: 1.2 });
import { lamp, fence, bridge, chest, mushroom } from './props.js';
MODELS.prop_lamp = () => { const l = lamp(); return { groups: build(l.parts, { ground: 0 }), meta: { lamp: l.lamp } }; };
mk('prop_fence1', () => fence(3), { ground: 0 }); mk('prop_fence2', () => fence(8), { ground: 0 }); mk('prop_bridge', bridge, {}); mk('prop_chest', chest, { ground: 0 }); mk('prop_mush0', () => mushroom(0), { ground: 0 }); mk('prop_mush1', () => mushroom(1), { ground: 0 });
import { pebble, pine, rock, paver, grass, fern, flower, leaf, ivy } from './nature.js';
const raw = (n, f) => (MODELS[n] = () => ({ groups: f(), meta: {} }));
for (const k of [0, 1, 2, 3]) { raw('nat_pine' + k, () => pine(k, 0)); raw('nat_far' + k, () => pine(k, 1)); raw('nat_paver' + k, () => paver(k)); raw('nat_flower' + k, () => flower(k)); }
for (const k of [0, 1, 2, 3, 4]) raw('nat_rock' + k, () => rock(k)); for (const k of [0, 1, 2]) raw('nat_grass' + k, () => grass(k)); for (const k of [0, 1]) raw('nat_fern' + k, () => fern(k)); raw('nat_leaf', leaf); for (const k of [0, 1, 2]) raw('nat_pebble' + k, () => pebble(k)); raw('nat_ivy', ivy);
