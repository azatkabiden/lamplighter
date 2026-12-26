// Сборка игры: загрузка → меню → вылазка → итоги → лагерь → карта → следующий уровень.
import * as THREE from 'three';
import type { Sim } from '../../core/api.ts';
import type { Command, Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { buttons } from '../../core/make.ts';
import type { RunSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { CATS } from '../../sim/camp/index.ts';
import { owe, owed, paid } from './credits.ts';
import { conclude, firstRun, homeRun } from '../../sim/campaign/index.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, loadSim, newProfile, type SimOptions } from '../../sim/sim.ts';
import { makeHands, readBot } from '../../../tools/bot/index.ts';
import { LATE, makeHud, hudCss, type HudHost, type Point } from '../../ui/hud/index.ts';
import { makeItems, itemsCss, type ScreenId } from '../../ui/items/index.ts';
import { confirm, makeNotices, makeScreens, mount } from '../../ui/kit/index.ts';
import { copyTaken, cover, makeOptions, makeSaveNotice, menuCss, openEnded, openMap, openNoSaves, openSettings, openTitle, pictureBack, type Entered, type Gear, type MenuHost, type MenuKit, type Progress, type SlotNumber } from '../../ui/menu/index.ts';
import { cardPlace, placeOf } from '../../ui/menu/words.ts';
import { makeMeta, metaCss } from '../../ui/meta/index.ts';
import { makeTalk, talkCss } from '../../ui/talk/index.ts';
import { makeRig } from '../../view/camera/index.ts';
import { openCinema, type FilmEnd, type FilmName } from '../../view/cinema/index.ts';
import { createStand, warmStand } from '../../view/hero/stand.ts';
import type { Level } from '../../view/render/quality.ts';
import { openStage, type Stage, type StageSettings } from '../../view/stage/index.ts';
import { findHost } from '../host.ts';
import { doubles, makeInput, makePace, readControls } from '../input/index.ts';
import { makeLoop } from '../loop.ts';
import { leave, loadSettings, makeSaves, type Writer } from '../save/index.ts';
import { makeStory, VOICE, type Who } from '../story/index.ts';
import { makeMeter } from './meter.ts';
import { quickSim, readQuick } from './quick.ts';
import { makeSound } from './sound.ts';
import { drafts, fillWorlds } from './worlds.ts';

/** Идёт игра: мир, его картинка и куда он пишется (у быстрого входа никуда). */
interface Live { sim: Sim; stage: Stage; writer: Writer | null }

/** Больше точек видеокарта не потянет за 6,5 мс: на экране Retina плотность чуть ниже родной, на очень широком меньше единицы. */
const PIXELS = 3.7e6;
/** Столько кадров после открытия места картинка уже спокойна: снимок можно делать. */
const SETTLED = 30;
/** На паузе мир стоит: камера и настройки успокаиваются за секунду, дальше картинка обновляется дважды в секунду, мс. */
const CALM = 1000, REST = 500;
/** Кадров в секунду в меню и на спокойной паузе или в забытом окне: процессор отдыхает. */
const MENU_FPS = 30, REST_FPS = 5;
/** Там, где нет боя и спешить некуда: в лагере и когда герой столько мс стоит без дела. Вдвое меньше кадров — вдвое меньше тепла. */
const QUIET_FPS = 60, QUIET = 4000;
/** Камера меню левее костра: слева на экране стоят кнопки. */
const HALL = { x: -4.5, z: 0.5 };
const SHOPS: Partial<Record<Who, ScreenId>> = { zahar: 'forge', galka: 'shop', myata: 'herbs', iskra: 'gems' };
const WORDS = { 'camp.chest': 'Открыть сундук', 'camp.board': 'Посмотреть карту', 'camp.trials': 'Испытания дня', 'camp.abyss': 'К спуску', 'camp.book': 'Читать книгу', 'camp.decor': 'Украсить лагерь', 'forest.lift': 'Поднять телегу', 'forest.firepit': 'Разжечь костёр', watchfire: 'Зажечь огонь' };

const newSeed = (): number => Math.floor(Math.random() * 4294967296);
const idle = (s: Sim): Input => ({ moveX: 0, moveZ: 0, aimX: s.w.hero.aimX, aimZ: s.w.hero.aimZ, held: buttons(false), pressed: [], commands: [], assist: false });

export async function startGame(canvas: HTMLCanvasElement): Promise<void> {
  const query = new URLSearchParams(location.search), dev = !!import.meta.env.DEV || query.has('dev');
  fillWorlds();
  for (const [def, text] of Object.entries(WORDS)) data.text[`use.${def}`] ??= text;
  for (const who of Object.keys(VOICE)) data.text[`use.camp.talk.${who}`] ??= 'Поговорить';
  for (const cat of CATS) data.text[`use.camp.cat.${cat}`] ??= 'Погладить';
  const extra = drafts(), rig = makeRig(), at = new THREE.Vector3();

  let live: Live | null = null, hall: { sim: Sim; stage: Stage } | null = null;
  /** Идёт смена места: кадры не рисуются и мир стоит. */
  let moving = false, pending: RunSpec | null = null, broken = false, shown = 0;
  /** До этого времени пауза рисуется каждый кадр; когда рисовали; окно без фокуса; когда по пределу кадров пора рисовать следующий; будильник до него. */
  let calmAt = 0, painted = 0, away = false, due = -Infinity, nap = 0, busyAt = 0;
  const stir = (): void => {
    calmAt = performance.now() + CALM;
    if (nap) { clearTimeout(nap); nap = 0; due = -Infinity; requestAnimationFrame(frame); }
  };
  const picture: StageSettings = { quality: 'high', blur: true }, loop = makeLoop(step, draw);
  /** hands: в оболочке Mac бот жмёт настоящие клавиши, и мир слышит только ввод страницы. */
  let bot: ReturnType<typeof readBot> | null = null, hands: ReturnType<typeof makeHands> | null = null, hung: number | null = null;

  // ───────────── Экраны, ввод, звук

  const sound = makeSound(newSeed()), ui = mount([hudCss, itemsCss, metaCss, menuCss, talkCss]);
  // В меню мира нет, и панелям боя показывать нечего.
  const fight = (on: boolean): void => { for (const n of [hud.root, talkRoot]) if (n) n.style.display = on ? '' : 'none'; };
  const screens = makeScreens(ui.root, { sound: (n) => sound.ui(n), onChange: () => settle() }), notices = makeNotices(ui.root);
  const input = makeInput((x, y) => rig.ground(x, y), { onMenu, onLabels: () => hud.relabel() });
  const settle = (): void => {
    const on = !screens.open && !!live && !moving && (!bot || !!hands);
    // ввод забывает зажатое, когда выключается: пусть и бот отпустит
    if (!on && input.enabled && live) press(idle(live.sim));
    input.enabled = on; loop.paused = !bot && screens.open; stir();
  };
  const press = (i: Input): void => { if (hands) for (const p of hands(i)) saved.press!(p); };

  const send = (c: Command): void => { if (!live) return; live.sim.command(c); live.writer?.touch(); };
  const host: HudHost = {
    label: (a) => input.label(input.controls.keys[a]), key: (code) => input.label(code), send, sound: (n) => sound.ui(n),
    project(x, y, z, out: Point): void {
      const camera = live?.stage.camera;
      if (!camera) { out.seen = false; return; }
      at.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      out.seen = at.z < -camera.near;
      at.applyMatrix4(camera.projectionMatrix);
      out.x = (at.x * 0.5 + 0.5) * innerWidth; out.y = (0.5 - at.y * 0.5) * innerHeight;
    },
    settings: () => openSettings(kit),
    quit: saveAndQuit,
  };
  const parts = { host: { ...host, hero: (place: HTMLElement, s: Sim) => createStand(place, s, { quality: picture.quality }) }, screens, notices };
  const hud = makeHud(ui.root, parts), items = makeItems(parts), meta = makeMeta(parts);
  const story = makeStory(makeTalk(ui.root, { host: { ...host, code: (k) => input.controls.keys[k] }, screens }), { label: (k) => input.label(input.controls.keys[k]), deed, voice: (who) => sound.speak(VOICE[who]) });
  const talkRoot = ui.root.querySelector<HTMLElement>('.talk');
  fight(false);

  function deed(who: Who): void {
    const shop = SHOPS[who];
    if (shop) items.open(shop, { talk: story.remark(who) }); else if (who === 'tihon') meta.trials(); else meta.abyss();
  }
  function onMenu(a: 'bag' | 'map' | 'pause'): boolean {
    if (screens.menu(a)) return true;
    if (!live || moving || screens.open) return false;
    if (a === 'bag') items.open('bag'); else if (a === 'map') openMap(live.sim, kit); else hud.pause();
    return true;
  }

  // ───────────── Сохранения и настройки

  const saved = await findHost().catch(() => { document.querySelector('body > p[role=alert]')?.remove(); return openNoSaves(screens, findHost); });
  const info = await saved.info(), saves = makeSaves(saved), settings = await loadSettings(saved), botText = info.bot ?? query.get('bot');
  if (botText) bot = readBot(botText);
  let botRest = 0;
  /** Своё приложение, а не вкладка: звук без нажатия, выход закрывает окно. */
  const native = info.kind === 'mac' || info.kind === 'desktop';

  let fps = 0, pace = 1, auto = false, measured = settings.get('auto') as Level | undefined;
  const repaint = (o: Partial<StageSettings>): void => { Object.assign(picture, o); live?.stage.set(o); hall?.stage.set(o); stir(); };
  const gear: Gear = {
    quality(level, blur) { auto = level === 'auto'; repaint({ quality: level === 'auto' ? measured ?? 'high' : level, blur }); if (auto && !measured && hall) void measure(); },
    fps(limit) { fps = limit; },
    fullscreen: (on) => saved.fullscreen(on),
    look(o) { ui.look(o); repaint({ calm: o.calm || matchMedia('(prefers-reduced-motion: reduce)').matches, scheme: o.scheme }); },
    volume: sound.volume, background: sound.background,
    controls(c) { input.controls = c; hud.relabel(); },
    shake(on) { rig.shaking = on; },
    lessFlashes: (on) => repaint({ lessFlashes: on }), numbers: (on) => repaint({ numbers: on }), outline: (on) => repaint({ outline: on }),
    hints: story.hints,
    pace(v) { pace = v; },
  };
  const options = makeOptions(settings, gear, { read: readControls, doubles, label: input.label, capture: input.capture, cancelCapture: input.cancelCapture });

  // ───────────── Места

  /** Сцены открываются по одной: холст у них общий. */
  let line: Promise<unknown> = Promise.resolve();
  const turn = <T>(job: () => Promise<T>): Promise<T> => { const p = line.then(job, job); line = p.catch(() => {}); return p; };

  function fit(stage: Stage): void { stir(); const w = innerWidth, h = innerHeight; stage.resize(w, h, Math.min(devicePixelRatio, Math.sqrt(PIXELS / (w * h)))); }
  async function show(sim: Sim, progress?: Progress): Promise<Stage> {
    canvas.style.transition = ''; canvas.style.opacity = '0';
    const stage = await openStage(canvas, sim, rig, picture, progress);
    fit(stage); rig.cut();
    canvas.style.transition = 'opacity .35s'; canvas.style.opacity = '1';
    return stage;
  }
  function closeAll(): void { hall?.stage.dispose(); live?.stage.dispose(); hall = null; if (live) live = null; }

  /** Слушатель мира. Пока мир не на экране, о нём знает только запись. */
  // Писарь приходит сам, а не функцией: мир хранит слушателя, и WebKit через чужое замыкание держал бы всю цепочку прежних мест.
  function ears(writer: Writer | null): { hear: (e: GameEvent) => void; of(s: Sim): Sim } {
    let mine: Sim | null = null;
    return { hear(e) { if (mine) owe(mine, e); writer?.hear(e); if (mine && live?.sim === mine) event(e, mine); }, of(s) { return (mine = s); } };
  }
  const world = (make: (o: SimOptions) => Sim, writer: Writer | null): Sim => { const e = ears(writer); return e.of(make({ extra, listeners: [e.hear] })); };

  /** Показать мир и отдать его всем экранам. */
  const enter = (sim: Sim, writer: Writer | null, progress?: Progress): Promise<void> => turn(async () => {
    moving = true; settle();
    try {
      closeAll();
      live = { sim, writer, stage: await show(sim, progress) };
      await warmStand(picture.quality).catch((e: unknown) => console.error('герой инвентаря:', e));
      shown = 0; pending = null;
      fight(true);
      hud.world(sim); items.world(sim); meta.world(sim); story.world(sim); sound.world(sim);
      clock();
      writer?.use(sim);
      if (dev) Object.assign(window, { __sim: sim, __stage: live.stage });
    } finally { moving = false; settle(); }
  });

  /** Заставка и титры поверх стоящей игры. Боту и снимкам они не нужны. */
  async function film(name: FilmName): Promise<FilmEnd> {
    if (bot || quick) return 'skip';
    const was = moving;
    moving = true; settle(); sound.song(name === 'credits' ? 'credits' : null);
    try { return await openCinema(document.body, name, { quality: picture.quality, calm: picture.calm, lessFlashes: picture.lessFlashes }).done; } finally { moving = was; settle(); sound.song(null); }
  }

  /** Титры после последнего маяка. Прервали игру посреди них: пойдут снова. */
  async function credits(): Promise<void> {
    const at = live;
    if (!at || !owed(at.sim)) return;
    const how = await film('credits');
    // не досмотрели: Игнат скажет своё у костра
    if (how !== 'end') story.event({ type: 'say', who: 'ignat', id: 'rescue' });
    paid(at.sim); at.writer?.touch();
    for (const id of LATE) event({ type: 'unlock', id }, at.sim);
  }

  async function travel(spec: RunSpec): Promise<void> {
    const { writer } = live!;
    moving = true;
    screens.closeAll();
    settle();
    try {
      await cover(kit, { place: placeOf(spec), title: cardPlace(spec), warm: spec.kind === 'camp' }, async (progress) => {
        const profile = leave(live!.sim);
        // прежнее место знает только live: закрыто до постройки нового мира
        await turn(async () => closeAll());
        await enter(world((o) => createSim(spec, profile, o), writer), writer, progress);
      });
      await credits();
    } catch (e) { crash(e); }
  }

  async function enterSlot(slot: SlotNumber, how: 'continue' | 'copy' | 'new', progress: Progress): Promise<Entered> {
    let writer: Writer | null = null;
    const watch = (w: Writer): Writer => { w.onState(makeSaveNotice(notices, info.savesDir)); return (writer = w); };
    try {
      if (how === 'new') {
        const got = await saves.create(slot);
        if (got.state !== 'ok') return got.state;
        watch(got.writer);
        await film('intro');
        await enter(world((o) => createSim(firstRun(newSeed()), starter(newProfile()), o), writer), writer, progress);
        return 'ok';
      }
      const e = ears(null), got = await saves.open(slot, { extra, listeners: [e.hear] }, how === 'copy');
      if (got.state !== 'ok') return got.state;
      watch(got.writer);
      const { loaded } = got;
      if (loaded.sim) { await enter(e.of(loaded.sim), writer, progress); await credits(); }
      else {
        const { ended, profile } = loaded, sim = world((o) => createSim(homeRun(profile, ended?.run ?? { difficulty: 'dusk', power: 1 }, newSeed()), profile, o), writer);
        if (ended) conclude(sim, ended);
        await enter(sim, writer, progress);
        await credits();
        // итоги прежней вылазки показывает само окно «закончилась без тебя»
        if (ended) setTimeout(() => void openEnded(screens, ended), 0);
      }
      if (got.copy) copyTaken(notices, got.copy);
      return 'ok';
    } catch (e) {
      console.error(e);
      await (writer as Writer | null)?.close();
      closeAll();
      fight(false);
      // меню осталось без живого вида
      if (screens.open) backdrop(hung);
      return 'error';
    }
  }

  /** Живой лагерь за меню. stage null: маяков нет, костёр мёртв. */
  function backdrop(stage: number | null): () => void {
    let gone = false;
    hung = stage;
    void turn(async () => {
      if (gone || live) return;
      const p = starter(newProfile());
      p.beacons.dusk = (stage ?? 0) * 3;
      const sim = createSim({ kind: 'camp', level: 'camp', difficulty: 'dusk', power: 1, seed: 7, conditions: [] }, p, { extra });
      if (stage === null) { sim.w.env.warm = sim.w.env.warmTarget = 0; for (const f of sim.w.props) if (f.def === 'camp.fire') { f.state = 'cold'; f.light = 0; } }
      hall?.stage.dispose();
      hall = null;
      hall = { sim, stage: await show(sim) };
      sound.world(null);
      if (dev) Object.assign(window, { __stage: hall.stage });
    }).then(() => { if (auto && !measured && hall && !gone) return measure(); }).catch(crash);
    return () => { gone = true; };
  }
  /** «Авто»: замер на живой картинке меню, ответ помнят настройки. */
  const measure = (): Promise<void> => turn(async () => {
    if (!hall || measured) return;
    const { stage } = hall, was = moving;
    moving = true;
    try {
      const r = await stage.view.auto(() => stage.frame({ alpha: 1, dt: 1 / 60, still: false, mouse: null, look: hallLook() }));
      measured = r.level;
      settings.set('auto', measured);
      if (auto) { picture.quality = measured; }
      stage.setQuality(picture.quality);
      fit(stage);
    } finally { moving = was; }
  });
  const hallLook = (): { x: number; z: number } => { const me = hall!.sim.hero.actor(); return { x: me.x + HALL.x, z: me.z + HALL.z }; };

  /** Всё записано: гасим звук и просим оболочку закрыться. */
  async function depart(): Promise<void> {
    await sound.close();
    try { await saved.quit(); } catch (e) { sound.reopen(); throw e; }
  }
  async function finish(): Promise<void> { await settings.flush(); if (live?.writer && !(await live.writer.flush())) throw new Error('Последняя запись не удалась'); }
  /** «Сохранить и выйти» из паузы: приложение закрывается, в браузере возвращаемся в меню. */
  async function saveAndQuit(): Promise<void> {
    await finish();
    if (native) { await depart(); return; }
    if (!live?.writer) { location.reload(); return; }
    const { writer } = live;
    screens.closeAll();
    live.stage.dispose();
    live = null;
    fight(false); settle();
    sound.world(null);
    await writer.close();
    await openTitle(kit);
  }
  const menuHost: MenuHost = { saves, enter: enterSlot, send, quit: async () => { await finish(); await depart(); }, backdrop, line: story.line };
  const kit: MenuKit = { host: menuHost, screens, notices, options };

  // ───────────── События мира

  function event(e: GameEvent, sim: Sim): void {
    const { stage } = live!;
    stage.on(e); hud.event(e); items.event(e); story.event(e); sound.event(e);
    if (e.type === 'travel') { pending = e.spec; stir(); }
    else if (e.type === 'cue' && !bot) {
      if (e.id === 'camp.chest') items.open('chest');
      else if (e.id === 'camp.board') openMap(sim, kit);
      else if (e.id === 'camp.trials') meta.trials();
      else if (e.id === 'camp.abyss') meta.abyss();
      else if (e.id === 'camp.book') meta.book();
      else if (e.id === 'camp.decor') meta.decor();
      else if (e.id === 'abyss.rest') meta.abyssRest();
    }
  }
  function clock(): void {
    if (!live) return;
    const now = new Date(), two = (n: number): string => String(n).padStart(2, '0');
    live.sim.command({ type: 'clock', date: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`, now: now.getTime() });
    items.refresh(); meta.refresh();
  }
  setInterval(clock, 60_000);

  // ───────────── Кадр

  const meter = makeMeter(), tempo = makePace(), quick = readQuick(query);
  function step(): void {
    if (!live) { hall?.sim.step(idle(hall.sim)); return; }
    if (pending) return;
    const { sim } = live;
    // камера смотрит на маяк: герой ждёт, нажатое за это время пропадает
    if (rig.away) { input.read(); sim.step(idle(sim)); live?.stage.step(); return; }
    if (!bot) { sim.step(input.read()); live?.stage.step(); return; }
    if (performance.now() < botRest) return;
    const t = bot.turn(sim, sim.events);
    for (const op of t.ops) {
      if (op.op === 'command') send(op.c);
      else if (op.op === 'pause') { hud.pause(); botRest = performance.now() + 400; setTimeout(() => screens.close('pause'), 350); }
      else if (op.op === 'reload') { const text = sim.save(), { writer } = live; void enter(world((o) => loadSim(text, { ...o, resume: true }), writer), writer).catch(crash); return; }
    }
    if (pending || live?.sim !== sim) return;
    if (hands && input.enabled) { press(t.input); sim.step(input.read()); } else sim.step(hands ? idle(sim) : t.input);
    live.stage.step();
  }
  function draw(alpha: number, dt: number): void {
    if (!live) { if (hall) { hall.stage.frame({ alpha, dt, still: false, mouse: null, look: hallLook() }); sound.frame(rig.focus, false); shown++; } return; }
    const { sim, stage, writer } = live;
    loop.speed = quick ? quick.speed : tempo(pace, sim.w.hero.combatUntil > sim.w.time, dt);
    const now = performance.now();
    if (!loop.paused || now < calmAt || now - painted > REST) { painted = now; stage.frame({ alpha, dt, still: loop.paused, mouse: screens.open || (bot && !hands) ? null : input.mouse }); }
    hud.update(dt);
    story.update(dt, screens.top?.id);
    sound.frame(rig.focus, loop.paused);
    writer?.frame(performance.now());
    shown++;
    if (pending) void travel(pending);
  }
  /** Лагерь или долгая остановка без боя. */
  function quiet(now: number): boolean {
    const { w } = live!.sim, me = live!.sim.hero.actor();
    if (Math.hypot(me.x - me.px, me.z - me.pz) > 1e-3 || w.hero.combatUntil > w.time || rig.away || w.mod.campaign.lightAt) busyAt = now;
    return w.run.kind === 'camp' || now - busyAt > QUIET;
  }
  function frame(now: number): void {
    if (broken) return;
    // Кадры приходят с дрожью в пару миллисекунд: без запаса предел 60 на экране в 60 Гц терял бы кадры.
    const idling = !live || loop.paused, limit = idling && (away || (live && now > calmAt)) ? REST_FPS : live ? (quiet(now) ? Math.min(fps || QUIET_FPS, QUIET_FPS) : fps) : Math.min(fps || MENU_FPS, MENU_FPS), early = limit > 0 && now < due - 4;
    if (!early) due = limit ? Math.max(due, now - 1000 / limit) + 1000 / limit : now;
    // до далёкого кадра страница спит: одни проверки 120 раз в секунду стоят дороже самой паузы
    if (idling && due - now > 16) nap = window.setTimeout(() => { nap = 0; requestAnimationFrame(frame); }, due - now - 10);
    else requestAnimationFrame(frame);
    if (early) return;
    if (moving || !(live || hall)) { loop.idle(now); return; }
    const from = performance.now();
    try { loop.frame(now); } catch (e) { crash(e); }
    meter.frame(now, performance.now() - from, () => (live ?? hall)!.stage.view.stats());
    if (shown >= SETTLED) window.__ready = true;
  }

  /** Ошибка внутри игры. Мир мог остаться недосчитанным, поэтому его не пишем: на диске последняя целая запись. */
  function crash(e: unknown): void {
    if (broken) return;
    broken = true;
    console.error(e);
    canvas.style.opacity = '1';
    screens.closeAll();
    input.enabled = false;
    void confirm(screens, { title: 'Игра споткнулась', text: `Прогресс цел до последней записи. Перезапусти игру, и она продолжится оттуда. Что случилось: ${e instanceof Error ? e.message : String(e)}`, yes: 'Перезапустить', no: 'Закрыть' }).then((yes) => (yes ? location.reload() : undefined));
  }

  // ───────────── Окно

  addEventListener('resize', () => { const s = live?.stage ?? hall?.stage; if (s && !moving) fit(s); });
  // Рендер поднимает картинку сам. Не поднял за три секунды: пишем мир и открываем страницу заново.
  canvas.addEventListener('webglcontextlost', () => setTimeout(() => { const s = live?.stage ?? hall?.stage; if (s?.view.lost) void finish().catch(() => {}).then(() => location.reload()); }, 3000));
  saved.listen((e) => {
    if (e.type === 'blur' || e.type === 'focus') { away = e.type === 'blur'; due = -Infinity; stir(); }
    if (e.type === 'blur') { input.release(); sound.away(true); if (live && !bot && !moving && !screens.open && !live.sim.w.run.over) hud.pause(); }
    else if (e.type === 'focus') sound.away(false);
    else if (e.type === 'fullscreen') options.fullscreenIs(e.on);
    else if (e.type === 'hidden') sound.hidden(e.on);
    else if (native) void finish().catch(() => {}).then(depart).catch((x: unknown) => console.error(x));
    else { live?.writer?.last(); void settings.flush(true); }
  });

  if (dev) Object.assign(window, { __game: { options, sound, loop, rig, picture, story, screens } });
  options.start();
  if (native) sound.wake();
  if (bot && info.bot && saved.press) {
    const spot: Point = { x: 0, y: 0, seen: false };
    hands = makeHands(input.controls.keys, (x, z) => { host.project(x, 0, z, spot); return { x: Math.min(innerWidth - 2, Math.max(1, spot.x)), y: Math.min(innerHeight - 2, Math.max(1, spot.y)) }; });
  }
  // качество из адреса на один раз, в настройки не пишется
  const wanted = query.get('quality');
  if (quick && (wanted === 'low' || wanted === 'medium' || wanted === 'high')) repaint({ quality: wanted });
  if (info.recovered) pictureBack(notices);
  requestAnimationFrame(frame);

  if (quick) {
    await enter(world((o) => quickSim(quick, o), null), null).catch(crash);
    if (!quick.hud) ui.root.style.display = 'none';
  } else if (bot) {
    const places = await saves.list(), first = places[0], how = first.state === 'ok' ? 'continue' : 'new';
    const got = await cover(kit, { place: 'forest', title: 'Старая тропа' }, (p) => enterSlot(1, how, p));
    if (got !== 'ok') crash(new Error(`Бот не открыл место 1: ${got}`));
  } else await openTitle(kit);
}
