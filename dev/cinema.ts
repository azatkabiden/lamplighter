// Viewer page: ?film=intro&at=7.5 shows that moment and holds, without at the cutscene plays as in the game.
import { openCinema, type FilmName } from '../src/view/cinema/index.ts';

const q = new URLSearchParams(location.search), at = q.get('at'), name = (q.get('film') ?? 'intro') as FilmName;
const film = openCinema(document.body, name, { quality: (q.get('q') as 'high' | null) ?? 'high', calm: q.has('calm'), root: '/models/', hold: at !== null });
Object.assign(window, { __film: film });
await film.ready;
if (at !== null) film.seek(Number(at));
(window as { __ready?: boolean }).__ready = true;
