// Guitar holograms in the Mexico room (room-03) empty centre.
// TJ (Dec 6 2026): one open hex — gold MEXICO sign over the wide arch onto the garden patio —
// not every open room, and never the room-08 helix dais.
// #1084: matching control plinth in front of the hologram with a 3D hologram carousel ring
// of all 16 produced performances (still poster frames + hologram shader; only the active
// front performance decodes video/audio; preview textures lazy-loaded in room-03 and disposed
// when away). Controls registered in window.helixToggles with group:'guitar' (synced with map panel).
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

const VOL_STEPS = [
  { label: '100%', v: 1.0 },
  { label: '75%', v: 0.75 },
  { label: '50%', v: 0.5 },
  { label: '25%', v: 0.25 },
  { label: 'Mute', v: 0.0 },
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

const MINI_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const MINI_FS = `
  varying vec2 vUv;
  uniform sampler2D map;
  uniform float t, uActive;
  void main() {
    vec3 c = texture2D(map, vec2(vUv.x * 0.5, vUv.y)).rgb;
    float a = texture2D(map, vec2(0.5 + vUv.x * 0.5, vUv.y)).r;
    a = smoothstep(0.08, 0.58, a) * smoothstep(1.0, 0.88, vUv.y) * smoothstep(0.0, 0.14, vUv.y);
    c = mix(c, c * vec3(0.65, 1.0, 1.2) + vec3(0.0, 0.05, 0.10), 0.45);
    float sl = 0.88 + 0.12 * sin(vUv.y * 120.0 + t * 5.0);
    c *= sl * (0.72 + 0.55 * uActive);
    gl_FragColor = vec4(c, a * (0.68 + 0.30 * uActive));
  }
`;

const CLEAN_FS = `
  varying vec2 vUv;
  uniform sampler2D map;
  uniform float t, flick;
  void main() {
    vec3 c = texture2D(map, vec2(vUv.x * 0.5, vUv.y)).rgb;
    float a = texture2D(map, vec2(0.5 + vUv.x * 0.5, vUv.y)).r;
    a = smoothstep(0.08, 0.6, a) * smoothstep(1.0, 0.88, vUv.y) * smoothstep(0.0, 0.12, vUv.y);
    gl_FragColor = vec4(c, a * 0.96);
    #include <colorspace_fragment>
  }
`;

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
  let userPaused = false;
  let volIdx = 0;
  let holoFx = true;

  const clip = () => GUITAR_HEX[idx];
  const urlOf = c => c.base + c.src;
  const def = { room: HEX_ROOM, x: cx, z: cz, y: PH, b: bounds, ...clip() };
  const holos = [makeHolos(root, camP, [def], { low, base: clip().base, lazy: true })];

  const H0 = () => holos[0] && holos[0].H && holos[0].H[0];
  const loader = new THREE.TextureLoader();
  let origHoloMat = null, cleanHoloMat = null;
  {
    const h = H0();
    if (h) {
      h.video.loop = false;
      origHoloMat = h.plane.material;
      cleanHoloMat = new THREE.ShaderMaterial({
        uniforms: h.uni,
        vertexShader: MINI_VS,
        fragmentShader: CLEAN_FS,
        transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
      });
    }
  }

  function applyShaderFx() {
    const h = H0();
    if (!h || !origHoloMat || !cleanHoloMat) return;
    h.plane.material = holoFx ? origHoloMat : cleanHoloMat;
    if (h.ring) h.ring.visible = holoFx;
  }

  function applyPlayPause() {
    const h = H0();
    if (!h) return;
    if (userPaused) {
      try { h.video.pause(); } catch (e) {}
    } else {
      if (!h.video.getAttribute('src') && h.video.dataset.src) { h.video.src = h.video.dataset.src; h.video.load(); }
      h.video.play().catch(() => {});
    }
  }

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
    if (h.video.getAttribute('src') || (playNow && !userPaused)) { h.video.src = src; h.video.load(); }
    loader.load(c.base + c.still, tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const old = h.still;
      h.still = tex;
      if (!h.playing) h.uni.map.value = tex;
      if (old && old !== tex && old.dispose) old.dispose();
    });
    if (playNow && !userPaused) h.video.play().catch(() => {});
    applying = false;
  }

  // ---- Matching Guitar Control Plinth + 3D Hologram Carousel Ring ----
  // Placed at 330 deg, r = 2.15 m from room-03 centre (in front of hologram, clear of all doors/paths)
  const PLINTH_ANG = (330 * Math.PI) / 180;
  const PX = cx + Math.cos(PLINTH_ANG) * 2.15;
  const PZ = cz + Math.sin(PLINTH_ANG) * 2.15;
  const ctrlGrp = new THREE.Group();
  ctrlGrp.name = 'guitarPlinth1084';
  ctrlGrp.position.set(PX, 0, PZ);
  ctrlGrp.rotation.y = Math.atan2(Math.cos(PLINTH_ANG), Math.sin(PLINTH_ANG)); // faces outward toward viewer at 330 deg
  G.add(ctrlGrp);

  const pDark = new THREE.MeshStandardMaterial({ color: 0x171a22, metalness: 0.72, roughness: 0.38 });
  const pBrass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.82, roughness: 0.32 });
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.88, 0.38), pDark); ped.position.y = 0.44;
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.46), pBrass); pedBase.position.y = 0.03;
  const pedCap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.42), pBrass); pedCap.position.y = 0.895;
  ctrlGrp.add(ped, pedBase, pedCap);

  const CW = 512, CH = 384;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const cx2 = cv.getContext('2d');
  const cTex = new THREE.CanvasTexture(cv); cTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: cTex, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.38), screenMat);
  screen.position.set(0, 1.01, 0.04); screen.rotation.x = -0.58;
  screen.name = 'guitarPlinthScreen1084';
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.42, 0.03), pBrass);
  frame.position.set(0, 0.995, 0.025); frame.rotation.x = -0.58;
  ctrlGrp.add(frame, screen);

  // Hologram Carousel Ring hovering above the plinth
  const RING_R = 0.54;
  const carouselPivot = new THREE.Group();
  carouselPivot.name = 'guitarCarousel1084';
  carouselPivot.position.set(0, 1.38, -0.02);
  carouselPivot.rotation.x = 0.14;
  ctrlGrp.add(carouselPivot);

  const ringGlow = new THREE.Mesh(
    new THREE.RingGeometry(RING_R - 0.025, RING_R + 0.025, 48),
    new THREE.MeshBasicMaterial({ color: 0x58d8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  ringGlow.rotation.x = -Math.PI / 2;
  ringGlow.position.y = -0.10;
  carouselPivot.add(ringGlow);

  const ringCards = [];
  const stepAng = (Math.PI * 2) / GUITAR_HEX.length;
  const placeholderTex = new THREE.DataTexture(new Uint8Array([40, 160, 220, 255]), 1, 1);
  placeholderTex.needsUpdate = true;

  for (let i = 0; i < GUITAR_HEX.length; i++) {
    const a0 = i * stepAng;
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: placeholderTex }, t: { value: 0 }, uActive: { value: i === 0 ? 1 : 0 } },
      vertexShader: MINI_VS, fragmentShader: MINI_FS,
      transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.16), mat);
    m.position.set(Math.sin(a0) * RING_R, 0, Math.cos(a0) * RING_R);
    m.rotation.y = a0;
    m.userData.guitarCardIdx = i;
    m.name = 'guitarCarouselCard-' + i;
    carouselPivot.add(m);
    ringCards.push({ mesh: m, mat, tex: null, loaded: false, i });
  }

  let ringLoaded = false;
  function loadCarouselTextures() {
    if (ringLoaded) return;
    ringLoaded = true;
    for (const rc of ringCards) {
      const c = GUITAR_HEX[rc.i];
      loader.load(c.base + c.still, tex => {
        if (!ringLoaded) { tex.dispose(); return; }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        rc.tex = tex;
        rc.loaded = true;
        rc.mat.uniforms.map.value = tex;
      });
    }
  }
  function disposeCarouselTextures() {
    if (!ringLoaded) return;
    ringLoaded = false;
    for (const rc of ringCards) {
      rc.mat.uniforms.map.value = placeholderTex;
      if (rc.tex) { rc.tex.dispose(); rc.tex = null; rc.loaded = false; }
    }
  }

  let curRingAngle = 0, targetRingAngle = 0;
  function shortestDelta(a, b) { return Math.atan2(Math.sin(b - a), Math.cos(b - a)); }

  const hitBoxes = [];
  function drawPlinth() {
    hitBoxes.length = 0;
    cx2.fillStyle = '#0c131d'; cx2.fillRect(0, 0, CW, CH);
    cx2.strokeStyle = '#58d8ff'; cx2.lineWidth = 5; cx2.strokeRect(4, 4, CW - 8, CH - 8);
    cx2.fillStyle = '#7ee8ff'; cx2.font = '700 24px Georgia, serif'; cx2.textAlign = 'center';
    cx2.fillText('GUITAR HOLOGRAM CAROUSEL', CW / 2, 38);

    // Current performance title box
    cx2.fillStyle = '#132033'; cx2.fillRect(22, 54, CW - 44, 68);
    cx2.strokeStyle = '#c9a24a'; cx2.lineWidth = 2; cx2.strokeRect(22, 54, CW - 44, 68);
    cx2.fillStyle = '#ffd87a'; cx2.font = '700 17px system-ui, sans-serif'; cx2.textAlign = 'center';
    cx2.fillText(`Performance ${idx + 1} / ${GUITAR_HEX.length}`, CW / 2, 78);
    cx2.fillStyle = '#eaf6ff'; cx2.font = '600 18px system-ui, sans-serif';
    const title = clip().title;
    cx2.fillText(title.length > 44 ? title.slice(0, 42) + '…' : title, CW / 2, 106);

    const addBtn = (id, x, y, w, h, text, on) => {
      cx2.fillStyle = on ? '#1d3650' : '#161b24';
      cx2.fillRect(x, y, w, h);
      cx2.strokeStyle = on ? '#66ddff' : '#4a5568';
      cx2.lineWidth = 2.5; cx2.strokeRect(x, y, w, h);
      cx2.fillStyle = on ? '#e8faff' : '#9aa6b5';
      cx2.font = '700 20px system-ui, sans-serif'; cx2.textAlign = 'center';
      cx2.fillText(text, x + w / 2, y + h / 2 + 7);
      hitBoxes.push({ id, u0: x / CW, u1: (x + w) / CW, v0: 1 - (y + h) / CH, v1: 1 - y / CH });
    };
    // Row 1: Prev / Next
    addBtn('guitar-prev', 24, 138, 224, 62, '◀  PREV', true);
    addBtn('guitar-next', 264, 138, 224, 62, 'NEXT  ▶', true);
    // Row 2: Play/Pause + Volume
    addBtn('guitar-play', 24, 214, 224, 62, userPaused ? '▶  PLAY' : '⏸  PAUSE', !userPaused);
    addBtn('guitar-volume', 264, 214, 224, 62, 'VOL: ' + VOL_STEPS[volIdx].label, volIdx < VOL_STEPS.length - 1);
    // Row 3: Hologram Shader FX
    addBtn('guitar-fx', 24, 290, CW - 48, 62, 'HOLOGRAM SHADER FX: ' + (holoFx ? 'ON' : 'OFF'), holoFx);
    cTex.needsUpdate = true;
  }

  function selectClip(newIdx, playNow = true) {
    idx = ((newIdx % GUITAR_HEX.length) + GUITAR_HEX.length) % GUITAR_HEX.length;
    targetRingAngle = -idx * stepAng;
    applyClip(H0(), clip(), playNow);
    S.clip = idx;
    S.src = urlOf(clip());
    S.title = clip().title;
    drawPlinth();
    if (window.helixToggles && window.helixToggles.notify) window.helixToggles.notify();
  }

  function nextClip(playNow = true) { selectClip(idx + 1, playNow); }
  function prevClip(playNow = true) { selectClip(idx - 1, playNow); }

  function setPaused(v) {
    userPaused = !!v;
    applyPlayPause();
    drawPlinth();
    if (window.helixToggles && window.helixToggles.notify) window.helixToggles.notify();
  }
  function cycleVolume(v) {
    if (typeof v === 'number') volIdx = ((v % VOL_STEPS.length) + VOL_STEPS.length) % VOL_STEPS.length;
    else volIdx = (volIdx + 1) % VOL_STEPS.length;
    drawPlinth();
    if (window.helixToggles && window.helixToggles.notify) window.helixToggles.notify();
  }
  function setHoloFx(v) {
    holoFx = !!v;
    applyShaderFx();
    drawPlinth();
    if (window.helixToggles && window.helixToggles.notify) window.helixToggles.notify();
  }

  // Register guitar controls in window.helixToggles with group:'guitar'
  function regGuitar() {
    const reg = window.helixToggles;
    if (!reg || !reg.register) return false;
    reg.register('guitar-title', () => `${idx + 1}/${GUITAR_HEX.length}: ${clip().title}`, () => {}, { group: 'guitar', label: 'Now Playing', type: 'info' });
    reg.register('guitar-prev', () => '◀ Prev', () => prevClip(true), { group: 'guitar', label: 'Prev Performance', type: 'action' });
    reg.register('guitar-next', () => 'Next ▶', () => nextClip(true), { group: 'guitar', label: 'Next Performance', type: 'action' });
    reg.register('guitar-play', () => !userPaused, v => setPaused(!v), { group: 'guitar', label: 'Guitar Playback', type: 'toggle' });
    reg.register('guitar-volume', () => VOL_STEPS[volIdx].label, v => cycleVolume(v), { group: 'guitar', label: 'Guitar Volume', type: 'cycle' });
    reg.register('guitar-fx', () => holoFx, v => setHoloFx(v), { group: 'guitar', label: 'Hologram Shader FX', type: 'toggle' });
    reg.onChange(() => drawPlinth());
    return true;
  }
  if (!regGuitar()) {
    const iv = setInterval(() => { if (regGuitar()) clearInterval(iv); }, 200);
    setTimeout(() => clearInterval(iv), 15000);
  }

  // Click / tap on the guitar plinth screen OR directly on any carousel preview card
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function tryHit(cx0, cy0) {
    const c = cam(); if (!c) return false;
    if (Math.hypot(c.position.x - PX, c.position.z - PZ) > 6.5) return false;
    ndc.set((cx0 / innerWidth) * 2 - 1, -(cy0 / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, c);
    const cardHits = ray.intersectObjects(ringCards.map(rc => rc.mesh), false);
    if (cardHits.length) {
      const ci = cardHits[0].object.userData.guitarCardIdx;
      if (typeof ci === 'number') { selectClip(ci, true); return true; }
    }
    const scrHits = ray.intersectObject(screen, false);
    if (scrHits.length && scrHits[0].uv) {
      const { x: u, y: v } = scrHits[0].uv;
      for (const hb of hitBoxes) {
        if (u >= hb.u0 && u <= hb.u1 && v >= hb.v0 && v <= hb.v1) {
          if (hb.id === 'guitar-prev') prevClip(true);
          else if (hb.id === 'guitar-next') nextClip(true);
          else if (hb.id === 'guitar-play') setPaused(!userPaused);
          else if (hb.id === 'guitar-volume') cycleVolume();
          else if (hb.id === 'guitar-fx') setHoloFx(!holoFx);
          return true;
        }
      }
    }
    return false;
  }
  addEventListener('pointerdown', e => { if (e.button === 0 && tryHit(e.clientX, e.clientY)) e.stopPropagation(); }, true);

  const first = () => {
    holos.forEach(h => { h.begin(); h.setMuted(!!(window.game && game.holo && game.holo.muted)); });
    const h = H0();
    if (h) { h.video.loop = false; if (!h._hexEnded) { h._hexEnded = true; h.video.addEventListener('ended', () => {
        if (applying || userPaused) return;
        const c = cam();
        const rm = c && W.roomAt(c.position.x, c.position.z);
        nextClip(!!(rm && rm.id === HEX_ROOM));
      }); } }
    S.started = true;
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, first, { passive: true }));

  const hookEnded = () => {
    const h = H0();
    if (!h || h._hexEnded) return;
    h.video.loop = false;
    h._hexEnded = true;
    h.video.addEventListener('ended', () => {
        if (applying || userPaused) return;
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
    const vol = VOL_STEPS[volIdx].v;
    for (const h of holos) {
      const wantMute = gm || vol <= 0.001;
      if (wantMute !== h.muted) h.setMuted(wantMute);
    }
    hookEnded();
    const rm = W.roomAt(c.position.x, c.position.z);
    holos.forEach(h => h.update(dt, now, userPaused ? null : (rm ? rm.id : null)));
    const h0 = H0();
    if (h0 && !userPaused && vol > 0.001) {
      if (h0.prox && h0.prox.gain) h0.prox.gain.value = h0.pv * vol;
      else if (!h0.gain) h0.video.volume = Math.min(1, h0.pv * vol);
    }
    // Lazy-load carousel still textures near room-03, dispose when far away
    const dRoom = Math.hypot(c.position.x - cx, c.position.z - cz);
    if (dRoom < 16) loadCarouselTextures();
    else if (dRoom > 24) disposeCarouselTextures();

    // Smoothly rotate carousel ring to bring selected performance forward
    if (dRoom < 18) {
      curRingAngle += shortestDelta(curRingAngle, targetRingAngle) * Math.min(1, dt * 7.0);
      carouselPivot.rotation.y = curRingAngle;
      const tSec = now / 1000;
      for (const rc of ringCards) {
        const isAct = rc.i === idx ? 1 : 0;
        rc.mat.uniforms.t.value = tSec;
        rc.mat.uniforms.uActive.value += (isAct - rc.mat.uniforms.uActive.value) * Math.min(1, dt * 8.0);
        const sc = 1.0 + 0.36 * rc.mat.uniforms.uActive.value;
        rc.mesh.scale.setScalar(sc);
        rc.mesh.position.y = 0.04 * rc.mat.uniforms.uActive.value;
      }
    }

    // Soft push-out around central hologram and control plinth
    const dx = c.position.x - cx, dz = c.position.z - cz, q = Math.hypot(dx, dz);
    if (q < 0.6 && q > 0) { c.position.x = cx + dx / q * 0.6; c.position.z = cz + dz / q * 0.6; }
    const pdx = c.position.x - PX, pdz = c.position.z - PZ, pq = Math.hypot(pdx, pdz);
    if (pq < 0.52 && pq > 0) { c.position.x = PX + pdx / pq * 0.52; c.position.z = PZ + pdz / pq * 0.52; }
  };
  requestAnimationFrame(tick);

  const want = wantedHexRoom();
  function goto(id) {
    if (id !== HEX_ROOM || !cam()) return false;
    const ang = (330 * Math.PI) / 180, x = cx + Math.cos(ang) * 3.4, z = cz + Math.sin(ang) * 3.4;
    const y = ((window.__floorH800 && window.__floorH800(x, z)) || 0) + 1.6;
    const g = window.game;
    g.camera.position.set(x, y, z);
    g.camera.lookAt(cx, y - 0.1, cz);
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
    count: GUITAR_HEX.length,
    clip: 0,
    src: urlOf(clip()),
    title: clip().title,
    next: () => nextClip(true),
    prev: () => prevClip(true),
    select: i => selectClip(i, true),
    setPaused,
    cycleVolume,
    setHoloFx,
    plinthPos: [PX, PZ],
    started: false,
    wanted: want,
    goto,
    holos,
    state: () => holos.map(h => h.state)
  };
  window.__guitarHex = S;
  drawPlinth();
  return S;
}
