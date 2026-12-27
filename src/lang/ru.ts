// Russian. Keys are the English texts from the code, in the order of the files they come from.
import type { Words } from '../core/text.ts';

export const words: Words = {
  // numbers, word forms, keys
  'ember|embers': 'уголёк|уголька|угольков',
  'item|items': 'вещь|вещи|вещей',
  'attempt|attempts': 'попытка|попытки|попыток',
  'level|levels': 'уровень|уровня|уровней',
  'point|points': 'очко|очка|очков',
  'second|seconds': 'секунда|секунды|секунд',
  'secret|secrets': 'секрет|секрета|секретов',
  'floor|floors': 'этаж|этажа|этажей',
  'condition|conditions': 'условие|условия|условий',
  'charge|charges': 'заряд|заряда|зарядов',
  'gift|gifts': 'подарок|подарка|подарков',
  'beacon|beacons': 'маяк|маяка|маяков',
  'is waiting|are waiting': 'ждёт|ждут|ждут',
  'attempt left|attempts left': 'попытка осталась|попытки осталось|попыток осталось',
  'January February March April May June July August September October November December': 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря',
  'K': '\u00a0тыс.',
  'M': '\u00a0млн',
  'B': '\u00a0млрд',
  'Right ': 'Правый ',
  'Num ': 'Цифр. ',
  'Mouse ': 'Мышь ',
  'R $1': '$1 пр',
  'N $1': 'Ц $1',
  'M$1': 'М$1',
  'Enter#key': 'Ввод',
  'LMB': 'ЛКМ',
  'MMB': 'СКМ',
  'RMB': 'ПКМ',
  'Space': 'Пробел',
  'Language': 'Язык',
  'The game saves and reloads': 'Игра сохранится и перезапустится',
  'Lamplighter': 'Фонарщик',
  'The game didn\'t start: {0}': 'Игра не запустилась: {0}',
  'Rime': 'Иней',
  'Draft': 'Сквозняк',
  'I.': 'И.',
  '“{0}”': '«{0}»',
  '{0}: “{1}”.': '{0}: «{1}».',
  'Restore': 'Вернуть',

  // src/app/game/index.ts
  'Open the chest': 'Открыть сундук',
  'Look at the map': 'Посмотреть карту',

  // src/ui/meta/trials.ts
  'Daily trials': 'Испытания дня',

  // src/app/story/texts.ts
  'To the descent': 'К спуску',

  // src/app/game/index.ts
  'Read the book': 'Читать книгу',
  'Decorate the camp': 'Украсить лагерь',
  'Lift the cart': 'Поднять телегу',
  'Light the campfire': 'Разжечь костёр',
  'Light the fire': 'Зажечь огонь',
  'Talk': 'Поговорить',
  'Pet': 'Погладить',
  'The game tripped': 'Игра споткнулась',
  'Your progress is safe up to the last save. Restart the game and it picks up from there. What happened: {0}': 'Прогресс цел до последней записи. Перезапусти игру, и она продолжится оттуда. Что случилось: {0}',
  'Restart': 'Перезапустить',

  // src/ui/meta/host.ts
  'Close': 'Закрыть',

  // src/ui/menu/saves.ts
  'Old Trail': 'Старая тропа',

  // src/app/host.ts
  'The game can\'t reach its saves, so it didn\'t start. Progress on disk is safe. Close the game and launch it again.': 'Нет связи с сохранениями, поэтому игра не началась. Прогресс на диске цел. Закрой игру и запусти её снова.',

  // src/ui/hud/news.ts
  'Note': 'Записка',

  // src/app/story/texts.ts
  '{up}{left}{down}{right} Move': '{up}{left}{down}{right} Иди',
  '{use} Walk up and press': '{use} Подойди и нажми',
  '{use} Go to the chest': '{use} Подойди к сундуку',
  '{use} Go to the campfire': '{use} Подойди к привалу',
  '{use} Go to the note': '{use} Подойди к записке',
  '{use} Go to the stash': '{use} Подойди к тайнику',
  '{use} Go to the mound': '{use} Подойди к холмику',
  '{use} Go to the lever': '{use} Подойди к рычагу',
  '{use} Go to the lamp': '{use} Подойди к фонарю',
  '{use} Go to the captive': '{use} Подойди к пленнику',
  '{use} Go to the beacon': '{use} Подойди к маяку',
  '{use} Go to the descent': '{use} Подойди к спуску',
  '{use} Go to the watch fire': '{use} Подойди к сторожевому огню',
  '{use} Light the campfire': '{use} Разожги костёр',
  '{use} Go to the cart': '{use} Подойди к телеге',
  '{use} Go to the cocoon': '{use} Подойди к кокону',
  '{use} Go to the boat': '{use} Подойди к лодке',
  '{use} Go to the bell': '{use} Подойди к колоколу',
  '{use} Go to the cage': '{use} Подойди к клети',
  '{use} Go to the signal': '{use} Подойди к сигналу',
  '{use} Go to the switch': '{use} Подойди к стрелке',
  '{use} Go to the crystal': '{use} Подойди к кристаллу',
  '{use} Go to the brazier': '{use} Подойди к жаровне',
  '{use} Go to the cable car': '{use} Подойди к вагончику',
  '{use} Go to the mirror': '{use} Подойди к зеркалу',
  '{use} Go to the window': '{use} Подойди к окну',
  '{use} Go to the tram light': '{use} Подойди к свету трамвая',
  '{use} Hold, don\'t let go': '{use} Держи, не отпускай',
  '{melee} Strike': '{melee} Бей',
  '{dodge} Roll': '{dodge} Перекатись',
  '{ranged} Shoot from afar': '{ranged} Стреляй издали',
  '{flash} Blind them with a flash': '{flash} Ослепи вспышкой',
  '{potion} Drink a potion': '{potion} Выпей зелье',
  '{art} Use the artifact': '{art} Примени артефакт',
  '{dodge} Get to cover, quick': '{dodge} Скорее за укрытие',
  '{bag} Equip your find from the bag': '{bag} Надень находку из сумки',
  '{bag} Spend a charm point': '{bag} Вложи очко чар в инвентаре',
  '{bag} Slot the artifact': '{bag} Поставь артефакт в инвентаре',
  '{map} Look at the map': '{map} Посмотри карту',
  '{use} Upgrade an item at Zahar\'s': '{use} Улучши вещь у Захара',
  '{use} Choose a road': '{use} Выбери дорогу',
  'Quiet. They gone? Good. Cart in one piece? Bad. All right, to the fire.': 'Тише. Они ушли? Хорошо. Телега цела? Плохо. Ладно, пошли к огню.',
  'It\'s not stolen! It\'s found. Slightly before it was lost.': 'Это не краденое! Это найденное. До того, как потеряли.',
  'I was picking moss, and the water came up, and I thought maybe… wait, who are you?': 'Я тут собирала мох, и вода поднялась, и я подумала, что… а ты кто?',
  'I\'ve sat here for 211 hours. The crystals sang off-key. Let\'s go.': 'Сидела тут 211 часов. Кристаллы пели фальшиво. Пойдём.',
  'I wasn\'t lost. I was checking how lost a person could get.': 'Я не заблудился. Я проверял, далеко ли заблудишься.',
  'Who\'s stomping about?': 'Кто топчется?',
  'Ribbit. I mean, mine.': 'Ква. То есть, моё.',
  'Shhh!': 'Ш-ш-ш!',
  'Don\'t breathe on the stars.': 'Не дышите на звёзды.',
  'Put the lantern down. It\'s heavy. I know.': 'Поставь фонарь. Тебе тяжело. Я знаю.',
  'No one waited for me up there. Is anyone waiting for you?': 'Наверху меня никто не ждал. А тебя ждут?',
  'One lantern. And one person again.': 'Один фонарь. И опять один человек.',
  'All four floors. Well then, come up. I\'ll get the door.': 'Все четыре этажа. Что ж, поднимайся. Я открою.',
  'Well, there. Snuff it. What are you waiting for?': 'Ну вот. Гаси. Чего ты ждёшь?',
  'There\'s our lamplighter. Sit by the fire. Hand me your gear, I\'ll mend it. Quietly.': 'Вот и фонарщик. Садись к огню. А вещи давай сюда, подправлю. Тихонько.',
  'Don\'t toss the spares. I\'ll salvage them for embers. No clanging.': 'Лишнее не бросай. Разберу на угольки. Без грохота.',
  'There\'s a map on the board. Crumpled, but the roads on it are real.': 'На доске карта. Мятая, но дороги на ней настоящие.',
  'Open for business! Goods almost new. Prices almost honest.': 'Торгую! Товар почти новый. Цены почти честные.',
  'Found a bit of glass, “Heat”. Pop it in the lantern, give them hot feet.': 'Стёклышко нашлось, «Жар». Вставь в фонарь, пусть у них пятки горят.',
  'I can do transfers now, too. The legend stays, the Power is new.': 'Теперь и переплавлю. Легенда останется, а Сила станет новой.',
  'Put a dummy in the clearing. Hit it all you like. It doesn\'t hold grudges.': 'Поставил на поляне чучело. Бей его сколько хочешь. Оно не обидчивое.',
  'I brewed four potions. Take just one, or they\'ll mix and…': 'Я заварила четыре зелья. Бери одно, а то перемешаются и…',
  'Now I\'ve got artifacts, too. Where from? From the counter.': 'Теперь есть и артефакты. Откуда? С прилавка.',
  'Here\'s a lens, “Tide”. Shoves everyone back. I do feel bad for the toads, they\'re…': 'Вот линза, «Прилив». Отбрасывает всех. Жаб только жалко, они же…',
  'Cutters are laid out. Don\'t like a charm? I\'ll offer two new ones. That makes three.': 'Резцы разложены. Не нравится чара? Дам две новые на выбор. Итого три.',
  'The “Prism” lens. Five beams. I counted twice.': 'Линза «Призма». Пять лучей. Пересчитала дважды.',
  'Three trials every day. I\'d run them myself, but the snow isn\'t what it was.': 'Каждый день три испытания. Прошёл бы сам, да снег не тот.',
  'The “Rime” lens. I used to cool my tea with ice like that.': 'Линза «Иней». Я таким льдом чай остужал.',
  'The descent past the stream is open. I never saw the bottom. I\'ll mind the fire.': 'Спуск за ручьём открыт. Дна я не видел. Огонь подержу.',
  'The “Sunrise” lens. I was saving it for myself. Take it.': 'Линза «Рассвет». Берёг для себя. Возьми.',
  'You can walk the roads at Night, too. It\'s darker. The finds are better.': 'Дороги можно пройти и Ночью. Там темнее. И находки лучше.',
  'Only Darkness is left. I used to go there alone. Don\'t copy me.': 'Осталась Тьма. Раньше я ходил туда один. Не повторяй.',
  'Dreaming of him again? Me too. Go on. I\'ll mind the fire.': 'Опять он тебе снится? Мне тоже. Иди. Я подержу огонь.',
  'The tower again? It\'s only a memory. It does hit hard, though.': 'Снова башня? Это только память. Но бьёт она крепко.',
  'My shadow waits on floor fifty. Tell it I\'m by the fire.': 'На пятидесятом ждёт моя тень. Передай ей, что я у костра.',
  'Fix the hammer, and the hands will remember.': 'Молот почини, а руки сами вспомнят.',
  'Iron likes a whisper. Try it.': 'Железо любит, когда с ним шёпотом. Попробуй.',
  'I\'ll upgrade it twelve times. The thirteenth, it takes personally.': 'Двенадцать раз улучшу. На тринадцатый оно обижается.',
  'A dull sword I\'ll sharpen. A dull hammer is meant to be that way.': 'Тупой меч я наточу. Тупой молот так и задуман.',
  'I\'ll salvage the spares for embers. Doesn\'t hurt the iron. I asked.': 'Разберу лишнее на угольки. Железу не больно. Я спрашивал.',
  'Cinder slept in the forge again. Now the forge is cold. The cat is warm.': 'Уголёк опять спал в горне. Горн теперь холодный. Кот тёплый.',
  'I fixed the cart. It rolls now. Wherever it wants.': 'Телегу я починил. Теперь она едет. Куда хочет.',
  'Dropped the anvil. The cat slept through it. I nearly went gray.': 'Уронил наковальню. Кот не проснулся. Я чуть не поседел.',
  'I talk soft. I\'ve got a heavy voice. Leaves a dent where it lands.': 'Говорю тихо. Голос у меня тяжёлый. Где упадёт, там вмятина.',
  'Looked for my small hammer all day. It was in my hand. Big hand.': 'Искал молоток весь день. Он был в руке. Рука большая.',
  'The beacon used to burn and nobody looked. Now we look.': 'Раньше маяк горел, и никто не смотрел. А теперь смотрим.',
  'There\'s four of us now, counting the cat. Nice and noisy. Quiet, but nice.': 'Нас тут уже четверо, считая кота. Хорошо шумим. Тихо, но хорошо.',
  'Crystal iron rings under the hammer. Beautiful. Very loud.': 'Кристальное железо звенит под молотом. Красиво. Очень громко.',
  'Up on the pass, metal sticks to your hands. Wear mitts. Mine would reach your elbows.': 'На перевале металл липнет к рукам. Надень рукавицы. Мои тебе по локоть.',
  'The city\'s darker than a forge without coals. That\'s all right. Coals we have.': 'Город темнее кузни без углей. Ничего. Угли у нас есть.',
  'It happens. Iron doesn\'t get it the first time either.': 'Бывает. Железо тоже не с первого раза.',
  'Sit by the fire. The sword will cool off, and so will you.': 'Сядь к огню. Меч остынет, и ты тоже.',
  'Bent? We\'ll straighten it. If it bends, it isn\'t broken yet.': 'Погнулось? Выправим. Всё, что гнётся, ещё не сломано.',
  'I sang once. Got an avalanche. I\'ve whispered ever since.': 'Я однажды запел. Лавина сошла. С тех пор шепчу.',
  'I stepped into the forge to warm up. Twenty-second year of warming up.': 'В кузню я зашёл погреться. Греюсь двадцать второй год.',
  'Fresh stock? Sure. Turn around.': 'Обновить товар? Сейчас. Отвернись.',
  'This sword has seen three heroes. Well, “seen”.': 'Этот меч видел трёх героев. Ну, как видел.',
  'There\'s a discount. It was yesterday. Tomorrow it was, too.': 'Скидка есть. Вчера была. Завтра тоже была.',
  'Mail without a single hole. All the holes are factory-made, by design.': 'Кольчуга без дырок. Все дырки штатные, так задумано.',
  'No refunds. Exchanges only: you give me embers, I give you hope.': 'Возврата нет. Есть обмен: ты мне угольки, я тебе надежду.',
  'Shiny? Mine. Not shiny? For sale.': 'Блестит? Моё. Не блестит? Продаю.',
  'Someone made off with my spoon. Respect.': 'Кто-то унёс мою ложку. Уважаю.',
  'The cat stares at me. I stare back. First one to blink is lunch.': 'Кот на меня смотрит. Я на него тоже. Кто моргнёт, тот обед.',
  'Found a button. Then found out whose. It\'s still my button.': 'Нашла пуговицу. Потом нашла, чья. Пуговица всё равно моя.',
  'A magpie doesn\'t steal. A magpie holds things for pickup.': 'Сорока не ворует. Сорока хранит. До востребования.',
  'You can see the beacon three forests away. Customers, too. Keep it shining!': 'Маяк видно за три леса. Покупателей тоже. Свети дальше!',
  'Swamp toads love to haggle. Best customers ever: they taste everything.': 'На болоте жабы торгуются. Лучшие клиенты: всё пробуют на вкус.',
  'Everything glitters in the mines… Bring me a pebble. Or a bucket of pebbles.': 'В штольнях всё блестит… Принеси камушек. Или ведро камушков.',
  'They say the last lamplighter always paid up front. And never haggled. Sad.': 'Говорят, прошлый фонарщик всегда платил вперёд. И никогда не торговался. Грустно.',
  'So many windows in the city! And a spoon behind every one. Kidding. Almost.': 'В городе столько окон! И за каждым чья-то ложка. Шучу. Почти.',
  'Is the gear all right? Then all is well. You too, of course.': 'Вещи целы? Тогда всё в порядке. Ты тоже, конечно.',
  'Chin up. A chin that\'s down sells at half price.': 'Не вешай нос. Повешенный нос идёт за полцены.',
  'That\'s no defeat, that\'s a clearance sale. New stock tomorrow.': 'Это не проигрыш, это распродажа сил. Завтра новый завоз.',
  'I\'ve seen your lantern before. Ignat had it. Wouldn\'t sell, and people asked.': 'Твой фонарь я видела раньше. У Игната. Не продал, а просили.',
  'I used to bring shinies to the beacon. It was dying, and I kept bringing. Silly bird.': 'Я носила блестяшки к маяку. Он гас, а я всё носила. Глупая птица.',
  'Drink. Bitter? Then it\'s the right one.': 'Выпей. Горькое? Значит, то самое.',
  'You drink Long Tea for a long time. If someone hits you, it… well, spills.': 'Долгий чай пьют долго. Если стукнут, он… ну, прольётся.',
  'This one\'s mint, this one isn\'t. The main thing is don\'t… oh. No, that\'s right.': 'Тут мята, тут не мята. Главное, не… ой. Нет, всё верно.',
  'Boiling Water perks you up. Literally: you\'ll run and never stop until…': 'Кипяток бодрит. Буквально: побежишь и не остановишься, пока не…',
  'Mint Ice is for burns and bad thoughts. Less so for thoughts, but still…': 'Мятный лёд от ожогов и дурных мыслей. От мыслей хуже, но тоже…',
  'There was a toad in the greenhouse. I threw her out. She came back with a friend.': 'Жаба в теплице. Я её выгнала. Она вернулась с подругой.',
  'Foam\'s in the mint again. Says it\'s medicinal. Well, she doesn\'t say, but…': 'Пенка опять в мяте. Говорит, что лечится. То есть не говорит, но…',
  'I wanted to tell you something important… tea?': 'Я хотела тебе что-то важное… чай будешь?',
  'I wrote the recipe down so I wouldn\'t forget. Now if I could remember where I put…': 'Я записала рецепт, чтобы не забыть. Теперь бы вспомнить, куда я его…',
  'The kettle\'s whistling. Or it\'s a bird. If it\'s a bird, I really shouldn\'t have…': 'Чайник свистит. Или это птица. Если птица, то я зря её…',
  'The swamp has a pink sky in the morning. I\'d forgotten it could be anything but…': 'На болоте утром розовое небо. Я и забыла, что оно бывает не…',
  'The pool\'s gone clear, rinsing herbs is a joy. Only the toads object, they…': 'Омут посветлел, травы мыть одно удовольствие. Только жабы против, они…',
  'Tea with crystal salt glows. That\'s fine if it\'s just a pinch, but I…': 'Чай с кристальной солью светится. Это ничего, если совсем немного, а я…',
  'One blade of grass grows on the pass. One! Don\'t pick it, I go visit.': 'На перевале растёт одна травинка. Одна! Не рви, я к ней хожу в гости.',
  'Grandma had a window in the city, with a geranium. If you get there, water it.': 'В городе у бабушки было окно с геранью. Если дойдёшь, полей.',
  'Sit. Tea. You can tell me later. Or not…': 'Сядь. Чай. Потом расскажешь. Или не…',
  'A bruise? Plantain leaf. A big bruise? A big plantain leaf.': 'Синяк? Подорожник. Большой синяк? Большой подорожник.',
  'Here\'s a salve. Stings? It\'s working. Doesn\'t sting? Then it\'s jam, and…': 'Вот мазь. Щиплет? Работает. Не щиплет? Значит, это варенье, и…',
  'The Toad King used to live in a jar at my place. Tiny little thing. I…': 'Царь-Жаба раньше сидел у меня в банке. Маленький такой. Я его…',
  'Grandma said tea heals when two people drink it. On my own I never really…': 'Бабушка говорила: чай лечит, когда пьют вдвоём. Одной я его и не…',
  'Seven facets. An eighth would be excessive.': 'Семь граней. Восьмая была бы лишней.',
  'A charm either rings or it doesn\'t. Yours coughs.': 'Чара либо звенит, либо нет. Твоя кашляет.',
  'Two new charms, one old. A choice of three. I checked.': 'Две новые чары, одна старая. Выбор из трёх. Я проверяла.',
  'Don\'t touch the blanks. There are exactly 31. There were 32, but one took offense.': 'Не трогай заготовки. Их ровно 31. Было 32, но одна обиделась.',
  'I change the charm, not the item. The item\'s fine already. A 4 out of 5.': 'Меняю чару, а не вещь. Вещь и так хорошая. На 4 из 5.',
  'There are 40 logs in the fire. Zahar says 39. Zahar is wrong.': 'В костре 40 поленьев. Захар говорит, 39. Захар не прав.',
  'We have two cats and a tail. I count the tail separately.': 'Котов у нас два с хвостом. Хвост считаю отдельно.',
  'The stream babbles in A minor. Thursdays it\'s flat.': 'Ручей журчит в ля миноре. По четвергам врёт.',
  '14 steps to the fire. 15 back. I\'m looking into it.': 'До костра 14 шагов. Обратно 15. Разбираюсь.',
  'The silence lasted 9 seconds. The camp record is 11.': 'Тишина длилась 9 секунд. Рекорд лагеря: 11.',
  'Three worlds are lit, two aren\'t. More than half. I like it.': 'Три мира светятся, два нет. Больше половины. Мне нравится.',
  'The vein sings in tune. A first. I wrote down the notes, all four.': 'Жила поёт в тон. Впервые. Я записала ноты, их четыре.',
  'Frost on the pass: severe. Can\'t be more precise, my fingers won\'t bend.': 'Мороз на перевале: сильный. Точнее не скажу, не гнутся пальцы.',
  'The city: 900 windows. Lit: zero. We\'ll fix that.': 'Город: 900 окон. Горело ноль. Исправим.',
  'All fifteen beacons. I counted three times. The third was for joy.': 'Все пятнадцать маяков. Пересчитала трижды. Третий раз для радости.',
  'The odds were 31%. Try again, they\'ll go up.': 'Вероятность была 31%. Попробуй ещё, станет больше.',
  'Failures: 1. Attempts ahead: many. I am calm.': 'Неудача: 1. Попыток впереди: много. Я спокойна.',
  'Just one error: the angle of the strike. There are only 360. We\'ll find another.': 'Ошибка одна: угол удара. Углов всего 360. Найдём другой.',
  'When nobody can hear, I don\'t count. Almost. One.': 'Когда никто не слышит, я не считаю. Почти. Раз.',
  'I sing. Very quietly. Seven notes out of eight miss. Don\'t count.': 'Я пою. Очень тихо. Из восьми нот мимо семь. Не считай.',
  'All three in one day? I used to do four. Out of three.': 'Все три за день? Я проходил четыре. Из трёх.',
  'Three trials and I\'ll open the chest. The key\'s in the thermos. The thermos is in the snow.': 'За три испытания открою сундук. Ключ в термосе. Термос в снегу.',
  'Don\'t rush. I rushed once and got there before myself.': 'Не спеши. Я однажды поспешил и пришёл раньше себя.',
  'It\'s an easy trial. I thought it up while falling. It was a long fall.': 'Испытание простое. Я его придумал, пока падал. Летел долго.',
  'Three new ones today. Yesterday\'s don\'t count, no matter how much you\'d like.': 'Сегодня новые три. Вчерашние не считаются, даже если очень хочется.',
  'In my day the avalanches were taller. And more polite.': 'В мою бытность лавины были выше. И вежливее.',
  'This scar\'s from a bear. This one\'s from the same bear, but in a dream.': 'Этот шрам от медведя. А этот от того же медведя, но во сне.',
  'There are forty kinds of snow. All of them cold.': 'Снег бывает сорока видов. Все холодные.',
  'I once out-argued an echo. I had the last word.': 'Я однажды переспорил эхо. Последнее слово было за мной.',
  'My compass always points to the kettle. So it works.': 'Мой компас всегда показывает на чайник. Значит, рабочий.',
  'My station\'s snowed in to the roof. I use the chimney. Handy, and warm.': 'Мою станцию занесло по крышу. Вхожу через трубу. Удобно, тепло.',
  'The owl at the observatory? We\'ve met. She doesn\'t recall. It stings.': 'Сова из обсерватории? Я с ней знаком. Она не помнит. Обидно.',
  'You can see the city from the tower. Dark, but the chimneys stand. Folks still live there.': 'С вышки видно город. Тёмный, а трубы целы. Живут там ещё, живут.',
  'The last lamplighter used to walk past my station. Never took tea. Always in a hurry.': 'Прошлый фонарщик ходил мимо моей станции. Чай не пил. Всё спешил.',
  'All lit! I\'ve seen that many lights just once. When I fell headfirst on the ice.': 'Все горят! Столько огней я видел раз. Когда упал головой в лёд.',
  'I once lost to a snowdrift. Twice.': 'Я однажды проиграл сугробу. Дважды.',
  'Retreating takes skill, too. I call it scouting.': 'Отступить тоже надо уметь. Я зову это разведкой.',
  'Face-first in a snowdrift? Excellent. That\'s how all my great deeds begin.': 'Лицом в сугроб? Отлично. С этого начинаются все мои подвиги.',
  'Fine. I was lost that time. Not a word.': 'Ладно. Я тогда заблудился. Никому.',
  'I made up half my stories. Which half, I won\'t say: I don\'t remember myself.': 'Половину историй я выдумал. Которую, не скажу: сам уже не помню.',
  'It\'s dark down there. But now there\'s someone to wait up here.': 'Внизу темно. Но теперь есть кому подождать наверху.',
  'There\'s a campfire every third floor. Take what you have and think: is it enough?': 'На каждом третьем этаже привал. Бери, что есть, и думай, хватит ли.',
  'Take the risk, if you like. But come back. That\'s not a request.': 'Рискуй, если хочется. Но возвращайся. Это не просьба.',
  'The lower you go, the quieter it gets. Don\'t fear the quiet, it doesn\'t bite. Almost.': 'Чем ниже, тем тише. Тишины не бойся, она не кусается. Почти.',
  'You can come up any time. Leave your pride down there, it\'s heavy.': 'Наверх можно в любую минуту. Гордость оставь внизу, она тяжёлая.',
  'The cat came and lay on my feet. I\'m busy now.': 'Кот пришёл, лёг на ноги. Теперь я занят.',
  'There are many kinds of quiet. This is a good one: people breathe in it.': 'Тишина бывает разная. Эта хорошая: в ней дышат.',
  'They gave me a mug. With my name on it. I\'ll hold it a little longer.': 'Мне дали кружку. С моим именем. Я подержу ещё немного.',
  'Mint poured me tea and ran off for honey. Third hour of waiting. Good waiting.': 'Мята налила чай и убежала за мёдом. Третий час жду. Хорошо жду.',
  'Zahar asked if it was too loud for me. In a whisper. I nearly laughed.': 'Захар спросил, не шумно ли мне. Шёпотом. Я чуть не засмеялся.',
  'There\'s a green lamp in one window. Someone there once told me: later.': 'В одном окне горит зелёная лампа. Оттуда мне когда-то сказали: потом.',
  'I lit six fires and gave up. I should have simply called someone.': 'Я зажёг шесть огней и сдался. А надо было просто позвать.',
  'The quiet has changed. It used to wait. Now it rests.': 'Тихо стало иначе. Раньше тишина ждала. Теперь отдыхает.',
  'I lit them alone. A foolish man.': 'Я зажигал их один. Глупый был человек.',
  'The lantern suits you. It was always heavy for me.': 'Фонарь тебе впору. Мне он всегда был тяжёл.',
  'It went out? We\'ll light it. I know how to do that now.': 'Погасло? Зажжём. Это я теперь умею.',
  'I used to lose and say nothing. You\'d better tell me about it.': 'Я проигрывал и молчал. Ты лучше расскажи.',
  'Come on up, take your time. I\'ll wait. I\'m in no hurry anymore.': 'Поднимайся, не спеши. Я подожду. Я теперь никуда не тороплюсь.',
  'I wrote those notes to myself. Turns out they were for you.': 'Записки я писал себе. Вышло, что тебе.',
  'The last beacon didn\'t want to go out. It flickered. I looked away.': 'Последний маяк не хотел гаснуть. Мигал. Я отвернулся.',
  '“Out of oil. The forest is visible without it, for now. — I.”': '«Масло кончилось. Лес пока видно и так. И.»',
  '“Trail\'s still there. Cart creaks. Hush, cart. — Zahar”': '«Тропа на месте. Телега скрипит. Тише, телега. Захар»',
  '“The mushrooms outshine the beacon. Rude.”': '«Грибы светят лучше маяка. Обидно.»',
  '“Don\'t eat the glowing ones. I checked. The blue ones neither.”': '«Не ешьте светящиеся. Я проверил. Синие тоже.»',
  '“They shouldn\'t have cut that stump. It remembers everything.”': '«Пень спилили зря. Он всё помнит.»',
  '“Lit six fires. Nobody came to look. — I.”': '«Зажёг шесть огней. Никто не пришёл посмотреть. И.»',
  '“The boardwalk holds one. Or two thin ones.”': '«Мостки держат одного. Или двух худых.»',
  '“Will return the boat. Last spring. — Mint”': '«Лодку верну. Прошлой весной. Мята»',
  '“We ring so the water knows we\'re here.”': '«Звоним, чтобы вода знала, что мы тут.»',
  '“You can hear the bell on the bottom. The fish complain.”': '«Колокол слышно на дне. Рыбы жалуются.»',
  '“The toad ate the beacon. Looks pleased.”': '«Жаба съела маяк. Вид у неё довольный.»',
  '“The fireflies don\'t go out. I asked why. No answer. — I.”': '«Светлячки не гаснут. Спросил почему. Молчат. И.»',
  '“Hoist down: free. Up: we lost the sign.”': '«Подъёмник вниз: бесплатно. Вверх: объявление потеряли.»',
  '“Do not put out the lamps! Signed. Put out.”': '«Лампы не гасить! Подпись. Погашено.»',
  '“The third crystal\'s A is 4% flat. Enduring it. — Spark”': '«Ля третьего кристалла ниже на 4%. Терплю. Искра»',
  '“They sing when two are listening.”': '«Они поют, когда их слушают двое.»',
  '“The mole isn\'t mean. It\'s loud for him.”': '«Крот не злой. Ему громко.»',
  '“Went down to the very bottom. Here, at least, nobody promised to come. — I.”': '«Спустился на самое дно. Здесь хотя бы никто не обещал прийти. И.»',
  '“The cable car is running two winters late.”': '«Вагончик опаздывает на две зимы.»',
  '“Tea\'s in the thermos. Thermos is in the snow. Snow is everywhere. — Tikhon”': '«Чай в термосе. Термос в снегу. Снег везде. Тихон»',
  '“No shouting. The mountain\'s asleep.”': '«Не кричите. Гора спит.»',
  '“The tracks led up. Down I led myself, quickly.”': '«Следы вели вверх. Вниз вёл я сам, быстро.»',
  '“4112 stars tonight. There were more yesterday.”': '«Сегодня звёзд 4112. Вчера было больше.»',
  '“The owl looked at me like a friend. I left. — I.”': '«Сова смотрела на меня как на друга. Ушёл. И.»',
  '“Neighbor, your window is lit. Thank you for that.”': '«Сосед, у вас горит окно. Спасибо, что горит.»',
  '“Please leave the stairway light on. Please.”': '«Прошу не гасить на лестнице. Прошу.»',
  '“The clock goes on. The people don\'t.”': '«Часы идут. Люди нет.»',
  '“The last one to see the lamplighter told him: later.”': '«Последний, кто видел фонарщика, сказал ему: потом.»',
  '“If you\'re reading this, you have my lantern. It\'s only heavy at first. — I.”': '«Если читаешь это, у тебя мой фонарь. Он тяжёлый только сначала. И.»',
  '“I put it out. It\'s quiet. Why am I still waiting?”': '«Погасил. Тихо. Почему всё ещё жду?»',

  // src/ui/meta/words.ts
  'Zahar': 'Захар',
  'Blacksmith': 'Кузнец',

  // src/app/story/texts.ts
  'Upgrade an item': 'Улучшить вещь',

  // src/ui/meta/words.ts
  'Galka': 'Галка',
  'Magpie trader': 'Сорока-торговка',

  // src/app/story/texts.ts
  'Browse the goods': 'Посмотреть товар',

  // src/ui/meta/words.ts
  'Mint': 'Мята',
  'Herbalist': 'Травница',

  // src/app/story/texts.ts
  'Choose a potion': 'Выбрать зелье',

  // src/ui/meta/words.ts
  'Spark': 'Искра',
  'Gem cutter': 'Огранщица',

  // src/app/story/texts.ts
  'Recut a charm': 'Перековать чару',

  // src/ui/meta/words.ts
  'Tikhon': 'Тихон',
  'Guide': 'Проводник',
  'Ignat': 'Игнат',
  'Keeper of the Abyss': 'Смотритель Бездны',

  // src/app/story/texts.ts
  'Someone': 'Кто-то',

  // src/data/abyss.ts
  'Swift': 'Быстрый',
  'Speed and tempo +25%.': 'Скорость и темп +25%.',
  'Fire Trail': 'Огненный след',
  'Leaves a burning strip for 4 s.': 'Оставляет горящую полосу на 4 с.',
  'Light Shield': 'Щит светом',
  'Shield worth 25% health, a flash breaks it. A new one 15 s after.': 'Щит 25% здоровья, вспышка ломает. Новый через 15 с после поломки.',
  'Twin': 'Двойник',
  'Splits in two at half health.': 'На половине здоровья делится на двух.',
  'Thrower': 'Метатель',
  'Lobs a clump every 6 s, the circle shows.': 'Раз в 6 с кидает ком, круг виден.',
  'Leader': 'Вожак',
  'Neighbors hit 20% harder while it lives.': 'Соседи бьют на 20% сильнее, пока он жив.',
  'Vampire': 'Вампир',
  'Heals with every hit.': 'Лечится за каждое попадание.',
  'Icy': 'Ледяной',
  'Leaves a 3 m circle of cold on death, visible in advance.': 'Погибнув, оставляет круг холода 3 м, он виден заранее.',
  'Teleporter': 'Телепорт',
  'Changes place every 8 s, the spot shows.': 'Раз в 8 с меняет место, точка видна.',
  'Magnet': 'Магнит',
  'Pulls you in every 10 s.': 'Раз в 10 с тянет к себе.',

  // src/data/tasks.ts
  'Mirror': 'Зеркало',

  // src/data/abyss.ts
  'Reflects projectiles for the first 2 s after a windup.': 'Первые 2 с после замаха отражает снаряды.',
  'Last Breath': 'Последний вздох',
  'Fights on for 3 s after death, a flash ends it at once.': 'После гибели бьётся ещё 3 с, вспышка гасит сразу.',

  // src/data/legends.ts
  'Draught': 'Сквозняк',

  // src/data/abyss.ts
  'Flash charges half as fast.': 'Вспышка копится вдвое медленнее.',
  'Crowd': 'Толпа',
  '40% more small enemies, but weaker.': 'Мелких на 40% больше, но они слабее.',
  'Iron': 'Железо',
  'Twice as many Shieldbearers.': 'Щитников вдвое больше.',
  'Fog': 'Туман',
  'You see only 9 m, shooters reach no more than 8 m.': 'Видно только на 9 м, стрелки бьют не дальше 8 м.',
  'Black Ice': 'Гололёд',
  'Everyone is slow to speed up and to stop.': 'Все разгоняются и тормозят медленно.',
  'Hotheads': 'Вспыльчивые',
  'The slain explode after 1 s, the circle shows.': 'Убитый взрывается через 1 с, круг виден.',
  'Hunger': 'Голод',
  'One potion between campfires, but more health sparks.': 'Одно зелье между привалами, зато искр здоровья больше.',
  'Echo': 'Эхо',
  'Every third enemy attack repeats.': 'Каждая третья атака врага повторяется.',
  'Nomads': 'Кочевники',
  'Twice as many elites.': 'Элитных вдвое больше.',
  'Long Night': 'Долгая ночь',
  'Your light shrinks, hitting an enemy restores it.': 'Свет сжимается, попадание по врагу возвращает его.',
  'Swap': 'Мена',
  'Charm ranks on items are shuffled, anew on each floor.': 'Ступени чар на вещах перемешаны, на каждом этаже заново.',
  'Silence': 'Тишина',
  'No ground zones, but windups are 25% longer.': 'Нет зон на земле, зато замахи длиннее на 25%.',

  // src/data/bosses.ts
  'Old Man Stump': 'Пень-Дед',
  'An old stump the forest kept its grudge on.': 'Старый пень, на котором лес держал обиду.',
  'Lure him into a fallen trunk, and at the end hit the young sprout.': 'Замани его в поваленный ствол, а в конце бей молодой побег.',
  'Decoy stumps, the real one has a light in its hollow.': 'Пни-двойники, у настоящего огонёк в дупле.',
  'Trunks catch fire and leave flames behind.': 'Стволы загораются и оставляют огонь.',
  'Toad King': 'Царь-Жаба',
  'Swallowed the swamp beacon and glows from within.': 'Проглотил болотный маяк и светится изнутри.',
  'Kill the tadpoles before he eats them. Lob a bomb into his open mouth, or flash it.': 'Убей головастиков, пока он их не съел. В открытую пасть кидай бомбу или бей вспышкой.',
  'His jump casts a second, decoy shadow.': 'У прыжка вторая тень-обманка.',
  'The water rises, the island is a quarter smaller.': 'Вода поднимается, остров меньше на четверть.',
  'Blind Drill': 'Слепой Бур',
  'A huge mole in a miner\'s helmet, drawn to noise.': 'Огромный крот в шахтёрской каске, идёт на шум.',
  'Ring a bell and step away: the mole will crash into it and be stunned.': 'Ударь в колокол и отойди: крот врежется и оглохнет.',
  'False mounds.': 'Ложные бугры.',
  'Puts out the crystals around him, only the helmet shows.': 'Гасит кристаллы вокруг себя, видно только каску.',
  'Ice Owl': 'Ледяная Сова',
  'Kept the stars and froze along with them.': 'Хранила звёзды и замёрзла вместе с ними.',
  'Light the braziers. After the third dive she gets stuck.': 'Зажигай жаровни. После третьего пике она застрянет.',
  'Ice mirrors show a false owl.': 'Ледяные зеркала показывают ложную сову.',
  'A brazier burns for only 10 s.': 'Жаровня горит только 10 с.',
  'The Snuffer': 'Гасильщик',
  'Puts out beacons. Yet holds the lantern gently.': 'Гасит маяки. А фонарь держит бережно.',
  'Fight near lit lamps. At the end, offer him the lantern.': 'Бейся у зажжённых ламп. В конце поднеси ему фонарь.',
  'Snuffs two lamps at once.': 'Гасит сразу две лампы.',
  'Ignat\'s Shadow strikes with a delay.': 'Тень Игната бьёт с задержкой.',
  'Ignat\'s Shadow': 'Тень Игната',
  'The memory of one who walked alone.': 'Память о том, кто ходил один.',

  // src/data/charms.ts
  'Sharpness': 'Острота',
  'Damage +{damage}.': 'Урон +{damage}.',
  'Tempo': 'Темп',
  'Attack speed +{speed}.': 'Скорость ударов +{speed}.',
  'Precision': 'Точность',
  'Crit chance +{crit}.': 'Шанс крита +{crit}.',
  'Finale': 'Финал',
  'Last hit of a combo +{damage}.': 'Последний удар серии +{damage}.',
  'Coal': 'Уголь',
  '{chance} of hits ignite for 90% of hit damage.': '{chance} ударов поджигают на 90% урона удара.',
  'Frost': 'Иней',
  '{chance} of hits add a stack of cold.': '{chance} ударов дают заряд холода.',
  'Venom': 'Отрава',
  '{chance} of hits add a stack of poison.': '{chance} ударов дают заряд яда.',
  'Sweep': 'Размах',
  'Area +{area}, damage +{damage}.': 'Площадь +{area}, урон +{damage}.',
  'Life Spark': 'Искра жизни',
  'A swing that hits an enemy restores {heal} health.': 'Взмах, задевший врага, возвращает {heal} здоровья.',
  'Execution': 'Казнь',
  '+{damage} to enemies below 30% health.': 'По врагам ниже 30% здоровья +{damage}.',
  'Opening Strike': 'Первый удар',
  '+{damage} to enemies above 80% health.': 'По врагам выше 80% здоровья +{damage}.',
  'Lantern Steel': 'Фонарная сталь',
  'Flash charges {gain} faster, then +{damage} damage for 5 s after it.': 'Вспышка копится на {gain} быстрее, после неё 5 с урон +{damage}.',
  'Marksmanship': 'Меткость',
  'Stockpile': 'Запасливость',
  'Ammo +{ammo}, shots return {back} faster.': 'Запас +{ammo}, заряды возвращаются на {back} быстрее.',
  'Ricochet': 'Рикошет',
  '{chance} chance a shot bounces to a neighbor within 5 m for 50% damage.': '{chance}, что снаряд отскочит в соседа до 5 м с 50% урона.',
  'Pierce': 'Пробой',
  'Pierces one more target for {share} damage.': 'Пробивает ещё одну цель с {share} урона.',
  'Fuel': 'Горючее',
  '{chance} of shots ignite for 40% of shot damage.': '{chance} выстрелов поджигают на 40% урона выстрела.',
  'Ice Tip': 'Ледяной наконечник',
  '{chance} of shots add cold.': '{chance} выстрелов дают холод.',
  'Farsight': 'Дальнозоркость',
  'Damage +{damage} beyond 6 m.': 'Дальше 6 м урон +{damage}.',
  'Quick Hands': 'Быстрые руки',
  'Fire rate and draw speed +{speed}.': 'Темп и натяжение +{speed}.',
  'Mark': 'Метка',
  '{chance} of hits apply Light.': '{chance} попаданий вешают Свет.',
  'Toughness': 'Крепость',
  'Health +{health}.': 'Здоровье +{health}.',
  'Temper': 'Закалка',
  'Damage taken −{taken}.': 'Получаемый урон −{taken}.',
  'Light Step': 'Лёгкий шаг',
  'Run speed +{move}.': 'Бег +{move}.',
  'Nimbleness': 'Увёртка',
  'Roll recovers {rate} faster.': 'Перекат восстанавливается на {rate} быстрее.',
  'Second Wind': 'Второе дыхание',
  'Out of combat, {regen} health per second; sparks heal {spark} more.': 'Вне боя {regen} здоровья в секунду, искры лечат на {spark} больше.',
  'Thorns': 'Шипы',
  'Returns {share} of melee damage.': 'Возвращает {share} ближнего урона.',
  'Mastery': 'Мастерство',
  'Artifact cooldowns −{rate}.': 'Перезарядка артефактов −{rate}.',
  'Bounty': 'Щедрость',
  'Embers +{embers}.': 'Угольки +{embers}.',
  'Calm': 'Спокойствие',
  'Statuses on you are {time} shorter.': 'Состояния на тебе короче на {time}.',
  'Decoy Top': 'Волчок-приманка',
  'Spins for 5 s and distracts enemies within 7 m, except bosses.': 'Крутится 5 с и отвлекает врагов в 7 м, кроме боссов.',
  'Watching beats fighting.': 'Проще смотреть, чем драться.',
  'Ice Bell': 'Ледяной колокол',
  '3 stacks of cold to everyone within 5 m.': '3 заряда холода всем в 5 м.',
  'Ring with care.': 'Звонить осторожно.',

  // src/data/tasks.ts
  'Fireflies': 'Светлячки',

  // src/data/charms.ts
  '4 helpers for 8 s.': '4 помощника на 8 с.',
  'They work for light and a thank-you.': 'Работают за свет и спасибо.',
  'Hook': 'Крюк',
  'Pulls small ones to you, pulls you to big ones.': 'Мелких тянет к тебе, к крупным тянет тебя.',
  'Whoever\'s heavier is right.': 'Кто тяжелее, тот и прав.',
  'Jar of Thunder': 'Банка грома',
  'Lightning jumps across 4 enemies.': 'Молния прыгает на 4 врагов.',
  'Do not shake the jar. Oh, go on, shake it.': 'Банку не трясти. Ну, потряси.',
  'Tar Keg': 'Бочонок смолы',
  'A 4 m puddle for 8 s slows and burns if lit.': 'Лужа 4 м на 8 с замедляет и горит от огня.',
  'Washes out by next spring.': 'Отстирывается к следующей весне.',
  'Owl Feather': 'Перо совы',
  '+30% run speed for 4 s, rolls are free.': '4 с бега +30%, перекаты не тратятся.',
  'The owl lost it. The owl is looking.': 'Сова потеряла. Сова ищет.',
  'Pocket Mirror': 'Зеркальце',
  'For 1.5 s reflects projectiles and half of melee damage.': '1,5 с отражает снаряды и половину ближнего урона.',
  'What goes around comes right back.': 'Кто кидал, тому и прилетит.',
  'Little Seed': 'Семечко',
  'A 5 m hedge grows 2 m in front of you for 6 s.': 'В 2 м перед тобой вырастает куст-стена 5 м на 6 с.',
  'Grows faster than camp gossip.': 'Растёт быстрее лагерных слухов.',
  'Hourglass': 'Песочные часы',
  'Enemies and projectiles at half speed for 3 s, guardians and bosses 20% slower.': '3 с враги и снаряды вдвое медленнее, стражи и боссы на 20%.',
  'The sand\'s in no hurry. Neither are the enemies.': 'Песок не спешит. Враги тоже.',
  'Warm Stone': 'Тёплый камень',
  'A 4 m circle under you heals 3% per second for 6 s.': 'Круг 4 м под тобой на 6 с лечит 3% в секунду.',
  'The cat approves. Inspection passed.': 'Кот признал. Проверка пройдена.',
  'Drum': 'Барабан',
  'Attack speed +25% for 8 s.': '8 с скорость ударов +25%.',
  'The neighbors object. Those are the enemies.': 'Соседи против. Это и есть враги.',
  'Molehill': 'Кротовая нора',
  'Two holes for 12 s: go in one, come out the other.': 'Две норы на 12 с: вошёл в одну, вышел из другой.',
  'The mole doesn\'t mind, just wipe your paws.': 'Крот не против, вытри лапы.',
  'Glow Jar': 'Банка светлячков',
  'Throw: enemies in a 5 m circle are under Light for 6 s.': 'Бросок: в круге 5 м враги под Светом 6 с.',
  'The tenants request holes in the lid.': 'Жильцы просят дырочки в крышке.',
  'Plain Lens': 'Обычная линза',
  'Pushes enemies back.': 'Отталкивает врагов.',
  'Heat': 'Жар',
  'Ignites for 4 s.': 'Поджигает на 4 с.',
  'Tide': 'Прилив',
  'Knocks back 5 m and slows for 4 s.': 'Отбрасывает на 5 м и замедляет на 4 с.',
  'Prism': 'Призма',
  '5 beams that bounce off walls once.': '5 лучей, отражаются от стен один раз.',
  '4 stacks of cold at once.': 'Сразу 4 заряда холода.',
  'Sunrise': 'Рассвет',
  'A circle of light heals 3% per second for 5 s.': 'Круг света 5 с лечит 3% в секунду.',
  'Resin': 'Живица',
  'Heals 60% in a second.': 'Лечит 60% за секунду.',
  'Mint Ice': 'Мятный лёд',
  'Heals 40%, clears statuses and blocks them for 6 s.': 'Лечит 40%, снимает и 6 с не пускает состояния.',
  'Boiling Water': 'Кипяток',
  'Heals 35%, run speed +20% for 5 s.': 'Лечит 35%, 5 с бег +20%.',
  'Long Tea': 'Долгий чай',
  'Heals 80% over 8 s, a hit interrupts it.': 'Лечит 80% за 8 с, прерывается ударом.',

  // src/data/foes.ts
  'Rustle': 'Шорох',
  'Bites up close, leaps from above at range.': 'Кусает вплотную, издали прыгает сверху.',
  'Hit the whole bunch at once.': 'Бей толпой.',
  'Spitter': 'Плевун',
  'Spits single shots and fans, shoves and hops back up close.': 'Плюётся по одному и веером, вблизи толкает и отскакивает.',
  'Catch up, or bat the shot back.': 'Догони или отбей снаряд.',
  'Shieldbearer': 'Щитник',
  'The shield stops 80% of damage from the front. Charges with a shield bash.': 'Спереди щит держит 80% урона. С разбега бьёт щитом.',
  'Get behind, or break the shield: a heavy hit or a full combo head-on.': 'Зайди сзади или сбей щит: тяжёлым ударом или серией в лоб.',
  'Candlesnuff': 'Свечкодув',
  'Shields or heals neighbors, the thread shows. Blows away anyone who gets close.': 'Даёт соседям щит или лечит их, нить видна. Подошедшего сдувает.',
  'Hit it first. A flash cuts the threads.': 'Бей первым. Вспышка рвёт нити.',
  'Bushling': 'Кустарь',
  'Sits in a bush and jumps out. Spins its thorns up close.': 'Сидит в кусте и выпрыгивает. Вплотную кружит колючками.',
  'Watch for eyes and trembling leaves.': 'Смотри на глаза и дрожь листьев.',
  'Antlerback': 'Рогач',
  'Charges in a straight line from afar, sweeps its antlers and stomps up close.': 'Издали несётся по прямой, вблизи метёт рогами и бьёт копытами.',
  'Lure it into a wall: stunned for 2.5 s. When it rears up, step aside, between the rocks.': 'Замани в стену: оглохнет на 2,5 с. Встал на дыбы — отойди вбок, между камнями.',
  'Sporeling': 'Споровик',
  'Swells up near you and on death, the cloud hurts everyone.': 'Раздувается рядом и при гибели, облако ранит всех.',
  'Finish it among its friends and step back.': 'Добей среди своих и отойди.',
  'Drowner': 'Утопец',
  'Grabs you from 5 m, sends a wave up close.': 'Хватает рукой на 5 м, вблизи гонит волну.',
  'Roll to break free.': 'Вырвись перекатом.',
  'Tadpole': 'Головастик',
  'Attacks in swarms of six.': 'Нападает роем по шесть.',
  'Lure it onto land: it\'s half as fast there.': 'Вымани на сушу: там он вдвое медленнее.',
  'Rotling': 'Гнилушка',
  'Throws a poison puddle, slaps rot all around up close.': 'Кидает лужу яда, вблизи шлёпает гнилью вокруг себя.',
  'Don\'t stand in the puddle. Poison burns.': 'Не стой в луже. Яд горит.',
  'Shard': 'Осколок',
  'Throws a fan of shards from afar. On death, splits into two small ones.': 'Издали кидает веер осколков. Погибнув, распадается на двух малых.',
  'Stand between the shards, save strength for the small ones.': 'Встань между осколками, оставь силы на малых.',
  'Stonemason': 'Каменщик',
  'Slams its sledge down and a crack runs along the line. Throws boulders from afar, swings in an arc up close.': 'Бьёт кувалдой в пол, по линии идёт трещина. Издали бросает глыбу, вблизи машет по дуге.',
  'Leave the circle sideways; dodge the swing by going behind.': 'Уйди из круга вбок, от взмаха — за спину.',
  'Flitter': 'Летучка',
  'Dives out of the dark, squeaking.': 'Пикирует из темноты с писком.',
  'Stay in the light: it panics there.': 'Держись света: там она мечется.',
  'Snowling': 'Снежник',
  'Builds a wall and throws lumps of ice.': 'Лепит стенку и кидает ледяные комья.',
  'Go around the wall.': 'Обойди стенку.',
  'Icepick': 'Ледоруб',
  'Two lunges in a row, or a leap from above.': 'Два выпада подряд или прыжок сверху.',
  'Strike after the second lunge and while it tugs its pick out of the ice.': 'Бей после второго выпада и пока он дёргает ледоруб изо льда.',
  'Blizzard': 'Вьюга',
  'Drops icicles where you\'re headed, drifts in a field of cold up close.': 'Издали роняет сосульки туда, куда ты идёшь, вблизи плывёт в поле холода.',
  'Strike when the field fades, or from afar.': 'Бей, когда поле погаснет, или издали.',
  'Shade': 'Тень',
  'Copies your roll and strikes. Vanishes and attacks from behind.': 'Повторяет твой перекат и бьёт. Исчезает и нападает из-за спины.',
  'Freezes in window light. Smoke shows where it will appear.': 'В свете окна замирает. Где появится, видно по дыму.',
  'Mannequin': 'Манекен',
  'Walks while you\'re not looking, spins with arms outstretched up close.': 'Идёт, пока на него не смотришь, вплотную кружится, раскинув руки.',
  'Look at it.': 'Смотри на него.',
  'Lampthief': 'Фонарник',
  'Puts out windows, tosses a dark lantern from afar. In its darkness others hit harder.': 'Гасит окна, издали кидает тёмный фонарь. В его темноте другие бьют сильнее.',
  'Hit it first and light the windows.': 'Бей первым и зажигай окна.',
  'Old Bruin': 'Косолап',
  'His roar calls three Rustles.': 'Рёв зовёт трёх Шорохов.',
  'Spore Mother': 'Матка спор',
  'Releases clouds and a ring of spores with gaps.': 'Выпускает облака и кольцо спор с проходами.',
  'Pool Lurker': 'Омутник',
  'Four hands in a circle.': 'Четыре руки по кругу.',
  'Bellringer': 'Звонарь',
  'The bell strikes in three rings.': 'Колокол бьёт тремя кольцами.',
  'Overseer': 'Приказчик',
  'Whistles for a minecart.': 'Свистом зовёт вагонетку.',
  'The Choir': 'Хор',
  'Three strike in turn, on the beat. Shared health.': 'Трое бьют по очереди в такт, здоровье общее.',
  'Conductor': 'Кондуктор',
  'Runs across the arena three times.': 'Трижды пробегает арену.',
  'Old Avalancher': 'Старый лавинщик',
  'Rolls a snowball across the whole arena.': 'Катит ком через всю арену.',
  'Street Sweeper': 'Дворник',
  'Sweeps darkness in a wide arc.': 'Метёт тьму широкой дугой.',
  'The Twins': 'Близнецы',
  'One stands while you look, the other walks. Shared health.': 'Один стоит, пока смотришь, второй идёт. Здоровье общее.',

  // src/data/legends.ts
  'First Fire': 'Первый огонь',

  // src/data/goals.ts
  'Light your first beacon.': 'Зажги первый маяк.',
  'The Forest Woke Up': 'Лес проснулся',
  'Light every beacon in the forest.': 'Зажги все маяки леса.',
  'The Marshes Warmed Up': 'Топи согрелись',
  'Light every beacon in the marshes.': 'Зажги все маяки топей.',
  'Light Underground': 'Свет под землёй',
  'Light every beacon in the mines.': 'Зажги все маяки штолен.',
  'The Trail Is Clear': 'Тропа видна',
  'Light every beacon on the pass.': 'Зажги все маяки перевала.',
  'Windows Aglow': 'Окна горят',
  'Light every beacon in the city.': 'Зажги все маяки города.',
  'All of Night': 'Вся Ночь',
  'Clear every level on Night.': 'Пройди все уровни на Ночи.',
  'All of Darkness': 'Вся Тьма',
  'Clear every level on Darkness.': 'Пройди все уровни на Тьме.',
  'A Thousand': 'Тысяча',
  'Scatter 1000 Faded.': 'Рассыпь 1000 Угасших.',
  'Bright': 'Ярко',
  'Hit 10 enemies with one flash.': 'Задень 10 врагов одной вспышкой.',
  'Not a Scratch': 'Без царапины',
  '30 hits in a row without taking damage.': '30 ударов подряд без полученного урона.',
  'Clean Work': 'Чистая работа',
  'Beat a guardian without taking damage.': 'Победи стража без урона.',
  'Off Prescription': 'Не по рецепту',
  'Beat a boss without a potion.': 'Победи босса без зелья.',
  'Not a Spark Lost': 'Ни искры мимо',
  'Beat a boss without taking damage.': 'Победи босса без урона.',
  'Missed Me': 'Мимо',
  '50 rolls through an attack.': '50 перекатов сквозь атаку.',
  'Someone Else\'s Hands': 'Чужими руками',
  '100 enemies by gas, minecarts, spores and their own shots.': '100 врагов от газа, вагонеток, спор и их же снарядов.',
  'Five Seconds': 'Пять секунд',
  'Beat an elite in 5 s.': 'Победи элитного за 5 с.',
  'Up Close Only': 'Только вблизи',
  'Clear a level without ranged attacks.': 'Пройди уровень без дальнего боя.',
  'The One': 'Та самая',
  'Find a legendary item.': 'Найди легендарную вещь.',
  'Full Forge': 'Полная кузница',
  'A legendary from each of the 8 melee families.': 'По легендарной каждого из 8 ближних семейств.',
  'Long-Range Shelf': 'Дальняя полка',
  'A legendary from each of the 5 ranged families.': 'По легендарной каждого из 5 дальних семейств.',
  'Wardrobe': 'Гардероб',
  'Collect every armor set.': 'Собери все комплекты брони.',
  'Full Pockets': 'Карманы полны',
  'Find every artifact.': 'Найди все артефакты.',
  'Every Facet': 'Все грани',
  'Collect every lens.': 'Собери все линзы.',
  'To the Limit': 'До предела',
  'Upgrade an item 12 times.': 'Улучши вещь 12 раз.',
  'Unlocked': 'Раскрыта',
  'Unlock every charm on one item.': 'Раскрой все чары на одной вещи.',
  'Curiosity': 'Любопытство',
  'Find 10 secrets.': 'Найди 10 секретов.',
  'Nothing Stays Hidden': 'Ничего не скрыть',
  'Find 50 secrets.': 'Найди 50 секретов.',
  'Other People\'s Mail': 'Чужие письма',
  'Collect every note.': 'Собери все записки.',
  'I Know That Face': 'Знаю в лицо',
  'Meet every enemy.': 'Встреть всех врагов.',
  'Everyone\'s Happy': 'Все довольны',
  'Pet every cat.': 'Погладь всех котов.',
  'Every Corner': 'Каждый угол',
  'See every map piece of every world.': 'Увидь каждый кусок карты каждого мира.',
  'Tenth Floor': 'Десятый этаж',
  'Reach floor 10 of the Abyss.': 'Дойди до 10-го этажа Бездны.',
  'Twentieth Floor': 'Двадцатый этаж',
  'Reach floor 20 of the Abyss.': 'Дойди до 20-го этажа Бездны.',
  'Thirtieth Floor': 'Тридцатый этаж',
  'Reach floor 30 of the Abyss.': 'Дойди до 30-го этажа Бездны.',
  'Rock Bottom': 'Дно',
  'Reach floor 50 of the Abyss.': 'Дойди до 50-го этажа Бездны.',
  'Just a Bit More': 'Ещё немного',
  'Take the risk 4 times in a row.': 'Рискни 4 раза подряд.',
  'A Week': 'Неделя',
  'Complete 7 trials.': 'Пройди 7 испытаний.',
  'A Month': 'Месяц',
  'Complete 30 trials.': 'Пройди 30 испытаний.',
  'All in a Day': 'Все за день',
  'Complete three trials in one day.': 'Пройди три испытания за день.',
  'Bunting': 'Флажки',
  'Hangs between the tent and the pine.': 'Висят между палаткой и сосной.',
  'Bench': 'Скамья',
  'A seat by the fire.': 'Место у костра.',
  'Flower Bed': 'Клумба',
  'Blooms at night, too.': 'Цветёт и ночью.',
  'Birdhouse': 'Птичий домик',
  'Someone\'s already moved in.': 'Кто-то уже поселился.',
  'Scarecrow': 'Пугало',
  'Galka isn\'t scared of it.': 'Галка его не боится.',
  'Snowman': 'Снеговик',
  'Doesn\'t melt.': 'Не тает.',
  'Swing': 'Качели',
  'Creaks a little.': 'Слегка скрипят.',
  'Kite': 'Воздушный змей',
  'Flies over the camp.': 'Летает над лагерем.',
  'Big Garland': 'Большая гирлянда',
  'Lights over the whole clearing.': 'Огни над всей поляной.',
  'Lily Pond': 'Пруд с кувшинками',
  'Comes with one frog.': 'С одной лягушкой.',
  'Fountain': 'Фонтан',
  'The water glows.': 'Вода светится.',
  'Hero Statue': 'Статуя героя',
  'Almost looks like you.': 'Почти похожа.',

  // src/data/legends.ts
  'Furnace': 'Горн',
  'The third hit leaves burning ground for 4 s.': 'Третий удар оставляет горящую землю на 4 с.',
  'Do not pocket. Tested.': 'Не суй в карман. Проверено.',
  'Heavy Sigh': 'Тяжёлый вздох',
  'Hold the windup: wider circle, up to +40% damage.': 'Держи замах: круг шире, урон до +40%.',
  'Breathe in. More. Now hit.': 'Вдохни. Ещё. Вот теперь бей.',
  'Daybreaker': 'Рассветный',
  'The third hit sends a 7 m wave of light at those it missed.': 'Третий удар пускает волну света на 7 м по тем, кого не задел.',
  'Roosters are jealous.': 'Петухи завидуют.',
  'The Debt': 'Долг',
  'Roll through an attack: one hit in the next 2 s deals double.': 'Перекат сквозь атаку: один удар за следующие 2 с вдвое сильнее.',
  'Repay with interest.': 'Вернуть с процентами.',
  'Whisper and Shout': 'Шёпот и Крик',
  'Every 6th hit strikes everyone recently wounded again.': 'Каждый 6-й удар бьёт ещё раз всех недавно раненных.',
  'One whispers, the other yells.': 'Один шепчет, другой орёт.',
  'Wasp Sting': 'Осиное жало',
  'Rolling through an enemy applies 2 poison.': 'Перекат сквозь врага накладывает 2 яда.',
  'The wasp objects. The sting\'s in favor.': 'Оса против. Жало за.',
  'Beacon Needle': 'Маячная игла',
  'The last hit throws the spear 9 m, and it comes back on its own.': 'Последний удар бросает копьё на 9 м, оно вернётся само.',
  'Thread not included.': 'Нитки в комплект не входят.',
  'Hitching Post': 'Коновязь',
  'The third hit pins an enemy down, neighbors take part of its damage.': 'Третий удар прибивает врага к земле, соседи получают часть его урона.',
  'The horses didn\'t complain. The horses left.': 'Кони не жаловались. Кони ушли.',
  'Harvest': 'Жатва',
  'The third hit pulls in enemies within 5 m.': 'Третий удар притягивает врагов в 5 м.',
  'The crop walks right into your hands.': 'Урожай сам идёт в руки.',
  'Moon Sickle': 'Лунный серп',
  'Each kill in a swing speeds up the next by 8%, up to 40%.': 'Каждый убитый за удар ускоряет следующий на 8%, до 40%.',
  'The moon doesn\'t come with brakes.': 'Тормоза у луны не предусмотрены.',
  'Woodcutter': 'Лесоруб',
  'Consecutive hits on one target +6%, up to 18%.': 'Удар по одной цели подряд +6%, до 18%.',
  'Dedicated to stubborn trees.': 'Упрямым деревьям посвящается.',
  'Two Smokes': 'Два дыма',
  'The third hit echoes after 0.4 s.': 'Третий удар повторяется эхом через 0,4 с.',
  'The second smoke is always late.': 'Второй дым всегда опаздывает.',
  'Easter Smoke': 'Пасхальный дым',
  'Smoke lingers for 3 s, enemies in it hit 15% weaker.': 'Дым остаётся на 3 с, враги в нём бьют на 15% слабее.',
  'Smells festive, softens enemies.': 'Праздник пахнет, враги мякнут.',
  'Constellation': 'Созвездие',
  'After a combo the censer circles you for 3 s.': 'После серии кадило 3 с летает вокруг.',
  'Horoscope: pain for everyone nearby.': 'Гороскоп: всем вокруг больно.',
  'Ember Fists': 'Жар-кулаки',
  'A full combo lights your fists: hits burn for 5 s.': 'Полная серия поджигает руки: 5 с удары жгут.',
  'Remember to put out before dinner.': 'Перед ужином не забудь потушить.',
  'Thunderclap': 'Гром ладоней',
  'The last hit is a clap that stuns within 3 m, once every 7 s.': 'Последний удар хлопком оглушает в 3 м, раз в 7 с.',
  'Applause that brings the house down.': 'Аплодисменты, от которых падают.',
  'The Fan': 'Веер',
  'Aim within 8 m: 5 arrows. Farther: one precise shot, +25%.': 'Прицел ближе 8 м: 5 стрел. Дальше: одна точная +25%.',
  'Refreshes anyone who comes near.': 'Освежает всех, кто подошёл.',
  'The Thread': 'Нить',
  'Arrows link two enemies for 5 s: 30% of damage to one hits the other, too.': 'Стрелы связывают двух врагов на 5 с: 30% урона одного получает и другой.',
  'Friends forever. Not by choice.': 'Друзья навек. Не по своей воле.',
  'Clockmaker': 'Часовщик',
  'Every third burst in a row is free.': 'Третья очередь подряд не тратит заряд.',
  'The third one\'s on the house.': 'Третий раз за счёт заведения.',
  'Nail Puller': 'Гвоздодёр',
  'Bolts stick, a melee hit blows them up.': 'Болты застревают, ближний удар взрывает их.',
  'Hammered in, pulled right out. Loudly.': 'Забил и сразу вытащил. Громко.',
  'Pumpkineer': 'Тыквач',
  'The bomb splits into 4 small ones.': 'Бомба распадается на 4 малых.',
  'One pumpkin, five holidays.': 'Одна тыква, а праздников пять.',
  'Firefly': 'Светляк',
  'The bomb first glows for 2 s and draws in small enemies.': 'Бомба сначала светит 2 с и притягивает мелких.',
  'Little ones fly to the light. Bad idea.': 'Мелкие летят на свет. Зря.',
  'The Wick': 'Фитиль',
  'The beam sets the ground beneath it on fire for 2 s.': 'Луч поджигает землю под собой на 2 с.',
  'Do not leave unattended.': 'Не оставлять без присмотра.',
  'North Wire': 'Северный провод',
  '1.5 s on one target: lightning hits 5 enemies.': '1,5 с на одной цели: молния по 5 врагам.',
  'Do not touch with wet paws.': 'Мокрыми лапами не трогать.',
  'Moon and Crescent': 'Луна и Месяц',
  'The disc circles your aim for 1 s before returning.': 'Диск 1 с кружит у прицела перед возвратом.',
  'They part for a second. They miss each other.': 'Расстаются на секунду. Скучают.',
  'Galka\'s Boomerang': 'Бумеранг Галки',
  'A caught disc throws at +10% next time, up to 30%.': 'Пойманный диск следующим броском +10%, до 30%.',
  'It came back. Galka is astonished.': 'Вернулся. Галка в изумлении.',
  'For 5 s after a flash, hits apply Light and heal 0.5%.': 'После вспышки 5 с удары светят и лечат на 0,5%.',
  'Warms, shines and never asks for firewood.': 'Греет, светит и не просит дров.',
  'Ignat\'s Cloak': 'Плащ Игната',
  'You can bank your flash: two charges.': 'Вспышку можно держать: два заряда.',
  'Smells of silence and just a bit of cat.': 'Пахнет тишиной и чуть-чуть котом.',
  'A roll leaves a double, enemies hit it for 1 s.': 'Перекат оставляет двойника, враги бьют его 1 с.',
  'The double agrees to everything. Mistake.': 'Двойник на всё согласен. Зря.',
  'Letter Without an Address': 'Письмо без адреса',
  '3 s without damage: +10% speed and damage, a hit ends it.': '3 с без урона: +10% бега и урона, спадает от удара.',
  'No address, but a running start.': 'Без адреса, зато с разбегу.',
  'Word of Stone': 'Каменное слово',
  'Stand for 1 s: −20% damage taken until you move.': 'Стоишь 1 с: −20% урона, пока не сдвинешься.',
  'Told to “stay”, and you stay.': 'Сказано «стой», и стоишь.',
  'Beacon Door': 'Дверь маяка',
  'Once every 30 s a lethal hit leaves you 1 health and 2 s of invulnerability.': 'Раз в 30 с смертельный удар оставляет одно здоровье и 2 с неуязвимости.',
  'Closes on the first try.': 'Закрывается с первого раза.',
  'Evening Bell': 'Вечерний звон',
  'The knockback also slows, once every 5 s.': 'Отброс ещё и замедляет, раз в 5 с.',
  'Calls you to supper and bonks you on the head.': 'Зовёт к ужину и даёт по лбу.',
  'Third Blow': 'Третий удар',
  'Every third hit you take returns 200% to the enemy.': 'Каждый третий полученный удар возвращает врагу 200%.',
  'Twice politely, then in earnest.': 'Дважды вежливо, потом всерьёз.',
  'Wolf Shadow': 'Волчья тень',
  'First shot after a roll +40%.': 'Первый выстрел после переката +40%.',
  'A tumble, and the hunt is on.': 'Кувырок, и уже охота.',
  'Good Hunt': 'Добрая охота',
  'A kill with a shot returns 2 ammo.': 'Убитый выстрелом возвращает 2 заряда.',
  'Good people get their arrows back.': 'Добрым людям стрелы возвращают.',
  'Mint Wind': 'Мятный ветер',
  'Potions heal and clear statuses in a wave that slows enemies.': 'Зелье лечит и снимает состояния волной, замедляя врагов.',
  'Fresh breath for the whole neighborhood.': 'Свежее дыхание всей округе.',
  'Tea for Two': 'Чай на двоих',
  'Potions work at full health: a 30% shield for 8 s.': 'Зелье можно пить с полным здоровьем: щит 30% на 8 с.',
  'The second cup is always for someone.': 'Второй стакан всегда для кого-то.',
  'Last Lamp': 'Последняя лампа',
  'Below 30% health you glow: enemies in the light hit 20% weaker.': 'Ниже 30% здоровья вокруг свет: враги в нём бьют на 20% слабее.',
  'The worse it gets, the cozier.': 'Чем хуже дела, тем уютнее.',
  'Bedrock': 'Порода',
  'Each elite in a run gives +4% health, up to 20%.': 'Каждый элитный за вылазку +4% здоровья, до 20%.',
  'Builds up slowly, the way rocks do.': 'Копится неспешно, по-каменному.',
  'Short Circuit': 'Короткое замыкание',
  'Using an artifact sends a spark through 4 enemies.': 'Применение артефакта пускает искру по 4 врагам.',
  'It sparks. That\'s not a fault.': 'Искрит. Это не поломка.',
  'Fox Stars': 'Созвездие лиса',
  'The third artifact within 10 s recharges at once, once every 20 s.': 'Третий артефакт за 10 с перезаряжается сразу, раз в 20 с.',
  'The tail counts as three stars.': 'Хвост считается за три звезды.',

  // src/data/levels.ts
  'Zahar\'s cart has tipped over': 'Телега Захара опрокинута',
  'Mushroom Hollow': 'Грибная низина',
  'Mushroom caps bounce, spores heal in the light': 'Шляпки пружинят, споры лечат на свету',
  'Forester\'s Lodge': 'Сторожка лесника',
  'Light four of the six watch fires': 'Зажги четыре сторожевых огня из шести',
  'Rotten Boardwalk': 'Гнилые мостки',
  'Hold the raft for 60 s': 'Держи плот 60 с',
  'Sunken Chapel': 'Затонувшая часовня',
  'Three bells lower the water and open the causeways': 'Три колокола опускают воду и открывают гати',
  'Firefly Pool': 'Светлячковый омут',
  'Fireflies show the ford': 'Светлячки показывают брод',
  'The Hoist': 'Подъёмник',
  'The cage: three stops, three fights': 'Клеть: три остановки, три боя',
  'Singing Vein': 'Поющая жила',
  'Repeat a 4-note tune and the wall will part': 'Повтори мелодию из 4 нот, и стена разойдётся',
  'The Deep Face': 'Глубокий забой',
  'Throw the switch and smash the rubble with a minecart': 'Переведи стрелку и пробей завал вагонеткой',
  'Cable Station': 'Канатная станция',
  'A fight in a moving cable car': 'Бой в едущем вагончике',
  'White Slope': 'Белый скат',
  'The avalanche runs for 40 s, shelters save you': 'Лавина идёт 40 с, спасают укрытия',
  'Observatory': 'Обсерватория',
  'Turn 3 mirrors toward the ice door': 'Поверни 3 зеркала на ледяную дверь',
  'Lower Streets': 'Нижние улицы',
  'The tram moves while its light is on': 'Трамвай едет, когда включён его свет',
  'Clock Square': 'Часовая площадь',
  'The clock hand sweeps the square': 'Стрелка часов метёт площадь',
  'The Tower': 'Башня',
  'Floors from past worlds, a fight on each': 'Этажи прежних миров, по бою на каждом',
  'Dusk Forest': 'Сумеречный лес',
  'Bushes hide enemies and you. A flash reveals everyone.': 'Кусты прячут врагов и тебя. Вспышка выдаёт всех.',
  'Misty Marshes': 'Туманные топи',
  'Shallow water slows, gas bubbles blow up from fire.': 'Мелкая вода замедляет, пузыри газа взрываются от огня.',
  'Crystal Mines': 'Кристальные штольни',
  'It\'s dark. A hit lights a crystal, minecarts run everyone over.': 'Темно. Удар зажигает кристалл, вагонетки сбивают всех.',
  'Snowy Pass': 'Снежный перевал',
  'Gusts push you and build up cold, braziers warm you and light your weapon.': 'Порывы толкают и копят холод, жаровни греют и поджигают оружие.',
  'City of Dark Windows': 'Город погасших окон',
  'A living shadow copies your strike. In window light it\'s gone.': 'Живая тень повторяет твой удар. В свете окна её нет.',

  // src/data/rules.ts
  'Dusk': 'Сумерки',

  // src/ui/meta/abyss.ts
  'Night': 'Ночь',

  // src/data/rules.ts
  'Darkness': 'Тьма',

  // src/data/statuses.ts
  'Fire': 'Огонь',
  'Burns for 30% of hit damage over 3 s.': 'Жжёт на 30% урона удара за 3 с.',
  'Cold': 'Холод',
  'Slows by 10% per stack, five stacks freeze.': 'Замедляет на 10% за заряд, пять зарядов замораживают.',
  'Frozen': 'Заморозка',
  'Can\'t move for 1.5 s.': 'Не двигается 1,5 с.',
  'Warmed': 'Согрет',
  'Immune to cold.': 'Холод не берёт.',
  'Poison': 'Яд',
  '8% of hit damage per second per stack.': '8% урона удара в секунду за заряд.',
  'Stun': 'Оглушение',
  'Can\'t move for 1 s.': 'Не двигается 1 с.',
  'Slow': 'Замедление',
  'Speed −30%.': 'Скорость −30%.',
  'Light': 'Свет',
  'Takes 10% more damage and shows through obstacles.': 'Получает на 10% больше урона и виден за преградой.',
  'Smolder': 'Тление',
  'Censer damage spread over 3 s.': 'Урон кадила, растянутый на 3 с.',

  // src/data/tasks.ts
  'Zahar\'s cart': 'Телега Захара',
  'Zahar is pinned. Lift the cart': 'Захара придавило. Подними телегу',
  'Zahar is free': 'Захар свободен',
  'Cocoon': 'Кокон',
  'Galka\'s caught in a web. Cut the cocoon': 'Галка в паутине. Разруби кокон',
  'The cocoon is torn': 'Кокон порван',

  // src/ui/menu/map.ts
  'Someone needs help': 'Кто-то ждёт помощи',

  // src/data/tasks.ts
  'Someone nearby needs help': 'Рядом ждут помощи',
  'Help has arrived': 'Помощь пришла',
  'Watch fire': 'Сторожевой огонь',
  'Fires': 'Огни',
  'Briars block the clearing. Light the watch fires': 'Шиповник закрыл поляну. Зажги сторожевые огни',
  'The briars parted, the clearing is open': 'Шиповник разошёлся, поляна открыта',
  'Raft': 'Плот',
  'Step on the raft, it will cross the pool': 'Встань на плот, он переплывёт омут',
  'Past the pool': 'Омут позади',
  'Fight them off until it lands': 'Отбивайся, пока не причалит',
  'Mint\'s boat': 'Лодка Мяты',
  'Mint\'s boat is stuck. Help out': 'Лодка Мяты застряла. Помоги',
  'Mint is free': 'Мята свободна',
  'Bell': 'Колокол',
  'Bells': 'Колокола',
  'Each ring lowers the water and opens a causeway': 'Каждый звон опускает воду и открывает гать',
  'The water\'s gone, the causeways are open': 'Вода ушла, гати открыты',
  'Follow the fireflies: they know the ford': 'Иди за светлячками: они знают брод',
  'Ford crossed': 'Брод пройден',
  'Cage': 'Клеть',
  'Stops': 'Остановки',
  'Step into the cage. Fight them off at the stops': 'Встань в клеть. На остановках отбейся',
  'Past the chasm': 'Провал позади',
  'Spark\'s cage': 'Клеть Искры',
  'Spark\'s cage is jammed. Help out': 'Клеть Искры заклинило. Помоги',
  'Spark is free': 'Искра свободна',
  'Singing crystal': 'Поющий кристалл',
  'Notes': 'Ноты',
  'Repeat the tune and the wall will part': 'Повтори мелодию, и стена разойдётся',
  'The wall has parted': 'Стена разошлась',
  'Switch lever': 'Рычаг стрелки',
  'Rubble blocks the shortcut. Throw the switch': 'Завал закрыл короткий ход. Переведи стрелку',
  'Minecart signal': 'Сигнал вагонетки',
  'The switch points at the rubble. Send the minecart': 'Стрелка смотрит в завал. Пусти вагонетку',
  'The rubble is smashed': 'Завал пробит',
  'Cable car': 'Вагончик',
  'Step into the cable car, it will cross the gorge': 'Встань в вагончик, он пойдёт над пропастью',
  'Past the gorge': 'Пропасть позади',
  'Fight them off until it arrives': 'Отбивайся, пока не доедет',
  'Tikhon\'s cable car': 'Вагончик Тихона',
  'Tikhon is snowed in. Help out': 'Тихона занесло снегом. Помоги',
  'Tikhon is free': 'Тихон свободен',
  'Shelter': 'Укрытие',
  'Avalanche': 'Лавина',
  'An avalanche is coming. Snow ledges with a lantern are safe': 'Сойдёт лавина. Спасают снежные навесы с фонарём',
  'The mountain is quiet': 'Гора затихла',
  'Run from shelter to shelter': 'Беги от укрытия к укрытию',
  'Mirrors': 'Зеркала',
  'Guide the beam to the ice door': 'Доведи луч до ледяной двери',
  'The door has melted': 'Дверь растаяла',
  'Tram light': 'Свет трамвая',
  'The tram won\'t go while it\'s dark. Turn on the light': 'Трамвай стоит, пока тёмный. Включи свет',
  'Tram': 'Трамвай',
  'The light is on. Step into the tram': 'Свет горит. Встань в трамвай',
  'Past the street': 'Улица позади',
  'Clock': 'Часы',
  'The hand sweeps the square. Get out of its path': 'Стрелка метёт площадь. Уходи с полосы',
  'Frame': 'Рама',
  'Frames': 'Рамы',
  'Go to the burning frame and fight them off': 'Подойди к горящей раме и отбейся',
  'The tower gates are open': 'Ворота башни открыты',
  'Reach the beacon and light it': 'Дойди до маяка и зажги его',

  // src/data/text/cinema.ts
  'The beacons used to hold the warmth. One lamplighter lit them all.': 'Раньше маяки держали тепло. Зажигал их один фонарщик.',
  'People stopped coming out to the light. He went anyway. Alone.': 'К свету перестали выходить. Он всё равно шёл. Один.',
  'Then the last beacon went out.': 'Потом погас последний маяк.',
  'But the lantern is still warm.': 'Но фонарь ещё тёплый.',
  'Around the fire': 'У костра сидят',
  'Zahar, blacksmith': 'Захар, кузнец',
  'Galka, trader': 'Галка, торговка',
  'Mint, herbalist': 'Мята, травница',
  'Spark, gem cutter': 'Искра, огранщица',
  'Tikhon, guide': 'Тихон, проводник',
  'Keeping warm': 'Греются',
  'Cinder': 'Уголёк',
  'Foam': 'Пенка',
  'Snowdrift': 'Сугроб',
  'Candle': 'Свечка',
  'The beacons burn again': 'Маяки снова горят',
  'No longer snuffing': 'Больше не гасят',
  'The empty seat was saved for': 'Свободное место держали для',
  'Ignat, the keeper': 'Игната, смотрителя',
  'The fire was lit by': 'Огонь зажигал',
  'the one who picked up the lantern': 'тот, кто поднял фонарь',

  // src/ui/menu/loading.ts
  'Light holds when people gather by the fire.': 'Свет держится, когда у огня собираются.',

  // src/data/text/cinema.ts
  'Is this seat taken?': 'Место свободно?',
  '…Thank you.': '…Спасибо.',
  'Hold any key to skip': 'Держи любую клавишу, чтобы пропустить',

  // src/data/weapons.ts
  'Sword': 'Меч',
  'You step lightly as you strike, the third hit is 30% wider.': 'Легко шагаешь в ударе, третий на 30% шире.',
  'Daggers': 'Кинжалы',
  'Barely slow your run. +25% to backs and stunned enemies.': 'Почти не мешают бежать. В спину и по оглушённым +25%.',
  'Hammer': 'Молот',
  'The third hit strikes all around and breaks shields.': 'Третий удар бьёт кругом и сбивает щиты.',
  'Spear': 'Копьё',
  'Skewers everyone in a line.': 'Протыкает всех на линии.',
  'Scythe': 'Коса',
  'The edge of the blade hits 20% harder.': 'Край лезвия бьёт на 20% сильнее.',
  'Axe': 'Топор',
  'You stand still to strike, but take 30% less damage. Beyond 1.6 m, +15% to heavy enemies.': 'Бьёшь стоя, зато в ударе получаешь на 30% меньше. Дальше 1,6 м урон по тяжёлым +15%.',
  'Chain Censer': 'Кадило на цепи',
  '60% of damage at once, 40% as smolder over 3 s.': '60% урона сразу, 40% тлением за 3 с.',
  'Coal Gloves': 'Угольные перчатки',
  'A long combo with a strong finish, you strike on the run.': 'Длинная серия с сильным концом, бьёшь на бегу.',
  'Bow': 'Лук',
  'A drawn shot pierces two.': 'Натянутый выстрел пробивает двоих.',
  'Crossbow': 'Арбалет',
  'Three bolts in a row, each pierces two. The third bursts into shards.': 'Три болта подряд, каждый пробивает двоих. Третий рассыпается на осколки.',
  'Bomb Sling': 'Праща с бомбами',
  'A lobbed bomb. Full force at the center of the circle, 60% weaker at the edge.': 'Бомба по дуге. В середине круга бьёт в полную силу, у края на 60% слабее.',
  'Spark Wand': 'Жезл искр',
  'The beam catches two neighbors.': 'Луч цепляет двух соседей.',
  'Returning Discs': 'Возвратные диски',
  'Hit going out and coming back, bounce once to a neighbor. On the way back they seek out the wounded.': 'Бьют туда и обратно, один раз отскакивают к соседу. На обратном пути сами находят раненого.',
  'Lamplighter\'s Cloak': 'Плащ фонарщика',
  'Flash charges 15% faster.': 'Вспышка копится на 15% быстрее.',
  'Courier\'s Jacket': 'Стёганка гонца',
  'A third roll charge.': 'Третий заряд переката.',
  'Keeper\'s Shell': 'Панцирь смотрителя',
  'Heavy hits don\'t knock you down.': 'Тяжёлый удар не сбивает с ног.',
  'Bellringer\'s Mail': 'Кольчуга звонаря',
  'When hit, knocks back enemies within 3 m, once every 8 s.': 'Получив удар, отбрасывает врагов в 3 м, раз в 8 с.',
  'Hunter\'s Coat': 'Охотничья куртка',
  'Ranged ammo +25%.': 'Запас дальнего оружия +25%.',
  'Herbalist\'s Robe': 'Роба травника',
  'Potion recharges 5 s faster.': 'Зелье перезаряжается на 5 с быстрее.',
  'Miner\'s Overalls': 'Шахтёрская роба',
  'Area damage taken −20%, wider light around you.': 'Урон по площади −20%, свет вокруг шире.',
  'Mantle of Sparks': 'Мантия искр',
  'Artifacts recharge 15% faster.': 'Артефакты перезаряжаются на 15% быстрее.',

  // src/ui/items/why.ts
  'Empty': 'Пусто',

  // src/ui/kit/items.ts
  'Health': 'Здоровье',

  // src/ui/hud/bar.ts
  'none': 'нет',
  'Potion: {0}': 'Зелье: {0}',
  'Unlocks at level {0}': 'Откроется на {0}-м уровне',
  'No artifact': 'Артефакта нет',
  'Flash: {0}%': 'Вспышка: {0}%',

  // src/ui/hud/boss.ts
  'Phase {0} of {1}': 'Фаза {0} из {1}',

  // src/ui/meta/pages.ts
  'Guardian': 'Страж',

  // src/ui/hud/boss.ts
  'guardian': 'страж',
  'Health: {0}': 'Здоровье: {0}',
  'Waiting at its post': 'Ждёт на своём месте',
  'Invulnerable': 'Неуязвим',

  // src/ui/hud/down.ts
  'The fire still holds': 'Огонь ещё держит',

  // src/ui/hud/results.ts
  'The fire went out': 'Огонь погас',

  // src/ui/hud/down.ts
  'Trial complete, no attempt spent.': 'Испытание пройдено, попытка не тратится.',
  'The beacon is lit, no attempt spent.': 'Маяк горит, попытка не тратится.',
  'Back to the campfire.': 'Возврат к привалу.',
  'Back to the entrance.': 'Возврат ко входу.',
  'Some finds from the descent stay below. You keep the XP.': 'Часть находок спуска останется внизу. Опыт с тобой.',
  'Trial failed. You can start it over.': 'Испытание не пройдено. Начать его можно заново.',
  'You keep your XP, embers and items.': 'Опыт, угольки и вещи остаются с тобой.',

  // src/ui/hud/index.ts
  'Beacon lit. Home in {0}\u00a0s': 'Маяк горит. Домой через {0}\u00a0с',

  // src/ui/hud/map.ts
  'Minimap': 'Мини-карта',

  // src/ui/hud/marks.ts
  'Enemy winding up': 'Враг замахнулся',

  // src/ui/menu/map.ts
  'Beacon': 'Маяк',

  // src/ui/meta/abyss.ts
  'Campfire': 'Привал',

  // src/ui/hud/news.ts
  'and {0} more': 'и ещё {0}',

  // src/ui/kit/items.ts
  'Power {0}': 'Сила {0}',

  // src/ui/hud/news.ts
  'to Galka\'s wagon': 'в повозку Галки',

  // src/ui/meta/pages.ts
  'Artifact': 'Артефакт',

  // src/ui/hud/news.ts
  'Read it in the book': 'Прочесть можно в книге',

  // src/ui/items/relics.ts
  'Lens': 'Линза',

  // src/ui/meta/pages.ts
  'Lantern lens': 'Линза фонаря',

  // src/ui/hud/news.ts
  'Level up': 'Новый уровень',

  // src/ui/hud/results.ts
  'Level {0}': 'Уровень {0}',

  // src/ui/hud/news.ts
  'You have a charm point': 'Есть очко чар',
  'Unlocked#news': 'Открылось',
  'Achievement': 'Достижение',
  'Secret': 'Секрет',
  'Found {0} of {1}': 'Найдено {0} из {1}',
  'Found': 'Найден',
  'The fire is lit': 'Огонь горит',
  'You\'ll return here': 'Возврат будет отсюда',
  'Beacon lit': 'Маяк зажжён',
  'It\'s warm now': 'Стало тепло',
  'Light: +1': 'Свет: +1',
  'Last attempt': 'Последняя попытка',

  // src/ui/hud/pause.ts
  'End the walk': 'Закончить прогулку',
  'The beacon is lit, all finds are yours': 'Маяк горит, всё найденное твоё',
  'Back to camp': 'Вернуться в лагерь',
  'You\'ll lose {0}% of this descent\'s finds': 'Пропадёт {0}% находок спуска',
  'Between campfires you can only leave traveling light: you\'ll lose {0}% of this descent\'s embers and items. XP stays.': 'Между привалами уйти можно только налегке: пропадёт {0}% угольков и вещей этого спуска. Опыт останется.',

  // src/ui/hud/results.ts
  ' and ': ' и ',

  // src/ui/hud/pause.ts
  'You keep everything you carry: {0}.': 'Останется всё, что при тебе: {0}.',
  'You keep the XP.': 'Опыт останется.',
  'The trial won\'t count': 'Испытание не засчитается',
  'The trial won\'t count, but you can start it over. {0}': 'Испытание не засчитается, начать его можно заново. {0}',

  // src/ui/hud/results.ts
  'Restart the trail': 'Начать тропу заново',

  // src/ui/hud/pause.ts
  'You keep XP, embers and items': 'Опыт, угольки и вещи останутся',
  '{0} The trail starts over and the enemies return.': '{0} Тропа начнётся сначала, враги вернутся.',
  '{0} The beacon stays dark, and you\'ll have to replay the level.': '{0} Маяк так и не загорится, уровень придётся пройти заново.',

  // src/ui/hud/results.ts
  'Time': 'Время',
  'Enemies scattered': 'Врагов рассыпано',

  // src/ui/meta/abyss.ts
  'Embers': 'Угольки',

  // src/ui/hud/results.ts
  'Finds': 'Находки',

  // src/ui/menu/map.ts
  'Secrets': 'Секреты',

  // src/ui/meta/pages.ts
  '{0} of {1}': '{0} из {1}',

  // src/ui/hud/pause.ts
  'Attempts': 'Попытки',
  'Save and quit': 'Сохранить и выйти',
  'Couldn\'t save': 'Не удалось сохранить',
  'The game is still open, your run is safe. Try again.': 'Игра не закрыта, вылазка цела. Попробуй ещё раз.',

  // src/ui/menu/settings.ts
  'Paused': 'Пауза',

  // src/ui/menu/title.ts
  'Continue': 'Продолжить',
  'Settings': 'Настройки',

  // src/ui/hud/results.ts
  'The beacon is lit': 'Маяк горит',
  'Back to the fire': 'Назад к костру',
  'Trial complete': 'Испытание пройдено',
  'Trial failed': 'Испытание не пройдено',
  'Left below: {0}.': 'Осталось внизу: {0}.',
  'Salvaged on the way: {0}.': 'Разобрано по дороге: {0}.',
  'already equipped': 'уже на тебе',
  'waiting in Galka\'s wagon, equip it at camp': 'ждёт в повозке Галки, надеть можно в лагере',
  'in the chest': 'лежит в сундуке',
  'can\'t change armor in combat': 'броню в бою не сменить',
  'Zahar will teach you': 'научит Захар',

  // src/ui/kit/items.ts
  'equipped': 'на тебе',

  // src/ui/hud/results.ts
  'on loan for the trial': 'выдана на испытание',

  // src/ui/kit/items.ts
  'locked': 'под замком',

  // src/ui/hud/results.ts
  'returns after the trial': 'вернётся после испытания',

  // src/ui/items/why.ts
  'Spark awaits your charm choice': 'Искра ждёт выбора чары',

  // src/ui/hud/results.ts
  'finish the fight first': 'сначала закончи бой',
  'XP to next level': 'Опыт до следующего уровня',
  'XP': 'Опыт',
  '+{0}, +{1} for charms': '+{0}, +{1} чар',
  'The results weren\'t saved. XP, embers and items are safe.': 'Итоги не сохранились. Опыт, угольки и вещи на месте.',

  // src/ui/items/bag.ts
  'Equip': 'Надеть',

  // src/ui/items/forge.ts
  'Salvage': 'Разобрать',

  // src/ui/hud/results.ts
  'The finds stayed below.': 'Находки остались внизу.',
  'The finds were salvaged on the way.': 'Находки разобраны по дороге.',
  'No items this time.': 'Вещей в этот раз нет.',
  'The trial reward comes once a day.': 'Награду за испытание дают раз в день.',
  'Embers and XP are already yours. Items are mostly in chests and on elites.': 'Угольки и опыт уже у тебя. Вещи чаще лежат в сундуках и у элитных.',

  // src/ui/menu/settings.ts
  'Undo': 'Вернуть',

  // src/ui/items/chest.ts
  'not too late': 'ещё не поздно',

  // src/ui/hud/results.ts
  'That didn\'t work, the item is safe.': 'Не вышло, вещь цела.',
  'Salvaged: {0}': 'Разобрано: {0}',
  'What\'s new': 'Что нового',
  ' To head out again, salvage {0}.': ' Чтобы выйти снова, разбери ещё {0}.',
  'Bag and chest are full, {0} waiting in Galka\'s wagon.{1}': 'Сумка и сундук полны, в повозке Галки ждёт {0}.{1}',
  'To the fire': 'К костру',
  'To camp': 'В лагерь',

  // src/ui/meta/host.ts
  'The road didn\'t open': 'Дорога не открылась',

  // src/ui/hud/results.ts
  'Your finds are safe. Press again.': 'Находки целы. Нажми ещё раз.',
  'The trail can wait': 'Тропа подождёт',
  'The loot is yours': 'Добыча твоя',
  'Finds ': 'Находки ',

  // src/ui/hud/task.ts
  '{0}: {1}\u00a0s left': '{0}: ещё {1}\u00a0с',
  '{0}: {1} of {2}': '{0}: {1} из {2}',

  // src/ui/meta/trials.ts
  'Open': 'Открыть',

  // src/ui/hud/words.ts
  'Rest': 'Отдохнуть',
  'Read': 'Прочитать',

  // src/ui/meta/abyss.ts
  'Take': 'Забрать',

  // src/ui/hud/words.ts
  'Dig': 'Копать',
  'Pull': 'Потянуть',
  'Light#action': 'Зажечь',
  'Help': 'Помочь',
  'Offer the lantern': 'Протянуть фонарь',

  // src/ui/meta/abyss.ts
  'Descend': 'Спуститься',

  // src/ui/hud/words.ts
  'Light the beacon': 'Зажечь маяк',
  'Kindle': 'Разжечь',
  'Lift': 'Поднять',
  'Cut open': 'Разрезать',
  'Strike': 'Ударить',
  'Send': 'Пустить',
  'Throw': 'Перевести',
  'Touch': 'Тронуть',
  'Turn': 'Повернуть',
  'Turn on the light': 'Включить свет',

  // src/ui/menu/settings.ts
  'Interact': 'Действие',

  // src/ui/menu/words.ts
  'Camp': 'Лагерь',
  'The Abyss, floor {0}': 'Бездна, этаж {0}',

  // src/ui/meta/trials.ts
  'Unknown place': 'Неизвестное место',

  // src/ui/hud/words.ts
  'Trial: {0}': 'Испытание: {0}',
  'The blacksmith waits by the fire': 'Кузнец ждёт у костра',
  'The trader has come to camp': 'Торговка приехала в лагерь',
  'The herbalist has made tea': 'Травница заварила чай',
  'The gem cutter has set out her glass': 'Огранщица разложила стёкла',
  'The guide is warming up by the fire': 'Проводник греется у огня',
  'The keeper took a seat by the fire': 'Смотритель сел у костра',
  'Item upgrades': 'Улучшение вещей',
  'At Zahar\'s': 'У Захара',
  'Item salvage': 'Разбор вещей',
  'In your bag and at Zahar\'s': 'В сумке и у Захара',

  // src/ui/items/forge.ts
  'Transfer': 'Переплавка',

  // src/ui/hud/words.ts
  'Shop': 'Лавка',
  'At Galka\'s': 'У Галки',
  'New potions': 'Новые зелья',
  'At Mint\'s': 'У Мяты',
  'Artifacts in the shop': 'Артефакты в лавке',
  'Charm recutting': 'Перековка чар',
  'At Spark\'s': 'У Искры',
  'At Tikhon\'s': 'У Тихона',

  // src/ui/meta/abyss.ts
  'The Abyss': 'Бездна',

  // src/ui/hud/words.ts
  'The descent by Ignat': 'Спуск у Игната',

  // src/ui/menu/world.ts
  'World map': 'Карта мира',

  // src/ui/hud/words.ts
  'On the camp board': 'На доске в лагере',
  'Training dummy': 'Чучело',
  'In the clearing': 'На поляне',
  'Second artifact slot': 'Второе место для артефакта',
  'In the inventory': 'В инвентаре',
  'Third artifact slot': 'Третье место для артефакта',
  'Daily reward': 'Награда дня',

  // src/ui/meta/trials.ts
  '{0} and a rare item': '{0} и редкая вещь',

  // src/ui/hud/words.ts
  'Key to Tikhon\'s chest': 'Ключ от сундука Тихона',
  'All three daily trials done. The chest is by the board': 'Все три испытания дня пройдены. Сундук у доски',
  '“{0}” lens': 'Линза «{0}»',
  'A new road on the map': 'Новая дорога на карте',
  '“{0}” difficulty': 'Сложность «{0}»',
  'Tougher enemies, better finds': 'Враги сильнее, находки лучше',
  'Camp decoration': 'Украшение лагеря',

  // src/ui/meta/decor.ts
  'Camp decorations': 'Украшения лагеря',

  // src/ui/items/bag.ts
  'Awaiting salvage. You can still equip it or undo.': 'Ждёт разбора. Её ещё можно надеть или вернуть.',
  'Spark is waiting for you to pick a charm. Until then the item can\'t be salvaged.': 'Искра ждёт, какую чару выбрать. До этого вещь не разобрать.',
  'On loan for the trial, then it\'s gone. Charm points come back.': 'Выдана на испытание, потом исчезнет. Очки чар вернутся.',
  'The trial lends you a weapon. You can equip this item afterward.': 'Оружие дано на испытание. Эту вещь можно надеть после него.',
  'A spare for the one you lost. Salvaging it gives nothing.': 'Запасная вместо потерянной. За разбор ничего не дадут.',
  'Now equipped: {0}, Power {1}': 'Сейчас надето: {0}, Сила {1}',
  'Unlock': 'Снять замок',

  // src/ui/items/chest.ts
  'Lock': 'Замок',

  // src/ui/items/bag.ts
  '{0}: empty': '{0}: пусто',
  '{0}: empty. Equip an item from the bag': '{0}: пусто. Надень вещь из сумки',
  '{0}, on loan for the trial': '{0}, дано на испытание',
  'Level': 'Уровень',

  // src/ui/meta/abyss.ts
  'Power': 'Сила',

  // src/ui/items/chest.ts
  'Bag': 'Сумка',

  // src/ui/items/bag.ts
  'Charms': 'Чары',
  'Refund points': 'Вернуть очки',
  'Collect from unequipped': 'Собрать со снятых',
  'To items': 'К вещам',
  'Inventory sections': 'Разделы инвентаря',

  // src/ui/meta/words.ts
  'Items': 'Вещи',

  // src/ui/items/bag.ts
  'Artifacts and lens': 'Артефакты и линза',

  // src/ui/menu/settings.ts
  'Inventory': 'Инвентарь',

  // src/ui/items/bag.ts
  'The bag is empty. Finds will land here.': 'Сумка пуста. Находки лягут сюда.',
  'An item\'s description will appear here.': 'Здесь будет описание вещи.',

  // src/ui/items/chest.ts
  'Bag {0} of {1}': 'Сумка {0} из {1}',

  // src/ui/items/bag.ts
  'Available: {0}': 'Свободно: {0}',
  'Slots open: {0} of 3': 'Открыто мест: {0} из 3',

  // src/ui/items/charms.ts
  'Unknown charm': 'Неизвестная чара',
  'Pick one of two. You can change your mind until you spend points.': 'Выбери одну из двух. Передумать можно, пока нет очков.',
  'refund {0}': 'вернуть {0}',
  'Invested, refunds {0}.': 'Вложена, вернётся {0}.',
  'Costs {0}.': 'Стоит {0}.',
  'Rank {0}: {1} {2}': 'Ступень {0}: {1} {2}',
  'Charm {0}': 'Чара {0}',
  'Charm': 'Чара',
  'Pick an item on the left or in the bag.': 'Выбери вещь слева или в сумке.',
  'The item awaits salvage: its charms are off limits.': 'Вещь ждёт разбора: чары не тронуть.',
  'You\'re in combat. Pick a charm now, spend the points after.': 'Идёт бой. Чару выбрать можно, очки вложишь после.',
  '{0} weaker than the one equipped. Charms only work on equipped items.': 'Слабее надетой на {0}. Чары действуют только на надетой.',
  'Charms only work on equipped items.': 'Чары действуют только на надетой.',
  'The item is equipped, its charms are active.': 'Вещь на тебе, чары действуют.',

  // src/ui/items/common.ts
  '{0} · Power {1}': '{0} · Сила {1}',

  // src/ui/items/charms.ts
  'This item has no charms.': 'Чар на этой вещи нет.',

  // src/ui/items/chest.ts
  'To chest': 'В сундук',
  'Chest': 'Сундук',
  ' of ': ' из ',
  'Chest {0}': 'Сундук {0}',
  'From': 'Откуда',
  'Wagon': 'Повозка',
  'Item chest': 'Сундук вещей',
  'The bag is empty.': 'Сумка пуста.',
  'The chest is empty. Stash whatever you can\'t part with.': 'Сундук пуст. Сложи сюда всё, что жалко.',
  'The item you\'re looking at will appear here.': 'Здесь будет вещь, на которую смотришь.',
  'Before the next run, salvage {0} from the wagon': 'До вылазки разбери ещё {0} из повозки',
  'Waiting in the wagon: {0}': 'В повозке ждёт {0}',
  'To bag': 'В сумку',

  // src/ui/items/common.ts
  'That didn\'t work, nothing was spent': 'Не вышло, ничего не потрачено',
  'Salvage?': 'Разобрать?',
  'Too late to undo': 'Уже не вернуть',
  'Things changed while you were deciding. Take another look': 'Пока решали, всё изменилось. Посмотри ещё раз',
  ', plus your charm points back': ', очки чар вернутся',
  'You\'ll get {0}{1}.': 'Получишь {0}{1}.',
  'legendary': 'легендарная',
  'upgraded +{0}': 'улучшена +{0}',
  '{0} in charms': 'в чарах {0}',
  '“{0}” will be gone: {1}. {2}': '«{0}» исчезнет: {1}. {2}',
  ' and {0} more': ' и ещё {0}',
  'You\'ll lose {0}, including valuable ones: {1}{2}. {3}': 'Исчезнет {0}, среди них дорогие: {1}{2}. {3}',
  '{0}, awaiting salvage': '{0}, ждёт разбора',
  'Type': 'Вид',
  'All types': 'Все виды',
  'Rarity': 'Редкость',
  'Any rarity': 'Любая редкость',

  // src/ui/menu/options.ts
  'Common': 'Обычные',

  // src/ui/items/common.ts
  'Rare': 'Редкие',

  // src/ui/meta/pages.ts
  'Legendary': 'Легендарные',

  // src/ui/items/common.ts
  'Sort': 'Порядок',
  'Strongest first': 'Сначала сильные',
  'Rarest first': 'Сначала редкие',
  'Newest first': 'Сначала новые',
  'Nothing matches this filter.': 'По этому отбору ничего нет.',

  // src/ui/items/forge.ts
  'No items. Bring something back from the trail.': 'Вещей нет. Принеси что-нибудь с тропы.',
  'Upgrade': 'Улучшить',
  'Transfer#action': 'Переплавить',
  ' The old upgrades on “{0}” will be lost.': ' Прежние улучшения «{0}» пропадут.',
  'Transfer Power?': 'Переплавить?',
  '“{0}” gets Power {1}. “{2}” will be gone for good.{3} Cost: {4}.': '«{0}» получит Силу {1}. «{2}» исчезнет навсегда.{3} Цена: {4}.',
  'No legendary items yet.': 'Легендарных вещей пока нет.',

  // src/ui/items/why.ts
  'You need a stronger item': 'Нужна вещь сильнее',

  // src/ui/items/forge.ts
  'What to give up': 'Что отдать',
  'No stronger item for this slot.': 'Для этого места нет вещи сильнее.',

  // src/ui/meta/pages.ts
  'Legendary item': 'Легендарная вещь',

  // src/ui/items/forge.ts
  'Whose Power to transfer': 'Чья Сила перейдёт',
  'Clear marks': 'Снять отметки',
  'Mark all common': 'Отметить всё обычное',
  'What to salvage': 'Что разобрать',
  'Forge services': 'Дела кузницы',
  'Zahar\'s forge': 'Кузница Захара',
  'Fully upgraded': 'Улучшена до предела',
  'Upgraded {0} of {1}': 'Улучшено {0} из {1}',
  'first one\'s free': 'первый раз бесплатно',
  'Pick an item.': 'Выбери вещь.',
  'free': 'бесплатно',
  'You need a legendary first.': 'Сначала нужна легендарная.',
  'Upgraded': 'Улучшено',
  'Name, trait and charms stay.': 'Имя, свойство и чары останутся.',
  '“{0}” will be gone for good. Charm points come back.': '«{0}» исчезнет навсегда. Очки чар вернутся.',
  'A legendary takes the Power of another item of the same type. That one is gone, your favorite lives on.': 'Легендарная вещь забирает Силу другой вещи того же вида. Та исчезает, а любимая живёт дальше.',
  '“{0}” is still the strongest of its type.': '«{0}» пока сильнее всех своего вида.',
  'Marked: {0}': 'Отмечено: {0}',
  'Nothing marked': 'Ничего не отмечено',
  'Mark what you don\'t need. Some of the embers you spent come back, and all the charm points.': 'Отметь лишнее. Часть вложенных угольков вернётся, очки чар вернутся все.',
  'Mark what you don\'t need': 'Отметь, что не нужно',
  'Salvage {0}': 'Разобрать {0}',
  'No common items left': 'Обычных больше нет',
  'Nothing to clear': 'Нечего снимать',

  // src/ui/items/gems.ts
  'Recut': 'Перековать',

  // src/ui/meta/trials.ts
  'Take#action': 'Взять',

  // src/ui/items/gems.ts
  'Spark the gem cutter': 'Огранщица Искра',
  'Rank {0} stays': 'Ступень {0} останется',
  'The charm has no points': 'Очков в чаре нет',
  'The work is paid for. {0}, whatever comes out.': 'Работа оплачена. {0}, что бы ни вышло.',
  'New': 'Новая',
  'As it was': 'Как было',
  'Not chosen': 'Не выбрана',

  // src/ui/kit/items.ts
  ' or ': ' или ',

  // src/ui/items/gems.ts
  'Keep as it was': 'Оставить как было',
  'Take: {0}': 'Взять: {0}',
  'no changing your mind': 'передумать будет нельзя',
  'Nothing to change: no items with charms.': 'Нечего менять: вещей с чарами нет.',
  'The item and its charms will appear here.': 'Здесь будет вещь и её чары.',

  // src/ui/kit/items.ts
  'No charm chosen': 'Чара не выбрана',

  // src/ui/items/gems.ts
  ', and rank {0} stays either way': ', ступень {0} сохранится',
  'You\'ll get two new charms to choose from. You can keep the old one{0}.': 'Придут две новые чары на выбор. Старую можно оставить{0}.',
  'Recut: {0}': 'Перековать: {0}',

  // src/ui/items/herbs.ts
  'Take along': 'Взять с собой',
  'Mint the herbalist': 'Травница Мята',
  'You carry one potion. Swap as often as you like.': 'С собой одно зелье. Менять можно сколько угодно.',

  // src/ui/items/why.ts
  'Mint hasn\'t brewed it yet': 'Мята ещё не сварила',

  // src/ui/items/herbs.ts
  'carried': 'с собой',

  // src/ui/meta/pages.ts
  'Potion': 'Зелье',

  // src/ui/items/herbs.ts
  'Duration': 'Действует',
  '{0} s': '{0} с',

  // src/ui/meta/pages.ts
  'Cooldown': 'Перезарядка',

  // src/ui/items/herbs.ts
  'Now carrying: {0}. {1}': 'Сейчас с собой: {0}. {1}',

  // src/ui/items/why.ts
  'Bag is full': 'Сумка полна',

  // src/ui/items/index.ts
  '{0} {1} in Galka\'s wagon.': '{0} {1} в повозке Галки.',

  // src/ui/items/relics.ts
  'Slot {0}: unlocks at level {1}': 'Место {0}: откроется с {1}-го уровня',
  'This slot unlocks at level {0}': 'Место откроется с {0}-го уровня',
  'at lv. {0}': 'с {0} ур.',
  'empty': 'пусто',
  'Slot {0}: {1}': 'Место {0}: {1}',
  'Artifacts ': 'Артефакты ',
  'Lantern lenses': 'Линзы фонаря',
  ' put the artifact in a slot': ' ставят артефакт на место',

  // src/ui/menu/saves.ts
  'Slot {0}': 'Место {0}',

  // src/ui/items/relics.ts
  'Remove': 'Убрать',
  'Fit into lantern': 'Вставить в фонарь',
  ', selected': ', выбрано',
  'Already slotted, use the buttons below to move it': 'Уже стоит, место меняют кнопки внизу',
  'No free slots, pick one with the buttons below': 'Свободных мест нет, выбери место кнопкой внизу',

  // src/ui/meta/pages.ts
  'Not found yet': 'Ещё не найдено',

  // src/ui/items/shop.ts
  'Cooldown ': 'Перезарядка ',
  ' s': ' с',

  // src/ui/items/relics.ts
  'Flash damage ': 'Урон вспышки ',
  'The artifact grows stronger along with you.': 'Сила артефакта растёт вместе с тобой.',
  'Changes your flash. Bosses guard new lenses.': 'Меняет вспышку. Новые линзы хранят боссы.',
  'Once slotted, it needs {0} s to charge up.': 'Поставишь, и первые {0} с он набирает силу.',
  'Ready in {0} s.': 'Будет готов через {0} с.',
  'No artifacts yet. A guardian is hiding the first one.': 'Артефактов пока нет. Первый прячет страж.',
  'replaces: {0}': 'вместо: {0}',
  'It isn\'t slotted anyway': 'И так не стоит',

  // src/ui/items/shop.ts
  'Buy': 'Купить',
  'Yours for good now. Slot it in the inventory.': 'Теперь твой навсегда. Поставь его в инвентаре.',
  'It\'s in your bag.': 'Лежит в сумке.',
  'The bag is full, so it\'s in the chest.': 'Сумка полна, лежит в сундуке.',
  'Refresh stock': 'Обновить товар',
  '{0} short': 'не хватает {0}',
  '{0} · {1} · Power {2} · {3} {4}': '{0} · {1} · Сила {2} · {3} {4}',
  'Galka\'s shop': 'Лавка Галки',

  // src/ui/items/why.ts
  'Sold': 'Продано',

  // src/ui/items/shop.ts
  'New stock after your next run': 'Новое будет после вылазки',
  'Galka will bring them once Mint is back': 'Галка привезёт их, когда вернётся Мята',
  'Artifact · Cooldown {0} s': 'Артефакт · Перезарядка {0} с',
  'You have every artifact': 'Все артефакты у тебя',
  'Galka is jealous': 'Галка завидует',
  'A new one after your next run': 'Новый будет после вылазки',
  'Galka is still laying out her goods. Drop by after a run.': 'Галка ещё раскладывает товар. Зайди после вылазки.',
  'Yours for good. Grows stronger along with you.': 'Остаётся навсегда. Сила растёт вместе с тобой.',
  'Nothing here. Galka brings fresh stock after every run.': 'Здесь пусто. Свежий товар Галка привозит после каждой вылазки.',
  'The counter is empty.': 'Прилавок пуст.',
  '{0} free': 'свободно {0}',
  'full': 'полна',
  'Bag: {0}': 'Сумка: {0}',
  '{0}, one time': '{0}, один раз',

  // src/ui/items/why.ts
  'Finish the fight first': 'Сначала закончи бой',
  'Awaiting salvage, undo first': 'Ждёт разбора, сначала верни',
  'On loan for the trial': 'Выдана на испытание',
  'The trial lends you a weapon': 'Оружие дано на испытание',

  // src/ui/meta/decor.ts
  'You\'re {0} short': 'Не хватает {0}',

  // src/ui/items/why.ts
  'Only at camp': 'Только в лагере',
  '{0} can\'t do that yet': '{0} пока не умеет',
  'Put it in the bag first': 'Сначала положи в сумку',
  'Already equipped': 'Уже на тебе',
  'Can\'t change armor in combat': 'Броню в бою не сменить',
  'In use, swap first': 'На тебе, сначала смени',
  'Returns after the trial': 'Вернётся после испытания',
  'Locked': 'Под замком',
  'Already awaiting salvage': 'Уже ждёт разбора',
  'Zahar will teach you to salvage': 'Разбору научит Захар',
  'The chest is back at camp': 'Сундук остался в лагере',
  'Chest is full': 'Сундук полон',
  'As good as it gets': 'Дальше некуда',
  'These items don\'t match': 'Эти вещи не пара',
  'Refund the points first, or go see Spark': 'Сначала верни очки или иди к Искре',
  'Choose a charm first': 'Сначала выбери чару',
  'No points here': 'Очков здесь нет',
  'Finish the last one first': 'Сначала закончи прошлую',
  'It has no charms': 'Чар на ней нет',
  'The counter is empty': 'Прилавок пуст',
  'Not in stock yet': 'Ещё не привезли',
  'Bag and chest are full': 'Сумка и сундук полны',
  'That\'s all until the next run': 'До новой вылазки всё',
  'Already in your pocket': 'Уже в кармане',
  'From level {0}': 'С {0}-го уровня',
  'Not found yet#artifact': 'Ещё не найден',
  'Already here': 'Уже здесь',
  'a boss': 'босс',
  'Guarded by {0}': 'Хранит {0}',
  'Already fitted': 'Уже в фонаре',

  // src/ui/items/words.ts
  'Zahar: “Fix the hammer, and the hands will remember.”': 'Захар: «Молот почини, а руки сами вспомнят».',
  'Galka: “This sword has seen three heroes. Well, ‘seen’.”': 'Галка: «Этот меч видел трёх героев. Ну, как видел».',
  'Mint: “Drink. Bitter? Then it\'s the right one.”': 'Мята: «Выпей. Горькое? Значит, то самое».',
  'Spark: “Seven facets. An eighth would be excessive.”': 'Искра: «Семь граней. Восьмая была бы лишней».',

  // src/ui/kit/items.ts
  'Common#item': 'Обычная',
  'Rare#item': 'Редкая',
  'Legendary#item': 'Легендарная',

  // src/ui/menu/settings.ts
  'Melee': 'Ближний бой',
  'Ranged': 'Дальний бой',

  // src/ui/kit/items.ts
  'Armor': 'Броня',

  // src/ui/meta/trials.ts
  'Unknown item': 'Неизвестная вещь',

  // src/ui/kit/items.ts
  'Hit damage': 'Урон удара',
  'Shot damage': 'Урон выстрела',
  'slot is empty': 'место пусто',
  'stronger by {0}': 'сильнее на {0}',
  'weaker by {0}': 'слабее на {0}',
  'same as equipped': 'вровень с надетой',
  'stronger than equipped': 'сильнее надетой',
  'weaker than equipped': 'слабее надетой',
  'new': 'новая',

  // src/ui/meta/abyss.ts
  'Power ': 'Сила ',

  // src/ui/kit/items.ts
  ' upgraded {0}': ' улучшена {0}',
  'This item is from another version of the game.': 'Эта вещь из другой версии игры.',

  // src/ui/kit/parts.ts
  'Yes': 'Да',
  'No': 'Нет',

  // src/ui/meta/abyss.ts
  'Never mind': 'Не надо',

  // src/ui/menu/errors.ts
  'Got it': 'Понятно',
  'The game can neither read its saves nor write new ones, so it won\'t start. Progress on disk is safe.': 'Игра не может ни прочитать сохранения, ни записать новые, поэтому не начинается. Прогресс на диске цел.',
  'Trying again usually helps. If not, close the game and launch it again.': 'Обычно помогает повтор. Если нет, закрой игру и запусти снова.',

  // src/ui/menu/saves.ts
  'Try again': 'Попробовать снова',

  // src/ui/menu/errors.ts
  'Looking for saves…': 'Ищу сохранения…',
  'Still no connection. Close the game and launch it again: progress on disk won\'t be lost.': 'Связи всё ещё нет. Закрой игру и запусти её снова: прогресс на диске не пропадёт.',
  'No luck yet. Try again in a few seconds.': 'Пока не вышло. Попробуй ещё раз через несколько секунд.',
  'Saves unavailable': 'Сохранения недоступны',
  'Saving works again': 'Запись снова идёт',
  'Progress saved.': 'Прогресс сохранён.',
  ' Folder: {0}': ' Папка: {0}',
  'The disk is full': 'На диске нет места',
  'Your previous save is safe, the game goes on. Free up some space and saving will resume by itself.{0}': 'Прежнее сохранение цело, игра идёт дальше. Освободи место, запись повторится сама.{0}',
  'Saving failed': 'Запись не удалась',
  'Your previous save is safe, the game goes on and retries every 10 s. Don\'t close it while this message is up.{0}': 'Прежнее сохранение цело, игра идёт дальше и пробует снова каждые 10 с. Не закрывай её, пока это сообщение висит.{0}',
  'Graphics restarted': 'Картинка перезапущена',
  'The graphics card tripped. The game continues from the last save.': 'Видеокарта сбилась. Игра продолжается с последнего сохранения.',
  'Loaded an earlier copy': 'Взята прежняя копия',
  'Everything after it is lost.': 'Всё, что было после неё, пропало.',
  'Less than a minute of play was lost.': 'Пропало меньше минуты игры.',
  'Play time lost: {0}.': 'Пропало игры: {0}.',
  'The latest save wouldn\'t open. You\'re playing from a copy: {0}. {1}': 'Свежее сохранение не открылось. Игра идёт с копии: {0}. {1}',
  'The new version of the game builds this road differently': 'Новая версия игры строит эту дорогу иначе',
  'The game was updated': 'Игра обновилась',
  'This version of the game lacks something from that run': 'В этой версии игры нет чего-то из той вылазки',
  'The descent counts: all finds are yours.': 'Спуск засчитан: всё найденное твоё.',
  'The trial counts, the finds are yours.': 'Испытание засчитано, находки у тебя.',
  'The beacon is lit, the win counts, the finds are yours.': 'Маяк горит, победа засчитана, находки у тебя.',
  ' The losses from the descent stand.': ' Потери спуска остались в силе.',
  ' You keep your XP, embers and items.': ' Опыт, угольки и вещи у тебя.',
  'You were already out of attempts by then.{0}': 'Попытки к тому времени уже кончились.{0}',
  ' The beacon wasn\'t lit: you can start the level over.': ' Маяк не загорелся: уровень можно начать заново.',
  'You keep your XP, embers and items.{0}': 'Опыт, угольки и вещи у тебя.{0}',
  'The run ended without you': 'Вылазка закончилась без тебя',
  '{0}, so you can\'t pick up where you left off: {1}.': '{0}, и продолжить с того же места нельзя: {1}.',

  // src/ui/menu/loading.ts
  'Loading': 'Загрузка',
  'Loading: {0}': 'Загрузка: {0}',

  // src/ui/menu/map.ts
  'Closed chest': 'Закрытый сундук',
  'Descent': 'Спуск',
  'Places discovered: {0} of {1}': 'Открыто мест: {0} из {1}',
  'of': 'из',
  'Places': 'Места',
  'Chests': 'Сундуки',
  'Cracks in the wall, footprints and dead lamps give secrets away.': 'Секрет выдают трещины в стене, следы и погасшие фонари.',
  'You are here': 'Ты здесь',

  // src/ui/menu/options.ts
  'Graphics': 'Картинка',
  'Sound': 'Звук',
  'Game': 'Игра',
  'Comfort': 'Удобство',
  'Keys': 'Клавиши',
  'Quality': 'Качество',
  'Auto picks for you, it measures in the menu': 'Авто подбирает само, замер идёт в меню',
  'Auto': 'Авто',
  'Low': 'Низкое',

  // src/ui/meta/words.ts
  'Medium': 'Среднее',

  // src/ui/menu/options.ts
  'High': 'Высокое',
  'Frame rate limit': 'Предел кадров',
  '60: laptop runs half as hot, quieter fan': '60: ноутбук греется вдвое меньше, тише вентилятор',
  'No limit': 'Без предела',
  'Full screen': 'Полный экран',
  'Distance blur': 'Размытие вдали',
  'Not available on low quality': 'На низком качестве его нет',
  'Interface scale': 'Масштаб интерфейса',
  'Master': 'Общий',
  'Music': 'Музыка',

  // src/ui/meta/words.ts
  'Combat': 'Бой',

  // src/ui/menu/options.ts
  'Ambience': 'Окружение',
  'Background sound': 'Звук в фоне',
  'Plays while another window is open': 'Играет, когда открыто другое окно',
  'Strike and shoot': 'Удар и выстрел',
  'Press: first turns it on, second turns it off': 'Нажатие: первое включает, второе выключает',
  'Hold': 'Удержание',
  'Press': 'Нажатие',
  'Aim assist': 'Доводка удара',
  'Strikes find a nearby enemy on their own': 'Удар сам находит врага рядом',
  'Shake': 'Тряска',
  'The camera shudders at heavy hits': 'Камера вздрагивает от тяжёлых ударов',
  'Fewer bright flashes': 'Меньше ярких вспышек',
  'Damage numbers': 'Числа урона',
  'Hints': 'Подсказки',
  'What to do and which key to press': 'Что делать и какой клавишей',
  'Panel visibility in combat': 'Заметность панелей в бою',
  'Whatever changes stays bright for a few seconds': 'То, что изменилось, пару секунд всегда яркое',
  'Less interface': 'Меньше интерфейса',
  'Hides what isn\'t changing right now': 'Прячет то, что сейчас не меняется',
  'Outline enemies and danger zones': 'Контур врагов и опасных зон',
  'Colors': 'Цвета',
  'For those who have trouble telling colors apart': 'Для тех, кто плохо различает цвета',
  'Red and green': 'Красный и зелёный',
  'Blue and yellow': 'Синий и жёлтый',
  'Large text': 'Крупный текст',
  'Less motion': 'Меньше движения',
  'Combat speed': 'Скорость боя',
  'Same rewards and achievements': 'Награды и достижения те же',

  // src/ui/menu/saves.ts
  'Not now': 'Не сейчас',

  // src/ui/menu/world.ts
  'on Dusk': 'на Сумерках',
  'on Night': 'на Ночи',

  // src/ui/menu/saves.ts
  'on Darkness': 'на Тьме',

  // src/ui/meta/pages.ts
  'By the fire': 'У костра',

  // src/ui/menu/saves.ts
  'beacons': 'маяков',
  '{0} of 15 {1}': '{0} из 15 {1}',
  'Level {0} hero': 'Герой {0}-го уровня',
  'On the road: {0}': 'В дороге {0}',
  'Saved {0}': 'Сохранено {0}',
  'Slot {0} still can\'t be read. Try again a bit later.': 'Место {0} всё ещё не читается. Попробуй чуть позже.',
  'You\'ll lose everything: {0}, a level {1} hero and {2} on the road. The copies will be erased, too.': 'Пропадёт всё: {0}, герой {1}-го уровня и {2} в дороге. Копии тоже сотрутся.',
  'This save is intact, a newer version of the game will open it. Once deleted, it can\'t be restored.': 'Это сохранение цело, его откроет новая версия игры. После удаления вернуть его нельзя.',
  'The file can\'t be read, but it may be intact. Once deleted, it can\'t be restored.': 'Файл не читается, но может быть цел. После удаления вернуть его нельзя.',
  'The file and its copies are damaged. The slot will be freed for a new game.': 'Файл и копии испорчены. Место освободится для новой игры.',
  'Delete slot {0}?': 'Удалить место {0}?',
  '{0} Hold the button to delete.': '{0} Чтобы удалить, держи кнопку.',
  'Delete forever': 'Удалить навсегда',
  'Keep': 'Оставить',

  // src/ui/menu/words.ts
  'Slot is in use by another window': 'Место занято другим окном',

  // src/ui/menu/saves.ts
  'This game is open in another window. Close it, then delete. Nothing was erased.': 'Эта игра открыта в другом окне. Закрой его, потом удаляй. Ничего не стёрто.',
  'Couldn\'t delete': 'Удалить не вышло',
  'The disk wouldn\'t let the file be erased. The save is still there, try again.': 'Диск не дал стереть файл. Сохранение на месте, попробуй ещё раз.',
  'Slot {0} is free.': 'Место {0} свободно.',
  'Delete': 'Удалить',
  'Restored from a copy': 'Восстановлено из копии',

  // src/ui/menu/words.ts
  'File can\'t be read': 'Файл не читается',

  // src/ui/menu/saves.ts
  'The disk won\'t give up the save, and there\'s no good copy nearby. The file may be intact.': 'Диск не отдаёт сохранение, целой копии рядом нет. Файл может быть цел.',
  'The latest file can\'t be read. This is a good copy, just older.': 'Свежий файл не читается. Это целая копия, она старше.',
  'Read again': 'Прочитать ещё раз',
  'Use the copy': 'Взять копию',
  'Use the copy?': 'Взять копию?',
  'The game will continue from the copy: {0}. Everything after it will be lost, even if the latest file becomes readable later.': 'Игра продолжится с копии: {0}. Всё, что было после неё, пропадёт, даже если свежий файл потом прочитается.',
  'Wait': 'Подождать',

  // src/ui/menu/words.ts
  'Save is damaged': 'Сохранение испорчено',

  // src/ui/menu/saves.ts
  'Neither the file nor its copies will open. There\'s nothing to restore.': 'Ни файл, ни его копии не открываются. Восстановить нечего.',
  'Free the slot': 'Освободить место',

  // src/ui/menu/words.ts
  'Save is newer than the game': 'Сохранение новее игры',

  // src/ui/menu/saves.ts
  'Update the game and it will open. Nobody will touch the file here.': 'Обнови игру, и оно откроется. Здесь файл никто не тронет.',
  'Free': 'Свободно',
  'You can light a new fire here.': 'Здесь можно зажечь новый огонь.',

  // src/ui/menu/title.ts
  'New game': 'Новая игра',

  // src/ui/menu/saves.ts
  'No free slot in sight: the disk isn\'t answering everything. Read again before you delete.': 'Свободного места не видно: диск отвечает не на всё. Прочитай ещё раз, прежде чем удалять.',
  'All three slots are taken. Free one to start a new game.': 'Все три места заняты. Чтобы начать новую игру, освободи одно.',
  'There\'s a free slot: you can start.': 'Есть свободное место: можно начинать.',

  // src/ui/menu/title.ts
  'Saves': 'Сохранения',

  // src/ui/menu/saves.ts
  'Back': 'Назад',

  // src/ui/menu/settings.ts
  'Movement and combat': 'Ходьба и бой',
  'Up': 'Вверх',
  'Left': 'Влево',
  'Down': 'Вниз',
  'Right': 'Вправо',
  'Roll': 'Перекат',
  'Flash': 'Вспышка',
  'Items and screens': 'Вещи и экраны',
  'Artifact 1': 'Артефакт 1',
  'Artifact 2': 'Артефакт 2',
  'Artifact 3': 'Артефакт 3',
  'Map': 'Карта',
  'also {0}': 'и {0}',
  'Press a key': 'Нажми клавишу',
  ' or Esc.': ' или Esc.',
  'The system claims that key. For “{0}”, press another{1}': 'Эту клавишу забирает система. Для «{0}» нажми другую{1}',
  ' Esc leaves it as is.': ' Esc оставит как было.',
  '“{0}”: press a key or mouse button.{1}': '«{0}»: нажми клавишу или кнопку мыши.{1}',
  'The marked actions share a key: they\'ll all fire at once.': 'У отмеченных дел одна клавиша: сработают все сразу.',
  'Pick an action, then press a new key.': 'Выбери действие, потом нажми новую клавишу.',
  'Reset to defaults': 'Как было вначале',
  'Restore the default settings?': 'Вернуть обычные настройки?',
  'The “{0}” section will be as in a new game. Other sections won\'t change.': 'Раздел «{0}» станет таким, как в новой игре. Другие разделы не изменятся.',
  'Done': 'Готово',
  'Settings sections': 'Разделы настроек',
  'Full screen didn\'t turn on': 'Полный экран не включился',
  'The system said no. Try again.': 'Система не разрешила. Попробуй ещё раз.',

  // src/ui/menu/title.ts
  'Slots {0} and {1} won\'t open. Details in\u00a0“Saves”.': 'Не открываются места {0} и {1}. Подробности в\u00a0«Сохранениях».',
  'Slot {0} is damaged. Details in\u00a0“Saves”.': 'Место {0} испорчено. Подробности в\u00a0«Сохранениях».',
  'Slot {0} was saved by a newer game. Update the game to open it.': 'Место {0} записано более новой игрой. Обнови игру, чтобы его открыть.',
  ', but there\'s a good copy': ', но есть целая копия',
  'Slot {0} can\'t be read{1}. Details in\u00a0“Saves”.': 'Место {0} не читается{1}. Подробности в\u00a0«Сохранениях».',
  'The world went dark. Light it again.': 'Мир погас. Зажги его снова.',
  ' select': ' выбрать',
  'Enter': 'Ввод',
  ' open': ' открыть',
  'Couldn\'t quit': 'Выйти не удалось',
  'The last save failed or the game didn\'t close. Wait a moment and try again: your previous save is safe.': 'Последняя запись не прошла или игра не закрылась. Подожди немного и попробуй ещё раз: прежнее сохранение цело.',
  'See you soon': 'До встречи',
  'Progress saved. You can close the window.': 'Прогресс сохранён. Окно можно закрыть.',
  'Quit': 'Выход',

  // src/ui/menu/words.ts
  'Unknown difficulty': 'Неизвестная сложность',
  'Trial: ': 'Испытание: ',
  '{0}\u00a0h': '{0}\u00a0ч',

  // src/ui/meta/words.ts
  ' {0}\u00a0min': ' {0}\u00a0мин',

  // src/ui/menu/words.ts
  '{0}\u00a0h{1}': '{0}\u00a0ч{1}',
  '{0}\u00a0min': '{0}\u00a0мин',
  'less than a minute': 'меньше минуты',
  'at an unknown time': 'неизвестно когда',
  'at\u00a0{0}:{1}': 'в\u00a0{0}:{1}',
  'today {0}': 'сегодня {0}',
  'yesterday {0}': 'вчера {0}',
  'This game is already open in another window. Close it and try again: your progress is safe.': 'Эта игра уже открыта в другом окне. Закрой его и попробуй снова: прогресс цел.',
  'It was saved by a newer version. Update the game and it will open. The file wasn\'t touched.': 'Его записала более новая версия. Обнови игру, и оно откроется. Файл не тронут.',
  'Neither the file nor its copies will open. You can free the slot on the saves screen.': 'Ни файл, ни его копии не открываются. Место можно освободить на экране сохранений.',
  'The disk didn\'t give up the save. It may be intact: try again.': 'Диск не отдал сохранение. Оно может быть цело: попробуй ещё раз.',
  'Slot is already empty': 'Место уже пусто',
  'The save was deleted in another window. You can start a new game here.': 'Сохранение удалили в другом окне. Можно начать здесь новую игру.',
  'Slot is already taken': 'Место уже занято',
  'A save from another window has appeared in it. It wasn\'t touched.': 'В нём появилось сохранение из другого окна. Оно не тронуто.',

  // src/ui/meta/host.ts
  'Nothing was lost. Try again.': 'Ничего не потеряно. Попробуй ещё раз.',

  // src/ui/menu/world.ts
  'An item, rare or better': 'Вещь не хуже редкой',
  'For the first win': 'За первую победу',
  'The beacon is lit, you can go again': 'Маяк горит, можно пройти снова',
  'The road is open, the beacon awaits': 'Дорога открыта, маяк ждёт',
  'Replay': 'Повторить',

  // src/ui/meta/trials.ts
  'Set out': 'В путь',
  'Within reach': 'По силам',
  'Very hard': 'Очень тяжело',
  'A bit harder': 'Будет труднее',
  'Power needed': 'Нужна Сила',

  // src/ui/menu/world.ts
  'Yours': 'Твоя',
  'Galka\'s wagon is overloaded. Salvage {0}, then set out.': 'Повозка Галки переполнена. Разбери ещё {0}, потом в путь.',

  // src/ui/meta/pages.ts
  'Boss': 'Босс',

  // src/ui/menu/world.ts
  '{0}Finds of Power {1}\u2060–\u2060{2}.': '{0}Находки Силы {1}\u2060–\u2060{2}.',
  'For the first beacon': 'За первый маяк',
  'XP, embers and items are yours again. First-time rewards are already claimed.': 'Опыт, угольки и вещи снова твои. Первые награды уже получены.',
  'First beat The Snuffer {0}': 'Сначала победи Гасильщика {0}',
  'First light the “{0}” beacon': 'Сначала зажги маяк «{0}»',
  'beacon lit': 'маяк горит',
  'road open': 'дорога открыта',
  'closed': 'закрыто',
  '{0}, {1}, Power {2}': '{0}, {1}, Сила {2}',
  'Difficulty': 'Сложность',
  '{0}, closed': '{0}, закрыто',
  '{0} of 45': '{0} из 45',

  // src/ui/meta/abyss.ts
  'The descent is closed. It opens once the last beacon on Dusk is lit.': 'Спуск закрыт. Он откроется, когда загорится последний маяк Сумерек.',
  'From floor {0}': 'С {0}-го этажа',
  'no conditions': 'без условий',
  'Your Power': 'Твоя Сила',
  'Rules': 'Правила',
  'Next boss': 'Ближайший босс',
  'Floor {0}': '{0}-й этаж',
  'every {0}': 'каждые {0}',
  'Within reach.': 'По силам.',
  '{0} short, it\'ll be tough.': 'Не хватает {0}, будет тяжело.',
  'Darkness#object': 'Тьму',
  'Where to start': 'Откуда начать',
  'none yet': 'ещё нет',
  'Deepest: floor {0}': 'Глубже всего: {0}-й этаж',
  'It\'s dark below. But there\'s someone waiting up top.': 'Внизу темно. Зато наверху есть кому подождать.',
  'Clear {0} and you can start from floor {1}.': 'Пройдёшь {0}: можно начать с {1}-го этажа.',
  'Weapon records': 'Рекорды оружия',
  ' Items here won\'t go above {0} until you clear {1}.': ' Вещи здесь не сильнее {0}, пока не пройдёшь {1}.',
  'At a campfire you can take it all. Die or leave early, and you lose {0} of the descent\'s embers and items. XP stays.{1}': 'На привале можно забрать всё. Погибнешь или уйдёшь раньше: пропадёт {0} угольков и вещей спуска. Опыт останется.{1}',

  // src/ui/meta/trials.ts
  'Conditions ': 'Условия ',

  // src/ui/meta/abyss.ts
  'from floor {0}, one more every {1}, up to {2} at once': 'с {0}-го этажа по одному каждые {1}, вместе не больше {2}',
  '{0} and {1}': '{0} и {1}',
  'Choice not accepted': 'Выбор не принят',
  'Your loot is safe. Try again.': 'Добыча цела. Попробуй ещё раз.',
  'the descent ends': 'спуск окончится',
  'the descent ends, it\'s all yours': 'спуск окончится, всё твоё',
  'Take the risk': 'Рискнуть',
  '{0} more with no campfire': 'ещё {0} без привала',
  'Take the risk?': 'Рискнуть?',
  'Nothing to lose yet, but the next campfire is a long way off.': 'Терять пока нечего, но следующий привал не скоро.',
  'Die or leave before the campfire, and you lose {0}.': 'Погибнешь или уйдёшь раньше привала: пропадёт {0}.',
  'Floor {0} is behind you. Health is full, it\'s dark below.': 'Позади {0}-й этаж. Здоровье полное, внизу темно.',
  'Return with the loot': 'Вернуться с добычей',
  'No loot this time. The XP is already yours.': 'В этот раз добычи нет. Опыт уже твой.',
  'None of this can be lost now. The XP is yours, too.': 'Всё это уже не пропадёт. Опыт тоже твой.',
  'Bag and chest are full. The rest is in Galka\'s wagon: {0}.': 'Сумка и сундук полны. Лишнее в повозке Галки: {0}.',
  'Awaiting salvage in Galka\'s wagon: {0}.': 'В повозке Галки ждёт разбора: {0}.',
  'Go deeper': 'Идти глубже',
  'Loot bonus': 'Прибавка к добыче',
  'The bonus is already at its highest': 'Прибавка уже самая большая',
  'At stake': 'Можно потерять',
  'Sit a while longer': 'Ещё посидеть',

  // src/ui/meta/pages.ts
  'Enemies': 'Враги',
  'Notes#papers': 'Записки',
  'Achievements': 'Достижения',
  'Folks': 'Жители',

  // src/ui/meta/book.ts
  'Details': 'Подробнее',
  '{0} {1} of {2}': '{0} {1} из {2}',
  'Book sections': 'Разделы книги',
  'The Lamplighter\'s Book': 'Книга фонарщика',

  // src/ui/meta/decor.ts
  'Up at camp': 'Стоит в лагере',
  'A gift for your first beacon': 'Подарят за первый маяк',
  'Free#price': 'Бесплатно',
  'Place': 'Поставить',
  'For starred achievements: {0}. Pick a decoration, it goes up for free.': 'За достижения со звездой: {0}. Выбери украшение, оно встанет бесплатно.',
  'Everything\'s in place. Lovely!': 'Всё на местах. Красота!',
  'Placed {0} of {1}': 'Стоит {0} из {1}',
  'Place it for one gift? You keep your embers.': 'Поставить за один подарок? Угольки останутся.',
  'Place it for {0}? Decorations can\'t be returned.': 'Поставить за {0}? Вернуть украшение нельзя.',
  'Couldn\'t place it': 'Поставить не вышло',
  'Your embers are safe. Try again.': 'Угольки на месте. Попробуй ещё раз.',
  'It\'s in the clearing already. Go see how it looks.': 'Уже на поляне. Посмотри, как встало.',

  // src/ui/meta/host.ts
  'Too many items in Galka\'s wagon. Salvage {0} and the road will open.': 'В повозке Галки слишком много вещей. Разбери ещё {0}, и дорога откроется.',

  // src/ui/meta/pages.ts
  'Scattered': 'Рассыпано',
  'Not once yet': 'Пока ни разу',
  'Not met yet': 'Ещё не встречен',
  'Where to look': 'Где искать',
  'Meet it, and its habits and weak spot will appear here.': 'Встретишь, и здесь появятся повадки и слабое место.',
  'Unknown Faded': 'Неизвестный Угасший',
  'Habits': 'Повадки',
  'Weakness': 'Слабость',
  'On Night': 'На Ночи',
  'On Darkness': 'На Тьме',
  'Met': 'Встречено',
  'Guardians': 'Стражи',
  'Unknown guardian': 'Неизвестный страж',
  'Beacon masters': 'Хозяева маяков',
  'Someone big': 'Кто-то большой',
  'How to win': 'Как победить',
  '{0}, not found': '{0}, не найдено',
  'In chests, on elites and guardians, in Galka\'s shop.': 'В сундуках, у элитных и стражей, в лавке Галки.',
  'Legendary · {0}': 'Легендарная · {0}',
  'Legendary item: {0}': 'Легендарная вещь: {0}',
  '{0}. More often on elites, guardians and bosses.': '{0}. Чаще у элитных, стражей и боссов.',
  'Found#count': 'Найдено',
  'Artifacts': 'Артефакты',
  'Unknown artifact': 'Неизвестный артефакт',
  'On guardians, now and then in chests, later in Galka\'s shop, too.': 'У стражей, изредка в сундуках, потом и в лавке Галки.',
  '{0}\u00a0s': '{0}\u00a0с',
  'Lenses': 'Линзы',
  'Unknown lens': 'Неизвестная линза',
  'Guarded by a beacon master: {0}.': 'Её стережёт хозяин маяка: {0}.',
  'Potions': 'Зелья',
  'Unknown potion': 'Неизвестное зелье',
  'They know how to brew it in the Misty Marshes.': 'Его умеют заваривать в Туманных топях.',
  'Note {0}': 'Записка {0}',
  'Not found': 'Не найдена',
  'The ink has run, it\'s illegible.': 'Чернила расплылись, не разобрать.',
  'Someone else\'s letter': 'Чужое письмо',
  '{0}. The paper shows white by walls and under benches.': '{0}. Бумага белеет у стен и под лавками.',
  'Progress: {0}': 'Сделано: {0}',
  'Earned': 'Получено',
  ', starred': ', со звездой',

  // src/ui/meta/trials.ts
  'Reward': 'Награда',

  // src/ui/meta/pages.ts
  'Starred: it earned you a camp decoration, or {0} if you already had them all.': 'Со звездой: принесло в подарок украшение лагеря, а если стояли уже все, то {0}.',
  'Plus any camp decoration as a gift. If they\'re all up already, {0}.': 'И любое украшение лагеря в подарок. Если все уже стоят, то {0}.',
  'Empty seat': 'Свободное место',
  'Loves': 'Любит',
  'Hasn\'t come to the fire yet': 'К костру ещё не пришли',
  'Light the beacon there, and the fire will get cozier.': 'Зажги там маяк, и у огня станет теснее.',

  // src/ui/meta/trials.ts
  'Unknown condition': 'Неизвестное условие',
  'It\'s from another version of the game.': 'Оно из другой версии игры.',
  '{0}: you have {1}': '{0}: у тебя {1}',
  'New trials {0}.': 'Новые испытания {0}.',
  'Tikhon is still setting up new trials. They open {0}.': 'Тихон ещё готовит новые испытания. Они откроются {0}.',
  'The clock went backward, so we\'re going by game time. New trials {0}.': 'Часы ушли назад, поэтому ждём по времени игры. Новые испытания {0}.',
  'It\'s already in your bag.': 'Она уже в сумке.',
  'The bag is full, so the item went into the chest.': 'Сумка полна, вещь легла в сундук.',
  'The bag is full, so the item is waiting in Galka\'s wagon.': 'Сумка полна, вещь ждёт в повозке Галки.',
  'Go again': 'Пройти ещё раз',
  'no reward': 'без награды',
  'no finds': 'без находок',
  'Complete': 'Пройдено',
  'Weapon': 'Оружие',
  ' on loan': ' на время',
  'Reward claimed': 'Награда получена',
  'Retry: no finds or XP until you win': 'Повтор: до победы без находок и опыта',
  'You already have the item from it.': 'Вещь из него уже у тебя.',
  'The chest from {0} waited for you.': 'Сундук за {0} дождался.',
  'You have the key.': 'Ключ у тебя.',
  '{0} You can take one of three items, no rush.': '{0} Из трёх вещей можно взять одну, спешить некуда.',
  'The key is for all three daily trials. Complete: {0} of {1}.': 'Ключ дают за все три испытания дня. Пройдено {0} из {1}.',
  'Tikhon\'s chest': 'Сундук Тихона',
  'The board is empty for now': 'Доска пока пуста',
  'The board isn\'t up yet': 'Доска ещё не стоит',
  'Tikhon is still sketching today\'s trails. Check back a bit later.': 'Тихон ещё чертит сегодняшние тропы. Загляни чуть позже.',
  'The guide will find the trials. Nobody\'s seen him in a while, so try looking here: {0}.': 'Испытания найдёт проводник. Его давно не видели, искать стоит здесь: {0}.',
  ' Skip a day and you lose nothing.': ' Пропустишь день, ничего не пропадёт.',
  'The other two stay in the chest. New trials will earn you a new key.': 'Две другие останутся в сундуке. За новые испытания дадут новый ключ.',
  'The other two stay in the chest, and it closes until the new trials.': 'Две другие останутся в сундуке, и он закроется до новых испытаний.',
  'Take this item?': 'Взять эту вещь?',
  'Think it over': 'Ещё подумать',
  'The item is yours': 'Вещь твоя',
  'Look for it among your things.': 'Ищи её среди своих вещей.',
  'The chest wouldn\'t budge': 'Сундук не поддался',
  'The items are still there. Try again.': 'Вещи на месте. Попробуй ещё раз.',
  'The chest is already closed': 'Сундук уже закрыт',
  'Couldn\'t take the item, it\'s still inside.': 'Вещь взять не удалось, она осталась внутри.',
  'Open since {0}. Pick one of three items': 'Он открыт с {0}. Выбери одну вещь из трёх',
  'Pick one of three items': 'Выбери одну вещь из трёх',
  'Choose later': 'Выбрать позже',

  // src/ui/meta/words.ts
  'Who knows where': 'Неизвестно где',
  'On every road': 'На всех дорогах',
  'Small': 'Мелкий',
  'Normal': 'Обычный',
  'Heavy': 'Тяжёлый',
  'Found from Dusk on': 'Встречается с Сумерек',
  'Found from Night on': 'Встречается с Ночи',
  'Found only on Darkness': 'Встречается только на Тьме',
  'Journey': 'Путь',
  'Exploration': 'Исследование',
  'The Abyss and trials': 'Бездна и испытания',
  'Easy': 'Лёгкое',
  'Hard': 'Трудное',
  'Huge, and whispers: afraid to wake the cat. Upgrades items, salvages spares and does transfers.': 'Огромный, говорит шёпотом: боится разбудить кота. Улучшает вещи, разбирает лишние и переплавляет.',
  'Metal and Cinder the cat': 'Металл и кот Уголёк',
  'Tall as a bucket. Everything she sells is “almost new”. Fresh stock after every finished run.': 'Ростом с ведро. Всё, что продаёт, «почти новое». Новый завоз после каждой завершённой вылазки.',
  'Discounts and shiny things': 'Скидки и блестящее',
  'Quick, forgets to finish her sentences. Brews four potions, you can carry one.': 'Быстрая, забывает закончить фразу. Заваривает четыре зелья, с собой помещается одно.',
  'Tea and toads': 'Чай и жабы',
  'Precise, counts out loud. Recuts the charms on your items.': 'Точная, считает вслух. Перековывает чары на вещах.',
  'Numbers and music': 'Числа и музыка',
  'Remembers how avalanches used to be. Finds three trials every day.': 'Помнит, какими лавины были раньше. Каждый день находит три испытания.',
  'Mountains and tea from a thermos': 'Горы и чай из термоса',
  'Dry and gentle. Minds the fire by the descent while you\'re below.': 'Сухой и мягкий. Держит огонь у спуска, пока ты внизу.',
  'Quiet and an empty seat by the fire': 'Тишина и свободное место у костра',
  'in less than a minute': 'меньше чем через минуту',
  'in {0}\u00a0h{1}': 'через {0}\u00a0ч{1}',
  'in {0}\u00a0min': 'через {0}\u00a0мин',

  // src/ui/talk/index.ts
  'next': 'дальше',
  'Next': 'Дальше',
  'Bye': 'Пока',
};
