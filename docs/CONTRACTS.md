# Контракты

Кто чем владеет, как модули разговаривают и как добавить новое. Правила игры здесь не повторяются.

## Host: договор страницы с оболочкой

Страница видит систему только через `src/app/host.ts`. Оболочка (`serve.py` и Swift) не понимает содержимого сохранений: для неё это текст. Сумму, версию и перенос проверяет `app/save` (T20).

**Ключ** файла: `^[a-z0-9-]{1,32}$`. Используются `slot1`, `slot2`, `slot3`, `settings`. Файл на диске: `<ключ>.json`, копии `<ключ>.1.json` (самая свежая) … `<ключ>.3.json`. Другой ключ: ошибка `badkey`.
**Текст** UTF-8, до 8 МБ, больше: `toobig`.

**Запись (обе оболочки):** текст пишется в `<ключ>.tmp` → сброс на диск (`fsync`) → файл читается обратно и сравнивается побайтно → копии сдвигаются 2→3, 1→2, текущий→1 → `tmp` переименовывается в текущий. Любая ошибка: `tmp` удаляется, текущий файл и копии целы. Записи одного ключа идут по очереди.
**Удаление** убирает текущий файл и все копии ключа.

| Метод host.ts | HTTP (`serve.py`) | Сообщение (Mac) | Ответ |
|---|---|---|---|
| `load(key, backup = 0)` | `GET /api/save/<key>?backup=<0..3>` | `{op:'load', key, backup}` | текст; нет файла: HTTP 404, Mac `null` |
| `save(key, text)` | `PUT /api/save/<key>`, тело = текст | `{op:'save', key, text}` | HTTP 204, Mac `true` |
| `remove(key)` | `DELETE /api/save/<key>` | `{op:'remove', key}` | HTTP 204 (и если файла не было), Mac `true` |
| `backups(key)` | `GET /api/save/<key>/backups` | `{op:'backups', key}` | `[{"n":1,"time":<мс с 1970>,"size":<байт>}]`, свежие первыми, нет копий: `[]` |
| `info()` | `GET /api/info` | `{op:'info'}` | объект `HostInfo` ниже |
| `quit()` | `POST /api/quit` | `{op:'quit'}` | HTTP 204, потом сервер завершается; Mac закрывает приложение, ответ не обязателен |
| `fullscreen(on)` | нет: страница сама вызывает Fullscreen API | `{op:'fullscreen', on}` | Mac: новое состояние `true/false` |

```ts
interface HostInfo {
  kind: 'mac' | 'serve' | 'memory';
  version: 1;            // версия этого договора
  os: string;            // 'macos' | 'linux' | …
  savesDir: string;      // показывается в сообщении об ошибке
  recovered: boolean;    // страница перезапущена после падения: сказать об этом игроку
  bot: string | null;    // строка после --bot, например 'medium:12345', иначе null
}
```

**HTTP.** Только `127.0.0.1`, порт любой свободный, адреса `/api/…` на том же порту, что и игра. Ответы `Cache-Control: no-store`. Сервер отвергает (403) запрос, у которого `Host` не `127.0.0.1:<порт>` и не `localhost:<порт>`, а для `PUT`, `POST`, `DELETE` ещё и без заголовка `X-Host: 1`: так чужой сайт не тронет сохранения. Ошибка: `{"error":"<код>"}` с кодом 400 `badkey`, 413 `toobig`, 507 `nospace`, 500 `io`.

**Mac.** `window.webkit.messageHandlers.host.postMessage(сообщение)` возвращает промис (`WKScriptMessageHandlerWithReply`, обычный мир страницы). Ошибка: промис отклоняется строкой с тем же кодом (`badkey`, `toobig`, `nospace`, `io`). Незнакомый `op`: код `badop`.

**Оболочка → страница (Mac):** `window.dispatchEvent(new CustomEvent('host', { detail }))`, где `detail`:
- `{type:'before-quit'}`: Cmd+Q, красная кнопка, выключение. Страница сохраняет и сама зовёт `quit`. Оболочка ждёт ответа 3 с, потом закрывается.
- `{type:'blur'}`, `{type:'focus'}`: окно потеряло или получило фокус.
- `{type:'fullscreen', on}`: состояние сменилось, в том числе не страницей.

У `serve` этих событий нет: страница берёт `blur`, `focus`, `fullscreenchange`, `pagehide` у браузера, на `pagehide` шлёт последнюю запись с `keepalive`.

**`--bot` (Mac).** Страница просит настоящее нажатие: `{op:'press', code:'KeyW', down:true}` или `{op:'mouse', x, y, button:0|1|2|null, down:true|false}` (точки CSS от левого верхнего угла страницы, `button:null` значит только движение). Ответ `true`. Без `--bot` оболочка отвечает `badop`.

**Файлы игры.** `/` отдаёт `dist/index.html`, остальное по пути внутри `dist/`, выход из папки запрещён. Mac: `game://app/…`. Типы: html, js (`text/javascript`), css, json, png, jpg, svg, woff2, wasm, bin (`application/octet-stream`). Файл `*.bin`, начинающийся с байтов `1f 8b`, сжат gzip: `serve.py` добавляет `Content-Encoding: gzip`, Swift распаковывает сам. Загрузчик моделей всё равно проверяет эти два байта, чтобы работать и без оболочки.

## Где что лежит

| Файл | Что |
|---|---|
| `src/core/types.ts` | мир целиком: только данные |
| `src/core/events.ts`, `commands.ts` | что случилось; что попросил игрок и ввод шага |
| `src/core/hooks.ts` | крючки и их аргументы |
| `src/core/api.ts` | `Sim`, API каждого модуля, поведение содержимого, порядок шага |
| `src/core/make.ts` | сборка `Blow`, `Shape`, `StatusSpec`, `takePress`, `inside` |
| `src/core/math.ts`, `rng.ts` | своя математика и случайность |
| `src/data/types.ts`, `formulas.ts` | строки таблиц, формулы BALANCE |
| `src/sim/sim.ts` | `createSim`, `loadSim`, `fingerprint`, `newProfile`, шаг |
| `src/sim/examples/` | наброски на контрактах: три легендарные вещи, Царь-Жаба, Гасильщик, плот, клеть |

`src/core` меняет только ведущий. Не хватает поля: `data: Record<string, number>` есть у существ, снарядов, зон, предметов, платформ, таймеров, черт и ударов; своё состояние модуля лежит в `s.w.mod.<имя>`, прогресс в `s.w.profile.parts.<имя>`. Типы к ним модуль дописывает у себя:

```ts
declare module '../../core/types.ts' { interface ModuleState { loot: { shop: Item[] } } }
```

## Правила sim

1. **Мир это JSON.** В `s.w` нет функций, ссылок одного объекта на другой, `undefined`, NaN и Infinity (вместо неё `FOREVER`). Связь только через `id`, `0` значит «никого». Массивы и `Map` вне `s.w` не хранить: после загрузки их не будет. Исключение: то, что собрано из данных и не меняется.
2. **Время.** `s.w.time` в секундах, `until`, `at`, `since` в нём же. То, что должно замедляться (замах, полёт), копит `t += dt * tempo`.
3. **Модули не импортируют друг друга**, только `s.combat.hit(…)` и подобное. `check` это проверяет. Тесты могут импортировать всё.
4. **Урон только через `s.combat.hit` и `strike`**, лечение через `heal`, состояния через `status`. `Blow` общий, его не меняют: множители идут в `from.mul`, `hit.add`, `hit.cond`, `hit.mul`.
5. **`s.near()` без `out` отдаёт общий массив**: если внутри цикла зовётся что-то ещё, обходить копию `[...s.near(…)]`.
6. **Удаление:** `dead = true`, список чистит мир в конце шага, порядок остальных не меняется. Существ убивает `s.combat.kill`. Герой не получает `dead`: у него `hp = 0`.
7. **Объекты после смерти переиспользуются.** Хранить `id`, а не объект. Картинке нужен погибший: всё о нём в событии `kill`.
8. **События** копятся за шаг и раздаются модулям (`on`) в конце шага, вместе с теми, что появились при раздаче. Картинке, звуку и интерфейсу их отдаёт `listeners` из `createSim`. Нужен ответ сразу: это крючок, а не событие.
9. **Случайность:** `s.rnd('combat')` или функции `core/rng` с `s.w.rng.<поток>`. Карту генератор строит своим потоком от `spec.seed`: одинаковая вылазка даёт одинаковую карту, она не сохраняется, загрузка сверяет отпечаток.
10. Числа и тексты в `data`, в поведении только имена полей.

## Порядок шага

Внутри фазы модули идут так: level, combat, hero, enchants, melee, ranged, artifacts, ai, elite, boss, nav, loot, campaign, abyss, trials, meta.

| Фаза | Что происходит |
|---|---|
| начало | прошлые места запомнены, `fx, fz` обнулены, команды выполнены |
| `input` | свободна: повтор и бот |
| `mods` | combat: `tempo`, `mods` с нуля, крючки `mods` и `step`; hero: здоровье по броне |
| `act` | hero: движение, перекат, E, зелье, вспышка, артефакты; melee и ranged: удары и выстрелы героя |
| `think` | ai: кто спрятан, замахи, повадки; boss: фазы и мысли босса |
| `world` | level: вода, тепло, предметы, платформы, временные стены, волны; abyss: условия |
| `zones` | combat: зоны едут, растут, бьют; nav: ветер и вдох в `fx, fz` |
| `move` | nav: `drive`, ходьба, толчки, стены, толпа, платформы, падение |
| `shots` | ranged: полёт и попадания |
| `settle` | combat: тики состояний; hero: перекат сквозь врагов; loot: подбор; таймеры |
| конец | события розданы, мёртвые убраны |

## Кто чем владеет

| Модуль | Тикет | Пишет поля | Исполняет команды |
|---|---|---|---|
| hero | T10 | `w.hero` (кроме `combo*`, `ammo*`, `flash`), `move` и `face` героя, `hp/maxHp` при смене брони, `run.tries`, `run.rest` | `equip` |
| combat | T11 | `hp`, `shield*`, `statuses`, `tempo`, `mods`, `kx, kz`, `dead`, `safeUntil` героя после удара, вся жизнь `w.zones` | |
| melee | T12 | `action` героя, `hero.combo*` | |
| ranged | T13 | `w.shots`, `hero.ammo*` | |
| nav | T14 | `x, z`, `vx, vz`, `fx, fz`, `drive`, `platform`, `safeX, safeZ`, `move.stuck`, `layer` на время прыжка | |
| ai | T15 | `move`, `action`, `face`, `ai`, `target`, `lure*`, `hidden` врагов | |
| elite | T16 | `rank`, здоровье и черты элитного | |
| boss | T16 | `hpFloor`, `hpCap`, `data.phase` босса | |
| level | T17 | `s.map`, `w.props`, `w.platforms`, `w.walls`, `w.env`, `navVersion`, `run.opened`, `run.secrets` | |
| loot | T18 | `w.drops`, вещи, сумка, сундук, повозка, угольки, опыт, лавка | `take scrap* upgrade transfer buy refreshShop lock seen` |
| enchants | T19 | чары вещей, `hero.flash`, `profile.lens, potion` | `charm* recut* potion lens` |
| artifacts | T43 | `profile.artifacts, artifactSlots` | `artifactSlot` |
| campaign | T44 | `run.done, over`, `profile.beacons, unlocked` | `travel goHome` |
| abyss, trials, meta | T88–T90 | свои разделы, счётчики, достижения | `abyss* trial* decor` |

Содержимое (враг, босс, механика мира) может менять `data` и состояние своих предметов и платформ, ставить `drive` через `s.nav`, `layer = 'under'`, `safeUntil` и `restUntil` своего существа, `env` через `s.level` или напрямую на своём уровне.

Место существа вне nav меняет только `s.place`. Замах прерывает `s.ai.interrupt`. Законченный `drive` виден один шаг (`t = time`, `hitWall`), там и решают, что дальше.

## Как добавить

Папка содержимого отдаёт `export const content: Content`. Все папки уже подключены в `src/sim/content.ts`, общий список править не нужно. Повтор id и неизвестная черта это ошибка при запуске.

- **Свойство вещи, чара, комплект:** строка в `data` и черта в `perks` с именем `legend.<id>`, `charm.<id>`, `kit.<id>` или `family.<id>`. hero сам вешает её с надетой вещи, `perk.from` это uid вещи, `perk.level` ступень. Перезарядка вещи: `s.cooldown(perk.from + ':имя', секунды)`, она переживает снятие. Образец: `examples/legends.ts`. Вещь без поведения работает без особенности: полноту проверяет тест сборки.
- **Враг:** строка `data.foes`, поведение `mobs.<id>` (`think` пишет `me.move` и зовёт `s.ai.attack`) и `attacks['<id>.<атака>']`: замах, фигура, `blow` или `touch`. Предупреждение, очередь и передышку ведёт ai. Образец: `sim/ai/common/mobs.ts`.
- **Свойство элитного:** черта `elite.<id>`. Условие Бездны: `conditions.<id>` со ссылками на черты.
- **Страж, босс:** `bosses.<id>` с порогами фаз и `think`, атаки с местом `free`, начало через `s.boss.start`. Порог, неуязвимость и чистку снарядов ведёт boss. Образцы: `examples/toad.ts`, `snuffer.ts`.
- **Предмет арены:** `props.<id>`: `use` (и `hold`), `hit`, `touch`, `expire`. Ставит `s.level.prop`, состояние меняет `s.level.setProp`, отсюда событие `prop`.
- **Плот, клеть, трамвай:** `platforms.<id>` и `s.level.platform({ path })`. Образец: `examples/transport.ts`.
- **Кусок карты:** строка `PieceDef` в `src/data/worlds/<мир>`: стены, земля, выходы, места `spots`. Механика уровня: `levels['1-2']` с `start` и `step`.
- **Артефакт, линза, зелье:** `artifacts.<id>`, `lenses.<id>`, `potions.<id>` и строка в `data`.
- **Отложенное дело:** `s.after(секунды, 'имя', { owner })` и `timers['имя']` или крючок `timer` у черты с таким id.

## Проверка и снимки

- `node tools/check.ts --ticket T26`: код, размеры моделей и сборки, типы и тесты своих папок. Полный прогон без флага, он меряет и всю папку проекта. Папки тикета: `tools/tickets.ts`.
- `node tools/shot.ts '/?new&seed=3' --out T26/имя.png --keys KeyD --hold 800`: снимок игры или любой страницы проекта. Страница ставит `window.__ready = true`, когда готова. Ошибка или предупреждение в консоли: код выхода 1.
- `node tools/fingerprint.ts 36000 7`: один бой в Node и Chromium.
- Тест модуля: `quiet()` из `sim/examples/fight.ts` даёт пустую арену, `emptyInput()` пустой ввод, `extra` подключает своё содержимое.
