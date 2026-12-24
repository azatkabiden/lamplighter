import type { Content, PropBehaviour, Sim } from '../../core/api.ts';
import { tag } from '../../data/worlds/format.ts';

/** Предмет лагеря открывает экран: app слушает cue с этим именем. need: без этого открытия предмет молчит. */
const opens = (id: string, need = ''): PropBehaviour => ({
  usable: (s) => !need || s.campaign.unlocked(need),
  use: (s, p, by) => s.emit('cue', { id, actor: by.id, x: p.x, z: p.z, value: 0 }),
});
const PEOPLE = ['zahar', 'galka', 'myata', 'iskra', 'tihon', 'ignat'];
export const CATS = ['ugolyok', 'penka', 'sugrob', 'svechka'];
/** E гладит кота. actor 0: сигнал без существа достаётся вещам в этой точке, то есть самому коту. */
const pet: PropBehaviour = { use: (s, p) => s.emit('cue', { id: p.def, actor: 0, x: p.x, z: p.z, value: 0 }) };
const talk = (who: string): PropBehaviour => ({ usable: (s) => s.campaign.unlocked(`person:${who}`), use: (s) => s.emit('say', { who, id: 'talk' }) });

/** Книга и украшения без своего места на карте: стоят по сторонам доски. */
const BY_BOARD = [['camp.book', -2.2], ['camp.decor', 2.4]] as const;

/** Жители и коты стоят на своих местах карты, разговор и глажка это предмет у их ног. */
function start(s: Sim): void {
  const { stage } = s.w.mod.campaign;
  for (const spot of s.level.spot('npc')) {
    if (tag(spot.tags, 'stage', 0) > stage || tag(spot.tags, 'till', 99) < stage) continue;
    const who = PEOPLE.find((p) => spot.tags.includes(p));
    if (who && s.campaign.unlocked(`person:${who}`)) s.level.prop(`camp.talk.${who}`, spot.x, spot.z, { r: 0.4, solid: true });
    const cat = CATS.find((c) => spot.tags.includes(c));
    // не solid: кот бродит, а невидимый столбик на его месте мешал бы ходить
    if (cat) s.level.prop(`camp.cat.${cat}`, spot.x, spot.z, { r: 0.4 });
  }
  const board = s.w.props.find((p) => p.def === 'camp.board');
  if (board) for (const [def, dx] of BY_BOARD) s.level.prop(def, board.x + dx, board.z, { r: 0.4, solid: true, face: board.face });
}

export const content: Content = {
  levels: { camp: { start } },
  props: {
    'camp.chest': opens('camp.chest'), 'camp.board': opens('camp.board', 'camp:map'), 'camp.trials': opens('camp.trials', 'service:trials'), 'camp.abyss': opens('camp.abyss', 'service:abyss'),
    'camp.book': opens('camp.book'), 'camp.decor': { ...opens('camp.decor'), usable: (s) => s.w.profile.decor.length > 0 },
    ...Object.fromEntries(PEOPLE.map((who) => [`camp.talk.${who}`, talk(who)])),
    ...Object.fromEntries(CATS.map((c) => [`camp.cat.${c}`, pet])),
  },
};
