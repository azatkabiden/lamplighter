import { button, confirm, el, icons, num, panel, roll, svg } from '../kit/index.ts';
import { tell } from './errors.ts';
import type { Card, MenuHost, MenuKit, SlotInfo, SlotNumber } from './host.ts';
import { cover, view } from './loading.ts';
import { beacons, cardPlace, difficultyName, placeOf, REFUSAL, spent, when } from './words.ts';

/** Места для показа. Список не пришёл совсем: каждое место честно «не читается», а не «свободно». */
export const places = (host: Pick<MenuHost, 'saves'>): Promise<SlotInfo[]> => host.saves.list().catch(() => ([1, 2, 3] as const).map((slot) => ({ slot, state: 'error', code: 'io', copy: null })));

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
    ...all.map((d) => el('p', 'fact', svg(icons.beacon, 'glyph'), el('span', '', `${num(card.beacons[d])} из 15 ${all.length > 1 ? LIGHTS[d] : 'маяков'}`))),
    el('p', 'fact', svg(icons.level, 'glyph'), el('span', '', `Герой ${num(card.heroLevel)}-го уровня`)), el('p', 'fact', svg(icons.clock, 'glyph'), el('span', '', `В дороге ${spent(card.seconds)}`)), el('p', 'saved', `Сохранено ${when(savedAt)}`));
}

/** Три места. full: пришли за новой игрой, а свободного нет. onChange: места изменились, меню пора обновить. */
export async function openSaves(kit: MenuKit, o: { full?: boolean; onChange?(list: SlotInfo[]): void } = {}): Promise<void> {
  const { host, screens } = kit, row = el('div', 'slots'), say = el('span'), note = el('p', 'say', say);
  let list = await places(host), busy = false, news = '';
  note.setAttribute('role', 'status');

  const go = (slot: SlotNumber, how: 'continue' | 'copy' | 'new', card: Card | null): void => void (async () => { if (busy) return; busy = true; screens.sound('ui.accept'); const ok = await enter(kit, slot, how, card); busy = false; if (!ok) await refresh(slot, how); })();
  /** Перечитать места. Выбор возвращается на ту же кнопку, если она осталась. */
  async function refresh(focus: SlotNumber, deed = ''): Promise<void> {
    list = await places(host);
    o.onChange?.(list);
    if (!row.isConnected) return;
    paint();
    const card = row.querySelector(`[data-slot="${focus}"]`);
    if (screens.top?.id === 'saves') (card?.querySelector<HTMLElement>(`[data-deed="${deed}"]`) ?? card?.querySelector<HTMLElement>('button'))?.focus();
  }
  /** Диск мог ожить. Ждём молча, кнопка не гаснет; не ожил: говорим словами. */
  async function reread(slot: SlotNumber, node: HTMLElement): Promise<void> {
    if (busy) return;
    busy = true;
    screens.sound('ui.accept');
    node.setAttribute('aria-busy', 'true');
    news = '';
    const now = await places(host);
    busy = false;
    if (now.find((it) => it.slot === slot)?.state === 'error') { news = `Место ${slot} всё ещё не читается. Попробуй чуть позже.`; screens.sound('ui.error'); }
    await refresh(slot, 'again');
  }
  async function remove(it: SlotInfo): Promise<void> {
    const card = it.state === 'ok' ? it.card : it.state === 'error' ? it.copy?.card : null;
    const lose = card ? `Пропадёт всё: ${beacons(card.beacons.dusk + card.beacons.night + card.beacons.dark)}, герой ${num(card.heroLevel)}-го уровня и дорога длиной ${spent(card.seconds)}. Копии тоже сотрутся.`
      : it.state === 'future' ? 'Это сохранение цело, его откроет новая версия игры. После удаления вернуть его нельзя.' : it.state === 'error' ? 'Файл не читается, но может быть цел. После удаления вернуть его нельзя.' : 'Файл и копии испорчены. Место освободится для новой игры.';
    if (!(await confirm(screens, { title: `Удалить место ${it.slot}?`, text: `${lose} Чтобы удалить, держи кнопку.`, yes: 'Удалить навсегда', no: 'Оставить', hold: 1.5 }))) return;
    const got = await host.saves.remove(it.slot).catch(() => ({ state: 'error' as const, code: 'io' }));
    if (got.state !== 'ok') { screens.sound('ui.error'); await tell(screens, got.state === 'busy' ? { title: 'Место занято другим окном', text: 'Эта игра открыта в другом окне. Закрой его, потом удаляй. Ничего не стёрто.' } : { title: 'Удалить не вышло', text: 'Диск не дал стереть файл. Сохранение на месте, попробуй ещё раз.' }); }
    news = got.state === 'ok' ? `Место ${it.slot} свободно.` : '';
    await refresh(it.slot, 'wipe');
  }

  function slot(it: SlotInfo): HTMLElement {
    const act = (o: Parameters<typeof button>[0], deed: string): HTMLElement => { const b = button(o); b.dataset.deed = deed; return b; };
    const wipe = (label = 'Удалить'): HTMLElement => act({ label, kind: 'quiet', onPress: () => { screens.sound('ui.accept'); void remove(it); } }, 'wipe');
    const word = (title: string, text: string): HTMLElement => el('div', 'about', el('h3', '', title), el('p', '', text));
    const blank = (icon: string): HTMLElement => el('span', 'view blank', svg(icons[icon]));
    // Номер и кнопки всегда на виду, в тесном окне прокручиваются только слова между ними.
    let picture: HTMLElement, words: (Node | false)[], deeds: (Node | false | null)[];
    if (it.state === 'ok') {
      picture = view(host, placeOf(it.card), it.card.kind === 'camp' && it.card.beacons.dusk > 0);
      words = [about(it.card, it.savedAt), it.recovered && el('p', 'mark', svg(icons.warn, 'glyph'), el('span', '', 'Восстановлено из копии'))];
      deeds = [act({ label: 'Продолжить', kind: 'main', icon: 'lamp', onPress: () => go(it.slot, 'continue', it.card) }, 'continue'), wipe()];
    } else if (it.state === 'error') {
      const { copy } = it;
      picture = copy ? view(host, placeOf(copy.card), false) : blank('warn');
      words = [copy ? about(copy.card, copy.savedAt) : word('Файл не читается', 'Диск не отдаёт сохранение, целой копии рядом нет. Файл может быть цел.'),
        !!copy && el('p', 'mark', svg(icons.warn, 'glyph'), el('span', '', 'Свежий файл не читается. Это целая копия, она старше.'))];
      deeds = [act({ label: 'Прочитать ещё раз', kind: 'main', onPress: () => void reread(it.slot, document.activeElement as HTMLElement) }, 'again'), copy && act({ label: 'Взять копию', kind: 'quiet', onPress: () => void (async () => {
          if (await confirm(screens, { title: 'Взять копию?', text: `Игра продолжится с копии: ${when(copy.savedAt)}. Всё, что было после неё, пропадёт, даже если свежий файл потом прочитается.`, yes: 'Взять копию', no: 'Подождать' })) go(it.slot, 'copy', copy.card);
        })() }, 'copy'), !copy && wipe()];
    } else if (it.state === 'broken') { picture = blank('cross'); words = [word('Сохранение испорчено', 'Ни файл, ни его копии не открываются. Восстановить нечего.')]; deeds = [wipe('Освободить место')]; }
    else if (it.state === 'future') { picture = blank('clock'); words = [word('Сохранение новее игры', 'Обнови игру, и оно откроется. Здесь файл никто не тронет.')]; deeds = [wipe()]; }
    else { picture = blank('lamp-off'); words = [word('Свободно', 'Здесь можно зажечь новый огонь.')]; deeds = [act({ label: 'Новая игра', kind: 'main', icon: 'lamp', onPress: () => go(it.slot, 'new', null) }, 'new')]; }
    const node = el('section', `place ${it.state}`, el('b', 'number', `Место ${it.slot}`), picture, roll(el('div', 'rest', ...words)), el('div', 'deeds', ...deeds));
    node.dataset.slot = String(it.slot);
    node.setAttribute('aria-label', `Место ${it.slot}`);
    return node;
  }
  const unread = (): boolean => list.some((it) => it.state === 'error');
  function paint(): void {
    const full = !!o.full && !list.some((it) => it.state === 'empty');
    say.textContent = news || (full && unread() ? 'Свободного места не видно: диск отвечает не на всё. Прочитай ещё раз, прежде чем удалять.' : full ? 'Все три места заняты. Чтобы начать новую игру, освободи одно.' : o.full ? 'Есть свободное место: можно начинать.' : '');
    note.hidden = !say.textContent;
    row.replaceChildren(...list.map(slot));
  }
  paint();
  const root = panel({ title: 'Сохранения', cls: 'menu saves', body: [row], foot: [button({ label: 'Назад', key: () => kit.options.keys.label('Escape'), kind: 'quiet', onPress: () => { screens.sound('ui.back'); screens.close('saves'); } })] });
  // Пояснение стоит над местами и с ними не прокручивается.
  root.querySelector('.body')!.before(note);
  screens.show({ id: 'saves', root, onKey(e) {
    if (e.code !== 'PageDown' && e.code !== 'PageUp') return false;
    document.activeElement?.closest('.place')?.querySelector('.rest')?.scrollBy({ top: e.code === 'PageDown' ? 120 : -120 });
    return true;
  }, first: () => row.querySelector<HTMLElement>(o.full ? (unread() ? '[data-deed=again]' : '[data-deed=wipe]') : '.main') });
}
