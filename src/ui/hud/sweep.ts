/**
 * Motion on world time. Animation is paused, the frame sets the share: fight slow-mo, hourglass and pause
 * keep the beat themselves, nothing changes on the page. null: motion removed, look back to styles.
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
