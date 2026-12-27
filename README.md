<p align="center">
  <img src="docs/img/header.jpg" alt="Lamplighter: the main menu, the hero by a campfire in a world gone dark" width="100%">
</p>

<h1 align="center">Lamplighter</h1>

<p align="center">
  <b>The world went dark. Light it again.</b><br>
  A cozy top-down action RPG for Windows, Linux and Mac
</p>

<p align="center">
  <a href="https://github.com/azatkabiden/lamplighter/releases/latest"><b>Download</b></a> ·
  <a href="#how-to-play">How to play</a> ·
  <a href="#controls">Controls</a> ·
  <a href="#building-from-source">Build it yourself</a>
</p>

---

By a dead campfire you pick up someone else's lantern and set off to light the beacons. Every beacon brings warmth back to the land and new people to your camp. Five worlds lie ahead, each with its own enemies, puzzles and a boss you don't have to kill, only calm down.

- **Lively combat.** Strike, shoot, roll and flash your lantern. Every enemy attack is telegraphed.
- **5 worlds, 15 levels.** Maps are put together anew each time: forks, stashes, chests, people to rescue.
- **5 bosses with three phases each** and a guardian at the end of every regular level.
- **Builds of your own.** Swords, hammers, daggers, bows, wands, armor, artifacts, charms and legendary items with their own effects.
- **A camp.** A blacksmith, a shop, a herbalist, cats and evening lights: every beacon makes it more crowded and cozier.
- **After the story.** Night and Darkness difficulties, the endless Abyss and three trials every day.

Single player, mouse and keyboard, no internet needed. In English and Russian.

## Worlds

| | |
|:---:|:---:|
| ![Forest](docs/img/forest.jpg)<br>**Dusk Forest** | ![Marshes](docs/img/swamp.jpg)<br>**Misty Marshes**, the Toad King fight |
| ![Mines](docs/img/mines.jpg)<br>**Crystal Mines** with singing crystals | ![Pass](docs/img/pass.jpg)<br>**Snowy Pass**, the Ice Owl |
| ![City](docs/img/city.jpg)<br>**City of Dark Windows** | ![Beacon](docs/img/beacon.jpg)<br>**A beacon is lit**, the forest thaws |
| ![Camp](docs/img/camp.jpg)<br>**The camp** in the evening | ![Inventory](docs/img/inventory.jpg)<br>**Inventory** |

## How to play

Download the file for your system:

| System | File | Requirements |
|---|---|---|
| **Windows** | [Lamplighter-Windows-Setup.exe](https://github.com/azatkabiden/lamplighter/releases/latest/download/Lamplighter-Windows-Setup.exe) or [portable zip](https://github.com/azatkabiden/lamplighter/releases/latest/download/Lamplighter-Windows.zip) | Windows 10 or 11, 64-bit |
| **Mac** | [Lamplighter-Mac.zip](https://github.com/azatkabiden/lamplighter/releases/latest/download/Lamplighter-Mac.zip) | macOS 14 or later, Apple silicon or Intel |
| **Linux** | [Lamplighter-Linux.AppImage](https://github.com/azatkabiden/lamplighter/releases/latest/download/Lamplighter-Linux.AppImage) or [tar.gz](https://github.com/azatkabiden/lamplighter/releases/latest/download/Lamplighter-Linux.tar.gz) | 64-bit x86 |

The game isn't signed with a paid certificate, so your system may ask about it the first time. You only need to do this once.

<details open>
<summary><b>Windows</b></summary>

1. Run `Lamplighter-Windows-Setup.exe`. Or unpack the zip and open `Lamplighter.exe` inside.
2. If you see "Windows protected your PC", click **More info** → **Run anyway**.

</details>

<details open>
<summary><b>Mac</b></summary>

1. Unpack the archive and drag `Lamplighter.app` to Applications.
2. Double-click the game. macOS will say it can't check it: click **Done**.
3. Open **System Settings** → **Privacy & Security**, scroll down and click **Open Anyway**.

If macOS says the app is damaged, run this in Terminal:

```sh
xattr -cr /Applications/Lamplighter.app
```

</details>

<details open>
<summary><b>Linux</b></summary>

```sh
chmod +x Lamplighter-Linux.AppImage
./Lamplighter-Linux.AppImage
```

If the AppImage doesn't start, use the archive:

```sh
mkdir lamplighter && tar -xzf Lamplighter-Linux.tar.gz -C lamplighter --strip-components=1
./lamplighter/lamplighter
```

</details>

## Controls

| Action | Key |
|---|---|
| Move | W A S D |
| Aim | mouse |
| Melee attack | left mouse button |
| Ranged attack | right mouse button |
| Roll | Space |
| Lantern flash | Q |
| Artifacts | 1, 2, 3 |
| Potion | R |
| Interact | E |
| Inventory | Tab |
| Level map | M |
| Pause, close a screen | Esc |
| Fullscreen | Settings → Picture; also F11 on Windows and Linux, Control + Command + F on Mac |

Game keys can be changed in Settings → Keys. The language, combat speed, larger text, color schemes and other comforts are in Settings too.

## Saves

The game saves by itself, into one of three slots.

| System | Folder |
|---|---|
| Windows | `%APPDATA%\Lamplighter` |
| Mac | `~/Library/Application Support/Lamplighter` |
| Linux | `~/.local/share/lamplighter` (or `$XDG_DATA_HOME/lamplighter`) |

To move your game to another computer, close it on both and copy `slot*.json` and `settings*.json` from one folder to the other. The files are the same on Windows, Mac and Linux.

## If something goes wrong

- **Slow, or the laptop runs hot.** Settings → Picture: set the frame limit to 60 and the quality to Medium or Low.
- **No picture.** Update your graphics driver and your system.
- **"Lamplighter is already open".** Close the other game window. If you can't see it, end the process or restart the computer.
- **A save is damaged.** The game keeps three earlier copies and picks the newest good one. Don't delete anything from the folder by hand.

## Building from source

You need [Node.js](https://nodejs.org) 22.18 or later.

```sh
git clone --depth 1 https://github.com/azatkabiden/lamplighter.git
cd lamplighter
npm ci
npm run build
```

Then, for your system:

```sh
# Mac: needs Apple's command line tools (xcode-select --install), the result is build/Lamplighter.app
bash shell/mac/build.sh

# Windows and Linux: the result is in build/desktop
cd shell/desktop
npm ci
npm run win      # or npm run linux
npm start        # just run it, no packaging
```

For development there is `npm run dev`; `npm run check` checks the whole project.

## How it's made

TypeScript and [three.js](https://threejs.org) with a renderer and a combat simulation of its own. Models, music and sounds are built by code: there are no ready-made models or recordings in the project. The same seed always gives the same map and the same fight, and the test bots that play the game through to the credits rely on that.

| Folder | What's inside |
|---|---|
| `src/sim` | the rules: combat, enemies, levels, items |
| `src/view`, `src/audio`, `src/ui` | picture, sound, screens |
| `src/lang` | translations |
| `models`, `tools/bake` | models as code, and baking them |
| `shell` | the apps for Mac, Windows and Linux |
| `tools` | checks, bots, balance, measurements |
| `docs` | [documentation](docs/README.md): rules, worlds, enemies, items, rendering |

Third-party parts: [three.js](https://github.com/mrdoob/three.js) (MIT) and the [Podkova](public/fonts/OFL.txt) font (OFL 1.1).
