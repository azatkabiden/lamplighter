// Страница просмотра: ?film=intro&at=7.5 показывает миг и стоит, без at картинки идут как в игре.
import { openCinema, type FilmName } from '../src/view/cinema/index.ts';

const q = new URLSearchParams(location.search), at = q.get('at'), name = (q.get('film') ?? 'intro') as FilmName;
const film = openCinema(document.body, name, { quality: (q.get('q') as 'high' | null) ?? 'high', calm: q.has('calm'), root: '/models/', hold: at !== null });
Object.assign(window, { __film: film });
await film.ready;
if (at !== null) film.seek(Number(at));
(window as { __ready?: boolean }).__ready = true;
