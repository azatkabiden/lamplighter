import { t } from '../../core/text.ts';
import type { Run } from '../../core/types.ts';
import { button, el, icons, panel, svg } from '../kit/index.ts';
import type { makeNotices, Screens } from '../kit/index.ts';
import { cardPlace, spent, when } from './words.ts';

type Notices = ReturnType<typeof makeNotices>;

/** Message with buttons. Promise: whether the main one was pressed. */
export function tell(screens: Screens, o: { id?: string; title: string; text: string; more?: string; yes?: string; no?: string }): Promise<boolean> {
  return new Promise((done) => {
    const id = o.id ?? 'message';
    let answer = false;
    const end = (v: boolean): void => { answer = v; screens.sound(v ? 'ui.accept' : 'ui.back'); screens.close(id); };
    const yes = o.yes ? button({ label: o.yes, kind: 'main', onPress: () => end(true) }) : null, no = button({ label: o.no ?? t('Got it'), kind: o.yes ? 'plain' : 'main', onPress: () => end(false) });
    const root = panel({ title: o.title, cls: 'menu small message', body: [el('div', 'sign', svg(icons.warn)), el('p', '', o.text), !!o.more && el('p', 'also', o.more)], foot: [no, yes] });
    root.setAttribute('role', 'alertdialog');
    screens.show({ id, root, first: () => yes ?? no, onClose: () => done(answer) });
  });
}

/**
 * findHost threw io: can't play without saves. The promise resolves when retry succeeds.
 *   const host = await findHost().catch(() => openNoSaves(screens, findHost));
 */
export function openNoSaves<T>(screens: Screens, retry: () => Promise<T>): Promise<T> {
  return new Promise((done) => {
    const text = el('p', '', t("The game can neither read its saves nor write new ones, so it won't start. Progress on disk is safe.")), more = el('p', 'also', t('Trying again usually helps. If not, close the game and launch it again.'));
    let tries = 0;
    const again = button({ label: t('Try again'), kind: 'main', icon: 'key', onPress: () => void (async () => {
      // The button isn't disabled but silent: selection stays on it.
      if (again.getAttribute('aria-busy')) return;
      again.setAttribute('aria-busy', 'true');
      again.set({ label: t('Looking for saves…') });
      try { const got = await retry(); screens.close('nosaves'); done(got); } catch {
        tries++;
        again.removeAttribute('aria-busy');
        again.set({ label: t('Try again') });
        screens.sound('ui.error');
        more.textContent = tries > 1 ? t("Still no connection. Close the game and launch it again: progress on disk won't be lost.") : t('No luck yet. Try again in a few seconds.');
      }
    })() });
    more.setAttribute('role', 'status');
    const root = panel({ title: t('Saves unavailable'), cls: 'menu small message', body: [el('div', 'sign', svg(icons.warn)), text, more], foot: [again] });
    root.setAttribute('role', 'alertdialog');
    screens.show({ id: 'nosaves', root, closable: false, first: () => again });
  });
}

/** For writer.onState: failure hangs until writing works again. folder: HostInfo.savesDir. */
export function makeSaveNotice(notices: Notices, folder = ''): (s: { failed: string | null }) => void {
  let bad: string | null = null;
  return ({ failed }) => {
    if (failed === bad) return;
    const was = bad;
    bad = failed;
    if (!failed) { if (was) notices.show({ id: 'save', icon: 'check', title: t('Saving works again'), text: t('Progress saved.'), time: 4 }); return; }
    const at = folder ? t` Folder: ${folder}` : '';
    if (failed === 'nospace') notices.show({ id: 'save', kind: 'error', title: t('The disk is full'), text: t`Your previous save is safe, the game goes on. Free up some space and saving will resume by itself.${at}`, time: 0 });
    else notices.show({ id: 'save', kind: 'error', title: t('Saving failed'), text: t`Your previous save is safe, the game goes on and retries every 10 s. Don't close it while this message is up.${at}`, time: 0 });
  };
}

/** HostInfo.recovered: shell brought the page back after a picture crash. */
export const pictureBack = (notices: Notices): void => notices.show({ id: 'picture', title: t('Graphics restarted'), text: t('The graphics card tripped. The game continues from the last save.'), time: 8 });
/** Opening.copy: fresh file didn't open, the game goes from a copy. lost: how many seconds of play are missing, null: unknown. */
export const copyTaken = (notices: Notices, copy: { savedAt: number; lost: number | null }): void => notices.show({
  id: 'copy', title: t('Loaded an earlier copy'), time: 12,
  text: t`The latest save wouldn't open. You're playing from a copy: ${when(copy.savedAt)}. ${copy.lost === null ? t('Everything after it is lost.') : copy.lost < 60 ? t('Less than a minute of play was lost.') : t`Play time lost: ${spent(copy.lost)}.`}`,
});

const WHY = { generator: t('The new version of the game builds this road differently'), version: t('The game was updated'), content: t('This version of the game lacks something from that run') };
/** loaded.ended: run can't be resumed. Call after conclude, camp is already under this window. */
export function openEnded(screens: Screens, ended: { why: keyof typeof WHY; over: 'win' | 'lost' | 'left'; run: Pick<Run, 'kind' | 'level' | 'done'> }): Promise<boolean> {
  const { run, over } = ended, abyss = run.kind === 'abyss';
  const fate = over === 'win' ? (abyss ? t('The descent counts: all finds are yours.') : run.kind === 'trial' ? t('The trial counts, the finds are yours.') : t('The beacon is lit, the win counts, the finds are yours.'))
    : over === 'lost' ? t`You were already out of attempts by then.${abyss ? t(' The losses from the descent stand.') : t(' You keep your XP, embers and items.')}`
    : t`You keep your XP, embers and items.${run.kind === 'campaign' ? t(" The beacon wasn't lit: you can start the level over.") : ''}`;
  return tell(screens, { id: 'ended', title: t('The run ended without you'), text: t`${WHY[ended.why] ?? WHY.version}, so you can't pick up where you left off: ${cardPlace(run)}.`, more: fate });
}
