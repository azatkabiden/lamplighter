import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { data } from '../../data/index.ts';
import type { Key, TalkView } from '../../ui/talk/index.ts';
import { artKey, BASICS, makeHints } from './hints.ts';
import type { Hints } from './hints.ts';
import { add, partOf } from './part.ts';
import type { StoryPart } from './part.ts';
import { chat, known, news, pick } from './people.ts';
import { makeQueue } from './queue.ts';
import type { Talk } from './queue.ts';
import { fill, isWho, keysOf, nameOf, PEOPLE, textOf } from './texts.ts';
import type { Who } from './texts.ts';

export type { StoryPart } from './part.ts';
export type { Who } from './texts.ts';

export interface StoryOptions {
  /** (key) => input.label(input.controls.keys[key]). */
  label(key: Key): string;
  /** Villager's business: open the forge, shop, trials. */
  deed?(who: Who): void;
  /** Voice melody: (who) => music.speak(VOICE[who]). The screen itself plays the line click. */
  voice?(who: Who): void;
  /** 0…1 for picking a line. */
  random?(): number;
}
/** Villager names in src/audio/music. */
export const VOICE = { zahar: 'zahar', galka: 'galka', mint: 'mint', spark: 'spark', tikhon: 'tikhon', ignat: 'ignat' } as const;

/** How long we wait for the combat screen to show "unlocked" on top. After that we look at the screen itself. */
const SETTLE = 0.3;
const LOUD_TTL = 4, NOTE_TTL = 180;
/** The rescued one starts after this many seconds of silence. SEEN: the corner line has already been noticed, s. */
const CALM = 1.5, SEEN = 0.8;

/**
 * Hints, lines, notes.
 *   const ui = mount([hudCss, talkCss, …]);
 *   const story = makeStory(makeTalk(ui.root, { host: hudHost, screens }), { label: hudHost.label, deed: (who) => …open the business, voice: (who) => music.speak(VOICE[who]) });
 *   listeners: [(e) => { hud.event(e); story.event(e); }] on world creation, hud.world(s) and story.world(s) after it and on every new place,
 *   every frame after the camera and hud.update(dt): story.update(dt, screens.top?.id).
 * "Hints" setting: gear.hints = story.hints. Layout change: hud.relabel() is enough. Loading: menu.line = story.line.
 * T42, T55: docs/STORY.md promises a full flash at the bushes in 1-1, the world does not fill it, and the hint waits for charge.
 * Ignat says "Is the post free?" in the credits. Credits skipped: the game sends say { who: 'ignat', id: 'rescue' }, and Ignat says it in camp.
 * Shop and forge: items.open(id, { talk: story.remark(who) }). Villager at hand: event say { who, id: 'talk' } or story.talk(who).
 */
export function makeStory(view: TalkView, o: StoryOptions) {
  const rnd = o.random ?? Math.random;
  let s: Sim | null = null, part: StoryPart | null = null, hints: Hints | null = null, on = true, again = false, tick = -1, shownHint = '', shownLine = '', lineAt = 0, calm = Infinity;
  /** Last thing said in passing: not repeated twice in a row. Not saved to progress. */
  const lately = new Map<Who, string>();
  // The book takes notes from data.text. T86 texts are left alone.
  for (const k of keysOf('note.')) data.text[k] ??= textOf(k);

  const queue = makeQueue((t) => {
    if (!part) return;
    part.owed = part.owed.filter((k) => k !== t.id);
    // Own list: words about failure do not push out ordinary ones.
    if (t.key) { part.sad = false; part.last.fail = [...(part.last.fail ?? []), t.key].slice(-6); } else add(t.kind === 'note' ? part.read : part.said, t.kind === 'note' ? t.id.slice(5) : t.id);
  });
  const say = (id: string, who: string, line: string, weight: number, ttl: number, more: Partial<Talk> = {}): void => { if (line) queue.add({ id, who, kind: 'say', lines: [line], weight, ttl, ...more }); };

  function paint(): void {
    const h = on && !queue.now ? hints?.now ?? null : null, art = h?.id === 'artifact' ? artKey(s!) : '', to = h?.id === 'use' && h.spot.on === 'prop' ? s!.prop(h.spot.id)?.def ?? '' : '', hintKey = h ? `${h.id}:${h.done}:${art}${to}` : '';
    if (h) view.aim(h.spot);
    if (hintKey !== shownHint) {
      shownHint = hintKey;
      view.hint(h && { id: h.id, done: h.done, parts: fill((textOf(`to.${to.replace(/\.\d$/, '')}`) || textOf(h.id.startsWith('to.') ? h.id : `hint.${h.id}`)).replace('{art}', `{${art}}`), o.label) });
    }
    const n = queue.now, line = n ? `${n.talk.id}:${n.at}` : '';
    if (line === shownLine) return;
    shownLine = line;
    lineAt = s!.w.time;
    view.line(n && { who: n.talk.who, name: n.talk.kind === 'note' ? t('Note') : nameOf(n.talk.who), note: n.talk.kind === 'note', text: n.talk.lines[n.at], skip: () => o.label('use') });
    if (n && n.at === 0 && isWho(n.talk.who)) o.voice?.(n.talk.who);
  }

  /** The rescued one's word: waits as long as needed and survives quitting. */
  function owe(key: string): void {
    const who = key.split('.').at(-1)!;
    if (!isWho(who) || !textOf(key)) { part!.owed = part!.owed.filter((k) => k !== key); return; }
    add(part!.owed, key);
    say(key, who, textOf(key), 80, Infinity, { calm: CALM });
  }
  /** At the fire: villager news, then the word about failure. */
  function arrive(): void {
    const p = s!.w.profile, m = part!;
    news(p, m).forEach((n, i) => say(n.id, n.who, n.text, 50 - i, 90));
    if (!m.sad) return;
    const all = known(p), who = all[Math.floor(rnd() * all.length)], key = who && pick(p, m, who, rnd, true);
    if (!key) return;
    say('fail', who, textOf(key), 60, 30, { key });
  }
  /** A line in passing. */
  function aside(who: Who): string {
    const p = s!.w.profile, last = lately.get(who);
    let key = pick(p, part!, who, rnd);
    if (key === last) key = pick(p, { ...part!, last: { ...part!.last, [who]: [...(part!.last[who] ?? []), key] } }, who, rnd);
    lately.set(who, key);
    return textOf(key);
  }

  function reset(): void {
    if (!part || !s) return;
    part.done = [];
    part.shown = {};
    hints = makeHints(s, part);
  }

  return {
    world(next: Sim): void {
      s = next;
      part = partOf(s.w.profile, BASICS);
      hints = makeHints(s, part);
      if (again) { again = false; reset(); }
      queue.clear();
      tick = -1;
      view.close();
      calm = Infinity;
      const home = s.w.run.kind === 'camp';
      // "Quiet. Are they gone?" is out of place at the fire. "Is the post free?" comes right from there.
      if (home) part.owed = part.owed.filter((k) => !k.startsWith('say.rescue.') || k === 'say.rescue.ignat');
      [...part.owed].forEach(owe);
      if (home) arrive();
      paint();
    },
    event(e: GameEvent): void {
      if (!s || !part) return;
      hints!.event(e);
      switch (e.type) {
        // Someone spoke on their own: 'rescue', 'snuffer.end'. 'talk' asks for a conversation.
        case 'say': {
          if (e.id === 'talk') { if (isWho(e.who)) this.talk(e.who); break; }
          const key = `say.${e.id}.${e.who}`;
          if (isWho(e.who)) owe(key); else say(key, e.who, textOf(key), 100, LOUD_TTL, { loud: true });
          break;
        }
        case 'bossStart': {
          const who = s.abyss.shadow(e.def) ? 'shadow' : e.def;
          if (!e.again) say(`boss.${who}`, who, textOf(`boss.${who}`), 100, LOUD_TTL, { loud: true });
          break;
        }
        case 'pickup': if (e.kind === 'note') queue.add({ id: `note.${e.ref}`, who: 'note', kind: 'note', lines: [textOf(`note.${e.ref}`)].filter(Boolean), weight: 70, ttl: NOTE_TTL }); break;
        case 'unlock': case 'levelUp': case 'achievement': case 'lit': case 'secret': case 'rest': queue.hold(SETTLE); break;
        // the boss is still saying goodbye: words wait for the beacon
        case 'beacon': queue.hold(e.wait + SETTLE); break;
        case 'runOver': {
          part.sad = e.result !== 'win';
          // Beacon not lit: the rescue must be done again, and the word will sound then.
          if (part.sad) { const { owed } = part; queue.drop((t) => owed.includes(t.id)); part.owed = []; }
          break;
        }
      }
    },
    /** Every frame, dt real, s. The world stands: all waits. top: id of the top screen, screens.top?.id. */
    update(dt: number, top = ''): void {
      if (!s) return;
      hints!.screen(top);
      const { w } = s;
      if (w.tick !== tick) {
        tick = w.tick;
        const h = w.hero, down = s.hero.actor().hp <= 0 || w.run.over !== '', fight = s.hero.inCombat();
        calm = fight ? 0 : calm + dt;
        if (down) queue.hush();
        // A screen is open: the line and hint under it wait.
        else if (!top) {
          // E with no item at hand: next.
          if (queue.now && !h.useProp && h.buffered.use > lineAt + 0.2 && h.buffered.use >= w.time - 0.05) { lineAt = w.time; queue.skip(); }
          // A hint just appeared or is praising: the line lets it finish.
          if (on && hints!.busy) queue.hold(dt * 2);
          // The big message on top is read first, the line returns after it.
          queue.step(dt, fight || view.big(), calm);
        }
        // Out of combat a line is already waiting: a new hint would flash before it.
        if (!top || down) hints!.step(dt, !on || down || !!queue.now || (!fight && queue.size > 0 && !hints!.now));
      }
      paint();
      view.frame(s);
    },
    /** Talk with a villager. The business right away as a button. */
    talk(who: Who): void {
      if (!s || !part || !s.w.profile.unlocked.includes(`person:${who}`)) return;
      // They are saying this phrase in the corner right now: the window will show the next one.
      if (queue.now?.talk.who === who && s.w.time - lineAt > SEEN) queue.skip();
      const { name, trade, deed, needs } = PEOPLE[who], { lines, seen } = chat(s.w.profile, part, who, rnd), told = part.said;
      o.voice?.(who);
      view.talk({ who, name, trade, lines, deed: o.deed && s.campaign.unlocked(needs) ? { label: deed, run: () => o.deed!(who) } : null, seen(i) { seen(i); queue.drop((t) => told.includes(t.id)); } });
    },
    /** Villager line for the shop and loading: items.open('shop', { talk: story.remark('galka') }). Does not touch memory. */
    remark(who: Who): string {
      const said = s && part ? aside(who) : '';
      return said && t`${PEOPLE[who].name}: “${said.replace(/\.$/, '')}”.`;
    },
    /** menu.line: one of the rescued. */
    line(): { who: string; text: string } | null {
      if (!s || !part) return null;
      const all = known(s.w.profile), who = all[Math.floor(rnd() * all.length)], text = who && aside(who);
      return text ? { who: PEOPLE[who].name, text } : null;
    },
    /** "Hints" setting, it is gear.hints of the menu. Call at startup too. Turned on after off: show all again. */
    hints(value: boolean): void {
      if (value && !on) { if (s) reset(); else again = true; }
      on = value;
    },
    /** Show all hints again. */
    reset,
    dispose(): void { view.dispose(); },
    /** For checks: what is on screen now. */
    get now() { return { hint: on && !queue.now ? hints?.now ?? null : null, talk: queue.now }; },
  };
}
export type Story = ReturnType<typeof makeStory>;
