import { language, t, type Lang } from '../../core/text.ts';
import { PANELS } from '../kit/index.ts';
import type { Look, Scheme } from '../kit/index.ts';
import type { Action, Bus, Controls, Gear, KeysPort, Store } from './host.ts';

/** All settings except keys. mode and assist are in the input section 'controls', others in their tab's section. */
export interface Values {
  lang: Lang;
  quality: 'auto' | 'low' | 'medium' | 'high'; fps: '60' | '120' | 'free'; fullscreen: boolean; blur: boolean; scale: number;
  all: number; music: number; combat: number; ambient: number; background: boolean;
  mode: 'hold' | 'press'; assist: boolean; shake: boolean; lessFlashes: boolean; numbers: boolean; hints: boolean; panels: number; less: boolean;
  outline: boolean; scheme: Scheme; bigText: boolean; calm: boolean; pace: number;
}
export type OptionId = keyof Values;
export type Tab = 'picture' | 'sound' | 'game' | 'ease' | 'keys';
export const TABS: { id: Tab; label: string }[] = [{ id: 'picture', label: t('Graphics') }, { id: 'sound', label: t('Sound') }, { id: 'game', label: t('Game') }, { id: 'ease', label: t('Comfort') }, { id: 'keys', label: t('Keys') }];

type Effect = 'quality' | 'fps' | 'fullscreen' | 'look' | 'sound' | 'background' | 'controls' | 'shake' | 'lessFlashes' | 'numbers' | 'hints' | 'outline' | 'pace' | 'lang';
interface Base { id: OptionId; tab: Tab; label: string; note?: string; effect: Effect }
export type OptionDef = Base & (
  | { kind: 'toggle'; value: boolean }
  | { kind: 'choice'; value: string; items: { id: string; label: string }[] }
  | { kind: 'slider'; value: number; min: number; max: number; step: number; /** Acts when the slider is released: else it runs from under the cursor. */ late?: boolean });

const volume = (id: OptionId, label: string): OptionDef => ({ id, tab: 'sound', label, effect: 'sound', kind: 'slider', value: 100, min: 0, max: 100, step: 5 });
/** New setting: a row here, a field in Values and an action in EFFECTS. */
export const OPTIONS: readonly OptionDef[] = [
  { id: 'quality', tab: 'picture', label: t('Quality'), note: t('Auto picks for you, it measures in the menu'), effect: 'quality', kind: 'choice', value: 'auto', items: [{ id: 'auto', label: t('Auto') }, { id: 'low', label: t('Low') }, { id: 'medium', label: t('Medium') }, { id: 'high', label: t('High') }] },
  { id: 'fps', tab: 'picture', label: t('Frame rate limit'), note: t('60: laptop runs half as hot, quieter fan'), effect: 'fps', kind: 'choice', value: '120', items: [{ id: '60', label: '60' }, { id: '120', label: '120' }, { id: 'free', label: t('No limit') }] },
  { id: 'fullscreen', tab: 'picture', label: t('Full screen'), effect: 'fullscreen', kind: 'toggle', value: false },
  { id: 'blur', tab: 'picture', label: t('Distance blur'), note: t('Not available on low quality'), effect: 'quality', kind: 'toggle', value: true },
  { id: 'scale', tab: 'picture', label: t('Interface scale'), effect: 'look', kind: 'slider', value: 100, min: 80, max: 140, step: 5, late: true },
  volume('all', t('Master')), volume('music', t('Music')), volume('combat', t('Combat')), volume('ambient', t('Ambience')),
  { id: 'background', tab: 'sound', label: t('Background sound'), note: t('Plays while another window is open'), effect: 'background', kind: 'toggle', value: false },
  // Both names are written in their own language.
  { id: 'lang', tab: 'game', label: t('Language'), note: t('The game saves and reloads'), effect: 'lang', kind: 'choice', value: language(), items: [{ id: 'en', label: 'English' }, { id: 'ru', label: 'Русский' }] },
  { id: 'mode', tab: 'game', label: t('Strike and shoot'), note: t('Press: first turns it on, second turns it off'), effect: 'controls', kind: 'choice', value: 'hold', items: [{ id: 'hold', label: t('Hold') }, { id: 'press', label: t('Press') }] },
  { id: 'assist', tab: 'game', label: t('Aim assist'), note: t('Strikes find a nearby enemy on their own'), effect: 'controls', kind: 'toggle', value: true },
  { id: 'shake', tab: 'game', label: t('Shake'), note: t('The camera shudders at heavy hits'), effect: 'shake', kind: 'toggle', value: true },
  { id: 'lessFlashes', tab: 'game', label: t('Fewer bright flashes'), effect: 'lessFlashes', kind: 'toggle', value: false },
  { id: 'numbers', tab: 'game', label: t('Damage numbers'), effect: 'numbers', kind: 'toggle', value: true },
  { id: 'hints', tab: 'game', label: t('Hints'), note: t('What to do and which key to press'), effect: 'hints', kind: 'toggle', value: true },
  { id: 'panels', tab: 'game', label: t('Panel visibility in combat'), note: t('Whatever changes stays bright for a few seconds'), effect: 'look', kind: 'slider', value: Math.round(PANELS * 100), min: 30, max: 100, step: 5 },
  { id: 'less', tab: 'game', label: t('Less interface'), note: t("Hides what isn't changing right now"), effect: 'look', kind: 'toggle', value: false },
  { id: 'outline', tab: 'ease', label: t('Outline enemies and danger zones'), effect: 'outline', kind: 'toggle', value: false },
  { id: 'scheme', tab: 'ease', label: t('Colors'), note: t('For those who have trouble telling colors apart'), effect: 'look', kind: 'choice', value: 'plain', items: [{ id: 'plain', label: t('Common') }, { id: 'red-green', label: t('Red and green') }, { id: 'blue-yellow', label: t('Blue and yellow') }] },
  { id: 'bigText', tab: 'ease', label: t('Large text'), effect: 'look', kind: 'toggle', value: false },
  { id: 'calm', tab: 'ease', label: t('Less motion'), effect: 'look', kind: 'toggle', value: false },
  { id: 'pace', tab: 'ease', label: t('Combat speed'), note: t('Same rewards and achievements'), effect: 'pace', kind: 'slider', value: 100, min: 80, max: 100, step: 5 },
];
const byId = new Map(OPTIONS.map((d) => [d.id, d]));
const sectionOf = (d: OptionDef): string => (d.effect === 'controls' ? 'controls' : d.tab);

/** By ear volume grows as a square: half slider sounds half. */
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
  lang: (g, v) => g.lang(v.lang),
};

/** Don't wait longer on quit: disk is silent. */
const PATIENCE = 2500;

/** Foreign, old or broken value: the default. */
function valid(d: OptionDef, v: unknown): string | number | boolean {
  if (d.kind === 'toggle') return typeof v === 'boolean' ? v : d.value;
  if (d.kind === 'choice') return d.items.some((it) => it.id === v) ? (v as string) : d.value;
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(d.max, Math.max(d.min, Math.round(v / d.step) * d.step)) : d.value;
}

/**
 * Settings: read the file, act and write.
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
    // Fields of a newer game stay.
    store.set(section, { ...(store.get(section) as object | undefined), ...Object.fromEntries(OPTIONS.filter((d) => sectionOf(d) === section).map((d) => [d.id, v[d.id]])) });
  }
  function run(effect: Effect, byHand: boolean): void {
    const done = EFFECTS[effect](gear, values, c);
    if (effect !== 'fullscreen' || !done) return;
    const want = values.fullscreen;
    // On start the browser won't allow fullscreen without a press. That's not the player's choice: the file keeps theirs.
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
    /** Put everything to work: after picture, sound and input exist. Without default fullscreen, so as not to kick out of it. */
    start(): void { for (const e of new Set(OPTIONS.map((d) => d.effect))) if (e !== 'fullscreen' || values.fullscreen) run(e, false); },
    /** World rebuilt: picture and camera need their settings anew. */
    renew(...effects: Effect[]): void { for (const e of effects) run(e, false); },
    set<K extends OptionId>(id: K, value: Values[K]): void {
      const d = byId.get(id)!, old = v[id];
      put(d, value);
      if (v[id] === old) return;
      write(sectionOf(d));
      run(d.effect, true);
      tell(id);
    },
    /** Screen changed past settings: the green window button, long Esc. */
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
    /** Write to disk. The menu itself calls before quit. */
    flush: (): Promise<void> => { let timer: ReturnType<typeof setTimeout>; return Promise.race([store.flush?.().catch(() => {}), new Promise<void>((r) => { timer = setTimeout(r, PATIENCE); })]).finally(() => clearTimeout(timer)); },
    /** Whether a key is free on an open screen: inventory, map and pause take theirs here too. */
    spare: (code: string): boolean => !(['bag', 'map', 'pause'] as const).some((a) => c.keys[a] === code),
    onChange(f: (id: OptionId | 'keys') => void): () => void { listeners.add(f); return () => listeners.delete(f); },
    /** Fullscreen didn't turn on. */
    onRefused(f: () => void): void { refused = f; },
  };
}
export type Options = ReturnType<typeof makeOptions>;
