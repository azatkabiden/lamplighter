# Lamplighter documentation

Each decision is written down in one place. If documents disagree, the one listed here is right.

| Question | Document |
|---|---|
| Game rules, hero, controls, progress, camp, the Abyss, trials | [GAME.md](GAME.md) |
| Worlds, 15 levels, generator, bosses | [WORLDS.md](WORLDS.md) |
| How to draw world pieces: format, spots, checks | [PIECES.md](PIECES.md) |
| All foes, guardians, elite traits | [ENEMIES.md](ENEMIES.md) |
| Weapons, armor, artifacts, charms, lenses | [ITEMS.md](ITEMS.md) |
| Formulas, economy, balance limits | [BALANCE.md](BALANCE.md) |
| Story and all texts | [STORY.md](STORY.md) |
| Screens, hints, settings | [UI.md](UI.md) |
| Music and sounds | [AUDIO.md](AUDIO.md) |
| Music player and how to add a theme | [MUSIC.md](MUSIC.md) |
| Look, the F2 reference, worlds | [STYLE.md](STYLE.md) |
| How the hero holds items | [GRIP.md](GRIP.md) |
| Render, model format, ground and water | [RENDER.md](RENDER.md) |
| How content reaches the screen, quick entry and screenshots | [VIEW.md](VIEW.md) |
| Code, layers, budgets | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Checks and what "done" means | [QA.md](QA.md) |

The main numbers live in `src/data`, ITEMS and ENEMIES are updated from them. A test checks that they match.

## Platforms and languages

Released as apps for Windows, Linux and Mac. There is no browser release.
Two languages, English and Russian: Settings → Game, the first launch follows the system. The code holds the English text, `src/lang/ru.ts` is the translation.

## What the game does not have

Online play, gamepad, iPhone and Android, purchases, an editor, jumping and camera rotation.
