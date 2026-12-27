# Contracts

Who owns what, how modules talk and how to add something new. Game rules are not repeated here.

## Host: the contract between the page and the shell

The page sees the system only through `src/app/host.ts`. The shell (`serve.py`, Swift, Electron) does not understand the contents of saves: to it they are text. The checksum, version and migration are checked by `app/save` (T20).

**Key** of a file: `^[a-z0-9-]{1,32}$`. In use: `slot1`, `slot2`, `slot3`, `settings`. File on disk: `<key>.json`, copies `<key>.1.json` (the newest) … `<key>.3.json`. Any other key: error `badkey`.
**Text** is UTF-8, up to 8 MB, more: `toobig`.

**Writing (all shells):** the text is written to `<key>.tmp` → flushed to disk (`fsync`) → the file is read back and compared byte by byte → copies shift 2→3, 1→2, current→1 → `tmp` is renamed to current. On any error `tmp` is removed, the current file and copies are intact. Writes of one key go one after another.
**Removal** deletes the current file and all copies of the key.

| host.ts method | HTTP (`serve.py`) | Message (Mac) | Answer |
|---|---|---|---|
| `load(key, backup = 0)` | `GET /api/save/<key>?backup=<0..3>` | `{op:'load', key, backup}` | text; no file: HTTP 404, Mac `null` |
| `save(key, text)` | `PUT /api/save/<key>`, body = text | `{op:'save', key, text}` | HTTP 204, Mac `true` |
| `remove(key)` | `DELETE /api/save/<key>` | `{op:'remove', key}` | HTTP 204 (even if there was no file), Mac `true` |
| `backups(key)` | `GET /api/save/<key>/backups` | `{op:'backups', key}` | `[{"n":1,"time":<ms since 1970>,"size":<bytes>}]`, newest first, no copies: `[]` |
| `info()` | `GET /api/info` | `{op:'info'}` | the `HostInfo` object below |
| `quit()` | `POST /api/quit` | `{op:'quit'}` | HTTP 204, then the server exits; Mac closes the app, an answer is not required |
| `fullscreen(on)` | none: the page calls the Fullscreen API itself | `{op:'fullscreen', on}` | Mac: the new state `true/false` |

```ts
interface HostInfo {
  kind: 'mac' | 'desktop' | 'serve' | 'memory';
  version: 1;            // version of this contract
  os: string;            // 'macos' | 'linux' | …
  savesDir: string;      // shown in the error message
  recovered: boolean;    // the page was restarted after a crash: tell the player
  bot: string | null;    // the string after --bot, for example 'medium:12345', otherwise null
}
```

**HTTP.** Only `127.0.0.1`, any free port, `/api/…` addresses on the same port as the game. Answers have `Cache-Control: no-store`. The server rejects (403) a request whose `Host` is neither `127.0.0.1:<port>` nor `localhost:<port>`, and for `PUT`, `POST`, `DELETE` also one without the header `X-Host: 1`: this way a foreign site cannot touch the saves. Error: `{"error":"<code>"}` with status 400 `badkey`, 413 `toobig`, 507 `nospace`, 500 `io`.

**Mac.** `window.webkit.messageHandlers.host.postMessage(message)` returns a promise (`WKScriptMessageHandlerWithReply`, the ordinary page world). Error: the promise is rejected with a string or an `Error` with the same code in `message` (WebKit does so), `host.ts` accepts both (`badkey`, `toobig`, `nospace`, `io`). Unknown `op`: code `badop`.

**Windows and Linux (`shell/desktop`, Electron).** The same messages and events as on the Mac, through `window.fonarHost.postMessage`; `kind: 'desktop'`, there are no bot key presses. Writing is in `store.js`, in the same order. `--selftest [shot.png]` opens the first level, checks writing and the picture.

**Shell → page (Mac, Windows, Linux):** `window.dispatchEvent(new CustomEvent('host', { detail }))`, where `detail` is:
- `{type:'before-quit'}`: Cmd+Q, red button, shutdown. The page saves, fades out and closes the sound (0.6 s at most) and calls `quit` itself. The shell waits 3.5 s for an answer, then closes.
- `{type:'hidden', on}`: the window was minimized or restored. A minimized game is silent even with “Background sound”.
- `{type:'blur'}`, `{type:'focus'}`: the window lost or got focus.
- `{type:'fullscreen', on}`: the state changed, possibly not by the page.

`serve` does not have these events: the page takes `blur`, `focus`, `fullscreenchange`, `pagehide` from the browser, and on `pagehide` sends the last write with `keepalive`.

**`--bot` (Mac).** The page asks for a real press: `{op:'press', code:'KeyW', down:true}` or `{op:'mouse', x, y, button:0|1|2|null, down:true|false}` (CSS points from the top left corner of the page, `button:null` means movement only). The answer is `true`. Without `--bot` the shell answers `badop`.

**Game files.** `/` serves `dist/index.html`, the rest by path inside `dist/`, leaving the folder is forbidden. Mac: `game://app/…`. Types: html, js (`text/javascript`), css, json, png, jpg, svg, woff2, wasm, bin (`application/octet-stream`). A `*.bin` file that starts with the bytes `1f 8b` is compressed with gzip: `serve.py` adds `Content-Encoding: gzip`, Swift unpacks it itself. The model loader checks these two bytes anyway, so that it works without a shell too.

## What lies where

| File | What |
|---|---|
| `src/core/types.ts` | the whole world: data only |
| `src/core/events.ts`, `commands.ts` | what happened; what the player asked for and the input of a step |
| `src/core/hooks.ts` | hooks and their arguments |
| `src/core/api.ts` | `Sim`, the API of every module, content behavior, step order |
| `src/core/make.ts` | building `Blow`, `Shape`, `StatusSpec`, `takePress`, `inside` |
| `src/core/math.ts`, `rng.ts` | our own math and randomness |
| `src/core/text.ts` | player text: `t`, `forms`, `plural` ([ARCHITECTURE](ARCHITECTURE.md#languages)) |
| `src/data/types.ts`, `formulas.ts` | table rows, BALANCE formulas |
| `src/sim/sim.ts` | `createSim`, `loadSim` (an exact copy; with `resume: true` the run continues: modules get `resume` in order), `fingerprint`, `newProfile`, the step |
| `src/sim/examples/` | sketches on the contracts: three legendary items, a raft, a cage |

A field is missing in `src/core`: creatures, projectiles, zones, props, platforms, timers, perks and strikes have `data: Record<string, number>`; a module's own state lies in `s.w.mod.<name>`, progress in `s.w.profile.parts.<name>`. The module adds types for them on its side:

```ts
declare module '../../core/types.ts' { interface ModuleState { loot: { shop: Item[] } } }
```

## Rules of sim

1. **The world is JSON.** `s.w` holds no functions, references from one object to another, `undefined`, NaN or Infinity (use `FOREVER` instead). Links go only through `id`, `0` means “nobody”. Do not keep arrays and `Map` outside `s.w`: they will be gone after a load. Exception: what is built from the data and does not change.
2. **Time.** `s.w.time` in seconds, `until`, `at`, `since` in the same. What must slow down (windup, flight) accumulates `t += dt * tempo`.
3. **Modules do not import each other**, only `s.combat.hit(…)` and the like. `check` verifies this. Tests may import everything.
4. **Damage only through `s.combat.hit` and `strike`**, healing through `heal`, statuses through `status`. A `Blow` is shared and never changed: multipliers go to `from.mul`, `hit.add`, `hit.cond`, `hit.mul`.
5. **`s.near()` without `out` returns a shared array**: if anything else is called inside the loop, walk a copy `[...s.near(…)]`.
6. **Removal:** `dead = true`, the world cleans the list at the end of the step, the order of the rest does not change. Creatures are killed by `s.combat.kill`. The hero does not get `dead`: the hero has `hp = 0`.
7. **Objects are reused after death.** Keep the `id`, not the object. The picture needs the killed one: everything about it is in the `kill` event.
8. **Events** accumulate during a step and are dealt to modules (`on`) at its end, together with those that appeared while dealing. Picture, sound and interface get them from `listeners` of `createSim`. If an answer is needed at once, it is a hook, not an event. `s.emit` between steps is dealt before the next step, a command from a listener in the middle of a step runs after it.
9. **Randomness:** `s.rnd('combat')` or the functions of `core/rng` with `s.w.rng.<stream>`. The generator builds the map with its own stream from `spec.seed`: the same run gives the same map, it is not saved, loading compares the fingerprint.
10. Numbers and texts live in `data`, behavior has only field names.
11. **A timer** set in this step fires no earlier than the next one, even with zero delay.
12. **Two invulnerabilities.** `safeUntil`: a roll and the respite after a hit, blocks direct hits but not statuses and puddles. `wardUntil`: blocks any damage (Beacon Door, phase change, return to the campfire).
13. **Secondary hit:** `hit.secondary` is `blow.secondary || from.secondary`. Hooks and the `hit` event look at it, not into `blow`. Everything that hits from a hook of a hit (`dealing`, `taking`, `dealt`, `taken`, `lethal`, `kill`) is secondary by itself, and no damage comes out of the hooks of a secondary hit. The same with delayed things: `s.after`, `s.addZone` and a projectile remember the `world.chain` of their birth (1 in hooks of a primary hit, 2 of a secondary one), and when they fire, everything the timer, the zone or projectile behavior hits is secondary, and what was born in a secondary one deals no damage. The hooks `shotMeet`, `shotHit`, `shotEnd`, `shotReturn` of a secondary projectile give birth to no damage. Everything born from the same hooks of a primary projectile is secondary, so the chain dies out. A bounced projectile (`data.second`) is secondary. A prop that hits from its own `hit` first sets itself `dead`: otherwise a delayed circle through a zone or timer would come back to it. `died` starts over: the explosion of the killed is its own attack. The only thing not visible is what a perk itself put off in `perk.data` and hit with from `step`: set `secondary` by hand there. The hero's zone, like a projectile (rule 14), takes growth and additions at the moment of creation: `zone.grown`, `zone.add`.
14. **A projectile bakes its owner in.** At the moment of launch `ranged.fire` takes `s.combat.bake(blow, owner)` and puts the growth into `shot.grown` (by `blow.scale`: item Power and rarity, hero Power or the foe's P), the sum of the owner's additions into `shot.add`, and passes them on hit in `HitFrom.grown` and `add`. combat takes them instead of the growth and `mods` of the source. So the owner's death and an item swap in flight do not change the damage. Crit chance and the `dealing` hook stay with a living owner. A reflected projectile is baked anew by whoever reflected it.
15. **Zone time.** Every step a zone with `tempo` shifts `from`, `hitAt`, `until`, `nextTick` by `dt * (1 - tempo)` and multiplies movement and growth by `tempo`. ai gives the windup zone the owner's `tempo * speed`, so the fill and the hit coincide under slowing too. Zone damage is multiplied by `zone.mul`.
16. **An interrupted windup.** `s.ai.interrupt` calls the attack's `cancel` (instead of `touch` and `end`) and puts out the zones with the same `swing` that have not fired yet (`hitAt > 0`). Death does the same. An attack sets `swing: act.swing` on its zones; zones without `hitAt` (an inhale) are put out by `cancel` itself.
17. **ai calls `swingStart`, `swingTouch`, `swingDone`, `swingEnd` for foes too**, as melee does for the hero: elite traits and conditions rest on them. `s.ai.repeat(me, act, delay)` repeats an attack with a new warning (Echo).
18. **The joint with app.** The `travel` event carries a ready `spec: RunSpec`: app creates a new world from it. app sends the `clock` command at launch and once a minute, trials executes it. `env.accel` (0.1 s) is the hero's acceleration, ice changes it.
19. **Start and end of a run.** New game: `firstRun(seed)`. The `goHome` command works in two steps: in a run it ends the run (`runOver`, results), on the results it takes the hero away with the `travel` event. `travel` is accepted only in the camp. If the save returned `ended` instead of a world, app builds the place `createSim(homeRun(profile, ended.run, seed), profile, o)` and calls `conclude(s, ended)` before the first step: a level ends with a return, or with a victory if the beacon is lit, the Abyss as “Take”. The Abyss and trials add their own part through an optional `ended(run, over)` in their API.

## Step order

Inside a phase the modules go in this order: level, combat, hero, enchants, melee, ranged, artifacts, ai, difficulty, elite, boss, nav, loot, campaign, abyss, trials, meta.

| Phase | What happens |
|---|---|
| start | previous places are remembered, `fx, fz` zeroed, commands executed |
| `input` | free: replay and bot |
| `mods` | combat: `tempo`, `mods` from zero, hooks `mods` and `step`; hero: health by armor |
| `act` | hero: movement, roll, E, potion, flash, artifacts; melee and ranged: the hero's strikes and shots |
| `think` | ai: who is hidden, windups, habits; boss: boss phases and thoughts |
| `world` | level: `levels[map.world]` (world mechanics), then `levels[run.level]` (level mechanics); water, warmth, props, platforms, temporary walls, waves; abyss: conditions |
| `zones` | combat: zones move, grow, hit; nav: wind and inhale into `fx, fz` |
| `move` | nav: `drive`, walking, pushes, walls, crowd, platforms, falling |
| `shots` | ranged: flight and hits |
| `settle` | combat: status ticks; hero: roll through foes; loot: pickup; timers |
| end | events dealt, the dead removed |

## Who owns what

| Module | Ticket | Fields it writes | Commands it executes |
|---|---|---|---|
| hero | T10 | `w.hero` (except `combo*`, `ammo*`, `flash`), the hero's `move` and `face`, `hp/maxHp` on armor change, `run.tries`, `run.rest` | `equip` |
| combat | T11 | `hp`, `shield*`, `statuses`, `tempo`, `mods`, `kx, kz`, `dead`, the hero's `safeUntil` after a hit, the whole life of `w.zones` | |
| melee | T12 | the hero's `action` (strikes), `hero.combo*` | |
| ranged | T13 | the hero's `action` (draw, burst, beam), `w.shots`, `hero.ammo*` | |
| nav | T14 | `x, z`, `vx, vz`, `fx, fz`, `drive`, `platform`, `safeX, safeZ`, `move.stuck`, `layer` during a jump | |
| ai | T15 | `move`, `action`, `face`, `ai`, `target`, `lure*`, `hidden` of foes | |
| elite | T16 | `rank`, health and perks of an elite | |
| difficulty | T85 | `difficulty.*` perks for foes when they appear | |
| boss | T16 | `wardUntil` on a phase change, a new fight on `resume`, `hpFloor`, `hpCap`, `data.phase` of a boss | |
| level | T17 | `s.map`, `w.props`, `w.platforms`, `w.walls`, `w.env`, `navVersion`, `run.opened`, `run.secrets` | |
| loot | T18 | `w.drops`, items, bag, chest, wagon, embers, XP, shop | `take scrap* upgrade transfer buy refreshShop lock seen` |
| enchants | T19 | item charms, `hero.flash`, `profile.lens, potion` | `charm* recut* potion lens` |
| artifacts | T43 | `profile.artifacts, artifactSlots` | `artifactSlot` |
| campaign | T44 | `run.done, over`, `profile.beacons, unlocked` | `travel goHome` |
| abyss, trials, meta | T88–T90 | their own sections, counters, achievements; abyss sends `cue abyss.rest` when it is time to show the campfire | `abyss* trial* clock decor` |

Content (a foe, a boss, world mechanics) may change `data` and the state of its own props and platforms, set `drive` through `s.nav`, `layer = 'under'`, `safeUntil`, `wardUntil` and `restUntil` of its own creature, `env` through `s.level` or directly on its own level.

Outside nav only `s.place` changes a creature's place. A windup is interrupted by `s.ai.interrupt`. A finished `drive` is visible for one step (`t = time`, `hitWall`), that is where the next move is decided.

## How to add

A content folder exports `export const content: Content`. All folders are already connected in `src/sim/content.ts`, the shared list needs no editing. A repeated id and an unknown perk are errors at launch.

- **Item property, charm, set:** a row in `data` and a perk in `perks` named `legend.<id>`, `charm.<id>`, `kit.<id>` or `family.<id>`. hero attaches it from the worn item by itself, `perk.from` is the item's uid, `perk.level` the rank. Item cooldown: `s.cooldown(perk.from + ':name', seconds)`, it survives taking the item off. Sample: `legend/armor/index.ts`. An item without behavior works without its special: completeness is checked by the build test.
- **Foe:** a `data.foes` row, behavior `mobs.<id>` (`think` writes `me.move` and calls `s.ai.attack`) and `attacks['<id>.<attack>']`: windup, shape, `blow` or `touch`. ai runs the warning, the queue and the respite. Sample: `sim/ai/common/simple.ts`.
- **Elite trait:** perk `elite.<id>`. Abyss condition: `conditions.<id>` with references to perks.
- **Guardian, boss:** `bosses.<id>` with phase thresholds and `think`, attacks with the `free` place, started through `s.boss.start`. boss runs the threshold, invulnerability and projectile cleanup. `resume` returns the arena to the start when a run was continued in the middle of a fight: the props already stand. Samples: `boss/toad`, `boss/stump`, `boss/snuffer`. For guardians `bosses.<id>` is already taken by the shared frame (`boss/core/guard.ts`): their folder adds only `attacks` and, if needed, `mobs.<id>`.
- **Arena prop:** `props.<id>`: `use` (and `hold`), `hit`, `touch`, `expire`. `s.level.prop` places it, `s.level.setProp` changes the state, hence the `prop` event.
- **Raft, cage, tram:** `platforms.<id>` and `s.level.platform({ path })`. Sample: `examples/transport.ts`. Everything standing on it rides: creatures, still zones and props (nav), items on the ground (loot). A zone that moves by itself or follows its owner, and a prop with `data.raft` (artifacts carry their own) are not touched by nav. Projectiles fly in the world: the raft is slow.
- **Map piece:** a `PieceDef` row in `src/data/worlds/<world>`: walls, ground, exits, `spots`. Level mechanics: `levels['1-2']`, mechanics of the whole world: `levels.forest`, both with `start` and `step`. level calls the world first, then the level.
- **Flammable puddle (tar, Rotling poison, gas):** a “zone + prop” pair in one place. The zone slows or poisons, the prop catches fire in `hit` and swaps the zone for a burning one. Zones hear neither each other nor hits. The id of the pair lies in `data`.
- **Artifact, lens, potion:** `artifacts.<id>`, `lenses.<id>`, `potions.<id>` and a row in `data`.
- **Delayed work:** `s.after(seconds, 'name', { owner })` and `timers['name']` or the `timer` hook of a perk with that id.
- **Names and texts** of all of these are English in `t('…')`, with a translation in `src/lang/ru.ts`.

## Checks and screenshots

- `node tools/check.ts --ticket T26`: code, sizes of models and build, types and tests of your folders. `src` holds only `.ts` (examples and pages are in `tools`), core, data and sim have no `let` at the top level. A full run is without the flag, it also measures the whole project folder. Ticket folders: `tools/tickets.ts`. Every test file runs in its own process: a limit of 4 minutes and one retry, progress is printed every 15 seconds, speed measurements go last. The whole run takes about 6 minutes.
- `node tools/shot.ts '/?new&seed=3' --out T26/name.png --keys KeyD --hold 800`: a screenshot of the game or any project page. The page sets `window.__ready = true` when it is ready. An error or warning in the console: exit code 1.
- `node tools/fingerprint.ts 36000 7`: one fight in Node and Chromium.
- Module test: `quiet()` from `sim/examples/fight.ts` gives an empty arena, `emptyInput()` empty input, `extra` connects your own content.
