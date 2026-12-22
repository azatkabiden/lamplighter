import type { Sim } from '../../core/api.ts';
import type { Button, Item, StatusId } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { FLASH, HERO } from '../../data/rules.ts';
import { bar, cell, classCell, el, icons, itemName, itemPicture, keycap, num, picture, replay, svg, textCell } from '../kit/index.ts';
import type { HudHost } from './host.ts';

/** Перезарядка: шторка едет сама (CSS), страница трогается только при запуске и раз в секунду ради числа. */
function cooldown(box: HTMLElement): (from: number, ready: number, now: number) => void {
  const veil = el('i', 'veil'), left = el('b', 'left'), write = textCell(left), wait = classCell(box, 'wait');
  box.append(veil, left);
  let began = -1, till = -1;
  return (from, ready, now) => {
    const on = ready > now;
    wait(on);
    if (!on) { write(''); return; }
    if (from !== began || ready !== till) {
      began = from; till = ready;
      veil.style.animationDuration = `${(ready - from).toFixed(2)}s`;
      veil.style.animationDelay = `${(from - now).toFixed(2)}s`;
      replay(veil, 'veil');
    }
    write(num(Math.ceil(ready - now)));
  };
}

const SHOWN: readonly StatusId[] = ['fire', 'cold', 'frozen', 'poison', 'slow', 'chill-immune'];
/** Состояние на герое. Двух замедлений не бывает: сборка мира держит и сильное, и долгое, а видно одно, сильнейшее. */
function statusToken(id: StatusId) {
  const pile = el('b', 'pile'), veil = el('i', 'drain'), root = el('span', `status ${id}`, veil, svg(icons[id]), pile), write = textCell(pile);
  root.setAttribute('role', 'img');
  root.hidden = true;
  const show = cell((on: boolean) => { root.hidden = !on; });
  let till = -1;
  return {
    root,
    set(on: boolean, until: number, stacks: number, now: number): void {
      show(on);
      if (!on) { till = -1; return; }
      if (until !== till) { till = until; veil.style.animationDuration = `${Math.max(0.1, until - now).toFixed(2)}s`; replay(veil, 'drain'); root.setAttribute('aria-label', data.statuses[id].name); }
      write(stacks > 1 ? String(stacks) : '');
    },
  };
}

/** Полка внизу: оружие, здоровье и зелье, артефакты, фонарь. */
export function makeBar(host: HudHost) {
  const keys: { action: Button; set(v: string): void }[] = [];
  const key = (action: Button): HTMLElement => { const k = keycap(host.label(action)); keys.push({ action, set: k.set }); return k.root; };
  const slot = (action: Button, cls: string) => {
    const pic = el('span', 'pic'), root = el('div', `slot nest ${cls}`, pic, key(action));
    root.setAttribute('role', 'img');
    return { root, pic };
  };

  // ─── Оружие
  const weapon = (kind: 'melee' | 'ranged') => {
    const it = slot(kind, 'weapon');
    let shown: Item | null | undefined, family = '', legend = '';
    return {
      ...it,
      /** Предмет тот же, пока совпадают семейство и легенда: в сохранении объекты новые. */
      set(item: Item | null): void {
        if (item === shown || (item && shown && item.family === family && item.legend === legend && item.rarity === shown.rarity)) { shown = item; return; }
        shown = item; family = item?.family ?? ''; legend = item?.legend ?? '';
        it.root.className = `slot nest weapon ${item?.rarity ?? 'empty'}`;
        it.pic.replaceChildren(...(item ? [itemPicture(item, 48)] : []));
        it.root.setAttribute('aria-label', item ? itemName(item) : 'Пусто');
      },
    };
  };
  const melee = weapon('melee'), ranged = weapon('ranged'), ammo = el('b', 'ammo'), ammoText = textCell(ammo), dry = classCell(ammo, 'dry');
  ranged.root.append(ammo);

  // ─── Здоровье и зелье
  const life = bar('health', 'Здоровье'), ward = el('i', 'ward fill-shield'), low = classCell(life.root, 'low');
  life.root.querySelector('.pipe')!.append(ward);
  const guard = cell((v: number) => { ward.style.transform = `translateX(${(v - 1000) / 10}%)`; });
  const potion = slot('potion', 'potion'), potionWait = cooldown(potion.root);
  const potionPic = cell((id: string) => { potion.pic.replaceChildren(picture('potion', id, 48)); potion.root.setAttribute('aria-label', `Зелье: ${data.potions[id]?.name ?? 'нет'}`); });

  // ─── Артефакты
  const arts = ([0, 1, 2] as const).map((i) => {
    const it = slot((['art1', 'art2', 'art3'] as const)[i], 'art'), wait = cooldown(it.root);
    const put = cell((id: string) => {
      const closed = id === 'closed', def = data.artifacts[id];
      it.root.classList.toggle('empty', !def);
      it.root.classList.toggle('closed', closed);
      it.pic.replaceChildren(...(def ? [picture('artifact', id, 48)] : closed ? [svg(icons.lock, 'picture p48')] : []));
      it.root.setAttribute('aria-label', def?.name ?? (closed ? `Откроется на ${HERO.artifactSlotLevels[i]}-м уровне` : 'Артефакта нет'));
    });
    return { ...it, wait, put };
  });

  // ─── Фонарь вспышки
  const glow = el('i', 'glow'), glass = el('span', 'glass', glow);
  const lamp = el('div', 'flash', glass, svg('<svg viewBox="0 0 90 100"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M31 17C31-1 59-1 59 17" stroke="var(--night)" stroke-width="9"/><path d="M31 17C31-1 59-1 59 17" stroke="var(--brass)" stroke-width="4.6"/><circle cx="45" cy="57" r="35" stroke="var(--night)" stroke-width="13"/><circle cx="45" cy="57" r="35" stroke="var(--brass-dark)" stroke-width="9"/><path d="M12 47a35 35 0 0 1 66 0" stroke="var(--brass-light)" stroke-width="4"/><circle cx="45" cy="57" r="35" stroke="var(--brass)" stroke-width="4"/><path d="M45 24v66M14 57h62" stroke="var(--night)" stroke-width="5"/><path d="M45 24v66M14 57h62" stroke="var(--brass)" stroke-width="2"/></g><path d="M29 15h32l5 10H24z" fill="var(--brass)" stroke="var(--night)" stroke-width="3" stroke-linejoin="round"/></svg>', 'cage'), key('flash'));
  lamp.setAttribute('role', 'img');
  const lampWait = cooldown(glass), charge = cell((v: number) => { glow.style.transform = `translateY(${100 - v}%)`; lamp.setAttribute('aria-label', `Вспышка: ${v}%`); }), full = classCell(lamp, 'full');

  const tokens = SHOWN.map((id) => ({ id, ...statusToken(id) }));
  const statuses = el('div', 'statuses', ...tokens.map((t) => t.root));
  const root = el('div', 'dock',
    el('div', 'wing weapons', melee.root, ranged.root),
    el('div', 'middle', statuses, el('div', 'life', life.root, potion.root)),
    el('div', 'wing arts', ...arts.map((a) => a.root), lamp));

  const where: Record<string, HTMLElement> = { potion: potion.root, flash: lamp, ammo: ranged.root };
  return {
    root,
    relabel(): void { for (const k of keys) k.set(host.label(k.action)); },
    /** Крупный масштаб в маленьком окне: полка ужимается, но не уходит за край. */
    resize(): void {
      root.style.setProperty('zoom', '1');
      const [left, mid, right] = [...root.children].map((c) => (c as HTMLElement).offsetWidth), need = mid + 2 * Math.max(left, right) + 2 * parseFloat(getComputedStyle(root).columnGap || '0') + 16;
      root.style.setProperty('zoom', Math.min(1, root.offsetWidth / need).toFixed(3));
    },
    /** Отказ: гнездо качнётся. */
    deny(what: string): void {
      const s = where[what] ?? null;
      if (s) replay(s, 'deny');
    },
    denySlot(i: number): void { replay(arts[i].root, 'deny'); },
    update(s: Sim): void {
      const { hero: h, profile: p, cooldowns: cd, time: now } = s.w, me = s.actor(h.id);
      if (!me) return;
      const bow = p.worn.ranged ? s.loot.find(p.worn.ranged) : null;
      melee.set(p.worn.melee ? s.loot.find(p.worn.melee) : null);
      ranged.set(bow);
      const beam = bow?.family === 'wand', left = beam ? Math.floor(h.ammo * 10 + 1e-3) / 10 : Math.floor(h.ammo + 1e-3);
      ammoText(bow ? num(left, 1) : '');
      dry(!!bow && left <= 0);

      const max = Math.max(1, Math.round(me.maxHp)), hp = me.hp > 0 ? Math.min(max, Math.max(1, Math.ceil(me.hp - 1e-6))) : 0, shield = me.shieldUntil > now ? me.shield : 0;
      life.set(hp / max, shieldText(hp, max, Math.ceil(shield)));
      guard(Math.round(Math.min(1, shield / max) * 1000));
      low(hp > 0 && hp / max < HERO.lowHealth);
      potionPic(p.potion);
      potionWait(cd.potion?.from ?? 0, cd.potion?.ready ?? 0, now);

      for (let i = 0; i < 3; i++) {
        const id = p.artifactSlots[i], c = id ? cd[`artifact:${id}`] : undefined;
        arts[i].put(id || (p.level < HERO.artifactSlotLevels[i] ? 'closed' : ''));
        arts[i].wait(c?.from ?? 0, c?.ready ?? 0, now);
      }
      const v = Math.min(100, Math.floor((h.flash / FLASH.cost) * 100 + 1e-6)), rest = cd.flash?.ready ?? 0;
      charge(v);
      full(v >= 100 && rest <= now);
      lampWait(cd.flash?.from ?? 0, v >= 100 ? rest : 0, now);

      for (const t of tokens) {
        let best = null;
        for (const st of me.statuses) if (st.id === t.id && st.until > now && (!best || st.power > best.power)) best = st;
        t.set(!!best && me.hp > 0, best?.until ?? 0, best?.stacks ?? 0, now);
      }
    },
  };
}
/** Строка собирается, только когда число сменилось. */
let memo = { hp: -1, max: -1, shield: -1, text: '' };
function shieldText(hp: number, max: number, shield: number): string {
  if (memo.hp !== hp || memo.max !== max || memo.shield !== shield) memo = { hp, max, shield, text: `${num(hp)} / ${num(max)}${shield ? ` +${num(shield)}` : ''}` };
  return memo.text;
}
