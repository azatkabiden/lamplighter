import { t } from '../../core/text.ts';
import { button, confirm, el, icons, num, panel, roll, svg } from '../kit/index.ts';
import { tell } from './errors.ts';
import type { Card, MenuHost, MenuKit, SlotInfo, SlotNumber } from './host.ts';
import { cover, view } from './loading.ts';
import { beacons, cardPlace, difficultyName, placeOf, REFUSAL, spent, when } from './words.ts';

/** Slots to show. List didn't come at all: each slot honestly "can't read", not "empty". */
export const places = (host: Pick<MenuHost, 'saves'>): Promise<SlotInfo[]> => host.saves.list().catch(() => ([1, 2, 3] as const).map((slot) => ({ slot, state: 'error', code: 'io', copy: null })));

/** Open a slot: loading, refusal in words. true: game on, menu closed. */
export async function enter(kit: MenuKit, slot: SlotNumber, how: 'continue' | 'copy' | 'new', card: Card | null): Promise<boolean> {
  const { screens, host } = kit;
  for (;;) {
    const got = await cover(kit, { place: card ? placeOf(card) : 'forest', title: card ? cardPlace(card) : t('Old Trail'), warm: card?.kind === 'camp' }, (p) => host.enter(slot, how, p)).catch(() => 'error' as const);
    if (got === 'ok') { screens.close('saves'); screens.close('title'); return true; }
    const why = REFUSAL[got];
    screens.sound('ui.error');
    if (!(await tell(screens, { ...why, yes: why.again ? t('Try again') : undefined, no: why.again ? t('Not now') : undefined }))) return false;
  }
}

const LIGHTS = { dusk: t('on Dusk'), night: t('on Night'), dark: t('on Darkness') } as const;
function about(card: Card, savedAt: number): HTMLElement {
  const all = (Object.keys(LIGHTS) as (keyof typeof LIGHTS)[]).filter((d) => d === 'dusk' || card.beacons[d] > 0);
  return el('div', 'about', el('h3', '', cardPlace(card)), el('p', 'kind', card.kind === 'camp' ? t('By the fire') : difficultyName(card.difficulty)),
    ...all.map((d) => el('p', 'fact', svg(icons.beacon, 'glyph'), el('span', '', t`${num(card.beacons[d])} of 15 ${all.length > 1 ? LIGHTS[d] : t('beacons')}`))),
    el('p', 'fact', svg(icons.level, 'glyph'), el('span', '', t`Level ${num(card.heroLevel)} hero`)), el('p', 'fact', svg(icons.clock, 'glyph'), el('span', '', t`On the road: ${spent(card.seconds)}`)), el('p', 'saved', t`Saved ${when(savedAt)}`));
}

/** Three slots. full: came for a new game and none is free. onChange: slots changed, menu should update. */
export async function openSaves(kit: MenuKit, o: { full?: boolean; onChange?(list: SlotInfo[]): void } = {}): Promise<void> {
  const { host, screens } = kit, row = el('div', 'slots'), say = el('span'), note = el('p', 'say', say);
  let list = await places(host), busy = false, news = '';
  note.setAttribute('role', 'status');

  const go = (slot: SlotNumber, how: 'continue' | 'copy' | 'new', card: Card | null): void => void (async () => { if (busy) return; busy = true; screens.sound('ui.accept'); const ok = await enter(kit, slot, how, card); busy = false; if (!ok) await refresh(slot, how); })();
  /** Reread slots. Selection returns to the same button if it remains. */
  async function refresh(focus: SlotNumber, deed = ''): Promise<void> {
    list = await places(host);
    o.onChange?.(list);
    if (!row.isConnected) return;
    paint();
    const card = row.querySelector(`[data-slot="${focus}"]`);
    if (screens.top?.id === 'saves') (card?.querySelector<HTMLElement>(`[data-deed="${deed}"]`) ?? card?.querySelector<HTMLElement>('button'))?.focus();
  }
  /** Disk may have revived. Wait quietly, button not disabled; not revived: say in words. */
  async function reread(slot: SlotNumber, node: HTMLElement): Promise<void> {
    if (busy) return;
    busy = true;
    screens.sound('ui.accept');
    node.setAttribute('aria-busy', 'true');
    news = '';
    const now = await places(host);
    busy = false;
    if (now.find((it) => it.slot === slot)?.state === 'error') { news = t`Slot ${slot} still can't be read. Try again a bit later.`; screens.sound('ui.error'); }
    await refresh(slot, 'again');
  }
  async function remove(it: SlotInfo): Promise<void> {
    const card = it.state === 'ok' ? it.card : it.state === 'error' ? it.copy?.card : null;
    const lose = card ? t`You'll lose everything: ${beacons(card.beacons.dusk + card.beacons.night + card.beacons.dark)}, a level ${num(card.heroLevel)} hero and ${spent(card.seconds)} on the road. The copies will be erased, too.`
      : it.state === 'future' ? t("This save is intact, a newer version of the game will open it. Once deleted, it can't be restored.") : it.state === 'error' ? t("The file can't be read, but it may be intact. Once deleted, it can't be restored.") : t('The file and its copies are damaged. The slot will be freed for a new game.');
    if (!(await confirm(screens, { title: t`Delete slot ${it.slot}?`, text: t`${lose} Hold the button to delete.`, yes: t('Delete forever'), no: t('Keep'), hold: 1.5 }))) return;
    const got = await host.saves.remove(it.slot).catch(() => ({ state: 'error' as const, code: 'io' }));
    if (got.state !== 'ok') { screens.sound('ui.error'); await tell(screens, got.state === 'busy' ? { title: t('Slot is in use by another window'), text: t('This game is open in another window. Close it, then delete. Nothing was erased.') } : { title: t("Couldn't delete"), text: t("The disk wouldn't let the file be erased. The save is still there, try again.") }); }
    news = got.state === 'ok' ? t`Slot ${it.slot} is free.` : '';
    await refresh(it.slot, 'wipe');
  }

  function slot(it: SlotInfo): HTMLElement {
    const act = (o: Parameters<typeof button>[0], deed: string): HTMLElement => { const b = button(o); b.dataset.deed = deed; return b; };
    const wipe = (label = t('Delete')): HTMLElement => act({ label, kind: 'quiet', onPress: () => { screens.sound('ui.accept'); void remove(it); } }, 'wipe');
    const word = (title: string, text: string): HTMLElement => el('div', 'about', el('h3', '', title), el('p', '', text));
    const blank = (icon: string): HTMLElement => el('span', 'view blank', svg(icons[icon]));
    // Number and buttons always visible, in a tight window only words between scroll.
    let picture: HTMLElement, words: (Node | false)[], deeds: (Node | false | null)[];
    if (it.state === 'ok') {
      picture = view(host, placeOf(it.card), it.card.kind === 'camp' && it.card.beacons.dusk > 0);
      words = [about(it.card, it.savedAt), it.recovered && el('p', 'mark', svg(icons.warn, 'glyph'), el('span', '', t('Restored from a copy')))];
      deeds = [act({ label: t('Continue'), kind: 'main', icon: 'lamp', onPress: () => go(it.slot, 'continue', it.card) }, 'continue'), wipe()];
    } else if (it.state === 'error') {
      const { copy } = it;
      picture = copy ? view(host, placeOf(copy.card), false) : blank('warn');
      words = [copy ? about(copy.card, copy.savedAt) : word(t("File can't be read"), t("The disk won't give up the save, and there's no good copy nearby. The file may be intact.")),
        !!copy && el('p', 'mark', svg(icons.warn, 'glyph'), el('span', '', t("The latest file can't be read. This is a good copy, just older.")))];
      deeds = [act({ label: t('Read again'), kind: 'main', onPress: () => void reread(it.slot, document.activeElement as HTMLElement) }, 'again'), copy && act({ label: t('Use the copy'), kind: 'quiet', onPress: () => void (async () => {
          if (await confirm(screens, { title: t('Use the copy?'), text: t`The game will continue from the copy: ${when(copy.savedAt)}. Everything after it will be lost, even if the latest file becomes readable later.`, yes: t('Use the copy'), no: t('Wait') })) go(it.slot, 'copy', copy.card);
        })() }, 'copy'), !copy && wipe()];
    } else if (it.state === 'broken') { picture = blank('cross'); words = [word(t('Save is damaged'), t("Neither the file nor its copies will open. There's nothing to restore."))]; deeds = [wipe(t('Free the slot'))]; }
    else if (it.state === 'future') { picture = blank('clock'); words = [word(t('Save is newer than the game'), t('Update the game and it will open. Nobody will touch the file here.'))]; deeds = [wipe()]; }
    else { picture = blank('lamp-off'); words = [word(t('Free'), t('You can light a new fire here.'))]; deeds = [act({ label: t('New game'), kind: 'main', icon: 'lamp', onPress: () => go(it.slot, 'new', null) }, 'new')]; }
    const node = el('section', `place ${it.state}`, el('b', 'number', t`Slot ${it.slot}`), picture, roll(el('div', 'rest', ...words)), el('div', 'deeds', ...deeds));
    node.dataset.slot = String(it.slot);
    node.setAttribute('aria-label', t`Slot ${it.slot}`);
    return node;
  }
  const unread = (): boolean => list.some((it) => it.state === 'error');
  function paint(): void {
    const full = !!o.full && !list.some((it) => it.state === 'empty');
    say.textContent = news || (full && unread() ? t("No free slot in sight: the disk isn't answering everything. Read again before you delete.") : full ? t('All three slots are taken. Free one to start a new game.') : o.full ? t("There's a free slot: you can start.") : '');
    note.hidden = !say.textContent;
    row.replaceChildren(...list.map(slot));
  }
  paint();
  const root = panel({ title: t('Saves'), cls: 'menu saves', body: [row], foot: [button({ label: t('Back'), key: () => kit.options.keys.label('Escape'), kind: 'quiet', onPress: () => { screens.sound('ui.back'); screens.close('saves'); } })] });
  // Explanation stands above the slots and doesn't scroll with them.
  root.querySelector('.body')!.before(note);
  screens.show({ id: 'saves', root, onKey(e) {
    if (e.code !== 'PageDown' && e.code !== 'PageUp') return false;
    document.activeElement?.closest('.place')?.querySelector('.rest')?.scrollBy({ top: e.code === 'PageDown' ? 120 : -120 });
    return true;
  }, first: () => row.querySelector<HTMLElement>(o.full ? (unread() ? '[data-deed=again]' : '[data-deed=wipe]') : '.main') });
}
