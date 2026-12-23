// Хранилища копий: сразу в виде буфера видеокарты, без объектов на каждую искру.

/** Немногие большие вещи (зоны, кольца, лучи): живущие по времени впереди, нарисованные только в этом кадре за ними. */
export class Layer {
  readonly data: Float32Array;
  readonly ends: Float64Array;
  readonly stride: number;
  readonly capacity: number;
  /** Живущих по времени и всего к рисованию. */
  timed = 0;
  count = 0;

  constructor(capacity: number, stride: number) {
    this.capacity = capacity;
    this.stride = stride;
    this.data = new Float32Array(capacity * stride);
    this.ends = new Float64Array(capacity);
  }
  /** Начало кадра: догоревшие уходят, порядок остальных прежний. */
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
  /** Место под новое до времени end. Полно: занимает место того, кто и так догорит первым. */
  add(end: number): number {
    const { stride } = this;
    let i = this.timed;
    if (i >= this.capacity - (this.capacity >> 2)) { i = 0; for (let k = 1; k < this.timed; k++) if (this.ends[k] < this.ends[i]) i = k; } else {
      // На этом месте уже лежит нарисованное на один кадр: переносим его в конец.
      if (this.count > i && this.count < this.capacity) { this.data.copyWithin(this.count * stride, i * stride, (i + 1) * stride); this.count++; } else if (this.count === i) this.count++;
      this.timed++;
    }
    this.ends[i] = end;
    return i * this.stride;
  }
  clear(): void { this.timed = this.count = 0; }
  /** Место на один кадр; −1, если полно. */
  put(): number { return this.count < this.capacity ? this.count++ * this.stride : -1; }
}

/**
 * Частицы: кольцо. Каждая пишется один раз при рождении, дальше её двигает шейдер. Первые fixed мест на один кадр (головы снарядов, лут).
 * Полно: новая встаёт на место самой старой, живые важные (keep) пропускает.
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
  /** Сколько мест рисовать. */
  count: number;
  /** Что записано с прошлой отправки: от и сколько, до двух кусков. */
  readonly dirty: { start: number; count: number }[] = [{ start: 0, count: 0 }, { start: 0, count: 0 }, { start: 0, count: 0 }];
  #wrote = 0;
  #from = 0;
  /** Сейчас и когда догорит последняя. Массивом: дробное в поле класса это мусор при каждой записи. */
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
    // Всё догорело: снова с начала, чтобы не гонять пустые места.
    if (now >= this.#clock[1] && this.#head && !this.#wrote) { this.#head = this.#from = 0; this.count = this.fixed; }
  }
  add(end: number, keep = false): number {
    let i = this.#head;
    // Пропущенные места уходят на видеокарту вместе с соседями: отрезок остаётся сплошным.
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
  /** Собрать отрезки для отправки. lifeAt: поле, где ноль значит «пусто». Пока отправки не было, отрезки только растут. */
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
  /** Видеокарта получила отрезки. */
  sent(): void { this.#from = this.#head; this.#wrote = 0; this.#was = this.#put; }
  idle(now: number): boolean { return now >= this.#clock[1] && !this.#put; }
  /** Пусто: видеокарта забудет всё разом. */
  clear(): void { this.data.fill(0); this.ends.fill(0); this.#kept.fill(0); this.#head = this.#from = this.#clock[1] = this.#put = 0; this.#was = this.fixed; this.#wrote = this.capacity; this.count = this.fixed; }
  alive(now: number): number { let n = this.#put; for (let i = 0; i < this.capacity; i++) if (this.ends[i] > now) n++; return n; }
}
