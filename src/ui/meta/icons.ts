import { ball, draw, icons } from '../kit/index.ts';

/** Замены картинок украшений до T41, тем же почерком, что рисунки набора. */
export const decorIcons: Record<string, string> = {
  flags: draw(['-w', 'M3 9c12 9 30 9 42 0'], ['r', 'M6 11l9 4-6 12z'], ['f', 'M18 16h11l-5 13z'], ['b', 'M33 15l9-4-3 16z']),
  bench: draw(['w', 'M5 14h38v7H5z'], ['w', 'M3 26h42v7H3z'], ['w', 'M9 33h5v11H9zM34 33h5v11h-5z'], ['-', 'M11 21v5M37 21v5']),
  flowerbed: draw(['w', 'M4 31h40l-4 12H8z'], ['-p', 'M13 31V20M24 31V15M35 31V20'], ['r', ball(13, 17, 6)], ['f', ball(24, 11, 7)], ['b', ball(35, 17, 6)], ['c', ball(24, 11, 2)]),
  birdhouse: draw(['w', 'M21 34h6v11h-6z'], ['c', 'M11 18h26v18H11z'], ['r', 'M24 3l19 16H5z'], ['k', ball(24, 24, 5)], ['w', 'M22 31h4v3h-4z']),
  scarecrow: draw(['w', 'M22 24h4v21h-4zM4 23h40v4H4z'], ['r', 'M14 22h20l3 16H11z'], ['c', ball(24, 15, 7)], ['w', 'M12 10h24l-7-3-2-5h-6l-2 5z'], ['-', 'M22 15v0M27 15v0']),
  snowman: draw(['l', ball(24, 33, 12)], ['l', ball(24, 15, 8)], ['r', 'M15 20c5 4 13 4 18 0v5c-5 4-13 4-18 0z'], ['-r', 'M25 16h4'], ['k', 'M15 9h18v-3h-3V1H18v5h-3z'], ['-', 'M21 12v0M28 12v0M24 31v0M24 37v0']),
  swing: draw(['w', 'M4 5h40v5H4z'], ['w', 'M6 10l5 1-5 34H2zM42 10l-5 1 5 34h4z'], ['-c', 'M17 10v23M31 10v23'], ['r', 'M12 32h24v5H12z']),
  kite: draw(['r', 'M28 3l15 14-23 14z'], ['f', 'M28 3l-8 28-8-17z'], ['-b', 'M20 31c-8 2 2 8-6 9s-1 5-8 5'], ['-', 'M28 3l-8 28']),
  garland: draw(['-w', 'M2 10c14 14 30 14 44 0'], ['f', ball(8, 21, 5)], ['r', ball(19, 27, 5)], ['b', ball(30, 27, 5)], ['f', ball(41, 21, 5)]),
  pond: draw(['b', 'M3 29c0-17 42-17 42 0 0 16-42 16-42 0z'], ['p', 'M10 30c0-6 13-6 13 0l-6 1-1 4c-4 0-6-2-6-5z'], ['p', ball(33, 33, 5)], ['r', 'M31 25c-6-6-1-7 1-12 3 5 8 6 2 12z']),
  fountain: draw(['m', 'M5 33h38l-5 11H10z'], ['m', 'M20 20h8v13h-8z'], ['l', 'M11 17h26l-5 6H16z'], ['-b', 'M24 15c-1-11-11-10-13-2M24 15c1-11 11-10 13-2M24 14V4']),
  statue: draw(['m', 'M9 38h30v7H9z'], ['l', 'M15 38c0-12 1-18 9-18s9 6 9 18z'], ['l', 'M24 3c8 0 10 7 8 15-4 5-12 5-16 0-2-8 0-15 8-15z'], ['k', 'M19 14c2-4 8-4 10 0-1 4-9 4-10 0z'], ['f', 'M34 24h8v10h-8z']),
};
/** Знаки условий: рисунки набора, подходящие по смыслу, и два своих: луна и колокол, которому не звонить. */
export const conditionIcons: Record<string, string> = {
  draught: icons['lamp-off'], crowd: icons.skull, iron: icons.shell, fog: icons.secret, 'black-ice': icons.frozen, hotheads: icons.fire, hunger: icons.resin, echo: icons.bell, nomads: icons.level, swap: icons.mirror,
  'long-night': draw(['c', 'M30 4C15 5 5 14 5 26c0 11 9 18 19 18 9 0 16-5 19-13-14 5-26-10-13-27z'], ['f', 'M38 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z']),
  silence: draw(['m', 'M24 6c10 0 12 9 12 17 0 7 4 8 5 13H7c1-5 5-6 5-13 0-8 2-17 12-17z'], ['m', 'M20 38h8c0 7-8 7-8 0z'], ['r', 'M8 3l37 37-5 5L3 8z']),
};
