# Sound

Everything is synthesized by code through WebAudio, there are no sound files. Long sounds are computed once into a buffer while loading, the game only plays them.

## Music

Warm fairy-tale folk: plucked harp and guitar, flute, glockenspiel, cello, soft brushes, a light rustle of tape. The piano sounds only in the City. Layers of one theme: **calm → alert → combat → boss**, a transition on the bar in 1–2 bars. After the beacon the same theme is in major, with a guitar.

| Theme | Tempo | Character |
|---|---|---|
| Camp (6 stages) | 72 | every villager adds an instrument |
| Forest | 78 | harp, wooden knocking, a flute far away |
| Marshes | 70 | double bass, drops, a muffled bell |
| Mines | 82 | crystal ringing in the middle register, the rhythm of a pick |
| Pass | 66 | drawn-out strings, wind in time |
| City | 88 | a tired waltz, a piano behind the wall |
| The Abyss | 92 | the theme changes every 3 floors, the deeper, the sparser the notes |
| Bosses (5) | 96–112 | the world's theme distorted for the boss |
| Finale, credits | 72 | the camp theme with all instruments |

At least 2 minutes per theme without a repeat, random variations of the parts from the seed.

- A form of eight parts of eight bars: verse, chorus, verse with a second voice, quiet, chorus with a second voice, story, quiet, all together. The verse and chorus are recognized by the first two bars.
- The first note of a bar is almost always from the chord. There are no diminished chords in the worlds.
- After a full round in calm only the place is heard for 7 seconds. A new theme enters after the previous one has faded and 1.3 seconds of silence, faster with bosses.
- The windup of a heavy foe or a boss muffles the bass, a villager's line lowers all music by 7 dB.

## Sounds

- Hit = touch by material (flesh-bark, stone, ice, cloth, metal) + low end + the foe's reaction. 4 variations each, pitch ±6%. One sound does not repeat twice in a row.
- Dense and low: the peak is below 3 kHz, almost nothing above 8 kHz. No ringing.
- Every enemy windup is heard before the hit and from the right side. Heavy foes and bosses have their own recognizable signal.
- Up to 32 voices at once: danger, hero, hits, the rest. A crowd does not turn into noise.
- Ambience: every world has a cold and a warm bed, steps on 6 surfaces, a cat, a campfire.
- Villagers' voices: short musical syllables, each with its own instrument. There is no speech.
- Loudness is set by `spanOf` in `src/audio/sfx/catalog.ts`: combat warnings −21.5…−18.5 LUFS, the rest at most −23, steps from −36.5. A new sound falls into its corridor by itself, `peak` decides only the place inside it.
- At most a third of the sound energy is above 2 kHz, less than a third below 80 Hz.
- The place answers with reverb: short in the camp and forest, longer in a street and cave, muffled in the Abyss.
- Frequent sounds change pitch a little each time, embers in a row climb a pentatonic scale.
- Level: music about −20 LUFS, combat at most −14, peaks up to −1 dB. Pauses and menus muffle combat.

## Checking without ears

- `node --test tools/audio/events.test.ts`: every attack, foe, artifact and sign has a sound, loudness and timbre are within bounds.
- `node tools/audio/listen.ts <folder> [name…]`: mixes a fight with a bot, a crowd of 40 foes with a boss, the camp and all themes, writes wav and measurements (LUFS, peak, number of voices).
