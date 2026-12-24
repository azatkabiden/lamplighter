// Тень солнца: неподвижное рисуется в запасную карту по частям и подменяется целиком. Живое каждый кадр рисуется в свою
// карту вдвое меньше: копировать готовую карту нельзя, copyTextureToTexture у Three каждый раз ждёт видеокарту.
// Тень фонаря: одна развёртка вокруг него, один вызов на каждую группу предметов.
import * as THREE from 'three';

const depthTarget = (w: number, h: number, type: THREE.TextureDataType = THREE.UnsignedIntType): THREE.WebGLRenderTarget => {
  const depthTexture = new THREE.DepthTexture(w, h, type);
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
const SPREAD = 6;

/** Солнце сдвинулось: насколько раньше тень не перестраиваем, радианы, и за сколько кадров старая тень переходит в новую. */
export const SUN_STEP = 0.08;
export const FADE = 30;

/** Точка карты, привязанная к сетке текселей: без этого край тени дрожит при ходьбе. */
export function snap(center: THREE.Vector3, camera: THREE.OrthographicCamera, size: number, reach = REACH): THREE.Vector3 {
  const texel = (reach * 2) / size, q = camera.quaternion;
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
  readonly liveMatrix = new THREE.Matrix4();
  readonly oldMap = { value: null as THREE.Texture | null };
  readonly oldMatrix = new THREE.Matrix4();
  /** x: доля новой карты, пока солнце переходит с прежней; y: есть ли живые. */
  readonly mix = { value: new THREE.Vector2(1, 0) };
  size = 0;
  rebuilds = 0;
  #front!: Sheet;
  #back!: Sheet;
  #live!: THREE.WebGLRenderTarget;
  #fresh = false;
  readonly #camera = new THREE.OrthographicCamera(-LIVE_REACH, LIVE_REACH, LIVE_REACH, -LIVE_REACH, 1, 90);
  #center = new THREE.Vector3(Infinity);
  #dir = new THREE.Vector3();
  #lastDir = new THREE.Vector3();
  #turned = false;
  #step = -1;
  #dirty = true;

  resize(size: number): void {
    if (size === this.size) return;
    this.dispose();
    this.size = size;
    // 16 бит на глубину: на 89 м света это шаг 1,4 мм, а весит карта вдвое меньше
    const type = THREE.UnsignedShortType, sheet = (): Sheet => ({ rt: depthTarget(size, size, type), matrix: new THREE.Matrix4(), camera: new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 90), ready: false });
    this.#front = sheet();
    this.#back = sheet();
    // цвет карте теней не нужен, но без него цель не собрать: на две карты хватит одного
    this.#back.rt.texture.dispose();
    this.#back.rt.texture = this.#front.rt.texture;
    this.#live = depthTarget(size / 2, size / 2, type);
    this.map.value = this.oldMap.value = this.#front.rt.depthTexture;
    this.mix.value.x = 1;
    this.liveMap.value = this.#live.depthTexture;
    this.#fresh = true;
    this.texel.value.x = 1 / size;
    this.touch();
  }

  /** Новое место на тех же картах: прежние тени не показывать. */
  reset(): void {
    if (this.size) this.#front.ready = this.#back.ready = false;
    this.#fresh = true;
    this.#turned = false;
    this.mix.value.set(1, 0);
    this.touch();
  }

  /** Неподвижное изменилось: новый кусок, сломанный предмет, потеря контекста. */
  touch(): void { this.#dirty = true; this.#step = -1; }

  #aim(c: THREE.OrthographicCamera, matrix: THREE.Matrix4, size: number, center: THREE.Vector3, dir: THREE.Vector3): void {
    c.position.copy(dir);
    c.lookAt(0, 0, 0);
    c.position.copy(snap(center, c, size, c.right)).addScaledVector(dir, 45);
    c.updateMatrixWorld();
    matrix.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }

  /** still: неподвижные отбрасыватели, live: живые. */
  update(renderer: THREE.WebGLRenderer, focus: THREE.Vector3, dir: THREE.Vector3, still: THREE.Scene, live: THREE.Scene, prepare: (c: THREE.OrthographicCamera) => void): void {
    const mix = this.mix.value;
    mix.x = Math.min(1, mix.x + 1 / FADE);
    // солнце идёт шагами, а когда остановилось, тень догоняет его точно
    const turn = dir.distanceTo(this.#dir), moved = this.#dirty || focus.distanceTo(this.#center) > MARGIN || turn > SUN_STEP || (turn > 1e-3 && dir.equals(this.#lastDir));
    this.#lastDir.copy(dir);
    if (this.#step < 0 && mix.x === 1 && moved) {
      this.#turned = turn > 1e-3;
      this.#step = 0;
      this.#dirty = false;
      this.#center.copy(focus);
      this.#dir.copy(dir);
      this.#aim(this.#back.camera, this.#back.matrix, this.size, focus, dir);
      prepare(this.#back.camera);
      this.rebuilds++;
    }
    const clear = renderer.autoClear;
    // первый раз показывать нечего, поэтому все части идут в одном кадре
    if (this.#step >= 0) do this.#part(renderer, still); while (this.#step >= 0 && !this.#front.ready);
    renderer.autoClear = true;
    if (this.#fresh) { this.#fresh = false; renderer.setRenderTarget(this.#live); renderer.clear(); } // пустую текстуру глубины видеокарта читать откажется
    this.map.value = this.#front.rt.depthTexture;
    this.oldMap.value = (this.#back.ready ? this.#back : this.#front).rt.depthTexture;
    this.matrix.copy(this.#front.matrix);
    this.oldMatrix.copy(this.#back.matrix);
    mix.y = 0;
    for (const o of live.children) if (o.visible && (o as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry.instanceCount > 0) mix.y = 1;
    if (mix.y) {
      // живые идут за солнцем каждый кадр, шаги им не нужны
      this.#aim(this.#camera, this.liveMatrix, this.#live.width, focus, dir);
      renderer.setRenderTarget(this.#live);
      renderer.render(live, this.#camera);
    }
    renderer.autoClear = clear;
  }

  /** Одна часть неподвижного: доля сеток, в конце обмен карт. */
  #part(renderer: THREE.WebGLRenderer, still: THREE.Scene): void {
    const list = still.children;
    for (let i = 0; i < list.length; i++) list[i].visible = i % SPREAD === this.#step;
    renderer.autoClear = this.#step === 0;
    renderer.setRenderTarget(this.#back.rt);
    renderer.render(still, this.#back.camera);
    if (++this.#step < SPREAD) return;
    [this.#front, this.#back] = [this.#back, this.#front];
    if (this.#back.ready && this.#turned) this.mix.value.x = 0; // после обмена это прежняя карта
    this.#front.ready = true;
    this.#step = -1;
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
