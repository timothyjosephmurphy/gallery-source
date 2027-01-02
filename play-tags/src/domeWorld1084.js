// #1084: dome entrance and control plinths, shared by the gallery and the doorway audit.
export const ENTRANCE_PLINTHS = {
  fountain: { x: 3.30, z: -5.49, r: 0.30, kind: 'fountain-control-1084' },
  guitar: { x: -6.06, z: 0.50, r: 0.30, kind: 'guitar-control-1084' },
};

export function addDomeWorld({ T, rooms, doors, paths, rings, walls, colliders }) {
  const court = (T.openCourts || []).find(c => c.id === 'courtyard-start');
  const w = court?.fences?.find(f => f.id === 'courtyard-start-outer-fence-w');
  const e = court?.fences?.find(f => f.id === 'courtyard-start-outer-fence-e');
  if (!w || !e) return null;
  const cx = (w.x1 + e.x0) / 2, cz = -34.7, R = 3.35, portalZ = 3.95, doorW = 1.9;
  // Entrance plinths are registered with the world below.
  // GAL-38: fountain and guitar control plinths removed; their controls live on the main panel by the map.

  const poly = Array.from({ length: 48 }, (_, i) => {
    const a = i / 48 * Math.PI * 2;
    return [cx + R * Math.cos(a), cz + R * Math.sin(a)];
  });
  const room = {
    id: 'helix-dome-entrance', label: 'The Patterns That Pattern Us', kind: 'outer',
    center: [cx, cz], radius: R, apothem: R, poly,
    bounds: { minX: cx - R, maxX: cx + R, minZ: cz - R, maxZ: cz + R }, wallH: 3.3,
  };
  const door = {
    x: cx, z: cz + portalZ, nx: 0, nz: 1, width: doorW, height: 2.65, spring: 2.4,
    room: room.id, to: 'courtyard-start', kind: 'court', open801: true, helixDome: true,
  };
  const domeColliders = [
    { x: cx, z: cz, r: 0.36, kind: 'helix-sculpture-1084' },
    { x: cx - 2.22, z: cz + 4.62, r: 0.40, kind: 'helix-console-1084' },
  ];
  // Circular outer wall, leaving the doorway open.
  const N = 48;
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) / N * Math.PI * 2;
    const x = Math.cos(a) * (R + 0.12), z = Math.sin(a) * (R + 0.12);
    if (z > 0 && Math.abs(x) < 1.45) continue;
    domeColliders.push({ x: cx + x, z: cz + z, r: 0.12, kind: 'helix-wall-1084' });
  }
  const entry = { x0: cx, z0: -26.8, x1: cx, z1: cz + 1.85, width: 1.4, room: room.id, helixDome: true };
  const ring = { x: cx, z: cz, r0: 1.65, r1: 2.05, court: room.id, helixDome: true };

  rooms.push(room); doors.push(door); colliders.push(...domeColliders); paths.push(entry); rings.push(ring);

  let enabled = typeof location === 'undefined' || new URLSearchParams(location.search).get('dome') !== '0';
  const remove = (arr, item) => { const i = arr.indexOf(item); if (i >= 0) arr.splice(i, 1); };
  const add = (arr, item) => { if (!arr.includes(item)) arr.push(item); };
  function setEnabled(on) {
    enabled = !!on;
    const f = enabled ? add : remove;
    f(rooms, room); f(doors, door); f(paths, entry); f(rings, ring);
    for (const c of domeColliders) f(colliders, c);
  }
  setEnabled(enabled);

  // Returns null outside the dome and its approach; otherwise a definite walkable result.
  function walk(x, z) {
    const dx = x - cx, dz = z - cz, q = Math.hypot(dx, dz);
    const insideApproach = z <= -28.25 && z >= cz + portalZ - 0.25 && Math.abs(dx) <= 1.65;
    if (q >= R + 0.45 && !insideApproach) {
      if (!(enabled && z < -28.9 && z >= cz + 3.6 && dx < 0 && dx >= -2.3)) return null;
    }
    if (!enabled) return z < -28.75 && (q < R + 0.45 || insideApproach) ? false : null;
    for (const c of domeColliders) if (Math.hypot(x - c.x, z - c.z) < c.r + 0.32) return false;
    if (q < R - 0.38) return true;
    if (z <= -28.25 && z >= cz + 2.8) {
      if (z < cz + portalZ + 0.07) return Math.abs(dx) < doorW / 2 - 0.28;
      if (Math.abs(dx) <= 1.65) return true;
      if (z < -28.9 && z >= cz + 3.6 && dx < 0 && dx >= -2.3) return true;
    }
    return false;
  }
  return { cx, cz, R, room, door, colliders: domeColliders, entry, ring, walk, setEnabled, get enabled() { return enabled; } };
}
