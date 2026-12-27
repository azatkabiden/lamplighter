import type { Sim } from '../../../core/api.ts';
import type { Difficulty, Profile, RunSpec } from '../../../core/types.ts';
import { copyTaken, makeSaveNotice, openEnded, openLevelMap, openNoSaves, openSaves, openSettings, openTitle, openWorldMap, cover, pictureBack } from '../index.ts';
import type { Card, MenuKit, SlotInfo, SlotNumber, Tab } from '../index.ts';
import type { Entered } from '../host.ts';

export interface Stage { kit: MenuKit; world(spec: Partial<RunSpec>, profile?: (p: Profile) => void): Sim; explore(s: Sim, rooms: number): void; /** Full bag and wagon of this many items. */ wagon(s: Sim, n: number): void }
export interface State { id: string; name: string; slots?: SlotInfo[]; enter?: Entered; run(x: Stage): unknown }

const HOUR = 3600, now = Date.now();
const card = (level: string, dusk: number, heroLevel: number, hours: number, o: Partial<Card> = {}): Card => ({ kind: level === 'camp' ? 'camp' : level.startsWith('floor') ? 'abyss' : 'campaign', level, difficulty: 'dusk', heroLevel, seconds: hours * HOUR, createdAt: 0, beacons: { dusk, night: 0, dark: 0 }, ...o });
const ok = (slot: SlotNumber, c: Card, ago: number, recovered = false): SlotInfo => ({ slot, state: 'ok', card: c, savedAt: now - ago * HOUR * 1000, recovered });
const empty = (slot: SlotNumber): SlotInfo => ({ slot, state: 'empty' });
const NONE = [empty(1), empty(2), empty(3)];
const early = card('1-2', 1, 4, 0.6), late = card('camp', 15, 31, 41.3, { beacons: { dusk: 15, night: 9, dark: 0 } }), deep = card('floor-37', 15, 60, 1312, { difficulty: 'dark', beacons: { dusk: 15, night: 15, dark: 15 } });
const FULL = [ok(1, early, 30), ok(2, late, 0), ok(3, deep, 24 * 400)];
const BAD: SlotInfo[] = [{ slot: 1, state: 'broken' }, { slot: 2, state: 'error', code: 'io', copy: { card: card('3-1', 6, 14, 9.2), savedAt: now - 5e7 } }, { slot: 3, state: 'future' }];

const press = (text: string): void => [...document.querySelectorAll<HTMLElement>('.screen button')].reverse().find((b) => b.textContent?.includes(text))?.click();
const beacons = (dusk: number, night = 0, dark = 0) => (p: Profile): void => { p.beacons = { dusk, night, dark }; if (dusk > 14) p.unlocked.push('difficulty:night'); if (night > 14) p.unlocked.push('difficulty:dark'); };
const world = (at: [number, number?, number?], difficulty: Difficulty = 'dusk', pin?: string) => (x: Stage): void => { openWorldMap(x.world({ kind: 'camp', level: 'camp', difficulty }, beacons(...at)), x.kit); if (pin) { const n = [...document.querySelectorAll<HTMLElement>('.pin')].find((b) => b.textContent === pin); n?.focus(); } };
const settings = (tab: Tab) => (x: Stage): void => openSettings(x.kit, tab);
const never = (): Promise<never> => new Promise(() => {});
const loading = (place: Parameters<typeof cover>[1]['place'], title: string, warm = false) => (x: Stage): Promise<void> => { void cover(x.kit, { place, title, warm }, (p) => { p(0.55); return never(); }); return new Promise((r) => setTimeout(r, 700)); };

export const states: State[] = [
  { id: 'title-first', name: 'Menu: first launch', slots: NONE, run: (x) => openTitle(x.kit) },
  { id: 'title-saved', name: 'Menu: has a save', slots: [ok(1, early, 3), empty(2), empty(3)], run: (x) => openTitle(x.kit) },
  { id: 'title-full', name: 'Menu: all slots taken', slots: FULL, run: (x) => openTitle(x.kit) },
  { id: 'title-broken', name: 'Menu: save is damaged', slots: [ok(1, early, 3), { slot: 2, state: 'broken' }, empty(3)], run: (x) => openTitle(x.kit) },
  { id: 'title-bad', name: 'Menu: none will open', slots: BAD, run: (x) => openTitle(x.kit) },
  { id: 'title-bye', name: 'Menu: quit in the browser', slots: NONE, async run(x) { await openTitle(x.kit); press('Quit'); } },
  { id: 'saves-empty', name: 'Saves: empty', slots: NONE, run: (x) => openSaves(x.kit) },
  { id: 'saves-mixed', name: 'Saves: taken, from a copy, empty', slots: [ok(1, late, 0), ok(2, early, 26, true), empty(3)], run: (x) => openSaves(x.kit) },
  { id: 'saves-full', name: 'Saves: no room for a new game', slots: FULL, run: (x) => openSaves(x.kit, { full: true }) },
  { id: 'saves-bad', name: 'Saves: corrupted, copy, newer than the game', slots: BAD, run: (x) => openSaves(x.kit) },
  { id: 'saves-unread', name: 'Saves: unreadable, no copy', slots: [{ slot: 1, state: 'error', code: 'io', copy: null }, empty(2), empty(3)], run: (x) => openSaves(x.kit) },
  { id: 'saves-delete', name: 'Saves: delete', slots: FULL, async run(x) { await openSaves(x.kit); press('Delete'); } },
  { id: 'saves-copy', name: 'Saves: take the copy', slots: BAD, async run(x) { await openSaves(x.kit); press('Use the copy'); } },
  { id: 'saves-busy', name: 'Saves: open in another window', slots: FULL, enter: 'busy', async run(x) { await openSaves(x.kit); press('Continue'); await new Promise((r) => setTimeout(r, 50)); } },
  ...(['picture', 'sound', 'game', 'ease', 'keys'] as const).map((t): State => ({ id: `settings-${t}`, name: `Settings: ${t}`, run: settings(t) })),
  { id: 'settings-twins', name: 'Settings: double key', run(x) { x.kit.options.bind('flash', 'KeyE'); x.kit.options.bind('potion', 'ShiftRight'); openSettings(x.kit, 'keys'); } },
  { id: 'settings-wait', name: 'Settings: waiting for a key', run(x) { openSettings(x.kit, 'keys'); press('Roll'); } },
  { id: 'settings-reset', name: 'Settings: reset', run(x) { openSettings(x.kit, 'keys'); press('As it was'); } },
  { id: 'world-early', name: 'World map: one beacon lit', run: world([1]) },
  { id: 'world-boss', name: 'World map: boss ahead, Power low', run: world([5]) },
  { id: 'world-done', name: 'World map: completed', run: world([8], 'dusk', '1-2') },
  { id: 'world-closed', name: 'World map: locked', run: world([4], 'dusk', '4-3') },
  { id: 'world-locked', name: 'World map: difficulty locked', run(x) { world([7])(x); press('Night'); } },
  { id: 'world-night', name: 'World map: Night', run: world([15, 4], 'night') },
  { id: 'world-last', name: 'World map: The Snuffer on Dusk', run: world([14]) },
  { id: 'world-all', name: 'World map: everything lit', run: world([15, 15, 15], 'dark') },
  { id: 'world-wagon', name: 'World map: wagon overflowing', run(x) { const s = x.world({ kind: 'camp', level: 'camp' }, beacons(3)); x.wagon(s, 27); openWorldMap(s, x.kit); } },
  { id: 'map-start', name: 'Level map: just entered', run(x) { const s = x.world({ level: '1-1' }); x.explore(s, 1); openLevelMap(s, x.kit); } },
  { id: 'map-half', name: 'Level map: halfway', run(x) { const s = x.world({ level: '1-2' }, beacons(1)); x.explore(s, 5); s.w.run.secrets = 1; openLevelMap(s, x.kit); } },
  { id: 'map-all', name: 'Level map: all revealed', run(x) { const s = x.world({ level: '2-3', difficulty: 'dark' }, beacons(15, 15)); x.explore(s, 99); openLevelMap(s, x.kit); } },
  { id: 'map-abyss', name: 'Abyss floor map', run(x) { const s = x.world({ kind: 'abyss', level: 'floor-7', difficulty: 'night', power: 68 }, beacons(15)); x.explore(s, 3); openLevelMap(s, x.kit); } },
  { id: 'load-forest', name: 'Loading: forest', run: loading('forest', 'Old Trail') },
  { id: 'load-swamp', name: 'Loading: marshes', run: loading('swamp', 'Sunken Chapel') },
  { id: 'load-mines', name: 'Loading: mines', run: loading('mines', 'Singing Vein') },
  { id: 'load-pass', name: 'Loading: pass', run: loading('pass', 'White Slope') },
  { id: 'load-city', name: 'Loading: city', run: loading('city', 'Clock Square', true) },
  { id: 'load-camp', name: 'Loading: camp', run: loading('camp', 'Camp', true) },
  { id: 'load-abyss', name: 'Loading: the Abyss', run: loading('abyss', 'The Abyss, floor 7') },
  { id: 'err-nosaves', name: 'Saves unavailable', run(x) { void openNoSaves(x.kit.screens, () => Promise.reject(new Error('io'))); } },
  { id: 'err-again', name: 'Saves unavailable: gone again', async run(x) { void openNoSaves(x.kit.screens, () => Promise.reject(new Error('io'))); for (let i = 0; i < 2; i++) { press('Try'); await new Promise((r) => setTimeout(r, 30)); } } },
  { id: 'err-ended', name: 'Run over: left', run(x) { void openEnded(x.kit.screens, { why: 'generator', over: 'left', run: { kind: 'campaign', level: '2-2', done: false } }); } },
  { id: 'err-ended-win', name: 'Run over: victory', run(x) { void openEnded(x.kit.screens, { why: 'version', over: 'win', run: { kind: 'campaign', level: '1-3', done: true } }); } },
  { id: 'err-ended-lost', name: 'Run over: death', run(x) { void openEnded(x.kit.screens, { why: 'content', over: 'lost', run: { kind: 'abyss', level: 'floor-12', done: false } }); } },
  { id: 'err-notices', name: 'Messages: spot, graphics, copy', run(x) { makeSaveNotice(x.kit.notices, '~/Library/Application Support/Fonarshik')({ failed: 'nospace' }); pictureBack(x.kit.notices); copyTaken(x.kit.notices, { savedAt: now - HOUR * 1000, lost: 125 }); } },
  { id: 'err-write', name: 'Messages: save failure over the menu', slots: FULL, async run(x) { await openTitle(x.kit); makeSaveNotice(x.kit.notices)({ failed: 'io' }); } },
];
