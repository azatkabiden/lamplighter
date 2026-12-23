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

/** Место артефакта: что стоит, пусто или с какого уровня откроется. */
export function relicTile(s: Sim, slot: Slot3, onPress: () => void, closed: (why: string) => void): HTMLElement {
  const p = s.w.profile, id = p.artifactSlots[slot], level = HERO.artifactSlotLevels[slot];
  if (p.level < level) { const n = emptyTile(`Место ${slot + 1}: откроется с ${level} уровня`, 'lock', () => closed(`Место откроется с ${level} уровня`)); n.append(el('b', 'from', `с ${level} ур.`)); return n; }
  return button(`tile nest spot ${id ? 'legendary' : 'vacant'}`, `Место ${slot + 1}: ${data.artifacts[id]?.name ?? 'пусто'}`, onPress, id ? picture('artifact', id, 48) : svg(icons.artifact, 'picture p48'), el('b', 'power', num(slot + 1)));
}

/** Артефакты, линза и зелье: коллекция слева, выбранное на листе. */
export function relicBoard(ctx: Ctx) {
  const { s } = ctx, p = s.w.profile;
  let kind: 'artifact' | 'lens' = 'artifact', id = p.artifactSlots.find((a) => a) || p.artifacts[0] || '', drawn = '';
  if (!id) { kind = 'lens'; id = p.lens; }
  const relics = el('div', 'list grid'), lenses = el('div', 'list grid'), known = el('small'), side = sideSheet();
  const root = el('div', 'things relics', roll(el('div', 'store', el('h3', '', 'Артефакты ', known), relics, el('h3', '', 'Линзы фонаря'), lenses, el('p', 'clue keys', ...SLOTS.map((i) => keycap(() => ctx.kit.host.key(`Digit${i + 1}`)).root), ' ставят артефакт на место'))), side);
  const look = (k: 'artifact' | 'lens', v: string): void => { if (k === kind && v === id) return; kind = k; id = v; ctx.update(); };

  const put = (slot: Slot3): void => {
    const why = whySlot(s, { slot, id });
    ctx.send({ type: 'artifactSlot', slot, id }, why, () => p.artifactSlots[slot] === id);
  };
  const places = SLOTS.map((slot) => action(ctx, { label: `Место ${slot + 1}`, code: `Digit${slot + 1}`, run: () => put(slot) }));
  const drop = action(ctx, { label: 'Убрать', code: 'KeyX', kind: 'quiet', run: () => { const slot = p.artifactSlots.indexOf(id) as Slot3; ctx.send({ type: 'artifactSlot', slot, id: '' }, whySlot(s, { slot, id: '' }), () => p.artifactSlots[slot] === ''); } });
  const insert = action(ctx, { label: 'Вставить в фонарь', code: 'KeyE', kind: 'main', run: () => ctx.send({ type: 'lens', id }, whyLens(s, id), () => p.lens === id) });
  const actions: Action[] = [...places, drop, insert];

  function tile(k: 'artifact' | 'lens', v: string, name: string, on: boolean, use: () => void): HTMLElement {
    const b = button(`tile nest legendary${k === kind && v === id ? ' picked' : ''}`, `${name}${on ? ', выбрано' : ''}`, () => {}, picture(k, v, 48), on && svg(icons.check, 'on'));
    b.dataset.spot = `${k}-${v}`;
    b.addEventListener('focus', () => look(k, v));
    b.addEventListener('click', (e) => { if (e.detail === 0) use(); });
    b.addEventListener('dblclick', use);
    return b;
  }
  /** Ввод на артефакте: на первое пустое место, а нет пустых, решает игрок цифрой. */
  const auto = (): void => {
    if (p.artifactSlots.includes(id)) { ctx.refuse('Уже стоит, место меняют кнопки внизу'); return; }
    const free = SLOTS.find((slot) => !p.artifactSlots[slot] && !whySlot(s, { slot, id }));
    if (free === undefined) ctx.refuse('Свободных мест нет, выбери место кнопкой внизу'); else put(free);
  };
  const unknown = (n: number): HTMLElement[] => Array.from({ length: n }, () => emptyTile('Ещё не найдено', 'lock'));

  return {
    root, actions,
    first: (): HTMLElement | null => root.querySelector<HTMLElement>('.picked') ?? root.querySelector<HTMLElement>('button'),
    aim(slot: Slot3): void { const v = p.artifactSlots[slot]; if (v) { kind = 'artifact'; id = v; } },
    update(): void {
      const held = root.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.spot : undefined, all = Object.keys(data.artifacts), glass = Object.keys(data.lenses);
      // Сетка та же: меняем только метки, иначе щелчок потерял бы кнопку до двойного.
      const key = `${p.artifacts}|${p.artifactSlots}|${p.lenses}|${p.lens}`;
      if (key !== drawn) {
        drawn = key;
        known.textContent = `${num(p.artifacts.length)} из ${num(all.length)}`;
        relics.replaceChildren(...p.artifacts.map((a) => tile('artifact', a, data.artifacts[a]?.name ?? 'Артефакт', p.artifactSlots.includes(a), auto)), ...unknown(all.length - p.artifacts.length));
        lenses.replaceChildren(...p.lenses.map((l) => tile('lens', l, data.lenses[l]?.name ?? 'Линза', p.lens === l, () => insert.press())), ...unknown(glass.length - p.lenses.length));
        if (held) root.querySelector<HTMLElement>(`[data-spot="${held}"]`)?.focus();
      }
      for (const n of root.querySelectorAll<HTMLElement>('[data-spot]')) n.classList.toggle('picked', n.dataset.spot === `${kind}-${id}`);
      const art = kind === 'artifact', def = art ? data.artifacts[id] : data.lenses[id], at = p.artifactSlots.indexOf(id), cool = s.w.cooldowns[`artifact:${id}`], left = cool ? Math.ceil(cool.ready - s.w.time) : 0;
      side.replaceChildren(...(def ? [
        el('article', 'card legendary', el('header', '', el('span', 'nest big legendary', picture(kind, id, 96)), el('div', '', el('h3', '', def.name), el('p', 'kind', art ? 'Артефакт' : 'Линза фонаря'),
          'cooldown' in def ? el('p', 'force', 'Перезарядка ', el('b', '', num(def.cooldown)), ' с') : el('p', 'force', 'Урон вспышки ', el('b', '', num(def.damage))))),
        el('p', 'about legend', def.about), 'joke' in def && def.joke ? el('p', 'joke', def.joke) : null,
        el('p', 'about', art ? 'Сила артефакта растёт вместе с тобой.' : 'Меняет вспышку. Новые линзы хранят боссы.'),
        art && at < 0 ? el('p', 'beside', `Поставишь, и он ${count(def && 'cooldown' in def ? def.cooldown : 0, WORDS.second)} набирает силу.`) : art && left > 0 ? el('p', 'beside', `Будет готов через ${num(left)} с.`) : null),
      ] : [el('p', 'empty', 'Артефактов пока нет. Первый прячет страж.')]));
      places.forEach((a, i) => { const slot = i as Slot3, here = p.artifactSlots[slot]; a.set({ hide: !art || !id, why: whySlot(s, { slot, id }), note: here ? `вместо: ${data.artifacts[here]?.name ?? '?'}` : 'пусто' }); });
      drop.set({ hide: !art || !id, why: at >= 0 ? whySlot(s, { slot: at as Slot3, id: '' }) : 'И так не стоит' });
      insert.set({ hide: art, why: art ? '' : whyLens(s, id) });
    },
  };
}
