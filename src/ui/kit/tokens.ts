/** Единственный источник цветов, отступов и шрифтов. В стилях только var(--…), в коде рисования color. */
export const color = {
  // Дерево и тьма
  night: '#130c11', bark: '#24150f', wood: '#4a2b1b', plank: '#6d4327', edge: '#a8713f',
  // Латунь и свет фонаря
  brassDark: '#6b451a', brass: '#cf9739', brassLight: '#ffe3a0', lamp: '#ffbe58', flame: '#ff8d3a',
  // Бумага
  paper: '#f1dfb6', paperDark: '#d8bd87', ink: '#33200f', inkSoft: '#6a4a2a',
  // Надписи на дереве
  cream: '#fdf0d2', straw: '#dfc398', faint: '#b99a71',
  // Краска капюшона: главная кнопка и здоровье
  hood: '#a8331f', hoodLight: '#d4502f', health: '#e0482f', healthLight: '#ff8a5c', wound: '#ffd9a0',
  shield: '#cfe6ff', shieldDark: '#5b87c4',
  // Редкость. Синий далёк от бирюзы Угасших; вместе с цветом всегда идут ромбики.
  common: '#c9ae88', rare: '#7db4ff', legendary: '#ffc24a',
  // Лучше и хуже. Меняются схемой, рядом всегда стрелка и слово.
  good: '#a5dc6c', bad: '#ff9a7d', goodInk: '#2f5c12', badInk: '#8f2410',
  // Состояния
  fire: '#ff9a45', cold: '#a9e2ff', poison: '#b6e25a', slow: '#d9c7b0',
} as const;
export type Color = keyof typeof color;

export type Scheme = 'normal' | 'red-green' | 'blue-yellow';
/** Схемы для дальтоников трогают только пары, которые спорят друг с другом. */
export const schemes: Record<Scheme, Partial<Record<Color, string>>> = {
  normal: {},
  'red-green': { good: '#8cc8ff', bad: '#ffb45e', goodInk: '#1c4a86', badInk: '#7d3c00', poison: '#f2e27a' },
  'blue-yellow': { good: '#7fe0c8', bad: '#ff9aa5', goodInk: '#0b5a4b', badInk: '#8c1f34', cold: '#ffffff', rare: '#8fe0e8', legendary: '#ff9f8f' },
};

/** Шаг 0,4rem: 4 точки при обычном масштабе. */
export const space = { 1: 0.4, 2: 0.8, 3: 1.2, 4: 1.6, 5: 2.4, 6: 3.2, 7: 4.8 } as const;
/** Размеры надписей в rem. Мельче 14 точек не бывает даже при масштабе 80%. */
export const text = { s: 1.4, m: 1.6, l: 2, xl: 2.8, xxl: 4.4 } as const;
export const MIN_TEXT = 14;
export const FONT = 'Podkova';

/** Точек в 1rem: растёт с окном вполсилы, чтобы на большом экране стало просторнее, а не просто крупнее. */
export function unit(width: number, height: number, scale = 1): number {
  const room = Math.max(1, Math.min(width / 1280, height / 720));
  return 10 * (1 + (room - 1) * 0.62) * Math.min(1.4, Math.max(0.8, scale));
}

const vars = (o: Record<string, string | number>, name: (k: string) => string): string => Object.entries(o).map(([k, v]) => `${name(k)}:${v};`).join('');
const dash = (k: string): string => `--${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

export function tokenCss(): string {
  return `:root{${vars(color, dash)}${Object.entries(space).map(([k, v]) => `--s${k}:${v}rem;`).join('')}`
    + `${Object.entries(text).map(([k, v]) => `--t-${k}:max(${MIN_TEXT}px,calc(${v}rem*var(--big)));`).join('')}--big:1;--font:'${FONT}',ui-serif,Georgia,serif;}`
    + Object.entries(schemes).map(([id, o]) => `.ui[data-scheme='${id}']{${vars(o as Record<string, string>, dash)}}`).join('');
}

/** Контраст WCAG двух цветов #rrggbb. */
export function contrast(a: string, b: string): number {
  const light = (hex: string): number => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
