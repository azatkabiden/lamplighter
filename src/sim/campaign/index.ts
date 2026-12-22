import type { Module } from '../../core/api.ts';

/** Заглушка T44: маяк после босса или стража, конец вылазки. */
export const campaign: Module<'campaign'> = {
  name: 'campaign',
  api: (s) => ({
    beacon() {
      const { run, profile, env } = s.w;
      if (run.done) return;
      run.done = true;
      env.warmTarget = 1;
      const [world, stage] = run.level.split('-').map(Number);
      const order = (world - 1) * 3 + stage;
      const first = order > profile.beacons[run.difficulty];
      if (first) profile.beacons[run.difficulty] = order;
      s.emit('beacon', { level: run.level, difficulty: run.difficulty, first });
      s.campaign.over('win');
    },
    over(result) { if (s.w.run.over) return; s.w.run.over = result; s.emit('runOver', { result }); },
    unlocked: (id) => s.w.profile.unlocked.includes(id),
  }),
  on: { kill(s, e) { if (s.w.run.kind === 'campaign' && (e.rank === 'boss' || e.rank === 'guard')) s.campaign.beacon(); } },
  commands: {
    goHome(s) { s.campaign.over('left'); s.emit('travel', { to: 'camp' }); },
    travel(s, c) { s.emit('travel', { to: c.level }); },
  },
};
