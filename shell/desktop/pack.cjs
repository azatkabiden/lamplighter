// Linux: песочнице Chromium нужны права, которых у распакованной игры нет (Ubuntu 24.04 и новее её просто не запустит).
// Игра открывает только свои файлы, поэтому запускаем без неё через маленький скрипт с тем же именем.
const fs = require('node:fs'), path = require('node:path');
exports.default = async ({ electronPlatformName, appOutDir }) => {
  if (electronPlatformName !== 'linux') return;
  const file = path.join(appOutDir, 'fonarshchik');
  fs.renameSync(file, file + '-bin');
  fs.writeFileSync(file, '#!/bin/sh\nexec "$(dirname "$(readlink -f "$0")")/fonarshchik-bin" --no-sandbox "$@"\n', { mode: 0o755 });
};
