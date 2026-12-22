/**
 * Движение по времени мира. Анимация стоит на паузе, а долю ставит кадр: замедление боя, песочные часы и пауза
 * сами попадают в такт, на странице ничего не меняется. null: движение снято, вид снова за стилями.
 */
export function sweep(node: Element, from: string, to: string): (share: number | null) => void {
  let anim: Animation | null = null, last = -1;
  return (share) => {
    if (share === null) { if (anim) { anim.cancel(); anim = null; last = -1; } return; }
    const v = Math.round(Math.min(1, Math.max(0, share)) * 1000);
    if (v === last) return;
    last = v;
    if (!anim) { anim = node.animate([{ transform: from }, { transform: to }], { duration: 1000, fill: 'both' }); anim.pause(); }
    anim.currentTime = v;
  };
}
