# Как содержимое попадает на экран

Папка вида отдаёт `look: ViewContent` из своего `index.ts`. Все папки уже подключены в `src/view/stage/content.ts`, список не менять. Типы с пояснениями: `src/view/stage/types.ts`. Модель это имя файла из `public/models` без расширения ([MODELS](MODELS.md)).

## Посмотреть своё

`/?level=1-1&seed=3` открывает место сразу, без меню и сохранений. Снимок: `node tools/shot.ts '/?level=1-1&seed=3&spot=chest' --size 1920x1080 --out T50/chest.png` (файл ляжет в `shots/`, ошибки консоли валят команду).

| Слово | Что делает |
|---|---|
| `level` | `1-1` … `5-3` или `camp`; у миров без своих кусков пробные |
| `seed`, `difficulty` | зерно карты; `dusk`, `night`, `dark` |
| `stage`, `beacons` | этап лагеря 0…5 или число маяков |
| `spot`, `n` | встать у места карты: `start`, `foe`, `chest`, `beacon`, `lamp`… или по метке; `n` номер по счёту с нуля |
| `foes` | поставить врагов рядом: `foes=shoroh:6,kustar:2` |
| `props` | состояние предметов: `props=chest:open` |
| `gear` | надеть: `gear=hammer,bow` или имя легенды |
| `warm` | `warm=1`: маяк уже горит |
| `quality`, `hud`, `speed` | `low`, `medium`, `high`; `hud=0` без экрана боя; `speed=5` быстрее |
| `bot` | `bot=medium:1`: играет бот из `tools/bot`, вид и зерно; без `level` проходит настоящее меню и сохранения места 1 |

В консоли разработки: `__sim` мир, `__stage` сцена, `__game` настройки, звук и камера. `__ready` значит, что место нарисовано. В собранной игре их включает `?dev`.

Правила общие:

- Ключ это `def` из sim. Есть запись: сцена сама загрузит модель, поставит, сгладит движение, уберёт. Нет записи: на месте стоит лиловая заготовка с жёлтой шапкой, а в консоли разработки одно предупреждение `вид: нет mobs.kustar`.
- `'chest@swamp'` важнее `'chest'`: так вещь меняется от места к месту. `'camp.*'` подходит ко всем с таким началом. Места: `forest swamp mines pass city camp abyss`.
- Загружаются только модели нужного уровня: место, жители карты, враги мира, страж или босс, надетые вещи.
- Вид ничего не меняет в мире sim. В функциях кадра (`move`, `update`) не создавайте объектов.
- Угол `face` из sim уходит в поворот сам, модель смотрит в +Z.

## Враг

```ts
// src/view/mobs/forest/index.ts
import { mobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { MobLook, ViewContent } from '../../stage/types.ts';
import { KUSTAR, PAWS } from './kustar.ts';              // движения по образцу src/view/anim/shoroh.ts

const kustar: MobLook = {
  model: 'mobs/forest/kustar',
  kind: (bones) => mobKind(skeleton(bones), KUSTAR, { stride: 1.4, paws: PAWS }),
};
export const look: ViewContent = {
  mobs: { kustar },
  fx: [{ effects: { 'touch.kustar.lunge': { … } }, matter: { kustar: 'bark' } }],
  sounds: { 'windup.kustar.lunge': 'kustar.windup', 'kill.kustar': 'kustar.death' },
};
```

Состояние выбирает движение по имени:

| Что в мире | Движение | Если его нет |
|---|---|---|
| стоит, идёт | `idle`, `run` | обязательны |
| атака `kustar.lunge` | `'kustar.lunge'`: −1 начало замаха, 0 касание, 1 конец | ошибка в консоли разработки |
| гибель | `death`, лежит `death` секунд | обязательно |
| спит (`ai.state` `sleep`) | `sleep`, круговое | `idle` вдвое медленнее, глаза ниже |
| появился | `spawn`, 0,6 с | вырастает из земли |
| оглушён, заморожен | `stun`, круговое | покачивается |
| в воздухе | `air`, круговое | `idle` на высоте `air` |
| под землёй и обратно | `dig`, `out` | уходит вниз, выезжает вверх |
| сигнал `cue` с этим врагом: `kustar.rustle` | имя после точки: `rustle`, `value` секунд (0: 0,6 с). Замах важнее | ничего |

Один вид в пяти мирах: `{ shoroh: base, 'shoroh@swamp': { ...base, model: 'mobs/common/shoroh-swamp' } }`. Элитный растёт на 25% и получает цвет свойства сам, и со своей моделью с узором (`elite`) тоже. Вещи без костей (щит, свеча): `parts` с условием `when`. Необычный (босс из кусков, рой): `make`, пример ниже.

## Предмет, постройка, дверь, мелочь, платформа, зона, житель

Запись у всех одна, `ThingLook`, разделы разные: `props`, `walls`, `decor`, `platforms`, `zones`, `people`, `drops`.

```ts
export const look: ViewContent = {
  props: {
    chest: {                                               // состояния: idle, open
      model: 'forest/chest',
      parts: [{ model: 'forest/chest-lid', at: [0, 0.5, -0.3], move(out, t, f) { out.pitch = t.state === 'open' ? -1.9 * Math.min(1, (f.time - t.since) / 0.35) : 0; } }],
    },
    brazier: { model: 'pass/brazier', lamp: { lit: { at: [0, 1.1, 0], color: '#ff9a4a', power: 14, range: 8, flicker: 0.12 } } },   // лампа только в состоянии lit
    trunk: { model: ['forest/trunk-a', 'forest/trunk-b'], still: true, tall: 1.8 },   // не двигается: склеить
  },
  walls: { 'camp.forge': { model: 'camp/forge', still: true, tall: 4 }, 'secret.crack': { model: 'forest/crack', fit: 'width', size: 4 } },
  decor: { logs: { model: 'forest/logs', still: true } },
  platforms: { raft: { model: 'swamp/raft' } },            // t.moving, t.w × t.d
  zones: { bush: { model: 'forest/bush', fit: 'radius', size: 1, move(out, t, f) { out.roll = 0.03 * Math.sin(f.clock * 7 + t.id); } } },
  people: { zahar: { model: 'people/zahar', kind: zaharKind, act: (t, f) => (Math.floor(f.clock / 9) % 3 ? null : 'hammering') } },
};
```

- Скелет не нужен, пока хватает частей: `parts` крутятся вокруг `at` функцией `move`. С костями: `kind`, движение называется как состояние вещи (`open`), круговое идёт по кругу, обычное доходит до конца и держится.
- Сигнал `cue` без существа (`actor` 0) достаётся вещи или зоне, что стоит в его точке: `t.cue` имя после точки (`rustle` у `forest.rustle`), `t.cueAt` когда. Дрожь в `move`: `out.roll = 0.05 * Math.exp(-5 * (f.time - t.cueAt)) * Math.sin(f.clock * 30)`.
- Всё выше метра (вещь, стена, дерево, куст) само становится прозрачным перед героем и врагами рядом: силуэт сцена меряет по модели. Не гаснут только вещи с костями и `make`. Угроза гаснет не до конца, иначе её не видно: `pale: { hot: 0.78, run: 0.78 }`, доля по состояниям (вагонетка).
- `still` кладёт в склейку: почти бесплатно, но сдвинуть нельзя. Исчезнуть может, это дороже: рядом перестраивается кусок. Вещь с размахом больше ±12 м (с учётом `scale`) не склеивайте: край не поместится в числа куска и вывернется.
- `ground.round` обрывает землю по дуге вокруг босса: круглый зал на башне. Обрыв прячет юбка самого зала (`city/hall-skirt`).
- Лампу предмету с `light > 0` сцена ставит сама. Своя: `lamp`, одна или по состояниям.
- Дороги, заборы и дома-стены, что длиннее модели: `fit: 'width'`, `size` ширина модели.

## Место: земля, стены, растения, мост

```ts
// src/view/worlds/forest/index.ts
import { edges, type ViewContent } from '../../stage/types.ts';

export const look: ViewContent = { places: { forest: {
  ground: { bumps: 0.06, road: 2 },
  walls: {
    high: [{ model: 'forest/wall', long: 2.4, deep: 0.7, high: 1.9 }, { model: 'forest/rock', long: 1.8, deep: 1.4, high: 1.6, weight: 2 }],
    low: [{ model: 'forest/log', long: 2, deep: 0.5, high: 0.6 }],
  },
  bridge: { model: 'forest/bridge', long: 2, deep: 3, high: 0.4 },
  scatter: [
    { model: 'forest/pine', per: 9, apart: 1.7, step: 1, height: 6, shadow: true, size: [0.8, 1.25],
      thick: (a) => (a.wall < 0.3 || a.outside > 0 ? 1 : 0) },                         // только в стенах и за краем
    { model: ['forest/grass-a', 'forest/grass-b'], per: 420, grass: true, step: 1, height: 0.4, thick: edges },
    { model: 'forest/mushroom', per: 14, height: 0.3, thick: (a) => edges(a) * (a.patch > 0.6 ? 1 : 0.1) },
  ],
} } };
```

`Around` это расстояния от точки до стены, воды, дороги, места боя, края карты и плавный шум. Правило «у боя реже, по краям гуще» готово: `edges(a)`. Дорогу, берега, площадки, цвет земли, воду и погоду сцена и `src/view/world` делают сами, косые стены выкладываются по отрезку.

## Вещи героя

```ts
export const look: ViewContent = {
  weapons: { sword: { model: 'melee/sword', trail: { from: [0, 0.35, 0], to: [0, 1.15, 0], ink: 'light' } }, bow: { model: null, offhand: 'ranged/bow' }, daggers: { model: 'melee/daggers', offhand: 'melee/daggers' } },
  armor: { knight: { model: 'armor/knight' } },
  shots: { disc: { model: 'ranged/disc-shot', spin: { how: 'flat', speed: 4 } }, crossbow: { model: 'ranged/bolt' } },   // без spin летит носом вперёд
  held: { hook: 'artifacts/hook' },                        // в левой руке на время жеста
  props: { 'artifact.gate': { model: 'artifacts/gate' } }, // что артефакт ставит на землю
};
```

Оружие ищется так: легенда (`winter`), потом редкая вещь (`'sword.rare'`), потом семейство (`sword`). Комплект без записи берёт обычную одежду. Снаряду с моделью эффекты по-прежнему рисуют светлую головку и хвост: не нужны, задайте снаряду свою запись в `fx`.

## Эффекты и звук

- `fx`: книги из `src/view/fx/look.ts`, играются сами по имени события (`touch.<атака>`, `kill.<враг>`, `prop.<def>.<состояние>`, `cue`).
- `sounds`: то же имя события → звук. Готовые: `src/audio/sfx/catalog.ts`. Новый добавьте в `src/audio/<ваша папка>/index.ts`:

```ts
import { Patch } from '../../sfx/synth.ts'
import type { SoundContent } from '../../sfx/catalog.ts'
export const sounds: SoundContent = { 'kustar.windup': { patch: new Patch().air(0, .4, 900, 2, .1), peak: .3, priority: 3 } }
```

Без записи звучит общее: замах по весу врага, материал по миру, шаги по земле.

## Своя функция

```ts
mobs: { 'boss.toad': { model: 'boss/toad', uses: ['boss/toad-tongue'], make(kit, a) {
  const body = kit.copy('boss/toad', 'mob'), tongue = kit.copy('boss/toad-tongue', 'prop'), mob = new Mob(kindOf(kit.model('boss/toad').bones!), a.id);
  return {
    death: 3,
    update(a, at, f) { mob.update(at.x, at.z, at.turn, null, f.dt); mob.write(body.bones, body.actor.row); body.actor.position.set(at.x, at.y, at.z); … },
    flinch(dx, dz, force) { mob.flinch(dx, dz, 0, force); },
    free() { body.free(); tongue.free(); },
  };
} } }
```

То же есть у вещей (`ThingLook.make`) и снарядов (`ShotLook.make`).

## Ощущение удара

Делает сцена сама, для любого врага и оружия: `src/view/feel`. Все числа в `rules.ts`: остановка по тегу оружия, крит, добивание, тяжёлый удар, удар по герою, сбитый щит, толчок и тряска камеры.

- Мир не останавливается. Картинка смотрит на снимок прошлого шага и потом догоняет за 80 мс. Поэтому после каждого `sim.step` приложение зовёт `stage.step()`, а события отдаёт в `stage.on(e)` внутри шага.
- В `move`, `make` и `update` читай мир и время только из того, что пришло в аргументах, не из `__sim`: во время остановки они разные. `f.dt` в остановке 0, `f.real` идёт всегда.
- Вспышку, дрожь, отлёт и полёт добитого получает и своё тело (`make`): место уже сдвинуто в `at`, вспышка в `at.flash` (0…1), её надо передать своим копиям: `body.actor.flash = at.flash ?? 0`.
- Босс погиб: камера 5 с сдвинута к нему, управление у игрока (`WATCH`). Маяк зажёгся (событие `lit`): камера уходит к нему и возвращается (`TOUR` в `src/view/camera`), преграды в это время не бледнеют, ввод игрока пропадает. При «Меньше движения» камера остаётся с героем.
- Настройки: «Меньше движения» убирает толчок, тряску и дрожь, а полёт укорачивает вдвое, «Меньше ярких вспышек» оставляет треть вспышки, «Тряска» отключает только камеру.
- Новому оружию нужна строка в `LIGHT`, иначе остановка будет как у меча.

## Сигналы экранам

`cue` с этими именами открывает экран игры (`src/app/game/index.ts`): `camp.chest`, `camp.board`, `camp.trials`, `camp.abyss`, `camp.book`, `camp.decor` и `abyss.rest`, привал Бездны. Последний шлёт `src/sim/abyss`, когда этаж пройден и `s.w.mod.abyss` готов: `s.emit('cue', { id: 'abyss.rest', actor: 0, x, z, value: этаж })`. Бот экранов не открывает.
