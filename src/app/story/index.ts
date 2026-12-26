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

/** Столько ждём, пока экран боя вынесет «открылось» наверх. Дальше смотрим на него самого. */
const SETTLE = 0.3;
const LOUD_TTL = 4, NOTE_TTL = 180;
/** Спасённый начинает после стольких секунд тишины. SEEN: реплику в углу уже успели заметить, с. */
const CALM = 1.5, SEEN = 0.8;

/**
 * Подсказки, реплики, записки.
 *   const ui = mount([hudCss, talkCss, …]);
 *   const story = makeStory(makeTalk(ui.root, { host: hudHost, screens }), { label: hudHost.label, deed: (who) => …открыть дело, voice: (who) => music.speak(VOICE[who]) });
 *   listeners: [(e) => { hud.event(e); story.event(e); }] при создании мира, hud.world(s) и story.world(s) после него и на каждом новом месте,
 *   каждый кадр после камеры и hud.update(dt): story.update(dt, screens.top?.id).
 * Настройка «Подсказки»: gear.hints = story.hints. Смена раскладки: хватает hud.relabel(). Загрузка: menu.line = story.line.
 * T42, T55: вспышку у кустов в 1-1 обещает полной docs/STORY.md, мир её не наполняет, и подсказка ждёт заряда.
 * «Место свободно?» Игнат говорит в титрах. Титры пропустили: игра шлёт say { who: 'ignat', id: 'rescue' }, и он скажет это в лагере.
 * Лавка и кузница: items.open(id, { talk: story.remark(who) }). Житель под рукой: событие say { who, id: 'talk' } или story.talk(who).
 */
export function makeStory(view: TalkView, o: StoryOptions) {
  const rnd = o.random ?? Math.random;
  let s: Sim | null = null, part: StoryPart | null = null, hints: Hints | null = null, on = true, again = false, tick = -1, shownHint = '', shownLine = '', lineAt = 0, calm = Infinity;
  /** Последнее сказанное между делом: дважды подряд не повторяем. В прогресс не идёт. */
  const lately = new Map<Who, string>();
  // Книга берёт записки из data.text. Тексты T86 не трогаем.
  for (const k of keysOf('note.')) data.text[k] ??= textOf(k);

  const queue = makeQueue((t) => {
    if (!part) return;
    part.owed = part.owed.filter((k) => k !== t.id);
    // Свой список: слова о неудаче не вытесняют обычные.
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
    view.line(n && { who: n.talk.who, name: n.talk.kind === 'note' ? 'Записка' : nameOf(n.talk.who), note: n.talk.kind === 'note', text: n.talk.lines[n.at], skip: () => o.label('use') });
    if (n && n.at === 0 && isWho(n.talk.who)) o.voice?.(n.talk.who);
  }

  /** Слово спасённого: ждёт, сколько нужно, и переживает выход. */
  function owe(key: string): void {
    const who = key.split('.').at(-1)!;
    if (!isWho(who) || !textOf(key)) { part!.owed = part!.owed.filter((k) => k !== key); return; }
    add(part!.owed, key);
    say(key, who, textOf(key), 80, Infinity, { calm: CALM });
  }
  /** У костра: новости жителей, потом слово о неудаче. */
  function arrive(): void {
    const p = s!.w.profile, m = part!;
    news(p, m).forEach((n, i) => say(n.id, n.who, n.text, 50 - i, 90));
    if (!m.sad) return;
    const all = known(p), who = all[Math.floor(rnd() * all.length)], key = who && pick(p, m, who, rnd, true);
    if (!key) return;
    say('fail', who, textOf(key), 60, 30, { key });
  }
  /** Реплика между делом. */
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
      // «Тише. Они ушли?» у костра не к месту. «Место свободно?» как раз отсюда.
      if (home) part.owed = part.owed.filter((k) => !k.startsWith('say.rescue.') || k === 'say.rescue.ignat');
      [...part.owed].forEach(owe);
      if (home) arrive();
      paint();
    },
    event(e: GameEvent): void {
      if (!s || !part) return;
      hints!.event(e);
      switch (e.type) {
        // Кто-то заговорил сам: 'rescue', 'snuffer.end'. 'talk' просит разговор.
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
        // босс ещё прощается: слова ждут маяка
        case 'beacon': queue.hold(e.wait + SETTLE); break;
        case 'runOver': {
          part.sad = e.result !== 'win';
          // Маяк не зажжён: спасать придётся снова, и слово прозвучит тогда.
          if (part.sad) { const { owed } = part; queue.drop((t) => owed.includes(t.id)); part.owed = []; }
          break;
        }
      }
    },
    /** Каждый кадр, dt настоящий, с. Мир стоит: всё ждёт. top: id верхнего экрана, screens.top?.id. */
    update(dt: number, top = ''): void {
      if (!s) return;
      hints!.screen(top);
      const { w } = s;
      if (w.tick !== tick) {
        tick = w.tick;
        const h = w.hero, down = s.hero.actor().hp <= 0 || w.run.over !== '', fight = s.hero.inCombat();
        calm = fight ? 0 : calm + dt;
        if (down) queue.hush();
        // Открыт экран: реплика и подсказка под ним ждут.
        else if (!top) {
          // E без предмета под рукой: дальше.
          if (queue.now && !h.useProp && h.buffered.use > lineAt + 0.2 && h.buffered.use >= w.time - 0.05) { lineAt = w.time; queue.skip(); }
          // Подсказка только что появилась или хвалит: реплика даёт ей договорить.
          if (on && hints!.busy) queue.hold(dt * 2);
          // Большое сообщение сверху читают первым, реплика вернётся после него.
          queue.step(dt, fight || view.big(), calm);
        }
        // Вне боя уже ждёт реплика: новая подсказка мигнула бы перед ней.
        if (!top || down) hints!.step(dt, !on || down || !!queue.now || (!fight && queue.size > 0 && !hints!.now));
      }
      paint();
      view.frame(s);
    },
    /** Разговор у жителя. Дело сразу кнопкой. */
    talk(who: Who): void {
      if (!s || !part || !s.w.profile.unlocked.includes(`person:${who}`)) return;
      // Эту фразу он как раз говорит в углу: в окне пойдёт следующая.
      if (queue.now?.talk.who === who && s.w.time - lineAt > SEEN) queue.skip();
      const { name, trade, deed, needs } = PEOPLE[who], { lines, seen } = chat(s.w.profile, part, who, rnd), told = part.said;
      o.voice?.(who);
      view.talk({ who, name, trade, lines, deed: o.deed && s.campaign.unlocked(needs) ? { label: deed, run: () => o.deed!(who) } : null, seen(i) { seen(i); queue.drop((t) => told.includes(t.id)); } });
    },
    /** Строка жителя для лавки и загрузки: items.open('shop', { talk: story.remark('galka') }). Памяти не трогает. */
    remark(who: Who): string {
      const t = s && part ? aside(who) : '';
      return t && `${PEOPLE[who].name}: «${t.replace(/\.$/, '')}».`;
    },
    /** menu.line: кто-нибудь из спасённых. */
    line(): { who: string; text: string } | null {
      if (!s || !part) return null;
      const all = known(s.w.profile), who = all[Math.floor(rnd() * all.length)], text = who && aside(who);
      return text ? { who: PEOPLE[who].name, text } : null;
    },
    /** Настройка «Подсказки», это gear.hints меню. Зови и при запуске. Включили после выключенных: показать всё снова. */
    hints(value: boolean): void {
      if (value && !on) { if (s) reset(); else again = true; }
      on = value;
    },
    /** Показать все подсказки снова. */
    reset,
    dispose(): void { view.dispose(); },
    /** Для проверок: что сейчас на экране. */
    get now() { return { hint: on && !queue.now ? hints?.now ?? null : null, talk: queue.now }; },
  };
}
export type Story = ReturnType<typeof makeStory>;
