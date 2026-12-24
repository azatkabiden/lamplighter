/** Папки и файлы тикета от корня проекта. Проверка --ticket смотрит только их. */
const world = (n: number, id: string, boss: string): Record<string, string[]> => ({
  [`T${n}`]: [`models/${id}`, ...(id === 'forest' ? ['models/common'] : [])],
  [`T${n + 1}`]: [`src/data/worlds/${id}`],
  [`T${n + 2}`]: ['src/sim/worlds/common', `src/sim/worlds/${id}`, `src/view/worlds/${id}`],
  [`T${n + 3}`]: [`src/sim/mobs/${id}`, `src/view/mobs/${id}`, `src/audio/mobs/${id}`, `models/mobs/${id}`],
  [`T${n + 4}`]: [`src/sim/boss/${boss}`, `src/view/boss/${boss}`, `src/audio/boss/${boss}`, `models/boss/${boss}`],
});
const legend = (kind: string): string[] => ['src/sim', 'src/view', 'src/audio', 'models'].map((d) => `${d}/legend/${kind}`);
const four = (id: string): string[] => ['src/sim', 'src/view', 'src/ui', 'models'].map((d) => `${d}/${id}`);

export const tickets: Record<string, string[]> = {
  T01: ['src/core', 'src/sim', 'src/app', 'src/data', 'tools/check.ts', 'tools/check.test.ts', 'tools/pool.ts', 'tools/pool.test.ts', 'tools/step.test.ts', 'tools/shot.ts', 'tools/browser.ts', 'tools/tickets.ts', 'tools/fingerprint.ts', 'tools/fingerprint.test.ts', 'vite.config.ts'],
  T02: ['src/view/render', 'tools/perf'],
  T03: ['models/kit', 'models/hero', 'tools/bake', 'src/view/anim', 'src/view/hero'],
  T04: ['src/data'],
  T05: ['tools/perf', 'src/view/render'],
  T10: ['src/sim/hero'], T11: ['src/sim/combat'], T12: ['src/sim/melee'], T13: ['src/sim/ranged'], T14: ['src/sim/nav'], T15: ['src/sim/ai'],
  T16: ['src/sim/elite', 'src/sim/boss/index.ts', 'src/sim/boss/core'], T17: ['src/sim/level', 'src/data/worlds', 'tools/level'], T18: ['src/sim/loot'], T19: ['src/sim/enchants'],
  T20: ['src/app/save'], T21: ['shell'], T22: ['src/app/input', 'src/view/camera'], T23: ['src/view/world'],
  T24: ['src/view/hero', 'tools/bake/grip.test.ts', 'tools/bake/grip-moves.test.ts'], T25: ['models/armor', 'src/view/armor'], T26: ['models/melee', 'src/view/melee'], T27: ['models/ranged', 'src/view/ranged'],
  T28: ['models/mobs/common', 'src/view/mobs/common'], T29: ['src/view/fx'], T30: ['src/view/feel'],
  T31: ['src/audio/sfx', 'src/audio/core', 'tools/audio'], T32: ['src/audio/music'],
  T33: ['src/ui/kit', 'src/ui/hud'], T34: ['src/ui/items'], T35: ['src/ui/menu'], T36: ['src/ui/meta'],
  T37: ['tools/bot'], T38: ['tools/balance'], T39: ['models/people'], T40: ['src/app/story', 'src/ui/talk'], T41: ['tools/icons'],
  T42: ['src/view/stage', 'src/app/game', 'src/app/main.ts', 'src/app/loop.ts', 'src/audio/content.ts'],
  T43: ['src/sim/artifacts', 'models/artifacts'], T44: ['src/sim/campaign'],
  ...world(50, 'forest', 'stump'),
  T55: four('camp'),
  ...world(60, 'swamp', 'toad'), ...world(65, 'mines', 'drill'), ...world(70, 'pass', 'owl'), ...world(75, 'city', 'snuffer'),
  T80: legend('melee'), T81: legend('ranged'), T82: legend('armor'),
  T83: four('camp'), T84: four('decor'), T85: ['src/sim/difficulty'], T86: ['src/data/text'], T87: ['src/view/cinema'],
  T88: ['src/sim/abyss', 'tools/abyss'], T89: ['src/sim/trials'], T90: ['src/sim/meta'], T91: ['src/audio/worlds'],
  T93: ['src/data', 'src/sim/level', 'src/sim/difficulty', 'src/sim/abyss', 'src/sim/boss/core', 'tools/balance'],
};

/** Проверки не на Node: они идут для своего тикета и в полном прогоне. */
export const extra: Record<string, string[][]> = { T21: [['python3', 'shell/test_serve.py']], T29: [['node', 'dev/fx.test.ts']] };
