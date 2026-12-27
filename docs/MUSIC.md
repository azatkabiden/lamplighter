# Lamplighter music

One bank per context, one player per run. Preparation can start during loading.

```ts
import {createMusic, prepareMusic} from 'src/audio/music/index.ts'

const bank = await prepareMusic(context)
const music = createMusic(context, mixer.buses, bank, seed)
music.setCampStage(1)
music.setTheme('camp')
music.setTheme('forest')
music.setIntensity('alert')
music.setIntensity('combat')
music.duck(.9)
music.setIntensity('boss')
music.setTheme('stump')
music.setTheme('forest')
music.setIntensity('calm')
music.setWarm(true)
music.stinger('beacon')
music.stop()
```

Call on events. The player remembers the last values until the next bar. In real time the clock runs by itself. In an OfflineAudioContext call `tick()` 75 ms before each bar line. The scheduling horizon is 120 ms. The intensity changes the strength of new parts over a bar. When the theme changes, the previous one fades in 0.9 s, then 1.3 s of silence (0.25 s with bosses), and the new one starts from the first bar. The stingers `danger` and `beacon` sound at once. After `stop()` the next `setTheme` starts from the first bar. When entering a cold forest reset with `setWarm(false)`.

The camp starts with the harp. Everywhere except the City and The Snuffer the harp plays the keyboard part of the score: the substitution is in `score`. There `form` also splits a theme into loud and quiet parts and adds a second voice. At stage 1 Zahar brings the bass, Galka the brushes. Then Mint adds the flute, Spark the glockenspiel, Tikhon the strings, Ignat the guitar. The camp is always in major. In the forest the `boss` intensity strengthens the current part at 78 beats per minute. Old Man Stump (`stump`, 102 beats) starts with a cello, a creak and a heavy step. From bar 17 the second bow enters, from bar 41 come short strokes. To synchronize with the fight call `setBossPhase(1)`, then 2 and 3 on the health transitions. A call without an argument returns the automatic development.

At the start of a heavy windup call `duck(durationInSeconds)`. The bass and kick go down by 2.5 dB, the attack time constant is 12 ms, the release 75 ms. Overlapping windups keep the ducking until the end of the last one. `hush(seconds)` lowers all music by 7 dB under a line, `speak` calls it by itself.

## How to add a theme

1. In `score.ts` add the tempo to `bpm` and the score to `songs`. Every pair of lines sets eight bars. The first line holds the bass degrees, the second the melody, eight eighths per bar, separated by a space. Degrees go from 0 to f, 7 means an octave, a dot is a rest, a hyphen extends the note. The sign v sets the lower dominant. Write eight independent parts of eight bars. For the main melody set the last argument of `add` to true, so that the test tells it from ornaments.
2. In `score` choose the register and timbre of the soloist. A call to `add` takes the instrument, the beat from zero, the degree, the length in beats, the loudness, the pan and the minimum intensity 0–3. Use the `rng` stream of the given bar. For another meter also change `barLength`, the grid and the accompaniment, now they are in 4/4.
3. For a new timbre add to `bank.ts` the base MIDI note, the number of samples a fifth apart and the length in seconds, then the formula in `synth`. For a new environment choose a loop in `ambience`.
4. Check `node --test src/audio/music/*.test.ts` and `node tools/audio/music.ts`. The second run renders through the mixer in Chromium, measures bar starts, time, loudness and peaks, writes three Ogg files to `shots/T32` and a temporary mix with combat to `.cache/T32`.
