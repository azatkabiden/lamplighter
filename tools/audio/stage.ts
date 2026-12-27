// Page for listen.ts: the real game with a bot sounds through the real makeSound, only the clock runs without real time.
import { makeSound } from '../../src/app/game/sound.ts';
import { addContent } from '../../src/audio/content.ts';
import { createMixer, prepare } from '../../src/audio/core/mixer.ts';
import { createMusic, prepareMusic, type Intensity, type Stage, type Theme } from '../../src/audio/music/index.ts';
import { barLength } from '../../src/audio/music/score.ts';
import { catalog } from '../../src/audio/sfx/catalog.ts';
import type { GameEvent } from '../../src/core/events.ts';
import type { Bus } from '../../src/ui/menu/index.ts';
import { data } from '../../src/data/index.ts';
import { makePlay } from '../bot/play.ts';
import { readPlan } from '../bot/scene.ts';

const RATE = 44100, STEP = 1 / 60;
const offline = OfflineAudioContext.prototype;
const pause = (ms = 0): Promise<void> => new Promise((ok) => { setTimeout(ok, ms); });
const send = (b: AudioBuffer): Float32Array[] => [0, 1].map((c) => b.getChannelData(c).slice());

/** Returns Int16 stereo as a base64 string: otherwise minutes of sound don't fit out of the page. */
function pack(channels: Float32Array[]): string {
  const pcm = new Int16Array(channels[0].length * 2), raw = new Uint8Array(pcm.buffer);
  channels.forEach((x, c) => x.forEach((v, i) => { pcm[i * 2 + c] = Math.round(Math.max(-1, Math.min(1, v)) * 32767); }));
  let s = '';
  for (let i = 0; i < raw.length; i += 16384) s += String.fromCharCode(...raw.subarray(i, i + 16384));
  return btoa(s);
}

/** One scene. skip: how many seconds to pass silently to the first fight; crowd: how many extra foes make noise around; mute: which buses are muted. */
export async function scene(words: string[], seconds: number, { skip = 0, fight = false, crowd = 0, mute = [], talk = -1 }: { skip?: number; fight?: boolean; crowd?: number; mute?: Bus[]; talk?: number } = {}) {
  const play = makePlay(readPlan(words)), g = play.game;
  let quiet = 0;
  while (quiet < 60 * 240 && (quiet < skip * 60 || (fight && g.s.w.actors.filter((a) => a.team !== 'hero' && Math.hypot(a.x - g.s.hero.actor().x, a.z - g.s.hero.actor().z) < 9).length < 3))) { if (!play.step()) break; quiet++; }
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  let built = 0, live = 0, most = 0, made = 0;
  const buffer = ctx.createBuffer.bind(ctx), source = ctx.createBufferSource.bind(ctx);
  Object.assign(ctx, {
    resume: async () => {}, suspend: async () => {},
    createBuffer: (...a: [number, number, number]) => { built++; return buffer(...a); },
    createBufferSource: () => { const s = source(); made++; live++; most = Math.max(most, live); s.addEventListener('ended', () => { live--; }); return s; },
  });
  // Music detects offline by startRendering and waits for manual bars. Hide it: let it behave as in the game.
  Object.setPrototypeOf(ctx, BaseAudioContext.prototype);
  let clock = (): void => {};
  const timer = window.setInterval, Real = window.AudioContext;
  Object.assign(window, { AudioContext: function () { return ctx; }, setInterval: (f: () => void) => { clock = f; return 0; } });
  const sound = makeSound(321);
  for (const b of mute) sound.volume(b, 0);
  sound.world(g.s);
  sound.wake();
  while (!sound.ready) await pause(20);
  for (let was = -1; was !== built;) { was = built; await pause(250); }
  Object.assign(window, { AudioContext: Real, setInterval: timer });
  const foes = Object.values(data.foes), pick = (n: number, i: number): number => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 * n;
  const total = Math.floor(seconds / STEP) - 1;
  let world = g.s, n = 0, ended = false;
  const quantum = 128 / RATE;
  const at = (i: number): number => Math.max(1, Math.round((i * STEP) / quantum)) * quantum;
  // Stops are set ahead in a batch two per frame forward, then each prepares the next.
  let next = offline.suspend.call(ctx, at(1));
  const done = offline.startRendering.call(ctx);
  for (let i = 1; i <= total; i++) {
    await next;
    if (!ended) ended = !play.step();
    if (g.s !== world) sound.world(world = g.s);
    if (!ended) for (const e of g.events) sound.event(e);
    const me = g.s.hero.actor();
    // Crowd: each foe strikes every 2.2 s, the hero hits six times a second, two die a second.
    if (crowd) for (let k = 0; k < crowd; k++) if ((i + Math.floor(pick(132, k))) % 132 === 0) { n++; const def = foes[Math.floor(pick(foes.length, k))], a = pick(6.28, n), r = 2 + pick(9, n + 7), attack = def.attacks[0]; sound.event({ type: 'windup', id: attack, def: def.id, x: me.x + Math.cos(a) * r, z: me.z + Math.sin(a) * r, time: 0.7 } as unknown as GameEvent); }
    if (crowd && i % 10 === 0) { n++; const def = foes[Math.floor(pick(foes.length, n))], p = { x: me.x + pick(3, n), z: me.z + pick(3, n + 3) }; sound.event({ type: 'hit', target: -1, source: g.s.w.hero.id, targetDef: def.id, amount: 20, kind: 'melee', crit: n % 7 === 0, heavy: n % 3 === 0, ...p } as unknown as GameEvent); if (n % 3 === 0) sound.event({ type: 'kill', def: def.id, ...p } as unknown as GameEvent); }
    if (talk >= 0 && (i * STEP) % 4 < STEP && i * STEP > talk) sound.speak('zahar');
    sound.frame(me, false);
    clock();
    if (i % 12 === 0) await pause();
    if (i < total) next = offline.suspend.call(ctx, at(i + 1));
    await offline.resume.call(ctx);
  }
  return { pcm: pack(send(await done)), most, made, left: live, ended, level: g.s.w.run.level };
}

/** One whole theme: bars bars, moods changes the mood from a bar. */
export async function tune(theme: Theme, bars: number, { stage = 5, moods = [], warm = false }: { stage?: number; moods?: [number, Intensity][]; warm?: boolean } = {}) {
  const long = barLength(theme), ctx = new OfflineAudioContext(2, Math.ceil((bars * long + 9) * RATE), RATE);
  const music = createMusic(ctx, createMixer(ctx, new Map()).buses, await prepareMusic(ctx), 321), starts: number[] = [], source = ctx.createBufferSource.bind(ctx);
  ctx.createBufferSource = () => { const s = source(), go = s.start.bind(s); s.start = (...a) => { if (!s.loop) starts.push(a[0] ?? 0); go(...a); }; return s; };
  music.setCampStage(stage as Stage); music.setWarm(warm);
  music.setIntensity(moods[0]?.[0] === 0 ? moods[0][1] : 'calm');
  music.setTheme(theme);
  for (let i = 1; i <= bars; i++) void ctx.suspend(0.04 + i * long - 0.075).then(() => { for (const [b, m] of moods) if (b === i) music.setIntensity(m); music.tick(); return ctx.resume(); });
  const out = await ctx.startRendering();
  return { pcm: pack(send(out)), long, starts };
}
/** Sounds one by one through the real mixer: compare weapons, materials, steps. */
export async function parade(ids: string[], gap: number) {
  addContent();
  const ctx = new OfflineAudioContext(2, Math.ceil((ids.length * gap + 1.5) * RATE), RATE), names = new Set(ids);
  const mixer = createMixer(ctx, prepare(ctx, [...catalog].filter(([id]) => names.has(id))));
  ids.forEach((id, i) => { if (id) mixer.play(id, { at: 0.1 + i * gap, variation: i % 4 }); });
  return { pcm: pack(send(await ctx.startRendering())) };
}
Object.assign(window, { stage: { scene, tune, parade } });
