import type { Command } from '../../../core/commands.ts';
import type { RunSpec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { hudCss } from '../../hud/index.ts';
import { makeNotices, makeScreens, mount, relabel } from '../../kit/index.ts';
import type { Scheme } from '../../kit/index.ts';
import { makeMeta, metaCss } from '../index.ts';
import { freeDecor } from '../needs.ts';
import type { TrialsDay } from '../needs.ts';
import { states } from './states.ts';
import type { Tools } from './states.ts';

/** Note samples from STORY until T86 adds its own. */
const NOTES: Record<string, string> = {
  '1-1.1': '“Out of oil. The forest is visible without it, for now. — I.”', '1-1.2': "“The trail is there. The cart isn't. Zahar”", '1-2.1': '“The mushrooms outshine the beacon. Rude.”', '1-3.2': '“Lit six fires. Nobody came to look. — I.”', '2-1.1': '“The boardwalk holds one. Or two thin ones.”',
};

/** ?state=book-foes&scale=1.4&big&scheme=red-green&calm&bare. __ui.refuse: commands silent, as stubs now. */
export function start(t: Tools): void {
  const q = new URLSearchParams(location.search), id = q.get('state') ?? 'book-foes', state = states.find((x) => x.id === id) ?? states[0];
  for (const [k, v] of Object.entries(NOTES)) data.text[`note.${k}`] ??= v;
  const ui = mount([hudCss, metaCss]), log: string[] = [], sent: Command[] = [];
  ui.look({ scale: Number(q.get('scale') ?? 1), bigText: q.has('big'), scheme: (q.get('scheme') ?? 'plain') as Scheme, calm: q.has('calm') });
  const screens = makeScreens(ui.root, { sound: (n) => log.push(n) }), notices = makeNotices(ui.root);
  const spec: RunSpec = { kind: 'camp', level: 'camp', difficulty: 'dusk', power: 20, seed: 5, conditions: [], ...state.spec };
  const p = t.starter(t.newProfile());
  p.beacons.dusk = 1;
  const s = t.createSim(spec, p, { listeners: [] }), out = { refuse: q.has('refuse'), /** The test's own game instead of pretend. */ play: null as ((c: Command) => void) | null, keys: { KeyQ: 'Q', KeyE: 'E', Escape: 'Esc' } as Record<string, string> };
  Object.assign(p, { beacons: { dusk: 0, night: 0, dark: 0 }, unlocked: [], decor: [], artifacts: [], lenses: ['plain'], seenItems: [] });
  /** Briefly what T84, T88 and T89 will do. */
  const pretend = (c: Command): void => {
    const day = s.w.mod.trials as unknown as TrialsDay, run = (s.w.mod as { abyss?: { rest: boolean } }).abyss;
    if (c.type === 'decor') { const free = freeDecor(p); p.decor.push(c.id); if (free) Object.assign(p.parts, { meta: { free: free - 1 } }); else p.embers -= data.decor[c.id].price; }
    if (c.type === 'trialPick') { p.bag.push(day.choice[c.index]); day.chest = day.chestDay === day.day ? 'taken' : 'closed'; day.choice = []; }
    if (c.type === 'abyssChoice' && run) run.rest = false;
    if (c.type === 'trialStart' || c.type === 'abyssStart') screens.closeAll();
  };
  const meta = makeMeta({ host: { key: (code) => out.keys[code] ?? code, send(c) { sent.push(c); if (out.play) out.play(c); else if (!out.refuse) pretend(c); } }, screens, notices });
  meta.world(s);
  state.set({ t, s, p, meta });

  if (!q.has('bare')) {
    const pick = document.createElement('select');
    pick.id = 'pick';
    for (const x of states) pick.add(new Option(x.name, x.id, false, x.id === id));
    pick.onchange = () => { q.set('state', pick.value); location.search = q.toString(); };
    document.body.append(pick);
  }
  (window as unknown as { __ui: unknown }).__ui = { log, sent, relabel, screens, s, p, meta, out, look: ui.look, bossLevel: (id: string) => data.levels[data.bosses[id].level].number, makeSim: (): typeof s => t.createSim(spec, p, { listeners: [] }) };
  void ui.ready.then(() => requestAnimationFrame(() => setTimeout(() => { (window as { __ready?: boolean }).__ready = true; }, 0)));
}
