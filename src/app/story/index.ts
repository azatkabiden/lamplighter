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
  /** Дело жителя: открыть кузницу, лавку, испытания. */
  deed?(who: Who): void;
  /** Мелодия голоса: (who) => music.speak(VOICE[who]). Щелчок реплики играет сам экран. */
  voice?(who: Who): void;
  /** 0…1 для выбора реплики. */
  random?(): number;
}
/** Имена жителей в src/audio/music. */
export const VOICE = { zahar: 'zakhar', galka: 'galka', myata: 'myata', iskra: 'iskra', tihon: 'tikhon', ignat: 'ignat' } as const;

/** Строка «открылось» держится сверху: реплика ждёт, пока её прочтут. */
const HERALD = 3.4;
const LOUD_TTL = 4, NOTE_TTL = 180;

/**
 * Подсказки, реплики, записки. Порядок как у экрана боя:
 *   listeners: [(e) => story.event(e)] при создании мира, story.world(s) после него и на каждом новом месте,
 *   каждый кадр story.update(dt) после hud.update(dt).
 */
export function makeStory(view: TalkView, o: StoryOptions) {
  const rnd = o.random ?? Math.random;
  let s: Sim | null = null, part: StoryPart | null = null, hints: Hints | null = null, on = true, again = false, tick = -1, shownHint = '', shownLine = '', lineAt = 0;
  // Книга берёт записки из data.text. Тексты T86 не трогаем.
  for (const k of keysOf('note.')) data.text[k] ??= textOf(k);

  const queue = makeQueue((t) => { if (part) add(t.kind === 'note' ? part.read : part.said, t.kind === 'note' ? t.id.slice(5) : t.id); });
  const say = (id: string, who: string, line: string, weight: number, ttl: number, more: Partial<Talk> = {}): void => { if (line) queue.add({ id, who, kind: 'say', lines: [line], weight, ttl, ...more }); };

  function paint(): void {
    const h = on && !queue.now ? hints?.now ?? null : null, hintKey = h ? `${h.id}:${h.done}` : '';
    if (h) view.aim(h.spot);
    if (hintKey !== shownHint) {
      shownHint = hintKey;
      view.hint(h && { id: h.id, done: h.done, parts: fill(textOf(`hint.${h.id}`).replace('{art}', `{${artKey(s!)}}`), o.label) });
    }
    const n = queue.now, line = n ? `${n.talk.id}:${n.at}` : '';
    if (line === shownLine) return;
    shownLine = line;
    lineAt = s!.w.time;
    view.line(n && { who: n.talk.who, name: n.talk.kind === 'note' ? 'Записка' : nameOf(n.talk.who), note: n.talk.kind === 'note', text: n.talk.lines[n.at], at: n.at, of: n.talk.lines.length, skip: o.label('use') });
    if (n && n.at === 0 && isWho(n.talk.who)) o.voice?.(n.talk.who);
  }

  /** У костра: новости жителей, потом слово о неудаче. */
  function arrive(): void {
    const p = s!.w.profile, m = part!;
    news(p, m).forEach((n, i) => say(n.id, n.who, n.text, 50 - i, 90));
    if (!m.sad) return;
    m.sad = false;
    const all = known(p), who = all[Math.floor(rnd() * all.length)], key = who && pick(p, m, who, rnd, true);
    if (!key) return;
    // Свой список: слова о неудаче не вытесняют обычные.
    m.last.fail = [...(m.last.fail ?? []), key].slice(-6);
    say(`fail:${s!.w.run.seed}`, who, textOf(key), 60, 30);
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
      if (s.w.run.kind === 'camp') arrive();
      paint();
    },
    event(e: GameEvent): void {
      if (!s || !part) return;
      hints!.event(e);
      switch (e.type) {
        // Кто-то заговорил сам: 'rescue', 'snuffer.end'. 'talk' просит разговор.
        case 'say': {
          if (e.id === 'talk') { if (isWho(e.who)) this.talk(e.who); break; }
          const loud = !isWho(e.who);
          say(`say.${e.id}.${e.who}`, e.who, textOf(`say.${e.id}.${e.who}`), loud ? 100 : 80, loud ? LOUD_TTL : 60, { loud });
          break;
        }
        case 'bossStart': if (!e.again) say(`boss.${e.def}`, e.def, textOf(`boss.${e.def}`), 100, LOUD_TTL, { loud: true }); break;
        case 'pickup': if (e.kind === 'note') queue.add({ id: `note.${e.ref}`, who: 'note', kind: 'note', lines: [textOf(`note.${e.ref}`)].filter(Boolean), weight: 70, ttl: NOTE_TTL }); break;
        case 'unlock': case 'levelUp': case 'achievement': case 'beacon': case 'secret': case 'rest': queue.hold(HERALD); break;
        case 'runOver': if (e.result !== 'win') part.sad = true; break;
      }
    },
    /** Каждый кадр, dt настоящий, с. Мир стоит: всё ждёт. top: id верхнего экрана, screens.top?.id. */
    update(dt: number, top = ''): void {
      if (!s) return;
      hints!.screen(top);
      const { w } = s;
      if (w.tick !== tick) {
        tick = w.tick;
        const h = w.hero, down = s.hero.actor().hp <= 0 || w.run.over !== '';
        // E без предмета под рукой: дальше.
        if (queue.now && !h.useProp && h.buffered.use > lineAt + 0.2 && h.buffered.use >= w.time - 0.05) { lineAt = w.time; queue.skip(); }
        queue.step(dt, down || s.hero.inCombat());
        hints!.step(dt, !on || down || !!queue.now);
      }
      paint();
      view.frame(s, w.run.over !== '');
    },
    /** Разговор у жителя. Дело сразу кнопкой. */
    talk(who: Who): void {
      if (!s || !part || !s.w.profile.unlocked.includes(`person:${who}`)) return;
      const { name, trade, deed, needs } = PEOPLE[who], lines = chat(s.w.profile, part, who, rnd), told = part.said;
      queue.drop((t) => told.includes(t.id));
      o.voice?.(who);
      view.talk({ who, name, trade, lines, deed: o.deed && s.campaign.unlocked(needs) ? { label: deed, run: () => o.deed!(who) } : null });
    },
    /** Строка жителя для лавки и загрузки: items.open('shop', { talk: story.remark('galka') }). Памяти не трогает. */
    remark(who: Who): string {
      const t = s && part ? textOf(pick(s.w.profile, part, who, rnd)) : '';
      return t && `${PEOPLE[who].name}: «${t.replace(/\.$/, '')}».`;
    },
    /** menu.line: кто-нибудь из спасённых. */
    line(): { who: string; text: string } | null {
      if (!s || !part) return null;
      const all = known(s.w.profile), who = all[Math.floor(rnd() * all.length)], text = who && textOf(pick(s.w.profile, part, who, rnd));
      return text ? { who, text } : null;
    },
    /** Настройка «Подсказки». Включили после выключенных: показать всё снова. */
    hints(value: boolean): void {
      if (value && !on) { if (s) reset(); else again = true; }
      on = value;
    },
    /** Показать все подсказки снова. */
    reset,
    relabel(): void { shownHint = shownLine = '-'; if (s) paint(); },
    dispose(): void { view.dispose(); },
    /** Для проверок: что сейчас на экране. */
    get now() { return { hint: on && !queue.now ? hints?.now ?? null : null, talk: queue.now }; },
  };
}
export type Story = ReturnType<typeof makeStory>;
