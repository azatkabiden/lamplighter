// Тень солнца: неподвижное рисуется в запасную карту по частям и подменяется целиком. Живое каждый кадр рисуется в свою
// карту вдвое меньше: копировать готовую карту нельзя, copyTextureToTexture у Three каждый раз ждёт видеокарту.
// Тень фонаря: одна развёртка вокруг него, один вызов на каждую группу предметов.
import * as THREE from 'three';

const depthTarget = (w: number, h: number): THREE.WebGLRenderTarget => {
  const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
  depthTexture.compareFunction = THREE.LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(w, h, { depthTexture, format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false });
};

type Sheet = { rt: THREE.WebGLRenderTarget; matrix: THREE.Matrix4; camera: THREE.OrthographicCamera; ready: boolean };

/** Полуширина квадрата земли под тенью и запас, на который герой уходит без перерисовки, метры. */
export const REACH = 22;
export const MARGIN = 2;
/** То же для карты живых: дальше тени врагов уже не разглядеть. */
export const LIVE_REACH = 16;
/** На сколько кадров делится перерисовка неподвижного. */
const SPREAD = 4;

/** Точка карты, привязанная к сетке текселей: без этого край тени дрожит при ходьбе. */
export function snap(center: THREE.Vector3, camera: THREE.OrthographicCamera, size: number): THREE.Vector3 {
  const texel = (REACH * 2) / size, q = camera.quaternion;
  const p = center.clone().applyQuaternion(q.clone().invert());
  p.x = Math.round(p.x / texel) * texel;
  p.y = Math.round(p.y / texel) * texel;
  return p.applyQuaternion(q);
}

export class SunShadow {
  readonly matrix = new THREE.Matrix4();
  readonly texel = { value: new THREE.Vector2() };
  readonly map = { value: null as THREE.Texture | null };
  readonly liveMap = { value: null as THREE.Texture | null };
  /** Середина карты живых внутри основной и во сколько раз она мельче; z = 0: живых нет. */
  readonly live = { value: new THREE.Vector3() };
  size = 0;
  rebuilds = 0;
  #front!: Sheet;
  #back!: Sheet;
  #live!: THREE.WebGLRenderTarget;
  #fresh = false;
  readonly #camera = new THREE.OrthographicCamera(-LIVE_REACH, LIVE_REACH, LIVE_REACH, -LIVE_REACH, 1, 90);
  readonly #spot = new THREE.Vector3();
  readonly #axis = new THREE.Vector3();
  #center = new THREE.Vector3(Infinity);
  #dir = new THREE.Vector3();
  #step = -1;
  #dirty = true;

  resize(size: number): void {
    if (size === this.size) return;
    this.dispose();
    this.size = size;
    const sheet = (): Sheet => ({ rt: depthTarget(size, size), matrix: new THREE.Matrix4(), camera: new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 90), ready: false });
    this.#front = sheet();
    this.#back = sheet();
    this.#live = depthTarget(size / 2, size / 2);
    this.map.value = this.#front.rt.depthTexture;
    this.liveMap.value = this.#live.depthTexture;
    this.#fresh = true;
    this.texel.value.x = 1 / size;
    this.touch();
  }

  /** Неподвижное изменилось: новый кусок, сломанный предмет, потеря контекста. */
  touch(): void { this.#dirty = true; this.#step = -1; }

  #aim(s: Sheet, center: THREE.Vector3, dir: THREE.Vector3): void {
    const c = s.camera;
    c.position.copy(dir);
    c.lookAt(0, 0, 0);
    c.position.copy(snap(center, c, this.size)).addScaledVector(dir, 45);
    c.updateMatrixWorld();
    s.matrix.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }

  /** still: неподвижные отбрасыватели, live: живые. */
  update(renderer: THREE.WebGLRenderer, focus: THREE.Vector3, dir: THREE.Vector3, still: THREE.Scene, live: THREE.Scene, prepare: (c: THREE.OrthographicCamera) => void): void {
    const moved = this.#dirty || focus.distanceTo(this.#center) > MARGIN || dir.distanceTo(this.#dir) > 0.02;
    if (this.#step < 0 && moved) {
      this.#step = 0;
      this.#dirty = false;
      this.#center.copy(focus);
      this.#dir.copy(dir);
      this.#aim(this.#back, focus, dir);
      prepare(this.#back.camera);
      this.rebuilds++;
    }
    const clear = renderer.autoClear;
    if (this.#step >= 0) {
      // первый раз показывать нечего, поэтому рисуем сразу всё
      const parts = this.#front.ready ? SPREAD : 1, list = still.children;
      for (let i = 0; i < list.length; i++) list[i].visible = i % parts === this.#step;
      renderer.autoClear = this.#step === 0;
      renderer.setRenderTarget(this.#back.rt);
      renderer.render(still, this.#back.camera);
      if (++this.#step >= parts) {
        [this.#front, this.#back] = [this.#back, this.#front];
        this.#front.ready = true;
        this.#step = -1;
      }
    }
    renderer.autoClear = true;
    if (this.#fresh) { this.#fresh = false; renderer.setRenderTarget(this.#live); renderer.clear(); } // пустую текстуру глубины видеокарта читать откажется
    this.map.value = this.#front.rt.depthTexture;
    let any = false;
    for (const o of live.children) any ||= o.visible && (o as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry.instanceCount > 0;
    if (any) {
      const from = this.#front.camera, c = this.#camera, texel = LIVE_REACH / REACH / this.#live.width, p = this.#spot.copy(focus).applyMatrix4(this.#front.matrix);
      p.x = Math.round(p.x / texel) * texel;
      p.y = Math.round(p.y / texel) * texel;
      // сдвиг только в плоскости карты: глубина у обеих карт общая
      c.quaternion.copy(from.quaternion);
      c.position.copy(from.position).addScaledVector(this.#axis.set(1, 0, 0).applyQuaternion(c.quaternion), (p.x - 0.5) * 2 * REACH).addScaledVector(this.#axis.set(0, 1, 0).applyQuaternion(c.quaternion), (p.y - 0.5) * 2 * REACH);
      c.updateMatrixWorld();
      renderer.setRenderTarget(this.#live);
      renderer.render(live, c);
      this.live.value.set(p.x, p.y, REACH / LIVE_REACH);
    } else this.live.value.z = 0;
    renderer.autoClear = clear;
    this.matrix.copy(this.#front.matrix);
  }

  /** Черновой показ материалов: карта живых всё равно перерисуется в этом же кадре. */
  rehearse(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    if (!this.#front.ready) { renderer.setRenderTarget(this.#front.rt); renderer.clear(); }
    renderer.setRenderTarget(this.#live);
    renderer.render(scene, this.#camera);
    this.#fresh = true;
  }

  dispose(): void {
    if (this.size) for (const t of [this.#front.rt, this.#back.rt, this.#live]) { t.depthTexture?.dispose(); t.dispose(); }
    this.size = 0;
  }
}

export class LanternShadow {
  readonly map = { value: null as THREE.Texture | null };
  readonly size = { value: new THREE.Vector2(1, 1) };
  #rt: THREE.WebGLRenderTarget | null = null;
  #camera = new THREE.Camera();

  resize(size: number): void {
    if (this.#rt && this.#rt.height === size) return;
    this.dispose();
    this.#rt = depthTarget(Math.max(4, size * 3), Math.max(4, size));
    this.size.value.set(this.#rt.width, this.#rt.height);
    this.map.value = this.#rt.depthTexture;
  }

  /** Без этого выключенная тень остаётся пустой текстурой, и видеокарта пропускает все вызовы, где она привязана. */
  clear(renderer: THREE.WebGLRenderer): void {
    renderer.setRenderTarget(this.#rt);
    renderer.clear();
  }

  update(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    renderer.setRenderTarget(this.#rt);
    renderer.render(scene, this.#camera);
  }

  dispose(): void { this.#rt?.depthTexture?.dispose(); this.#rt?.dispose(); this.#rt = null; }
}
