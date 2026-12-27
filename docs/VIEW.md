# How content gets on screen

A look folder exports `look: ViewContent` from its `index.ts`. All folders are already connected in `src/view/stage/content.ts`, do not change the list. Types with explanations: `src/view/stage/types.ts`. A model is the name of a file from `public/models` without the extension ([MODELS](MODELS.md)).

## See your own work

`/?level=1-1&seed=3` opens a place at once, without the menu and saves. Screenshot: `node tools/shot.ts '/?level=1-1&seed=3&spot=chest' --size 1920x1080 --out T50/chest.png` (the file goes to `shots/`, console errors fail the command).

| Word | What it does |
|---|---|
| `level` | `1-1` … `5-3` or `camp`; worlds without their own pieces use trial ones |
| `seed`, `difficulty` | map seed; `dusk`, `night`, `dark` |
| `stage`, `beacons` | camp stage 0…5 or the number of beacons |
| `spot`, `n` | stand at a map spot: `start`, `foe`, `chest`, `beacon`, `lamp`… or by tag; `n` is the number counting from zero |
| `foes` | put foes nearby: `foes=rustle:6,bushling:2` |
| `props` | prop states: `props=chest:open` |
| `gear` | put on: `gear=hammer,bow` or the name of a legendary |
| `warm` | `warm=1`: the beacon is already lit |
| `quality`, `hud`, `speed` | `low`, `medium`, `high`; `hud=0` without the combat screen; `speed=5` faster |
| `lang` | `en` or `ru`, whatever the settings say |
| `bot` | `bot=medium:1`: a bot from `tools/bot` plays, kind and seed; without `level` it goes through the real menu and the saves of slot 1 |

In the development console: `__sim` the world, `__stage` the scene, `__game` settings, sound and camera. `__ready` means the place is drawn. In the built game `?dev` turns them on.

Common rules:

- The key is `def` from sim. If there is an entry, the scene loads the model, places it, smooths the motion and removes it by itself. If there is none, a purple placeholder with a yellow cap stands there, with one warning in the development console, `no mobs.bushling`.
- `'chest@swamp'` beats `'chest'`: this way a thing changes from place to place. `'camp.*'` fits everything with that beginning. Places: `forest swamp mines pass city camp abyss`.
- Only the models of the needed level are loaded: the place, map villagers, foes of the world, the guardian or boss, worn items.
- The look changes nothing in the sim world. Do not create objects in frame functions (`move`, `update`).
- The angle `face` from sim goes into the turn by itself, the model looks toward +Z.

## Foe

```ts
// src/view/mobs/forest/index.ts
import { mobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { MobLook, ViewContent } from '../../stage/types.ts';
import { BUSHLING, PAWS } from './bushling.ts';              // motions modeled on src/view/anim/rustle.ts

const bushling: MobLook = {
  model: 'mobs/forest/bushling',
  kind: (bones) => mobKind(skeleton(bones), BUSHLING, { stride: 1.4, paws: PAWS }),
};
export const look: ViewContent = {
  mobs: { bushling },
  fx: [{ effects: { 'touch.bushling.lunge': { … } }, matter: { bushling: 'bark' } }],
  sounds: { 'windup.bushling.lunge': 'bushling.windup', 'kill.bushling': 'bushling.death' },
};
```

The state chooses the motion by name:

| What is in the world | Motion | If it is missing |
|---|---|---|
| stands, walks | `idle`, `run` | required |
| attack `bushling.lunge` | `'bushling.lunge'`: −1 start of the windup, 0 touch, 1 end | an error in the development console |
| death | `death`, lies for `death` seconds | required |
| sleeps (`ai.state` `sleep`) | `sleep`, looping | `idle` twice as slow, eyes lower |
| appeared | `spawn`, 0.6 s | grows out of the ground |
| stunned, frozen | `stun`, looping | sways |
| in the air | `air`, looping | `idle` at the height `air` |
| underground and back | `dig`, `out` | goes down, comes up |
| signal `cue` with this foe: `bushling.rustle` | the name after the dot: `rustle`, `value` seconds (0: 0.6 s). A windup matters more | nothing |

One kind in five worlds: `{ rustle: base, 'rustle@swamp': { ...base, model: 'mobs/common/rustle-swamp' } }`. An elite grows by 25% and gets the trait color by itself, with its own patterned model (`elite`) too. Boneless things (a shield, a candle): `parts` with a `when` condition. The unusual (a boss made of pieces, a swarm): `make`, an example is below.

## Prop, building, door, small thing, platform, zone, villager

All have the same entry, `ThingLook`, the sections differ: `props`, `walls`, `decor`, `platforms`, `zones`, `people`, `drops`.

```ts
export const look: ViewContent = {
  props: {
    chest: {                                               // states: idle, open
      model: 'forest/chest',
      parts: [{ model: 'forest/chest-lid', at: [0, 0.5, -0.3], move(out, t, f) { out.pitch = t.state === 'open' ? -1.9 * Math.min(1, (f.time - t.since) / 0.35) : 0; } }],
    },
    brazier: { model: 'pass/brazier', lamp: { lit: { at: [0, 1.1, 0], color: '#ff9a4a', power: 14, range: 8, flicker: 0.12 } } },   // a lamp only in the lit state
    trunk: { model: ['forest/trunk-a', 'forest/trunk-b'], still: true, tall: 1.8 },   // does not move: merge it
  },
  walls: { 'camp.forge': { model: 'camp/forge', still: true, tall: 4 }, 'secret.crack': { model: 'forest/crack', fit: 'width', size: 4 } },
  decor: { logs: { model: 'forest/logs', still: true } },
  platforms: { raft: { model: 'swamp/raft' } },            // t.moving, t.w × t.d
  zones: { bush: { model: 'forest/bush', fit: 'radius', size: 1, move(out, t, f) { out.roll = 0.03 * Math.sin(f.clock * 7 + t.id); } } },
  people: { zahar: { model: 'people/zahar', kind: zaharKind, act: (t, f) => (Math.floor(f.clock / 9) % 3 ? null : 'hammering') } },
};
```

- No skeleton is needed while parts are enough: `parts` turn around `at` with the `move` function. With bones: `kind`, the motion is named after the state of the thing (`open`), a looping one goes round, an ordinary one reaches the end and holds.
- A `cue` signal without a creature (`actor` 0) goes to the thing or zone standing at its point: `t.cue` is the name after the dot (`rustle` of `forest.rustle`), `t.cueAt` is when. A shiver in `move`: `out.roll = 0.05 * Math.exp(-5 * (f.time - t.cueAt)) * Math.sin(f.clock * 30)`.
- Everything taller than a meter (a thing, wall, tree, bush) becomes transparent by itself in front of the hero and foes nearby: the scene measures the silhouette from the model. Only things with bones and `make` do not fade. A threat does not fade all the way, otherwise it could not be seen: `pale: { hot: 0.78, run: 0.78 }`, a share per state (minecart).
- `still` puts it into the merge: almost free, but it cannot be moved. It can disappear, that costs more: a piece nearby is rebuilt. Do not merge a thing with a reach over ±12 m (including `scale`): its edge will not fit into the numbers of the piece and will turn inside out.
- `ground.round` cuts the ground off in an arc around the boss: a round hall on the tower. The cut is hidden by the skirt of the hall itself (`city/hall-skirt`).
- The scene puts a lamp on a prop with `light > 0` by itself. Your own: `lamp`, one or per state.
- Roads, fences and house walls longer than the model: `fit: 'width'`, `size` is the width of the model.

## Place: ground, walls, plants, bridge

```ts
// src/view/worlds/forest/index.ts
import { edges, type ViewContent } from '../../stage/types.ts';

export const look: ViewContent = { places: { forest: {
  ground: { bumps: 0.06, road: 2 },
  walls: {
    high: [{ model: 'forest/wall', long: 2.4, deep: 0.7, high: 1.9 }, { model: 'forest/rock', long: 1.8, deep: 1.4, high: 1.6, weight: 2 }],
    low: [{ model: 'forest/log', long: 2, deep: 0.5, high: 0.6 }],
  },
  bridge: { model: 'forest/bridge', long: 2, deep: 3, high: 0.4 },
  scatter: [
    { model: 'forest/pine', per: 9, apart: 1.7, step: 1, height: 6, shadow: true, size: [0.8, 1.25],
      thick: (a) => (a.wall < 0.3 || a.outside > 0 ? 1 : 0) },                         // only in walls and beyond the edge
    { model: ['forest/grass-a', 'forest/grass-b'], per: 420, grass: true, step: 1, height: 0.4, thick: edges },
    { model: 'forest/mushroom', per: 14, height: 0.3, thick: (a) => edges(a) * (a.patch > 0.6 ? 1 : 0.1) },
  ],
} } };
```

`Around` is the distances from a point to a wall, water, road, combat spot and map edge, and smooth noise. The rule “sparser around combat, denser at the edges” is ready: `edges(a)`. The road, banks, clearings, ground color, water and weather are made by the scene and `src/view/world` themselves, slanted walls are laid along the segment.

## Hero items

```ts
export const look: ViewContent = {
  weapons: { sword: { model: 'melee/sword', trail: { from: [0, 0.35, 0], to: [0, 1.15, 0], ink: 'light' } }, bow: { model: null, offhand: 'ranged/bow' }, daggers: { model: 'melee/daggers', offhand: 'melee/daggers' } },
  armor: { knight: { model: 'armor/knight' } },
  shots: { disc: { model: 'ranged/disc-shot', spin: { how: 'flat', speed: 4 } }, crossbow: { model: 'ranged/bolt' } },   // without spin it flies nose first
  held: { hook: 'artifacts/hook' },                        // in the left hand for the time of the gesture
  props: { 'artifact.gate': { model: 'artifacts/gate' } }, // what an artifact puts on the ground
};
```

A weapon is looked up like this: the legendary (`winter`), then the rare item (`'sword.rare'`), then the family (`sword`). A set without an entry takes the ordinary clothes. Effects still draw a bright head and a tail for a projectile with a model: if they are not needed, give the projectile its own entry in `fx`.

## Effects and sound

- `fx`: books from `src/view/fx/look.ts`, played by themselves by event name (`touch.<attack>`, `kill.<foe>`, `prop.<def>.<state>`, `cue`).
- `sounds`: the same event name → a sound. Ready ones: `src/audio/sfx/catalog.ts`. Add a new one in `src/audio/<your folder>/index.ts`:

```ts
import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'
export const sounds: SoundContent = { 'bushling.windup': { patch: new Patch().air(0, .4, 900, 2, .1), peak: .3, priority: 3 } }
```

Without an entry the common sound plays: the windup by the foe's weight, the material by the world, steps by the ground.

## Your own function

```ts
mobs: { 'boss.toad': { model: 'boss/toad', uses: ['boss/toad-tongue'], make(kit, a) {
  const body = kit.copy('boss/toad', 'mob'), tongue = kit.copy('boss/toad-tongue', 'prop'), mob = new Mob(kindOf(kit.model('boss/toad').bones!), a.id);
  return {
    death: 3,
    update(a, at, f) { mob.update(at.x, at.z, at.turn, null, f.dt); mob.write(body.bones, body.actor.row); body.actor.position.set(at.x, at.y, at.z); … },
    flinch(dx, dz, force) { mob.flinch(dx, dz, 0, force); },
    free() { body.free(); tongue.free(); },
  };
} } }
```

Things (`ThingLook.make`) and projectiles (`ShotLook.make`) have the same.

## Combat feel

The scene does it by itself, for any foe and weapon: `src/view/feel`. All numbers are in `rules.ts`: the freeze by weapon tag, crit, finishing blow, heavy hit, hit on the hero, broken shield, camera kick and shake.

- The world does not stop. The picture looks at a snapshot of the previous step and then catches up in 80 ms. So after every `sim.step` the app calls `stage.step()`, and gives events to `stage.on(e)` inside the step.
- In `move`, `make` and `update` read the world and time only from what came in the arguments, not from `__sim`: during a freeze they differ. `f.dt` is 0 in a freeze, `f.real` always runs.
- Your own body (`make`) also gets the flash, shiver, knockback and the flight of the finished: the place is already shifted in `at`, the flash is in `at.flash` (0…1), pass it on to your copies: `body.actor.flash = at.flash ?? 0`.
- The boss died: the camera is shifted toward it for 5 s, the player keeps control (`WATCH`). The beacon was lit (event `lit`): the camera goes to it and comes back (`TOUR` in `src/view/camera`), obstacles do not fade meanwhile, the player's input is dropped. With “Less motion” the camera stays with the hero.
- Settings: “Less motion” removes the kick, shake and shiver and halves the flight, “Fewer bright flashes” leaves a third of the flash, “Shake” turns off only the camera.
- A new weapon needs a row in `LIGHT`, otherwise the freeze will be like the sword's.

## Signals to screens

A `cue` with these names opens a game screen (`src/app/game/index.ts`): `camp.chest`, `camp.board`, `camp.trials`, `camp.abyss`, `camp.book`, `camp.decor` and `abyss.rest`, the Abyss campfire. The last one is sent by `src/sim/abyss` when the floor is cleared and `s.w.mod.abyss` is ready: `s.emit('cue', { id: 'abyss.rest', actor: 0, x, z, value: floor })`. The bot does not open screens.
