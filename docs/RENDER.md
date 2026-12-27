# Render

From outside only `index.ts` is needed: `createView(canvas, { quality, cold, warm })`. The rest is internal. A sample with all features: `tools/perf/probe.ts`.

## Frame

```ts
const view = createView(canvas, { quality: 'high', ...FOREST });  // world light from mood.ts
view.addStatic([{ model, at: matrix, id: 7 }]);                    // static, merged by pieces of 8 m
view.addScatter({ lods, step, items, ids, shadow, height, grass }); // grass, trees, small things as copies
view.addGround(group, { at, scale, water, flow });                 // ground, water
const mobs = view.addCrowd(model, 'mob', 64), a = mobs.add();      // living: one call per model
const boxes = view.addCrowd(barrel, 'prop', 16);                   // moving without bones: barrel, stone, door
a.position.set(…); a.turn.copy(…); a.flash = 1; mobs.bones.set(a.row, bone, matrix);
view.setLantern(point, color, power, range); view.setLamps([…]); view.setWarm(0…1);
rig.apply(camera); view.setFade(fader.list);                       // joint with src/view/camera
view.render(camera, focus, dt);
```

| Call | What matters |
|---|---|
| `render(camera, focus, dt)` | `focus` is `rig.focus`: the sun shadow (a square of ±22 m) and the choice of nearest lamps go around it. `dt` moves wind and water, 0 on pause |
| `look.focus` | focus distance, margin, pixels per meter, limit. The first number every frame: the distance from the camera to `rig.focus` |
| `setWarm(w)` | 0 cold, 1 warm, everything between blends by itself. World lamps are put out and lit by the caller |
| `setFade(list)` | see [Transparent obstacles](#transparent-obstacles) |
| `setWind(x, z, power)` | where grass and firs lean: 0 calm, 1 an ordinary breeze (the default), 3 a gust, 4 the limit. A constant lean with the wind exists at any power above 0, gusts start above 1. Change smoothly |
| `setFog(k)` | a multiplier of the fog from `Mood`: 1 as is. It holds when warmth changes, so do not write to `uFog` directly |
| `setPanes(x, z, r, share)` | city windows: the share `share` is always lit, the rest light up inside the radius `r` around the point. `openWorld` sets it if the place has `panes` |
| `prepare(camera)` | draws every material once, so that the first foe, glass or obstacle gives no jerk. Call it under the loading screen when everything is in place; if you did not, the first frame does it |
| `touchShadows()` | something static changed: the sun shadow is redrawn in 6 frames |
| `setPush(point, radius)` | grass parts around the hero |
| `auto(draw)` | “Auto”: up to 3 s of measurement, turns on and returns the quality. Only in the menu |
| `resize(w, h)` | in screen pixels, not CSS points. The resolution share comes from the quality |
| `stats()` | calls, triangles, script time, full-screen passes |
| `dispose()` | frees everything put into the view. The renderer, painting, render targets and built programs stay with the canvas. New level: close the view and open a new one on the same canvas |

Context loss recovers by itself. Any number of lamps can be set, the 8 nearest to the focus are drawn (4 on Low). A displaced one fades in 0.25 s in one of two spare slots, the one that took its place lights up the same way; a lamp that was not in the list in the previous frame shines at once, so a hit flash is not late. A lamp is recognized by its object: keep the same one between frames (`lamps.ts`). Lamps are computed in vertices: on large triangles the light spot is coarse, so a wall or floor under a lamp needs a grid with a step of about 0.5 m. `under` of a lamp removes light steeply down and even more strictly up: the beacon lamp does not burn through the roof and base. Lamps give no shadows, so their light also fades in baked crevices (`bake` below 0.75): otherwise it burns as dots in the joints of roof tiles. Up to 128 living at once, up to 48 bones per model.

## Remove, move, update

- `addStatic`, `addScatter`, `addGround`, `addSparks`, `addFx` return a thing with `remove()`. It removes everything put by that call, together with the shadow and memory. Put what can break with a separate call: one item cannot be taken out of a merge.
- Moves or often disappears: `addCrowd(model, 'prop', count)`. `add()` places, `remove(a)` removes, `a.position`, `a.turn`, `a.scale`, `a.tint` and `a.flash` change on the go. It takes no bones and does not count toward the 128 living. The whole crowd is removed by `view.removeCrowd(crowd)`.
- Rays and fog planes, `addFx`: near objects and ground they melt over 1.6 m of depth, no straight line of intersection is visible. Give `lies: true` to a light spot that lies on the ground itself, otherwise it melts whole.
- Sparks: `const s = view.addSparks(at, color)`, change the same arrays (x, y, z, radius and color) and call `s.refresh(count)`. The first `count` are drawn.

## Your own layers: `addLayer`

The entry for water, weather and effects. There is no need to intercept `renderer.render`.

```ts
import { DEPTH_GLSL, LAYER_GLSL } from '../render/glsl.ts';
const material = new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,   // any blending: normal, additive, your own
  uniforms: { ...view.shared, uMine: { value: 1 } },                 // shared uniforms by reference, updated by the render
  vertexShader, fragmentShader: LAYER_GLSL + `…`,
});
const remove = view.addLayer(mesh, 5.6);                            // Mesh, Points, Line or Group, order; calling remove() takes it off
view.addLayer(rain, 9, { depth: true });                            // the shader needs the world depth
```

- `view.shared`: `uTime`, `uWarm`, `uEye`, `uGaze`, `uSunDir`, `uSunCol`, `uAmb`, `uLan`, `uLanCol`, `uLampPos`, `uLampCol`, `uLamps`, `uFogCol`, `uFog`, shadows, `tNoise`, `tPaint`, `tEnv`. Available right after `createView`. Your own name must not match a shared one.
- `LAYER_GLSL` gives the light functions: `ambient(n)`, `lamps(p, n)`, `falloff(d, r)`, `sunShade(p, n, soft)`, `lanShade`, `fogOf(p)`. It suits a vertex shader too.
- Color is output linear, before exposure. Fog: `mix(color, uFogCol, fogOf(p))`, with additive blending a multiplication by `1 - fogOf(p)`.
- **The living are visible in the dark.** A cold rim of “moon” runs along the upper edge of a foe and the hero: it shines from behind the figure from above, wherever the camera looks. A foe also has a lighter top of the body, brighter horns and eyes. The color and power are set by `rim` in the world mood. Under everyone with bones (more than five) lies a dark spot: all spots in one call, the width comes from the model (`footOf`). The floor height is given by `actor.floor`, without it the spot lies under `position`.
- **Order.** Opaque: 0 living, 1 objects, 2 trees, 3 grass, 4 ground. Transparent after everything opaque: 5 water, 6 glass, 7 rays, 8 sparks, 8.2–8.4 transparent obstacles. After the whole world (`depth: true`) comes the silhouette of the hero behind a foe that covered them (`src/view/hero/shade.ts`; whether they are covered is computed by `src/view/stage/cover.ts`). It compares who is nearer, the hero or the foe, by its own mask and not by the frame depth: a pale obstacle writes itself into that, and a foe behind it can no longer be recognized. Spots under the feet 5.03, zones on the ground 5.1, rain and snow 8.6. In a group the order of children (`renderOrder` up to 999) is kept. `Points` and `Line` obey the order too, `Sprite` is not supported: `addLayer` throws an error.
- An ordinary layer is checked against the world depth by itself. **`depth: true`** is needed only if the shader reads the depth (soft smoke edges, fog by thickness): add `DEPTH_GLSL`, `sceneZ()` is the distance to what is drawn, `layerZ(p)` to the point of the layer, remove what is covered with alpha. It costs one target switch per frame.
- **A layer with `depth: true` is always on top of ordinary ones**, even with a smaller number: it is drawn in a second pass, after all layers without depth and sparks. The number decides only among its own kind, `addFx` rays stand among them at 7. If it must be under water or glass, make an ordinary layer.
- **Water does not write depth**: over a river `sceneZ()` returns the bottom, not the surface. Limit smoke and fog over water by height yourself. Transparent layers and sparks do not get into the depth either.
- Frustum culling is off for a layer, matrices are computed once when it is added: if you move the `Object3D`, call `updateMatrixWorld()`.
- The render takes context loss on itself: meshes, materials and textures of the layer are uploaded anew. Restore what was drawn into your own target yourself.

## World weather and water: `src/view/world`

```ts
const world = openWorld(canvas, { map, place, quality, calm, lessFlashes });   // calls createView itself, the view is in world.view
world.view.addStatic(…); world.setLamps([{ at, color, power, range, cold: 0, warm: 1, flicker: 0.1, prism: false }]);
world.view.setLantern(point, color, power * PLACES[place].lantern, range);     // the lantern is weaker on snow, otherwise all is white
world.frame(s.w, camera, rig.focus, dt);                                       // instead of view.render, dt is 0 on pause
```

- **`openWorld`**: only the Abyss needs `place` (`'abyss'`), `map.world` is enough for the rest. It sets warmth, fog and wind: do not call `setWarm`, `setFog`, `setWind` and `view.setLamps` yourself. New level: `dispose()` and open again.
- **`setLamps`**: all lanterns and crystals of the level go here, any number. `cold` and `warm` are the share of power before the beacon and after. They also open the darkness: the 16 nearest are visible at any quality, though only 4 shine on Low. Lamps change through a fade. The list sets everything anew and at once, so do not call it every frame: change the power in the objects themselves (`cold`, `warm`), places through `at`.
- **`setQuality(level, own?)`** changes the render and the weather together. After `view.auto()` call it with what that chose. **`setComfort({ calm, lessFlashes })`**: “Less motion” and “Fewer bright flashes” on the go.
- **Water**: `shores.bed(x, z)` is the height of the bottom, the ground is cut by it; `shores.stand(x, z)` where to put the feet, on ice it is the ice; `depth(x, z, env.water)` the depth as in the picture, `surface` the water height. Give effects in `height` the `surface` where `depth` is above 0, and `stand` elsewhere: otherwise the circle of a danger zone on the bank goes underground. The bank differs from the sim rectangles by at most 0.9 m: place things near water with this margin. Ripples from steps are drawn by themselves, from a fallen object: `ripple(x, z, 0.6)`.
- **A level's own weather**: add a row to `PLACES[place].plan` (`moods.ts`): name, seconds, the power of `mist`, `rain`, `snow`, `motes`, `leaves`, `breeze`, `storm` from 0 to 1. The level turns it on with `env.weather = 'name'`, an empty string returns the round by time. Weather from `plan` gets into the round too, it needs more than 24 seconds. A gust is a sim zone with `windX`, `windZ`.
- **Layer order**: water 5, film on the pavement 5.02, ripples 5.04, darkness and wave light 5.06, fog 5.08, gas 5.09, then tracks and effect zones 5.1–5.15 and obstacles, splashes 5.7, leaves 8.4, fireflies 8.5, precipitation 8.6, damage numbers 9. Darkness puts out everything below 5.06, so put danger above 5.1.
- **Check**: `node dev/world-verify.ts part`, the list of parts is at the start of the file; to look by eye: `dev/world.html?place=swamp&warm=0`.

## Model format

`Model` in `model.ts`: `{ lods, bones?, points?, radius }`. Into a file and back: `packModel`, `unpackModel(buffer, offset)`, one file can hold many models. The build does not need Three.

`lods[i]` holds groups: `solid` objects and the living, `leaf` foliage and grass, `glass` transparent glowing glass. Every group is one call per material, so do not split them up. `addStatic` takes `lods[0]`, `addCrowd` takes all, `addScatter` gets the steps as a list, `addGround` one mesh. `radius` is a sphere around the origin of the model, it decides whether a living one is visible.

All numbers are integers, 28 bytes per vertex (32 with bones):

| Array | Type | What it holds |
|---|---|---|
| `position` | Int16 ×4 | x, y, z in 1/4096 m (`UNIT`), a limit of ±8 m from the origin of the model. Fourth: the sway in the wind in the same units (grass: 0.1 of the height) |
| `normal` | Int8 ×4 | normal ×127. Fourth: how much moss is allowed on stone and wood, 0…127 |
| `color` | Uint8 ×4 | the **square root** of the linear color ×255. Fourth: self-glow in its own color, 255 is ×4 |
| `bake` | Uint8 ×4 | occlusion (255 open), edge (255 sharp convex, paint wears off there), crevice, material number |
| `paint` | Int16 ×4 | painting coordinates in 1/4096 m. Do not use the fourth |
| `skin` | Uint8 ×4 | bone, bone, weight of the first 0…255, empty. Only for the living |
| `index` | Uint16 or Uint32 | triangles counterclockwise |

**Painting coordinates.** This is the position of a point in the local axes of the part, in meters: wood with its grain along y, needles along y. The shader chooses the projection over three axes by itself. For a turned board take the coordinates before the turn, otherwise the grain runs across. The painting repeats every 4 m (`PAINT_PERIOD`), so the shift of a part can be wrapped by 4 m, but for a whole connected piece, not per vertex.

**Occlusion and edges** are baked by the model generator: the render adds the large-scale occlusion in the frame itself, but crevices between parts come only from here.

**The third byte of `bake`** is the crevice for ordinary materials, the glow kind `GLOW` for `glow`, the smile for `skin`.

Materials (`MAT`): stone, wood, cloth, leather, metal, skin, leaf, fur, horn, moss, hair, eye, plain, gem, mush, steel, glow and the hero's handicraft: hood, tunic, knit, strap, boot, glove. Embroidery, knitting, the face and eyes are computed by a formula in the axes of the part, so they work only with `addCrowd(…, 'hero', …)` and expect the same coordinates as in the F2 reference.

`glow` is not lit and casts no shadow, the vertex color is multiplied by the brightness of the kind from `Mood.glow`. The light around it is set separately with a lamp.

Sides: `solid` culls back faces, the hero and `leaf` are visible from both sides. A foe's cloak needs thickness or a second side.

## Steps of the living

`addCrowd` draws everyone with one step: `lods[0]`, on Low `lods[1]`, the hero always in `lods[0]`. The step does not change with distance or the number of foes: a change before the eyes is visible. Instead the mesh of the living is simplified once during baking (`tools/bake/thin.ts`): a point merges with its neighbor if the surface moves by at most 12 mm (15 mm for meshes heavier than 12 thousand triangles) and the color, occlusion and bones are almost the same. This is minus 20–60% of the triangles without a visible difference. `lods[1]` goes into both shadows, so its silhouette must match the first; for shadows it is simplified further to a shift of 5 cm, 1 cm for the hero, the ready face list `dark` lies in the file. A guideline: 8 thousand and 3–4 thousand.

## Skeleton

`bones`: name, parent number, point in the rest pose. `Crowd.bones.set(row, bone, m)` expects a 4×4 matrix by columns that takes a point of the model **from the rest pose to the current one** (the bone's world matrix × the inverse at rest). The render does not add up parents, `src/view/anim` does. Two bones per vertex. `points` are named places: grip, lantern.

## Scatter

`items`: 11 numbers each (`ITEM`): x, y, z, size, quaternion, color multiplier (1 does not change, the limit is 2). `step`: which step to draw, usually 0; 1 for trees, grass and small things. On Low the next one is taken. There is one step for the whole field and it depends only on the quality: the look of what is in the frame does not change while walking, in a crowd or on auto quality steps (`src/app/game/steady.test.ts`). We save outside the frame: every copy is culled by the view frustum separately, not by a cell. With the T22 camera the hero is 21 m away, the near edge of the frame about 16 m, the far one 45 m, so the chosen step must look good at 16 m. `height` is the model height with a margin. `grass: true`: on Low 60% of the tufts are drawn, always the same ones.

**Thin things far away.** For low foliage without `ids` (`height` below 2: grass, flowers, fern) a blade on screen is never narrower than 1.24 pixels, the shader widens it by itself. For this the vertices across a blade must have the same `paint.y`.

**Triangle reserve.** The limit is 1.4 M, on M5 a million costs about 2 ms. In the densest places with a crowd of 40: forest 1.2–1.3 M, marshes 1.1, mines and camp 0.9, city 0.7. The drawn step: a fir about 2 thousand, a birch 1.2 thousand, a wall rock 0.75 thousand, a tuft of grass 15, pebbles and flowers 50–110. Everything else is done by the last step of baking, `finish` in `tools/bake/thin.ts`: it simplifies firs, snags and stumps; for walls, houses, rocks and scattered bushes (`INNER`) it removes faces not visible from any side above, that is up to half of the mesh; it reorders faces (`order.ts`) so that the graphics card does not compute one point twice, in the forest that is 0.5 ms. A change of these two files asks to rebake all models. The game computes no meshes on loading. We plant no small things under a solid thicket (`dark` in the scatter of the forest and mines).

`far` in `addStatic` cuts off small things, they are merged separately from large ones and cast no lantern shadow. A copy is on screen more than about 100 times: `addScatter`, otherwise `addStatic`.

## Ground and water

This is a `Group` in the same axes (`scale` stretches ±8 m). Ground: `paint` = distances in meters to the middle of the path, to the water and to the center of a trodden clearing, at most 7.9; the path ends at about 1 m, the bank at about 1.2 m, the clearing at about 2.75 m, noise breaks the edge. `bake` = (occlusion, edge, crevice), as for objects. Water: `paint` = (across the channel, depth in meters, 0). `flow: [x, z]` sets the current in meters per second, in any direction, each river its own; `[0, 0]` is a pond. The water reflects the sky, the lantern and lamps. You need not use the render's water: do not call `addGround` with `water` or take it off with `remove()`, the bank stays.

The colors of grass, ground and bank lie in `Mood.soil`, of water in `Mood.water` (depth, shallows, streams, foam), of moss in `Mood.moss` (dark, light), of mushrooms in `Mood.mush` (bottom, top of the cap). The last three are optional, without them it is as in the forest. An example of filling them in: `ground` in `tools/perf/level.ts`.

## Transparent obstacles

Give an object the number `id` from the camera's `Blocker`: the field `id` in `addStatic`, the array `ids` in `addScatter` (−1 is not an obstacle). Every frame `view.setFade(fader.list)`. The render itself finds the object inside a merged piece by its base point, cuts it out and draws it over the frame as the nearest surface with the needed transparency. The shadow stays.

- An almost invisible object writes its depth no nearer than the edge of the sharp range: otherwise the blur would take it for something close and eat the hero and the boss behind it.
- Objects with one base point become transparent together. This is handy for a house made of parts.
- Glow fades together with the obstacle: lights are multiplied by the same share, windows are not left hanging in the air.
- Up to 40 base points at once: the trunk and crown of one fir take one slot. If there are more, the 40 nearest to the hero are transparent.
- A copy from `addCrowd(…, 'prop')`: the field `opacity` below 1. It takes no slots. Put vines and small things on a wall into the model itself, an `addScatter` scatter will not follow the wall.
- Price: one or two calls per model, however many copies and levels of transparency there are, and a second pass over the vertices of the piece. Only models from 500 triangles write their own depth first (`DEEP`). Free without obstacles.

## How it works

- The sun and the lantern are computed per pixel for objects, ground and the living, lamps in vertices. Foliage is lit in vertices and takes one painting sample.
- The painting is drawn once at the start: 15 layers of 512², color and relief.
- Sun shadow: static things are in a ready map, it is built in 6 frames on a shift of 2 m, the living are drawn every frame into their own map of half the size (±16 m from the focus). Scatter goes into the shadow with the first step not heavier than 1200 triangles (`SHADE_TRIANGLES`). Crowds beyond the sun map or the lantern light are not drawn into that map. When warmth changes, the sun of the ready map moves in steps of 0.08 radian: the old and the new shadow flow into each other for 30 frames, at the end the shadow is exact. For the living and for the sunlight itself the sun moves smoothly. The shader takes the darker of the two. On the ground the shadow is weakened (`Mood.sun.shade`), on objects it is full: as in the reference.
- Lantern shadow: one unwrap around it instead of six faces.
- The main pass has no `discard`: on Apple it turns off hidden pixel removal. Do not add it.
- The frame has no calls that wait for the graphics card: `getParameter`, `readPixels`, `getError`. In Three they are hidden in `copyTextureToTexture` and partial texture uploads, so bones are uploaded with our own `texSubImage2D`, only the changed rows. `render.test.ts` and `verify.ts part=fight` watch this.
- The lantern light up close is limited (`lanFall`): beyond 2 m it is like a lamp's, right at the fire not brighter than the set limit, the limit is lower for the living. The edge of its shadow is wider on the living than on the ground.
- The knitting and stitching of `hero` tilt the normal by the height of the thread while the thread is larger than a pixel.
- `flat` is not allowed in shaders: because of it WebKit rewrites the indices on every call.
- After the world: occlusion and blur at half resolution, bloom from a quarter down, composition with FXAA.
- Antialiasing: MSAA 2× and FXAA on High, only FXAA on Medium and Low. Edge shimmer during camera motion is measured by `tools/perf/shimmer.ts`.
- Qualities and the list of simplifications: `quality.ts`.
- At most 250 calls per frame. Opaque things go by material: a change of material in Three uploads all shared uniforms anew.
- For the same reason the table of material properties is written into the shader itself (`materialTable`) and is not passed as a uniform.
- A window of any size draws at most `PIXELS` pixels (`src/app/game/index.ts`), the density share can be below 1.

## Memory

A new world is created after the old one is closed: the previous `Sim` or `stage` must not be kept in a variable across an `await`. JavaScriptCore keeps such a variable even after its last use, and an arrow function created nearby holds the whole scope. A check in the real shell with one command, about a minute and a half:

```
node tools/perf/memory.ts [--quality high] [--keep]
```

It goes through the road, death, the Abyss, the next floor, the menu, a new game and an error on the way, watches every scene with a weak reference and fails if more than two are alive or if the renderer on the canvas was created anew. Run it after changes to `src/app/game`, `src/view/stage`, `createView`.

- **Living with the canvas** (`Kept` in `render/index.ts`): the Three renderer, painting, environment, shadow maps, render targets and one sample material for every kind of shader. Three drops a program together with its last material, and programs built anew in every place piled up in the graphics process to 170 MB and added half a second to loading. Put a new shared resource there too, do not create it in every view.
- **Leaving with the place**: models (`keepModels` before loading new ones: file memory is given back at once, through `release`, and not when garbage collection gets to it) and extra sound variants: one of each stays, the rest are computed again when the sound has played.
