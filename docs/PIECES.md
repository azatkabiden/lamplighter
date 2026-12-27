# World pieces

A piece is a clearing; the generator (`src/sim/level`) assembles a level from them. A world has 21 pieces: 9 `fight`, 5 `passage`, 2 `fork`, 3 `special` (one per level, in order), 2 `arena` (first the guardian's, then the boss's). A live example of all kinds lies in `src/data/worlds/sample`.

## World file and connection

The pieces of a world lie in `src/data/worlds/<world>/`: `index.ts` exports one list `export const <world>: PieceDef[]`, the drawings are split into files of at most 800 lines (in `sample`: `fights.ts` and `others.ts`). The game sees only what got into `pieces` of `src/data/index.ts`:

```ts
import { forest } from './worlds/forest/index.ts';
// …
  pieces: byId([...forest, ...swamp, ...mines, ...pass, ...city]),
```

A world without pieces has a trial arena instead of levels. `sampleOf('swamp')` from `sample/index.ts` gives trial pieces disguised as any world, this is for tests.

**The order in the list matters.** Combat pieces are numbered in order from zero, and the number decides at which levels of the world a piece is met (`SHARE` in `src/sim/level/build.ts`):

| World level | `fight` numbers | `special` | `arena` |
|---|---|---|---|
| 1 | 0 1 2 3 4 5 | first | first, guardian |
| 2 | 4 5 6 7 8 | second | first, guardian |
| 3 | 0 1 2 3 6 7 | third | second, boss |

Put simple pieces at the start, number 8 goes only to the second level. Passages and forks are shared. A level can get its own set in `pieces` of the table `src/data/levels.ts`: a role missing there is taken in order. The field `entry` there fixes the passage from which the level always starts: campfires and the calm path do not take it.

**Repeats.** On one map a “piece + layout” pair is not met twice, and one piece does not follow itself, even with another layout. So every passage has 3 layouts, and exits are better on four sides: the fewer there are, the harder it is for the frame to avoid a repeat next door.

**A passage** is a place with a face: one main thing in the frame (an oak, an arch, a headframe, a cable car), light in two or three places and a dark border along the edge. If you reorder pieces, the maps become different: bump `GENERATOR`.

## Check and see

```
node tools/level/map.ts --pieces --world forest --out T51/pieces   # all pieces and a list of errors
node tools/level/map.ts --level 1-1 --seed 1 --count 20 --world forest --out T51/levels --columns 5
node tools/level/soak.ts --world forest --count 1000                # check of ready maps
```

Drawings go to `shots/`: a common png and an svg for every map. Errors of `validatePiece(piece)` and `validateWorld(world, pieces)` say where and what to fix. Both checks must return an empty list.

## Example

```ts
piece('forest', {
  id: 'forest.brook', role: 'passage', size: [32, 24], exits: 'w1 s4 e2',
  map: [
    '###..........................###',
    '................................',
    '................................',
    '................................',
    '.............~~~~~~.............',
    '.............~~~~~~.............',
    '................................',
    '................................',
    '................................',
    '................................',
    '#...............................',
    '###.....................',
  ],
  walls: ['7,14 9,15 2.4'],
  spots: ['start 6,8', 'rest 24,15', 'decor 26,15 bench'],
  layouts: [['chest 22,4', 'note 10,20'], ['chest 9,20'], ['secret 5,18 tracks', 'track 12,12 9,14']],
})
```

- **size**: width and depth in meters, 24, 32 or 40 by 24 or 32. The point `0,0` is the top left corner, x to the right, z down.
- **exits**: side `n e s w`, the number of an 8 m cell counting from one, after `:` the width 4–7 m (usually 6). `w1` is the middle of the first cell of the left edge. At least 2 exits are needed, 3 for a fork and a unique place, 1 for an arena, at most 4. Each can become an entrance or an exit, the generator closes the extra ones itself. The more varied the sides, the more varied the maps.
- **map**: a character is 1 m in x, a line is 2 m in z. A short line is filled up with emptiness, there are exactly half as many lines as the depth. The edge between exits closes by itself.

| Character | What |
|---|---|
| `.` | empty |
| `#` `%` | wall; low wall: projectiles and sight pass |
| `~` `,` | deep water; shallow |
| `o` `^` | chasm; lava |
| `*` `+` | ice; rails |

- **walls**: slanted walls, `'x,z x,z … thickness'`, may start with `low`. A wall does not stick out beyond the edge of the piece.
- **grounds**: `'kind x,z width,depth face=30 level=-1'` for turned ground and ground at a height (for water that rises).
- **spots**: places shared by all layouts. **layouts**: the layouts, a combat piece has exactly 3.

The generator turns and mirrors pieces itself: there is no need to draw the same turns.

## Spots

Notation: `'kind x,z x,z … tags'`. There can be several points, `x,z@90` sets the facing in degrees. A tag is either a word or `name=number`.

| Kind | Where and why |
|---|---|
| `foe` | a foe's place, at least 8 per piece, `far` is a shooter's place. The generator decides who and how many |
| `start`, `rest` | one of each in every `passage`: it can be both the entrance and the campfire |
| `chest`, `note` | a chest, a note. Place with a reserve: only some are chosen |
| `rescue` | a rescued villager, in `special` |
| `boss`, `beacon` | one of each per arena |
| `descent` | the way down to the next floor; without it, it goes to a free exit |
| `secret` | one per layout, the first tag is the kind: see below |
| `prop` | a prop, the first tag is its kind, `solid`, `r=0.5`, `hp=`, `light=` |
| `zone` | a zone, `r=2`, `cover` hides, `light` gives light |
| `platform`, `path` | a platform `'platform 5,11 raft a w=4 d=4 speed=2'` and stops `'path 34,11 a n=1'`. The tag `ferry` after the path tag: the crossing is required, the chasm cuts the piece from wall to wall, exits at the far end of the path can only be exits |
| `block` | a building that acts as a wall: the first tag is the kind, `w=` length, `d=` thickness. It blocks the road like a wall |
| `lamp` | an extra lantern. The generator places road ones itself |
| `decor`, `npc` | a look without an action; a villager |

`w=` of `door` and `block` runs **across** the facing. Without degrees the facing is to the right, and the door or house stretches along z (top to bottom on the drawing). For a horizontal one put `@90`: `'door 12,8@90 w=4 crack'`.

| Secret | What else is needed |
|---|---|
| `crack` | `door x,z w=4 crack` closes the niche; broken by strikes |
| `bush` | `door … bush`: a path behind the bushes |
| `lever` | `door … lever` and `lever x,z` |
| `lamp` | `door … lamp` and a dead lamp `deadlamp x,z` |
| `tracks` | a chain `track x,z x,z` to the place |
| `sound` | nothing: the place hums when the hero is near |

All six must be met in a world. A secret that was not chosen is closed with a wall.

The way to open a stash without a niche (`sound`, `tracks`) is chosen by the generator itself by the weights of `SECRET_MIX` (`norms.ts`): a hum, tracks, a bush (forest), a lever or a dead lamp nearby. With a lever or a lamp the stash appears after they have worked. No kind takes more than a quarter, two stashes on one map are different.

Long decorations (a cable, a turn of the rails, a buffer stop, a footbridge, a ford) are checked by `links.test.ts`: the ends meet supports, tracks and banks. The cable and the cabin are turned to the direction of the line plus 90°.

## Rules

- From every exit to every other there is a 3 m passage. Narrower than 3 m but passable for the hero is a slit: widen it or close it.
- A pocket farther than 15 m from the road with one entrance must lead to a reward: `chest`, `note` or `secret` at most 8 m from the end. It is easier to fill in an unneeded nook than to hang a reward on it: dead-end rewards are required and take up the level's quota. There are only two notes per level, so do not close a dead end with a note.
- A foe needs a 0.9 m circle, a campfire, a start and a guardian 1.5 m.
- Do not draw a corridor: a combat piece needs cover, a way around and an open place.
- The calm road from the fork to the unique place is at least 8 m longer than the dangerous one. The generator rejects frames without this difference, so passages and forks need exits on different sides.
- Behind a chest, a note or a wall there is no slit where the hero squeezes in and foes cannot reach: put the chest right against the wall or leave at least 1.5 m behind it. The check names the place: “pocket at …”.
- **Raised water is not checked.** Passability is computed at water level 0. If the water rises in your world, check yourself that the hero is not locked in and can reach the goal.
- `id` starts with the name of the world (`forest.brook`) and never changes again: what the player has already seen is stored by it.
