// #1057: the purple ostrich guide (#289) is independent of the welcome animation and tour offer.
import { skinOstrich } from './ostrichbot.js';
export function installGuideSkin() {
  const coarse = typeof matchMedia !== 'undefined' && (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
  let last = performance.now();
  function update() {
    requestAnimationFrame(update);
    const now = performance.now(), dt = Math.min(0.1, Math.min(0.5, (now - last) / 1000));
    last = now;
    const D = window.eggs && window.eggs.drone;
    if (D) { const k = skinOstrich(D, coarse); if (k && k.update) k.update(dt); }
  }
  requestAnimationFrame(update);
}
