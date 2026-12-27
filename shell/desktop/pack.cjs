// Linux: the Chromium sandbox needs permissions an unpacked game lacks (Ubuntu 24.04 and newer simply will not start it).
// The game opens only its own files, so we run without it via a small script of the same name.
const fs = require('node:fs'), path = require('node:path');
exports.default = async ({ electronPlatformName, appOutDir }) => {
  if (electronPlatformName !== 'linux') return;
  const file = path.join(appOutDir, 'lamplighter');
  fs.renameSync(file, file + '-bin');
  fs.writeFileSync(file, '#!/bin/sh\nexec "$(dirname "$(readlink -f "$0")")/lamplighter-bin" --no-sandbox "$@"\n', { mode: 0o755 });
};
