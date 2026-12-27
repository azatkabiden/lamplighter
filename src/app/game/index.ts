// Game assembly: loading → menu → run → results → camp → map → next level.
import { t } from '../../core/text.ts';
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
import { findHost, type Host } from '../host.ts';
import { language } from '../../core/text.ts';
import { remember } from '../../lang/index.ts';
import { doubles, makeInput, makePace, readControls } from '../input/index.ts';
import { makeLoop } from '../loop.ts';
import { leave, loadSettings, makeSaves, type Settings, type Writer } from '../save/index.ts';
import { makeStory, VOICE, type Who } from '../story/index.ts';
import { makeMeter } from './meter.ts';
import { quickSim, readQuick } from './quick.ts';
import { makeSound } from './sound.ts';
import { drafts, fillWorlds } from './worlds.ts';

/** A game is running: the world, its picture and where it is written (nowhere for quick entry). */
interface Live { sim: Sim; stage: Stage; writer: Writer | null }

/** The GPU cannot push more pixels in 6.5 ms: on a Retina screen density is slightly below native, on a very wide one below one. */
const PIXELS = 3.7e6;
/** This many frames after opening a place the picture is calm: a shot can be taken. */
const SETTLED = 30;
/** On pause the world stands: camera and settings settle within a second, then the picture updates twice a second, ms. */
const CALM = 1000, REST = 500;
/** Frames per second in the menu and on a calm pause or in a forgotten window: the processor rests. */
const MENU_FPS = 30, REST_FPS = 5;
/** Where there is no combat and no hurry: in camp and when the hero stands idle this many ms. Half the frames means half the heat. */
const QUIET_FPS = 60, QUIET = 4000;
/** Menu camera left of the fire: buttons stand on the left of the screen. */
const HALL = { x: -4.5, z: 0.5 };
const SHOPS: Partial<Record<Who, ScreenId>> = { zahar: 'forge', galka: 'shop', mint: 'herbs', spark: 'gems' };
const WORDS = { 'camp.chest': t('Open the chest'), 'camp.board': t('Look at the map'), 'camp.trials': t('Daily trials'), 'camp.abyss': t('To the descent'), 'camp.book': t('Read the book'), 'camp.decor': t('Decorate the camp'), 'forest.lift': t('Lift the cart'), 'forest.firepit': t('Light the campfire'), watchfire: t('Light the fire') };

const newSeed = (): number => Math.floor(Math.random() * 4294967296);
const idle = (s: Sim): Input => ({ moveX: 0, moveZ: 0, aimX: s.w.hero.aimX, aimZ: s.w.hero.aimZ, held: buttons(false), pressed: [], commands: [], assist: false });

/** found is null when the saves didn't answer: the game asks the player and tries again. */
export async function startGame(canvas: HTMLCanvasElement, found: Host | null, ready: Settings | null): Promise<void> {
  const query = new URLSearchParams(location.search), dev = !!import.meta.env.DEV || query.has('dev');
  fillWorlds();
  for (const [def, text] of Object.entries(WORDS)) data.text[`use.${def}`] ??= text;
  for (const who of Object.keys(VOICE)) data.text[`use.camp.talk.${who}`] ??= t('Talk');
  for (const cat of CATS) data.text[`use.camp.cat.${cat}`] ??= t('Pet');
  const extra = drafts(), rig = makeRig(), at = new THREE.Vector3();

  let live: Live | null = null, hall: { sim: Sim; stage: Stage } | null = null;
  /** A place change is under way: no frames are drawn and the world stands. */
  let moving = false, pending: RunSpec | null = null, broken = false, shown = 0;
  /** Until this time the pause draws every frame; when last drawn; window without focus; when the frame cap allows the next; the alarm for it. */
  let calmAt = 0, painted = 0, away = false, due = -Infinity, nap = 0, busyAt = 0;
  const stir = (): void => {
    calmAt = performance.now() + CALM;
    if (nap) { clearTimeout(nap); nap = 0; due = -Infinity; requestAnimationFrame(frame); }
  };
  const picture: StageSettings = { quality: 'high', blur: true }, loop = makeLoop(step, draw);
  /** hands: in the Mac shell the bot presses real keys, and the world hears only page input. */
  let bot: ReturnType<typeof readBot> | null = null, hands: ReturnType<typeof makeHands> | null = null, hung: number | null = null;

  // ───────────── Screens, input, sound

  const sound = makeSound(newSeed()), ui = mount([hudCss, itemsCss, metaCss, menuCss, talkCss]);
  // There is no world in the menu, and combat panels have nothing to show.
  const fight = (on: boolean): void => { for (const n of [hud.root, talkRoot]) if (n) n.style.display = on ? '' : 'none'; };
  const screens = makeScreens(ui.root, { sound: (n) => sound.ui(n), onChange: () => settle() }), notices = makeNotices(ui.root);
  const input = makeInput((x, y) => rig.ground(x, y), { onMenu, onLabels: () => hud.relabel() });
  const settle = (): void => {
    const on = !screens.open && !!live && !moving && (!bot || !!hands);
    // input forgets what is held when it turns off: let the bot release too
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
    if (shop) items.open(shop, { talk: story.remark(who) }); else if (who === 'tikhon') meta.trials(); else meta.abyss();
  }
  function onMenu(a: 'bag' | 'map' | 'pause'): boolean {
    if (screens.menu(a)) return true;
    if (!live || moving || screens.open) return false;
    if (a === 'bag') items.open('bag'); else if (a === 'map') openMap(live.sim, kit); else hud.pause();
    return true;
  }

  // ───────────── Saves and settings

  if (!found) document.querySelector('body > p[role=alert]')?.remove();
  const saved = found ?? await openNoSaves(screens, findHost);
  const info = await saved.info(), saves = makeSaves(saved), settings = ready ?? await loadSettings(saved), botText = info.bot ?? query.get('bot');
  if (botText) bot = readBot(botText);
  let botRest = 0;
  /** Own app, not a tab: sound without a click, exit closes the window. */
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
    lang(id) { if (id === language()) return; remember(settings, id); void finish().then(() => location.reload(), crash); },
  };
  const options = makeOptions(settings, gear, { read: readControls, doubles, label: input.label, capture: input.capture, cancelCapture: input.cancelCapture });

  // ───────────── Places

  /** Scenes open one at a time: they share the canvas. */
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

  /** World listener. While the world is off screen only the save knows about it. */
  // The scribe comes as itself, not as a function: the world keeps the listener, and through a foreign closure WebKit would hold the whole chain of former places.
  function ears(writer: Writer | null): { hear: (e: GameEvent) => void; of(s: Sim): Sim } {
    let mine: Sim | null = null;
    return { hear(e) { if (mine) owe(mine, e); writer?.hear(e); if (mine && live?.sim === mine) event(e, mine); }, of(s) { return (mine = s); } };
  }
  const world = (make: (o: SimOptions) => Sim, writer: Writer | null): Sim => { const e = ears(writer); return e.of(make({ extra, listeners: [e.hear] })); };

  /** Show the world and hand it to all screens. */
  const enter = (sim: Sim, writer: Writer | null, progress?: Progress): Promise<void> => turn(async () => {
    moving = true; settle();
    try {
      closeAll();
      live = { sim, writer, stage: await show(sim, progress) };
      await warmStand(picture.quality).catch((e: unknown) => console.error('inventory hero:', e));
      shown = 0; pending = null;
      fight(true);
      hud.world(sim); items.world(sim); meta.world(sim); story.world(sim); sound.world(sim);
      clock();
      writer?.use(sim);
      if (dev) Object.assign(window, { __sim: sim, __stage: live.stage });
    } finally { moving = false; settle(); }
  });

  /** Intro and credits over a stopped game. The bot and shots do not need them. */
  async function film(name: FilmName): Promise<FilmEnd> {
    if (bot || quick) return 'skip';
    const was = moving;
    moving = true; settle(); sound.song(name === 'credits' ? 'credits' : null);
    try { return await openCinema(document.body, name, { quality: picture.quality, calm: picture.calm, lessFlashes: picture.lessFlashes }).done; } finally { moving = was; settle(); sound.song(null); }
  }

  /** Credits after the last beacon. Interrupted midway: they play again. */
  async function credits(): Promise<void> {
    const at = live;
    if (!at || !owed(at.sim)) return;
    const how = await film('credits');
    // not watched to the end: Ignat will have their say by the fire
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
        // only live knows the former place: closed until the new world is built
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
        // the former run's results are shown by the "ended without you" window
        if (ended) setTimeout(() => void openEnded(screens, ended), 0);
      }
      if (got.copy) copyTaken(notices, got.copy);
      return 'ok';
    } catch (e) {
      console.error(e);
      await (writer as Writer | null)?.close();
      closeAll();
      fight(false);
      // the menu is left without a live view
      if (screens.open) backdrop(hung);
      return 'error';
    }
  }

  /** Live camp behind the menu. stage null: no beacons, the fire is dead. */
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
  /** "Auto": measure on the live menu picture, settings remember the answer. */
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

  /** All written: fade sound and ask the shell to close. */
  async function depart(): Promise<void> {
    await sound.close();
    try { await saved.quit(); } catch (e) { sound.reopen(); throw e; }
  }
  async function finish(): Promise<void> { await settings.flush(); if (live?.writer && !(await live.writer.flush())) throw new Error('The last save failed'); }
  /** "Save and quit" from pause: the app closes, in the browser we return to the menu. */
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

  // ───────────── World events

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

  // ───────────── Frame

  const meter = makeMeter(), tempo = makePace(), quick = readQuick(query);
  function step(): void {
    if (!live) { hall?.sim.step(idle(hall.sim)); return; }
    if (pending) return;
    const { sim } = live;
    // camera looks at the beacon: the hero waits, presses during this time are dropped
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
  /** Camp or a long stop without combat. */
  function quiet(now: number): boolean {
    const { w } = live!.sim, me = live!.sim.hero.actor();
    if (Math.hypot(me.x - me.px, me.z - me.pz) > 1e-3 || w.hero.combatUntil > w.time || rig.away || w.mod.campaign.lightAt) busyAt = now;
    return w.run.kind === 'camp' || now - busyAt > QUIET;
  }
  function frame(now: number): void {
    if (broken) return;
    // Frames arrive with a couple ms of jitter: without slack a 60 cap on a 60 Hz screen would lose frames.
    const idling = !live || loop.paused, limit = idling && (away || (live && now > calmAt)) ? REST_FPS : live ? (quiet(now) ? Math.min(fps || QUIET_FPS, QUIET_FPS) : fps) : Math.min(fps || MENU_FPS, MENU_FPS), early = limit > 0 && now < due - 4;
    if (!early) due = limit ? Math.max(due, now - 1000 / limit) + 1000 / limit : now;
    // until a distant frame the page sleeps: checks 120 times a second alone cost more than the pause
    if (idling && due - now > 16) nap = window.setTimeout(() => { nap = 0; requestAnimationFrame(frame); }, due - now - 10);
    else requestAnimationFrame(frame);
    if (early) return;
    if (moving || !(live || hall)) { loop.idle(now); return; }
    const from = performance.now();
    try { loop.frame(now); } catch (e) { crash(e); }
    meter.frame(now, performance.now() - from, () => (live ?? hall)!.stage.view.stats());
    if (shown >= SETTLED) window.__ready = true;
  }

  /** Error inside the game. The world may be half computed, so we do not write it: the disk keeps the last whole save. */
  function crash(e: unknown): void {
    if (broken) return;
    broken = true;
    console.error(e);
    canvas.style.opacity = '1';
    screens.closeAll();
    input.enabled = false;
    void confirm(screens, { title: t('The game tripped'), text: t`Your progress is safe up to the last save. Restart the game and it picks up from there. What happened: ${e instanceof Error ? e.message : String(e)}`, yes: t('Restart'), no: t('Close') }).then((yes) => (yes ? location.reload() : undefined));
  }

  // ───────────── Window

  addEventListener('resize', () => { const s = live?.stage ?? hall?.stage; if (s && !moving) fit(s); });
  // The renderer restores the picture by itself. Not restored in three seconds: write the world and reopen the page.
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
  // quality from the URL for one time, not written to settings
  const wanted = query.get('quality');
  if (quick && (wanted === 'low' || wanted === 'medium' || wanted === 'high')) repaint({ quality: wanted });
  if (info.recovered) pictureBack(notices);
  requestAnimationFrame(frame);

  if (quick) {
    await enter(world((o) => quickSim(quick, o), null), null).catch(crash);
    if (!quick.hud) ui.root.style.display = 'none';
  } else if (bot) {
    const places = await saves.list(), first = places[0], how = first.state === 'ok' ? 'continue' : 'new';
    const got = await cover(kit, { place: 'forest', title: t('Old Trail') }, (p) => enterSlot(1, how, p));
    if (got !== 'ok') crash(new Error(`The bot did not open slot 1: ${got}`));
  } else await openTitle(kit);
}
