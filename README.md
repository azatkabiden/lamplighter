<p align="center">
  <img src="docs/img/header.jpg" alt="Фонарщик: главное меню, герой у костра в погасшем мире" width="100%">
</p>

<h1 align="center">Фонарщик</h1>

<p align="center">
  <b>Мир погас. Зажги его снова.</b><br>
  Уютная экшен-RPG с видом сверху для Windows, Linux и Mac
</p>

<p align="center">
  <a href="https://github.com/azatkabiden/lamplighter/releases/latest"><b>Скачать</b></a> ·
  <a href="https://azatkabiden.github.io/lamplighter/"><b>Играть в браузере</b></a> ·
  <a href="#управление">Управление</a> ·
  <a href="#сборка-из-исходников">Собрать самому</a>
</p>

---

Ты поднимаешь у мёртвого костра чужой фонарь и идёшь зажигать маяки. Каждый зажжённый маяк возвращает местности тепло, а в лагерь приводит новых жителей. Впереди пять миров, у каждого свои враги, загадки и босс, которого можно не убить, а успокоить.

- **Живой бой.** Удар, выстрел, перекат и вспышка фонаря. Каждую атаку врага видно заранее.
- **5 миров, 15 уровней.** Карты каждый раз собираются заново: развилки, тайники, сундуки, спасённые жители.
- **5 боссов в три фазы** и страж в конце каждого обычного уровня.
- **Сборки под себя.** Мечи, молоты, кинжалы, луки, жезлы, броня, артефакты, чары и легендарные вещи со своими свойствами.
- **Лагерь.** Кузнец, лавка, травница, коты и вечерние огни: с каждым маяком становится теснее и уютнее.
- **После сюжета.** Сложности «Ночь» и «Тьма», бесконечная Бездна и три испытания каждый день.

Один игрок, мышь и клавиатура. Интернет не нужен. Язык игры русский.

## Миры

| | |
|:---:|:---:|
| ![Лес](docs/img/forest.jpg)<br>**Лес** | ![Туманные топи](docs/img/swamp.jpg)<br>**Топи**, бой с Царь-Жабой |
| ![Штольни](docs/img/mines.jpg)<br>**Штольни** с поющими кристаллами | ![Перевал](docs/img/pass.jpg)<br>**Перевал**, Ледяная Сова |
| ![Город](docs/img/city.jpg)<br>**Город**, где погасли все окна | ![Маяк](docs/img/beacon.jpg)<br>**Маяк зажжён**, лес оттаивает |
| ![Лагерь](docs/img/camp.jpg)<br>**Лагерь** вечером | ![Инвентарь](docs/img/inventory.jpg)<br>**Инвентарь** |

## Как запустить

Проще всего [**открыть игру в браузере**](https://azatkabiden.github.io/lamplighter/): Chrome, Edge или другой на основе Chromium, компьютер с мышью. Прогресс хранится в этом браузере.

Приложение работает плавнее и без интернета. Скачай файл для своей системы:

| Система | Файл | Что нужно |
|---|---|---|
| **Windows** | [Fonarshchik-Windows-Setup.exe](https://github.com/azatkabiden/lamplighter/releases/latest/download/Fonarshchik-Windows-Setup.exe) или [без установки, zip](https://github.com/azatkabiden/lamplighter/releases/latest/download/Fonarshchik-Windows.zip) | Windows 10 или 11, 64 бита |
| **Mac** | [Fonarshchik-Mac.zip](https://github.com/azatkabiden/lamplighter/releases/latest/download/Fonarshchik-Mac.zip) | macOS 14 или новее, Apple Silicon или Intel |
| **Linux** | [Fonarshchik-Linux.AppImage](https://github.com/azatkabiden/lamplighter/releases/latest/download/Fonarshchik-Linux.AppImage) или [архив tar.gz](https://github.com/azatkabiden/lamplighter/releases/latest/download/Fonarshchik-Linux.tar.gz) | 64 бита, x86 |

Игра не подписана платным сертификатом, поэтому при первом запуске система может о ней спросить. Это нужно сделать один раз.

<details open>
<summary><b>Windows</b></summary>

1. Запусти `Fonarshchik-Windows-Setup.exe`. Или распакуй zip и открой в нём `Fonarshchik.exe`.
2. Если появилось окно «Система Windows защитила ваш компьютер», нажми «Подробнее» → «Выполнить в любом случае».

</details>

<details open>
<summary><b>Mac</b></summary>

1. Распакуй архив и перетащи `Фонарщик.app` в «Программы».
2. Открой игру двойным щелчком. macOS скажет, что не может её проверить: закрой сообщение кнопкой «Готово».
3. Открой «Системные настройки» → «Конфиденциальность и безопасность», прокрути вниз и нажми «Всё равно открыть».

Если macOS пишет, что приложение повреждено, выполни в «Терминале»:

```sh
xattr -cr "/Applications/Фонарщик.app"
```

</details>

<details open>
<summary><b>Linux</b></summary>

```sh
chmod +x Fonarshchik-Linux.AppImage
./Fonarshchik-Linux.AppImage
```

Если AppImage не запускается, возьми архив:

```sh
mkdir fonarshchik && tar -xzf Fonarshchik-Linux.tar.gz -C fonarshchik --strip-components=1
./fonarshchik/fonarshchik
```

</details>

## Управление

| Действие | Клавиша |
|---|---|
| Ходьба | W A S D |
| Прицел | мышь |
| Ближний бой | левая кнопка мыши |
| Дальний бой | правая кнопка мыши |
| Перекат | Пробел |
| Вспышка фонаря | Q |
| Артефакты | 1, 2, 3 |
| Зелье | R |
| Действие по подсказке | E |
| Инвентарь | Tab |
| Карта уровня | M |
| Пауза, закрыть экран | Esc |
| Полный экран | «Настройки» → «Картинка»; Windows и Linux ещё F11, Mac Control + Command + F |

Игровые клавиши можно переназначить: «Настройки» → «Клавиши». Там же рядом скорость боя, крупный текст, цветовые схемы и другие удобства.

## Сохранения

Игра сохраняется сама, мест три.

| Система | Папка |
|---|---|
| Windows | `%APPDATA%\Fonarshchik` |
| Mac | `~/Library/Application Support/Фонарщик` |
| Linux | `~/.local/share/fonarshchik` (или `$XDG_DATA_HOME/fonarshchik`) |
| Браузер | внутри браузера; очистка данных сайта удалит и прогресс |

Чтобы перенести игру на другой компьютер, закрой её на обоих и скопируй файлы `slot*.json` и `settings*.json` из одной папки в другую. Между Windows, Mac и Linux они одинаковые.

## Если что-то пошло не так

- **Тормозит или греется ноутбук.** «Настройки» → «Картинка»: предел кадров 60, качество «Среднее» или «Низкое».
- **Картинка не появляется.** Обнови драйвер видеокарты и систему. В браузере должно быть включено аппаратное ускорение.
- **«Фонарщик уже открыт».** Закрой другое окно игры, а если его не видно, заверши процесс или перезагрузи компьютер.
- **Файл сохранения испорчен.** Игра хранит три прежние копии и сама возьмёт самую свежую целую. Не удаляй из папки ничего вручную.

## Сборка из исходников

Нужен [Node.js](https://nodejs.org) 22.18 или новее.

```sh
git clone --depth 1 https://github.com/azatkabiden/lamplighter.git
cd lamplighter
npm ci
npm run build
```

Дальше для своей системы:

```sh
# Mac: нужны инструменты Apple (xcode-select --install), итог в build/Фонарщик.app
bash shell/mac/build.sh

# Windows и Linux: итог в build/desktop
cd shell/desktop
npm ci
npm run win      # или npm run linux
npm start        # просто запустить без сборки
```

Для разработки есть `npm run dev`, проверка всего проекта: `npm run check`.

## Как это сделано

TypeScript и [three.js](https://threejs.org), свой рендер, свой симулятор боя. Модели, музыка и звуки строятся кодом: готовых моделей и записей в проекте нет. Одно зерно всегда даёт одну и ту же карту и один и тот же бой, на этом держатся проверочные боты, которые проходят игру до титров.

| Папка | Что внутри |
|---|---|
| `src/sim` | правила игры: бой, враги, уровни, вещи |
| `src/view`, `src/audio`, `src/ui` | картинка, звук, экраны |
| `models`, `tools/bake` | модели на коде и их запекание |
| `shell` | приложения для Mac, Windows и Linux |
| `tools` | проверки, боты, баланс, замеры |
| `docs` | [документация](docs/README.md): правила, миры, враги, вещи, рендер |

Чужое в игре: [three.js](https://github.com/mrdoob/three.js) (MIT) и шрифт [Podkova](public/fonts/OFL.txt) (OFL 1.1).
