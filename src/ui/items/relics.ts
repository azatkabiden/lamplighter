import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import { data } from '../../data/index.ts';
import { HERO } from '../../data/rules.ts';
import { count, el, emptyTile, icons, keycap, num, picture, roll, svg, WORDS } from '../kit/index.ts';
import { action, sideSheet } from './common.ts';
import type { Action, Ctx } from './common.ts';
import { whyLens, whySlot } from './why.ts';

type Slot3 = 0 | 1 | 2;
const SLOTS: readonly Slot3[] = [0, 1, 2];
const button = (cls: string, label: string, onPress: () => void, ...kids: (Node | string | false)[]): HTMLButtonElement => { const b = el('button', cls, ...kids); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', onPress); return b; };

/** Artifact slot: what's in it, empty, or from what level it opens. */
export function relicTile(s: Sim, slot: Slot3, onPress: () => void, closed: (why: string) => void): HTMLElement {
  const p = s.w.profile, id = p.artifactSlots[slot], level = HERO.artifactSlotLevels[slot];
  if (p.level < level) { const n = emptyTile(t`Slot ${slot + 1}: unlocks at level ${level}`, 'lock', () => closed(t`This slot unlocks at level ${level}`)); n.append(el('b', 'from', t`at lv. ${level}`)); return n; }
  return button(`tile nest spot ${id ? 'legendary' : 'vacant'}`, t`Slot ${slot + 1}: ${data.artifacts[id]?.name ?? t('empty')}`, onPress, id ? picture('artifact', id, 48) : svg(icons.artifact, 'picture p48'), el('b', 'power', num(slot + 1)));
}

/** Artifacts, lens and potion: collection left, selected on the sheet. */
export function relicBoard(ctx: Ctx) {
  const { s } = ctx, p = s.w.profile;
  let kind: 'artifact' | 'lens' = 'artifact', id = p.artifactSlots.find((a) => a) || p.artifacts[0] || '', drawn = '';
  if (!id) { kind = 'lens'; id = p.lens; }
  const relics = el('div', 'list grid'), lenses = el('div', 'list grid'), known = el('small'), side = sideSheet();
  const root = el('div', 'things relics', roll(el('div', 'store', el('h3', '', t('Artifacts '), known), relics, el('h3', '', t('Lantern lenses')), lenses, el('p', 'clue keys', ...SLOTS.map((i) => keycap(() => ctx.kit.host.key(`Digit${i + 1}`)).root), t(' put the artifact in a slot')))), side);
  const look = (k: 'artifact' | 'lens', v: string): void => { if (k === kind && v === id) return; kind = k; id = v; ctx.update(); };

  const put = (slot: Slot3): void => {
    const why = whySlot(s, { slot, id });
    ctx.send({ type: 'artifactSlot', slot, id }, why, () => p.artifactSlots[slot] === id);
  };
  const places = SLOTS.map((slot) => action(ctx, { label: t`Slot ${slot + 1}`, code: `Digit${slot + 1}`, run: () => put(slot) }));
  const drop = action(ctx, { label: t('Remove'), code: 'KeyX', kind: 'quiet', run: () => { const slot = p.artifactSlots.indexOf(id) as Slot3; ctx.send({ type: 'artifactSlot', slot, id: '' }, whySlot(s, { slot, id: '' }), () => p.artifactSlots[slot] === ''); } });
  const insert = action(ctx, { label: t('Fit into lantern'), code: 'KeyE', kind: 'main', run: () => ctx.send({ type: 'lens', id }, whyLens(s, id), () => p.lens === id) });
  const actions: Action[] = [...places, drop, insert];

  function tile(k: 'artifact' | 'lens', v: string, name: string, on: boolean, use: () => void): HTMLElement {
    const b = button(`tile nest legendary${k === kind && v === id ? ' picked' : ''}`, `${name}${on ? t(', selected') : ''}`, () => {}, picture(k, v, 48), on && svg(icons.check, 'on'));
    b.dataset.spot = `${k}-${v}`;
    b.addEventListener('focus', () => look(k, v));
    b.addEventListener('click', (e) => { if (e.detail === 0) use(); });
    b.addEventListener('dblclick', use);
    return b;
  }
  /** Enter on an artifact: into the first empty slot; no empty ones, the player picks by digit. */
  const auto = (): void => {
    if (p.artifactSlots.includes(id)) { ctx.refuse(t('Already slotted, use the buttons below to move it')); return; }
    const free = SLOTS.find((slot) => !p.artifactSlots[slot] && !whySlot(s, { slot, id }));
    if (free === undefined) ctx.refuse(t('No free slots, pick one with the buttons below')); else put(free);
  };
  const unknown = (n: number): HTMLElement[] => Array.from({ length: n }, () => emptyTile(t('Not found yet'), 'lock'));

  return {
    root, actions,
    first: (): HTMLElement | null => root.querySelector<HTMLElement>('.picked') ?? root.querySelector<HTMLElement>('button'),
    aim(slot: Slot3): void { const v = p.artifactSlots[slot]; if (v) { kind = 'artifact'; id = v; } },
    update(): void {
      const held = root.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.spot : undefined, all = Object.keys(data.artifacts), glass = Object.keys(data.lenses);
      // Same grid: change only marks, else a click would lose the button before a double click.
      const key = `${p.artifacts}|${p.artifactSlots}|${p.lenses}|${p.lens}`;
      if (key !== drawn) {
        drawn = key;
        known.textContent = t`${num(p.artifacts.length)} of ${num(all.length)}`;
        relics.replaceChildren(...p.artifacts.map((a) => tile('artifact', a, data.artifacts[a]?.name ?? t('Artifact'), p.artifactSlots.includes(a), auto)), ...unknown(all.length - p.artifacts.length));
        lenses.replaceChildren(...p.lenses.map((l) => tile('lens', l, data.lenses[l]?.name ?? t('Lens'), p.lens === l, () => insert.press())), ...unknown(glass.length - p.lenses.length));
        if (held) root.querySelector<HTMLElement>(`[data-spot="${held}"]`)?.focus();
      }
      for (const n of root.querySelectorAll<HTMLElement>('[data-spot]')) n.classList.toggle('picked', n.dataset.spot === `${kind}-${id}`);
      const art = kind === 'artifact', def = art ? data.artifacts[id] : data.lenses[id], at = p.artifactSlots.indexOf(id), cool = s.w.cooldowns[`artifact:${id}`], left = cool ? Math.ceil(cool.ready - s.w.time) : 0;
      side.replaceChildren(...(def ? [
        el('article', 'card legendary', el('header', '', el('span', 'nest big legendary', picture(kind, id, 96)), el('div', '', el('h3', '', def.name), el('p', 'kind', art ? t('Artifact') : t('Lantern lens')),
          'cooldown' in def ? el('p', 'force', t('Cooldown '), el('b', '', num(def.cooldown)), t(' s')) : el('p', 'force', t('Flash damage '), el('b', '', num(def.damage))))),
        el('p', 'about legend', def.about), 'joke' in def && def.joke ? el('p', 'joke', def.joke) : null,
        el('p', 'about', art ? t('The artifact grows stronger along with you.') : t('Changes your flash. Bosses guard new lenses.')),
        art && at < 0 ? el('p', 'beside', t`Once slotted, it needs ${num(def && 'cooldown' in def ? def.cooldown : 0)} s to charge up.`) : art && left > 0 ? el('p', 'beside', t`Ready in ${num(left)} s.`) : null),
      ] : [el('p', 'empty', t('No artifacts yet. A guardian is hiding the first one.'))]));
      places.forEach((a, i) => { const slot = i as Slot3, here = p.artifactSlots[slot]; a.set({ hide: !art || !id, why: whySlot(s, { slot, id }), note: here ? t`replaces: ${data.artifacts[here]?.name ?? '?'}` : t('empty') }); });
      drop.set({ hide: !art || !id, why: at >= 0 ? whySlot(s, { slot: at as Slot3, id: '' }) : t("It isn't slotted anyway") });
      insert.set({ hide: art, why: art ? '' : whyLens(s, id) });
    },
  };
}
