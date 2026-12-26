import { PANELS } from '../kit/index.ts';
import type { Look, Scheme } from '../kit/index.ts';
import type { Action, Bus, Controls, Gear, KeysPort, Store } from './host.ts';

/** Все настройки, кроме клавиш. mode и assist лежат в разделе ввода 'controls', остальные в разделе своей вкладки. */
export interface Values {
  quality: 'auto' | 'low' | 'medium' | 'high'; fps: '60' | '120' | 'free'; fullscreen: boolean; blur: boolean; scale: number;
  all: number; music: number; combat: number; ambient: number; background: boolean;
  mode: 'hold' | 'press'; assist: boolean; shake: boolean; lessFlashes: boolean; numbers: boolean; hints: boolean; panels: number; less: boolean;
  outline: boolean; scheme: Scheme; bigText: boolean; calm: boolean; pace: number;
}
export type OptionId = keyof Values;
export type Tab = 'picture' | 'sound' | 'game' | 'ease' | 'keys';
export const TABS: { id: Tab; label: string }[] = [{ id: 'picture', label: 'Картинка' }, { id: 'sound', label: 'Звук' }, { id: 'game', label: 'Игра' }, { id: 'ease', label: 'Удобство' }, { id: 'keys', label: 'Клавиши' }];

type Effect = 'quality' | 'fps' | 'fullscreen' | 'look' | 'sound' | 'background' | 'controls' | 'shake' | 'lessFlashes' | 'numbers' | 'hints' | 'outline' | 'pace';
interface Base { id: OptionId; tab: Tab; label: string; note?: string; effect: Effect }
export type OptionDef = Base & (
  | { kind: 'toggle'; value: boolean }
  | { kind: 'choice'; value: string; items: { id: string; label: string }[] }
  | { kind: 'slider'; value: number; min: number; max: number; step: number; /** Действует, когда ползунок отпущен: иначе он уезжает из-под курсора. */ late?: boolean });

const volume = (id: OptionId, label: string): OptionDef => ({ id, tab: 'sound', label, effect: 'sound', kind: 'slider', value: 100, min: 0, max: 100, step: 5 });
/** Новая настройка: строка здесь, поле в Values и дело в EFFECTS. */
export const OPTIONS: readonly OptionDef[] = [
  { id: 'quality', tab: 'picture', label: 'Качество', note: 'Авто подбирает само, замер идёт в меню', effect: 'quality', kind: 'choice', value: 'auto', items: [{ id: 'auto', label: 'Авто' }, { id: 'low', label: 'Низкое' }, { id: 'medium', label: 'Среднее' }, { id: 'high', label: 'Высокое' }] },
  { id: 'fps', tab: 'picture', label: 'Предел кадров', note: '60: ноутбук греется вдвое меньше, тише вентилятор', effect: 'fps', kind: 'choice', value: '120', items: [{ id: '60', label: '60' }, { id: '120', label: '120' }, { id: 'free', label: 'Без предела' }] },
  { id: 'fullscreen', tab: 'picture', label: 'Полный экран', effect: 'fullscreen', kind: 'toggle', value: false },
  { id: 'blur', tab: 'picture', label: 'Размытие вдали', note: 'На низком качестве его нет', effect: 'quality', kind: 'toggle', value: true },
  { id: 'scale', tab: 'picture', label: 'Масштаб интерфейса', effect: 'look', kind: 'slider', value: 100, min: 80, max: 140, step: 5, late: true },
  volume('all', 'Общий'), volume('music', 'Музыка'), volume('combat', 'Бой'), volume('ambient', 'Окружение'),
  { id: 'background', tab: 'sound', label: 'Звук в фоне', note: 'Играет, когда открыто другое окно', effect: 'background', kind: 'toggle', value: false },
  { id: 'mode', tab: 'game', label: 'Удар и выстрел', note: 'Нажатие: первое включает, второе выключает', effect: 'controls', kind: 'choice', value: 'hold', items: [{ id: 'hold', label: 'Удержание' }, { id: 'press', label: 'Нажатие' }] },
  { id: 'assist', tab: 'game', label: 'Доводка удара', note: 'Удар сам находит врага рядом', effect: 'controls', kind: 'toggle', value: true },
  { id: 'shake', tab: 'game', label: 'Тряска', note: 'Камера вздрагивает от тяжёлых ударов', effect: 'shake', kind: 'toggle', value: true },
  { id: 'lessFlashes', tab: 'game', label: 'Меньше ярких вспышек', effect: 'lessFlashes', kind: 'toggle', value: false },
  { id: 'numbers', tab: 'game', label: 'Числа урона', effect: 'numbers', kind: 'toggle', value: true },
  { id: 'hints', tab: 'game', label: 'Подсказки', note: 'Что делать и какой клавишей', effect: 'hints', kind: 'toggle', value: true },
  { id: 'panels', tab: 'game', label: 'Заметность панелей в бою', note: 'То, что изменилось, пару секунд всегда яркое', effect: 'look', kind: 'slider', value: Math.round(PANELS * 100), min: 30, max: 100, step: 5 },
  { id: 'less', tab: 'game', label: 'Меньше интерфейса', note: 'Прячет то, что сейчас не меняется', effect: 'look', kind: 'toggle', value: false },
  { id: 'outline', tab: 'ease', label: 'Контур врагов и опасных зон', effect: 'outline', kind: 'toggle', value: false },
  { id: 'scheme', tab: 'ease', label: 'Цвета', note: 'Для тех, кто плохо различает цвета', effect: 'look', kind: 'choice', value: 'plain', items: [{ id: 'plain', label: 'Обычные' }, { id: 'red-green', label: 'Красный и зелёный' }, { id: 'blue-yellow', label: 'Синий и жёлтый' }] },
  { id: 'bigText', tab: 'ease', label: 'Крупный текст', effect: 'look', kind: 'toggle', value: false },
  { id: 'calm', tab: 'ease', label: 'Меньше движения', effect: 'look', kind: 'toggle', value: false },
  { id: 'pace', tab: 'ease', label: 'Скорость боя', note: 'Награды и достижения те же', effect: 'pace', kind: 'slider', value: 100, min: 80, max: 100, step: 5 },
];
const byId = new Map(OPTIONS.map((d) => [d.id, d]));
const sectionOf = (d: OptionDef): string => (d.effect === 'controls' ? 'controls' : d.tab);

/** На слух громкость растёт квадратом: половина ползунка звучит вполовину. */
const gain = (v: number): number => (v / 100) ** 2;
const EFFECTS: Record<Effect, (g: Gear, v: Values, c: Controls) => void | Promise<boolean>> = {
  quality: (g, v) => g.quality(v.quality, v.blur),
  fps: (g, v) => g.fps(v.fps === 'free' ? 0 : v.fps === '60' ? 60 : 120),
  fullscreen: (g, v) => g.fullscreen(v.fullscreen),
  look: (g, v) => g.look({ scale: v.scale / 100, bigText: v.bigText, scheme: v.scheme, calm: v.calm, less: v.less, panels: v.panels / 100 } satisfies Look),
  sound(g, v) { const own: Record<Bus, number> = { music: v.music, combat: v.combat, ambient: v.ambient, ui: 100, voices: 100 }; for (const bus in own) g.volume(bus as Bus, gain(v.all) * gain(own[bus as Bus])); },
  background: (g, v) => g.background(v.background),
  controls: (g, _v, c) => g.controls(c),
  shake: (g, v) => g.shake(v.shake),
  lessFlashes: (g, v) => g.lessFlashes(v.lessFlashes),
  numbers: (g, v) => g.numbers(v.numbers),
  hints: (g, v) => g.hints(v.hints),
  outline: (g, v) => g.outline(v.outline),
  pace: (g, v) => g.pace(v.pace / 100),
};

/** Дольше при выходе не ждём: диск молчит. */
const PATIENCE = 2500;

/** Чужое, старое или битое значение: обычное. */
function valid(d: OptionDef, v: unknown): string | number | boolean {
  if (d.kind === 'toggle') return typeof v === 'boolean' ? v : d.value;
  if (d.kind === 'choice') return d.items.some((it) => it.id === v) ? (v as string) : d.value;
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(d.max, Math.max(d.min, Math.round(v / d.step) * d.step)) : d.value;
}

/**
 * Настройки: читают файл, действуют и записывают.
 *   const options = makeOptions(await loadSettings(host), gear, keys); options.start();
 */
export function makeOptions(store: Store, gear: Gear, keys: KeysPort) {
  const v = {} as Record<OptionId, unknown>, listeners = new Set<(id: OptionId | 'keys') => void>();
  let c = keys.read(store.get('controls')), refused: () => void = () => {};
  for (const d of OPTIONS) v[d.id] = valid(d, d.effect === 'controls' ? c[d.id as 'mode' | 'assist'] : (store.get(d.tab) as Record<string, unknown> | null | undefined)?.[d.id]);
  const values = v as unknown as Values;

  const tell = (id: OptionId | 'keys'): void => { for (const f of listeners) f(id); };
  function write(section: string): void {
    if (section === 'controls') { store.set('controls', c); return; }
    // Поля более новой игры остаются.
    store.set(section, { ...(store.get(section) as object | undefined), ...Object.fromEntries(OPTIONS.filter((d) => sectionOf(d) === section).map((d) => [d.id, v[d.id]])) });
  }
  function run(effect: Effect, byHand: boolean): void {
    const done = EFFECTS[effect](gear, values, c);
    if (effect !== 'fullscreen' || !done) return;
    const want = values.fullscreen;
    // При запуске браузер без нажатия на весь экран не пустит. Это не выбор игрока: в файле остаётся его.
    void done.catch(() => !want).then((on) => { if (on === want || values.fullscreen !== want) return; v.fullscreen = on; if (byHand) { write('picture'); refused(); } tell('fullscreen'); });
  }
  function put(d: OptionDef, value: unknown): void {
    v[d.id] = valid(d, value);
    if (d.effect === 'controls') c = { ...c, [d.id]: v[d.id] };
  }
  return {
    values: values as Readonly<Values>,
    get controls(): Readonly<Controls> { return c; },
    keys,
    /** Всё в дело: после того, как есть картинка, звук и ввод. Без полного экрана по умолчанию, чтобы не выкинуть из него. */
    start(): void { for (const e of new Set(OPTIONS.map((d) => d.effect))) if (e !== 'fullscreen' || values.fullscreen) run(e, false); },
    /** Мир пересобран: картинке и камере нужны их настройки заново. */
    renew(...effects: Effect[]): void { for (const e of effects) run(e, false); },
    set<K extends OptionId>(id: K, value: Values[K]): void {
      const d = byId.get(id)!, old = v[id];
      put(d, value);
      if (v[id] === old) return;
      write(sectionOf(d));
      run(d.effect, true);
      tell(id);
    },
    /** Экран сменили мимо настроек: зелёная кнопка окна, долгий Esc. */
    fullscreenIs(on: boolean): void { if (on === values.fullscreen) return; v.fullscreen = on; write('picture'); tell('fullscreen'); },
    bind(action: Action, code: string): void { c = { ...c, keys: { ...c.keys, [action]: code } }; write('controls'); run('controls', true); tell('keys'); },
    reset(tab: Tab): void {
      if (tab === 'keys') { c = { ...c, keys: keys.read(null).keys }; write('controls'); run('controls', true); tell('keys'); return; }
      const list = OPTIONS.filter((d) => d.tab === tab), before = new Map(list.map((d) => [d, v[d.id]]));
      for (const d of list) put(d, d.value);
      const changed = list.filter((d) => before.get(d) !== v[d.id]);
      for (const s of new Set(changed.map(sectionOf))) write(s);
      for (const e of new Set(changed.map((d) => d.effect))) run(e, true);
      if (changed[0]) tell(changed[0].id);
    },
    /** Дописать на диск. Перед выходом зовёт само меню. */
    flush: (): Promise<void> => { let timer: ReturnType<typeof setTimeout>; return Promise.race([store.flush?.().catch(() => {}), new Promise<void>((r) => { timer = setTimeout(r, PATIENCE); })]).finally(() => clearTimeout(timer)); },
    /** Свободна ли клавиша на открытом экране: инвентарь, карта и пауза забирают свои и здесь. */
    spare: (code: string): boolean => !(['bag', 'map', 'pause'] as const).some((a) => c.keys[a] === code),
    onChange(f: (id: OptionId | 'keys') => void): () => void { listeners.add(f); return () => listeners.delete(f); },
    /** Полный экран не включился. */
    onRefused(f: () => void): void { refused = f; },
  };
}
export type Options = ReturnType<typeof makeOptions>;
