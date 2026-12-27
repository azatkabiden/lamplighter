# Models and motions

A model is a file `models/<folder>/<name>.model.ts`. The build turns it into `public/models/<folder>/<name>.bin` and checks it at once. There are no models from the internet and no hand-made meshes. File format and render calls: [RENDER](RENDER.md). Style: [STYLE](STYLE.md). Budgets: [ARCHITECTURE](ARCHITECTURE.md).

## A new model in five steps

1. Create the file. Meters, zero on the ground, Y up, facing +Z, +X is the model's own left.
2. `node tools/bake/run.ts props/barrel` bakes only what changed. Flags: `--parts` triangles by part, `--force` anew.
3. Fix everything printed after `✗`. A model with violations will not pass the ticket.
4. Look at the screenshot next to the reference: `node tools/bake/shot.ts out=shots/T00/barrel.jpg who=props/barrel cam=front,right,game warm=0,1 cols=3`.
5. `node tools/check.ts --ticket <yours>`.

A whole example: a barrel (the project has no such file).

```ts
// Barrel: staves in a circle, two iron hoops, a sunken lid.
import { at, define, plank, prism, rng, TAU, tint, torus, type Part } from '../kit/index.ts';

const H = 0.9, N = 10, R = 0.35;
function parts(): Part[][] {
  const r = rng(7), staves: Part[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, x = Math.sin(a), z = Math.cos(a);
    // from point to point; 0.115 and 0.028 are half the width and thickness; z: where the face of the board looks
    staves.push(plank([x * R, 0, z * R], [x * R, H * r.r(0.97, 1), z * R], 0.115, 0.028, { name: 'stave', z: [x, 0, z], col: tint('#8a5a34', r), tris: 90 }));
  }
  const hoop = (y: number): Part => ({ name: 'hoop', n: at(torus(R + 0.048, 0.016, 0.035, 0.008), [0, y, 0]), mat: 'metal', col: '#6d6a72', h: 0.014, tris: 220, wear: 0.02 });
  const lid: Part = { name: 'lid', n: at(prism(0.05, 0.33, 0.33, N, 0.01), [0, 0.78, 0]), mat: 'wood', col: '#6f4728', h: 0.02, tris: 80 };
  return [staves, [hoop(0.2), hoop(0.68), lid]];
}
export default define({ kind: 'prop', size: [0.83, 0.9, 0.83], options: { ground: 0 }, parts });
```

### The `define` passport

| Field | What |
|---|---|
| `kind` | The kind, it sets the triangle limit: `prop` 8000, `weapon` 6000, `tree` 9500, `small` 8000, `normal` 10,000, `heavy` 20,000, `boss` and `house` 40,000. Make small things much cheaper, your own limit: `tris` |
| `size` | Width, height, depth in meters. Tolerance 6%, your own: `slack` |
| `options.ground` | `0` if the thing stands on the ground: the bottom darkens, touching the ground counts as support |
| `options.symmetric` | Check mirror symmetry in x |
| `options.ao` | Occlusion range: 1 a thing, 1.2 a house, 1.7 a giant |
| `bones`, `points`, `reach` | Bones, named places, how far motions go beyond the size |
| `lods`, `parts(lod)` | More than one step for trees, scattered small things and crowd foes. One of them is always in the frame: 0 or the one in the scatter's `step`; the next one goes into the shadow and to Low |

### A `Part`

Shape `n`, material `mat` (the `MAT` list in [RENDER](RENDER.md)), color `col`. The rest is optional.

- `h` grid step: 0.01 a small thing, 0.015 ordinary, 0.03–0.04 large. A part thinner than two steps disappears. Half the step bakes four times longer.
- `tris` for smooth and carved shapes. `facets` and `bev` for chopped ones: that many facets, each with a bevel. `bev: 0` is without a bevel, 7 times cheaper.
- `wear` the width of the worn edge. `X` the axes of the part, so that wood grain runs along it. `seed` the shift of the painting.
- `mirror: true` adds a reflection in x, `.L` bones become `.R`.
- `glow`, `shine` glowing. `group: 'leaf'` and `sway` for foliage, `'glass'` for glass.
- `loose` is allowed to float, `tuck` the cloth is tucked in, `asym` need not be symmetric.

Shapes take their sizes differently, check the table: an error of a factor of two is visible only on the screenshot.

| Shape | Arguments |
|---|---|
| `box(a, b, c, k)` | **Halves** of the width, height, depth, centered at zero. `k` rounding of the edges |
| `ell(a, b, c)` | Semi-axes of an ellipsoid |
| `fell(a, b, c, n, k, seed)` | Semi-axes, so also halves; `n` facets. The facets cut the shape, so it is slightly smaller than the semi-axes |
| `prism(L, r0, r1, sides, k)` | The **full** length, stands from y = 0 to y = L; radii at the bottom and top |
| `poly(planes, k, r)` | Planes `[nx, ny, nz, distance from zero]`: the body is on the inner side of all of them at once. The normal can have any length, the distance is in the same units. `r` is the radius of a sphere that surely holds the body |
| `plank(from, to, a, b)` | Ends as points, `a` and `b` are **halves** of the width and thickness |

Ready style techniques are in `models/kit/shapes.ts`: `masonry` a wall, `stone`, `plank`, `mossPads`, `claws`, `conifer`. Shapes and composition are in `sdf.ts`: `box ell prism limb tube torus cone fell blade`, `U` fuse, `sub` subtract, `cut` cut off, `at` place, `disp` ripple. Sheets, ropes and leaves are in `sheet.ts`: `sheet rope strip`, draping cloth on a body `drape`. Randomness only from `rng(seed)`: on a repeat the file must match to the byte.

Samples: `forest/wall` masonry, `forest/pine` a tree with steps, `melee/hammer` a weapon, `mobs/common/rustle` a foe, `hero/body` cloth.

### What an error means

| Message | Cure |
|---|---|
| `floating: …` | The part touches nothing. Sink it into its neighbor by 5–10 mm |
| `a hole, open edges` | Something was cut away that a neighbor should have covered. Give the part more `tris`, a smaller `h` or `cull: false` |
| `inverted faces` | The shape is thinner than the step or the `disp` ripple is too steep. Smaller `h`, weaker ripple, more `tris` |
| `empty part` | `h` is larger than the part itself |
| `fabric inside the body` | A larger `gap` of `drape`, or `tuck: true` if it is intended |
| `width … but the passport says` | An error in the size or in `size` |
| `asymmetric` | `mirror` instead of two similar parts, otherwise `asym` |
| `bone … moves nothing` | An extra bone or a typo in `bone` |
| `triangles …` | `--parts` shows who ate them. First hide the excess under a neighbor and reduce small things |

## Viewing

Page: `npx vite` and `/dev/models.html`. Any model, camera, cold and warm, any motion frame by frame. The address remembers the choice.

Screenshots as a sheet: `node tools/bake/shot.ts out=file who=… act=… t=… cam=… warm=0,1`. Comma-separated lists are multiplied, `t=all:8` is eight frames over the whole motion, `act=run+flash` a flash while running (running is `walk run side back diagonal away`), `ref=file` puts the reference next to it, `bare` removes the forest. Cameras: `game close hero face front left right rear hands head`. `turn` and `zoom` rotate and zoom in.

`who`: a model name, `hero`, `hero:melee/sword` the hero with another item, `hero:hero/knight` in armor, both together `hero:melee/sword:hero/knight`.

## Weapons

1. The handle along Y, the center of the palm at zero, the working part up, the tail down. The striking side is +X or +Z, wherever the stance's `face` looks. The handle in the grip is not thicker than `GRIP_R` (0.041 m) from `src/view/hero/rig.ts`, the fist is sculpted for it, and at its thickest place not thinner than it by more than 3 mm. The hammer's wood is 0.0385, and the turn of the wrapping reaches exactly `GRIP_R`: the fingers lie on the wrapping. Free space for the fist: from −0.13 to 0.13 m.
2. `kind: 'weapon'`, one bone `{ name: 'root', parent: -1, at: [0, 0, 0] }`, `points: { grip, grip2, hit }`. File `models/melee/<family>.model.ts`, variants with a hyphen: `sword-frost`.
3. The family stance already exists in `src/view/hero/holds.ts` (`HOLDS`) for all 13 kinds and is fitted to a rough shape. Compare it with the ready model.
4. Strikes: `addMoves(HOLDS.sword.base, { 'sword.0': { keys: […] }, … })` in your own file nearby: `src/view/hero/sword.ts`, it imports `holds.ts` and `moves.ts`. The check, the fitting and the viewer find all such files by themselves; the game gets it through the line `import './sword.ts';` in `src/view/hero/index.ts`: without it a test fails. The number is as in `hits`.
5. In the game: `heroView.arm('sword', model)`. Pass the second dagger and the second glove as the third argument. The whole bow goes there too, and its `weapon` is `null`. Add the ready model to `MODELS` in `src/view/hero/stand.ts` (`'melee/sword'`, for a legendary with its own look `'melee/<legendary>'`): without this the inventory will not show it.

### Another model on the same strikes (legendaries)

1. The model `models/melee/<legendary>.model.ts` from the parts of `models/melee/parts.ts` (blades, shafts, rings, coal), the palm at zero and the sizes of the family: length and thickness at the palms as in `melee/<family>`, then the grip, strikes and roll are already fitted.
2. Connect: `look.weapons['<legendary>'] = { model: 'melee/<legendary>', family: '<family>' }` in your folder (`offhand` too for a pair), the name in `MODELS` in `stand.ts`. Check: `node tools/bake/grip.ts weapon=melee/<legendary> family=<family> hard`, then the same with `new hard`.
3. The censer's chain is the bones `chain0…chain4` and `bowl`, the sizes are in `CHAIN` of `src/view/hero/flail.ts`: build through `models/melee/thurible.ts`, the bowl not wider than 0.15 m, and the chain will move by itself.

### Ranged weapons

- Models in `models/ranged`, common and `-rare`. The shot comes as an event at the moment of the press, so the motion `<family>.shoot` is the recoil and reload. The duration and the moment when the projectile is in the hand again are set in `SHOTS` (`src/view/hero/drive.ts`). The bow draw `bow.0` and the wand beam `wand.0` last as long as the button is held.
- The bow is bent by `src/view/hero/bow.ts`: the bones `limb.* string.* ammo` and the sizes `BOW` are shared with the model. The sling rides on the censer's chain, the bomb on the bone `ammo`. The disc leaves the palm whole (`hero.loaded`).
- Projectiles in flight: `shots` in `src/view/ranged/index.ts`, nose toward +Z. The tail is drawn by effects, their bright head is turned off there.
- Item swap: `take()` zeroes `hero.since`, the new item grows in the fist in 0.13 s, the hands arrive in `SWAP` (0.18 s). All pairs are checked in `models/ranged/ranged.test.ts`.

### An item in the left hand (artifacts)

`models/artifacts/<id>.model.ts` from the parts of `kit.ts`: a handle of radius `GRIP_R` along Y, the body at the little finger (−Y). Wrap a flat thing in `faced`, then its face looks forward. The same model lies as a find and flies to the target. To look: `who=hero:artifacts/bell act=idle+boost`.

### Motion keys

Key time: −1 the start of the windup, 0 the touch, 1 the end. The seconds themselves come from `src/data`, so the strike coincides with the damage at any numbers. What a key lacks is taken from the previous one; hands without their own key drift to the next one that has them. The fields are described at the type `Key` in `src/view/hero/track.ts`, samples are in `moves.ts`. The item and hands are set in the hero's axes, the elbow and shoulder are solved once, on loading, and then travel as joint angles: so the hand does not break between keys. In the frame they are only slightly corrected, so that the item passes by the body. Put `hit: 1` on the working part, `second: 1` is the second hand on the handle, `hook: 1` the lantern on the hook.

### The lantern and the left hand

The hook stands on a bracket from the belt on the left, at a height of 1.03 m and to the side of the leg (`HOOK` in `src/view/hero/lamp.ts`, the model `models/hero/hook.model.ts`), always visible. It cannot be lower: a 0.73 m lantern would stand on the ground in a crouch and stick out at an angle. The plates of the bracket lie on the belt outside: keep the place on the belt on the left and front left free in armor. The lantern is either in the palm or on the hook and never moves by itself for a single frame: `grip.ts` checks this.

- Keys hold only the wish: `hook: 1` hang it, `hook: 0` take it, `second: 1` take the handle. The hand's path to the hook and back, the opening of the hand and the moment of handover are computed by themselves, `left` keys are not needed on this stretch.
- The hand goes there in 0.19 s and closes the fingers in 0.05 s, the same back. Put `hook: 1` 0.25 s before the second hand is needed, better right in key −1. If it is late, it takes the handle later.
- `keep: true` on a motion: the hands have no time for the lantern, it stays where it was (roll, fall, death, rest). Put it on your own `sword.dodge` too.
- The spear, scythe, daggers, gloves, bow and crossbow have `hook: 1` set in the stance: their lantern always hangs.
- The hanging lantern sways and leans away from the legs and ground by itself, the weapon goes around it by itself. `grip.ts` watches that it really hangs: on average at most 12° off plumb over a scene, at most 4° after a second of rest. A lantern at an angle on the hook means the pose lowered the pelvis or put a leg under the lantern: crouch less, tilt the torso, not the pelvis.
- The common motions (`down`, `fall`, `death`, `rise`, `rest`, roll) are made for the lantern in the palm. For kinds whose lantern hangs, the left hand presses to the chest by itself; your own motion through `addMoves` moves the hand as written.

Order of work:
1. Rough keys: windup, before the touch, touch, follow-through, `{ ...base, at: 1 }`.
2. `node tools/bake/fit-path.ts sword.0 40` moves the hands itself, so that the wrists are within limits and the item passes by the body. The third argument is the item model, if it is not named after the family: `fit-path.ts sword.0 40 melee/sword-frost`. Without a ready model it says how to build one.
   It prints **only** `right` and `left` of every key. The rest of the key (`lean hips hipTurn head stand hit hook second free fling`) stays yours: replace only the hands in the line, not the whole line. A key without its own hands, usually −1, has an empty line: that is right, it takes the stance.
3. `node tools/bake/grip.ts sword.0 weapon=melee/sword` checks every frame against [GRIP](GRIP.md). Without a scene name it goes through a fixed sample (about 90 scenes, the same as in the hammer test). `full` is the full set: a roll out of every frame of every strike, all running directions, 30, 60 and 120 frames per second. `0/3 1/3 2/3` are three parts counting from zero, run side by side. `kinds` is a summary by kind of violation instead of a list of scenes. Not a single scene is an error with code 1.
   - `hard` is without cloth, five times faster: for tuning keys. Before handing in, always without it.
   - `rough` uses a rough item from `HOLDS` instead of the model while there is none.
   - `offhand=melee/daggers` is an item in the left hand: the second dagger, the bow. It is checked like the right one: fingers, palm, body, ground. Bow: `weapon=ranged/bow` goes to the left hand by itself.
4. Storyboard: `shot.ts who=hero:melee/sword act=sword.0 t=all:8 cam=front,close cols=8`. Any scene of the check: `act=@roll out of hammer.2 frame 17`, the name without commas and without the frame rate, `t` from the start of the scene.
5. Your own test modeled on the hammer one in `tools/bake/grip-moves.test.ts`.

**Allowed remainder.** Hands, fingers, items, lantern, head and feet: zero. Cloth does not give zero: the edge of the cape lies on the arm, in a roll and a fall there are folds between the body and the ground. Its remainder is set by the `CLOTH` list in `tools/bake/grip-run.ts`: kind of violation, how many frames of the sample, depth in meters. Make the same list for your weapon: take the numbers from `grip.ts weapon=… kinds`, but in depth not more than the hammer's. Deeper or a new kind (for example, cloth in the head) is an error of the keys, not a reason to raise the number. Look at the worst frame of every kind with the game camera.

The roll, falls, death, getting up, rest and shot are common and fitted to the hammer. Gestures and the push from a hit are common to all. If they look bad with your item, add your own version with the same `addMoves`: `'sword.dodge'` replaces `dodge` while the sword is in the hands. The sword, daggers, gloves, scythe and spear will need this.

### Motion layers

The hero is made of four layers. Each lives by its own clock, the game waits for none of them, any one can be interrupted at any frame.

| Layer | From where | What it owns |
|---|---|---|
| Legs | the speed `vx vz` | Feet, the pelvis on the move |
| Motion `act` | a strike, `dodge down death rise rest shoot`, a weapon's own strikes | The whole body, except the legs when running |
| Gesture `over` | `potion throw place boost flash take light dig` in `gestures.ts` | The left hand and an **addition** to the torso and head. The right hand with the weapon is free |
| Push `hero.hurt(dirX, dirZ, force)` | a hit on the hero: direction in the world, force 0…1 | A spring of the torso and head on top of everything. There is no `hurt` motion |

- **Who yields to whom.** The left hand obeys in this order: hook, strike, gesture, stance. A strike that uses the second hand (`second`, `hook`) and a roll put the gesture out (`busy` is computed by itself), a one-handed strike goes together with the gesture, and the torso then gets a third of the gesture. The last gesture pushes out the previous one.
- **Lantern.** `hand: 'lamp'` (flash, the E action, lighting) is played by the hand with the lantern. `hand: 'free'` (potion, artifact, digging) hangs the lantern on the hook by itself, takes the item and then takes the lantern back. For a kind with the lantern on the hook only the torso plays `'lamp'` gestures.
- **An item in a gesture.** `heroView.item(model)` before the gesture; it is visible by itself while the hand is closed on it. The model is like a weapon: the handle along Y, the radius not thicker than `GRIP_R`, the item above the palm, sample `models/hero/flask.model.ts`. The second dagger, the bow and the left glove are hidden meanwhile.
- **Artifacts.** Every id from `src/data` is assigned in `ARTIFACT` to one of three gestures: throw, place, boost oneself. A new artifact without a row in `ARTIFACT` fails a test.
- **`solo: true`** on a motion: only the right hand works, the left stays in the stance. The common `shoot` is made so (recoil and return, 0.42 s). A ranged kind is better with its own: `'crossbow.shoot'` through `addMoves` replaces it, and `'bow.0'` plays while the draw goes on in the world.
- **Falling.** `down` with the direction `dash`: a push from the front knocks the hero onto the back, a push in the back gives `fall`, onto the knees and a hand; the torso turns along the hit by itself.
- **From the world to motions** translates `Drive` (`drive.ts`): `hear(event, s)` on every event, `step(s, dt)` once a frame returns the input of `heroView.update`. It also says which item to take out (`item`) and what the hero fought with last (`slot`). The times of strikes, roll, fall and death come from the state of the world. A family strike is picked up by the name `<family>.<number>` by itself: a weapon file has nothing to edit in `drive.ts`.
- **Check.** `grip.ts new` is gestures, hits on the hero, falls and rest; `grip.ts pairs hard` transitions from every motion into every other; the flags are the same (`hard full 0/4 kinds weapon=…`). For your own weapon run `new` too: the stance is different, and so is the path of the left hand.

Inventory: `createStand(place, s)` from `stand.ts` is a ready `host.hero`: a living hero in the current items, turned with the mouse, `refresh()` after an item change, `dispose()` on closing.

## Armor

The model replaces `hero/body`, the head is separate. `kind: 'hero'`, `bones: BONES` from `src/view/hero/rig.ts`, do not change the skeleton. Up to 25,000 triangles together with the head, so up to 14,400 for armor. Which bone leads a point is decided by the ready functions of `models/hero/skin.ts`: `torso skirt sleeve leg cape cloak`. Take parts of the ordinary clothes from `body.model.ts`: `tunic trousers boots sleeves gloves cape`. Always take the gloves from there: the fingers are checked by them. In the game `heroView.dress(model)`. The previous armor and weapon leave the scene together with their crowd, the hero leaves with the call `heroView.free()`. Add it to `MODELS` in `src/view/hero/stand.ts` as `armor/<kind>`. Check: `grip.ts run body=hero/knight`, `down` and `grip.ts new body=hero/knight`: gestures raise the left hand above the shoulder, a pauldron must not get in its way.

## Foe

1. A model with bones, sample `models/mobs/common/rustle.model.ts`. Up to 16 bones for small ones, up to 48 for the rest. A parent is earlier in the list than its child, `.L` and `.R` pairs.
2. Motions in `src/view/anim/<name>.ts`, sample `rustle.ts`. A bone: lean forward, turn left, roll in radians, shift x, y, z, stretch. Looping `idle` and `run` are required, also `death` and every attack under its own name from `src/data/foes.ts` (`rustle.bite`). `stride` is meters per running cycle. List the paws that must not sink into the ground or slide in `paws`: the bone, the points of the sole at rest (the first one stays in place) and `on`, the share of the cycle when the paw is on the ground. The track is corrected by itself on loading, in the frame it costs nothing.
3. A row in `MOBS` in `tools/bake/mobs.ts`: the foe appears on the page and in screenshots.
4. In the game for each one `new Mob(kind, number)`, in the frame `update(x, z, angle, action, dt)` and `write(crowd.bones, actor.row)`, on a hit `flinch`, on return to the pool `clear`.

### Steps

The camera is always at the same distance from the hero, so the hero and weapons do not need a second step: it would never turn on. Crowd foes need it: it goes into the shadow and draws all foes on Low quality, so leave the eyes, teeth and tongue on it as simple facets. On Medium and High a foe is always in the full model, near and far; extra faces are removed by the last step of baking (`finish` in `tools/bake/thin.ts`). `lods: 2` and `simpler(parts, share, what to drop)` from the kit. Rustle has 6118 and 2594 triangles, a small foe at most 6500 and 2800.

### Memory

Nothing is allocated in the frame: `node --expose-gc --min-semi-space-size=128 --max-semi-space-size=128 tools/bake/garbage.ts` shows bytes per frame. Vectors only from `vec()` of `anim/vec.ts`, it is a Float64Array: ordinary arrays and `Math.hypot` quietly put numbers on the heap.

The `sim` angle into the turn of the model: `Math.PI / 2 - angle`.

## Before handing in

- Close up and from the game camera, cold and warm, next to the reference.
- The silhouette is recognized from the game camera, there are no flat spots without painting.
- `run.ts` without `✗`, a repeat with `--force` does not change files, `check.ts --ticket` is green.
