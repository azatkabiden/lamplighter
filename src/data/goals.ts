import type { AchievementDef, DecorDef } from './types.ts';
import { byId } from './units.ts';

type Row = [id: string, name: string, about: string, counter: string, goal: number, star?: boolean];
const group = (name: string, list: Row[]): AchievementDef[] => list.map(([id, title, about, counter, goal, star = false]) => ({ id, name: title, group: name, about, goal, counter, star }));

/** counter: имя счётчика в profile.counters, достижение получено при значении goal. */
export const achievements = byId<AchievementDef>([
  ...group('path', [
    ['first-beacon', 'Первый огонь', 'Зажги первый маяк.', 'beacons', 1],
    ['world-forest', 'Лес проснулся', 'Зажги все маяки леса.', 'beacons.forest', 3],
    ['world-swamp', 'Топи согрелись', 'Зажги все маяки топей.', 'beacons.swamp', 3],
    ['world-mines', 'Свет под землёй', 'Зажги все маяки штолен.', 'beacons.mines', 3],
    ['world-pass', 'Тропа видна', 'Зажги все маяки перевала.', 'beacons.pass', 3],
    ['world-city', 'Окна горят', 'Зажги все маяки города.', 'beacons.city', 3],
    ['all-night', 'Вся Ночь', 'Пройди все уровни на Ночи.', 'beacons.night', 15, true],
    ['all-dark', 'Вся Тьма', 'Пройди все уровни на Тьме.', 'beacons.dark', 15, true],
  ]),
  ...group('fight', [
    ['thousand', 'Тысяча', 'Рассыпь 1000 Угасших.', 'kills', 1000],
    ['big-flash', 'Ярко', 'Задень 10 врагов одной вспышкой.', 'flash.best', 10],
    ['clean-combo', 'Без царапины', '30 ударов подряд без полученного урона.', 'streak.best', 30],
    ['clean-guard', 'Чистая работа', 'Победи стража без урона.', 'guard.clean', 1],
    ['dry-boss', 'Не по рецепту', 'Победи босса без зелья.', 'boss.dry', 1],
    ['clean-boss', 'Ни искры мимо', 'Победи босса без урона.', 'boss.clean', 1, true],
    ['dodger', 'Мимо', '50 перекатов сквозь атаку.', 'dodges', 50],
    ['others-hands', 'Чужими руками', '100 врагов от газа, вагонеток, спор и их же снарядов.', 'kills.hazard', 100],
    ['quick-elite', 'Пять секунд', 'Победи элитного за 5 с.', 'elite.quick', 1],
    ['no-ranged', 'Только вблизи', 'Пройди уровень без дальнего боя.', 'runs.melee', 1],
  ]),
  ...group('items', [
    ['first-legend', 'Та самая', 'Найди легендарную вещь.', 'legends', 1],
    ['melee-legends', 'Полная кузница', 'По легендарной каждого из 8 ближних семейств.', 'legends.melee', 8],
    ['ranged-legends', 'Дальняя полка', 'По легендарной каждого из 5 дальних семейств.', 'legends.ranged', 5],
    ['all-kits', 'Гардероб', 'Собери все комплекты брони.', 'kits', 8, true],
    ['all-artifacts', 'Карманы полны', 'Найди все артефакты.', 'artifacts', 14],
    ['all-lenses', 'Все грани', 'Собери все линзы.', 'lenses', 6],
    ['max-upgrade', 'До предела', 'Улучши вещь 12 раз.', 'upgrade.best', 12],
    ['full-charms', 'Раскрыта', 'Раскрой все чары на одной вещи.', 'charms.full', 1],
  ]),
  ...group('explore', [
    ['secrets-10', 'Любопытство', 'Найди 10 секретов.', 'secrets', 10],
    ['secrets-50', 'Ничего не скрыть', 'Найди 50 секретов.', 'secrets', 50, true],
    ['all-notes', 'Чужие письма', 'Собери все записки.', 'notes', 30],
    ['all-foes', 'Знаю в лицо', 'Встреть всех врагов.', 'foes', 19],
    ['all-cats', 'Все довольны', 'Погладь всех котов.', 'cats', 4, true],
    ['all-pieces', 'Каждый угол', 'Увидь каждый кусок карты каждого мира.', 'pieces', 105, true],
  ]),
  ...group('abyss', [
    ['floor-10', 'Десятый этаж', 'Дойди до 10-го этажа Бездны.', 'abyss.best', 10],
    ['floor-20', 'Двадцатый этаж', 'Дойди до 20-го этажа Бездны.', 'abyss.best', 20],
    ['floor-30', 'Тридцатый этаж', 'Дойди до 30-го этажа Бездны.', 'abyss.best', 30, true],
    ['floor-50', 'Дно', 'Дойди до 50-го этажа Бездны.', 'abyss.best', 50, true],
    ['risk-4', 'Ещё немного', 'Рискни 4 раза подряд.', 'abyss.risk', 4],
    ['trials-7', 'Неделя', 'Пройди 7 испытаний.', 'trials', 7],
    ['trials-30', 'Месяц', 'Пройди 30 испытаний.', 'trials', 30, true],
    ['trials-day', 'Все за день', 'Пройди три испытания за день.', 'trials.day', 3],
  ]),
]);

/** price 0: даётся после 1-1. */
export const decor = byId<DecorDef>([
  { id: 'flags', name: 'Флажки', price: 0, about: 'Висят между палаткой и сосной.' },
  { id: 'bench', name: 'Скамья', price: 0, about: 'Место у костра.' },
  { id: 'flowerbed', name: 'Клумба', price: 500, about: 'Цветёт и ночью.' },
  { id: 'birdhouse', name: 'Птичий домик', price: 800, about: 'Кто-то уже поселился.' },
  { id: 'scarecrow', name: 'Пугало', price: 1000, about: 'Галка его не боится.' },
  { id: 'snowman', name: 'Снеговик', price: 1200, about: 'Не тает.' },
  { id: 'swing', name: 'Качели', price: 1500, about: 'Слегка скрипят.' },
  { id: 'kite', name: 'Воздушный змей', price: 2000, about: 'Летает над лагерем.' },
  { id: 'garland', name: 'Большая гирлянда', price: 8000, about: 'Огни над всей поляной.' },
  { id: 'pond', name: 'Пруд с кувшинками', price: 12000, about: 'С одной лягушкой.' },
  { id: 'fountain', name: 'Фонтан', price: 18000, about: 'Вода светится.' },
  { id: 'statue', name: 'Статуя героя', price: 25000, about: 'Почти похожа.' },
]);
