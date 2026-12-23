import type { Run } from '../../core/types.ts';
import { button, el, icons, panel, svg } from '../kit/index.ts';
import type { makeNotices, Screens } from '../kit/index.ts';
import { cardPlace, spent, when } from './words.ts';

type Notices = ReturnType<typeof makeNotices>;

/** Сообщение с кнопками. Обещание: нажата ли главная. */
export function tell(screens: Screens, o: { id?: string; title: string; text: string; more?: string; yes?: string; no?: string }): Promise<boolean> {
  return new Promise((done) => {
    const id = o.id ?? 'message';
    let answer = false;
    const end = (v: boolean): void => { answer = v; screens.sound(v ? 'ui.accept' : 'ui.back'); screens.close(id); };
    const yes = o.yes ? button({ label: o.yes, kind: 'main', onPress: () => end(true) }) : null, no = button({ label: o.no ?? 'Понятно', kind: o.yes ? 'plain' : 'main', onPress: () => end(false) });
    const root = panel({ title: o.title, cls: 'menu small message', body: [el('div', 'sign', svg(icons.warn)), el('p', '', o.text), !!o.more && el('p', 'also', o.more)], foot: [no, yes] });
    root.setAttribute('role', 'alertdialog');
    screens.show({ id, root, first: () => yes ?? no, onClose: () => done(answer) });
  });
}

/**
 * findHost бросил io: играть без сохранений нельзя. Обещание исполнится, когда retry удастся.
 *   const host = await findHost().catch(() => openNoSaves(screens, findHost));
 */
export function openNoSaves<T>(screens: Screens, retry: () => Promise<T>): Promise<T> {
  return new Promise((done) => {
    const text = el('p', '', 'Игра не может ни прочитать сохранения, ни записать новые, поэтому не начинается. Прогресс на диске цел.'), more = el('p', 'also', 'Обычно помогает повтор. Если нет, закрой игру и запусти снова.');
    let tries = 0;
    const again = button({ label: 'Попробовать снова', kind: 'main', icon: 'key', onPress: () => void (async () => {
      // Кнопка не гаснет, а молчит: выбор остаётся на ней.
      if (again.getAttribute('aria-busy')) return;
      again.setAttribute('aria-busy', 'true');
      again.set({ label: 'Ищу сохранения…' });
      try { const got = await retry(); screens.close('nosaves'); done(got); } catch {
        tries++;
        again.removeAttribute('aria-busy');
        again.set({ label: 'Попробовать снова' });
        screens.sound('ui.error');
        more.textContent = tries > 1 ? 'Связи всё ещё нет. Закрой игру и запусти её снова: прогресс на диске не пропадёт.' : 'Пока не вышло. Попробуй ещё раз через несколько секунд.';
      }
    })() });
    more.setAttribute('role', 'status');
    const root = panel({ title: 'Сохранения недоступны', cls: 'menu small message', body: [el('div', 'sign', svg(icons.warn)), text, more], foot: [again] });
    root.setAttribute('role', 'alertdialog');
    screens.show({ id: 'nosaves', root, closable: false, first: () => again });
  });
}

/** Для writer.onState: сбой висит, пока запись не пойдёт снова. folder: HostInfo.savesDir. */
export function makeSaveNotice(notices: Notices, folder = ''): (s: { failed: string | null }) => void {
  let bad: string | null = null;
  return ({ failed }) => {
    if (failed === bad) return;
    const was = bad;
    bad = failed;
    if (!failed) { if (was) notices.show({ id: 'save', icon: 'check', title: 'Запись снова идёт', text: 'Прогресс сохранён.', time: 4 }); return; }
    const at = folder ? ` Папка: ${folder}` : '';
    if (failed === 'nospace') notices.show({ id: 'save', kind: 'error', title: 'На диске нет места', text: `Прежнее сохранение цело, игра идёт дальше. Освободи место, запись повторится сама.${at}`, time: 0 });
    else notices.show({ id: 'save', kind: 'error', title: 'Запись не удалась', text: `Прежнее сохранение цело, игра идёт дальше и пробует снова каждые 10 с. Не закрывай её, пока это сообщение висит.${at}`, time: 0 });
  };
}

/** HostInfo.recovered: оболочка подняла страницу после падения картинки. */
export const pictureBack = (notices: Notices): void => notices.show({ id: 'picture', title: 'Картинка перезапущена', text: 'Видеокарта сбилась. Игра продолжается с последнего сохранения.', time: 8 });
/** Opening.copy: свежий файл не открылся, игра идёт с копии. lost: сколько секунд игры в ней нет, null: неизвестно. */
export const copyTaken = (notices: Notices, copy: { savedAt: number; lost: number | null }): void => notices.show({
  id: 'copy', title: 'Взята прежняя копия', time: 12,
  text: `Свежее сохранение не открылось. Игра идёт с копии: ${when(copy.savedAt)}. ${copy.lost === null ? 'Всё, что было после неё, пропало.' : copy.lost < 60 ? 'Пропало меньше минуты игры.' : `Пропало игры: ${spent(copy.lost)}.`}`,
});

const WHY = { generator: 'Новая версия игры строит эту дорогу иначе', version: 'Игра обновилась', content: 'В этой версии игры нет чего-то из той вылазки' };
/** loaded.ended: вылазку нельзя продолжить. Зови после conclude, под этим окном уже лагерь. */
export function openEnded(screens: Screens, ended: { why: keyof typeof WHY; over: 'win' | 'lost' | 'left'; run: Pick<Run, 'kind' | 'level' | 'done'> }): Promise<boolean> {
  const { run, over } = ended, abyss = run.kind === 'abyss';
  const fate = over === 'win' ? (abyss ? 'Спуск засчитан: всё найденное твоё.' : run.kind === 'trial' ? 'Испытание засчитано, находки у тебя.' : 'Маяк горит, победа засчитана, находки у тебя.')
    : over === 'lost' ? `Попытки к тому времени уже кончились.${abyss ? ' Потери спуска остались в силе.' : ' Опыт, угольки и вещи у тебя.'}`
    : `Опыт, угольки и вещи у тебя.${run.kind === 'campaign' ? ' Маяк не загорелся: уровень можно начать заново.' : ''}`;
  return tell(screens, { id: 'ended', title: 'Вылазка закончилась без тебя', text: `${WHY[ended.why] ?? WHY.version}, и продолжить с того же места нельзя: ${cardPlace(run)}.`, more: fate });
}
