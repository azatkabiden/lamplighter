import { button, confirm, el, icons, num, panel, svg } from '../kit/index.ts';
import { tell } from './errors.ts';
import type { Card, MenuKit, SlotInfo, SlotNumber } from './host.ts';
import { cover, view } from './loading.ts';
import { beacons, cardPlace, difficultyName, placeOf, REFUSAL, spent, when } from './words.ts';

/** Открыть место: загрузка, отказ словами. true: игра пошла, меню закрыто. */
export async function enter(kit: MenuKit, slot: SlotNumber, how: 'continue' | 'copy' | 'new', card: Card | null): Promise<boolean> {
  const { screens, host } = kit;
  for (;;) {
    const got = await cover(kit, { place: card ? placeOf(card) : 'forest', title: card ? cardPlace(card) : 'Старая тропа', warm: card?.kind === 'camp' }, (p) => host.enter(slot, how, p)).catch(() => 'error' as const);
    if (got === 'ok') { screens.close('saves'); screens.close('title'); return true; }
    const why = REFUSAL[got];
    screens.sound('ui.error');
    if (!(await tell(screens, { ...why, yes: why.again ? 'Попробовать снова' : undefined, no: why.again ? 'Не сейчас' : undefined }))) return false;
  }
}

const LIGHTS = { dusk: 'на Сумерках', night: 'на Ночи', dark: 'на Тьме' } as const;
function about(card: Card, savedAt: number): HTMLElement {
  const all = (Object.keys(LIGHTS) as (keyof typeof LIGHTS)[]).filter((d) => d === 'dusk' || card.beacons[d] > 0);
  return el('div', 'about', el('h3', '', cardPlace(card)), el('p', 'kind', card.kind === 'camp' ? 'У костра' : difficultyName(card.difficulty)),
    ...all.map((d) => el('p', 'fact-line', svg(icons.beacon, 'glyph'), el('span', '', `${num(card.beacons[d])} из 15 ${all.length > 1 ? LIGHTS[d] : beacons(15).replace(/^.*\u00a0/, '')}`))),
    el('p', 'fact-line', svg(icons.level, 'glyph'), el('span', '', `Герой ${num(card.heroLevel)}-го уровня`)), el('p', 'fact-line', svg(icons.clock, 'glyph'), el('span', '', `В дороге ${spent(card.seconds)}`)), el('p', 'saved', `Сохранено ${when(savedAt)}`));
}

/** Три места. full: пришли за новой игрой, а свободного нет. onChange: места изменились, меню пора обновить. */
export async function openSaves(kit: MenuKit, o: { full?: boolean; onChange?(list: SlotInfo[]): void } = {}): Promise<void> {
  const { host, screens } = kit, row = el('div', 'slots'), note = el('p', 'say');
  let list = await host.saves.list(), busy = false;
  note.setAttribute('role', 'status');

  const go = (slot: SlotNumber, how: 'continue' | 'copy' | 'new', card: Card | null): void => void (async () => { if (busy) return; busy = true; screens.sound('ui.accept'); const ok = await enter(kit, slot, how, card); busy = false; if (!ok) await refresh(slot); })();
  async function refresh(focus: SlotNumber): Promise<void> {
    list = await host.saves.list();
    o.onChange?.(list);
    if (!row.isConnected) return;
    paint();
    if (screens.top?.id === 'saves') row.querySelector<HTMLElement>(`[data-slot="${focus}"] button`)?.focus();
  }
  async function remove(it: SlotInfo): Promise<void> {
    const card = it.state === 'ok' ? it.card : it.state === 'error' ? it.copy?.card : null;
    const lose = card ? `Пропадёт всё: ${beacons(card.beacons.dusk + card.beacons.night + card.beacons.dark)}, герой ${num(card.heroLevel)}-го уровня и дорога длиной ${spent(card.seconds)}. Копии тоже сотрутся.`
      : it.state === 'future' ? 'Это сохранение цело, его откроет новая версия игры. После удаления вернуть его нельзя.' : it.state === 'error' ? 'Файл не читается, но может быть цел. После удаления вернуть его нельзя.' : 'Файл и копии испорчены. Место освободится для новой игры.';
    if (!(await confirm(screens, { title: `Удалить место ${it.slot}?`, text: `${lose} Чтобы удалить, держи кнопку.`, yes: 'Удалить навсегда', no: 'Оставить', hold: 1.5 }))) return;
    const got = await host.saves.remove(it.slot).catch(() => ({ state: 'error' as const, code: 'io' }));
    if (got.state !== 'ok') { screens.sound('ui.error'); await tell(screens, got.state === 'busy' ? { title: 'Место занято другим окном', text: 'Эта игра открыта в другом окне. Закрой его, потом удаляй. Ничего не стёрто.' } : { title: 'Удалить не вышло', text: 'Диск не дал стереть файл. Сохранение на месте, попробуй ещё раз.' }); }
    await refresh(it.slot);
  }

  function slot(it: SlotInfo): HTMLElement {
    const wipe = (label = 'Удалить'): HTMLElement => button({ label, kind: 'quiet', onPress: () => { screens.sound('ui.accept'); void remove(it); } });
    const word = (title: string, text: string): HTMLElement => el('div', 'about', el('h3', '', title), el('p', '', text));
    const blank = (icon: string): HTMLElement => el('span', 'view blank', svg(icons[icon]));
    let parts: (Node | false)[];
    if (it.state === 'ok') {
      parts = [view(host, placeOf(it.card), it.card.kind === 'camp' && it.card.beacons.dusk > 0), about(it.card, it.savedAt), it.recovered && el('p', 'mark', svg(icons.warn, 'glyph'), el('span', '', 'Восстановлено из копии')),
        el('div', 'acts-col', button({ label: 'Продолжить', kind: 'main', icon: 'lamp', onPress: () => go(it.slot, 'continue', it.card) }), wipe())];
    } else if (it.state === 'error') {
      const { copy } = it;
      parts = [copy ? view(host, placeOf(copy.card), false) : blank('warn'), copy ? about(copy.card, copy.savedAt) : word('Файл не читается', 'Диск не отдаёт сохранение, целой копии рядом нет. Файл может быть цел.'),
        !!copy && el('p', 'mark', svg(icons.warn, 'glyph'), el('span', '', 'Свежий файл не читается. Это целая копия, она старше.')),
        el('div', 'acts-col', button({ label: 'Прочитать ещё раз', kind: 'main', onPress: () => { screens.sound('ui.accept'); void refresh(it.slot); } }), copy && button({ label: 'Взять копию', kind: 'quiet', onPress: () => void (async () => {
          if (await confirm(screens, { title: 'Взять копию?', text: `Игра продолжится с копии: ${when(copy.savedAt)}. Всё, что было после неё, пропадёт, даже если свежий файл потом прочитается.`, yes: 'Взять копию', no: 'Подождать' })) go(it.slot, 'copy', copy.card);
        })() }), !copy && wipe())];
    } else if (it.state === 'broken') parts = [blank('cross'), word('Сохранение испорчено', 'Ни файл, ни три его копии не читаются. Восстановить нечего.'), el('div', 'acts-col', wipe('Освободить место'))];
    else if (it.state === 'future') parts = [blank('clock'), word('Сохранение новее игры', 'Обнови игру, и оно откроется. Здесь файл никто не тронет.'), el('div', 'acts-col', wipe())];
    else parts = [blank('lamp-off'), word('Свободно', 'Здесь можно зажечь новый огонь.'), el('div', 'acts-col', button({ label: 'Новая игра', kind: 'main', icon: 'lamp', onPress: () => go(it.slot, 'new', null) }))];
    const node = el('section', `slot-card ${it.state}`, el('b', 'number', `Место ${it.slot}`), ...parts.filter((p): p is Node => !!p));
    node.dataset.slot = String(it.slot);
    node.setAttribute('aria-label', `Место ${it.slot}`);
    return node;
  }
  function paint(): void {
    const full = !!o.full && !list.some((it) => it.state === 'empty');
    note.textContent = full ? 'Все три места заняты. Чтобы начать новую игру, освободи одно.' : o.full ? 'Место свободно: можно начинать.' : '';
    note.hidden = !note.textContent;
    row.replaceChildren(...list.map(slot));
  }
  paint();
  const root = panel({ title: 'Сохранения', cls: 'saves', body: [note, row], foot: [button({ label: 'Назад', onPress: () => { screens.sound('ui.back'); screens.close('saves'); } })] });
  screens.show({ id: 'saves', root, first: () => row.querySelector<HTMLElement>(o.full ? '.quiet' : '.main') });
}
