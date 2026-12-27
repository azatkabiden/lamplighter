// Instance storage: directly as a GPU buffer, with no object per spark.

/** Few large things (zones, rings, beams): timed ones in front, those drawn only this frame after them. */
export class Layer {
  readonly data: Float32Array;
  readonly ends: Float64Array;
  readonly stride: number;
  readonly capacity: number;
  /** Timed ones and total to draw. */
  timed = 0;
  count = 0;

  constructor(capacity: number, stride: number) {
    this.capacity = capacity;
    this.stride = stride;
    this.data = new Float32Array(capacity * stride);
    this.ends = new Float64Array(capacity);
  }
  /** Frame start: burnt-out ones leave, the rest keep their order. */
  begin(now: number): void {
    const { data, ends, stride } = this;
    let n = 0;
    for (let i = 0; i < this.timed; i++) {
      if (ends[i] <= now) continue;
      if (n !== i) { data.copyWithin(n * stride, i * stride, (i + 1) * stride); ends[n] = ends[i]; }
      n++;
    }
    this.timed = this.count = n;
  }
  /** Slot for a new one until time end. Full: takes the slot of the one that would burn out first anyway. */
  add(end: number): number {
    const { stride } = this;
    let i = this.timed;
    if (i >= this.capacity - (this.capacity >> 2)) { i = 0; for (let k = 1; k < this.timed; k++) if (this.ends[k] < this.ends[i]) i = k; } else {
      // A one-frame item already sits in this slot: move it to the end.
      if (this.count > i && this.count < this.capacity) { this.data.copyWithin(this.count * stride, i * stride, (i + 1) * stride); this.count++; } else if (this.count === i) this.count++;
      this.timed++;
    }
    this.ends[i] = end;
    return i * this.stride;
  }
  clear(): void { this.timed = this.count = 0; }
  /** One-frame slot; −1 if full. */
  put(): number { return this.count < this.capacity ? this.count++ * this.stride : -1; }
}

/**
 * Particles: a ring. Each is written once at birth, then the shader moves it. The first fixed slots are for one frame (projectile heads, loot).
 * Full: a new one takes the oldest's slot, skipping live important ones (keep).
 */
export class Ring {
  readonly data: Float32Array;
  readonly ends: Float64Array;
  readonly stride: number;
  readonly fixed: number;
  readonly capacity: number;
  #head = 0;
  #put = 0;
  #was = 0;
  /** How many slots to draw. */
  count: number;
  /** What was written since the last upload: from and how many, up to two chunks. */
  readonly dirty: { start: number; count: number }[] = [{ start: 0, count: 0 }, { start: 0, count: 0 }, { start: 0, count: 0 }];
  #wrote = 0;
  #from = 0;
  /** Now and when the last one burns out. As an array: a fraction in a class field is garbage on every write. */
  readonly #clock = new Float64Array(2);
  readonly #kept: Uint8Array;

  constructor(capacity: number, fixed: number, stride: number) {
    this.capacity = capacity;
    this.fixed = fixed;
    this.stride = stride;
    this.count = fixed;
    this.data = new Float32Array((capacity + fixed) * stride);
    this.ends = new Float64Array(capacity);
    this.#kept = new Uint8Array(capacity);
  }
  begin(now: number): void {
    this.#clock[0] = now;
    this.#was = Math.max(this.#was, this.#put);
    this.#put = 0;
    // All burnt out: start over, so empty slots aren't processed.
    if (now >= this.#clock[1] && this.#head && !this.#wrote) { this.#head = this.#from = 0; this.count = this.fixed; }
  }
  add(end: number, keep = false): number {
    let i = this.#head;
    // Skipped slots go to the GPU with their neighbors: the range stays contiguous.
    for (let n = 0; n < this.capacity && this.#kept[i] && this.ends[i] > this.#clock[0]; n++) { i = (i + 1) % this.capacity; this.#wrote++; }
    this.#head = (i + 1) % this.capacity;
    this.ends[i] = end;
    this.#kept[i] = keep ? 1 : 0;
    if (end > this.#clock[1]) this.#clock[1] = end;
    this.count = Math.max(this.count, this.fixed + i + 1);
    this.#wrote++;
    return (this.fixed + i) * this.stride;
  }
  put(): number { return this.#put < this.fixed ? this.#put++ * this.stride : -1; }
  /** Collect ranges to upload. lifeAt: field where zero means "empty". Until an upload, ranges only grow. */
  finish(lifeAt: number): number {
    const { stride, dirty } = this;
    for (let i = this.#put; i < this.#was; i++) this.data[i * stride + lifeAt] = 0;
    let n = 0;
    const used = Math.max(this.#put, this.#was);
    if (used) { dirty[n].start = 0; dirty[n++].count = used * stride; }
    const wrote = Math.min(this.#wrote, this.capacity), first = Math.min(wrote, this.capacity - this.#from);
    if (first) { dirty[n].start = (this.fixed + (wrote === this.capacity ? 0 : this.#from)) * stride; dirty[n++].count = (wrote === this.capacity ? wrote : first) * stride; }
    if (wrote < this.capacity && wrote > first) { dirty[n].start = this.fixed * stride; dirty[n++].count = (wrote - first) * stride; }
    return n;
  }
  /** The GPU got the ranges. */
  sent(): void { this.#from = this.#head; this.#wrote = 0; this.#was = this.#put; }
  idle(now: number): boolean { return now >= this.#clock[1] && !this.#put; }
  /** Empty: the GPU forgets everything at once. */
  clear(): void { this.data.fill(0); this.ends.fill(0); this.#kept.fill(0); this.#head = this.#from = this.#clock[1] = this.#put = 0; this.#was = this.fixed; this.#wrote = this.capacity; this.count = this.fixed; }
  alive(now: number): number { let n = this.#put; for (let i = 0; i < this.capacity; i++) if (this.ends[i] > now) n++; return n; }
}
