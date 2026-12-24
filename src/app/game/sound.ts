import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { data } from '../../data/index.ts';
import { addContent } from '../../audio/content.ts';
import { createMixer, prepare } from '../../audio/core/mixer.ts';
import { createMusic, prepareMusic, type Intensity, type Stage, type Theme } from '../../audio/music/index.ts';
import { bpm } from '../../audio/music/score.ts';
import type { Resident } from '../../audio/worlds/sound.ts';
import { catalog } from '../../audio/sfx/catalog.ts';
import type { Bus } from '../../ui/menu/index.ts';
import { sounds } from '../../view/stage/index.ts';

/** Чем звенит удар по врагу своего мира. */
const MATERIAL: Record<string, string> = { forest: 'bark', swamp: 'bark', mines: 'stone', pass: 'ice', city: 'cloth' };
/** Музыка мира: у топей и штолен темы названы по-своему. */
const THEME: Record<Sim['map']['world'], Theme> = { camp: 'camp', forest: 'forest', swamp: 'marsh', mines: 'mine', pass: 'pass', city: 'city' };
const GROUND: Record<string, string> = { forest: 'grass', swamp: 'mud', mines: 'stone', pass: 'snow', city: 'stone', camp: 'grass' };
/** Голос похожего врага, пока у содержимого нет своего. */
const VOICE: Record<string, string> = { shoroh: 'rustle', plevun: 'spitter', schitnik: 'shield', svechkoduv: 'snuffer' };
const PROP: Record<string, string> = { 'chest.open': 'chest', 'lantern.lit': 'lantern', 'deadlamp.lit': 'lantern', 'stash.open': 'salvage', 'mound.open': 'salvage', 'thicket.open': 'step.grass', 'lever.on': 'door', 'rescue.free': 'upgrade' };
/** Метров между шагами. Дальше FAR не слышно. */
const STEP = 1.35, FAR = 24;

type Mixer = ReturnType<typeof createMixer>;
type Music = ReturnType<typeof createMusic>;

/**
 * Звук и музыка по событиям мира. Браузер пускает звук только после нажатия: до него всё копится в виде пожеланий.
 *   sound.world(s) на новом месте; sound.event(e) из слушателя мира; sound.frame(...) каждый кадр.
 */
export function makeSound(seed: number) {
  addContent();
  const gains: Record<Bus, number> = { music: 1, combat: 1, ambient: 1, ui: 1, voices: 1 };
  let ctx: AudioContext | null = null, mixer: Mixer | null = null, music: Music | null = null, s: Sim | null = null, theme: Theme = 'camp', boss = '', away = false, background = false, walked = 0, x = 0, z = 0, state = '', focus = { x: 0, z: 0 };
  const off = new AbortController();

  const hush = (): void => { if (!ctx) return; if (away && !background) void ctx.suspend(); else void ctx.resume(); };
  const tune = (): void => { if (!music) return; if (theme === 'camp' && s) music.setCampStage(Math.min(5, s.w.mod.campaign?.stage ?? 0) as Stage); music.setTheme(theme); };
  function wake(): void {
    if (ctx) return;
    off.abort();
    const c = (ctx = new AudioContext());
    // звуки готовятся порциями по кадру: нажатие не должно подвесить игру
    void (async () => {
      const buffers = await soon(c);
      mixer = createMixer(c, buffers);
      for (const b of Object.keys(gains) as Bus[]) mixer.buses[b].gain.value = gains[b];
      const bank = await prepareMusic(c);
      music = createMusic(c, mixer.buses, bank, seed);
      tune(); hush();
    })().catch((e: unknown) => console.error(e));
  }
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, { signal: off.signal, capture: true });

  function play(id: string, at?: { x: number; z: number }, gain = 1): boolean {
    if (!catalog.has(id)) return false;
    if (!mixer) return true;
    if (!at) { mixer.play(id, { gain }); return true; }
    const dx = at.x - focus.x, dz = at.z - focus.z, d = Math.hypot(dx, dz);
    if (d < FAR) mixer.play(id, { pan: Math.max(-0.85, Math.min(0.85, dx / 14)), gain: (gain * (1 - d / FAR)) / (1 + (d / 14) ** 2) });
    return true;
  }
  /** Звук из содержимого по имени события. */
  const own = (key: string, at?: { x: number; z: number }): boolean => { const id = sounds[key]; return id ? play(id, at) : false; };
  const family = (slot: 'melee' | 'ranged'): string => s?.hero.weapon(slot)?.family ?? '';
  const voice = (def: string): string => VOICE[def] ?? (data.bosses[def] || data.guards[def] ? 'boss' : data.foes[def]?.weight === 'heavy' ? 'heavy' : 'rustle');
  const material = (def: string): string => sounds[`hit.${def}`] ?? (def === 'schitnik' ? 'metal' : MATERIAL[s?.map.world ?? 'forest'] ?? 'bark');
  const pick = (options: readonly string[]): void => { for (const id of options) if (play(id)) return; };

  function event(e: GameEvent): void {
    if (!s) return;
    const me = s.w.hero.id;
    switch (e.type) {
      case 'swing': if (e.actor === me) play(`swing.${family('melee')}`); break;
      case 'touch': { const a = s.actor(e.actor); if (a) own(`touch.${e.id}`, a); break; }
      case 'hit': {
        if (e.target === me) { play('hurt', undefined, Math.min(1, 0.6 + e.amount / 60)); break; }
        if (e.source !== me || e.kind === 'status') break;
        const strength = e.crit ? 'crit' : e.heavy ? 'heavy' : 'light';
        if (e.kind === 'ranged') play(`${family('ranged')}.impact`, e); else play(`hit.${family('melee')}.${material(e.targetDef)}.${strength}`, e, e.secondary ? 0.5 : 1);
        break;
      }
      case 'blocked': if (e.why === 'shield') play(`hit.${family('melee')}.metal.light`, e, 0.8); break;
      case 'windup': if (!own(`windup.${e.id}`, e)) play(catalog.has(`${e.def}.windup`) ? `${e.def}.windup` : `${voice(e.def)}.windup`, e); break;
      case 'kill': if (!own(`kill.${e.def}`, e)) play(catalog.has(`${e.def}.death`) ? `${e.def}.death` : `${voice(e.def)}.death`, e); break;
      case 'noticed': { const a = s.actor(e.actor); if (a && !own(`voice.${a.def}`, a)) play(`${voice(a.def)}.voice`, a); break; }
      case 'shot': if (!own(`shot.${e.def}`, e) && e.owner === me) play(`${family('ranged')}.launch`); break;
      case 'shotEnd': own(`end.${e.def}`, e); break;
      case 'status': { const a = e.on && s.actor(e.target); if (a) play(e.status === 'fire' ? 'fire' : e.status === 'cold' || e.status === 'frozen' ? 'ice' : e.status === 'poison' ? 'poison' : '', a, 0.6); break; }
      case 'dodge': if (e.actor === me) play('roll'); break;
      case 'flash': case 'potion': play(e.type); break;
      case 'artifact': if (!own(`artifact.${e.id}`)) play('lantern'); break;
      case 'denied': play('ui.error'); break;
      case 'prop': if (!own(`prop.${e.def}.${e.state}`, e)) play(PROP[`${e.def}.${e.state}`] ?? '', e); break;
      case 'cue': own(`cue.${e.id}`, e); break;
      case 'platform': { const p = s.platform(e.platform); if (p) own(`platform.${p.def}`, p); break; }
      case 'wall': if (e.def === 'gate' || e.def.startsWith('secret')) play('door'); break;
      case 'water': play('water'); break;
      case 'fall': play(e.ground === 'water' || e.ground === 'deep' ? 'water' : 'roll', e); break;
      case 'drop': { const it = s.w.drops.find((d) => d.id === e.drop)?.item; if (it) play(`loot.${it.rarity}`, e); break; }
      case 'pickup': if (e.kind === 'embers') play('embers', undefined, 0.8); else if (e.kind !== 'spark') play('ui.accept'); break;
      case 'embers': if (e.why === 'scrap') play('salvage'); break;
      case 'levelUp': play('level'); break;
      case 'achievement': case 'secret': play('upgrade'); break;
      case 'heroDown': play('death'); break;
      case 'revive': case 'rest': play('campfire'); break;
      case 'beacon': play('beacon'); music?.stinger('beacon'); break;
      case 'bossStart': boss = e.def; if (e.def in bpm) theme = e.def as Theme; tune(); music?.setBossPhase(1); music?.stinger('danger'); break;
      case 'phase': own(`phase.${boss}`); music?.setBossPhase(Math.min(3, e.phase + 1) as 1 | 2 | 3); break;
      case 'bossEnd': boss = ''; music?.setBossPhase(undefined); theme = home(s); tune(); break;
    }
  }
  const home = (w: Sim): Theme => (w.w.run.kind === 'camp' || w.w.run.kind === 'abyss' ? w.w.run.kind : THEME[w.map.world]);

  return {
    event,
    /** Оболочка Mac пускает звук без нажатия: музыка меню начинается сразу. */
    wake,
    ui: (id: string): void => pick([id]),
    /** null: меню. */
    world(next: Sim | null): void { s = next; boss = ''; theme = next ? home(next) : 'camp'; music?.setBossPhase(undefined); if (next?.w.run.kind === 'abyss') music?.setAbyssFloor(Number(next.w.run.level.replace(/\D/g, '')) || 1); const me = next?.hero.actor(); if (me) { x = me.x; z = me.z; } tune(); },
    /** Своя музыка поверх места: титры. null вернёт музыку места. */
    song(t: Theme | null): void { theme = t ?? (s ? home(s) : 'camp'); tune(); },
    /** at: куда смотрит камера. */
    frame(at: { x: number; z: number }, still: boolean): void {
      focus = at;
      if (!mixer) return;
      const me = s?.hero.actor(), w = s?.w, low = !!me && me.hp > 0 && me.hp / me.maxHp < 0.3, now = `${still}${!s}${low}`;
      if (now !== state) { state = now; mixer.setState({ paused: still && !!s, menu: !s, lowHealth: low }); }
      if (!me || !w || !s) return;
      const fight = w.hero.combatUntil > w.time, mood: Intensity = boss ? 'boss' : fight ? 'combat' : 'calm';
      music?.setIntensity(mood); music?.setWarm(w.env.warm > 0.5);
      const d = Math.hypot(me.x - x, me.z - z);
      x = me.x; z = me.z;
      // бросок и возврат к привалу шагов не дают
      if (still || d > 1.5 || me.data.roll) return;
      walked += d;
      if (walked > STEP) { walked = 0; play(me.platform ? 'step.wood' : `step.${GROUND[s.map.world] ?? 'grass'}`, undefined, 0.8); }
    },
    volume(bus: Bus, gain: number): void { gains[bus] = gain; if (mixer && ctx) mixer.buses[bus].gain.setTargetAtTime(gain, ctx.currentTime, 0.03); },
    background(on: boolean): void { background = on; hush(); },
    /** Окно ушло из фокуса или вернулось. */
    away(on: boolean): void { away = on; hush(); },
    speak: (who: Resident): void => music?.speak(who),
    get ready(): boolean { return !!music; },
  };
}
export type Sound = ReturnType<typeof makeSound>;

/** Заготовить звуки, не занимая кадр целиком: prepare делает весь каталог разом, поэтому идём по частям. */
async function soon(c: AudioContext): Promise<Map<string, AudioBuffer[]>> {
  const out = new Map<string, AudioBuffer[]>(), all = [...catalog];
  let from = performance.now();
  for (const one of all) {
    for (const [id, b] of prepare(c, [one])) out.set(id, b);
    if (performance.now() - from > 5) { await new Promise((ok) => setTimeout(ok)); from = performance.now(); }
  }
  return out;
}
