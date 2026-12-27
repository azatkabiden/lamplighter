# Checks

## What “done” means

1. `node tools/check.ts` is green: types, tests, layer borders, bans in `sim`, size limits.
2. The criterion is verified with a number or a screenshot.
3. The result has been looked at by eye: a picture in `shots/`, for sound the spectrum and loudness.
4. Findings are fixed, the check is repeated.

## How to check what cannot be measured

- **“Not worse than the reference”, “readable”, “clear without a caption”:** screenshots are viewed shuffled, without names or hints: where is the hero, who is the threat, where will the hit land, what does the item do. The threshold is 9 of 10.
- **Achievements and rewards** are earned only with player commands; a direct call that grants them is forbidden in a test.
- **Interrupted saves:** at least 50 of 200 through `kill -9` of the real `.app`.
- **“On its own” and “together”:** a system is checked separately on stubs and once more in the assembled game. What was not checked together is not done.
- **Key presses:** long runs use the `--bot` mode. A short run (first launch, menu, 1-1, full screen, quit) is made with system key presses; it needs an unlocked and free Mac.

## Bugs

| Severity | Example | Rule |
|---|---|---|
| Critical | crash, lost progress, dead end | fixed at once, the rest waits |
| Major | an item does not work, an unfair attack, a jerk | before the next change |
| Minor | a crooked joint, a typo | before release |

For every fixed logic bug a test that catches it is written first. We look for the cause at the source and do not weaken the check.

## Automation

| Tool | What it catches |
|---|---|
| `sim` tests | every rule, charm, property, limit |
| Generator | 10,000 maps per level: passability, width, dead ends, rewards |
| Bot (weak, medium, strong) | goes through everything with the same commands as a person; getting stuck, dead ends, endless fights |
| Hooligan bot | random key presses, pause at any moment, item swaps in combat, quit and return, minimizing the window |
| Balance simulator | single items, pairs of properties, the 200 best builds, BALANCE bounds |
| Exploit search | the bot looks for a way to get embers, items, XP or lives out of nothing: quitting, repeating, swapping items, the summoned |
| `checkGrip` | every frame of every animation with every item and armor |
| `checkModels` | intersections, holes, inverted faces, floating pieces, budgets |
| Saves | 200 interruptions, a broken file, an old version, a full disk |
| Screenshots | every screen × state × size; every level cold and warm; every boss attack |
| Measurements | frame, memory over 30 minutes, loading, first appearance of effects |
| `tools/perf/memory.ts` | the real shell, all ways of changing places: at most two scenes alive in memory |
| `src/lang/lang.test.ts` | texts without a translation, extra entries, lost values |

Graphics card measurements run one at a time. A console error or a shader warning makes the check red.

**All tests:** four calls in a row of `node --test --test-concurrency=4 <parts>`: `"src/{sim,data}/**/*.test.ts" "src/app/{save,game}/**/*.test.ts"` 2.5–3 min, `"src/ui/**/*.test.ts"` 3 min, `"tools/**/*.test.ts" "models/**/*.test.ts"` 3.5 min, `"src/{core,lang,view,audio}/**/*.test.ts" "src/app/*.test.ts" "src/app/{input,story}/**/*.test.ts"` 1 min; about 10 min in total on 10 cores. Split this way, no call hits the time limit.

## Before a release

**Release only when:**
- there are no open bugs;
- 300 campaign playthroughs by bots without crashes and dead ends, 50 of them with the hooligan bot;
- the campaign is played from the first launch to the credits in the ready `.app` in `--bot` mode, the beginning also with system key presses;
- a combat replay by seed is the same in Node and in the `.app`;
- all BALANCE bounds and ARCHITECTURE budgets hold;
- every document is compared with the game, differences are removed.

The joy of combat, music by ear, humor and real Mac sleep are not checked by a machine. A person judges them.
