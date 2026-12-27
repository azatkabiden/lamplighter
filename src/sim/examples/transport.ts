import type { Content, Sim } from '../../core/api.ts';

function wave(s: Sim, stop: number, x: number, z: number): void {
  for (let i = 0; i < 3; i++) s.ai.spawn('rustle', x + 1 - i, z + 1, { group: 100 + stop }).ai.state = 'chase';
}

/** A raft floats across the pool for 60 s, foes climb aboard. A cage: three stops, a fight at each. Samples for T62 and T67. */
export const transport: Content = {
  platforms: {
    raft: {
      step(s, p) { if (p.moving && s.w.time >= (p.data.waveAt ??= s.w.time + 5)) { p.data.waveAt += 15; wave(s, 0, p.x, p.z); } },
      arrive(s, p) { p.closed = false; s.emit('cue', { id: 'raft.arrive', actor: 0, x: p.x, z: p.z, value: 0 }); },
    },
    lift: {
      arrive(s, p) { p.data.stop = p.at; wave(s, p.at, p.x, p.z); },
      step(_s, p) { if (p.moving) p.data.stop = 0; },
    },
  },
  levels: {
    lift: {
      step(s) {
        for (const p of s.w.platforms) {
          if (p.def !== 'lift' || p.moving || !p.data.stop || s.ai.alive(100 + p.data.stop) > 0) continue;
          p.at++;
          p.moving = p.at < p.path.length;
          p.closed = p.moving;
          p.data.stop = 0;
        }
      },
    },
  },
};
