// Тень солнца: неподвижное рисуется в запасную карту по частям и подменяется целиком, живое дорисовывается каждый кадр.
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
  size = 0;
  rebuilds = 0;
  #front!: Sheet;
  #back!: Sheet;
  #live!: THREE.WebGLRenderTarget;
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
    this.#live = depthTarget(size, size);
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
      list.forEach((o, i) => { o.visible = i % parts === this.#step; });
      renderer.autoClear = this.#step === 0;
      renderer.setRenderTarget(this.#back.rt);
      renderer.render(still, this.#back.camera);
      if (++this.#step >= parts) {
        [this.#front, this.#back] = [this.#back, this.#front];
        this.#front.ready = true;
        this.#step = -1;
      }
    }
    renderer.autoClear = false;
    if (live.children.some((o) => o.visible)) {
      renderer.initRenderTarget(this.#live);
      renderer.copyTextureToTexture(this.#front.rt.depthTexture!, this.#live.depthTexture!);
      renderer.setRenderTarget(this.#live);
      renderer.render(live, this.#front.camera);
      this.map.value = this.#live.depthTexture;
    } else this.map.value = this.#front.rt.depthTexture;
    renderer.autoClear = clear;
    this.matrix.copy(this.#front.matrix);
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
