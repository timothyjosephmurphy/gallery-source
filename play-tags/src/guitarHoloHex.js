// Guitar holograms in the Mexico room (room-03) empty centre.
// TJ (Dec 6 2026): one open hex — gold MEXICO sign over the wide arch onto the garden patio —
// not every open room, and never the room-08 helix dais.
// One stand at the reserved centrepiece, cycling all 16 clips (4 first-version dungeon + 12 social)
// so only one video is decoded at a time (GPU budget). Playback starts in-room; audio fades on exit.
// Deep links: ?room=room-03 or ?room=h3 or ?room=mexico (also goto= and #room=).
import * as THREE from 'three';
import { makeHolos } from './holo.js';

const DUNGEON = 'https://img.tjm.art/play/holo/';
const HEX = 'https://img.tjm.art/play/holo-hex/';
export const HEX_ROOM = 'room-03'; // Mexico · Pacific Northwest

// 4 first-version Quake dungeon holos (already on img.tjm.art/play/holo/; do not re-upload)
// plus 12 social clips processed under play/holo-hex/.
export const GUITAR_HEX = [
  { base: DUNGEON, src: 'holo.mp4', still: 'still.jpg', asp: 600 / 408, title: 'Barre-chord loop (first dungeon holo)' },
  { base: DUNGEON, src: 'holo_bass.mp4', still: 'still_bass.jpg', asp: 454 / 408, title: 'Bass and guitar in counterpoint, G (first dungeon holo)' },
  { base: DUNGEON, src: 'holo_irish.mp4', still: 'still_irish.jpg', asp: 454 / 408, title: 'Improv after two days of drilling Irish tunes (first dungeon holo)' },
  { base: DUNGEON, src: 'holo_psy.mp4', still: 'still_psy.jpg', asp: 454 / 408, title: 'Psychedelic (first dungeon holo)' },
  { base: HEX, src: 'fall-windows.mp4', still: 'fall-windows.jpg', asp: 454 / 408, title: 'Electric guitar by the fall windows (2026-10-19)' },
  { base: HEX, src: 'g-major-with-bass.mp4', still: 'g-major-with-bass.jpg', asp: 454 / 408, title: 'G major with bass (2026-03-07)' },
  { base: HEX, src: 'gm-high.mp4', still: 'gm-high.jpg', asp: 454 / 408, title: 'Gm up high (2026-02-27)' },
  { base: HEX, src: 'bass-from-dad.mp4', still: 'bass-from-dad.jpg', asp: 454 / 408, title: 'Bass from dad (2026-10-22)' },
  { base: HEX, src: 'gasoline-jam.mp4', still: 'gasoline-jam.jpg', asp: 454 / 408, title: 'Gasoline jam with Russell (2026-11-12)' },
  { base: HEX, src: 'gm-slides.mp4', still: 'gm-slides.jpg', asp: 454 / 408, title: 'Gm, more focus on slides (2026-02-27)' },
  { base: HEX, src: 'untitled-0226.mp4', still: 'untitled-0226.jpg', asp: 454 / 408, title: 'Untitled guitar loop (2026-02-26)' },
  { base: HEX, src: 'g-groove-octaver.mp4', still: 'g-groove-octaver.jpg', asp: 454 / 408, title: 'G groove loop with octaver (2026-01-20)' },
  { base: HEX, src: 'e-135-western.mp4', still: 'e-135-western.jpg', asp: 454 / 408, title: 'E 1 3 5 western solo (2026-01-11)' },
  { base: HEX, src: 'g-minor-blues.mp4', still: 'g-minor-blues.jpg', asp: 454 / 408, title: 'G minor blues (2026-01-07)' },
  { base: HEX, src: 'gm-three-loops.mp4', still: 'gm-three-loops.jpg', asp: 454 / 408, title: 'Gm three live loops (2026-01-06)' },
  { base: HEX, src: 'triads-wah.mp4', still: 'triads-wah.jpg', asp: 454 / 408, title: 'Triads and wah (2026-01-06)' }
];

const ALIAS = {
  'room-03': HEX_ROOM, 'h3': HEX_ROOM, 'h03': HEX_ROOM, 'mexico': HEX_ROOM
};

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
  const r = (T.rooms || []).find(q => q.id === HEX_ROOM);
  if (!r || openCourt.has(r.id)) return { err: 'no-mexico-room' };
  const [cx, cz] = r.center, a = r.radius || 7;
  const bounds = { minX: cx - a, maxX: cx + a, minZ: cz - a, maxZ: cz + a };

  const metal = new THREE.MeshStandardMaterial({ color: 0x8a8d92, roughness: 0.35, metalness: 0.8 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.5, metalness: 0.6 });
  const G = new THREE.Group(); G.name = 'guitarHex'; root.add(G);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2 * HALF, PH, 2 * HALF), [rim, rim, metal, rim, rim, rim]);
  plinth.position.set(cx, PH / 2, cz); plinth.name = 'guitarHex-plinth-' + HEX_ROOM; G.add(plinth);
  const prev = window.__floorH800;
  window.__floorH800 = (x, z) => {
    const h = prev ? prev(x, z) : null; if (h != null) return h;
    if (Math.abs(x - cx) < HALF && Math.abs(z - cz) < HALF) return PH;
    return null;
  };

  const cam = () => window.game && game.camera;
  const camP = { get position() { return cam().position; }, get quaternion() { return cam().quaternion; } };

  let idx = 0, applying = false;
  const clip = () => GUITAR_HEX[idx];
  const urlOf = c => c.base + c.src;
  const def = { room: HEX_ROOM, x: cx, z: cz, y: PH, b: bounds, ...clip() };
  const holos = [makeHolos(root, camP, [def], { low, base: clip().base, lazy: true })];

  const H0 = () => holos[0] && holos[0].H && holos[0].H[0];
  const loader = new THREE.TextureLoader();
  { const h = H0(); if (h) h.video.loop = false; }

  function applyClip(h, c, playNow) {
    if (!h) return;
    applying = true;
    const src = urlOf(c);
    h.d.src = c.src; h.d.still = c.still; h.d.asp = c.asp; h.d.title = c.title; h.d.base = c.base;
    const vidH = h.d.h || 1.62, vidW = vidH * c.asp, geom = h.plane.geometry;
    const baseW = geom.parameters ? geom.parameters.width : 1.62 * (600 / 408);
    h.plane.scale.set(vidW / baseW, 1, 1);
    h.video.loop = false;
    h.video.dataset.src = src;
    if (h.video.getAttribute('src') || playNow) { h.video.src = src; h.video.load(); }
    loader.load(c.base + c.still, tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const old = h.still;
      h.still = tex;
      if (!h.playing) h.uni.map.value = tex;
      if (old && old !== tex && old.dispose) old.dispose();
    });
    if (playNow) h.video.play().catch(() => {});
    applying = false;
  }

  function nextClip(playNow) {
    idx = (idx + 1) % GUITAR_HEX.length;
    applyClip(H0(), clip(), playNow);
    S.clip = idx;
    S.src = urlOf(clip());
    S.title = clip().title;
  }

  const first = () => {
    holos.forEach(h => { h.begin(); h.setMuted(!!(window.game && game.holo && game.holo.muted)); });
    const h = H0();
    if (h) { h.video.loop = false; if (!h._hexEnded) { h._hexEnded = true; h.video.addEventListener('ended', () => {
        if (applying) return;
        const c = cam();
        const rm = c && W.roomAt(c.position.x, c.position.z);
        nextClip(!!(rm && rm.id === HEX_ROOM));
      }); } }
    S.started = true;
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, first, { passive: true }));

  // In case begin() happens via the mute toggle before our gesture hook.
  const hookEnded = () => {
    const h = H0();
    if (!h || h._hexEnded) return;
    h.video.loop = false;
    h._hexEnded = true;
    h.video.addEventListener('ended', () => {
        if (applying) return;
        const c = cam();
        const rm = c && W.roomAt(c.position.x, c.position.z);
        nextClip(!!(rm && rm.id === HEX_ROOM));
      });
  };

  let t0 = 0;
  const tick = now => {
    requestAnimationFrame(tick);
    const c = cam(); if (!c) return;
    const dt = t0 ? Math.min(0.5, (now - t0) / 1000) : 0; t0 = now;
    const gm = !!(window.game && game.holo && game.holo.muted);
    for (const h of holos) { if (gm !== h.muted) h.setMuted(gm); }
    hookEnded();
    const rm = W.roomAt(c.position.x, c.position.z);
    holos.forEach(h => h.update(dt, now, rm ? rm.id : null));
    const dx = c.position.x - cx, dz = c.position.z - cz, q = Math.hypot(dx, dz);
    if (q < 0.6 && q > 0) { c.position.x = cx + dx / q * 0.6; c.position.z = cz + dz / q * 0.6; }
  };
  requestAnimationFrame(tick);

  const want = wantedHexRoom();
  function goto(id) {
    if (id !== HEX_ROOM || !cam()) return false;
    // Stand 3.2 m toward the inner pavilion door (330°), looking at the figure,
    // so the Mexico patio arch (150°) stays in view behind the hologram and is not blocked.
    const ang = (330 * Math.PI) / 180, x = cx + Math.cos(ang) * 3.2, z = cz + Math.sin(ang) * 3.2;
    const y = ((window.__floorH800 && window.__floorH800(x, z)) || 0) + 1.6;
    const g = window.game;
    g.camera.position.set(x, y, z);
    g.camera.lookAt(cx, y, cz);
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
    rooms: [HEX_ROOM],
    room: HEX_ROOM,
    urls: GUITAR_HEX.map(urlOf),
    clip: 0,
    src: urlOf(clip()),
    title: clip().title,
    next: () => nextClip(true),
    started: false,
    wanted: want,
    goto,
    holos,
    state: () => holos.map(h => h.state)
  };
  window.__guitarHex = S;
  return S;
}
