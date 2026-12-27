# Worlds, levels, bosses

## How a level is built

A level is assembled from world pieces by a seed. The frame is always the same: entrance → 2–3 combat pieces → campfire → fork (a short dangerous path with a chest or a long calm one) → the level's special place → elite → campfire → arena.

- A piece: 24 × 24 to 40 × 32 m, 2–4 exits, marked spots for foes, chests, secrets, light. **Each world has 21 pieces:** 9 combat ones, each with 3 layouts of foes and small things, 5 passages (entrance and campfires among them, each with its own main thing in the frame), 2 forks, 3 special places (one per level), 2 arenas (guardian and boss). The elite takes a combat piece. Neighboring levels share at most half of the combat pieces. Within a level a piece with the same layout does not repeat, and the same piece does not come twice in a row.
- A level has 9–12 pieces, 1–3 secrets, 5–7 chests, 2–3 campfires (return point, heals fully once).
- Foes on Dusk: about 70 small, 35 normal, 6 heavy, 3–4 elites and a guardian or a boss. At most 40 alive at once.
- Tension goes in waves: easy fight, crowd, breather, a mix of kinds, elite, secret, finale. A fight has 6–12 foes, each combat piece, fork and special place holds 2–3 fights in turn, at most two trap doors per level.
- Secrets: a cracked wall, a path behind the bushes, a lever, a dead lamp to light with a flash or by holding E for 1 s, tracks, a sound from underground.
- The map can always be passed, passages are at least 3 m wide, a dead end longer than 15 m must lead to a reward. From where the player stands it is clear where to go: lanterns burn toward the beacon.
- Water, chasms and lava do not kill: the hero returns to the edge and loses 10% of health. A foe can be pushed in: a small one dies, normal and heavy ones lose 25%, an elite 10%, guardian and boss do not fall.
- **Repeating a level:** the raft, the cage and the avalanche are half as long.
- **Attack damage** (for Power 0, grows as for foes): unless said otherwise, a boss's arc, fan, projectile and wave deal 14; leap, dash, dive, circle and fist 28. A guardian's 12 and 22. Puddles and fire on the ground 4 per second, gas and rocks from the ceiling 14, a blizzard does not wound but builds up cold.
- **Those summoned** by a boss or a guardian, and the small Shards, give no embers, XP or items, and charge the flash half as much. Summoned at once: at most 6. Twin gives one reward, from the last half.

## 1. Dusk Forest

**Look:** the F2 reference: firs, mushrooms, stone, streams. Cold: blue fog. Warm: golden sunset.
**Mechanic:** bushes hide foes. Leaves tremble, eyes show in the light, a flash reveals everyone. A hero in the bushes is not seen by foes until striking.
**Foes:** Bushling, Antlerback, Sporeling.

| Level | P | Place and mood | Special | Guardian |
|---|---|---|---|---|
| 1-1 Old Trail | 1 | trail, footbridges, the first beacon. Teaches everything | rescue of Zahar from a tipped cart | Old Bruin |
| 1-2 Mushroom Hollow | 4 | a hollow with glowing mushrooms as tall as a person | caps bounce and throw foes back, spores heal in the light; Galka's wagon in a spore web: rescue of Galka | Spore Mother |
| 1-3 Forester's Lodge | 7 | old pine wood, storm, broken trunks | a ring of six watch fires: light four to open the clearing | boss |

**Old Man Stump.** An old stump the forest kept its grudge on. A clearing of 26 m with four fallen trunks.
1. *100–65%.* Roots: 3 strips on the ground, 0.8 s. Fist: circle 4 m, 0.9 s. Cones: 5 projectiles in a fan, 0.7 s.
2. *65–30%.* Rolls across the arena along a visible line, 1.1 s; crashes into a trunk, loses it and sits stunned for 4 s. Calls 4 Rustles.
3. *30–0%.* A ring of roots with two gaps, 1.2 s, three times in a row. A young sprout grows from it: hit the sprout and he takes double damage.
- *Night:* decoy stumps, the real one has a light in its hollow. *Darkness:* trunks catch fire and leave flames behind.

## 2. Misty Marshes

**Look:** black water, willows, boardwalks, water lilies, sunken roofs. Cold: green fog. Warm: pink dawn.
**Mechanic:** shallow water slows by 25% (foes too, except swamp ones). Gas bubbles blow up from fire and sparks: circle 3 m, damage to everyone, they go off in a chain.
**Foes:** Drowner, Tadpole, Rotling.

| Level | P | Place | Special | Guardian |
|---|---|---|---|---|
| 2-1 Rotten Boardwalk | 10 | boardwalks over water, boats | the raft crosses the pool by itself, hold it for 60 s; rescue of Mint | Pool Lurker |
| 2-2 Sunken Chapel | 14 | roofs and a bell tower in the water | three bells lower and raise the water | Bellringer |
| 2-3 Firefly Pool | 17 | night, thousands of fireflies | fireflies follow the lantern and show the safe ford | boss |

**Toad King.** Swallowed the swamp beacon and glows from within. An island of 28 m, water all around.
1. *100–65%.* Tongue: line 10 m, 0.7 s; if it hits, it pulls you in. Leap: a shadow on the ground 5 m, 1.0 s. Spit: 3 poison puddles, 0.8 s.
2. *65–30%.* Swallows his tadpoles unless they are killed within 6 s, and heals 3% for each, but not above the phase threshold. The leap makes a ring wave: roll through it. Gas rises at the edges: a blast near the mouth stuns for 4 s.
3. *30–0%.* Swells and inhales for 3 s, pulls you in; a bomb or a flash into the open mouth deals 6% of health (no more than once per 12 s). Three leaps in a row.
- *Night:* a second, decoy shadow of the leap. *Darkness:* the water rises, the island is a quarter smaller.

## 3. Crystal Mines

**Look:** rails, pit props, crystals, underground lakes. Cold: violet darkness. Warm: lamps and rainbows from the crystals.
**Mechanic:** it's dark, you see 9 m around the hero, near lanterns and crystals. A hit lights a crystal for 12 s. Minecarts run on the rails at a lamp signal: they run everyone over, a foe loses 40% of health, an elite 10%, guardian and boss 6%, the hero 25%.
**Foes:** Shard, Stonemason, Flitter.

| Level | P | Place | Special | Guardian |
|---|---|---|---|---|
| 3-1 The Hoist | 20 | cages, shafts, winches | a moving cage: 3 stops, 3 fights; rescue of Spark | Overseer |
| 3-2 Singing Vein | 23 | singing crystals | repeat a tune of 4 notes and a short way and a secret open | The Choir |
| 3-3 The Deep Face | 26 | a ring of rails, cave-ins | track switches: send a minecart into the rubble | boss |

**Blind Drill.** A huge mole in a miner's helmet, drawn to noise. A round hall of 30 m, four bell lamps.
1. *100–65%.* Digs under the floor, the ground swells, he surfaces: circle 4 m, 0.9 s. Claws: arc 120°, 0.7 s. Rocks from the ceiling: 5 shadows, 1.0 s.
2. *65–30%.* Ring a bell: he goes for it, crashes into it and sits stunned for 4 s. Each bell rings twice. Shards: 3.
3. *30–0%.* Digs in a circle and straight through at once, 2 lines of 1.0 s each. The floor cracks, the crystals under it glow and show the way.
- *Night:* false mounds. *Darkness:* puts out the crystals around him, only the helmet shows.

## 4. Snowy Pass

**Look:** snow, cableways, flags, ice bridges. Cold: white haze. Warm: northern lights and lit windows.
**Mechanic:** blizzard gusts every 20–30 s, for 3 s, flags and snow show them in advance, they push at 2 m/s. Cold builds up in the wind, braziers clear it and light your weapon for 8 s.
**Foes:** Snowling, Icepick, Blizzard.

| Level | P | Place | Special | Guardian |
|---|---|---|---|---|
| 4-1 Cable Station | 29 | station, cable cars | a fight in a moving cable car; rescue of Tikhon | Conductor |
| 4-2 White Slope | 32 | slope, ice bridges | the avalanche: for 40 s you run down from shelter to shelter | Old Avalancher |
| 4-3 Observatory | 36 | dome, mirrors, telescope | turn 3 mirrors, the beam melts the ice door | boss |

**Ice Owl.** Kept the stars and froze along with them. The observatory roof of 28 m, three braziers.
1. *100–65%.* Dive along a line, 0.9 s. A fan of 7 feathers, 0.7 s. Wing: arc 150°, 0.8 s.
2. *65–30%.* Takes off and puts out the braziers, a snowstorm narrows the view. Light a brazier with a flash, fire or by holding E for 1 s: a circle of light where you do not freeze. Feathers stick in the ice and explode after 2 s.
3. *30–0%.* Three dives crosswise, 0.8 s each. After the third she gets stuck in the ice for 4 s.
- *Night:* ice mirrors show a false owl. *Darkness:* a brazier burns for only 10 s.

## 5. City of Dark Windows

**Look:** narrow streets, roofs, a clock tower, tram tracks, wet cobbles. Cold: gray-blue rain, bluish windows, about one in eight is lit. Warm: evening, a wave of light runs from the beacon over the windows in a second and a half, and all of them are lit.
**Mechanic:** the hero casts a living shadow: after 1.5 s it repeats the last hit of the hero's combo in the same place. Damage to the hero 10, no more than once per 2 s, it does not wound foes. While the hero stands in window light there is no shadow, and foes are weaker by 15%. Windows are lit with a flash or by holding E for 1 s and burn for 20 s. The ground shows where the shadow will strike.
**Foes:** Shade, Mannequin, Lampthief.

| Level | P | Place | Special | Guardian |
|---|---|---|---|---|
| 5-1 Lower Streets | 39 | alleys, laundry, puddles | the tram moves while its light is on | Street Sweeper |
| 5-2 Clock Square | 42 | a square with a huge clock | the clock hand sweeps the square, the fight goes by sectors | The Twins |
| 5-3 The Tower | 45 | a climb up a spiral tower | floors from past worlds, a fight on each | boss |

Some streets are raised to the roofs: roofing underfoot, a drop into the courtyard instead of walls, footbridges and chimneys. In 5-3, above the floors, at the top of the spiral stairs, The Snuffer stands with a lantern in a mask (Ignat's face is seen only in the finale): he greets with a word, waits until four frames go out, and leaves to open the hall. The entrance to 5-3 is always through the tower gate. The climb is made by the view: the floor is flat, and the city below the parapet sinks lower with each piece, from 3.5 to 15 m. At the top is the hall of lanterns: an open round room with ribs, stained glass and eight lamps.

**The Snuffer.** Ignat, the last lamplighter. The hall of lanterns of 30 m, eight lamps.
1. *100–70%.* Strikes with his snuffer like the hero: a combo of 3 hits, 0.5 s windup each; a roll; a shot of darkness, 0.6 s. Puts out a lamp every 12 s.
2. *70–35%.* The hall is dark. A flash or holding E for 1 s lights a lamp, it burns for 15 s. In the light he is vulnerable, in the dark he takes 40% less. Summons 2 Shades.
3. *35–0%.* Repeats one attack of each past boss: roots, leap, burrows, dive. The last 5%: he stops attacking, the hero offers the lantern (E), and that is the end of the fight.
- *Night:* snuffs two lamps at once. *Darkness:* Ignat's Shadow strikes with a delay.

## Common boss rules

A fight takes 90–150 s at the recommended Power. The pause between combos is 1.5–2.5 s. Every attack has an answer without special items. Phase change: 1.5 s of invulnerability with a short scene, projectiles on the field disappear. A repeat fight skips the entrance. Besides the lens, the first win drops a rare item.
