// Deep link https://tjm.art/play/darkdome (also /play/darkdome/ and ?spawn=darkdome):
// drop the visitor on the walkway apron just outside the helix dome, facing the dome door.
// Instant entry is otherwise unchanged. Lowercase path only.

export function wantsDarkDome(search = location.search, pathname = location.pathname) {
  try {
    const q = new URLSearchParams(search);
    if ((q.get('spawn') || '').toLowerCase() === 'darkdome') return true;
    const path = String(pathname || '').replace(/\/+$/, '');
    return path === '/play/darkdome' || path === '/darkdome';
  } catch (e) { return false; }
}

export function darkDomeSpawn(W) {
  const d = W && W.helixDome;
  const cx = d && Number.isFinite(d.cx) ? d.cx : 1.6;
  const cz = d && Number.isFinite(d.cz) ? d.cz : -34.7;
  const doorZ = cz + 3.95; // exterior door face
  // Apron outside the door, toward the courtyard fence opening. Clear of the console
  // (cx - 1.62, cz + 4.40) and far from the fountain checkout at the origin.
  let x = cx, z = doorZ + 1.20;
  if (d && typeof d.walk === 'function') {
    const candidates = [doorZ + 1.20, doorZ + 1.45, doorZ + 0.95, doorZ + 1.70];
    for (const zz of candidates) {
      if (d.walk(cx, zz) === true && (!W.walkable || W.walkable(cx, zz))) { z = zz; break; }
    }
  }
  return { x, z, lookX: cx, lookZ: doorZ, doorZ };
}

export function installDarkDomeSpawn(W) {
  if (!wantsDarkDome()) return { wanted: false };
  const spot = darkDomeSpawn(W);
  const state = { wanted: true, applied: false, ...spot };
  window.__darkdome = state;
  let userMoved = false;
  const mark = () => { userMoved = true; };
  addEventListener('keydown', mark, { once: true });
  addEventListener('pointerdown', mark, { once: true });
  addEventListener('touchstart', mark, { once: true });

  function apply() {
    const g = window.game;
    if (!g || !g.camera) return false;
    const y = ((window.__floorH800 && window.__floorH800(spot.x, spot.z)) || 0) + 1.6;
    g.camera.position.set(spot.x, y, spot.z);
    g.camera.lookAt(spot.lookX, y, spot.lookZ);
    g.camera.updateMatrixWorld();
    state.applied = true;
    state.y = y;
    return true;
  }

  const t = setInterval(() => {
    if (userMoved) { clearInterval(t); return; }
    if (!window.game || !window.game.camera || !(window.game.tags && window.game.tags.ready)) return;
    const c = window.game.camera.position;
    if (!state.applied || Math.hypot(c.x - spot.x, c.z - spot.z) > 0.35) apply();
  }, 200);
  setTimeout(() => clearInterval(t), 12000);
  return state;
}
