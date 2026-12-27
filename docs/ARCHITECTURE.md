# Project architecture

TypeScript (strict) + Three.js (WebGL2) + Vite. One game for Mac, Windows and Linux. Electron is used only by the Windows and Linux apps.

The game is called Lamplighter (Фонарщик in Russian). `fonar` means lantern and is the code name of the game: it stays in `FONAR_SAVES`, `FONAR_CHROME`, the `fonar` header of a save and the `fonar-` id prefix.

## Systems

| | Mac (main) | Windows and Linux | Linux from the sources |
|---|---|---|---|
| Launch | `build/Lamplighter.app` (binary `Contents/MacOS/Lamplighter`): a Swift shell with the system WebKit | `shell/desktop`: an Electron app | `shell/linux/play.sh`: a Chromium or Chrome window in app mode |
| Build | `shell/mac/build.sh` on the Mac itself, needs only `swiftc` from the Command Line Tools | `npm run win`, `npm run linux` in `shell/desktop` | not needed |
| Files and saves | `game://` inside the shell | `game://` inside the shell, `store.js` | `shell/serve.py`, Python without dependencies, only 127.0.0.1 |
| Fallback | `shell/mac/play.command`: the same `serve.py` and a browser, if the `.app` did not build | | |

- The ready web build lies in `dist/` and is the same for all of them. The player's computer does not need Node.
- The game sees the system only through `src/app/host.ts` (`load, save, backups, quit, fullscreen, info`). Implementations: the Mac shell, the Electron shell, `serve.py`, memory for tests.
- **Development started on Linux without a graphics card.** There Chromium draws screenshots through SwiftShader (on the Mac: a real graphics card through Metal). Mac frame time cannot be measured on Linux, so tickets checked indirect limits: triangles, calls, the number of full-screen passes and texture samples, the time of the same frame against F2 in SwiftShader, CPU in Node. Limits in milliseconds are confirmed by the built-in measurement (`F3` and “Auto”) on the Mac itself; until then they count as unverified.
- “In the `.app`” in tickets means “in the ready build through `serve.py`” here; Swift is checked separately on the Mac.

Checked on an empty scene: WebKit holds 72 fps, and 144 fps with `PreferPageRenderingUpdatesNear60FPSEnabled` turned off. The shell must turn this flag off.

## Layers

```
src/core/    types, events, seeded randomness, math, t()        (imports nothing)
src/data/    items, charms, foes, levels, texts: data only      (core)
src/lang/    choice of language, dictionary English → Russian   (core)
src/sim/     the whole game without a picture                   (core, data)
src/view/    render, models, animations, effects                (reads sim, changes nothing in it)
src/audio/   sounds and music                                   (listens to sim events)
src/ui/      interface in HTML/CSS                              (reads sim, sends commands)
src/app/     assembly of everything, input, saves, settings
models/      model generators: code → baked files
tools/       model baking, bot, balance simulator, screenshots, measurements
shell/       apps for Mac, Windows and Linux
```

`tools/check.ts` checks the borders (`LAYERS`).

- `sim` runs in Node, the step is 1/60 s, the picture smooths between steps. One seed and one input give the same result on one build: the bot, balance and bug replay rest on this. `sim` has no `Math.random`, no `Date`, no access to the screen. Sine, power and the like are computed slightly differently in Node and WebKit (checked), so `src/core/math` has its own `sin, cos, atan2, exp, pow` on plain arithmetic, and only `sqrt, abs, min, max, floor` of `Math` are allowed in `sim`. A test compares the fingerprint of 10 minutes of combat in Node and in the `.app`. The average step without a picture is ≤ 0.1 ms, otherwise bot runs would take days.
- The world is flat for `sim`: x and z coordinates, circles and segments. Only the picture needs the height of the ground.
- `sim` reports with events (`hit`, `kill`, `drop`, `beacon`…). Sound, effects and interface listen.
- Contracts: `src/core/types.ts`, `src/core/events.ts`, `src/core/commands.ts`.
- Special properties of items, charms and foes plug in through hooks, not through conditions inside the combat core:
  - strike: start, hold, touch, end, end of combo; roll and roll through an attack;
  - projectile: launch, hit, return, spending and refund of ammo;
  - potion, flash, artifact, campfire, timer, kill, taking damage, lethal hit, change of stats and damage;
  - every damage has a source, a kind and a “secondary” flag.
- For foes, bosses and levels the contracts know: change of target (decoy, twin), “in the air” and “underground”, arena props with states, moving platforms, temporary walls with path updates, external force (wind, inhale), water level, limited visibility, light zones.

## Languages

Two languages, English and Russian. The code holds the English text, `src/lang/ru.ts` is the dictionary English → Russian.

- Text for the player is wrapped with functions from `src/core/text.ts`: `t('Sword')`, ``t`Power ${n}` `` (key `Power {0}`), `forms('ember', 'embers')` (key `ember|embers`, three forms in Russian). Equal English words with different meanings are told apart by the second argument: `t('Open', 'state')` has the key `Open#state`.
- `src/app/main.ts` chooses the language before it loads any game module, therefore `t()` works in module constants. `src/app/save/find.ts` and `settings.ts` are read before that, so they must not import `sim` or `data`.
- The first launch follows the system language. Changing the language saves and reloads the page.
- `src/lang/lang.test.ts` finds texts without a translation, extra dictionary entries, lost values and modules loaded too early. The argument of `t` must be a plain string, or the test cannot find it.
- Messages of the shell itself follow the system language: the page may have failed to load.

## Models

- A generator in code sculpts the shape (SDF, masonry rules, cloth), bakes painting, occlusion and bone into the vertices, and makes three levels of simplification. The result lies in `public/models/*.bin`, numbers are compressed to 16 bits.
- Baking on the fly in the game is not allowed: the launch would be long. `tools/bake` rebuilds only what changed.
- Files are compressed with gzip, `game://` unpacks them. Shares in the app: hero 5 MB, armor 5, weapons 6, foes 16 (with elites and world looks), bosses 5, each world up to 6, all models together up to 55.
- Better not to touch the shared kit `models/kit`: everything is rebaked from it. Bake one job at a time through the common queue.
- Skeleton: hero up to 40 bones, small up to 16, normal up to 24, boss up to 48. Identical foes are drawn in one call, bones come from a texture.
- Animations: key poses and springs. Cloak, scarf, tails and lantern are computed on top. Arms for key poses are solved in advance by `tools/bake` following GRIP: the full solution takes 10–17 ms, too much for the game. Between poses the game uses a fast two-bone formula with a correction.
- Scenery is merged by map pieces, grass and small things go through InstancedMesh, each model has one step for the whole frame.

## Picture

One directional light with a shadow, a shadow from the hero's lantern, up to 8 nearest point lights without shadows. Occlusion, bloom, light blur in the distance, color grading of the world with a “cold → warm” transition.

**The drawing code of the reference is not carried over into the game.** Measurement of F2-0 in WebKit at 2560×1440: 56–58 ms per frame, about 17 fps. Of that, occlusion is about 20 ms, blur 4–6, the scene itself 29. The render is written anew for the same look:
- occlusion is baked into model vertices, the large-scale part is computed at half resolution;
- one depth and normal pass instead of drawing again, blur and bloom at half resolution;
- 2× antialiasing or FXAA instead of 4–8×;
- culling of the invisible by pieces and by copies; the look of the visible does not depend on distance, background firs are almost flat;
- the sun shadow of static things is drawn once and updated when the camera moves.

## Budgets

| What | Limit |
|---|---|
| Frame on M5, 2560×1440, High quality, 40 foes | GPU ≤ 6.5 ms, CPU ≤ 3 ms, 99% of frames ≤ 8.3 ms |
| Same on Medium | GPU ≤ 4.5 ms |
| Triangles in a frame without shadows | ≤ 1.4 M |
| Hero, small, normal, heavy, guardian, boss | 25 / 8 / 10 / 20 / 21 / 40 thousand |
| Draw calls | ≤ 250 |
| Memory | Target ≤ 700 MB: shell, page process and graphics process together. Not reached yet: 0.9–1.1 GB on High, up to 1.3 GB for a moment when changing places, 0.8–0.9 GB on Medium. Do not take more than this, do not grow from world to world |
| Launch to menu, level load | ≤ 3 s, ≤ 2 s |
| Ready `.app` | ≤ 60 MB |
| Project folder | ≤ 20 GB in work, ≤ 300 MB at the end |

**Target:** 120 fps on High. **Acceptable:** 120 on Medium and at least 60 on High. The built-in display has 1.6 times more pixels, so it has its own frame scale, chosen so that the difference does not catch the eye.
**If it does not fit (T02, T05),** simplify in order: occlusion only in vertices → distance blur → half the lantern shadow → 4 point lamps → shadow resolution → frame resolution 85%. Models of the hero and foes are not touched. If Medium gives less than 60 fps, work stops with a report: the project owner decides.
**How to measure:** WebKit has no graphics card timer. `tools/perf` draws a series of frames with a forced wait for the graphics card and divides the time, and measures the on-screen rate separately. Before measuring it checks that the graphics card and processor are free, otherwise the number does not count.

In combat no objects may be created every frame: pools for foes, projectiles, particles, damage numbers. Rendering stops on pause and in the background. “Auto” quality is chosen by a 3 s measurement in the menu and does not jump by itself in combat.

## Shell and saves

- Game files are served by our own `game://` address handler, there is no network at all. WebKit storage is temporary, so that no traces are left.
- Saves, a few KB: `~/Library/Application Support/Lamplighter/` on the Mac (or the old folder `Фонарщик` when it exists and the new one does not), `%APPDATA%\Lamplighter` on Windows, `~/.local/share/lamplighter` on Linux (there too the 1.0.0 folder, `Fonarshchik` or `fonarshchik`, is kept while there is no new one). This is the only thing the ready game keeps outside its folder: otherwise progress would be lost when the app is moved. Checks set their own folder through `FONAR_SAVES`; a launch without it, including `play.command` and `play.sh` from the sources, writes to the real one.
- An item and the mark of its chest are written in one record. The save holds the state of every randomness stream and the generator version: if the generator changed, the run ends as a voluntary return, and an Abyss descent as “Take”.
- Writing: new file → checksum check → replacement → 3 previous copies. We write after events (item, beacon, purchase, campfire) and every 30 s. Quitting in the middle of a run saves all of it: seed, opened chests, the killed, attempts, health, cooldowns, charge, time. Continuing puts the hero at the last campfire (no campfire yet: at the entrance, in the Abyss: at the start of the current floor), but does not roll the world back. A fight with a guardian or boss starts over; quitting cannot be used to heal. Death is written at once.
- A format version and migration from all previous versions, with a test for each.
- The app menu with Cmd+Q, quitting and the red button save first. Esc opens the pause and does not leave full screen. Tab does not take the focus away into WebKit.
- The page process crashed or WebGL was lost: the shell restarts the page from the last save and says so briefly.
- No space or a failed write: the game goes on, the warning does not get in the way of combat, a retry every 10 s.
- Keys are read by physical position (`event.code`), so the keyboard layout does not matter. Key labels follow the current layout.
- A hidden `--bot` mode for checks: the bot sees `sim` but presses keys through `NSEvent` inside the shell. The path of a key press is real, no permissions are needed, the window stays behind.
- `Lamplighter.app` is signed locally and opens with a double click on this Mac.

## Order in the folder

- All files, caches and temporary screenshots live only here: `.cache/`, `shots/`, `out/`. One shared `node_modules`.
- The `lamplighter` repository on GitHub, main branch `main`.
- Checks run in Chromium without a window.
- Node runs TypeScript itself, without a build: imports with the `.ts` extension, no `enum` or `namespace`. Tests use `node --test`.
- Code comments, tool messages and tests are in English.
