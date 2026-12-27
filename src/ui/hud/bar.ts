import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { Button, Item, StatusId } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { FLASH, HERO } from '../../data/rules.ts';
import { bar, cell, classCell, el, icons, itemName, itemPicture, keycap, num, picture, replay, svg, textCell } from '../kit/index.ts';
import type { HudHost } from './host.ts';
import { sweep } from './sweep.ts';
import { makeWake } from './wake.ts';
import type { Wake } from './wake.ts';

/** Cooldown: the shade runs on world time, the page is touched at start and once a second for the number. Returns whether it's running. */
function cooldown(box: HTMLElement): (from: number, ready: number, now: number) => boolean {
  const veil = el('i', 'veil'), left = el('b', 'left'), write = textCell(left), wait = classCell(box, 'wait'), move = sweep(veil, 'scaleY(1)', 'scaleY(0)');
  box.append(veil, left);
  return (from, ready, now) => {
    const on = ready > now;
    wait(on);
    move(on ? (now - from) / Math.max(1e-3, ready - from) : null);
    // FOREVER: won't return by itself, seconds pointless
    write(on && ready < FOREVER ? num(Math.ceil(ready - now)) : '');
    return on;
  };
}

/** Spending and readiness: both wake it. */
function news(wake: Wake): (spent: number, ready: boolean) => void {
  const a = cell((_: number) => wake.poke()), b = cell((_: boolean) => wake.poke());
  return (spent, ready) => { a(spent); b(ready); };
}
/** Shots are low when this share of stock is left. */
const FEW = 0.25;

const SHOWN: readonly StatusId[] = ['fire', 'cold', 'frozen', 'poison', 'slow', 'chill-immune'];
/** Status on the hero. There are never two slows: world assembly keeps a strong and a long one, but one shows, the strongest. */
function statusToken(id: StatusId) {
  const pile = el('b', 'pile'), veil = el('i', 'drain'), root = el('span', `status ${id}`, veil, svg(icons[id]), pile), write = textCell(pile);
  root.setAttribute('role', 'img');
  root.hidden = true;
  const show = cell((on: boolean) => { root.hidden = !on; });
  const move = sweep(veil, 'scaleY(1)', 'scaleY(0)'), wake = makeWake(root), news = cell((_: number) => wake.poke());
  let till = -1, since = 0;
  return {
    root,
    set(on: boolean, until: number, stacks: number, now: number, dt: number): void {
      show(on);
      news(on ? stacks : 0);
      wake.tick(dt, false, on);
      if (!on) { till = -1; move(null); return; }
      if (until !== till) { till = until; since = now; root.setAttribute('aria-label', data.statuses[id].name); }
      move((now - since) / Math.max(0.1, until - since));
      write(stacks > 1 ? String(stacks) : '');
    },
  };
}

/** Bottom shelf: weapon, health and potion, artifacts, lantern. */
export function makeBar(host: HudHost) {
  const key = (action: Button): HTMLElement => keycap(() => host.label(action)).root;
  const slot = (action: Button, cls: string) => {
    const pic = el('span', 'pic'), root = el('div', `slot nest ${cls}`, pic, key(action));
    root.setAttribute('role', 'img');
    return { root, pic, wake: makeWake(root) };
  };

  // ─── Weapon
  const weapon = (kind: 'melee' | 'ranged') => {
    const it = slot(kind, 'weapon');
    let shown: Item | null | undefined, family = '', legend = '';
    return {
      ...it,
      /** Same item while family and legend match: objects are new in saves. */
      set(item: Item | null): void {
        if (item === shown || (item && shown && item.family === family && item.legend === legend && item.rarity === shown.rarity)) { shown = item; return; }
        shown = item; family = item?.family ?? ''; legend = item?.legend ?? '';
        for (const r of ['common', 'rare', 'legendary', 'empty']) it.root.classList.toggle(r, r === (item?.rarity ?? 'empty'));
        it.wake.poke();
        it.pic.replaceChildren(...(item ? [itemPicture(item, 48)] : []));
        it.root.setAttribute('aria-label', item ? itemName(item) : t('Empty'));
      },
    };
  };
  const melee = weapon('melee'), ranged = weapon('ranged'), ammo = el('b', 'ammo'), ammoText = textCell(ammo), dry = classCell(ammo, 'dry'), few = classCell(ammo, 'few'), ammoLow = cell((_: number) => ranged.wake.poke());
  ranged.root.append(ammo);

  // ─── Health and potion
  const life = bar('health', t('Health')), ward = el('i', 'ward fill-shield'), low = classCell(life.root, 'low');
  life.root.querySelector('.pipe')!.append(ward);
  const guard = cell((v: number) => { ward.style.transform = `translateX(${(v - 1000) / 10}%)`; });
  const lifeWake = makeWake(life.root), hpNews = cell((_: number) => lifeWake.poke()), shieldNews = cell((_: number) => lifeWake.poke());
  const potion = slot('potion', 'potion'), potionWait = cooldown(potion.root);
  const potionNews = news(potion.wake), potionPic = cell((id: string) => { potion.wake.poke(); potion.pic.replaceChildren(picture('potion', id, 48)); potion.root.setAttribute('aria-label', t`Potion: ${data.potions[id]?.name ?? t('none')}`); });

  // ─── Artifacts
  const arts = ([0, 1, 2] as const).map((i) => {
    const it = slot((['art1', 'art2', 'art3'] as const)[i], 'art'), wait = cooldown(it.root), changed = news(it.wake);
    const put = cell((id: string) => {
      it.wake.poke();
      const closed = id === 'closed', def = data.artifacts[id];
      it.root.classList.toggle('empty', !def);
      it.root.classList.toggle('closed', closed);
      it.pic.replaceChildren(...(def ? [picture('artifact', id, 48)] : closed ? [svg(icons.lock, 'picture p48')] : []));
      it.root.setAttribute('aria-label', def?.name ?? (closed ? t`Unlocks at level ${HERO.artifactSlotLevels[i]}` : t('No artifact')));
    });
    return { ...it, wait, put, changed };
  });

  // ─── Flash lantern
  const glow = el('i', 'glow'), glass = el('span', 'glass', glow);
  const lamp = el('div', 'flash', glass, svg('<svg viewBox="0 0 90 100"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M31 17C31-1 59-1 59 17" stroke="var(--night)" stroke-width="8"/><path d="M31 17C31-1 59-1 59 17" stroke="var(--brass)" stroke-width="4"/><circle cx="45" cy="57" r="35" stroke="var(--night)" stroke-width="10"/><circle cx="45" cy="57" r="35" stroke="var(--brass-dark)" stroke-width="6.5"/><path d="M12 47a35 35 0 0 1 66 0" stroke="var(--brass-light)" stroke-width="4"/><circle cx="45" cy="57" r="35" stroke="var(--brass)" stroke-width="3.4"/><path d="M45 24v66M14 57h62" stroke="var(--night)" stroke-width="5"/><path d="M45 24v66M14 57h62" stroke="var(--brass)" stroke-width="2"/></g><path d="M29 15h32l5 10H24z" fill="var(--brass)" stroke="var(--night)" stroke-width="3" stroke-linejoin="round"/></svg>', 'cage'), key('flash'));
  lamp.setAttribute('role', 'img');
  const lampWait = cooldown(glass), charge = cell((v: number) => { glow.style.transform = `translateY(${100 - v}%)`; lamp.setAttribute('aria-label', t`Flash: ${v}%`); }), full = classCell(lamp, 'full'), lampWake = makeWake(lamp), lampNews = news(lampWake);

  const tokens = SHOWN.map((id) => ({ id, ...statusToken(id) }));
  const statuses = el('div', 'statuses', ...tokens.map((t) => t.root));
  const root = el('div', 'dock',
    el('div', 'wing weapons', melee.root, ranged.root),
    el('div', 'middle', statuses, el('div', 'life', life.root, potion.root)),
    el('div', 'wing arts', ...arts.map((a) => a.root), lamp));

  const where: Record<string, [HTMLElement, Wake]> = { potion: [potion.root, potion.wake], flash: [lamp, lampWake], ammo: [ranged.root, ranged.wake] };
  return {
    root,
    /** Big scale in a small window: the shelf shrinks but doesn't go off the edge. */
    resize(): void {
      root.style.setProperty('--fit', '1');
      const [left, mid, right] = [...root.children].map((c) => (c as HTMLElement).offsetWidth), need = mid + 2 * Math.max(left, right) + 2 * parseFloat(getComputedStyle(root).columnGap || '0') + 16;
      root.style.setProperty('--fit', Math.min(1, innerWidth / need).toFixed(3));
    },
    /** Refusal: the slot wobbles. */
    deny(what: string): void {
      const s = where[what] ?? null;
      if (s) { replay(s[0], 'deny'); s[1].poke(); }
    },
    denySlot(i: number): void { replay(arts[i].root, 'deny'); arts[i].wake.poke(); },
    /** New place: shelf shows whole and fades. */
    wake(): void { for (const w of [melee.wake, ranged.wake, lifeWake, potion.wake, lampWake, ...arts.map((a) => a.wake)]) w.poke(); },
    /** dt: real seconds, 0 on pause. */
    update(s: Sim, dt: number): void {
      const { hero: h, profile: p, cooldowns: cd, time: now } = s.w, me = s.actor(h.id);
      if (!me) return;
      const bow = p.worn.ranged ? s.loot.find(p.worn.ranged) : null;
      melee.set(p.worn.melee ? s.loot.find(p.worn.melee) : null);
      ranged.set(bow);
      const beam = bow?.family === 'wand', left = beam ? Math.floor(h.ammo * 10 + 1e-3) / 10 : Math.floor(h.ammo + 1e-3);
      ammoText(bow ? num(left, 1) : '');
      const scant = !!bow && left <= Math.ceil(h.ammoMax * FEW), empty = !!bow && left <= 0;
      dry(empty); few(scant);
      ammoLow(scant ? Math.ceil(left) : -1);
      melee.wake.tick(dt); ranged.wake.tick(dt, empty);

      const max = Math.max(1, Math.round(me.maxHp)), hp = me.hp > 0 ? Math.min(max, Math.max(1, Math.ceil(me.hp - 1e-6))) : 0, shield = me.shieldUntil > now ? me.shield : 0;
      life.set(hp / max, shieldText(hp, max, Math.ceil(shield)));
      guard(Math.round(Math.min(1, shield / max) * 1000));
      const weak = hp > 0 && hp / max < HERO.lowHealth;
      low(weak);
      hpNews(hp); shieldNews(Math.ceil(shield));
      lifeWake.tick(dt, weak, shield > 0);
      potionPic(p.potion);
      const brewing = potionWait(cd.potion?.from ?? 0, cd.potion?.ready ?? 0, now);
      potionNews(cd.potion?.from ?? 0, brewing);
      potion.wake.tick(dt, false, brewing);

      for (let i = 0; i < 3; i++) {
        const id = p.artifactSlots[i], c = id ? cd[`artifact:${id}`] : undefined;
        arts[i].put(id || (p.level < HERO.artifactSlotLevels[i] ? 'closed' : ''));
        const on = arts[i].wait(c?.from ?? 0, c?.ready ?? 0, now);
        arts[i].changed(c?.from ?? 0, on);
        arts[i].wake.tick(dt, false, on);
      }
      const v = Math.min(100, Math.floor((h.flash / FLASH.cost) * 100 + 1e-6)), rest = cd.flash?.ready ?? 0;
      charge(v);
      full(v >= 100 && rest <= now);
      const cooling = lampWait(cd.flash?.from ?? 0, v >= 100 ? rest : 0, now);
      lampNews(cd.flash?.from ?? 0, v >= 100 && rest <= now);
      lampWake.tick(dt, false, cooling);

      for (const t of tokens) {
        let best = null;
        for (const st of me.statuses) if (st.id === t.id && st.until > now && (!best || st.power > best.power)) best = st;
        t.set(!!best && me.hp > 0, best?.until ?? 0, best?.stacks ?? 0, now, dt);
      }
    },
  };
}
/** The string is built only when the number changed. */
let memo = { hp: -1, max: -1, shield: -1, text: '' };
function shieldText(hp: number, max: number, shield: number): string {
  if (memo.hp !== hp || memo.max !== max || memo.shield !== shield) memo = { hp, max, shield, text: `${num(hp)} / ${num(max)}${shield ? ` +${num(shield)}` : ''}` };
  return memo.text;
}
