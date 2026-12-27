// Saves for Windows and Linux. Contract: docs/CONTRACTS.md, section "Host". Write order is the same as in serve.py and Store.swift.
import fs from 'node:fs';
import path from 'node:path';

export const LIMIT = 8 * 1024 * 1024, COPIES = 3;
const FULL = new Set(['ENOSPC', 'EDQUOT']);
const disk = (e) => new Error(FULL.has(e.code) ? 'nospace' : 'io', { cause: e });
/** Windows antivirus or indexer holds the file for a split second: replacing works on the second try. */
const BUSY = new Set(['EPERM', 'EACCES', 'EBUSY']), WAIT = new Int32Array(new SharedArrayBuffer(4));

/** Version 1.0.0 kept saves under the game's old name: a player who has that folder and no new one stays in it. */
export const pickFolder = (now, old) => (!fs.existsSync(now) && fs.existsSync(old) ? old : now);

export class Store {
  constructor(dir) { this.dir = dir; }

  file(key, n = 0) {
    if (typeof key !== 'string' || !/^[a-z0-9-]{1,32}$/.test(key) || !Number.isInteger(n) || n < 0 || n > COPIES) throw new Error('badkey');
    return path.join(this.dir, n ? `${key}.${n}.json` : `${key}.json`);
  }

  load(key, n = 0) {
    const file = this.file(key, n);
    try { return fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw disk(e); }
  }

  save(key, text) {
    const cur = this.file(key), data = Buffer.from(text, 'utf8'), tmp = path.join(this.dir, `${key}.tmp`);
    if (data.length > LIMIT) throw new Error('toobig');
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      this.#write(tmp, data);
      if (!fs.readFileSync(tmp).equals(data)) throw new Error('what was read is not what was written');
      this.#shift(key);
      this.#move(tmp, cur);
      this.#syncDir();
    } catch (e) {
      try { fs.rmSync(tmp, { force: true }); } catch { /* the error itself matters more */ }
      throw disk(e);
    }
  }

  /** Copies before the current one: an interruption will not leave a deleted game "restorable from a copy". */
  remove(key) {
    for (let n = COPIES; n >= 0; n--) try { fs.unlinkSync(this.file(key, n)); } catch (e) { if (e.message === 'badkey') throw e; if (e.code !== 'ENOENT') throw disk(e); }
  }

  backups(key) {
    const out = [];
    for (let n = 1; n <= COPIES; n++) try { const s = fs.statSync(this.file(key, n)); out.push({ n, time: Math.floor(s.mtimeMs), size: s.size }); } catch (e) { if (e.message === 'badkey') throw e; }
    return out;
  }

  /** The current file becomes copy 1 but stays in place itself until replaced. */
  #shift(key) {
    const cur = this.file(key), first = this.file(key, 1);
    if (!fs.existsSync(cur)) return;
    // The last write was interrupted between shift and replace: the copy is already taken.
    if (fs.existsSync(first) && fs.readFileSync(cur).equals(fs.readFileSync(first))) return;
    // Shift only up to the first gap, so old copies are not lost after an interruption.
    let free = 1;
    while (free < COPIES && fs.existsSync(this.file(key, free))) free++;
    for (let n = free; n > 1; n--) this.#move(this.file(key, n - 1), this.file(key, n));
    const part = path.join(this.dir, `${key}.copy.tmp`), { atime, mtime } = fs.statSync(cur);
    this.#write(part, fs.readFileSync(cur));
    fs.utimesSync(part, atime, mtime);
    this.#move(part, first);
  }

  #write(file, data) {
    const fd = fs.openSync(file, 'w');
    try { fs.writeFileSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  }

  #move(from, to) {
    for (let n = 0; ; n++) {
      try { fs.renameSync(from, to); return; } catch (e) { if (n >= 8 || !BUSY.has(e.code)) throw e; Atomics.wait(WAIT, 0, 0, 15 * (n + 1)); }
    }
  }

  #syncDir() {
    if (process.platform === 'win32') return;
    const fd = fs.openSync(this.dir, 'r');
    try { fs.fsyncSync(fd); } catch { /* not every file system can, and the file itself is already on disk */ } finally { fs.closeSync(fd); }
  }
}
