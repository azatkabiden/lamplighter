// Prepares the probe scene from the F2 reference: models, placement, conversion to our format. About a minute. node tools/perf/prepare.ts
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

for (const args of [['bake-f2.ts'], ['ref.ts', 'dump'], ['level.ts']]) {
  const r = spawnSync(process.execPath, [join(import.meta.dirname, args[0]), ...args.slice(1)], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
}
