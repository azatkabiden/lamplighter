import type { Module, Sim } from '../../core/api.ts';
import type { CommandMap } from '../../core/commands.ts';
import { data } from '../../data/index.ts';
import { COMBAT, HERO } from '../../data/rules.ts';
import { grounds, stepBurrows, stepSeed } from './ground.ts';
import { carry } from './place.ts';
import { onSelf, stepSand } from './buffs.ts';
import { blankState } from './state.ts';
import type { Use } from './state.ts';
import { stepHook, strikes } from './strike.ts';

const MIN = 1 - COMBAT.caps.cooldown;
/** Cooldown belongs to the artifact: runs in the bag too. */
const keyOf = (id: string): string => `artifact:${id}`;

function use(s: Sim, slot: 0 | 1 | 2): boolean {
  const id = s.w.profile.artifactSlots[slot], me = s.hero.actor(), act = s.reg.artifacts[id], key = keyOf(id), st = s.w.mod.artifacts;
  const no = (): boolean => { s.emit('denied', { what: 'artifact' }); return false; };
  // Don't clear another pending press: it's from a different button.
  if (st.wait === slot) st.wait = -1;
  if (!id || !act || me.hp <= 0) return no();
  if (!s.ready(key)) {
    if (s.w.cooldowns[key].ready - s.w.time > HERO.buffer) return no();
    st.wait = slot;
    return false;
  }
  const aim = { x: s.w.hero.aimX, z: s.w.hero.aimZ }, base = data.artifacts[id].cooldown;
  if (act.use(s, me, aim) === false) return no();
  const ctx = { id, slot, ...aim, cooldown: base * Math.max(MIN, 1 - me.mods.artifactRate) }, own = ctx.cooldown;
  s.cooldown(key, own);
  s.fire(me, 'artifact', ctx);
  if (ctx.cooldown !== own) s.cooldown(key, Math.max(base * MIN, ctx.cooldown));
  s.emit('artifact', { id, slot, x: me.x, z: me.z });
  return true;
}

/** The press waited until ready. A knocked-down or frozen hero loses it. */
function retry(s: Sim): void {
  const st = s.w.mod.artifacts, slot = st.wait;
  if (slot < 0) return;
  const me = s.hero.actor(), still = me.hp <= 0 || me.tempo === 0 || s.w.hero.downUntil > s.w.time;
  if (still) st.wait = -1;
  else if (s.ready(keyOf(s.w.profile.artifactSlots[slot as 0 | 1 | 2]))) use(s, slot as 0 | 1 | 2);
}

function setSlot(s: Sim, c: CommandMap['artifactSlot']): void {
  const p = s.w.profile, slots = p.artifactSlots;
  if (s.hero.inCombat() || p.level < HERO.artifactSlotLevels[c.slot] || (c.id !== '' && !p.artifacts.includes(c.id))) return s.emit('denied', { what: 'artifactSlot' });
  if (slots[c.slot] === c.id) return;
  s.w.mod.artifacts.wait = -1;
  const other = c.id ? slots.indexOf(c.id) : -1;
  // Already worn: slots swap, each keeps its cooldown.
  if (other >= 0) slots[other] = slots[c.slot];
  else if (c.id) s.cooldown(keyOf(c.id), data.artifacts[c.id].cooldown);
  slots[c.slot] = c.id;
}

/** Use, slots and cooldown. Behavior: buffs (on hero), strike (on foes), ground (on ground). */
export const artifacts: Module<'artifacts'> = {
  name: 'artifacts',
  api: (s) => ({
    use: (slot) => use(s, slot),
    own(id) { const p = s.w.profile; if (data.artifacts[id] && !p.artifacts.includes(id)) p.artifacts.push(id); },
  }),
  start(s) { s.w.mod.artifacts = blankState(); },
  resume(s) { s.w.mod.artifacts.wait = -1; },
  steps: {
    input: stepSand,
    act: retry,
    zones(s) { carry(s); stepSeed(s); stepHook(s); },
    settle: stepBurrows,
  },
  commands: { artifactSlot: setSlot },
  content: {
    artifacts: { ...onSelf.artifacts, ...strikes.artifacts, ...grounds.artifacts },
    perks: onSelf.perks, timers: grounds.timers, props: grounds.props,
    zones: { ...strikes.zones, ...grounds.zones },
  },
};
