// Guitar holograms in hex rooms whose centres are still open (no book lectern, not the room-08 helix dais).
// Reuses gallery-core makeHolos (SBS colour|alpha, room-gated playback, doorway audio fade, iOS unmute-on-gesture).
// The #764 / #814 guitar holos stay parked unless ?holos=1. These new floor holos are on by default.
// Deep links: ?room=room-03 or ?room=h3 (also goto= and #room=). Query room/goto already used by the annex and helix wins if those aliases match first; hex ids are unique.
import * as THREE from 'three';
import { makeHolos } from './holo.js';

const DUNGEON = 'https://img.tjm.art/play/holo/';
const HEX = 'https://img.tjm.art/play/holo-hex/';

// First-version Quake dungeon holograms (already on img.tjm.art/play/holo/; do not re-upload).
// Plus three social clips processed under play/holo-hex/.
export const GUITAR_HEX = [
  { room: 'room-04', base: DUNGEON, src: 'holo.mp4', still: 'still.jpg', asp: 600 / 408, title: 'Barre-chord loop (first dungeon holo)' },
  { room: 'room-06', base: DUNGEON, src: 'holo_bass.mp4', still: 'still_bass.jpg', asp: 454 / 408, title: 'Bass and guitar in counterpoint, G (first dungeon holo)' },
  { room: 'room-09', base: DUNGEON, src: 'holo_irish.mp4', still: 'still_irish.jpg', asp: 454 / 408, title: 'Improv after two days of drilling Irish tunes (first dungeon holo)' },
  { room: 'room-10', base: DUNGEON, src: 'holo_psy.mp4', still: 'still_psy.jpg', asp: 454 / 408, title: 'Psychedelic (first dungeon holo)' },
  { room: 'room-03', base: HEX, src: 'fall-windows.mp4', still: 'fall-windows.jpg', asp: 454 / 408, title: 'Electric guitar by the fall windows (2026-10-19)' },
  { room: 'room-05', base: HEX, src: 'g-major-with-bass.mp4', still: 'g-major-with-bass.jpg', asp: 454 / 408, title: 'G major with bass (2026-03-07)' },
  { room: 'room-12', base: HEX, src: 'gm-high.mp4', still: 'gm-high.jpg', asp: 454 / 408, title: 'Gm up high (2026-02-27)' }
];

const ALIAS = {};
for (const d of GUITAR_HEX) {
  const n = d.room.replace('room-0', '').replace('room-', '');
  ALIAS[d.room] = d.room;
  ALIAS['h' + n] = d.room;
  ALIAS['h0' + n] = d.room;
}

export function wantedHexRoom(search = (typeof location !== 'undefined' ? location.search : ''), hash = (typeof location !== 'undefined' ? location.hash : '')) {
  try {
    const q = new URLSearchParams(search);
    let v = (q.get('room') || q.get('goto') || '').toLowerCase().trim();
    if (!v && hash) {
      const h = hash.replace(/^#/, '');
      const qh = new URLSearchParams(h.includes('=') && !h.includes('?') ? h : h.replace(/^[?]*/, ''));
      v = (qh.get('room') || qh.get('goto') || h).toLowerCase().trim();
    }
    return ALIAS[v] || null;
  } catch (e) { return null; }
}

export function installGuitarHex(root, T, low, W) {
  const openCourt = new Set((T.openCourts || []).map(o => o.id)), PH = 0.25, HALF = 1.4;
  const SKIP = new Set(['room-08']); // helix dais
  const defs = GUITAR_HEX.map(d => {
    const r = (T.rooms || []).find(q => q.id === d.room);
    if (!r || openCourt.has(r.id) || SKIP.has(r.id)) return null;
    const [x, z] = r.center, a = r.radius || 7;
    return { ...d, x, z, y: PH, b: { minX: x - a, maxX: x + a, minZ: z - a, maxZ: z + a } };
  }).filter(Boolean);

  const metal = new THREE.MeshStandardMaterial({ color: 0x8a8d92, roughness: 0.35, metalness: 0.8 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.5, metalness: 0.6 });
  const G = new THREE.Group(); G.name = 'guitarHex'; root.add(G);
  for (const d of defs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2 * HALF, PH, 2 * HALF), [rim, rim, metal, rim, rim, rim]);
    m.position.set(d.x, PH / 2, d.z); m.name = 'guitarHex-plinth-' + d.room; G.add(m);
  }
  const prev = window.__floorH800;
  window.__floorH800 = (x, z) => {
    const h = prev ? prev(x, z) : null; if (h != null) return h;
    for (const d of defs) if (Math.abs(x - d.x) < HALF && Math.abs(z - d.z) < HALF) return PH;
    return null;
  };

  const cam = () => window.game && game.camera;
  const camP = { get position() { return cam().position; }, get quaternion() { return cam().quaternion; } };

  // One makeHolos per base URL (dungeon CDN vs new prefix)
  const byBase = new Map();
  for (const d of defs) {
    if (!byBase.has(d.base)) byBase.set(d.base, []);
    byBase.get(d.base).push(d);
  }
  const holos = [...byBase.entries()].map(([base, list]) => makeHolos(root, camP, list, { low, base, lazy: true }));

  const first = () => {
    holos.forEach(h => { h.begin(); h.setMuted(!!(window.game && game.holo && game.holo.muted)); });
    S.started = true;
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, first, { passive: true }));

  let t0 = 0;
  const tick = now => {
    requestAnimationFrame(tick);
    const c = cam(); if (!c) return;
    const dt = t0 ? Math.min(0.5, (now - t0) / 1000) : 0; t0 = now;
    const gm = !!(window.game && game.holo && game.holo.muted);
    for (const h of holos) { if (gm !== h.muted) h.setMuted(gm); }
    const rm = W.roomAt(c.position.x, c.position.z);
    holos.forEach(h => h.update(dt, now, rm ? rm.id : null));
    for (const d of defs) {
      const dx = c.position.x - d.x, dz = c.position.z - d.z, q = Math.hypot(dx, dz);
      if (q < 0.6 && q > 0) { c.position.x = d.x + dx / q * 0.6; c.position.z = d.z + dz / q * 0.6; }
    }
  };
  requestAnimationFrame(tick);

  const want = wantedHexRoom();
  function goto(id) {
    const d = defs.find(q => q.room === id); if (!d || !cam()) return false;
    // Stand a few metres toward the pavilion (origin) so the figure is in front of you.
    const L = Math.hypot(d.x, d.z) || 1, nx = -d.x / L, nz = -d.z / L;
    const x = d.x + nx * 3.2, z = d.z + nz * 3.2;
    const y = ((window.__floorH800 && window.__floorH800(x, z)) || 0) + 1.6;
    const g = window.game;
    g.camera.position.set(x, y, z);
    g.camera.lookAt(d.x, y, d.z);
    g.camera.updateMatrixWorld();
    try { g.hideStart && g.hideStart(); } catch (e) {}
    S.deepLink = id;
    return true;
  }
  if (want) {
    const t = setInterval(() => { if (window.game && window.game.camera && goto(want)) clearInterval(t); }, 200);
    setTimeout(() => clearInterval(t), 20000);
  }

  const S = {
    rooms: defs.map(d => d.room),
    urls: defs.map(d => d.base + d.src),
    started: false,
    wanted: want,
    goto,
    holos,
    state: () => holos.map(h => h.state)
  };
  window.__guitarHex = S;
  return S;
}
