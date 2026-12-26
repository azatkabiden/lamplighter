import type { PerspectiveCamera } from 'three';
import { chase, pull, spring } from './spring.ts';

export { covers, dangerTargets, makeFader, sightTargets } from './fade.ts';
export type { Blocker, Fade, Target } from './fade.ts';

/** Кадр F2-0: глаз (2,7; 14,2; 16), взгляд в (0,1; 1,45; −2,3), герой в (0,5; −0,4). Поворот кадра не взят: W должна вести ровно вверх. */
export const PITCH = Math.atan2(14.2 - 1.45, Math.hypot(2.6, 18.3));
export const FOV = 36.5;
/** Высота точки героя, на которую смотрит камера, и расстояние до неё в кадре F2-0. */
export const CHEST = 0.9;
export const DISTANCE = Math.hypot(2.7 - 0.5, 14.2 - CHEST, 16 + 0.4);

export const LOOK = 1.5;
export const SHAKE = 0.12;
const ARENA = 1.15, CLOSE = 0.68;
const far = (f: RigFrame): number => (f.close ? CLOSE : f.arena ? ARENA : 1);
const LAG = 0.09, LOOK_TIME = 0.35, ZOOM_TIME = 1.2, SHAKE_TIME = 0.35;
/** Дальше этого за кадр герой не бегает: это возврат к привалу или новый уровень. */
const JUMP = 5;
/** Показ маяка: проезд туда, взгляд, обратно, с. Кадр севернее подножия, чтобы башня вошла целиком. Маяк ближе NEAR и так в кадре. FAR: насколько дальше отходит камера, чтобы шпиль не ушёл под надпись. */
const TOUR = { there: 0.8, stay: 1.2, back: 0.8, north: 4, near: 4, far: 1.18 };
/** Гибель босса: кадр сдвигается к нему на долю part пути, но не дальше far, за time секунд, и так же плавно отпускает. */
const WATCH = { part: 0.6, far: 6, time: 0.8 };
const ease = (v: number): number => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };

const SIN = Math.sin(PITCH), COS = Math.cos(PITCH), TAN = Math.tan((FOV * Math.PI) / 360);

export interface RigFrame {
  /** Место героя, как оно нарисовано в этом кадре (сглаженное между шагами). */
  x: number; z: number;
  /** Курсор в точках CSS; null — открыт экран, сдвига нет. */
  mouse: { x: number; y: number } | null;
  /** Идёт бой на арене босса или стража. */
  arena: boolean;
  /** Сцена без боя: камера подходит ближе. */
  close?: boolean;
}

/** Камера без вращения. Порядок кадра: update → apply → рисование. Размеры в точках CSS. */
export function makeRig() {
  let width = 1280, height = 720, x = 0, z = 0, heroX = 0, heroZ = 0, started = false;
  const lookX = spring(0), lookZ = spring(0), zoom = spring(1);
  let time = 0, power = 0, left = 0, shakeX = 0, shakeY = 0;
  let tour = Infinity, tourX = 0, tourZ = 0, d = DISTANCE;
  let watch = Infinity, watchFor = 0, watchX = 0, watchZ = 0;

  const rig = {
    /** Настройка «тряска». */
    shaking: true,
    /** На что смотрит камера, без тряски: сюда же наводить резкость и тени. */
    focus: { x: 0, y: CHEST, z: 0 },
    /** Место камеры вместе с тряской. */
    eye: { x: 0, y: 0, z: 0 },
    resize(w: number, h: number): void { width = Math.max(1, w); height = Math.max(1, h); },
    /** Тяжёлый удар, сила 0…1. Одновременные не складываются, берётся сильнейший. */
    shake(strength: number): void {
      const now = power * (left / SHAKE_TIME) ** 2, next = Math.min(1, Math.max(0, strength));
      if (next > now) { power = next; left = SHAKE_TIME; }
    },
    /** Следующий кадр сразу на месте, без проезда. */
    cut(): void { started = false; tour = watch = Infinity; },
    /** Мягко посмотреть на место и вернуться к герою. */
    show(px: number, pz: number): void {
      tourX = px; tourZ = pz - TOUR.north;
      if (Math.hypot(tourX - heroX, tourZ - heroZ) > TOUR.near) tour = 0;
    },
    /** Смотреть и на героя, и на место погибшего босса столько секунд. Управление не отбирает. */
    watch(px: number, pz: number, seconds: number): void { watchX = px; watchZ = pz; watchFor = seconds; watch = 0; },
    /** Герой пока не в кадре. На обратном пути уже можно идти. */
    get away(): boolean { return tour < TOUR.there + TOUR.stay; },
    /** dt — настоящее время кадра, с. */
    update(f: RigFrame, dt: number): void {
      let toX = 0, toZ = 0;
      if (f.mouse) {
        toX = (f.mouse.x / width) * 2 - 1;
        toZ = (f.mouse.y / height) * 2 - 1;
        // Квадрат: у самого героя курсор камеру почти не водит.
        const len = Math.hypot(toX, toZ), k = len > 0 ? (LOOK * Math.min(1, len) ** 2) / len : 0;
        toX *= k;
        toZ *= k;
      }
      if (!started || Math.hypot(f.x - heroX, f.z - heroZ) > JUMP) {
        x = f.x; z = f.z;
        lookX.x = toX; lookZ.x = toZ; zoom.x = far(f);
        lookX.v = lookZ.v = zoom.v = 0;
        left = 0;
        started = true;
      } else if (dt > 0) {
        x = chase(x, heroX, f.x, LAG, dt);
        z = chase(z, heroZ, f.z, LAG, dt);
        pull(lookX, toX, LOOK_TIME, dt);
        pull(lookZ, toZ, LOOK_TIME, dt);
        pull(zoom, far(f), ZOOM_TIME, dt);
      }
      heroX = f.x;
      heroZ = f.z;

      time += dt;
      left = Math.max(0, left - dt);
      const a = rig.shaking ? SHAKE * power * (left / SHAKE_TIME) ** 2 : 0;
      // Две волны на ось, сумма весов по обеим осям не выходит за круг.
      shakeX = a * Math.SQRT1_2 * (0.6 * Math.sin(time * 83) + 0.4 * Math.sin(time * 131 + 1));
      shakeY = a * Math.SQRT1_2 * (0.6 * Math.sin(time * 97 + 2) + 0.4 * Math.sin(time * 149 + 4));

      tour += dt;
      const go = ease(tour / TOUR.there) - ease((tour - TOUR.there - TOUR.stay) / TOUR.back);
      d = DISTANCE * (zoom.x + (TOUR.far - zoom.x) * Math.max(0, go));
      rig.focus.x = x + lookX.x;
      rig.focus.z = z + lookZ.x;
      watch += dt;
      const held = ease(watch / WATCH.time) - ease((watch - watchFor) / WATCH.time);
      if (held > 0) { const dx = watchX - x, dz = watchZ - z, len = Math.hypot(dx, dz), k = len > 0 ? held * Math.min(WATCH.part, WATCH.far / len) : 0; rig.focus.x += dx * k; rig.focus.z += dz * k; }
      if (go > 0) { rig.focus.x += (tourX - rig.focus.x) * go; rig.focus.z += (tourZ - rig.focus.z) * go; }
      rig.eye.x = rig.focus.x + shakeX;
      rig.eye.y = CHEST + d * SIN + shakeY * COS;
      rig.eye.z = rig.focus.z + d * COS - shakeY * SIN;
    },
    apply(camera: PerspectiveCamera): void {
      camera.position.set(rig.eye.x, rig.eye.y, rig.eye.z);
      camera.rotation.set(-PITCH, 0, 0);
      if (camera.fov !== FOV || camera.aspect !== width / height) {
        camera.fov = FOV;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
    },
    /** Точка страницы → точка мира на высоте y. Без тряски: прицел от неё не дрожит. Весь экран ниже горизонта, поэтому точка есть всегда. */
    ground(px: number, py: number, y = 0): { x: number; z: number } {
      const right = ((px / width) * 2 - 1) * TAN * (width / height), up = Math.max(-1, Math.min(1, 1 - (py / height) * 2)) * TAN;
      const k = (CHEST + d * SIN - y) / (SIN - up * COS);
      return { x: rig.focus.x + right * k, z: rig.focus.z + d * COS - (COS + up * SIN) * k };
    },
  };
  return rig;
}
export type Rig = ReturnType<typeof makeRig>;
