import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { data } from '../../data/index.ts';
import { addContent } from '../../audio/content.ts';
import { createMixer, type Room } from '../../audio/core/mixer.ts';
import { createMusic, prepareMusic, type Intensity, type Stage, type Theme } from '../../audio/music/index.ts';
import { bpm } from '../../audio/music/score.ts';
import type { Resident } from '../../audio/worlds/sound.ts';
import { catalog } from '../../audio/sfx/catalog.ts';
import type { Bus } from '../../ui/menu/index.ts';
import { sounds } from '../../view/stage/index.ts';
import { makeOutput } from './output.ts';
import { makeVoices } from './voices.ts';

/** What a hit on a foe of one's world sounds like. */
const MATERIAL: Record<string, string> = { forest: 'bark', swamp: 'bark', mines: 'stone', pass: 'ice', city: 'cloth' };
/** World music: the marshes and mines themes are named their own way. */
const THEME: Record<Sim['map']['world'], Theme> = { camp: 'camp', forest: 'forest', swamp: 'marsh', mines: 'mine', pass: 'pass', city: 'city' };
const GROUND: Record<string, string> = { forest: 'grass', swamp: 'mud', mines: 'stone', pass: 'snow', city: 'stone', camp: 'grass' };
/** Voice of a similar foe while the content has none of its own. */
const VOICE: Record<string, string> = { rustle: 'rustle', spitter: 'spitter', shieldbearer: 'shield', candlesnuff: 'snuffer' };
/** How a place echoes. */
const ROOM: Record<string, Room> = { camp: 'camp', mines: 'cave', city: 'street' };
const PROP: Record<string, string> = { 'chest.open': 'chest', 'lantern.lit': 'lantern', 'deadlamp.lit': 'lantern', 'stash.open': 'salvage', 'mound.open': 'salvage', 'thicket.open': 'step.grass', 'rescue.free': 'upgrade' };
/** Meters between steps. Past FAR nothing is heard. */
const STEP = 1.35, FAR = 24;
/** This many ms on pause without music, and sound releases the system. */
const REST = 15_000;
/** Embers in a row ring ever higher, along the pentatonic scale. */
const LADDER = [0, 2, 4, 7, 9, 12].map((n) => 2 ** (n / 12)), STREAK = 0.9;

type Mixer = ReturnType<typeof createMixer>;
type Music = ReturnType<typeof createMusic>;

/**
 * Sound and music by world events. The browser allows sound only after a click: until then all piles up as wishes.
 *   sound.world(s) on a new place; sound.event(e) from the world listener; sound.frame(...) every frame.
 */
export function makeSound(seed: number) {
  addContent();
  const gains: Record<Bus, number> = { music: 1, combat: 1, ambient: 1, ui: 1, voices: 1 };
  const out = makeOutput();
  let mixer: Mixer | null = null, voices: ReturnType<typeof makeVoices> | null = null, music: Music | null = null, s: Sim | null = null, theme: Theme = 'camp', boss = '', walked = 0, x = 0, z = 0, state = '', focus = { x: 0, z: 0 }, streak = 0, gathered = -9, wary = -9, idle = 0;
  const tune = (): void => { if (!music) return; if (theme === 'camp' && s) music.setCampStage(Math.min(5, s.w.mod.campaign?.stage ?? 0) as Stage); music.setTheme(theme); mixer?.setRoom(s ? (s.w.run.kind === 'abyss' ? 'abyss' : ROOM[s.map.world] ?? 'open') : 'camp'); };
  function wake(): void {
    const c = out.open();
    if (!c) return;
    void (async () => {
      const made = createMixer(c, (voices = makeVoices(c)).buffers, voices.played);
      for (const b of Object.keys(gains) as Bus[]) made.buses[b].gain.value = gains[b];
      mixer = made;
      const bank = await prepareMusic(c);
      // the game may have closed sound while we prepared
      if (out.ctx !== c) return;
      music = createMusic(c, made.buses, bank, seed);
      tune(); out.set({});
    })().catch((e: unknown) => console.error(e));
  }
  document.addEventListener('visibilitychange', out.revive);
  navigator.mediaDevices?.addEventListener('devicechange', out.again);
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, { capture: true, passive: true });

  function play(id: string, at?: { x: number; z: number }, gain = 1, rate = 1): boolean {
    const kind = catalog.get(id);
    if (!kind) return false;
    if (!mixer) return true;
    if (idle) { idle = 0; out.set({ rest: false }); }
    if (!at) { mixer.play(id, { gain, rate }); return true; }
    const dx = at.x - focus.x, dz = at.z - focus.z, d = Math.hypot(dx, dz);
    // A windup from afar is heard almost as near: you dodge by it.
    const near = kind.priority === 3 ? Math.sqrt(Math.max(0, 1 - d / FAR)) : (1 - d / FAR) / (1 + (d / 14) ** 2);
    if (d < FAR) mixer.play(id, { pan: Math.max(-0.85, Math.min(0.85, dx / 14)), gain: gain * near, rate });
    return true;
  }
  /** Sound from content by event name: from the kind table or straight from the catalog. */
  const own = (key: string, at?: { x: number; z: number }): boolean => play(sounds[key] ?? key, at);
  const family = (slot: 'melee' | 'ranged'): string => s?.hero.weapon(slot)?.family ?? '';
  const voice = (def: string): string => VOICE[def] ?? (data.bosses[def] || data.guards[def] ? 'boss' : data.foes[def]?.weight === 'heavy' ? 'heavy' : 'rustle');
  const material = (def: string): string => sounds[`hit.${def}`] ?? (def === 'shieldbearer' ? 'metal' : MATERIAL[s?.map.world ?? 'forest'] ?? 'bark');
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
      case 'blocked': if (e.why === 'shield') play(`hit.${family('melee')}.metal.light`, e, 0.8); else if (e.why === 'mirror') own('parry', e); break;
      case 'windup':
        if (data.bosses[e.def] || data.guards[e.def] || data.foes[e.def]?.weight === 'heavy') music?.duck(e.time);
        if (!own(`windup.${e.id}`, e)) play(catalog.has(`${e.def}.windup`) ? `${e.def}.windup` : `${voice(e.def)}.windup`, e); break;
      case 'kill': if (!own(`kill.${e.def}`, e)) play(catalog.has(`${e.def}.death`) ? `${e.def}.death` : `${voice(e.def)}.death`, e); break;
      case 'noticed': { const a = s.actor(e.actor); wary = s.w.time; if (a && !own(`voice.${a.def}`, a)) play(`${voice(a.def)}.voice`, a); break; }
      case 'shot': if (!own(`shot.${e.def}`, e) && e.owner === me) { play(`${family('ranged')}.launch`); play(`${family('ranged')}.flight`); } break;
      case 'shotEnd': own(e.why === 'parried' ? 'parry' : `end.${e.def}`, e); break;
      case 'shield': { const a = s.actor(e.target); if (a) own(e.broken ? 'shield.broken' : 'shield.on', a); break; }
      case 'interrupted': { const a = s.actor(e.actor); if (a) own('stun', a); break; }
      case 'zone': own(`zone.${e.def}`, e); break;
      case 'wave': own(`wave.${e.state}`); break;
      case 'runOver': if (e.result === 'lost') own('lost'); break;
      case 'status': { const a = e.on && s.actor(e.target); if (a) play(e.status === 'fire' ? 'fire' : e.status === 'cold' || e.status === 'frozen' ? 'ice' : e.status === 'poison' ? 'poison' : e.status === 'stun' ? 'stun' : '', a, 0.6); break; }
      case 'dodge': if (e.actor === me) play('roll'); break;
      case 'flash': case 'potion': play(e.type); break;
      case 'artifact': if (!own(`artifact.${e.id}`)) play('lantern'); break;
      case 'denied': play('ui.error'); break;
      case 'prop': if (!own(`prop.${e.def}.${e.state}`, e)) play(PROP[`${e.def}.${e.state}`] ?? '', e); break;
      case 'cue': own(`cue.${e.id}`, e.actor || e.x || e.z ? e : undefined); if (e.id.startsWith('camp.cat.')) play('meow', e); break;
      case 'platform': { const p = s.platform(e.platform); if (p) own(`platform.${p.def}`, p); break; }
      case 'wall': if (e.def === 'gate' || e.def.startsWith('secret')) play('door'); break;
      case 'water': play('water'); break;
      case 'fall': play(e.ground === 'water' || e.ground === 'deep' ? 'water' : 'roll', e); break;
      case 'drop': { const it = s.w.drops.find((d) => d.id === e.drop)?.item; if (it) play(`loot.${it.rarity}`, e); break; }
      case 'pickup': if (e.kind === 'embers') { streak = s.w.time - gathered < STREAK ? streak + 1 : 0; gathered = s.w.time; play('embers', undefined, 0.8, LADDER[Math.min(streak, LADDER.length - 1)]); } else if (e.kind !== 'spark') play('ui.accept'); break;
      case 'embers': if (e.why === 'scrap') play('salvage'); break;
      case 'levelUp': play('level'); break;
      case 'achievement': case 'secret': play('upgrade'); break;
      case 'heroDown': play('death'); break;
      case 'revive': case 'rest': play('campfire'); break;
      case 'lit': play('beacon'); music?.stinger('beacon'); break;
      case 'bossStart': boss = e.def; if (e.def in bpm) theme = e.def as Theme; tune(); music?.setBossPhase(1); music?.stinger('danger'); break;
      case 'phase': own(`phase.${boss}`); music?.setBossPhase(Math.min(3, e.phase + 1) as 1 | 2 | 3); break;
      case 'bossEnd': boss = ''; music?.setBossPhase(undefined); theme = home(s); tune(); break;
    }
  }
  const home = (w: Sim): Theme => (w.w.run.kind === 'camp' || w.w.run.kind === 'abyss' ? w.w.run.kind : THEME[w.map.world]);

  return {
    event,
    /** The Mac shell allows sound without a click: menu music starts at once. */
    wake,
    ui: (id: string): void => pick([id]),
    /** null: menu. */
    world(next: Sim | null): void { s = next; boss = ''; theme = next ? home(next) : 'camp'; gathered = wary = -9; music?.setBossPhase(undefined); if (next?.w.run.kind === 'abyss') music?.setAbyssFloor(Number(next.w.run.level.replace(/\D/g, '')) || 1); const me = next?.hero.actor(); if (me) { x = me.x; z = me.z; } voices?.trim(); tune(); },
    /** Own music over the place: credits. null returns the place music. */
    song(t: Theme | null): void { theme = t ?? (s ? home(s) : 'camp'); tune(); },
    /** at: where the camera looks. */
    frame(at: { x: number; z: number }, still: boolean): void {
      focus = at;
      if (!mixer) return;
      out.watch();
      const mute = still && !!s && !gains.music && !gains.ambient;
      if (!mute) { if (idle) { idle = 0; out.set({ rest: false }); } } else if (!idle) idle = performance.now(); else if (idle > 0 && performance.now() - idle > REST) { idle = -1; out.set({ rest: true }); }
      const me = s?.hero.actor(), w = s?.w, low = !!me && me.hp > 0 && me.hp / me.maxHp < 0.3, now = `${still}${!s}${low}`;
      if (now !== state) { state = now; mixer.setState({ paused: still && !!s, menu: !s, lowHealth: low }); }
      if (!me || !w || !s) return;
      const fight = w.hero.combatUntil > w.time, mood: Intensity = boss ? 'boss' : fight ? 'combat' : w.time - wary < 6 ? 'alert' : 'calm';
      music?.setIntensity(mood); music?.setWarm(w.env.warm > 0.5);
      const d = Math.hypot(me.x - x, me.z - z);
      x = me.x; z = me.z;
      // a throw and a return to the campfire give no footsteps
      if (still || d > 1.5 || me.data.roll) return;
      walked += d;
      if (walked > STEP) { walked = 0; play(me.platform ? 'step.wood' : s.nav.ground(x, z) === 'shallow' ? 'step.water' : `step.${GROUND[s.map.world] ?? 'grass'}`, undefined, 0.8); }
    },
    volume(bus: Bus, gain: number): void { gains[bus] = gain; if (mixer && out.ctx) mixer.buses[bus].gain.setTargetAtTime(gain, out.ctx.currentTime, 0.03); },
    background(on: boolean): void { out.set({ background: on }); },
    /** Window lost focus or came back. */
    away(on: boolean): void { out.set({ away: on }); },
    /** Window minimized or restored. */
    hidden(on: boolean): void { out.set({ hidden: on }); },
    /** Before exit: fade and close. No longer than 0.6 s, throws no errors. */
    async close(): Promise<void> {
      await out.close((c) => { if (mixer) for (const b of Object.values(mixer.buses)) b.gain.setTargetAtTime(0, c.currentTime, 0.02); });
    },
    /** Exit failed: sound is needed again. */
    reopen(): void { music?.halt(); mixer = voices = music = null; state = ''; out.reset(); wake(); },
    speak: (who: Resident): void => music?.speak(who),
    get ready(): boolean { return !!music; },
  };
}
export type Sound = ReturnType<typeof makeSound>;
