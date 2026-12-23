/** Чем боты отличаются. Секунды, метры, доли. */
export interface Skill {
  /** От появления угрозы до ответа, с разбросом −20…+40%. */
  react: number;
  /** Доля угроз, которые вообще замечает; ошибка в оценке мига удара. */
  notice: number; timing: number;
  /** Промах прицела. */
  aim: number;
  /** Решает раз в столько шагов. */
  think: number;
  /** Нажатий в секунду не больше стольких, на всех кнопках вместе. Удержание не нажатие. */
  clicks: number;
  /** Пьёт зелье ниже этой доли здоровья; ждёт его после боя, если здоровья меньше rest. */
  potion: number; rest: number;
  /** Сколько врагов рядом нужно для вспышки. */
  flash: number;
  /** Перекатывается, когда не успевает выйти пешком. */
  roll: boolean;
  /** Держит дистанцию: отходит от толпы и на малом здоровье. */
  space: boolean;
  /** Как выбирает вещи: наугад, по Силе, по счёту урона. */
  taste: 'random' | 'power' | 'best';
  /** Доля сундуков, записок и секретов, к которым сворачивает. */
  curious: number;
}
export const skills: Record<string, Skill> = {
  weak: { react: 0.42, notice: 0.7, timing: 0.15, aim: 0.5, think: 9, clicks: 4, potion: 0.35, rest: 0.4, flash: 5, roll: true, space: false, taste: 'random', curious: 0.6 },
  medium: { react: 0.28, notice: 0.9, timing: 0.07, aim: 0.25, think: 6, clicks: 6, potion: 0.45, rest: 0.55, flash: 3, roll: true, space: true, taste: 'power', curious: 0.9 },
  strong: { react: 0.2, notice: 0.98, timing: 0.03, aim: 0.1, think: 4, clicks: 8, potion: 0.5, rest: 0.75, flash: 3, roll: true, space: true, taste: 'best', curious: 1 },
};
export const KINDS = [...Object.keys(skills), 'hooligan'];
