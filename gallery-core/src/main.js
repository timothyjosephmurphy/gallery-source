// Adapted from three.js examples/misc_controls_pointerlock.html (MIT, three.js authors)
import * as THREE from 'three';
//#if play
import { SOUP, buildThermos, soupBlob, soupSplatTex, sloshSound, splashSound, thermosPose, FLING_TIME } from './soup.js'; // shared: soup thermos
//#elif orsay bilbao uffizi gugg-ny splat tags
import { SOUP, buildThermos, soupBlob, soupSplatTex, sloshSound, splashSound, thermosPose, FLING_TIME } from './soup.js'; // shared museum weapon: soup thermos
//#endif
import { GRAV, buildGravGun, gravPose, createGravGun } from './gravgun.js';
import { swapToolGLB } from './toolglb.js'; // #199 tool GLBs (CDN)
import { createShopScan } from './shopscan.js'; // #235 prices, print previews; #201 green / red 'Not for sale' // shared: gravity gun (grab / hang / launch paintings)
import { buildRetailScanner } from './retailScanner.js'; // #908 retail scanner viewmodel
import { createScanCard } from './scanCard.js'; // #908 click = info card, right-click = buy
import { installGlitterBlower } from './glitterblower.js'; // tool pack: glitter cannon + leaf blower (slots after the gravity gun)
import { installMove } from './move.js'; // movement add-on: sprint, footsteps, elf-chase tuning (museum-move)
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import CATALOG from './catalog.json';
import { createChaos } from './chaos.js';
import { makeElf, animateElf, elfUniforms, tickElfMaterials } from './elves3d.js';
import { trackSplat, splatLog } from './splatlog.js';
import { smoothStoneCanvas } from './pixels.js';
import { makeHolos } from './holo.js';
import { makeBooks } from './books.js';
//#if play
//#elif orsay
import { buildNave } from './orsay.js';
import { rehang } from './rehang.js';
//#elif bilbao
import { buildBilbao, waveCeiling } from './bilbao.js';
import { rehang } from './rehang.js';
//#elif tags
import { buildTags } from './tags.js'; // #251 tag gallery: hex rooms by tag, Roman-garden pavilion and courtyards
import { createPL876 } from './pl876.js';
import { createED876 } from './ed876.js';
//#elif uffizi
import { buildUffizi } from './uffizi.js'; // Uffizi: Tribuna hub + U of corridors
import { rehang } from './rehang.js';
//#elif gugg-ny splat
import { GG, Ri, Ro, hOf, uOf, rampCands, groundOK, buildGugg, hangGugg } from './gugg.js'; // Guggenheim New York: rotunda + spiral ramp
//#endif
import { lavaTexture, TIER, HIGH, MEDIUM, LOW, nextTier, makeRenderer, PBR, setupEnvironment, exempt, exemptMaterial, makePipeline, setTier, haloMaterial, glowStripMaterial, makeAdaptive } from './look.js';
const GLOWS = []; // Medium's cheap bloom halos (also switched on if High steps down)
import { splatTex, plaqueTex, poolTex, stoneTex, metalTex, woodTex, flagTex, lavaTex } from './pixels.js';

const BASE = import.meta.env.BASE_URL;
const canvas = document.getElementById('c');
const renderer = makeRenderer(canvas); // native resolution, DPR capped per quality tier (see look.js)
const W = innerWidth, H = innerHeight;
const scene = new THREE.Scene();
//#if play
scene.background = new THREE.Color(0x0c0a08);
//#elif orsay
scene.background = new THREE.Color(0xe8e0d2);
//#elif bilbao
scene.background = new THREE.Color(0xc9dbe8); // Bilbao sky
//#elif tags
scene.background = new THREE.Color(0xcfe0ea); // Roman garden sky
//#elif uffizi
scene.background = new THREE.Color(0xcfdde6); // Tuscan sky
//#elif gugg-ny splat
scene.background = new THREE.Color(0xdfe8ee); // Manhattan sky (only seen through the skylight)
//#endif
setupEnvironment(renderer, scene);
//#if play orsay
const camera = new THREE.PerspectiveCamera(70, W / H, 0.05, 100);
//#elif bilbao uffizi gugg-ny splat tags
const camera = new THREE.PerspectiveCamera(70, W / H, 0.05, 600); // far enough for the river view
//#endif
camera.position.set(CATALOG.layout.start.x, 1.6, CATALOG.layout.start.z);
//#if play
camera.lookAt(CATALOG.layout.start.x + Math.sin(CATALOG.layout.start.yaw) * 5, 1.6 + Math.tan(CATALOG.layout.start.pitch || 0) * 5, CATALOG.layout.start.z + Math.cos(CATALOG.layout.start.yaw) * 5); // TJ's start view: travels hall, behind the hologram, facing the mural
//#elif orsay bilbao uffizi gugg-ny splat tags
camera.lookAt(CATALOG.layout.start.x + Math.sin(CATALOG.layout.start.yaw) * 5, 1.6, CATALOG.layout.start.z + Math.cos(CATALOG.layout.start.yaw) * 5);
//#endif
scene.add(camera);
const EYE = 1.6;
// raised dais in the centre with one step around it
const MINI = []; // small one-step daises under the room holograms
//#if play orsay bilbao uffizi tags
const floorH = (x, z) => { if (window.__floorH800) { const h = window.__floorH800(x, z); if (h != null) return h; } /* #800 tags Kinoteka steps (inert elsewhere) */ const dx = Math.abs(x - DAIS.x), dz = Math.abs(z - DAIS.z); if (dx < 1.8 && dz < 1.8) return 0.5; if (dx < 2.4 && dz < 2.4) return 0.25;
//#elif gugg-ny splat
// Guggenheim: the floor is the spiral ramp itself. At any (x, z) there is one candidate height per ramp turn (plus the
// rotunda floor, the galleries and the daises); the player's current floor height (curH) picks the turn, and a step is
// only allowed if it changes height by less than 0.6 m, so parapets, the ramp edge and the turns above/below all block.
let curH = 0;
const groundAt = (x, z) => { const dx = Math.abs(x - DAIS.x), dz = Math.abs(z - DAIS.z); if (dx < 1.8 && dz < 1.8) return 0.5; if (dx < 2.4 && dz < 2.4) return 0.25;
//#endif
  for (const m of MINI) if (Math.abs(x - m.x) < 1.4 && Math.abs(z - m.z) < 1.4) return 0.25; return 0; };
//#if play
scene.add(new THREE.HemisphereLight(0xd0b292, 0x46362a, 0.85));
//#elif orsay bilbao uffizi tags
scene.add(new THREE.HemisphereLight(0xfff4e4, 0xb4a488, 1.7)); // soft daylight
//#elif gugg-ny splat
function floorCands(x, z) { const out = rampCands(x, z); if (groundOK(x, z) || flatWalk(x, z)) out.push(groundAt(x, z)); return out; }
const nearestH = (c, ref) => { let b = null, bd = 1e9; for (const h of c) { const d = Math.abs(h - ref); if (d < bd) { bd = d; b = h; } } return b; };
const floorNear = (x, z, ref) => { const h = nearestH(floorCands(x, z), ref); return h === null ? 0 : h; };
const floorH = (x, z) => floorNear(x, z, curH);
scene.add(new THREE.HemisphereLight(0xfff4e4, 0xb4a488, 1.7)); // soft daylight
//#endif

// ---- world: floor plan from tjm.art/gallery/room (rooms, hallways, doorways), Quake-styled ----
//#if play
//#elif orsay
// ---- Orsay re-plan: the old courtyard opens into a grand nave; the Travels gallery moves 8 m north to make room.
// Every work keeps its wall, order and spacing (whole rooms move, nothing is re-hung). Courtyard windows become doorways.
{ const L0 = CATALOG.layout, DZ = 8, T = L0.rooms.find(r => r.id === 'travels');
  T.minZ += DZ; T.maxZ += DZ; T.openings = T.openings.filter(o => o.wall !== 'W' && o.wall !== 'E');
  CATALOG.paintings.forEach(p => { if (p.room === 'travels') p.z += DZ; });
  (CATALOG.plaques || []).forEach(p => { if (p.room === 'travels') p.z += DZ; });
  (L0.groupSigns || []).forEach(s => { if (Math.abs(s.x) < 12.7 && s.z > 15) s.z += DZ; });
  L0.signs = L0.signs.filter(s => !(Math.abs(s.x) < 13 && s.z > 15));
  L0.hallways = L0.hallways.filter(h => h.minZ < 15);
  L0.rooms.forEach(r => { (r.windows || []).forEach(w => r.openings.push({ wall: w.wall, from: w.from, to: w.to, nave: 1 })); r.windows = []; });
  L0.nave = { minX: -15.225, maxX: 15.225, minZ: 12, maxZ: 15.5 + DZ };
  L0.start = { x: 11, z: 17.75, yaw: -Math.PI / 2 };
  // TJ's feedback: paintings in the main hall too. Shrink the side galleries (rooms stay roughly equal), hang the overflow
  // on the nave walls in wall order, and the Friends Club mural high on the nave's north wall as the centrepiece.
  const anchor = s => { let best = null, bd = 1e9; CATALOG.paintings.forEach(p => { if (Math.abs(Math.atan2(p.ix, p.iz) - s.yaw) > 0.1 && Math.abs(Math.abs(Math.atan2(p.ix, p.iz) - s.yaw) - Math.PI * 2) > 0.1) return; const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < bd) { bd = d; best = p; } }); return best; };
  (L0.groupSigns || []).forEach(s => { s.anchor = anchor(s); });
  /* TJ: mural between the slipgates on the Travels N wall; gates keep their original 17.6 m spacing */
  const T0 = L0.rooms.find(r => r.id === 'travels'); // one Travels doorway closes so the mural gets a full wall
  window.__rehang = rehang(CATALOG, { nave: L0.nave, mural: { room: 'travels', wall: 'N', x: (L0.gate.to + L0.checkout.from) / 2, z: T0.maxZ - 0.035, y: 1.75, ix: 0, iz: -1 }, largest: 28, keepTogether: ['honeybadger-and-cub-with-genesis-block', 'coined-in-watercolor-film-poster', 'warszawska-syrenka'], shrink: [['central', 'S', 2], ['people', 'W', 3], ['archive', 'E', 4]],
    toNave: [], naveDoorsS: [[-7.3125, -5.3125], [5.3125, 7.3125]], naveDoorsN: [[-7.3125, -5.3125], [5.3125, 7.3125]] });
  L0.groupSigns = (L0.groupSigns || []).filter(s => s.anchor && s.anchor.id !== 'friends-club-mural').map(s => { const p = s.anchor; return { ...s, x: p.x + p.ix * 0.02, z: p.z + p.iz * 0.02, y: Math.max(3.2, p.y + p.fh / 2 + 0.35), yaw: Math.atan2(p.ix, p.iz) }; });
  { const seen = new Set(); L0.groupSigns = L0.groupSigns.filter(s => { const k = s.x.toFixed(1) + s.z.toFixed(1); if (seen.has(k)) return false; seen.add(k); return true; }); } }
{ const st = CATALOG.layout.start; camera.position.set(st.x, 1.6, st.z); camera.lookAt(st.x + Math.sin(st.yaw) * 5, 1.6, st.z + Math.cos(st.yaw) * 5); }
//#elif bilbao
// ---- Bilbao re-plan: the old courtyard becomes the ~50 m atrium hub; the Travels gallery moves 16 m north to make room,
// and Gallery 104 (the Fish) opens off Travels' east side.
// Every work keeps its wall, order and spacing (whole rooms move, nothing is re-hung). Courtyard windows become doorways.
{ const L0 = CATALOG.layout, DZ = 16, T = L0.rooms.find(r => r.id === 'travels');
  T.minZ += DZ; T.maxZ += DZ; T.openings = T.openings.filter(o => o.wall !== 'W').map(o => o.wall === 'E' ? { ...o, from: o.from + DZ, to: o.to + DZ, fish: 1 } : o);
  CATALOG.paintings.forEach(p => { if (p.room === 'travels') p.z += DZ; });
  (CATALOG.plaques || []).forEach(p => { if (p.room === 'travels') p.z += DZ; });
  (L0.groupSigns || []).forEach(s => { if (Math.abs(s.x) < 12.7 && s.z > 15) s.z += DZ; });
  L0.signs = L0.signs.filter(s => !(Math.abs(s.x) < 13 && s.z > 15));
  L0.signs.push({ title: 'Gallery 104 · The Fish', x: 10.505, y: 3.15, z: 19.5 + DZ, yaw: Math.PI / 2 });
  L0.hallways = L0.hallways.filter(h => h.minZ < 15 || h.minX > 0).map(h => h.minZ > 15 ? { ...h, minZ: h.minZ + DZ, maxZ: h.maxZ + DZ, minX: 10.625, fish: 1 } : h);
  L0.rooms.forEach(r => { (r.windows || []).forEach(w => r.openings.push({ wall: w.wall, from: w.from, to: w.to, nave: 1 })); r.windows = []; });
  L0.nave = { minX: -15.225, maxX: 15.225, minZ: 12, maxZ: 15.5 + DZ }; // the atrium floor
  L0.fish = { minX: 15.225, maxX: 60, minZ: 33.5, maxZ: 55.5 };
  L0.start = { x: 10, z: 20, yaw: -Math.PI / 2 };
  // TJ's rule from Orsay: paintings in the hub too. Shrink the side galleries (rooms stay roughly equal), hang the overflow
  // on the nave walls in wall order, and the Friends Club mural high on the nave's north wall as the centrepiece.
  const anchor = s => { let best = null, bd = 1e9; CATALOG.paintings.forEach(p => { if (Math.abs(Math.atan2(p.ix, p.iz) - s.yaw) > 0.1 && Math.abs(Math.abs(Math.atan2(p.ix, p.iz) - s.yaw) - Math.PI * 2) > 0.1) return; const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < bd) { bd = d; best = p; } }); return best; };
  (L0.groupSigns || []).forEach(s => { s.anchor = anchor(s); });
  L0.gate.from = 4.8; L0.gate.to = 6.8; L0.checkout.from = -6.8; L0.checkout.to = -4.8;
  const FI = L0.fish;
  { const T0 = L0.rooms.find(r => r.id === 'travels'); T0.openings = T0.openings.filter(o => !(o.wall === 'S' && o.from < 0)); } // one Travels doorway closes so the mural gets a full atrium wall
  window.__rehang = rehang(CATALOG, { nave: L0.nave, mural: { room: 'nave', wall: 'N', x: -4.6, z: L0.nave.maxZ - 0.335, y: 1.95, ix: 0, iz: -1 },
    extraBig: [{ s: [FI.minX + 1.2, FI.minX + 21], mk: x => ({ room: 'fish', wall: 'S', x, z: FI.minZ + 0.035, ix: 0, iz: 1 }) }],
    shrink: [['central', 'S', 2], ['travels', 'W', 2], ['travels', 'E', 2], ['people', 'W', 5], ['archive', 'E', 6]],
    keepTogether: ['honeybadger-and-cub-with-genesis-block', 'coined-in-watercolor-film-poster', 'warszawska-syrenka'],
    toNave: [], naveDoorsS: [[-7.3125, -5.3125], [5.3125, 7.3125]], naveDoorsN: [[5.3125, 7.3125]] });
  L0.groupSigns = (L0.groupSigns || []).filter(s => s.anchor).map(s => { const p = s.anchor; return { ...s, x: p.x + p.ix * 0.02, z: p.z + p.iz * 0.02, y: Math.max(3.2, p.y + p.fh / 2 + 0.35), yaw: Math.atan2(p.ix, p.iz) }; });
  { const seen = new Set(); L0.groupSigns = L0.groupSigns.filter(s => { const k = s.x.toFixed(1) + s.z.toFixed(1); if (seen.has(k)) return false; seen.add(k); return true; }); } }
{ const st = CATALOG.layout.start; camera.position.set(st.x, 1.6, st.z); camera.lookAt(st.x + Math.sin(st.yaw) * 5, 1.6, st.z + Math.cos(st.yaw) * 5); }
//#elif tags
{ const st = CATALOG.layout.start; camera.position.set(st.x, 1.6, st.z); camera.lookAt(st.x + Math.sin(st.yaw) * 5, 1.6, st.z + Math.cos(st.yaw) * 5); }
//#elif uffizi
// ---- Uffizi re-plan: the old courtyard becomes the Tribuna hub; the Travels gallery moves 16 m north, and the U of
// Renaissance corridors (first corridor, Arno corridor, west corridor) opens off Travels' east side.
// Every work keeps its wall, order and spacing (whole rooms move, nothing is re-hung). Courtyard windows become doorways.
{ const L0 = CATALOG.layout, DZ = 16, T = L0.rooms.find(r => r.id === 'travels');
  T.minZ += DZ; T.maxZ += DZ; T.openings = T.openings.filter(o => o.wall !== 'W').map(o => o.wall === 'E' ? { ...o, from: o.from + DZ, to: o.to + DZ, fish: 1 } : o);
  CATALOG.paintings.forEach(p => { if (p.room === 'travels') p.z += DZ; });
  (CATALOG.plaques || []).forEach(p => { if (p.room === 'travels') p.z += DZ; });
  (L0.groupSigns || []).forEach(s => { if (Math.abs(s.x) < 12.7 && s.z > 15) s.z += DZ; });
  L0.signs = L0.signs.filter(s => !(Math.abs(s.x) < 13 && s.z > 15));
  L0.signs.push({ title: 'The Corridors · Arno', x: 10.505, y: 3.15, z: 19.5 + DZ, yaw: Math.PI / 2 });
  L0.hallways = L0.hallways.filter(h => h.minZ < 15 || h.minX > 0).map(h => h.minZ > 15 ? { ...h, minZ: h.minZ + DZ, maxZ: h.maxZ + DZ, minX: 10.625, fish: 1 } : h);
  L0.rooms.forEach(r => { (r.windows || []).forEach(w => r.openings.push({ wall: w.wall, from: w.from, to: w.to, nave: 1 })); r.windows = []; });
  L0.nave = { minX: -15.225, maxX: 15.225, minZ: 12, maxZ: 15.5 + DZ }; // the atrium floor
  L0.corr = [{ minX: 15.225, maxX: 72, minZ: 33, maxZ: 39.5 }, { minX: 72, maxX: 79, minZ: 33, maxZ: 63 }, { minX: 15.225, maxX: 72, minZ: 56.5, maxZ: 63 }];
  L0.fish = L0.corr[0];
  L0.start = { x: 10, z: 20, yaw: -Math.PI / 2 };
  // TJ's rule from Orsay: paintings in the hub too. Shrink the side galleries (rooms stay roughly equal), hang the overflow
  // on the nave walls in wall order, and the Friends Club mural high on the nave's north wall as the centrepiece.
  const anchor = s => { let best = null, bd = 1e9; CATALOG.paintings.forEach(p => { if (Math.abs(Math.atan2(p.ix, p.iz) - s.yaw) > 0.1 && Math.abs(Math.abs(Math.atan2(p.ix, p.iz) - s.yaw) - Math.PI * 2) > 0.1) return; const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < bd) { bd = d; best = p; } }); return best; };
  (L0.groupSigns || []).forEach(s => { s.anchor = anchor(s); });
  L0.gate.from = 4.8; L0.gate.to = 6.8; L0.checkout.from = -6.8; L0.checkout.to = -4.8;
  const FI = L0.fish;
  { const T0 = L0.rooms.find(r => r.id === 'travels'); T0.openings = T0.openings.filter(o => !(o.wall === 'S' && o.from < 0)); } // one Travels doorway closes so the mural gets a full atrium wall
  window.__rehang = rehang(CATALOG, { nave: L0.nave, mural: { room: 'nave', wall: 'N', x: -4.6, z: L0.nave.maxZ - 0.335, y: 1.95, ix: 0, iz: -1 },
    maxBig: 52, spread: true, keepPerWall: 3, // TJ: the largest works hang in the Tribuna and corridors; the rest stay in the side rooms
    extraBig: (([A, B, C]) => [{ s: [A.minX + 1.4, A.maxX - 1.0], mk: x => ({ room: 'fish', wall: 'S', x, z: A.minZ + 0.035, ix: 0, iz: 1 }) },
      { s: [A.minX + 1.4, A.maxX - 0.8], mk: x => ({ room: 'fish', wall: 'N', x, z: A.maxZ - 0.035, ix: 0, iz: -1 }) },
      { s: [A.maxZ + 0.8, C.minZ - 0.8], mk: z => ({ room: 'fish', wall: 'W', x: B.minX + 0.035, z, ix: 1, iz: 0 }) },
      { s: [C.minX + 1.4, C.maxX - 0.8], mk: x => ({ room: 'fish', wall: 'S', x, z: C.minZ + 0.035, ix: 0, iz: 1 }) }])(L0.corr),
    shrink: [['central', 'S', 2], ['travels', 'W', 2], ['travels', 'E', 2], ['people', 'W', 5], ['archive', 'E', 6]],
    keepTogether: ['honeybadger-and-cub-with-genesis-block', 'coined-in-watercolor-film-poster', 'warszawska-syrenka'],
    toNave: [], naveDoorsS: [[-7.3125, -5.3125], [5.3125, 7.3125]], naveDoorsN: [[5.3125, 7.3125]] });
  L0.groupSigns = (L0.groupSigns || []).filter(s => s.anchor).map(s => { const p = s.anchor; return { ...s, x: p.x + p.ix * 0.02, z: p.z + p.iz * 0.02, y: Math.max(3.2, p.y + p.fh / 2 + 0.35), yaw: Math.atan2(p.ix, p.iz) }; });
  { const seen = new Set(); L0.groupSigns = L0.groupSigns.filter(s => { const k = s.x.toFixed(1) + s.z.toFixed(1); if (seen.has(k)) return false; seen.add(k); return true; }); } }
{ const st = CATALOG.layout.start; camera.position.set(st.x, 1.6, st.z); camera.lookAt(st.x + Math.sin(st.yaw) * 5, 1.6, st.z + Math.cos(st.yaw) * 5); }
//#elif gugg-ny
// ---- Guggenheim New York plan: the rotunda (src/gugg.js) at the origin; side galleries off its floor ----
{ const L0 = CATALOG.layout;
  // three side galleries off the rotunda floor (Thannhauser west, Tower north, Annex beyond the Tower), reached by
  // tunnels under the first ramp turn where it is high enough to pass beneath
  L0.rooms = [
    { id: 'thannhauser', title: 'Thannhauser Gallery', minX: -30, maxX: -16.4, minZ: -7, maxZ: 7, openings: [{ wall: 'E', from: -1.2, to: 1.2 }], windows: [] },
    { id: 'tower', title: 'Tower Gallery', minX: -7, maxX: 7, minZ: -30, maxZ: -16.4, openings: [{ wall: 'N', from: -1.2, to: 1.2 } /* N = maxZ (-16.4), the side facing the rotunda: was 'S', a doorway to nowhere in the far wall */, { wall: 'W', from: -22.2, to: -19.8 }], windows: [] },
    { id: 'annex', title: 'Annex Gallery', minX: -26, maxX: -12, minZ: -28, maxZ: -14, openings: [{ wall: 'E', from: -22.2, to: -19.8 }], windows: [] }];
  L0.hallways = [{ minX: -16.4, maxX: -10.38, minZ: -1.2, maxZ: 1.2 }, { minX: -1.2, maxX: 1.2, minZ: -16.4, maxZ: -10.38, zrun: 1 }, { minX: -12, maxX: -7, minZ: -22.2, maxZ: -19.8 }];
  const sgn = (t, a, y) => ({ title: t, x: (Ri(3.2) - 0.06) * Math.cos(a), y, z: (Ri(3.2) - 0.06) * Math.sin(a), yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) });
  L0.signs = [sgn('Thannhauser Gallery', Math.PI, 3.05), { ...sgn('Tower Gallery · Annex', Math.PI * 1.5, 3.25), x: 0, z: -(Ri(4.4) - 0.06), yaw: 0 },
    { title: 'Annex Gallery', x: -7.0 + 0.32, y: 3.1, z: -21, yaw: Math.PI / 2 }, { title: 'Thannhauser Gallery', x: -16.4 - 0.02, y: 3.1, z: 0, yaw: -Math.PI / 2 },
    { title: 'Tower Gallery', x: 0, y: 3.1, z: -16.4 - 0.02, yaw: Math.PI }];
  L0.groupSigns = []; L0.nave = { minX: -2, maxX: 2, minZ: -2, maxZ: 2 };
  L0.gate = { room: 'annex', wall: 'W', from: -22, to: -20 }; L0.checkout = { room: 'thannhauser', wall: 'W', from: -1, to: 1 };
  L0.start = { x: -5.5, z: -1.5, yaw: Math.PI / 2 + 0.12 };
  window.__rehang = hangGugg(CATALOG, { rooms: L0.rooms, gates: [L0.gate, L0.checkout] }); }
{ const st = CATALOG.layout.start; camera.position.set(st.x, 1.6, st.z); camera.lookAt(st.x + Math.sin(st.yaw) * 5, 1.6, st.z + Math.cos(st.yaw) * 5); }
//#elif splat
// ---- splat room (#174): a Gaussian-splat scan of TJ's studio (src/gugg.js stands in for the rotunda module) ----
{ const L0 = CATALOG.layout; // one unreachable vault far below the horizon holds the realm + checkout gates (the studio is too small for them)
  L0.rooms = [{ id: 'vault', title: 'Vault', minX: 400, maxX: 406, minZ: 400, maxZ: 406, openings: [], windows: [] }]; L0.hallways = [];
  L0.signs = []; L0.groupSigns = []; L0.nave = { minX: -1, maxX: 1, minZ: -3, maxZ: -1 };
  L0.gate = { room: 'vault', wall: 'W', from: 400.5, to: 402.5 }; L0.checkout = { room: 'vault', wall: 'E', from: 403, to: 405 };
  /* L0.start comes from the splat catalog.json */ window.__rehang = hangGugg(CATALOG, { rooms: L0.rooms }); }
{ const st = CATALOG.layout.start; camera.position.set(st.x, 1.6, st.z); camera.lookAt(st.x + Math.sin(st.yaw) * 5, 1.6, st.z + Math.cos(st.yaw) * 5); }
//#endif
CATALOG.paintings.forEach(d => { if (!d.slug) d.slug = d.id; }); // product slug = catalog id (cart hand-off, art-hi paths)
const L = CATALOG.layout, RH = L.hall.height, DOOR_H = L.hall.doorHeight, WT = 0.3;
const MAT = {
  stone: (rx, ry) => PBR.stone(rx, ry), // calm PBR stone (Poly Haven medieval_blocks_03), ~2 m per tile
  metal: (rx, ry) => PBR.metal(rx, ry), // rusted iron trim (Poly Haven rust_coarse_01)
  wood: (rx, ry) => new THREE.MeshStandardMaterial({ map: woodTex(Math.max(1, rx), Math.max(1, ry)), roughness: 0.85, metalness: 0 }),
};
function box(w, h, d, mat, x, y, z, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const LAVA = lavaTexture(10, 0.35); const lavaMat = new THREE.MeshBasicMaterial({ map: LAVA, color: new THREE.Color(2.6, 2.2, 2.0) }); // HDR: blooms
const ceilings = [], pillars = [], torchSpots = [], windowSpots = [], pitLights = [];
const ROOMS = L.rooms, HALLS = L.hallways;
//#if play
function pillar(x, z) { pillars.push([x, z]); box(0.7, RH, 0.7, MAT.stone(0.7, RH / 2), x, RH / 2, z); box(0.9, 0.3, 0.9, MAT.metal(1, 0.3), x, 0.15, z); box(0.9, 0.3, 0.9, MAT.metal(1, 0.3), x, RH - 0.15, z); }
//#elif orsay bilbao uffizi gugg-ny splat tags
function pillar(x, z) { pillars.push([x, z]); box(0.6, RH, 0.6, MAT.stone(0.6, RH / 2), x, RH / 2, z); box(0.76, 0.22, 0.76, MAT.metal(1, 0.3), x, 0.11, z); box(0.8, 0.26, 0.8, MAT.metal(1, 0.3), x, RH - 0.13, z); } // limestone pilaster, plain base and capital
//#endif
// a wall along one side of a room, cut by doorway openings
function wall(room, side) {
  const horiz = side === 'N' || side === 'S';
  const c = side === 'N' ? room.maxZ : side === 'S' ? room.minZ : side === 'W' ? room.minX : room.maxX;
  const a0 = horiz ? room.minX : room.minZ, a1 = horiz ? room.maxX : room.maxZ;
  const inward = side === 'N' ? [0, -1] : side === 'S' ? [0, 1] : side === 'W' ? [1, 0] : [-1, 0];
  const ops = room.openings.filter(o => o.wall === side).sort((p, q) => p.from - q.from);
  const cuts = [...ops.map(o => ({ ...o, door: 1 })), ...(room.windows || []).filter(w => w.wall === side)].sort((p, q) => p.from - q.from);
  const segs = []; let cur = a0;
  cuts.forEach(o => { segs.push([cur, o.from, 0, RH]); if (o.door) segs.push([o.from, o.to, DOOR_H, RH]); else { segs.push([o.from, o.to, 0, o.sill]); segs.push([o.from, o.to, o.head, RH]); windowSpots.push({ side, c, inward, from: o.from, to: o.to, sill: o.sill, head: o.head }); } cur = o.to; });
  segs.push([cur, a1, 0, RH]);
  const off = WT / 2;
  segs.forEach(([s0, s1, y0, y1]) => {
    const len = s1 - s0; if (len < 0.01) return; const mid = (s0 + s1) / 2, hh = y1 - y0;
    const mat = y0 > 0 ? MAT.metal(len / 2, hh / 2) : MAT.stone(len / 2, hh / 2);
    if (horiz) box(len, hh, WT, mat, mid, y0 + hh / 2, c - inward[1] * off); else box(WT, hh, len, mat, c - inward[0] * off, y0 + hh / 2, mid);
//#if play
    if (y0 === 0) { // lava channel + metal lip along the foot of solid wall
//#elif orsay bilbao uffizi gugg-ny splat tags
    if (false) { // (Orsay: no lava channel) + metal lip along the foot of solid wall
//#endif
      const lv = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.2), lavaMat); lv.rotation.x = -Math.PI / 2;
      if (horiz) lv.position.set(mid, 0.015, c + inward[1] * 0.12); else { lv.rotation.z = Math.PI / 2; lv.position.set(c + inward[0] * 0.12, 0.015, mid); }
      scene.add(lv);
      const gs = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.45), glowStripMaterial(0xff6a1a, 0.22)); // heat glow rising off the lava
      if (horiz) gs.position.set(mid, 0.24, c + inward[1] * 0.03); else { gs.rotation.y = Math.PI / 2; gs.position.set(c + inward[0] * 0.03, 0.24, mid); }
      gs.visible = MEDIUM; gs.renderOrder = 3; scene.add(gs); GLOWS.push(gs);
    }
  });
  ops.forEach(o => { // pillars + torches flanking every doorway
    for (const e of [o.from - 0.35, o.to + 0.35]) {
      const [px, pz] = horiz ? [e, c + inward[1] * 0.35] : [c + inward[0] * 0.35, e];
      pillar(px, pz); torchSpots.push([px + inward[0] * 0.45, 2.9, pz + inward[1] * 0.45]);
    }
  });
}
ROOMS.forEach(r => {
  const w = r.maxX - r.minX, d = r.maxZ - r.minZ, cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), PBR.floor(w / 2.5, d / 2.5)); fl.receiveShadow = true; fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0, cz); scene.add(fl);
//#if play orsay
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(w, d), PBR.ceiling(w / 2, d / 2)); ce.rotation.x = Math.PI / 2; ce.position.set(cx, RH, cz); scene.add(ce); ceilings.push(ce);
//#elif bilbao
  let ce; if (r.id === 'people' || r.id === 'archive') ce = waveCeiling(r, RH, new THREE.MeshStandardMaterial({ color: 0xf6f4f0, roughness: 0.95, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.18 })); // irregular, billowing
  else { ce = new THREE.Mesh(new THREE.PlaneGeometry(w, d), PBR.ceiling(w / 2, d / 2)); ce.rotation.x = Math.PI / 2; ce.position.set(cx, RH, cz); } scene.add(ce); ceilings.push(ce);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.6, d + 0.6), new THREE.MeshStandardMaterial({ color: r.id === 'people' || r.id === 'archive' ? 0xb7babe : 0xd9d3c6, roughness: 0.6, metalness: r.id === 'people' || r.id === 'archive' ? 0.5 : 0 })); roof.rotation.x = -Math.PI / 2; roof.position.set(cx, RH + (r.id === 'people' || r.id === 'archive' ? 2.8 : 0.05), cz); scene.add(roof); // titanium / stone roofs seen from the catwalks
//#elif uffizi gugg-ny splat tags
  let ce; if (false) ce = (r, RH, new THREE.MeshStandardMaterial({ color: 0xf6f4f0, roughness: 0.95, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.18 })); // irregular, billowing
  else { ce = new THREE.Mesh(new THREE.PlaneGeometry(w, d), PBR.ceiling(w / 2, d / 2)); ce.rotation.x = Math.PI / 2; ce.position.set(cx, RH, cz); } scene.add(ce); ceilings.push(ce);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.6, d + 0.6), new THREE.MeshStandardMaterial({ color: r.id === 'people' || r.id === 'archive' ? 0xb7babe : 0xd9d3c6, roughness: 0.6, metalness: r.id === 'people' || r.id === 'archive' ? 0.5 : 0 })); roof.rotation.x = -Math.PI / 2; roof.position.set(cx, RH + (r.id === 'people' || r.id === 'archive' ? 2.8 : 0.05), cz); scene.add(roof); // titanium / stone roofs seen from the catwalks
//#endif
  ['N', 'S', 'W', 'E'].forEach(s => wall(r, s));
  for (const [x, z] of [[r.minX + 0.35, r.minZ + 0.35], [r.maxX - 0.35, r.minZ + 0.35], [r.minX + 0.35, r.maxZ - 0.35], [r.maxX - 0.35, r.maxZ - 0.35]]) pillar(x, z);
//#if play
  const beamMat = MAT.wood(Math.max(w, d) / 2, 1), long = w > d;
  for (let k = 3; k < (long ? w : d) - 1; k += 4) { if (long) box(0.4, 0.45, d, beamMat, r.minX + k, RH - 0.3, cz); else box(w, 0.45, 0.4, beamMat, cx, RH - 0.3, r.minZ + k); }
//#elif orsay bilbao uffizi gugg-ny splat tags
//#endif
  torchSpots.push([cx, RH - 0.9, cz]);
});
HALLS.forEach(h => {
  const w = h.maxX - h.minX, d = h.maxZ - h.minZ, cx = (h.minX + h.maxX) / 2, cz = (h.minZ + h.maxZ) / 2;
//#if play
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), MAT.metal(w, d)); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.005, cz); scene.add(fl);
//#elif orsay bilbao uffizi tags
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), PBR.floor(w / 2.5, d / 2.5)); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.005, cz); scene.add(fl);
//#elif gugg-ny splat
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), PBR.floor(w / 2.5, d / 2.5)); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.005, cz); scene.add(fl);
  if (h.zrun) { const ce = box(w + 2 * WT, 0.2, d, MAT.metal(w, d), cx, DOOR_H + 0.1, cz); ceilings.push(ce);
    box(WT, DOOR_H, d, MAT.stone(d / 2, 1.4), h.minX - WT / 2, DOOR_H / 2, cz); box(WT, DOOR_H, d, MAT.stone(d / 2, 1.4), h.maxX + WT / 2, DOOR_H / 2, cz); return; }
//#endif
  const ce = box(w, 0.2, d + 2 * WT, MAT.metal(w, d), cx, DOOR_H + 0.1, cz); ceilings.push(ce);
  box(w, DOOR_H, WT, MAT.stone(w / 2, 1.4), cx, DOOR_H / 2, h.minZ - WT / 2); box(w, DOOR_H, WT, MAT.stone(w / 2, 1.4), cx, DOOR_H / 2, h.maxZ + WT / 2);
});
//#if play
// courtyard from the original room, re-imagined as a glowing lava pit seen through the windows
const CY = L.courtyard, PIT = { minX: ROOMS.reduce((m, r) => Math.min(m, r.maxX), 1e9) < 0 ? -15.225 : CY.minX, maxX: 0, minZ: CY.minZ, maxZ: CY.maxZ };
PIT.minX = Math.min(...ROOMS.filter(r => r.maxX < CY.minX + 0.01).map(r => r.maxX), CY.minX); PIT.maxX = Math.max(...ROOMS.filter(r => r.minX > CY.maxX - 0.01).map(r => r.minX), CY.maxX);
const pitTex = lavaTexture(); pitTex.repeat.set((PIT.maxX - PIT.minX) / 1.5, (PIT.maxZ - PIT.minZ) / 1.5);
const pitMat = new THREE.MeshBasicMaterial({ map: pitTex, color: new THREE.Color(2.4, 2.0, 1.8) });
const pitTex2 = lavaTexture(); pitTex2.repeat.set((PIT.maxX - PIT.minX) / 4, (PIT.maxZ - PIT.minZ) / 4);
const pitMat2 = new THREE.MeshBasicMaterial({ map: pitTex2, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
{ const w = PIT.maxX - PIT.minX, d = PIT.maxZ - PIT.minZ, cx = (PIT.minX + PIT.maxX) / 2, cz = (PIT.minZ + PIT.maxZ) / 2;
  const lv = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pitMat); lv.rotation.x = -Math.PI / 2; lv.position.set(cx, -0.25, cz); scene.add(lv);
  const lv2 = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pitMat2); lv2.rotation.x = -Math.PI / 2; lv2.position.set(cx, -0.23, cz); scene.add(lv2);
  // rough basalt rim stepping down to the lava
  box(w, 0.3, 0.12, MAT.metal(w / 2, 0.2), cx, -0.1, PIT.minZ + 0.06); box(w, 0.3, 0.12, MAT.metal(w / 2, 0.2), cx, -0.1, PIT.maxZ - 0.06);
  // orange glow: a few unshadowed lights in the pit spill through the windows onto floors and frames
  (HIGH ? [-0.33, 0, 0.33] : [0]).forEach(f => { const pl = new THREE.PointLight(0xff5a10, HIGH ? 22 : 12, HIGH ? 10 : 4.5, 2); pl.position.set(cx + f * w, 0.9, cz);
    if (HIGH) { pl.castShadow = true; pl.shadow.mapSize.set(512, 512); pl.shadow.bias = -0.004; pl.shadow.radius = 3; pl.shadow.camera.far = 10; pl.shadow.autoUpdate = false; pl.shadow.needsUpdate = true; } // static: glow only through the windows
    scene.add(pl); pitLights.push(pl); });
  // sooty smoke above the pit so the open sky reads as a cavern
  const smoke = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0x1a0d06 })); smoke.rotation.x = Math.PI / 2; smoke.position.set(cx, RH + 1.5, cz); scene.add(smoke);
}
//#elif orsay
// ---- the nave (where the courtyard was): glass-and-iron barrel vault, terraces, the gilded clock ----
const PIT = L.nave; // the slipgate still drops you from high above this floor
const pitTex = { offset: { set() {} } }, pitTex2 = pitTex;
const NAVE = buildNave(scene, { N: L.nave, RH, MAT: { ...MAT, floor: PBR.floor }, box, LOW, pillars, cornerSpans: [[L.nave.minX, -12.625], [12.625, L.nave.maxX]], cornerSpansN: [[L.nave.minX, ROOMS.find(r => r.id === 'travels').minX], [ROOMS.find(r => r.id === 'travels').maxX, L.nave.maxX]] });
// nave-side signs over each gallery doorway
const NAVE_SIGNS = [];
ROOMS.forEach(r => r.openings.filter(o => o.nave).forEach(o => { const c = o.wall === 'N' ? r.maxZ : o.wall === 'S' ? r.minZ : o.wall === 'W' ? r.minX : r.maxX;
  const out = o.wall === 'N' ? [0, 1] : o.wall === 'S' ? [0, -1] : o.wall === 'W' ? [-1, 0] : [1, 0], a = (o.from + o.to) / 2, horiz = o.wall === 'N' || o.wall === 'S';
  NAVE_SIGNS.push({ title: r.title || r.name || r.id, x: horiz ? a : c + out[0] * (WT + 0.03), z: horiz ? c + out[1] * (WT + 0.03) : a, yaw: Math.atan2(out[0], out[1]) }); }));
//#elif bilbao
// ---- the nave (where the courtyard was): glass-and-iron barrel vault, terraces, the gilded clock ----
const PIT = L.nave; // the slipgate still drops you from high above this floor
const pitTex = { offset: { set() {} } }, pitTex2 = pitTex;
const NAVE = (() => { const A = L.nave, T = ROOMS.find(r => r.id === 'travels'), z1 = A.maxZ;
  const baseWalls = [[(A.minX - 12.625) / 2, A.minZ + 0.15, 12.625 + A.minX < 0 ? 15.225 - 12.625 : 0, 0.3], [(A.maxX + 12.625) / 2, A.minZ + 0.15, 15.225 - 12.625, 0.3],
    [(A.minX + T.minX) / 2, z1 - 0.15, T.minX - A.minX, 0.3], [(A.maxX + T.maxX) / 2, z1 - 0.15, A.maxX - T.maxX, 0.3],
    [A.minX + 0.15, (23.5 + z1) / 2, 0.3, z1 - 23.5], [A.maxX - 0.15, (23.5 + z1) / 2, 0.3, z1 - 23.5]];
  const F = L.fish, hall = HALLS.find(h => h.fish);
  const r = buildBilbao(scene, { A, F, RH, MAT: { ...MAT, floor: PBR.floor, ceiling: PBR.ceiling }, box, LOW, pillars, baseWalls, liftSpots: [[A.minX + 1.9, z1 - 6], [A.minX + 1.9, z1 - 2.6]], stairSpot: [A.maxX - 3.2, z1 - 4],
    fishWestWall: [[F.minZ, hall.minZ], [hall.maxZ, F.maxZ]] });
  r.apex = r.TOP; return r; })();
// nave-side signs over each gallery doorway
const NAVE_SIGNS = [];
ROOMS.forEach(r => r.openings.filter(o => o.nave).forEach(o => { const c = o.wall === 'N' ? r.maxZ : o.wall === 'S' ? r.minZ : o.wall === 'W' ? r.minX : r.maxX;
  const out = o.wall === 'N' ? [0, 1] : o.wall === 'S' ? [0, -1] : o.wall === 'W' ? [-1, 0] : [1, 0], a = (o.from + o.to) / 2, horiz = o.wall === 'N' || o.wall === 'S';
  NAVE_SIGNS.push({ title: r.title || r.name || r.id, x: horiz ? a : c + out[0] * (WT + 0.03), z: horiz ? c + out[1] * (WT + 0.03) : a, yaw: Math.atan2(out[0], out[1]) }); }));
//#elif tags
// ---- #251 tag gallery: the whole site (src/tags.js); nothing here is a rectangular room
const TAGS = buildTags(scene, { CATALOG, LOW, MEDIUM });
const PIT = TAGS.PIT, NAVE = TAGS.NAVE, NAVE_SIGNS = TAGS.NAVE_SIGNS;
const pitTex = { offset: { set() {} } }, pitTex2 = pitTex;
//#elif uffizi
// ---- the nave (where the courtyard was): glass-and-iron barrel vault, terraces, the gilded clock ----
const PIT = L.nave; // the slipgate still drops you from high above this floor
const pitTex = { offset: { set() {} } }, pitTex2 = pitTex;
const NAVE = (() => { const A = L.nave, T = ROOMS.find(r => r.id === 'travels'), z1 = A.maxZ;
  const baseWalls = [[(A.minX - 12.625) / 2, A.minZ + 0.15, 12.625 + A.minX < 0 ? 15.225 - 12.625 : 0, 0.3], [(A.maxX + 12.625) / 2, A.minZ + 0.15, 15.225 - 12.625, 0.3],
    [(A.minX + T.minX) / 2, z1 - 0.15, T.minX - A.minX, 0.3], [(A.maxX + T.maxX) / 2, z1 - 0.15, A.maxX - T.maxX, 0.3],
    [A.minX + 0.15, (23.5 + z1) / 2, 0.3, z1 - 23.5], [A.maxX - 0.15, (23.5 + z1) / 2, 0.3, z1 - 23.5]];
  const F = L.fish, hall = HALLS.find(h => h.fish);
  for (const q of baseWalls) box(q[2], RH, q[3], MAT.stone(Math.max(q[2], q[3]) / 2, RH / 2), q[0], RH / 2, q[1]);
  const cuts = (rid, w, lo, hi) => (ROOMS.find(q => q.id === rid).openings || []).filter(o => o.wall === w && o.to > lo && o.from < hi).map(o => [o.from, o.to]);
  const naveCuts = { S: cuts('central', 'N', A.minX, A.maxX), N: cuts('travels', 'S', A.minX, A.maxX), W: cuts('people', 'E', A.minZ, A.maxZ), E: cuts('archive', 'W', A.minZ, A.maxZ) };
  const r = buildUffizi(scene, { A, C: L.corr, RH, CH: 6.5, box, LOW, pillars, HALLS, hall, naveCuts, MAT: { ...MAT, floor: PBR.floor, ceiling: PBR.ceiling } });
  r.apex = r.TOP; return r; })();
// nave-side signs over each gallery doorway
const NAVE_SIGNS = [];
ROOMS.forEach(r => r.openings.filter(o => o.nave).forEach(o => { const c = o.wall === 'N' ? r.maxZ : o.wall === 'S' ? r.minZ : o.wall === 'W' ? r.minX : r.maxX;
  const out = o.wall === 'N' ? [0, 1] : o.wall === 'S' ? [0, -1] : o.wall === 'W' ? [-1, 0] : [1, 0], a = (o.from + o.to) / 2, horiz = o.wall === 'N' || o.wall === 'S';
  NAVE_SIGNS.push({ title: r.title || r.name || r.id, x: horiz ? a : c + out[0] * (WT + 0.03), z: horiz ? c + out[1] * (WT + 0.03) : a, yaw: Math.atan2(out[0], out[1]) }); }));
//#elif gugg-ny splat
// ---- the rotunda: spiral ramp, parapets, bays, skylight dome, pool, glass lift (src/gugg.js) ----
const PIT = L.nave; // the slipgate drops you from the skylight down the rotunda
const pitTex = { offset: { set() {} } }, pitTex2 = pitTex;
const ROT = { id: 'central', title: 'The Rotunda', minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
const NAVE = buildGugg(scene, { box, LOW, MAT: { ...MAT, floor: PBR.floor, ceiling: PBR.ceiling }, pillars, DOOR_H });
// nave-side signs over each gallery doorway
const NAVE_SIGNS = [];
ROOMS.forEach(r => r.openings.filter(o => o.nave).forEach(o => { const c = o.wall === 'N' ? r.maxZ : o.wall === 'S' ? r.minZ : o.wall === 'W' ? r.minX : r.maxX;
  const out = o.wall === 'N' ? [0, 1] : o.wall === 'S' ? [0, -1] : o.wall === 'W' ? [-1, 0] : [1, 0], a = (o.from + o.to) / 2, horiz = o.wall === 'N' || o.wall === 'S';
  NAVE_SIGNS.push({ title: r.title || r.name || r.id, x: horiz ? a : c + out[0] * (WT + 0.03), z: horiz ? c + out[1] * (WT + 0.03) : a, yaw: Math.atan2(out[0], out[1]) }); }));
//#endif
// window frames + glowing sill
windowSpots.forEach(wd => {
  const horiz = wd.side === 'N' || wd.side === 'S', mid = (wd.from + wd.to) / 2, len = wd.to - wd.from;
  const at = (a, y, out) => horiz ? [a, y, wd.c - wd.inward[1] * out] : [wd.c - wd.inward[0] * out, y, a];
  const sill = horiz ? box(len + 0.2, 0.08, WT + 0.16, MAT.metal(1, 0.2), ...at(mid, wd.sill, WT / 2)) : box(WT + 0.16, 0.08, len + 0.2, MAT.metal(1, 0.2), ...at(mid, wd.sill, WT / 2));
  for (const e of [wd.from, wd.to]) box(horiz ? 0.08 : WT, wd.head - wd.sill, horiz ? WT : 0.08, MAT.metal(0.2, 1), ...at(e, (wd.sill + wd.head) / 2, WT / 2));
  box(horiz ? 0.05 : WT * 0.6, wd.head - wd.sill, horiz ? WT * 0.6 : 0.05, MAT.metal(0.1, 1), ...at(mid, (wd.sill + wd.head) / 2, WT / 2)); // iron mullion
});
// ---- slipgate (Quake-style teleporter) on a wall kept free of art: drops you over the lava courtyard ----
//#if tags
const GATE = TAGS.GATE;
//#elif play orsay bilbao uffizi gugg-ny splat
const GATE = (() => { const g = L.gate, r = ROOMS.find(q => q.id === g.room), a = (g.from + g.to) / 2;
  const horiz = g.wall === 'N' || g.wall === 'S', c = g.wall === 'N' ? r.maxZ : g.wall === 'S' ? r.minZ : g.wall === 'W' ? r.minX : r.maxX;
  const n = g.wall === 'N' ? [0, -1] : g.wall === 'S' ? [0, 1] : g.wall === 'W' ? [1, 0] : [-1, 0];
  return { pos: horiz ? new THREE.Vector3(a, 0, c) : new THREE.Vector3(c, 0, a), n: new THREE.Vector3(n[0], 0, n[1]), w: 1.5, h: 2.6 }; })();
//#endif
const gateMat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color(.18, .05, .45) }, uB: { value: new THREE.Color(.35, .55, 1.) }, uC: { value: new THREE.Color(.6, .4, 1.) }, uGlow: { value: HIGH ? 1.25 : 1.4 }, uSat: { value: HIGH ? 2.2 : 1.0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform float uTime, uGlow, uSat; uniform vec3 uA, uB, uC;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 p = vec2((vUv.x - .5) * 1.5, vUv.y * 2.6);            // metres in the arch
      float r = .75; if (p.y > 2.6 - r && length(p - vec2(0., 2.6 - r)) > r) discard;   // round top
      vec2 q = p - vec2(0., 1.25); float a = atan(q.y, q.x), d = length(q);
      float sw = a + 2.5 / (d + .35) + uTime * 1.6;                 // swirl
      float v = n(vec2(cos(sw), sin(sw)) * (2. + d * 3.) + uTime * .7) * .6 + n(p * 9. + uTime * 3.) * .4;
      float stat = h(floor(p * 60.) + floor(uTime * 24.));          // TV static
      float fl = .85 + .15 * sin(uTime * 37.) * sin(uTime * 13.);   // flicker
      vec3 col = mix(uA, uB, v) + uC * pow(v, 4.) * 1.5;
      col = mix(col, vec3(stat), .18) * fl;
      float edge = smoothstep(.0, .12, min(min(p.x + .75, .75 - p.x), p.y));
      col = max(mix(vec3(dot(col, vec3(.2126, .7152, .0722))), col, uSat), 0.); // pre-saturate so AgX keeps the hue
      gl_FragColor = vec4(col * uGlow, .92 * edge + .08); }` });
{ const g = new THREE.Group(); g.position.copy(GATE.pos).addScaledVector(GATE.n, 0.04); g.rotation.y = Math.atan2(GATE.n.x, GATE.n.z); scene.add(g);
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(GATE.w, GATE.h), gateMat); pm.position.y = GATE.h / 2; g.add(pm); GATE.mesh = pm;
  const sm = MAT.metal(0.3, 1.4);
  box(0.3, GATE.h + 0.3, 0.3, sm, -GATE.w / 2 - 0.15, (GATE.h + 0.3) / 2, 0.1, g); box(0.3, GATE.h + 0.3, 0.3, sm, GATE.w / 2 + 0.15, (GATE.h + 0.3) / 2, 0.1, g);
  box(GATE.w + 0.9, 0.35, 0.36, sm, 0, GATE.h + 0.3, 0.1, g); box(GATE.w + 0.9, 0.12, 0.8, MAT.metal(1, 0.3), 0, 0.06, 0.3, g); // lintel + step
  const gl = new THREE.PointLight(0x7a5cff, 14, 7, 2); gl.position.set(0, 1.4, 0.8); g.add(gl); GATE.light = gl;
  { const h = new THREE.Sprite(haloMaterial(0x7a5cff, 0.5)); h.scale.set(3.6, 3.8, 1); h.position.set(0, 1.4, 0.35); h.visible = MEDIUM; g.add(h); GLOWS.push(h); }
  // HYPERSPACE REALM sign: glowing neon violet/cyan (the Checkout gate's sign is gold), above the lintel, readable from across the room
  const c = document.createElement('canvas'); c.width = 1024; c.height = 224; const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, 0, 224); bg.addColorStop(0, '#1a0830'); bg.addColorStop(1, '#0a0418'); x.fillStyle = bg; x.fillRect(0, 0, 1024, 224);
  x.shadowColor = '#3ef0ff'; x.shadowBlur = 18; x.strokeStyle = '#7ef6ff'; x.lineWidth = 6; x.strokeRect(10, 10, 1004, 204);
  x.shadowBlur = 0; x.strokeStyle = 'rgba(200,120,255,.6)'; x.lineWidth = 2; x.strokeRect(22, 22, 980, 180);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 104px Impact, Arial Black, sans-serif';
  x.shadowColor = '#ff4fd8'; x.shadowBlur = 30; x.fillStyle = '#ff9cf0'; x.fillText('HYPERSPACE REALM', 512, 96, 930);
  x.shadowBlur = 8; x.fillStyle = '#fff4ff'; x.fillText('HYPERSPACE REALM', 512, 96, 930);
  x.shadowColor = '#3ef0ff'; x.shadowBlur = 12; x.fillStyle = '#9ef8ff'; x.font = '700 34px Impact, Arial Black, sans-serif'; x.fillText('▼  STEP THROUGH THE SLIPGATE  ▼', 512, 178, 900);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.57), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); sign.position.set(0, GATE.h + 0.98, 0.3); sign.name = 'hyperspaceSign'; g.add(sign); exempt(sign); GATE.sign = sign;
  { const h = new THREE.Sprite(haloMaterial(0xc060ff, 0.35)); h.scale.set(3.6, 1.3, 1); h.position.set(0, GATE.h + 0.98, 0.26); h.visible = MEDIUM; g.add(h); GLOWS.push(h); } }
// ---- checkout slipgate (gold/green): walk through to the real tjm.art cart with your in-game picks ----
//#if tags
const CHK = TAGS.CHK;
//#elif play orsay bilbao uffizi gugg-ny splat
const CHK = (() => { const g = L.checkout, r = ROOMS.find(q => q.id === g.room), a = (g.from + g.to) / 2;
  const horiz = g.wall === 'N' || g.wall === 'S', c = g.wall === 'N' ? r.maxZ : g.wall === 'S' ? r.minZ : g.wall === 'W' ? r.minX : r.maxX;
  const n = g.wall === 'N' ? [0, -1] : g.wall === 'S' ? [0, 1] : g.wall === 'W' ? [1, 0] : [-1, 0];
  return { pos: horiz ? new THREE.Vector3(a, 0, c) : new THREE.Vector3(c, 0, a), n: new THREE.Vector3(n[0], 0, n[1]), w: 1.5, h: 2.6 }; })();
//#endif
const chkMat = gateMat.clone(); chkMat.uniforms.uA.value = new THREE.Color(.05, .22, .06); chkMat.uniforms.uB.value = new THREE.Color(1., .78, .2); chkMat.uniforms.uC.value = new THREE.Color(.6, 1., .4);
if (!CHK.bubble) { const g = new THREE.Group(); g.position.copy(CHK.pos).addScaledVector(CHK.n, 0.04); g.rotation.y = Math.atan2(CHK.n.x, CHK.n.z); scene.add(g);
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(CHK.w, CHK.h), chkMat); pm.position.y = CHK.h / 2; g.add(pm);
  const sm = new THREE.MeshStandardMaterial({ color: 0x8a6a22, metalness: 0.9, roughness: 0.35 });
  box(0.3, CHK.h + 0.3, 0.3, sm, -CHK.w / 2 - 0.15, (CHK.h + 0.3) / 2, 0.1, g); box(0.3, CHK.h + 0.3, 0.3, sm, CHK.w / 2 + 0.15, (CHK.h + 0.3) / 2, 0.1, g);
  box(CHK.w + 0.9, 0.35, 0.36, sm, 0, CHK.h + 0.3, 0.1, g); box(CHK.w + 0.9, 0.12, 0.8, MAT.metal(1, 0.3), 0, 0.06, 0.3, g);
  const gl = new THREE.PointLight(0xd8c040, 14, 7, 2); gl.position.set(0, 1.4, 0.8); g.add(gl); CHK.light = gl;
  { const h = new THREE.Sprite(haloMaterial(0xd8c040, 0.45)); h.scale.set(3.6, 3.8, 1); h.position.set(0, 1.4, 0.35); h.visible = MEDIUM; g.add(h); GLOWS.push(h); }
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#1a1206'; x.fillRect(0, 0, 512, 96);
  x.strokeStyle = '#e8c050'; x.lineWidth = 6; x.strokeRect(3, 3, 506, 90); x.fillStyle = '#ffd860'; x.font = '900 64px Impact, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CHECKOUT', 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.34), new THREE.MeshBasicMaterial({ map: t })); sign.position.set(0, CHK.h + 0.3, 0.29); g.add(sign); exempt(sign); }
//#if splat
// ---- splat room (#174): slipgate back to the dungeon. Same arch, swirl shader and metal posts as the gates above, scaled to fit under
// the studio's 2.3 m ceiling on the free stretch of wall D (src/gugg.js SPLAT_PORTAL). Walk in -> https://tjm.art/play/ (no dead end).
const DUN = (() => { const p = window.__splatPortal; return { pos: new THREE.Vector3(p.x, 0, p.z), n: new THREE.Vector3(p.nx, 0, p.nz), s: p.scale, url: p.url, fill: p.fill || null }; })();
const dunMat = gateMat.clone(); dunMat.uniforms.uA.value = new THREE.Color(.26, .17, .11); dunMat.uniforms.uB.value = new THREE.Color(.92, .72, .50); dunMat.uniforms.uC.value = new THREE.Color(.70, .55, .38); // v5 (TJ: 'tone down the orange'): warm, low-saturation, gentle
 if (dunMat.uniforms.uSat) dunMat.uniforms.uSat.value = 1.0; if (dunMat.uniforms.uGlow) dunMat.uniforms.uGlow.value = 0.9;
if (DUN.fill) { // v6 (TJ: 'make it fill the vertical length of that wall'): square-cornered, the whole end wall of the hallway, floor to ceiling
  dunMat.fragmentShader = gateMat.fragmentShader.replace(/if \(p\.y > 2\.6 - r && length\(p - vec2\(0\., 2\.6 - r\)\) > r\) discard;/, ''); dunMat.needsUpdate = true; }
{ const g = new THREE.Group(); g.position.copy(DUN.pos).addScaledVector(DUN.n, DUN.fill ? 0 : 0.04); g.rotation.y = Math.atan2(DUN.n.x, DUN.n.z); g.scale.setScalar(DUN.s); g.name = 'dungeonGate'; scene.add(g); DUN.group = g;
  const F = DUN.fill, pw = F ? F.w : 1.5, ph = F ? F.h : 2.6, pm = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), dunMat); pm.position.y = ph / 2; g.add(pm); const sm = MAT.metal(0.3, 1.4);
  if (!F) { box(0.3, 2.9, 0.3, sm, -0.9, 1.45, 0.1, g); box(0.3, 2.9, 0.3, sm, 0.9, 1.45, 0.1, g); box(2.4, 0.35, 0.36, sm, 0, 2.9, 0.1, g); box(2.4, 0.12, 0.8, MAT.metal(1, 0.3), 0, 0.06, 0.3, g); }
  const gl = new THREE.PointLight(0xffdcb4, 1.6, 2.6, 2); gl.position.set(0, 1.4, 0.8); g.add(gl); DUN.light = gl; pm.name = 'dungeonGatePlane';
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#2a241e'; x.fillRect(0, 0, 512, 96);
  x.strokeStyle = '#c9b391'; x.lineWidth = 6; x.strokeRect(3, 3, 506, 90); x.fillStyle = '#e8d8bc'; x.font = '900 52px Impact, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TO THE DUNGEON', 256, 50, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sw = F ? Math.min(0.95, pw - 0.12) : 1.9, sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 0.36 / 1.9), new THREE.MeshBasicMaterial({ map: t }));
  sign.position.set(0, F ? ph - 0.16 : 3.3, F ? 0.03 : 0.29); sign.name = 'dungeonSign'; g.add(sign); exempt(sign); }
let dunGoing = false;
function goDungeon() { if (dunGoing) return; dunGoing = true; console.info('[jump] walked into the dungeon gate'); window.__dungeonGo = DUN.url; teleSound(); say('BACK TO THE DUNGEON…', 3); if (controls.isLocked) controls.unlock();
  // one app (#211): inside the /play/ shell, swap back to the dungeon (no reload) and arrive in front of this room's gate there (?via=home)
  const u = window.__gatesNav ? '/play/?via=' + encodeURIComponent(window.__splatPortal.via || 'home') : DUN.url; window.__dungeonGo = u;
  if (!window.__noNav) { if (window.__gatesNav) window.__gatesNav(u); else setTimeout(() => top.location.assign(u), 600); } }
window.__dungeonGate = { pos: DUN.pos, n: DUN.n, url: DUN.url, go: goDungeon, get going() { return dunGoing; } };
//#endif
//#if tags
TAGS.buildGates(gateMat, signMesh); // museum gates + concert hall (coming soon) on the pavilion core wall
//#endif
let leaving = false;
let offerPrev = null; // camera x,z on the previous frame, for the offer-panel checkout check
function saveState() { try { sessionStorage.setItem('tjmPlayState', JSON.stringify({ pos: camera.position.toArray(), quat: camera.quaternion.toArray(), weapon, cart: cart.map(c => c.slug), swarmCount, at: Date.now() })); } catch (e) {} }
function goCheckout(reason = 'checkout requested') {
  if (leaving) return; leaving = true; console.info('[jump] checkout:', reason);
  // save a spot 1.6 m in front of the gate, facing it, so "Back to the Dungeon" resumes there
  const back = CHK.pos.clone().addScaledVector(CHK.n, 1.6); back.y = EYE; camera.position.copy(back); camera.lookAt(CHK.pos.x, EYE, CHK.pos.z); saveState();
  // same cart the site uses (payments/cart.js: localStorage 'va-cart-v1', [{id, quantity}] with id = product slug)
  try { const cur = JSON.parse(localStorage.getItem('va-cart-v1') || '[]'), ids = new Set((Array.isArray(cur) ? cur : []).map(i => i.id));
    const add = cart.filter(d => d.status === 'available' && !ids.has(d.slug)).map(d => ({ id: d.slug, quantity: 1 }));
    localStorage.setItem('va-cart-v1', JSON.stringify([...(Array.isArray(cur) ? cur : []), ...add].slice(0, 12))); } catch (e) {}
  teleSound(); say('TO THE CHECKOUT…', 3); if (controls.isLocked) controls.unlock();
  const onSite = /(^|\.)tjm\.art$/.test(location.hostname);
  const ids = cart.filter(d => d.status === 'available').map(d => d.slug).slice(0, 12); // off-site: carry the picks to the tjm.art cart
//#if tags
  const from = 'tags'; // #828: hex return, not dungeon
//#elif play orsay bilbao uffizi gugg-ny splat
  const from = 'play';
//#endif
  const url = onSite ? '/cart/?from=' + from : 'https://tjm.art/play/to-cart.html?from=' + from + '&items=' + encodeURIComponent(ids.join(',')); window.__checkoutGo = url; // tests stub navigation with __noNav
  if (!window.__noNav) setTimeout(() => top.location.assign(url), 600);
}
window.__goCheckout = (why) => goCheckout(why || 'guide bot checkout run'); // #236: the guide bot's 'Take me to checkout' run ends here (also when the gate is out of reach, e.g. the splat rooms)
let audioCtx = null;
function teleSound() { // synthesized Quake-ish teleport whoosh
  if (window.game && game.holo && game.holo.muted) return; // silent when muted (#236)
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const a = audioCtx, t = a.currentTime;
    const o = a.createOscillator(), g = a.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.9);
    g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 1);
    const b = a.createBuffer(1, a.sampleRate, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const ns = a.createBufferSource(), ng = a.createGain(); ns.buffer = b; ng.gain.value = 0.18; ns.connect(ng).connect(a.destination); ns.start(t); } catch (e) {}
}
let fall = null;
function enterGate() {
  const back = GATE.pos.clone().addScaledVector(GATE.n, 1.6); back.y = EYE;
  const q = camera.clone(); q.position.copy(back); q.lookAt(back.x + GATE.n.x, EYE, back.z + GATE.n.z); // facing away from the gate
  fall = { v: 0, back, backQ: q.quaternion.clone(), t: 0 };
  teleSound(); controls.enabled = false; vel.set(0, 0, 0);
//#if play orsay bilbao uffizi tags
  camera.position.set((PIT.minX + PIT.maxX) / 2, 9, (PIT.minZ + PIT.maxZ) / 2);
//#elif gugg-ny splat
  camera.position.set((PIT.minX + PIT.maxX) / 2, GG.YD - 3, (PIT.minZ + PIT.maxZ) / 2); curH = 0;
//#endif
  camera.quaternion.setFromEuler(new THREE.Euler(-1.2, 0, 0, 'YXZ'));
  say('YOU ARE FALLING', 2.5);
}
function updateFall(dt) {
  fall.t += dt; fall.v -= 9.8 * dt; camera.position.y += fall.v * dt;
//#if play
  if (camera.position.y < 0.1) { // lava: straight into the hyperspace realm, then back in front of the gate
    const f = fall; fall = null; pendingChaos = false; chaosActive = true; document.body.classList.add('chaos'); say('THE LAVA IS NOT LAVA', 3);
//#elif orsay
  if (camera.position.y < 0.1) { // floor: straight into the hyperspace realm, then back in front of the gate
    const f = fall; fall = null; pendingChaos = false; chaosActive = true; document.body.classList.add('chaos'); say('THE FLOOR IS NOT A FLOOR', 3);
//#elif bilbao
  if (camera.position.y < 0.1) { // floor: straight into the hyperspace realm, then back in front of the gate
    const f = fall; fall = null; pendingChaos = false; chaosActive = true; document.body.classList.add('chaos'); say('THE ATRIUM FLOOR IS NOT A FLOOR', 3);
//#elif uffizi tags
  if (camera.position.y < 0.1) { // floor: straight into the hyperspace realm, then back in front of the gate
    const f = fall; fall = null; pendingChaos = false; chaosActive = true; document.body.classList.add('chaos'); say('THE TRIBUNA FLOOR IS NOT A FLOOR', 3);
//#elif gugg-ny splat
  if (camera.position.y < 0.1) { // floor: straight into the hyperspace realm, then back in front of the gate
    const f = fall; fall = null; pendingChaos = false; chaosActive = true; document.body.classList.add('chaos'); say('THE ROTUNDA FLOOR IS NOT A FLOOR', 3);
//#endif
    chaos.start({ direct: true, worldLen: 11, savedPos: f.back, savedQuat: f.backQ }); gateTrips++;
  }
}
let gateTrips = 0;
// doorway signs from the original layout
function signMesh(title, h) { // crisp gold-on-bronze sign, width follows the text
  const c = document.createElement('canvas'), x = c.getContext('2d'), H = 96; x.font = '600 52px Georgia, serif';
  const W = Math.ceil(x.measureText(title).width + 90); c.width = W; c.height = H;
  x.fillStyle = '#2a2014'; x.fillRect(0, 0, W, H); x.strokeStyle = '#c9a24a'; x.lineWidth = 5; x.strokeRect(4, 4, W - 8, H - 8);
  x.font = '600 52px Georgia, serif'; x.fillStyle = '#f0d070'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(title, W / 2, H / 2 + 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * W / H, h), new THREE.MeshBasicMaterial({ map: t })); exempt(m); return m;
}
//#if play
L.signs.forEach(s => { const m = signMesh(s.title, 0.3); m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; scene.add(m); });
//#elif orsay bilbao uffizi gugg-ny splat tags
[...L.signs, ...NAVE_SIGNS.map(s => ({ ...s, y: DOOR_H + 0.42 }))].forEach(s => { const m = signMesh(s.title, 0.3); m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; scene.add(m); });
//#endif
// group signs: one above the start of each site gallery's stretch of wall
(L.groupSigns || []).forEach(s => { const m = signMesh(s.title, 0.26); m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; scene.add(m); });
const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 1.2) }); // emissive brass picture-lamp bar
// doorway lights: always on, a visible pool of light at every passage
{ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,214,150,.9)'); g.addColorStop(0.5, 'rgba(255,190,120,.35)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const fm = new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: HIGH ? 0.45 : 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
  HALLS.forEach(h => { const cx = (h.minX + h.maxX) / 2, cz = (h.minZ + h.maxZ) / 2, along = h.maxX - h.minX > h.maxZ - h.minZ ? 'x' : 'z';
    const f = new THREE.Mesh(new THREE.PlaneGeometry(along === 'x' ? 7 : 5, along === 'x' ? 5 : 7), fm); f.rotation.x = -Math.PI / 2; f.position.set(cx, 0.02, cz); f.renderOrder = 2; scene.add(f);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? 0.8 : 0.12, 0.08, along === 'x' ? 0.12 : 0.8), lampMat); lamp.position.set(cx, DOOR_H - 0.1, cz); scene.add(lamp);
    if (!LOW) { const l = new THREE.PointLight(0xffd8a0, 9, 7, 2); l.position.set(cx, DOOR_H - 0.3, cz); scene.add(l); } }); }
// raised dais at the centre of the central hall
//#if play orsay bilbao uffizi
const DAIS = { x: 0, z: (ROOMS[0].minZ + ROOMS[0].maxZ) / 2 };
//#elif tags
const DAIS = (CATALOG.layout && CATALOG.layout.tags && CATALOG.layout.tags.dais) || { x: -4.5, z: 2.6 }; // hologram dais in the open pavilion (#278: the centre holds the checkout pillar); #774 honeycomb moves it clear of the six room doors
//#elif gugg-ny
const DAIS = { x: -4.5, z: 4.5 }; // hologram dais on the rotunda floor
//#elif splat
const DAIS = { x: 999, z: 999 }; // splat room: no stone/metal dais or raised floor in the living room (floorH/groundAt stay flat)
//#endif
//#if splat
const HOLO_CENTRAL = { x: 1.5, z: -3.8 }; // the guitar hologram floats on open floor between the sofa, round table and work table, in view of the spawn (groundOK clear >= 0.75 m)
//#elif play orsay bilbao uffizi tags gugg-ny
const HOLO_CENTRAL = DAIS;
//#endif
box(4.8, 0.25, 4.8, MAT.stone(2.4, 0.2), DAIS.x, 0.125, DAIS.z); box(3.6, 0.25, 3.6, MAT.metal(1.8, 0.2), DAIS.x, 0.375, DAIS.z);
const HOLO_DEFS = [
  { room: 'central', src: 'holo/holo_central_full_v2.mp4', still: 'holo/still_central_full.jpg', asp: 600 / 408, y: 0.5, x: HOLO_CENTRAL.x, z: HOLO_CENTRAL.z, title: 'Barre-chord loop (2026-08-21)' },
//#if play orsay bilbao uffizi
  { room: 'travels', src: 'holo/holo_bass_full_v2.mp4', still: 'holo/still_bass_full.jpg', asp: 454 / 408, title: 'Bass and guitar in counterpoint, G (2026-03-10)' },
  { room: 'people', src: 'holo/holo_irish_full_v2.mp4', still: 'holo/still_irish_full.jpg', asp: 454 / 408, title: 'Improv after two days of drilling Irish tunes (2026-03-20)' },
  { room: 'archive', src: 'holo/holo_eguitar_full_v2.mp4', still: 'holo/still_eguitar_full.jpg', asp: 454 / 408, title: 'Electric guitar by the fall windows (2026-10-19)' }];
//#elif gugg-ny
  { room: 'thannhauser', src: 'holo/holo_bass_full_v2.mp4', still: 'holo/still_bass_full.jpg', asp: 454 / 408, title: 'Bass and guitar in counterpoint, G (2026-03-10)' },
  { room: 'tower', src: 'holo/holo_irish_full_v2.mp4', still: 'holo/still_irish_full.jpg', asp: 454 / 408, title: 'Improv after two days of drilling Irish tunes (2026-03-20)' },
  { room: 'annex', src: 'holo/holo_eguitar_full_v2.mp4', still: 'holo/still_eguitar_full.jpg', asp: 454 / 408, title: 'Electric guitar by the fall windows (2026-10-19)' }];
//#elif splat tags
]; // splat room: only the central hologram (parked in the sealed vault)
//#endif
HOLO_DEFS.forEach(d => { if (d.room === 'central') return; const r = ROOMS.find(q => q.id === d.room); d.x = (r.minX + r.maxX) / 2; d.z = (r.minZ + r.maxZ) / 2; d.y = 0.25;
  MINI.push({ x: d.x, z: d.z }); box(2.8, 0.25, 2.8, MAT.metal(1.4, 0.2), d.x, 0.125, d.z); });
//#if play orsay bilbao uffizi
HOLO_DEFS.forEach(d => { const r = ROOMS.find(q => q.id === d.room); d.b = { minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ }; });
//#elif gugg-ny splat tags
HOLO_DEFS.forEach(d => { const r = d.room === 'central' ? { minX: -10, maxX: 10, minZ: -10, maxZ: 10 } : ROOMS.find(q => q.id === d.room); d.b = { minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ }; });
//#endif
//#if tags
const HOLO814 = new URLSearchParams(location.search).get('holos') === '1'; window.__holo814 = HOLO814; // #814 (TJ): room holograms parked OFF (no video, glow or audio); ?holos=1 re-enables
const holo = makeHolos(scene, camera, HOLO814 ? HOLO_DEFS : [], { low: LOW, base: import.meta.env.VITE_HOLO_BASE || import.meta.env.BASE_URL });
//#elif play orsay bilbao uffizi gugg-ny splat
const holo = makeHolos(scene, camera, HOLO_DEFS, { low: LOW, base: import.meta.env.VITE_HOLO_BASE || import.meta.env.BASE_URL });
//#endif
{ const hb = document.createElement('span'); hb.className = 'cell'; hb.id = 'holomute'; hb.setAttribute('role', 'button'); hb.tabIndex = 0; hb.title = 'Hologram sound (M)';
  const sb = document.createElement('button'); sb.id = 'soundbtn'; sb.type = 'button';
  const show = m => { hb.textContent = m ? '♪ off' : '♪ on'; sb.textContent = m ? '🔇' : '🔊'; sb.setAttribute('aria-label', m ? 'Unmute music' : 'Mute music'); sb.setAttribute('aria-pressed', String(m)); sb.title = (m ? 'Unmute' : 'Mute') + ' music (M)'; };
  let saved = false; try { saved = localStorage.getItem('tjmPlayMuted') === '1'; } catch (e) {}
  holo.setMuted(saved, false); show(saved);
  const tg = e => { if (e) { e.stopPropagation(); e.preventDefault(); } const m = holo.setMuted(!holo.muted, true); show(m); try { localStorage.setItem('tjmPlayMuted', m ? '1' : '0'); } catch (x) {} };
  const stop = e => e.stopPropagation();
  [hb, sb].forEach(el => { el.addEventListener('click', tg); el.addEventListener('touchstart', tg, { passive: false }); ['mousedown', 'pointerdown', 'mouseup', 'pointerup', 'touchend'].forEach(ev => el.addEventListener(ev, stop)); });
  document.getElementById('hud').appendChild(hb); document.body.appendChild(sb); window.__holoToggle = tg;
  const first = () => holo.begin(); ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, first, { passive: true })); }
let holoFps = { n: 0, t: 0, done: !LOW };
// torches: flames everywhere, but only the 4 nearest carry a real light
//#if play
//#elif orsay bilbao uffizi gugg-ny splat tags
const barMat0 = new THREE.MeshStandardMaterial({ color: 0x9a7a3a, metalness: 0.8, roughness: 0.35 });
//#endif
const torches = torchSpots.map(([x, y, z]) => {
//#if play
  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2.6, 0.7) })); flame.position.set(x, y, z); scene.add(flame);
  box(0.1, 0.35, 0.1, MAT.wood(1, 1), x, y - 0.28, z);
  { const h = new THREE.Sprite(haloMaterial(0xff9a40, 0.55)); h.scale.set(1.1, 1.3, 1); h.position.set(x, y + 0.05, z); h.visible = MEDIUM; scene.add(h); GLOWS.push(h); }
//#elif orsay bilbao uffizi gugg-ny splat tags
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.3) })); // frosted globe lamp flame.position.set(x, y, z); scene.add(flame);
  box(0.05, 0.3, 0.05, barMat0, x, y - 0.24, z);
  { const h = new THREE.Sprite(haloMaterial(0xfff0d0, 0.3)); h.scale.set(1.1, 1.3, 1); h.position.set(x, y + 0.05, z); h.visible = MEDIUM; scene.add(h); GLOWS.push(h); }
//#endif
  return { flame, ph: Math.random() * 10, pos: new THREE.Vector3(x, y, z) };
});
//#if play
const TORCH_I = 30;
//#elif orsay bilbao uffizi gugg-ny splat tags
const TORCH_I = 14;
//#endif
// torch shadows: High 2 × 512², Medium the 3 nearest × 256²; torches never move, so a shadow map is only re-rendered when its light hops to another torch
//#if play
const torchLights = Array.from({ length: HIGH ? 4 : MEDIUM ? 3 : 2 }, (_, k) => { const L2 = new THREE.PointLight(0xffa866, TORCH_I, 11, 2);
//#elif orsay bilbao uffizi gugg-ny splat tags
const torchLights = Array.from({ length: HIGH ? 4 : MEDIUM ? 3 : 2 }, (_, k) => { const L2 = new THREE.PointLight(0xfff0dc, TORCH_I, 11, 2);
//#endif
  if (HIGH && k < 2 || MEDIUM) { const m = HIGH ? 512 : 256; L2.castShadow = true; L2.shadow.mapSize.set(m, m); L2.shadow.bias = -0.004; L2.shadow.normalBias = 0.02; L2.shadow.radius = HIGH ? 4 : 1; L2.shadow.camera.near = 0.1; L2.shadow.camera.far = 11; L2.shadow.autoUpdate = false; L2.shadow.needsUpdate = true; }
  scene.add(L2); return L2; });
// walkable areas: rooms and hallways
const MARGIN = 0.45;
//#if play
const WALK_EXTRA = window.__walkExtra = window.__walkExtra || []; // museum-eggs: extra walkable areas (secret room)
function walkable(x, z) {
  for (const f of WALK_EXTRA) if (f(x, z)) return true;
//#elif orsay
const NV = L.nave, DOORS = [];
ROOMS.forEach(r => r.openings.forEach(o => { const c = o.wall === 'N' ? r.maxZ : o.wall === 'S' ? r.minZ : o.wall === 'W' ? r.minX : r.maxX, horiz = o.wall === 'N' || o.wall === 'S';
  DOORS.push(horiz ? { minX: o.from + 0.3, maxX: o.to - 0.3, minZ: c - 1, maxZ: c + 1 } : { minX: c - 1, maxX: c + 1, minZ: o.from + 0.3, maxZ: o.to - 0.3 }); }));
const WALK_EXTRA = window.__walkExtra = window.__walkExtra || []; // museum-eggs: extra walkable areas (secret room)
function walkable(x, z) {
  for (const f of WALK_EXTRA) if (f(x, z)) return true;
  if (x > NV.minX + 0.75 && x < NV.maxX - 0.75 && z > NV.minZ + 0.75 && z < NV.maxZ - 0.75) return true;
  for (const d of DOORS) if (x > d.minX && x < d.maxX && z > d.minZ && z < d.maxZ) return true;
//#elif bilbao
const NV = L.nave, DOORS = [];
ROOMS.forEach(r => r.openings.forEach(o => { const c = o.wall === 'N' ? r.maxZ : o.wall === 'S' ? r.minZ : o.wall === 'W' ? r.minX : r.maxX, horiz = o.wall === 'N' || o.wall === 'S';
  DOORS.push(horiz ? { minX: o.from + 0.3, maxX: o.to - 0.3, minZ: c - 1, maxZ: c + 1 } : { minX: c - 1, maxX: c + 1, minZ: o.from + 0.3, maxZ: o.to - 0.3 }); }));
const WALK_EXTRA = window.__walkExtra = window.__walkExtra || []; // museum-eggs: extra walkable areas (secret room)
function walkable(x, z) {
  for (const f of WALK_EXTRA) if (f(x, z)) return true;
  if (x > NV.minX + 0.75 && x < NV.maxX - 0.75 && z > NV.minZ + 0.75 && z < NV.maxZ - 0.75) return true;
  if (x > L.fish.minX + 0.5 && x < L.fish.maxX - 0.5 && z > L.fish.minZ + 0.5 && z < L.fish.maxZ - 0.5) return true;
  for (const d of DOORS) if (x > d.minX && x < d.maxX && z > d.minZ && z < d.maxZ) return true;
//#elif tags
const NV = L.nave, DOORS = [];
const WALK_EXTRA = window.__walkExtra = window.__walkExtra || []; // museum-eggs: extra walkable areas (secret room)
function walkable(x, z) {
  if (TAGS.W.helixDome) { const domeWalk = TAGS.W.helixDome.walk(x, z); if (domeWalk !== null) return domeWalk; }
  for (const f of WALK_EXTRA) if (f(x, z)) return true;
  return TAGS.walkable(x, z);
//#elif uffizi
const NV = L.nave, DOORS = [];
ROOMS.forEach(r => r.openings.forEach(o => { const c = o.wall === 'N' ? r.maxZ : o.wall === 'S' ? r.minZ : o.wall === 'W' ? r.minX : r.maxX, horiz = o.wall === 'N' || o.wall === 'S';
  DOORS.push(horiz ? { minX: o.from + 0.3, maxX: o.to - 0.3, minZ: c - 1, maxZ: c + 1 } : { minX: c - 1, maxX: c + 1, minZ: o.from + 0.3, maxZ: o.to - 0.3 }); }));
const WALK_EXTRA = window.__walkExtra = window.__walkExtra || []; // museum-eggs: extra walkable areas (secret room)
function walkable(x, z) {
  for (const f of WALK_EXTRA) if (f(x, z)) return true;
  if (x > NV.minX + 0.75 && x < NV.maxX - 0.75 && z > NV.minZ + 0.75 && z < NV.maxZ - 0.75) return true;
  for (const c of L.corr) if (x > c.minX + 0.5 && x < c.maxX - 0.5 && z > c.minZ + 0.5 && z < c.maxZ - 0.5) return true;
  if (x > 71.5 && x < 72.5 && ((z > 33.5 && z < 39) || (z > 57 && z < 62.5))) return true; // the U's corners
  for (const d of DOORS) if (x > d.minX && x < d.maxX && z > d.minZ && z < d.maxZ) return true;
//#elif gugg-ny splat
const DOORS = [];
ROOMS.forEach(r => r.openings.forEach(o => { const c = o.wall === 'N' ? r.maxZ : o.wall === 'S' ? r.minZ : o.wall === 'W' ? r.minX : r.maxX, horiz = o.wall === 'N' || o.wall === 'S';
  DOORS.push(horiz ? { minX: o.from + 0.3, maxX: o.to - 0.3, minZ: c - 1, maxZ: c + 1 } : { minX: c - 1, maxX: c + 1, minZ: o.from + 0.3, maxZ: o.to - 0.3 }); }));
function flatWalk(x, z) { // galleries, tunnels, doorways (all at floor level 0)
  for (const d of DOORS) if (x > d.minX && x < d.maxX && z > d.minZ && z < d.maxZ) return true;
//#endif
  for (const r of ROOMS) if (x > r.minX + MARGIN && x < r.maxX - MARGIN && z > r.minZ + MARGIN && z < r.maxZ - MARGIN) return true;
//#if play orsay bilbao uffizi tags
  for (const h of HALLS) if (x >= h.minX - 0.5 && x <= h.maxX + 0.5 && z > h.minZ + 0.3 && z < h.maxZ - 0.3) return true;
//#elif gugg-ny splat
  for (const h of HALLS) if (h.zrun ? (z >= h.minZ - 0.5 && z <= h.maxZ + 0.6 && x > h.minX + 0.3 && x < h.maxX - 0.3) : (x >= h.minX - 0.5 && x <= h.maxX + 0.6 && z > h.minZ + 0.3 && z < h.maxZ - 0.3)) return true;
//#endif
  return false;
}
//#if play orsay bilbao uffizi
function roomAt(x, z) { let best = null, bd = 1e9; ROOMS.forEach(r => { const dx = Math.max(r.minX - x, 0, x - r.maxX), dz = Math.max(r.minZ - z, 0, z - r.maxZ), d = dx + dz; if (d < bd) { bd = d; best = r; } }); return best; }
//#elif tags
function roomAt(x, z) { return TAGS.roomAt(x, z); }
//#elif gugg-ny splat
const WALK_EXTRA = window.__walkExtra = window.__walkExtra || []; // museum-eggs: extra walkable areas (secret room)
function walkable(x, z, ref = curH) { if (ref < 0.6) for (const f of WALK_EXTRA) if (f(x, z)) return true; for (const h of floorCands(x, z)) if (Math.abs(h - ref) < 0.6) return true; return false; }
function roomAt(x, z, h = 0) { if (h > 3 && Math.hypot(x, z) < 21) return ROT; /* up on the ramp: the upper turns overhang the side-gallery footprints */ for (const r of ROOMS) if (x > r.minX - 0.4 && x < r.maxX + 0.4 && z > r.minZ - 0.4 && z < r.maxZ + 0.4) return r;
  if (Math.hypot(x, z) < 21) return ROT; let best = null, bd = 1e9; ROOMS.forEach(r => { const dx = Math.max(r.minX - x, 0, x - r.maxX), dz = Math.max(r.minZ - z, 0, z - r.maxZ), d = dx + dz; if (d < bd) { bd = d; best = r; } }); return best; }
//#endif

// ---- paintings: every original, placed exactly as in the tjm.art gallery room ----
const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
const PLACEHOLDER = 0x9a8c74; // #814: lighter warm stone (was 0x5e5040 charcoal-brown, read as blank boards from arches)
const POOL = (() => { // soft warm-white wash fanning down from the picture lamp (baseline 'picture light', always on)
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 40, 4, 128, 120, 135); g.addColorStop(0, 'rgba(255,236,200,1)'); g.addColorStop(0.45, 'rgba(255,220,170,.55)'); g.addColorStop(1, 'rgba(255,200,140,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
//#if play
const frameMat = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.55 }), barMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.9, roughness: 0.35 }); // thin plain dark frames
//#elif orsay bilbao uffizi gugg-ny splat tags
const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a241d, roughness: 0.6 }), barMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.9, roughness: 0.35 }); // thin plain dark frames
//#endif
const poolMat = new THREE.MeshBasicMaterial({ map: POOL, transparent: true, opacity: HIGH ? 0.32 : 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
const unit = new THREE.PlaneGeometry(1, 1);
const paintings = [];

const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LABELS = [];
const MAXANI = renderer.capabilities.getMaxAnisotropy();
const sharp = t => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = MAXANI; t.needsUpdate = true; return t; };
//#if tags
const PL876 = createPL876({ renderer, camera, paintings, BASE, sharp, LOW, PLACEHOLDER });
//#endif
function wrapText(x, text, maxW) { const out = []; let line = ''; for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; }
function fit(x, text, maxW) { if (x.measureText(text).width <= maxW) return text; while (text.length > 1 && x.measureText(text + '…').width > maxW) text = text.slice(0, -1); return text + '…'; }
// small museum plaque fixed flat on the wall (high-res canvas, mipmapped): readable only up close
// #155: 1.4x larger for readability; sold works get a small red dot at the right edge.
const PLAQUE_W = 0.28, PLAQUE_H = 0.0875;
function plaqueMesh(title, sub, subColor, sold) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
//#if tags
  if (LOW) { c.width = 384; c.height = 120; x.scale(0.75, 0.75); } // #485: phone/low plaque canvas 384x120 (-44% GPU mem), same layout at 0.75
//#endif
  x.fillStyle = '#e9e1cf'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#8a7a5c'; x.lineWidth = 4; x.strokeRect(2, 2, 508, 156);
  const textW = sold ? 440 : 476;
  x.fillStyle = '#1d1712'; x.font = 'bold 44px Georgia, serif'; x.textBaseline = 'middle'; x.fillText(fit(x, title, textW), 18, 54);
  x.fillStyle = subColor || '#4a3f32'; x.font = '32px Arial, sans-serif'; x.fillText(fit(x, sub, textW), 18, 112);
  if (sold) { x.fillStyle = '#c8211b'; x.beginPath(); x.arc(484, 80, 14, 0, Math.PI * 2); x.fill(); }
  const m = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ map: sharp(new THREE.CanvasTexture(c)) })); m.scale.set(PLAQUE_W, PLAQUE_H, 1); exempt(m); return m;
}
// exhibition / mural story plaques from the original room: dark board in-world, text as a sharp overlay
const boards = [];
(CATALOG.plaques || []).forEach(q => {
  const g = new THREE.Group(); g.position.set(q.x, q.y, q.z); g.rotation.y = Math.atan2(q.ix, q.iz); scene.add(g);
  const b = new THREE.Mesh(unit, new THREE.MeshLambertMaterial({ color: 0x2a2018 })); b.scale.set(q.fw + 0.06, q.fh + 0.06, 1); b.position.z = 0.01; g.add(b);
  const f = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ color: 0x15100b })); f.scale.set(q.fw, q.fh, 1); f.position.z = 0.02; g.add(f);
  f.userData.q = q; b.userData.q = q; boards.push(f, b);
  { // story text printed on the board itself (flat on the wall)
    const c = document.createElement('canvas'); c.width = 620; c.height = 820; const x = c.getContext('2d');
    x.fillStyle = '#17110c'; x.fillRect(0, 0, 620, 820); x.fillStyle = '#f2e4c4'; x.font = 'bold 40px Georgia, serif'; let y = 60;
    for (const l of wrapText(x, q.title, 560).slice(0, 3)) { x.fillText(l, 30, y); y += 46; }
    x.font = '24px Arial, sans-serif'; x.fillStyle = '#d2b47a'; if (q.lines[0]) { x.fillText(fit(x, q.lines[0], 560), 30, y); y += 44; }
    x.font = '25px Georgia, serif'; x.fillStyle = '#e6d6b4';
    for (const para of q.lines.slice(1)) { for (const l of wrapText(x, para, 560)) { if (y > 740) break; x.fillText(l, 30, y); y += 32; } y += 14; }
    x.font = '22px Arial, sans-serif'; x.fillStyle = '#d2b47a'; x.fillText('Press E to read more on tjm.art', 30, 790);
    f.material = new THREE.MeshBasicMaterial({ map: sharp(new THREE.CanvasTexture(c)) }); exempt(f);
  }
});
//#if splat
const addPainting = (data, i) => { // #212: also used by the gravity-gun picker (src/picker.js) to bring in any catalog painting
//#elif play orsay bilbao uffizi gugg-ny tags
CATALOG.paintings.forEach((data, i) => {
//#endif
  const group = new THREE.Group();
  group.position.set(data.x, data.y, data.z); group.rotation.y = Math.atan2(data.ix, data.iz); scene.add(group);
  const fw = data.fw, fh = data.fh;
  const frame = new THREE.Mesh(unit, frameMat); frame.scale.set(Math.max(fw, data.w + 0.03), Math.max(fh, data.h + 0.03), 1); frame.position.z = 0.005; group.add(frame);
  const mesh = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ color: PLACEHOLDER })); /* warm grey until the image arrives */ mesh.scale.set(data.w, data.h, 1); mesh.position.z = 0.02; group.add(mesh); exempt(mesh); // true colour
  frame.castShadow = true;
  const pool = new THREE.Mesh(unit, poolMat); pool.scale.set(fw * 1.6 + 0.9, fh * 1.5 + 0.9, 1); pool.position.set(0, 0.2, 0.001); group.add(pool);
  const bar = new THREE.Mesh(unit, lampMat); bar.scale.set(Math.min(0.8, fw * 0.6), 0.05, 1); bar.position.set(0, fh / 2 + 0.12, 0.06); group.add(bar);
//#if tags
  if (data.stack && data.stack.pos > 1) bar.visible = false; // #284 (tag gallery only): a salon stack keeps one lamp bar, above the column
//#endif
  data.slug = data.slug || data.id;
  const cap = data.caption && data.caption.length < 30 ? data.caption : '';
  const st = data.status === 'available' ? 'available' : data.status === 'sold' ? 'SOLD' : data.status === 'inquiry' ? 'available by inquiry' : 'not for sale';
//#if play orsay bilbao uffizi tags
  const p = { data, group, mesh, frame, state: 'wall', i, w: fw, h: fh, room: data.room };
//#elif gugg-ny splat
  const p = { data, group, mesh, frame, bar, state: 'wall', i, w: fw, h: fh, room: data.room };
//#endif
  let labelTitleGal28 = data.title;
  //#if tags
  // Dec 28 2026 (TJ): drop the leading "TJ " artist prefix from painting labels (shop titles carry it too). Only a leading "TJ " is removed, so "Son TJ Sedona" is unchanged.
  if (typeof labelTitleGal28 === 'string' && labelTitleGal28.startsWith('TJ ')) labelTitleGal28 = labelTitleGal28.slice(3);
  //#endif
  const plq = plaqueMesh(labelTitleGal28, (cap ? cap + ' · ' : '') + st, data.status === 'sold' ? '#a3241a' : data.status === 'available' ? '#8a4a10' : null, data.status === 'sold');
  plq.position.set(0, -fh / 2 - 0.044 - PLAQUE_H / 2, 0.012); group.add(plq); p.plaque = plq;
//#if tags
  if (data.plaqueAt) { const q = data.plaqueAt; plq.position.set((q.x - data.x) * data.iz - (q.z - data.z) * data.ix, (q.y || 1.45) - data.y, 0.012); /* #292: beside its own painting */ plq.scale.set(q.w, q.w * PLAQUE_H / PLAQUE_W, 1); } else plq.visible = false; // temple 2x2 shares one plaque
//#endif
  mesh.userData.p = p; frame.userData.p = p;
  paintings.push(p);
//#if tags
  p.baseUrl = BASE + data.img; PL876.add(p); // #876: 4-band progressive texture streamer
//#elif play orsay bilbao uffizi gugg-ny splat
  loadTex(BASE + data.img, 3, t => { sharp(t); renderer.initTexture(t); p.baseTex = t; // uploaded before it is shown
    if (!p.hiTex) { mesh.material.map = t; mesh.material.color.set(0xffffff); mesh.material.needsUpdate = true; } p.base = 1; }, () => { p.baseFailed = 1; });
//#endif
//#if splat
  return p; }; CATALOG.paintings.forEach(addPainting);
//#elif play orsay bilbao uffizi gugg-ny tags
});
//#endif
//#if play
//#elif orsay bilbao uffizi gugg-ny splat
// the Friends Club mural hangs high/far: load its best source (3528 px) up front, mipmapped + max anisotropy, and never evict it
{ const p = paintings.find(q => q.data.id === 'friends-club-mural');
  if (p && p.data.hi) { p.hiReq = 1; p.pinned = 1; p.hiUrl = p.data.hi; setTimeout(() => loadTex(p.hiUrl, 3, t => { sharp(t); renderer.initTexture(t); if (p.state === 'wall') { p.mesh.material.map = t; p.mesh.material.color.set(0xffffff); p.mesh.material.needsUpdate = true; p.hiTex = t; p.hi = 1; } }), 0); } }
//#elif tags
//#endif
// ---- reliable texture loading: retries with backoff, GPU upload before swap, capped resident hi-res (LRU by distance) ----
function loadTex(url, tries, ok, fail) {
  loader.load(url, ok, undefined, () => { if (tries > 0) setTimeout(() => loadTex(url + (url.includes('?') ? '&' : '?') + 'retry=' + tries, tries - 1, ok, fail), 600 * (4 - tries)); else { window.__texFail = (window.__texFail || 0) + 1; fail && fail(); } });
}
const HI_MAX = LOW ? 14 : 28, hiQueue = [], hiResident = []; let hiActive = 0;
function hiPump() {
  while (hiActive < 2 && hiQueue.length) {
    const p = hiQueue.shift(); if (p.dist - p.w / 2 > 9 || p.state !== 'wall') { p.hiReq = 0; continue; } // walked away before its turn
    hiActive++;
    loadTex(p.hiUrl, 2, t => { sharp(t);
      const swap = () => { hiActive--; if (p.state === 'wall' && !p.hiTex) { renderer.initTexture(t); p.mesh.material.map = t; p.mesh.material.color.set(0xffffff); p.mesh.material.needsUpdate = true; p.hiTex = t; p.hi = 1; hiResident.push(p); hiEvict(); } else t.dispose(); hiPump(); };
      t.image && t.image.decode ? t.image.decode().catch(() => {}).then(swap) : swap(); }, () => { hiActive--; hiPump(); });
  }
}
// #338 (TJ Oct 26): highest practical master (<=2400 px, img.tjm.art/gallery-hi) streams in when the visitor is close; desktop/tablet tiers only
const MAX_CAP = HIGH ? 10 : 6, maxQueue = [], maxResident = []; let maxActive = 0;
const MAX_OK = () => !LOW && renderer.capabilities.maxTextureSize >= 4096 && !window.__noMaxTex;
function maxPump() {
  while (maxActive < 1 && maxQueue.length) {
    const p = maxQueue.shift(); if (p.dist - p.w / 2 > 4 || p.state !== 'wall') { p.maxReq = 0; continue; }
    maxActive++;
    loadTex(p.data.max, 2, t => { sharp(t);
      const swap = () => { maxActive--; if (p.state === 'wall' && p.maxReq) { renderer.initTexture(t); const old = p.hiTex; p.mesh.material.map = t; p.mesh.material.color.set(0xffffff); p.mesh.material.needsUpdate = true;
          if (old && old !== t) old.dispose(); if (!p.hiTex) hiResident.push(p); p.hiTex = t; p.hi = 1; p.hiReq = 1; p.maxTex = 1; maxResident.push(p); window.__maxTex = (window.__maxTex || 0) + 1;
          maxResident.sort((a, b) => b.dist - a.dist); while (maxResident.length > MAX_CAP && maxResident[0].dist > 4) { const q = maxResident.shift(); dropHi(q); } } else t.dispose(); maxPump(); };
      t.image && t.image.decode ? t.image.decode().catch(() => {}).then(swap) : swap(); }, () => { maxActive--; maxPump(); });
  }
}
function dropHi(q) { const k = hiResident.indexOf(q); if (k >= 0) hiResident.splice(k, 1); const m = maxResident.indexOf(q); if (m >= 0) maxResident.splice(m, 1);
  q.mesh.material.map = q.baseTex || q.farStub || null; if (!q.mesh.material.map) q.mesh.material.color.set(PLACEHOLDER); q.mesh.material.needsUpdate = true; if (q.hiTex) q.hiTex.dispose(); q.hiTex = null; q.hi = 0; q.hiReq = 0; q.maxReq = 0; q.maxTex = 0; }
function hiEvict() { // keep GPU memory bounded: drop the farthest hi-res textures back to the small base image
//#if play
  if (hiResident.length <= HI_MAX) return; hiResident.sort((a, b) => b.dist - a.dist);
//#elif orsay bilbao uffizi gugg-ny splat tags
  if (hiResident.length <= HI_MAX) return; hiResident.sort((a, b) => b.dist - a.dist); for (let k = hiResident.length - 1; k >= 0; k--) if (hiResident[k].pinned) hiResident.splice(k, 1);
//#endif
  while (hiResident.length > HI_MAX && hiResident[0].dist > 6) { const q = hiResident.shift(); q.mesh.material.map = q.baseTex || q.farStub || null; if (!q.mesh.material.map) q.mesh.material.color.set(PLACEHOLDER); q.mesh.material.needsUpdate = true; q.hiTex.dispose(); q.hiTex = null; q.hi = 0; q.hiReq = 0; q.maxReq = 0; q.maxTex = 0; const m = maxResident.indexOf(q); if (m >= 0) maxResident.splice(m, 1); }
}
// picture lights: only the nearest few paintings get a real spotlight
const spots = Array.from({ length: HIGH ? 6 : 3 }, () => { const s = new THREE.SpotLight(0xfff0dc, 30, 5, 0.42, 0.75, 2); scene.add(s); scene.add(s.target); return s; });
let cullT = 0;
const ON_TJM = /(^|\.)tjm\.art$/.test(location.hostname); // media.vermillionaurora.com grants CORS to tjm.art; img.tjm.art to everyone
function updateNearby(force) {
//#if play orsay bilbao uffizi tags
  const cp = camera.position; const curRoom = roomAt(cp.x, cp.z);
//#elif gugg-ny splat
  const cp = camera.position; const curRoom = roomAt(cp.x, cp.z, cp.y - EYE);
//#endif
  paintings.forEach(p => { p.dist = p.group.position.distanceTo(cp);
//#if play
    if (p.dist - p.w / 2 < 5.5 && !p.hiReq && p.state === 'wall') { const u = ON_TJM || /^https:\/\/img\.tjm\.art\//.test(p.data.hi || '') ? p.data.hi : p.data.hiLocal && BASE === '/' ? BASE + 'art-hi/' + p.data.slug + '.webp' : null;
      if (u) { p.hiReq = 1; p.hiUrl = u; hiQueue.push(p); } } if (p.state === 'wall') p.group.visible = p.dist < 24 || p.data.room === (curRoom && curRoom.id) || !!(window.game && window.game.freeze); });
//#elif orsay bilbao uffizi
    if (p.dist - p.w / 2 < 5.5 && !p.hiReq && p.state === 'wall') { const hi = p.data.hi || '', u = ON_TJM || /^https:\/\/img\.tjm\.art\//.test(hi) ? hi : /^https:\/\/tjm\.art\//.test(hi) ? '/tjm' + hi.slice(15) : /^https:\/\/media\.vermillionaurora\.com\//.test(hi) ? '/mva' + hi.slice(34) : null; // preview: tjm.art images via the same-origin /tjm/ proxy (no copies)
      if (u) { p.hiReq = 1; p.hiUrl = u; hiQueue.push(p); } } if (p.state === 'wall') p.group.visible = p.dist < 24 || p.data.room === (curRoom && curRoom.id) || !!(window.game && window.game.freeze); });
//#elif tags
    if (p.state === 'wall') p.group.visible = !p._parkHidden && (p.dist < 24 || p.data.room === (curRoom && curRoom.id) || !!(window.game && window.game.freeze)); });
//#elif gugg-ny splat
    if (p.dist - p.w / 2 < 5.5 && !p.hiReq && p.state === 'wall') { const hi = p.data.hi || '', u = ON_TJM || /^https:\/\/img\.tjm\.art\//.test(hi) ? hi : /^https:\/\/tjm\.art\//.test(hi) ? '/tjm' + hi.slice(15) : /^https:\/\/media\.vermillionaurora\.com\//.test(hi) ? '/mva' + hi.slice(34) : null; // preview: tjm.art images via the same-origin /tjm/ proxy (no copies)
      if (u) { p.hiReq = 1; p.hiUrl = u; hiQueue.push(p); } } if (p.state === 'wall') { p.group.visible = p.dist < 24 || p.data.room === (curRoom && curRoom.id) || !!(window.game && window.game.freeze); const near = p.dist < 14; if (p.plaque) p.plaque.visible = near; if (p.bar) p.bar.visible = near; } });
//#endif
//#if play orsay bilbao uffizi gugg-ny splat
  hiQueue.sort((a, b) => a.dist - b.dist); hiPump();
//#elif tags
  PL876.update();
//#endif
  const near = paintings.filter(p => p.state === 'wall' && !p._parkHidden && !p._parkNoHit).sort((a, b) => a.dist - b.dist).slice(0, spots.length);
  spots.forEach((s, k) => { const p = near[k]; if (!p) { s.intensity = 0; return; } const n = new THREE.Vector3(p.data.ix, 0, p.data.iz);
    s.intensity = 14; s.position.copy(p.group.position).addScaledVector(n, 1.1); s.position.y += 1.4; s.target.position.copy(p.group.position); });
  torches.forEach(t => t.d = t.pos.distanceTo(cp));
  const tn = [...torches].sort((a, b) => a.d - b.d).slice(0, torchLights.length);
  torchLights.forEach((l, k) => { if (tn[k] && l.userData.t !== tn[k]) { l.position.copy(tn[k].pos); l.userData.t = tn[k]; if (l.castShadow) l.shadow.needsUpdate = true; } });
}
updateNearby();
const hitTargets = () => paintings.filter(p => p.state === 'wall' && p.group.visible && !p._parkNoHit && !p._parkHidden).flatMap(p => [p.mesh, p.frame]);

// ---- controls (from starter) ----
const controls = new PointerLockControls(camera, document.body);
const start = document.getElementById('start');
//#if tags
{ /* #1051: instant entry — no #start overlay, immediate WASD/drag-to-look/touch, pointer lock on first natural click */
  if (start) { start.style.display = 'none'; start.addEventListener('click', () => { if (matchMedia('(pointer:coarse)').matches) start.style.display = 'none'; else controls.lock(); }); }
  controls.addEventListener('lock', () => { if (start) start.style.display = 'none'; });
  controls.addEventListener('unlock', () => { if (start) start.style.display = 'none'; });
  window.__noEnter783 = 1;
  if (!matchMedia('(pointer:coarse)').matches) {
    let keyLockTried = false;
    addEventListener('keydown', e => {
      if (keyLockTried || !e.isTrusted || e.repeat || e.ctrlKey || e.metaKey || e.altKey || ['Escape','Tab','Shift','Control','Alt','Meta'].includes(e.key)) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(t.tagName))) return;
      keyLockTried = true;
      if (controls.isLocked || document.pointerLockElement || window.__reading || window.__fallback || window.__gateLeft || (window.__museumPause && window.__museumPause.open)) return;
      try { const p = document.body.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
    });
    let drag1051 = null;
    canvas.addEventListener('mousedown', e => {
      if (controls.isLocked || e.button !== 0 || window.__reading || (window.__museumPause && window.__museumPause.open)) return;
      drag1051 = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
    });
    addEventListener('mousemove', e => {
      if (!drag1051 || controls.isLocked) { drag1051 = null; return; }
      const dx = e.clientX - drag1051.x, dy = e.clientY - drag1051.y;
      if (!drag1051.moved && Math.hypot(e.clientX - drag1051.sx, e.clientY - drag1051.sy) >= 5) drag1051.moved = true;
      if (drag1051.moved) {
        const eu = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(camera.quaternion);
        eu.y -= dx * 0.004;
        eu.x = Math.max(-1.4, Math.min(1.4, eu.x - dy * 0.004));
        camera.quaternion.setFromEuler(eu);
      }
      drag1051.x = e.clientX; drag1051.y = e.clientY;
    });
    addEventListener('mouseup', () => {
      if (!drag1051) return;
      const wasDrag = drag1051.moved;
      drag1051 = null;
      if (!wasDrag && !controls.isLocked && !window.__reading && !(window.__museumPause && window.__museumPause.open)) {
        try { controls.lock(); } catch (_) {}
      }
    });
  }
}
//#elif play orsay bilbao uffizi gugg-ny splat
start.addEventListener('click', () => { if (matchMedia('(pointer:coarse)').matches) start.style.display = 'none'; else controls.lock(); });
controls.addEventListener('lock', () => start.style.display = 'none');
controls.addEventListener('unlock', () => { if (!window.__test && !window.__reading) start.style.display = 'flex'; });
//#endif
const BOOK_DEFS = [
//#if play orsay bilbao uffizi
  { id: 'landscapes', room: 'travels', title: 'Watercolor Landscapes', url: 'https://tjm.art/products/watercolor-landscapes/', pages: 75, aspect: 612 / 787.92, dx: -5.5, dz: 4.25 },
  { id: 'portraits', room: 'people', title: 'Watercolor Portraits', url: 'https://tjm.art/products/watercolor-portraits/', pages: 79, aspect: 612 / 787.92, dx: -5, dz: 5.25 },
  { id: 'reflections', room: 'archive', title: 'Reflections on Time', url: 'https://tjm.art/products/reflections-on-time/', pages: 35, aspect: 432 / 648, dx: 5.8, dz: 5.25 }];
//#elif gugg-ny
  { id: 'landscapes', room: 'thannhauser', title: 'Watercolor Landscapes', url: 'https://tjm.art/products/watercolor-landscapes/', pages: 75, aspect: 612 / 787.92, dx: -3.6, dz: 4.0 },
  { id: 'portraits', room: 'tower', title: 'Watercolor Portraits', url: 'https://tjm.art/products/watercolor-portraits/', pages: 79, aspect: 612 / 787.92, dx: 4.0, dz: -3.6 },
  { id: 'reflections', room: 'annex', title: 'Reflections on Time', url: 'https://tjm.art/products/reflections-on-time/', pages: 35, aspect: 432 / 648, dx: -3.8, dz: 3.8 }];
//#elif tags
  // #281/#287: the readable art books on lecterns at the exact centre of their subject rooms, under the middle of the dome
  { id: 'landscapes', room: 'room-01', x: 7.578, z: 13.125 /* #777 nest: room centre */, yaw: -1.5708, title: 'Watercolor Landscapes', url: 'https://tjm.art/products/watercolor-landscapes/', pages: 75, aspect: 612 / 787.92, fixed: 1 },
  { id: 'portraits', room: 'room-11', x: -7.578, z: -13.125 /* #777 */, yaw: -1.5708, title: 'Watercolor Portraits', url: 'https://tjm.art/products/watercolor-portraits/', pages: 79, aspect: 612 / 787.92, fixed: 1 },
  { id: 'reflections', room: 'room-02' /* #812 inner ring (was room-05) */, x: 12.375, z: 21.434 /* #781: H5 centre (was standing in the Bitcoin courtyard) */, yaw: -1.5708, title: 'Reflections on Time', url: 'https://tjm.art/products/reflections-on-time/', pages: 35, aspect: 432 / 648, fixed: 1 },
  { id: 'changing-light', room: 'room-07' /* #812 inner ring (was room-12) */, x: -12.375, z: 21.434 /* #780 (TJ: no plinth in front of the FC container mural): H12 centre, out of courtyard-h1 */, yaw: -1.5708, title: 'In the Changing Light', url: 'https://tjm.art/books/', pages: 54, aspect: 918 / 783, fixed: 1 }];
//#elif splat
]; // splat room: no art books
//#endif
//#if tags
const TAGS_BOOKS = BOOK_DEFS.splice(0); // #281: tags books carry their own spot
//#endif
BOOK_DEFS.forEach(d => { const r = ROOMS.find(q => q.id === d.room), cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2; d.x = cx + d.dx; d.z = cz + d.dz; d.yaw = Math.atan2(cx - d.x, cz - d.z); d.cover = `books/${d.id}/cover.webp`; });
//#if tags
for (const d of TAGS_BOOKS) { /* #783 (TJ): every book plinth at its room centre, facing the Checkout at the origin */ const rc = ((CATALOG.layout.tags || {}).rooms || []).find(q => q.id === d.room); if (rc && rc.center) { d.x = rc.center[0]; d.z = rc.center[1]; } d.yaw = Math.atan2(-d.x, -d.z); d.cover = `books/${d.id}/cover.webp`; BOOK_DEFS.push(d); }
//#endif
const books = makeBooks({ scene, camera, controls, defs: BOOK_DEFS, base: import.meta.env.VITE_BOOK_BASE || import.meta.env.BASE_URL, low: LOW, stone: MAT.stone(0.6, 0.6), pillars, isMuted: () => holo.muted,
  onReading: on => document.body.classList.toggle('reading', on) });
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  { const k = /^Digit([1-3])$/.exec(e.code); if (k) { const w = window.__toolAt ? window.__toolAt(+k[1]) : +k[1] - 1; if (w != null) setWeapon(w); } }
  if (e.code === 'KeyC') showCart();
  if (e.code === 'KeyE' && !window.__reading && !books.tryOpen()) openTarget();
  if (e.code === 'KeyM' && window.__holoToggle) window.__holoToggle();
});
addEventListener('keyup', e => keys[e.code] = false);
const clearMove868 = () => { for (const k in keys) keys[k] = false; try { touchMove.x = touchMove.y = 0; vel.set(0, 0, 0); } catch {} };
addEventListener('blur', clearMove868);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearMove868(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) clearMove868(); });
window.__clearMove868 = clearMove868;
let wheelT = 0; addEventListener('wheel', e => { const t = performance.now(); if (t - wheelT < 180 || !e.deltaY) return; wheelT = t; setWeapon(window.__toolStep ? window.__toolStep(weapon, e.deltaY < 0 ? -1 : 1) : (weapon + (e.deltaY < 0 ? vm.length - 1 : 1)) % vm.length); }); // 1 soup thermos · 2 buy scanner · 3 gravity gun
addEventListener('contextmenu', e => { if (controls.isLocked || weapon === 2) e.preventDefault(); });
addEventListener('mousedown', e => { if (controls.isLocked && e.button === 2 && weapon === 2 && !window.__reading && grav) grav.secondary(); });
addEventListener('mousedown', e => { if (controls.isLocked && weapon === 1 && !window.__reading && (e.button === 2 || (e.button === 0 && e.ctrlKey))) { recoil = 0.28; if (scanCard) scanCard.close(); buy(); } });
addEventListener('mousedown', e => { if (controls.isLocked && e.button === 0 && !window.__reading && !(weapon === 1 && e.ctrlKey)) { if (books.tryOpen(new THREE.Vector2(0, 0))) return; fire(); } });

// touch: left zone drag = move, drag elsewhere = look, buttons fire/swap
const touchMove = { x: 0, y: 0 };
let lookTouch = null, moveTouch = null;
const tmove = document.getElementById('tmove');
tmove.addEventListener('touchstart', e => { moveTouch = e.changedTouches[0]; e.preventDefault(); }, { passive: false });
tmove.addEventListener('touchmove', e => { const t = e.changedTouches[0]; touchMove.x = (t.clientX - moveTouch.clientX) / 60; touchMove.y = (t.clientY - moveTouch.clientY) / 60; e.preventDefault(); }, { passive: false });
tmove.addEventListener('touchend', () => { touchMove.x = touchMove.y = 0; });
canvas.addEventListener('touchstart', e => { lookTouch = e.changedTouches[0]; }, { passive: true });
canvas.addEventListener('touchmove', e => {
  const t = e.changedTouches[0]; if (!lookTouch) return;
  const eu = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(camera.quaternion);
  eu.y -= (t.clientX - lookTouch.clientX) * 0.005; eu.x = Math.max(-1.4, Math.min(1.4, eu.x - (t.clientY - lookTouch.clientY) * 0.005));
  camera.quaternion.setFromEuler(eu); lookTouch = t;
}, { passive: true });
document.getElementById('tfire').addEventListener('touchstart', e => { e.preventDefault(); fire(); });
document.getElementById('tswap').addEventListener('touchstart', e => { e.preventDefault(); setWeapon(window.__toolStep ? window.__toolStep(weapon, 1) : (weapon + 1) % vm.length); });
document.getElementById('tlaunch').addEventListener('touchstart', e => { e.preventDefault(); if (weapon === 2 && grav) grav.secondary(); });
// tappable / clickable weapon slots in the HUD
document.querySelectorAll('#hud .wpn').forEach(b => {
  const pick = e => { e.preventDefault(); e.stopPropagation(); setWeapon(+b.dataset.w); };
  b.addEventListener('touchstart', pick, { passive: false }); b.addEventListener('mousedown', e => e.stopPropagation()); b.addEventListener('click', pick);
});
const cartCell = document.getElementById('cartcell');
['click', 'touchstart'].forEach(ev => cartCell.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); showCart(); }, { passive: false }));
cartCell.addEventListener('mousedown', e => e.stopPropagation());
// ---- mobile: real fullscreen + landscape lock; iOS Safari (no element fullscreen) gets a one-time hint ----
const isTouch = matchMedia('(pointer:coarse)').matches, standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
function goFullscreen() {
  if (!isTouch || standalone) return;
  const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.msRequestFullscreen;
  if (rq && !(document.fullscreenElement || document.webkitFullscreenElement)) {
    try { const r = rq.call(el, { navigationUI: 'hide' }); if (r && r.then) r.then(lockLandscape, () => {}); else lockLandscape(); } catch (e) {}
  } else if (!rq) { // iPhone Safari: nudge the toolbar away and suggest Add to Home Screen once
    window.scrollTo(0, 1);
    try { if (!localStorage.getItem('tjmIosHint')) { localStorage.setItem('tjmIosHint', '1'); const hnt = document.getElementById('iosHint'); hnt.hidden = false; hnt.querySelector('button').onclick = () => hnt.hidden = true; setTimeout(() => hnt.hidden = true, 9000); } } catch (e) {}
  }
}
{ const r = document.getElementById('rotate'); if (r) { const b = document.createElement('button'); b.type = 'button'; b.id = 'portraitok'; b.textContent = 'Play in portrait anyway';
  try { if (sessionStorage.getItem('tjmPortraitOk') === '1') document.body.classList.add('portraitok'); } catch (e) {}
  ['touchstart', 'touchend', 'mousedown'].forEach(ev => b.addEventListener(ev, e => e.stopPropagation()));
  b.addEventListener('click', e => { e.stopPropagation(); document.body.classList.add('portraitok'); try { sessionStorage.setItem('tjmPortraitOk', '1'); } catch (x) {} }); r.appendChild(b);
  const rl = document.createElement('small'); rl.className = 'rl'; rl.textContent = 'Phone will not turn? Rotation lock may be on. Portrait starts by itself in a moment.'; r.appendChild(rl);
  setTimeout(() => document.body.classList.add('portraitok'), 3000); } } // #208: never leave a phone stuck behind the overlay
function lockLandscape() { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }
addEventListener('touchend', goFullscreen, { once: false, passive: true });
if (start) start.addEventListener('click', goFullscreen);

// ---- weapons / HUD ----
let grav = null, tools = null, move = null; const TFIRE = ['THROW', 'SCAN', 'GRAB'];
const WEAPONS = [SOUP.hudName, 'BUY SCANNER', GRAV.name];
let weapon = 0, recoil = 0, fling = 0; const vel = new THREE.Vector3();
// 3D low-poly viewmodels, drawn in a second pass over the world
const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(60, W / H, 0.01, 10);
vmScene.add(new THREE.HemisphereLight(0xffe0c0, 0x302018, 1.2)); const vmL = new THREE.DirectionalLight(0xffb070, 2); vmL.position.set(1, 2, 1); vmScene.add(vmL);
const flat = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const vm = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
buildGravGun(vm[2]); // orange-glowing gravity gun
//#if play
{ buildThermos(vm[0]); vm[0].userData.thermos = 1; } // TJ: soup thermos, carried upright
//#elif orsay bilbao uffizi gugg-ny splat tags
{ buildThermos(vm[0]); vm[0].userData.thermos = 1; } // TJ: the paint gun is now a thermos full of soup
//#endif
{ // #908 Buy Scanner: procedural retail barcode scanner (unlit dark body, red fan beam)
  const g = vm[1];
  buildRetailScanner(THREE, g);
}
vm.forEach(g => { g.scale.setScalar(0.7); g.rotation.y = 0.1; vmScene.add(g); });
renderer.autoClear = false;
function drawWeapon() {
  vm.forEach((g, i) => g.visible = i === weapon);
  const g = vm[weapon], sw = Math.sin(performance.now() / 160) * Math.min(1, vel.length()) * 0.015;
  g.position.set(0.24 + sw, -0.24 - Math.abs(sw) + recoil * 0.03, -0.62 + recoil * 0.08); g.rotation.x = recoil * 0.25;
  if (weapon === 0) { g.rotation.x = 0; g.rotation.z = 0; thermosPose(g, fling / FLING_TIME); } // thermos: upright, fling on throw
  if (weapon === 1 && g.userData.beam) { scanFlash = Math.max(0, scanFlash - 0.03); g.userData.beam.material.opacity = 0.45 + 0.12 * Math.random() + scanFlash * 0.35; g.userData.beam.material.color.setHex(g.userData.beamKeepRed ? 0xff2010 : (scanFlash > 0.3 ? 0x40ff70 : (shopScan && shopScan.beamColor()) || 0xff2010)); }
  if (weapon === 2) { g.rotation.x = 0; g.rotation.z = 0; gravPose(g, performance.now() / 1000, !!(grav && grav.held), grav ? grav.kick : 0); }
  if (tools) tools.pose(g, weapon);
}
function setWeapon(w) { weapon = w; { const tf = document.getElementById('tfire'), tl = document.getElementById('tlaunch'); if (tf) tf.textContent = w === 2 && grav && grav.held ? 'HANG' : TFIRE[w]; if (tl) tl.hidden = w !== 2; } document.querySelectorAll('#hud .wpn').forEach(b => b.classList.toggle('on', +b.dataset.w === w)); drawWeapon(); if (w !== 1 && window.__scan908api) window.__scan908api.close(); }

setWeapon(0); /* museum-cart 2026-10-18 */
const msgEl = document.getElementById('msg'); let msgT = 0;
function say(s, d = 2.5) { msgEl.textContent = s; msgT = d; }
//#if play
grav = createGravGun({ scene, camera, paintings, say, isMuted: () => !!holo.muted, walkable, roomAt, gallery: 'play'});
//#elif orsay
grav = createGravGun({ scene, camera, paintings, say, isMuted: () => !!holo.muted, walkable, roomAt, gallery: 'orsay'});
//#elif bilbao
grav = createGravGun({ scene, camera, paintings, say, isMuted: () => !!holo.muted, walkable, roomAt, gallery: 'bilbao'});
//#elif tags
grav = createGravGun({ scene, camera, paintings, say, isMuted: () => !!holo.muted, walkable, roomAt, gallery: 'tags' /* preview: no layout saves */, wallTest: m => m.name === 'roomWallMerge' /* #743: hex walls are merged BufferGeometry, not boxes (museums unchanged) */});
//#elif uffizi
grav = createGravGun({ scene, camera, paintings, say, isMuted: () => !!holo.muted, walkable, roomAt, gallery: 'uffizi'});
//#elif gugg-ny
grav = createGravGun({ scene, camera, paintings, say, isMuted: () => !!holo.muted, walkable, roomAt, gallery: 'gugg-ny', volume: 0.5 /* quiet */, physics: true /* land on every floor level: ramp turns, rotunda, galleries */ /* layouts: tjm-play-layouts Worker, gallery 'gugg-ny' (TJ-only save with ?key=) */});
//#elif splat
grav = createGravGun({ scene, camera, paintings, say, isMuted: () => !!holo.muted, walkable, roomAt, gallery: 'splat', volume: 0.5, physics: true /* layouts: GET only; no ?key= save on this private preview */});
//#endif
setWeapon(weapon); grav.load();
tools = installGlitterBlower({ scene, camera, renderer, vm, vmScene, setWeapon, getWeapon: () => weapon, say, isMuted: () => !!holo.muted, walkable, floorH: typeof floorH === 'function' ? floorH : null, roomAt, pillars, paintings, makeElf, animateElf, exempt: typeof exempt === 'function' ? exempt : null,
//#if play orsay bilbao uffizi tags
  isLocked: () => controls.isLocked, isBusy: () => !!(chaosActive || fall || window.__reading) /* blower works while caught */, ceiling: RH, low: LOW });
//#elif gugg-ny splat
  isLocked: () => controls.isLocked, isBusy: () => !!(chaosActive || fall || window.__reading) /* blower works while caught */, ceiling: NAVE.apex /* the rotunda: glitter must be able to fly at every ramp turn */, low: LOW });
//#endif
TFIRE.push(...tools.fireLabels); WEAPONS.push(...tools.names);
move = installMove({ camera, touchMove, isMuted: () => !!holo.muted, walkable, animateElf, tools: () => (typeof tools !== 'undefined' ? tools : null),
  floorY: () => { try { return curH; } catch (e) { return 0; } }, inRealm: () => chaosActive,
  isCarried: () => { let r = false; try { r = !!ride; } catch (e) {} return !!((swarm && swarm.locked) || fall || r); },
  isBusy: () => !!((swarm && swarm.locked) || chaosActive || fall || window.__reading), floorMaterial: window.FLOOR_MATERIAL || 'stone' });
//#if play
move.setFloorMaterial((x, z) => floorH(x, z) > 0 ? 'marble' : 'stone'); // floor tags for footsteps (museum-move)
//#elif orsay
move.setFloorMaterial((x, z) => { const inB = (b, m) => b && x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m; if (floorH(x, z) > 0) return 'marble'; if (inB(NV, 0)) return 'stone'; return 'wood'; }); // floor tags for footsteps (museum-move)
//#elif bilbao
move.setFloorMaterial((x, z) => { const inB = (b, m) => b && x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m; if (floorH(x, z) > 0) return 'marble'; if (inB(L.fish, 0)) return 'concrete'; if (inB(NV, 0)) return 'stone'; return 'wood'; }); // floor tags for footsteps (museum-move)
//#elif tags
move.setFloorMaterial((x, z) => { const r = TAGS.roomAt(x, z); return r && /^room-/.test(r.id) ? 'stone' : Math.hypot(x, z) < 9.6 ? 'marble' : 'stone'; });
//#elif uffizi
move.setFloorMaterial((x, z) => { const inB = (b, m) => b && x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m; if (floorH(x, z) > 0 || inB(NV, 0)) return 'marble'; for (const c of L.corr) if (inB(c, 0)) return 'marble'; return 'stone'; }); // floor tags for footsteps (museum-move)
//#elif gugg-ny splat
// Guggenheim floors for the footsteps: terrazzo rotunda floor (polished), ramp concrete, steel lift bridge, oak side galleries, stone halls
move.setFloorMaterial((x, z, h) => { const r = Math.hypot(x, z), L = NAVE.lifts[0];
  if (L && h > L.hTop - 1) { const a = Math.atan2(L.z, L.x), al = x * Math.cos(a) + z * Math.sin(a), lat = Math.abs(-x * Math.sin(a) + z * Math.cos(a)); if (al > 9.3 && al < Ri(L.hTop) + 0.45 && lat < 0.75) return 'metal'; }
  const rm = roomAt(x, z, h); if (rm && rm.id !== 'central') return 'wood'; if (r < 21 && rm && rm.id === 'central') return h > 0.15 ? 'concrete' : 'marble'; return 'stone'; });
//#endif

const ray = new THREE.Raycaster();
function aimHit() {
  camera.updateMatrixWorld(); ray.setFromCamera(new THREE.Vector2(0, 0), camera);
  return ray.intersectObjects(hitTargets(), false)[0];
}
//#if play
function fire() { /* museum-move hold 2026-10-18 */ if (chaosActive) return; if (tools && tools.owns(weapon)) { tools.down(weapon); return; } if (swarm && swarm.locked) return; if (weapon === 2) { if (grav) grav.primary(); return; } if (weapon === 1) { recoil = 0.12; return scanCard && scanCard.info(); } recoil = 1; if (weapon === 0) fling = FLING_TIME; throwSoup(); }
//#elif orsay bilbao uffizi gugg-ny splat tags
function fire() { /* museum-move hold 2026-10-18 */ if (chaosActive) return; if (tools && tools.owns(weapon)) { tools.down(weapon); return; } if (swarm && swarm.locked) return; if (weapon === 2) { if (grav) grav.primary(); return; } if (weapon === 1) { recoil = 0.12; return scanCard && scanCard.info(); } /* #908 click = info; buy is right-click. #851 soup recoil unchanged */ recoil = 1; if (weapon === 0) fling = FLING_TIME; throwPaint(); }
//#endif

//#if play
// soup blob
//#elif orsay bilbao uffizi gugg-ny splat tags
// paint ball
//#endif
const balls = [], splats = [];
//#if play
//#elif orsay bilbao uffizi gugg-ny splat tags
const ballGeo = new THREE.SphereGeometry(0.08, 6, 4), ballMat = new THREE.MeshBasicMaterial({ color: 0xff7a00 });
//#endif
const SOUP_BLOB = soupBlob();
//#if play
function throwSoup() { // throws a blob of smooth tomato soup
//#elif orsay bilbao uffizi gugg-ny splat tags
function throwPaint() { // throws a chunky blob of tomato soup
//#endif
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const m = SOUP_BLOB.clone(); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); sloshSound(() => holo.muted);
  m.position.copy(camera.position).addScaledVector(dir, 0.3).y -= 0.03;
  scene.add(m); balls.push({ m, v: dir.multiplyScalar(14), life: 3 });
}
let hitCount = 0, swarm = null; const hitSet = new Set(); // distinct paintings hit since last swarm
const SPLAT_GEO = (() => { const g = new THREE.PlaneGeometry(0.9, 1.125); g.translate(0, -(1.125 / 2 - 0.45), 0); return g; })();
function splat(hit) {
  const p = hit.object.userData.p;
  // decal: 4 mm proud of the canvas (painting sits at z 0.02), polygon offset, no depth write, drawn after the canvas,
  // and in the true-colour layer with the painting (no AO, haze, fog or tone mapping), so it can't z-fight or vanish on any tier
  splashSound(() => holo.muted);
  const mat = new THREE.MeshBasicMaterial({ map: soupSplatTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  // 256x320 liquid texture: blob centre sits at the hit point, drips run straight down (no random roll, gravity wins);
  // pops in over 0.18 s; mirrored with scale.x for variety
  const d = new THREE.Mesh(SPLAT_GEO, mat);
  const local = p.group.worldToLocal(hit.point.clone());
  d.position.set(local.x, local.y, 0.024); d.scale.x = Math.random() < 0.5 ? -1 : 1; d.renderOrder = 5;
  mat.alphaTest = 0.02;
  p.group.add(d); exempt(d);
  const elves = [];
  const n = 2 + (Math.random() < 0.5 ? 1 : 0);
  for (let k = 0; k < n; k++) {
    const s = makeElf(Math.random());
    const side = ['L', 'R', 'T'][k], hw = p.w / 2, hh = p.h / 2;
    // hide inside the stone jambs / lintel of the niche, peek out into the niche
    const hide = side === 'L' ? new THREE.Vector3(-hw + 0.05, local.y, 0.05) : side === 'R' ? new THREE.Vector3(hw - 0.05, local.y, 0.05) : new THREE.Vector3(local.x, hh - 0.05, 0.05);
    const peek = side === 'L' ? new THREE.Vector3(-hw - 0.2, local.y, 0.35) : side === 'R' ? new THREE.Vector3(hw + 0.2, local.y, 0.35) : new THREE.Vector3(local.x, hh + 0.2, 0.35);
    Object.assign(s.userData, { a: k * 2.1, base: local.clone(), hide, peek });
    s.position.copy(hide); s.visible = false; p.group.add(s); elves.push(s);
  }
  trackSplat(p.data.slug); // anonymous per-painting splat count (paintings only; walls never reach splat())
  hitSet.add(p.data.slug); hitCount++; document.getElementById('hitn').textContent = hitSet.size % 3;
  const sp = { d, elves, group: p.group, t: 0, dur: 8 };
  if (hitSet.size >= 3) { hitSet.clear(); document.getElementById('hitn').textContent = 0; sp.swarm = true; sp.dur = 1e9; elves.forEach(e => e.visible = false); }
  splats.push(sp);
  say(sp.swarm ? 'SPLAT! ...SOMETHING STIRS BEHIND THE WALLS' : 'SPLAT!');
}

// buy tool + cart
const cart = [];
const cartEl = document.getElementById('cart'), cartList = document.getElementById('cartlist');
let cartT = 0;
function showCart(ms = 4000) { cartEl.classList.add('open'); clearTimeout(cartT); cartT = setTimeout(() => cartEl.classList.remove('open'), ms); }
function renderCart() {
  document.getElementById('cartn').textContent = cart.length;
  cartList.innerHTML = cart.length ? cart.map(d => `<li><a href="${d.url}" target="_blank" rel="noopener">${d.title}</a> · <i>In cart</i></li>`).join('') : '<li>empty</li>';
}
const lifts = [];
const scanTagTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const x = c.getContext('2d'); x.fillStyle = '#12301c'; x.fillRect(0, 0, 256, 72); x.strokeStyle = '#3aff7a'; x.lineWidth = 5; x.strokeRect(3, 3, 250, 66);
  x.fillStyle = '#c8ffd8'; x.font = 'bold 34px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('✓ Add to cart', 128, 38); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
let scanAC = null;
function scanBeep(ok) { if (holo.muted) return; try { scanAC = scanAC || new (window.AudioContext || window.webkitAudioContext)(); const a = scanAC; if (a.state === 'suspended') a.resume().catch(() => {}); /* #851: resume on the click path */ const t = a.currentTime;
  (ok ? [[1568, 0], [2093, 0.09]] : [[330, 0]]).forEach(([f, d]) => { const o = a.createOscillator(), g = a.createGain(); o.type = ok ? 'sine' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.linearRampToValueAtTime(0.06, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + d + 0.12); o.connect(g).connect(a.destination); o.start(t + d); o.stop(t + d + 0.14); }); } catch (e) {} }
function scanGreen(p) { // the frame lights green with an 'Add to cart' tag
  const old = p.frame.material; p.frame.material = new THREE.MeshBasicMaterial({ color: 0x2bff6a }); exempt(p.frame);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.14), new THREE.MeshBasicMaterial({ map: scanTagTex, transparent: true, depthWrite: false })); tag.position.set(0, p.h / 2 + 0.16, 0.04); p.group.add(tag); exempt(tag);
  scanBeep(true); scanFlash = 1; setTimeout(() => { p.frame.material.dispose(); p.frame.material = old; p.group.remove(tag); tag.geometry.dispose(); tag.material.dispose(); }, 1600); }
let scanFlash = 0, shopScan = null;
const printItem = (d, pr) => ({ slug: pr.id, status: 'available', kind: 'print', title: d.title + ' — ' + pr.size + ', ' + pr.frame + ' frame', url: d.url });
function buyPrint(a) { // #235: scanning a floating print preview adds that print (not the original)
  const pr = a.entry, d = a.p.data;
  if (cart.some(c => c.slug === pr.id)) { scanBeep(false); return say('THIS PRINT IS ALREADY IN YOUR CART'); }
  scanBeep(true); scanFlash = 1; cart.push(printItem(d, pr)); renderCart(); showCart();
  say('PRINT ADDED TO CART: ' + d.title);
}
window.__buyPrint = a => buyPrint(a); // #270: click / tap on the print copy's label
function buy(hit) {
  if (!hit) { const pa = shopScan && shopScan.printAt(hitTargets()); if (pa) return buyPrint(pa); }
  hit = hit || aimHit(); if (!hit) { scanBeep(false); return say('AIM AT A PAINTING'); } /* #851: every scan beeps */
  const p = hit.object.userData.p;
  if (p.data.status === 'sold') { scanBeep(false); return say('SOLD: ' + p.data.title); }
  if (p.data.status !== 'available') { scanBeep(false); return say('BY INQUIRY ONLY: ' + p.data.title); }
  scanGreen(p); p.state = 'scanned'; setTimeout(() => { const from = p.group.position.clone(), rot = p.group.rotation.y; if (window.eggs && window.eggs.takePainting && window.eggs.takePainting(p, () => lifts.push({ p, t: 99, from, rot }))) return; p.state = 'lifting'; lifts.push({ p, t: 0, from, rot }); }, 650);
  cart.push(p.data); renderCart(); showCart();
  say('ADDED TO CART: ' + p.data.title);
}

const scanCard = createScanCard({
  camera, controls, getWeapon: () => weapon, aimHit, hitTargets,
  get shopScan() { return shopScan; }, buy, buyPrint, say, scanBeep,
  setRecoil: r => { recoil = r; },
});

// E: open the aimed painting's (or plaque's) page on tjm.art
const OPEN_DIST = 2.2;
function openTarget(ndc) {
  camera.updateMatrixWorld(); ray.setFromCamera(ndc || new THREE.Vector2(0, 0), camera); ray.far = OPEN_DIST;
  const h = ray.intersectObjects([...hitTargets(), ...boards], false)[0]; ray.far = Infinity;
  if (!h) { if (!ndc) say('GET CLOSER TO A PAINTING, THEN PRESS E'); return false; }
  const d = h.object.userData.p ? h.object.userData.p.data : h.object.userData.q;
  leaveTo(d); return true;
}
// leave the dungeon for a product page in the same tab; the page offers "Back to the Dungeon" (/play/?resume=1)
function leaveTo(d) {
  saveState();
  console.info('[jump] opened a painting page:', d.url); say('OPENING ' + d.title.toUpperCase()); if (controls.isLocked) controls.unlock();
  const u = new URL(d.url); u.searchParams.set('from', 'play'); top.location.assign(u.href);
}
// mobile: a short tap (no drag) on a painting within ~2 m opens it; the FIRE button shoots
let tapStart = null;
canvas.addEventListener('touchstart', e => { const t = e.changedTouches[0]; tapStart = { x: t.clientX, y: t.clientY, t: performance.now() }; }, { passive: true });
canvas.addEventListener('touchend', e => {
  const t = e.changedTouches[0]; if (!tapStart || swarm || chaosActive || fall || window.__reading) return;
  if (Math.hypot(t.clientX - tapStart.x, t.clientY - tapStart.y) > 12 || performance.now() - tapStart.t > 350) return;
  const r = canvas.getBoundingClientRect(); const ndc = new THREE.Vector2((t.clientX - r.left) / r.width * 2 - 1, -((t.clientY - r.top) / r.height) * 2 + 1); if (books.tryOpen(ndc)) return; openTarget(new THREE.Vector2((t.clientX - r.left) / r.width * 2 - 1, -((t.clientY - r.top) / r.height) * 2 + 1));
}, { passive: true });
// "Go to a painting" (as on tjm.art/gallery/room): teleport in front of a work
const gotoSel = document.getElementById('goto');
//#if play
gotoSel.innerHTML = '<option value="">Go to a painting…</option>' + ROOMS.map(r => `<optgroup label="${esc(r.title)}">` + paintings.filter(p => p.room === r.id).map(p => `<option value="${p.i}">${esc(p.data.title)}</option>`).join('') + '</optgroup>').join('');
//#elif orsay
gotoSel.innerHTML = '<option value="">Go to a painting…</option>' + [{ id: 'nave', title: 'The Nave' }, ...ROOMS].map(r => `<optgroup label="${esc(r.title)}">` + paintings.filter(p => p.room === r.id).map(p => `<option value="${p.i}">${esc(p.data.title)}</option>`).join('') + '</optgroup>').join('');
//#elif bilbao
gotoSel.innerHTML = '<option value="">Go to a painting…</option>' + [{ id: 'nave', title: 'Atrium' }, { id: 'fish', title: 'Gallery 104 · The Fish' }, ...ROOMS].map(r => `<optgroup label="${esc(r.title)}">` + paintings.filter(p => p.room === r.id).map(p => `<option value="${p.i}">${esc(p.data.title)}</option>`).join('') + '</optgroup>').join('');
//#elif tags
if (gotoSel) gotoSel.innerHTML = '<option value="">Go to a painting…</option>' + TAGS.ROOMS_UI.map(r => `<optgroup label="${esc(r.title)}">` + paintings.filter(p => p.room === r.id).map(p => `<option value="${p.i}">${esc(p.data.title)}</option>`).join('') + '</optgroup>').join('');
//#elif uffizi
gotoSel.innerHTML = '<option value="">Go to a painting…</option>' + [{ id: 'nave', title: 'The Tribuna' }, { id: 'fish', title: 'The Corridors' }, ...ROOMS].map(r => `<optgroup label="${esc(r.title)}">` + paintings.filter(p => p.room === r.id).map(p => `<option value="${p.i}">${esc(p.data.title)}</option>`).join('') + '</optgroup>').join('');
//#elif gugg-ny splat
gotoSel.innerHTML = '<option value="">Go to a painting…</option>' + [ROT, ...ROOMS].map(r => `<optgroup label="${esc(r.title)}">` + paintings.filter(p => p.room === r.id).map(p => `<option value="${p.i}">${esc(p.data.title)}</option>`).join('') + '</optgroup>').join('');
//#endif
if (gotoSel) ['click', 'mousedown', 'touchstart'].forEach(ev => gotoSel.addEventListener(ev, e => e.stopPropagation()));
{ const hb = document.createElement('a'); hb.id = 'homebtn'; hb.href = 'https://tjm.art/'; hb.setAttribute('aria-label', 'Back to the tjm.art homepage'); hb.title = 'Back to tjm.art';
  hb.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 3 2 12h3v8h5v-5h4v5h5v-8h3z"/></svg><span>Home</span>';
  document.body.appendChild(hb);
  const goHome = e => { e.stopPropagation(); e.preventDefault(); window.__wentHome = true; console.info('[jump] home button'); try { saveState(); } catch (x) {} top.location.href = 'https://tjm.art/'; };
  [hb, document.getElementById('homelink')].forEach(el => { if (!el) return; el.addEventListener('click', goHome);
    ['mousedown', 'pointerdown', 'mouseup', 'pointerup', 'touchstart', 'touchend'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation(), { passive: true })); }); }
function goTo(i) {
  const p = paintings[i]; if (!p || p.state !== 'wall') return;
  const n = new THREE.Vector3(p.data.ix, 0, p.data.iz), d = Math.max(1.8, Math.min(4, p.h * 1.3 + 0.8));
//#if play orsay bilbao uffizi tags
  camera.position.copy(p.group.position).addScaledVector(n, d); camera.position.y = EYE + floorH(camera.position.x, camera.position.z);
  camera.lookAt(p.group.position.x, Math.min(p.group.position.y, EYE + 0.4), p.group.position.z);
//#elif gugg-ny splat
  camera.position.copy(p.group.position).addScaledVector(n, d); curH = floorNear(camera.position.x, camera.position.z, p.group.position.y - 1.7); camera.position.y = EYE + curH;
  camera.lookAt(p.group.position.x, Math.min(p.group.position.y, curH + EYE + 0.4), p.group.position.z);
//#endif
  const eu = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(camera.quaternion); eu.z = 0; camera.quaternion.setFromEuler(eu);
  vel.set(0, 0, 0); updateNearby(); say(p.data.title.toUpperCase());
}
if (gotoSel) gotoSel.addEventListener('change', () => { if (gotoSel.value === '') return; goTo(+gotoSel.value); gotoSel.value = '';
  if (matchMedia('(pointer:coarse)').matches) { if (start) start.style.display = 'none'; } else controls.lock(); });

// ---- labels: sharp HTML overlay, sized to the world, faded with distance ----
const _v = new THREE.Vector3();
function updateLabels() {
  const cp = camera.position, rect = canvas.getBoundingClientRect(), cur = roomAt(cp.x, cp.z).id;
  const f = rect.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), hide = chaosActive || (swarm && swarm.locked);
  for (const l of LABELS) {
    const d = l.pos.distanceTo(cp), far = l.cls === 'board' ? 5 : 6.5;
    let ok = !hide && d < far && (cp.x - l.pos.x) * l.n.x + (cp.z - l.pos.z) * l.n.z > 0.25 && l.room === cur && (!l.p || l.p.state === 'wall');
    if (ok) { _v.copy(l.pos).project(camera); ok = _v.z < 1 && Math.abs(_v.x) < 1.2 && Math.abs(_v.y) < 1.2; }
    if (!ok) { if (l.shown) { l.el.style.display = 'none'; l.shown = false; } continue; }
    if (!l.shown) { l.el.style.display = 'block'; l.shown = true; }
    const k = f / d; // px per metre at this distance
    l.el.style.left = (rect.left + (_v.x + 1) / 2 * rect.width) + 'px'; l.el.style.top = (rect.top + (1 - _v.y) / 2 * rect.height) + 'px';
    // sized in world units so a label never grows past its clear band under the frame
    l.el.style.width = (l.w * k) + 'px'; l.el.style.fontSize = Math.min(30, k * (l.cls === 'board' ? 0.034 : 0.07)) + 'px';
    l.el.style.opacity = Math.min(1, (far - d) / 2.5).toFixed(2);
  }
}

// ---- swarm: every 3rd hit ----
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerpV = (a, b, x) => a.clone().lerp(b, Math.min(1, Math.max(0, x)));
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function startSwarm(drag) {
  splats.forEach(s => s.inSwarm = true);
  const elves = []; // TJ: no freeze any more: you keep moving and the elves chase you down
  const room = roomAt(camera.position.x, camera.position.z);
  const src = (() => { // elves come out of paintings behind or beside you: skip those within ~60° of where you look and nearer than 10 m in front
    const yw = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(camera.quaternion).y, fx = -Math.sin(yw), fz = -Math.cos(yw), c = camera.position;
    const all = paintings.filter(p => p.state === 'wall' && p.room === room.id).sort((a, b) => a.dist - b.dist);
    const ahead = p => { const dx = p.group.position.x - c.x, dz = p.group.position.z - c.z, dd = Math.hypot(dx, dz) || 1; return dd < 10 && (dx * fx + dz * fz) / dd > 0.5; };
    const ok = all.filter(p => !ahead(p)); return (ok.length >= 3 ? ok : [...ok, ...all.filter(ahead)]).slice(0, 8); })();
  src.forEach(p => { p.group.visible = true;
    for (let k = 0; k < 4; k++) {
      const hw = p.w / 2, hh = p.h / 2, side = k % 3;
      const yy = (Math.random() - 0.5) * p.h * 0.8, xx = (Math.random() - 0.5) * p.w * 0.8;
      const home = p.group.localToWorld(side === 2 ? V(xx, hh - 0.05, 0.05) : V(side ? hw - 0.05 : -hw + 0.05, yy, 0.05));
      const peek = p.group.localToWorld(side === 2 ? V(xx, hh + 0.3, 0.45) : V(side ? hw + 0.28 : -hw - 0.28, yy, 0.45));
      const s = makeElf(Math.random()); s.position.copy(home); scene.add(s);
      const a = Math.random() * Math.PI * 2, rad = 0.7 + Math.random() * 0.7;
      elves.push({ s, home, peek, a, rad, dy: -0.55 - Math.random() * 0.5, ph: Math.random() * 6, j: k });
    }
  });
//#if play orsay bilbao uffizi tags
  const dest = room.id === 'central' ? V(DAIS.x, 0, DAIS.z) : V((room.minX + room.maxX) / 2, 0, (room.minZ + room.maxZ) / 2);
  swarm = { t: 0, elves, locked: false, chase: true, drag: !!drag, ct: 0, trail: [], trailT: 0, from: camera.position.clone(), dest, landed: false, shake: 0 };
//#elif gugg-ny splat
  const dest = room.id === 'central' ? (curH > 0.3 ? V(camera.position.x, 0, camera.position.z) : V(DAIS.x, 0, DAIS.z)) : V((room.minX + room.maxX) / 2, 0, (room.minZ + room.maxZ) / 2);
  swarm = { fromH: curH, destH: curH > 0.3 ? curH : 0, t: 0, elves, locked: false, chase: true, drag: !!drag, ct: 0, trail: [], trailT: 0, from: camera.position.clone(), dest, landed: false, shake: 0 };
//#endif
  say('THE ELVES HAVE OPINIONS', 6);
}
// chase: elves run you down. They rubber-band (always faster than your top speed, faster still the further back they are)
// and hop onto your recent trail, out of sight, if a wall blocks them or they fall far behind. Once caught, the old carry plays.
//#if tags
const ED876 = createED876({ CATALOG, scene, camera, walkable, roomAt, pillars, MINI, DAIS });
//#endif
const EMERGE = 2; // s: the elves climb out of the paintings before the chase starts (a fair head start)
function updateChase(dt) {
  const w = swarm; w.ct += dt; const t = w.ct, c = camera.position;
  w.trailT -= dt; if (w.trailT <= 0) { w.trailT = 0.25; w.trail.push(V(c.x, 0, c.z)); if (w.trail.length > 16) w.trail.shift(); }
  const yaw = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(camera.quaternion).y, fwd = V(-Math.sin(yaw), 0, -Math.cos(yaw));
  let best = 1e9;
  w.elves.forEach((e, i) => {
    if (t < EMERGE) { const u = ease((t - i % 3 * 0.25) / (EMERGE - 0.5)); e.s.position.copy(lerpV(e.home, e.peek, u)); e.s.position.y += Math.sin(t * 9 + i) * 0.04 * (1 - u); e.s.scale.setScalar(Math.max(0.05, Math.min(1, t / (EMERGE * 0.8)))); animateElf(e.s, 'peek', t, camera, dt); e.cp = e.s.position.clone(); return; }
    if (move) { best = Math.min(best, move.chase.step(e, w, t - (EMERGE - 1), dt)); return; }
    const tx = c.x + Math.cos(e.a + yaw) * e.rad * 1.6, tz = c.z + Math.sin(e.a + yaw) * e.rad * 1.6;
    const d = Math.hypot(tx - e.cp.x, tz - e.cp.z) || 1, pd = Math.hypot(c.x - e.cp.x, c.z - e.cp.z);
    const sp = 7 + (t - 1) * 1.2 + Math.max(0, pd - 3) * 1.5, k = Math.min(1, sp * dt / d), nx = e.cp.x + (tx - e.cp.x) * k, nz = e.cp.z + (tz - e.cp.z) * k;
    if (walkable(nx, nz) || pd < 1.6) { e.cp.x = nx; e.cp.z = nz; e.stuck = 0; } else e.stuck = (e.stuck || 0) + dt;
    if (e.stuck > 0.25 || pd > 14) { const b = w.trail[Math.max(0, w.trail.length - 6)] || V(c.x, 0, c.z), ox = b.x - c.x, oz = b.z - c.z;
      if (ox * fwd.x + oz * fwd.z < 0 || e.stuck > 1.2) { e.cp.x = b.x + (Math.random() - 0.5) * 0.4; e.cp.z = b.z + (Math.random() - 0.5) * 0.4; e.stuck = 0; } }
//#if play orsay bilbao uffizi tags
    e.cp.y = 0.35 + Math.abs(Math.sin(t * 8 + e.ph)) * 0.2; e.s.position.copy(e.cp); e.s.scale.setScalar(1);
//#elif gugg-ny splat
    e.cp.y = curH + 0.35 + Math.abs(Math.sin(t * 8 + e.ph)) * 0.2; e.s.position.copy(e.cp); e.s.scale.setScalar(1);
//#endif
    animateElf(e.s, 'walk', t, camera, dt); best = Math.min(best, Math.hypot(c.x - e.cp.x, c.z - e.cp.z));
  });
  if (t > EMERGE && (best < 1.0 || (move ? move.chase.forceCatch(t - (EMERGE - 1)) : t > 13))) { if (move) move.chase.end(w); // caught: from here on it is the old sequence (lift, carry, drop)
//#if play orsay bilbao uffizi
    const r = roomAt(c.x, c.z); if (r) w.dest = r.id === 'central' ? V(DAIS.x, 0, DAIS.z) : V((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2);
//#elif tags
    const r = roomAt(c.x, c.z); if (r) w.dest = ED876.pick(r);
//#elif gugg-ny splat
    const r = roomAt(c.x, c.z); w.fromH = curH; w.destH = curH > 0.3 ? curH : 0; if (r) w.dest = r.id === 'central' ? (curH > 0.3 ? V(c.x, 0, c.z) : V(DAIS.x, 0, DAIS.z)) : V((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2);
//#endif
    if (w.drag) { w.chase = false; w.caughtAt = t; w.locked = true; controls.enabled = false; vel.set(0, 0, 0); startDrag(w); if (move && move.hold) move.hold.begin(w, 'drag'); say('THEY HAVE YOUR ANKLES', 3); return; }
    w.chase = false; w.caughtAt = t; w.t = 2.2; w.from = c.clone(); w.locked = true; controls.enabled = false; vel.set(0, 0, 0); say('CAUGHT!', 2); if (move && move.hold) move.hold.begin(w, 'carry');
  }
}
// ---- 3rd summoning: drag to the slipgate along a grid path (A* over walkable cells, clear of pillars, daises and pedestals) ----
function dragPath(from, to) {
//#if play orsay bilbao uffizi tags
  const C = 0.5; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; ROOMS.forEach(r => { x0 = Math.min(x0, r.minX); x1 = Math.max(x1, r.maxX); z0 = Math.min(z0, r.minZ); z1 = Math.max(z1, r.maxZ); });
//#elif gugg-ny splat
  const C = 0.5; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; [ROT, ...ROOMS].forEach(r => { x0 = Math.min(x0, r.minX); x1 = Math.max(x1, r.maxX); z0 = Math.min(z0, r.minZ); z1 = Math.max(z1, r.maxZ); });
//#endif
  x0 -= 12; z0 -= 12; x1 += 12; z1 += 12; const NX = Math.ceil((x1 - x0) / C), NZ = Math.ceil((z1 - z0) / C), cx = i => x0 + (i + 0.5) * C, cz = j => z0 + (j + 0.5) * C;
//#if play orsay bilbao uffizi tags
  const blocked = (x, z) => { for (const [dx, dz] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) if (!walkable(x + dx, z + dz)) return true;
//#elif gugg-ny splat
  const blocked = (x, z) => { for (const [dx, dz] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) if (!walkable(x + dx, z + dz, 0)) return true;
//#endif
    for (const [px, pz] of pillars) if (Math.abs(x - px) < 0.95 && Math.abs(z - pz) < 0.95) return true;
    for (const m of MINI) if (Math.abs(x - m.x) < 1.9 && Math.abs(z - m.z) < 1.9) return true;
    if (Math.abs(x - DAIS.x) < 2.8 && Math.abs(z - DAIS.z) < 2.8) return true; return false; };
  const free = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) free[j * NX + i] = blocked(cx(i), cz(j)) ? 0 : 1;
  const cell = v => [Math.max(0, Math.min(NX - 1, Math.floor((v.x - x0) / C))), Math.max(0, Math.min(NZ - 1, Math.floor((v.z - z0) / C)))];
  const near = ([i, j]) => { let b = null, bd = 1e9; for (let dj = -6; dj <= 6; dj++) for (let di = -6; di <= 6; di++) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= NX || c >= NZ || !free[c * NX + a]) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; b = [a, c]; } } return b; };
  const A = near(cell(from)), B = near(cell(to)); if (!A || !B) return [from.clone(), to.clone()];
  const prev = new Int32Array(NX * NZ).fill(-1), q = [A[1] * NX + A[0]]; prev[q[0]] = q[0]; const goal = B[1] * NX + B[0];
  for (let h = 0; h < q.length && prev[goal] < 0; h++) { const k = q[h], i = k % NX, j = (k / NX) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= NX || c >= NZ) continue; const n = c * NX + a;
      if (!free[n] || prev[n] >= 0 || (di && dj && (!free[j * NX + a] || !free[c * NX + i]))) continue; prev[n] = k; q.push(n); } }
  if (prev[goal] < 0) return [from.clone(), to.clone()];
  const pts = []; for (let k = goal; ; k = prev[k]) { pts.push(V(cx(k % NX), 0, cz((k / NX) | 0))); if (k === prev[k]) break; } pts.reverse();
  const clear = (a, b) => { const n = Math.ceil(a.distanceTo(b) / 0.2); for (let s = 1; s < n; s++) { const p = lerpV(a, b, s / n), c = cell(p); if (!free[c[1] * NX + c[0]]) return false; } return true; };
  const out = [V(from.x, 0, from.z)]; let k = 0; while (k < pts.length - 1) { let m = pts.length - 1; while (m > k + 1 && !clear(pts[k], pts[m])) m--; out.push(pts[m]); k = m; }
  out.push(V(to.x, 0, to.z)); return out;
}
function startDrag(w) {
//#if play orsay bilbao uffizi tags
  const front = GATE.pos.clone().addScaledVector(GATE.n, 1.4); front.y = 0;
  const path = dragPath(camera.position, front); let len = 0; const cum = [0]; for (let i = 1; i < path.length; i++) { len += path[i].distanceTo(path[i - 1]); cum.push(len); }
//#elif gugg-ny splat
  const front = GATE.pos.clone().addScaledVector(GATE.n, 1.4); front.y = 0; w.dragH = curH; curH = 0; // off the ramp: hauled over the parapet and down
  const c0 = camera.position, r0 = Math.hypot(c0.x, c0.z), offRamp = w.dragH > 0.3 && r0 > 8.5; // over the parapet: first haul straight in over the well edge, then the floor path
  const path = offRamp ? [V(c0.x, 0, c0.z), ...dragPath(V(c0.x * 8.5 / r0, 0, c0.z * 8.5 / r0), front)] : dragPath(camera.position, front); let len = 0; const cum = [0]; for (let i = 1; i < path.length; i++) { len += path[i].distanceTo(path[i - 1]); cum.push(len); }
//#endif
  w.dragging = { path, cum, len, t: 0, dur: move && move.hold ? move.hold.dragDur(len) : Math.min(5.2, Math.max(3, len / 4)) /* TJ 2026-10-18: about half speed */, throwT: -1, yaw: new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(camera.quaternion).y };
  window.__dragPath = { n: path.length, len: +len.toFixed(1), dur: w.dragging.dur };
}
const pathAt = (d, u) => { const L2 = u * d.len; let i = 1; while (i < d.cum.length - 1 && d.cum[i] < L2) i++; const a = d.path[i - 1], b = d.path[i], seg = d.cum[i] - d.cum[i - 1] || 1; return { p: lerpV(a, b, (L2 - d.cum[i - 1]) / seg), dir: b.clone().sub(a).normalize() }; };
//#if play orsay bilbao uffizi tags
function throwIntoRealm() { // elf throw: straight into the hyperspace realm (no fall over the lava); the walk-in slipgate keeps its fall
  const back = GATE.pos.clone().addScaledVector(GATE.n, 1.6); back.y = EYE;
//#elif gugg-ny splat
function throwIntoRealm() { // elf throw (ported from the Uffizi): straight into the hyperspace realm, no fall from the dome; the walk-in slipgate keeps its fall
  const back = GATE.pos.clone().addScaledVector(GATE.n, 1.6); back.y = EYE; curH = 0;
//#endif
  const q = camera.clone(); q.position.copy(back); q.lookAt(back.x + GATE.n.x, EYE, back.z + GATE.n.z);
  controls.enabled = false; vel.set(0, 0, 0); fall = null; pendingChaos = false; chaosActive = true; document.body.classList.add('chaos'); say('INTO THE HYPERSPACE REALM', 3);
  chaos.start({ direct: true, worldLen: 11, savedPos: back, savedQuat: q.quaternion.clone() }); gateTrips++; window.__thrownDirect = (window.__thrownDirect || 0) + 1;
}
function updateDrag(dt) {
  const w = swarm, d = w.dragging; d.t += dt; const t = d.t; d.pt = (d.pt || 0) + (d.throwT < 0 && move && move.hold ? move.hold.factor(w, dt, (d.pt || 0) < d.dur) : 1) * dt;
  if (d.pt < d.dur) { // dragged on your back across the floor, feet first, elves hauling in front of you and running alongside
    const u = ease(d.pt / d.dur) * 0.9 + (d.pt / d.dur) * 0.1, { p, dir } = pathAt(d, Math.min(1, u)); const yaw = Math.atan2(-dir.x, -dir.z);
    let dy = yaw - d.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.yaw += dy * Math.min(1, dt * 6);
    if (!walkable(p.x, p.z)) d.off = (d.off || 0) + 1;
//#if play orsay bilbao uffizi tags
    camera.position.set(p.x + (Math.random() - 0.5) * 0.02, 0.55 + Math.abs(Math.sin(t * 11)) * 0.05, p.z + (Math.random() - 0.5) * 0.02);
//#elif gugg-ny splat
    camera.position.set(p.x + (Math.random() - 0.5) * 0.02, 0.55 + (w.dragH || 0) * Math.max(0, 1 - 2.5 * t / d.dur) + Math.abs(Math.sin(t * 11)) * 0.05, p.z + (Math.random() - 0.5) * 0.02);
//#endif
    camera.quaternion.setFromEuler(new THREE.Euler(-0.18, d.yaw, Math.sin(t * 5) * 0.05, 'YXZ'));
    const f = V(-Math.sin(d.yaw), 0, -Math.cos(d.yaw)), r = V(f.z * -1, 0, f.x);
    w.elves.forEach((e, i) => { const n = w.elves.length, k = i / n; let off;
      if (i % 3 !== 2) { const row = Math.floor(i / 6), col = (i % 6) - 2.5; off = f.clone().multiplyScalar(1.1 + row * 0.45).addScaledVector(r, col * 0.32); } // hauling rows in front
      else { const sd = i % 2 ? 1 : -1; off = f.clone().multiplyScalar(-0.3 + (k * 3 % 1.5)).addScaledVector(r, sd * (0.9 + (i % 5) * 0.15)); } // flankers
//#if play orsay bilbao uffizi tags
      e.s.position.set(camera.position.x + off.x, 0.35 + Math.abs(Math.sin(t * 9 + e.ph)) * 0.18, camera.position.z + off.z); e.s.scale.setScalar(1);
//#elif gugg-ny splat
      e.s.position.set(camera.position.x + off.x, camera.position.y - 0.2 + Math.abs(Math.sin(t * 9 + e.ph)) * 0.18, camera.position.z + off.z); e.s.scale.setScalar(1);
//#endif
      if (!(move && move.hold && move.hold.apply(w, e, t, dt))) animateElf(e.s, i % 3 !== 2 ? 'carry' : 'walk', t, camera, dt); });
    canvas.style.filter = d.len / d.dur > 9 ? `blur(${Math.min(3, (d.len / d.dur - 9) * 0.25 * Math.sin(Math.PI * d.pt / d.dur)).toFixed(2)}px)` : ''; // speed blur on long hauls
    say('THEY HAVE YOUR ANKLES', 0.3); return;
  }
  if (d.throwT < 0) { canvas.style.filter = ''; d.throwT = 0; d.from = camera.position.clone(); teleSound(); say('WHEEEEE', 1.5); }
  d.throwT += dt; const k = Math.min(1, d.throwT / 0.8), g = GATE.pos.clone(); g.y = 1.3; // the toss: up, spinning, into the gate
  camera.position.copy(lerpV(d.from, g, ease(k))); camera.position.y = d.from.y + (1.3 - d.from.y) * k + Math.sin(k * Math.PI) * 1.1;
  camera.quaternion.setFromEuler(new THREE.Euler(-0.3 + k * 6.3, Math.atan2(GATE.n.x, GATE.n.z), k * 4.5, 'YXZ'));
  w.elves.forEach((e, i) => { animateElf(e.s, 'idle', t, camera, dt); e.s.position.y = 0.35 + Math.abs(Math.sin(t * 14 + i)) * 0.4; }); // the crowd cheers
  if (k >= 1) { if (move && move.hold) move.hold.end(w); w.elves.forEach(e => scene.remove(e.s)); swarm = null; swarmCount = 0; window.__dragDone = (window.__dragDone || 0) + 1; window.__dragLog = { gameSecs: +(w.caughtAt + d.t).toFixed(2), dragSecs: +d.t.toFixed(2), offMesh: d.off || 0 }; throwIntoRealm(); }
}
function updateSwarm(dt) {
  if (swarm.dragging) return updateDrag(dt);
  const w = swarm; w.t += dt * (move && move.hold ? move.hold.factor(w, dt, w.t > 2.2 && w.t < 6) : 1); const t = w.t;
  const eu = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(camera.quaternion);
  // camera path: 0-1.0 emerge, 1.0-2.2 rush, 2.2-3.0 lift, 3.0-6.0 carry to centre, 6.0-6.45 fall, bump+shake, 7.2 control back
//#if tags
  if (w.dest && !w.dest876) { w.dest876 = 1; const r = roomAt(w.dest.x, w.dest.z); if (r) w.dest = ED876.pick(r); }
//#endif
//#if play orsay bilbao uffizi tags
  const lift = EYE + floorH(w.from.x, w.from.z) + ease((t - 2.2) / 0.8) * (1.5 - floorH(w.from.x, w.from.z));
//#elif gugg-ny splat
  const fH = w.fromH || 0, dH = w.destH || 0, lift = EYE + fH + ease((t - 2.2) / 0.8) * 1.5 + (dH - fH) * ease((t - 3) / 3);
//#endif
  const carryK = ease((t - 3) / 3);
  const xz = lerpV(V(w.from.x, 0, w.from.z), w.dest, carryK);
  let y = lift, sway = 0;
  if (t > 2.2 && t < 6) { y += Math.sin(t * 7) * 0.12; sway = Math.sin(t * 3.3) * 0.12; }
//#if play orsay bilbao uffizi tags
  if (t >= 6) { const ft = t - 6; const gy = EYE + floorH(w.dest.x, w.dest.z); y = Math.max(gy, 3.2 - 4.9 * ft * ft * 1.4); if (y <= gy && !w.landed) { w.landed = true; w.shake = 0.45; say('*THUD*'); } }
//#elif gugg-ny splat
  if (t >= 6) { const ft = t - 6; const gy = EYE + dH; curH = dH; y = Math.max(gy, dH + 3.2 - 4.9 * ft * ft * 1.4); if (y <= gy && !w.landed) { w.landed = true; w.shake = 0.45; say('*THUD*'); } }
//#endif
  if (w.landed) { w.shake = Math.max(0, w.shake - dt); }
  const sh = w.shake * 0.35;
  camera.position.set(xz.x + (Math.random() - 0.5) * sh, y - (w.landed && w.shake > 0.3 ? 0.15 : 0) + (Math.random() - 0.5) * sh, xz.z + (Math.random() - 0.5) * sh);
  if (t > 2.2 && t < 6) eu.x += (-0.7 - eu.x) * Math.min(1, dt * 2); // look down at the crowd carrying you
  if (t > 6.4) eu.x += (0 - eu.x) * Math.min(1, dt * 4); // level the view after the drop
  if (t > 8.5) eu.x = 0;
  eu.z = sway; camera.quaternion.setFromEuler(eu);
  // elves
  const yaw = eu.y;
  w.elves.forEach((e, i) => {
    const ring = V(Math.cos(e.a + yaw) * e.rad, e.dy + Math.sin(t * 9 + e.ph) * 0.08, Math.sin(e.a + yaw) * e.rad);
    const under = camera.position.clone().add(ring);
//#if play orsay bilbao uffizi tags
    const ground = V(camera.position.x + ring.x * 1.6, 0.35 + Math.abs(Math.sin(t * 8 + e.ph)) * 0.2, camera.position.z + ring.z * 1.6);
//#elif gugg-ny splat
    const ground = V(camera.position.x + ring.x * 1.6, (w.destH || 0) * Math.min(1, Math.max(0, t - 3) / 3) + (w.fromH || 0) * (1 - Math.min(1, Math.max(0, t - 3) / 3)) + 0.35 + Math.abs(Math.sin(t * 8 + e.ph)) * 0.2, camera.position.z + ring.z * 1.6);
//#endif
    let pos;
    if (t < 1) pos = lerpV(e.home, e.peek, ease(t - i % 3 * 0.1));
    else if (t < 2.2) pos = lerpV(e.peek, ground, ease((t - 1) / 1.2));
    else if (t < 2.8) pos = lerpV(ground, under, ease((t - 2.2) / 0.6));
    else if (t < 6) pos = under;
    else if (t < 6.6) pos = ground;
    else if (t < 8.2) pos = lerpV(ground, e.peek, ease((t - 6.6) / 1.6));
    else pos = lerpV(e.peek, e.home, ease((t - 8.2) / 0.8));
    if (t >= 6 && t < 6.6) e.s.userData.g = e.s.userData.g || pos.clone();
    e.s.position.copy(t >= 6 && t < 6.6 ? e.s.userData.g : pos);
    if (t >= 6.6 && t < 8.2) e.s.position.copy(lerpV(e.s.userData.g || ground, e.peek, ease((t - 6.6) / 1.6)));
    e.s.scale.setScalar(Math.max(0.05, Math.min(1, t / 0.9, (9 - t) / 0.8)));
    if (!(move && move.hold && move.hold.apply(w, e, t, dt))) animateElf(e.s, t < 1 ? 'peek' : t < 2.2 ? 'walk' : t < 6 ? 'carry' : t < 6.6 ? 'idle' : 'retreat', t, camera, dt);
  });
  if (t > 7.2 && w.locked) { w.locked = false; controls.enabled = true; say('CONTROL RESTORED. BEHAVE.'); }
  if (t > 9) { if (move && move.hold) move.hold.end(w); w.elves.forEach(e => scene.remove(e.s)); swarm = null; swarmCount++; camera.position.y = EYE + floorH(camera.position.x, camera.position.z); eu.x = 0; eu.z = 0; camera.quaternion.setFromEuler(eu); }
}

// ---- loop ----
let prev = performance.now();
let swarmCount = 0, pendingChaos = false, chaosActive = false, lastChaos = null;
const chaos = createChaos({ scene, camera, renderer, makeElf, animateElf, elfUniforms, say, canvas, floorY: floorH });
function startChaos() { pendingChaos = false; chaosActive = true; controls.enabled = false; chaos.start(); document.body.classList.add('chaos'); }
if (new URLSearchParams(location.search).get('chaos') === '1') setTimeout(() => { window.__test = 1; if (start) start.style.display = 'none'; camera.position.set(0, EYE + floorH(0, 0), 0); startChaos(); }, 800);
const portraitMQ = matchMedia('(orientation: portrait) and (pointer: coarse)');
function loop() {
  requestAnimationFrame(loop);
  // paused behind the 'turn your phone' overlay, unless the player chose 'Play in portrait anyway'
  window.__paused = portraitMQ.matches && !document.body.classList.contains('portraitok');
  if (window.__paused) { prev = performance.now(); return; }
  const now = performance.now(), dt = Math.min(0.05, (now - prev) / 1000); prev = now; if (move) move.update(dt); if (tools) tools.update(dt, weapon); if (grav) { grav.update(dt, weapon === 2); if (weapon === 2) { const tf = document.getElementById('tfire'), l = grav.held ? 'HANG' : 'GRAB'; if (tf && tf.textContent !== l) tf.textContent = l; } }
  // movement (starter's damped velocity model, no jumping)
  if (pendingChaos && !swarm) startChaos();
  if (chaosActive) {
    if (renderer.toneMapping !== THREE.NoToneMapping) renderer.toneMapping = THREE.NoToneMapping; // the hyperspace realm keeps its raw neon look
    const res = chaos.update(dt, now);
//#if play orsay bilbao uffizi tags
    if (res && res.finished) { chaosActive = false; controls.enabled = true; document.body.classList.remove('chaos'); lastChaos = { before: res.savedPos.toArray(), after: camera.position.toArray() }; }
//#elif gugg-ny splat
    if (res && res.finished) { curH = floorNear(camera.position.x, camera.position.z, camera.position.y - EYE); chaosActive = false; controls.enabled = true; document.body.classList.remove('chaos'); lastChaos = { before: res.savedPos.toArray(), after: camera.position.toArray() }; }
//#endif
    elfUniforms.uTime.value = now / 1000; tickElfMaterials(now);
    if (!(chaos.state && chaos.state.inWorld && !chaos.state.back)) renderer.clear();
    if (!chaos.render()) { renderer.render(scene, camera); }
    window.__frames = (window.__frames || 0) + 1;
    return;
  }
  if (fall) updateFall(dt);
  if ((window.game && window.game.freeze) || window.__reading || (window.__museumPause && window.__museumPause.open)) {} else if (fall) {} else if (swarm && !swarm.chase) { updateSwarm(dt); } else { if (swarm && swarm.chase) updateChase(dt);
  vel.x -= vel.x * 10 * dt; vel.z -= vel.z * 10 * dt;
  const fz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touchMove.y;
  //#if tags
  const fx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touchMove.x;
//#elif play orsay bilbao uffizi gugg-ny splat
  const fx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touchMove.x;
//#endif
  { const sm = move ? move.speedMul(fx, fz) : 1; vel.z += Math.max(-1, Math.min(1, fz)) * 60 * sm * dt; vel.x += Math.max(-1, Math.min(1, fx)) * 60 * sm * dt; }
  const prevPos = camera.position.clone();
  controls.moveRight(vel.x * dt); controls.moveForward(vel.z * dt);
  if (!walkable(camera.position.x, camera.position.z)) {
    if (walkable(camera.position.x, prevPos.z)) camera.position.z = prevPos.z;
    else if (walkable(prevPos.x, camera.position.z)) camera.position.x = prevPos.x;
    else { camera.position.x = prevPos.x; camera.position.z = prevPos.z; }
  }
  for (const [px, pz] of pillars) { const dx = camera.position.x - px, dz = camera.position.z - pz, d = Math.hypot(dx, dz); if (d < 0.75 && d > 0) { camera.position.x = px + dx / d * 0.75; camera.position.z = pz + dz / d * 0.75; } }
//#if play orsay bilbao uffizi tags
//#elif gugg-ny splat
  if (!walkable(camera.position.x, camera.position.z)) { camera.position.x = prevPos.x; camera.position.z = prevPos.z; } // (pillar push into a wall)
  if (!ride) curH = floorH(camera.position.x, camera.position.z); // walking up/down the spiral
//#endif
  { const dx = camera.position.x - GATE.pos.x, dz = camera.position.z - GATE.pos.z, along = Math.abs(dx * GATE.n.z - dz * GATE.n.x), out = dx * GATE.n.x + dz * GATE.n.z;
//#if tags
    if (along < 0.7 && out < 0.62 && out > -0.35 && !chaosActive) { console.info('[jump] walked into the realm slipgate'); enterGate(); } }
//#elif play orsay bilbao uffizi gugg-ny splat
    if (along < 0.7 && out < 0.62 && !chaosActive) { console.info('[jump] walked into the realm slipgate'); enterGate(); } }
//#endif
  { const dx = camera.position.x - CHK.pos.x, dz = camera.position.z - CHK.pos.z, along = Math.abs(dx * CHK.n.z - dz * CHK.n.x), out = dx * CHK.n.x + dz * CHK.n.z;
//#if tags
    if (CHK.bubble) { if (Math.hypot(dx, dz) < CHK.bubble.trig && !chaosActive) goCheckout('touched the checkout bubble'); } // #290: bounded, round
    else if (along < 0.7 && out < 0.62 && out > -0.35 && !chaosActive) goCheckout('walked into the checkout gate'); }
//#elif play orsay bilbao uffizi gugg-ny splat
    if (along < 0.7 && out < 0.62 && !chaosActive) goCheckout('walked into the checkout gate'); }
//#endif
//#if splat
  { const dx = camera.position.x - DUN.pos.x, dz = camera.position.z - DUN.pos.z, along = Math.abs(dx * DUN.n.z - dz * DUN.n.x), out = dx * DUN.n.x + dz * DUN.n.z;
    dunMat.uniforms.uTime.value = performance.now() / 1000 + 3; if (along < (DUN.fill ? DUN.fill.w / 2 : 0.75 * DUN.s) && out < 0.62 && !chaosActive) goDungeon(); }
//#endif
//#if play orsay
  if (!fall) camera.position.y = EYE + floorH(camera.position.x, camera.position.z) + (move ? move.bob() : Math.abs(Math.sin(now / 120)) * Math.min(0.06, vel.length() * 0.02)); // head bob
//#elif bilbao uffizi gugg-ny splat tags
  if (!fall && !ride) camera.position.y = EYE + floorH(camera.position.x, camera.position.z) + (move ? move.bob() : Math.abs(Math.sin(now / 120)) * Math.min(0.06, vel.length() * 0.02)); // head bob
//#endif
  }
//#if tags
  // The welcome hands over to the offer panel (CONTROLS / Tour / Walk around), which pauses movement, so the walk-in checks above
  // are skipped while it is up. A visitor cannot move then, but if the camera is placed inside the checkout bubble while the offer
  // waits (only a placement moves it), that is still walking into the checkout: count it. Only when the camera moved since the last
  // frame, so standing still on the panel never jumps; tour glides and reading pauses stay excluded.
  if (((window.game && window.game.freeze) || window.__reading) && window.__tour && window.__tour.phase === 'offer' && !(window.__bountyViewer && window.__bountyViewer.open)) {
    const moved = offerPrev && Math.hypot(camera.position.x - offerPrev[0], camera.position.z - offerPrev[1]) > 1e-4;
    if (moved && CHK.bubble && Math.hypot(camera.position.x - CHK.pos.x, camera.position.z - CHK.pos.z) < CHK.bubble.trig && !chaosActive) goCheckout('touched the checkout bubble');
  }
  offerPrev = [camera.position.x, camera.position.z];
//#endif
  books.update(dt);
//#if tags
  TAGS.update(dt, camera, { say }); // Neural Dance canvas, fountain jets, minimap, museum gates
//#endif
  holo.update(dt, now, roomAt(camera.position.x, camera.position.z).id);
  if (!swarm && !fall) for (const d of HOLO_DEFS) { const dx = camera.position.x - d.x, dz = camera.position.z - d.z, q = Math.hypot(dx, dz); if (q < 0.6 && q > 0) { camera.position.x = d.x + dx / q * 0.6; camera.position.z = d.z + dz / q * 0.6; } }
  if (!holoFps.done) { holoFps.n++; holoFps.t += dt; if (holoFps.t > 6) { holoFps.done = true; if (holoFps.n / holoFps.t < 24) holo.setLowStill(true); } }
  // balls
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i]; b.v.y -= 0.8 * dt; b.life -= dt;
    const step = b.v.clone().multiplyScalar(dt);
    ray.set(b.m.position, step.clone().normalize()); ray.far = step.length();
    const h = ray.intersectObjects(hitTargets(), false)[0];
    b.m.position.add(step);
//#if play
    const bx = b.m.position.x, bz = b.m.position.z, inside = [...ROOMS, ...HALLS].some(r => bx > r.minX - 0.6 && bx < r.maxX + 0.6 && bz > r.minZ - 0.6 && bz < r.maxZ + 0.6);
    const out = !inside || b.m.position.y < 0 || b.m.position.y > RH;
//#elif orsay bilbao
    const bx = b.m.position.x, bz = b.m.position.z, inNave = bx > NV.minX && bx < NV.maxX && bz > NV.minZ && bz < NV.maxZ, inside = inNave || [...ROOMS, ...HALLS].some(r => bx > r.minX - 0.6 && bx < r.maxX + 0.6 && bz > r.minZ - 0.6 && bz < r.maxZ + 0.6);
    const out = !inside || b.m.position.y < 0 || b.m.position.y > (inNave ? NAVE.apex : RH);
//#elif uffizi tags
    const bx = b.m.position.x, bz = b.m.position.z, inNave = bx > NV.minX && bx < NV.maxX && bz > NV.minZ && bz < NV.maxZ, inside = inNave || [...ROOMS, ...HALLS, ...L.corr].some(r => bx > r.minX - 0.6 && bx < r.maxX + 0.6 && bz > r.minZ - 0.6 && bz < r.maxZ + 0.6);
    const out = !inside || b.m.position.y < 0 || b.m.position.y > (inNave ? NAVE.apex : L.corr.some(c => bx > c.minX && bx < c.maxX && bz > c.minZ && bz < c.maxZ) ? 6.5 : RH);
//#elif gugg-ny splat
    const bx = b.m.position.x, bz = b.m.position.z, by = b.m.position.y, inRot = Math.hypot(bx, bz) < Ro(Math.max(0, by)) + 0.6, inside = inRot || [...ROOMS, ...HALLS].some(r => bx > r.minX - 0.6 && bx < r.maxX + 0.6 && bz > r.minZ - 0.6 && bz < r.maxZ + 0.6);
    const out = !inside || by < 0 || by > (inRot ? NAVE.apex : RH);
//#endif
    if (h) splat(h);
    if (h || out || b.life < 0) { scene.remove(b.m); balls.splice(i, 1); }
  }
  ray.far = Infinity;
  // splats + elves
  for (let i = splats.length - 1; i >= 0; i--) {
    const s = splats[i]; s.t += dt; const k = s.t / s.dur;
    if (s.swarm && s.t >= 3 && !swarm && !chaosActive) {
      if (swarmCount >= 2) { // 3rd trigger: the elves chase you, catch you and drag you to the slipgate (no more eruption)
        swarmCount = 0; splats.forEach(q => { q.group.remove(q.d, ...q.elves); }); splats.length = 0; startSwarm(true); break;
      } else startSwarm();
    }
    if (s.swarm || s.inSwarm) {
      s.elves.forEach(e => e.visible = false);
      if (s.inSwarm) { const f = Math.min(1, Math.max(0, (swarm ? swarm.t : 99) - 2.5) / 3); s.d.material.opacity = 1 - f; if (f >= 1) { s.group.remove(s.d, ...s.elves); splats.splice(i, 1); } }
      continue;
    }
    // timeline: 0-3s splat sits; 3-3.8 elves peek out from behind frame edges; 3.8-4.4 hop onto splat;
    // 4.4-6.6 scrub while splat fades; 6.6-7.2 back to edge; 7.2-8 slide back behind the painting
    if (s.said === undefined && false) {}
    const t = s.t, fade = Math.min(1, Math.max(0, (t - 4.4) / 2.2));
    s.d.material.opacity = 1 - fade; { const pop = t < 0.18 ? 0.55 + 0.45 * Math.sin(t / 0.18 * 1.5708) * 1.06 : 1, sc = pop * (1 - fade * 0.4); s.d.scale.set(Math.sign(s.d.scale.x) * sc, sc, 1); }
    if (t > 3 && !s.said) { s.said = 1; say('MACHINE ELVES DEPLOYED: SCRUBBING...'); }
    s.elves.forEach((e, j) => {
      const u = e.userData; e.visible = t > 3;
      const scrub = u.base.clone().add(new THREE.Vector3(Math.cos(u.a + t * 1.5) * 0.28, Math.sin(u.a + t * 1.1) * 0.12 - 0.15, 0.3));
      const L = (a, b, x) => a.clone().lerp(b, Math.min(1, Math.max(0, x)));
      if (t < 3.8) e.position.copy(L(u.hide, u.peek, (t - 3) / 0.8));
      else if (t < 4.4) e.position.copy(L(u.peek, scrub, (t - 3.8) / 0.6)).setZ(0.25);
      else if (t < 6.6) e.position.copy(scrub);
      else if (t < 7.2) e.position.copy(L(scrub, u.peek, (t - 6.6) / 0.6)).setZ(0.25);
      else e.position.copy(L(u.peek, u.hide, (t - 7.2) / 0.8));
      e.scale.setScalar(Math.max(0.05, Math.min(1, (t - 3) / 0.8, (8 - t) / 0.8)));
      animateElf(e, t < 3.8 ? 'peek' : t < 4.4 ? 'walk' : t < 6.6 ? 'scrub' : 'retreat', t, camera, dt);
    });
    if (k >= 1) { s.group.remove(s.d, ...s.elves); splats.splice(i, 1); }
  }
  // buy lift-off
  for (let i = lifts.length - 1; i >= 0; i--) {
    const l = lifts[i]; l.t += dt; const g = l.p.group, k = Math.min(1, l.t / 2.2);
    g.position.copy(l.from); g.rotation.y = l.rot; g.translateZ(k * 1.2);
    g.position.y = l.from.y + Math.sin(k * Math.PI) * 0.4 + k * k * 1.5;
    g.rotation.y = l.rot + k * Math.PI * 2; g.scale.setScalar(1 - k * 0.85);
    if (k >= 1) { g.visible = false; l.p.state = 'cart'; lifts.splice(i, 1); } // #155: no floating IN CART label
  }
  recoil = Math.max(0, recoil - dt * 5); fling = Math.max(0, fling - Math.min(dt, 0.05)); drawWeapon(); if (shopScan) shopScan.update(dt, weapon === 1 && !leaving && !window.__paused, hitTargets());
  if ((msgT -= dt) < 0) msgEl.textContent = '';
  if ((cullT -= dt) < 0) { cullT = 0.25; updateNearby(); }
//#if play
  torchLights.forEach(l => { const t = l.userData.t; if (!t) return; const f = 0.75 + 0.25 * Math.sin(now / 70 + t.ph) * Math.sin(now / 130 + t.ph * 2); l.intensity = TORCH_I * f; t.flame.scale.y = 0.8 + f * 0.5; });
//#elif orsay bilbao uffizi gugg-ny splat tags
  torchLights.forEach(l => { const t = l.userData.t; if (!t) return; l.intensity = TORCH_I; });
//#endif
  LAVA.offset.x = (now / 8000) % 1; gateMat.uniforms.uTime.value = now / 1000; chkMat.uniforms.uTime.value = now / 1000 + 7; CHK.light.intensity = 14 + 3 * Math.sin(now / 300); GATE.light.intensity = 14 + 4 * Math.sin(now / 90) * Math.sin(now / 37); { const f = 0.88 + 0.12 * Math.sin(now / 420) + (Math.sin(now / 53) > 0.985 ? -0.25 : 0); GATE.sign.material.color.setScalar(f); }
//#if play
  pitTex.offset.set((now / 20000) % 1, (now / 31000) % 1); pitTex2.offset.set(-(now / 26000) % 1, (now / 17000) % 1);
//#elif orsay
  if (NAVE.clock && (clockT -= dt) < 0) { clockT = 0.25; NAVE.clock.tick(); }
//#elif bilbao uffizi gugg-ny splat tags
  updateLifts(dt);
//#endif
  pitLights.forEach((l, k) => l.intensity = (HIGH ? 22 : 12) * (0.85 + 0.15 * Math.sin(now / 600 + k * 2)));
  elfUniforms.uTime.value = now / 1000; tickElfMaterials(now);
  const pulse = swarm ? Math.min(1, swarm.t / 1.5) * (swarm.t < 8 ? 1 : Math.max(0, 9 - swarm.t)) : 0;
  elfUniforms.uPulse.value = pulse;
  canvas.style.filter = pulse > 0.01 ? `saturate(${1 + pulse * (0.6 + 0.4 * Math.sin(now / 180))}) hue-rotate(${pulse * 25 * Math.sin(now / 400)}deg) drop-shadow(${2 * pulse}px 0 rgba(255,0,90,.45)) drop-shadow(${-2 * pulse}px 0 rgba(0,255,220,.45))` : '';
  canvas.style.transform = pulse > 0.01 ? `scale(${1 + 0.012 * pulse * Math.sin(now / 230)}) skewX(${pulse * 0.8 * Math.sin(now / 310)}deg)` : '';
  if (renderer.toneMapping !== THREE.AgXToneMapping) renderer.toneMapping = THREE.AgXToneMapping;
//#if tags
  if (!TAGS.holding()) { pipeline.render(); renderer.setRenderTarget(null); renderer.clearDepth(); if (!window.__reading && !window.__tourHud) renderer.render(vmScene, vmCam); }
//#elif play orsay bilbao uffizi gugg-ny splat
  pipeline.render(); renderer.setRenderTarget(null); renderer.clearDepth(); if (!window.__reading && !window.__tourHud) renderer.render(vmScene, vmCam);
//#endif
  fpsTick(now); adaptive(now, (!start || start.style.display === 'none') && !document.hidden);
  window.__frames = (window.__frames || 0) + 1; // read by the black-screen watchdog in index.html
}
//#if play
//#elif orsay
let clockT = 0;
//#elif bilbao uffizi tags
let clockT = 0, ride = null, rideCool = 0;
// glass elevators: step into a cab and it carries you up to the level-3 bridges and back down (the engine has one walkable floor,
// so the upper levels are seen from the ride rather than walked)
function updateLifts(dt) {
  rideCool = Math.max(0, rideCool - dt);
  if (!ride && !chaosActive && !fall && rideCool === 0) for (const l of NAVE.lifts) if (Math.hypot(camera.position.x - l.x, camera.position.z - l.z) < 0.75) { ride = { l, t: 0, t0: performance.now(), x: l.x, z: l.z }; say('GLASS ELEVATOR · UP TO LEVEL 3', 3); break; }
  if (!ride) return; ride.t = (performance.now() - ride.t0) / 1000; const T = ride.t, // wall-clock, so slow frames don't stretch the ride
    up = 7, hold = 6, h = T < up ? 19.5 * (0.5 - 0.5 * Math.cos(Math.PI * T / up)) : T < up + hold ? 19.5 : T < 2 * up + hold ? 19.5 * (0.5 + 0.5 * Math.cos(Math.PI * (T - up - hold) / up)) : 0;
  if (Math.abs(T - up) < dt) say('LEVEL 3 · THE FLOWER IS ABOVE YOU', 3);
  ride.l.cab.position.y = h; camera.position.x = ride.x; camera.position.z = ride.z; camera.position.y = EYE + h; vel.set(0, 0, 0);
  if (T >= 2 * up + hold) { ride.l.cab.position.y = 0; camera.position.y = EYE; ride = null; rideCool = 4; camera.position.x += 1.4; } }
//#elif gugg-ny splat
let clockT = 0, ride = null, rideCool = 0;
// glass lift in the rotunda well: from the rotunda floor up to the top turn (then walk down the ramp, as Wright intended),
// and back down from the bridge at the top. Wall-clock timed.
function updateLifts(dt) {
  rideCool = Math.max(0, rideCool - dt); const cp = camera.position;
  if (!ride && !chaosActive && !fall && !swarm && rideCool === 0) for (const l of NAVE.lifts) {
    if (curH < 0.3 && Math.hypot(cp.x - l.x, cp.z - l.z) < 0.75) { ride = { l, up: true, t0: performance.now() }; say('GLASS LIFT · UP TO THE TOP OF THE RAMP', 3); break; }
    if (Math.abs(curH - l.hTop) < 1 && Math.hypot(cp.x - l.call.x, cp.z - l.call.z) < 0.55) { ride = { l, up: false, t0: performance.now(), from: cp.clone() }; say('GLASS LIFT · DOWN TO THE ROTUNDA FLOOR', 3); break; } }
  if (!ride) return; const l = ride.l, T = (performance.now() - ride.t0) / 1000, run = 9, step = 0.9, e = x => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
  vel.set(0, 0, 0); let h, x = l.x, z = l.z;
  if (ride.up) { h = l.hTop * e(T / run); if (T > run) { const k = e((T - run) / step); x = l.x + (l.top.x - l.x) * k; z = l.z + (l.top.z - l.z) * k; }
    if (T > run + step) { cp.x = l.top.x; cp.z = l.top.z; curH = l.hTop; cp.y = EYE + curH; l.cab.position.y = l.hTop; ride = null; rideCool = 3; say('TOP OF THE RAMP · WALK DOWN THROUGH THE SPIRAL', 4); return; } }
  else { if (T < step) { const k = e(T / step); x = ride.from.x + (l.x - ride.from.x) * k; z = ride.from.z + (l.z - ride.from.z) * k; h = l.hTop; } else h = l.hTop * (1 - e((T - step) / run));
    if (T > run + step) { const ox = -l.x / Math.hypot(l.x, l.z) * 1.3, oz = -l.z / Math.hypot(l.x, l.z) * 1.3; cp.x = l.x + ox; cp.z = l.z + oz; curH = 0; cp.y = EYE; l.cab.position.y = 0; ride = null; rideCool = 3; return; } }
  l.cab.position.y = h; cp.x = x; cp.z = z; cp.y = EYE + h; curH = h; }
//#endif
const pipeline = makePipeline(renderer, scene, camera);
// fps sampler (window.game.fps) for tests and the quality toggle
let fpsN = 0, fpsT0 = 0, fpsVal = 0; function fpsTick(now) { fpsN++; if (now - fpsT0 > 1000) { fpsVal = fpsN * 1000 / (now - fpsT0); fpsN = 0; fpsT0 = now; } }
function onResize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); vmCam.aspect = camera.aspect; vmCam.updateProjectionMatrix(); pipeline.setSize(); }
addEventListener('resize', onResize); onResize();
const qcell = document.getElementById('qcell'), QL = { high: 'HQ', medium: 'MQ', low: 'LQ' };
if (qcell) { qcell.textContent = QL[TIER]; qcell.title = 'Graphics quality: ' + TIER + ' (tap to switch: low → medium → high)';
  qcell.addEventListener('click', e => { e.stopPropagation(); setTier(nextTier(TIER)); }); }
// adaptive quality: steps down (never up) when frames stay over ~20 ms; tap the HUD toggle to choose again
let autoLevel = TIER;
const shadowLights = () => [...torchLights, ...pitLights].filter(l => l.castShadow);
function shadowsSmall() { shadowLights().forEach(l => { if (pitLights.includes(l)) { l.castShadow = false; return; } l.shadow.map && l.shadow.map.dispose(); l.shadow.map = null; l.shadow.mapSize.set(256, 256); l.shadow.radius = 1; l.shadow.needsUpdate = true; }); }
function shadowsOff() { shadowLights().forEach(l => l.castShadow = false); renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); }); }
function dprDown() { if (renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); pipeline.setSize(); } }
const STEPS = HIGH ? [() => { pipeline.stepDown && pipeline.stepDown(); GLOWS.forEach(g => g.visible = true); shadowsSmall(); autoLevel = 'medium'; }, () => { dprDown(); shadowsOff(); autoLevel = 'low'; }]
  : MEDIUM ? [() => dprDown(), () => { shadowsOff(); autoLevel = 'low'; }] : [() => dprDown()];
const adaptive = makeAdaptive(STEPS, (i, n) => { if (qcell) qcell.textContent = QL[autoLevel] + '·auto'; window.__autoSteps = i; });
setTimeout(() => pitLights.forEach(l => { if (l.castShadow) l.shadow.needsUpdate = true; }), 3000); // re-bake once everything has loaded
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); window.__glLost = 1; try { window.__texLost = { textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, base: window.__tagsLoad, t: Math.round(performance.now()) }; console.warn('[webglcontextlost]', JSON.stringify(window.__texLost)); } catch (_) {} window.__playFallback && window.__playFallback('lost'); });
loop(); renderCart();

//#if gugg-ny
shopScan = createShopScan({ THREE, scene, camera, paintings, boards, walkable, exempt, unit, rampFloors: true }); // the ramp: test each wall against its own floor level
//#elif play orsay bilbao uffizi splat tags
shopScan = createShopScan({ THREE, scene, camera, paintings, boards, walkable, exempt, unit });
//#endif
// test hooks for headless screenshots
//#if play orsay
window.game = { get move() { return move; }, get weapon() { return weapon; }, get tools() { return tools; }, startSwarm: d => startSwarm(d), get grav() { return grav; }, THREE, holo, books, splatLog, get fps() { return fpsVal; }, tier: TIER, get autoLevel() { return autoLevel; }, get autoSteps() { return window.__autoSteps || 0; }, get pipelineLevel() { return pipeline.level; }, ceilings, ROOMS, walkable, roomAt, get nPaintings() { return paintings.length; }, get chaosActive() { return chaosActive; }, get chaosT() { return chaos.state ? chaos.state.t : -1; }, get lastChaos() { return lastChaos; }, get swarmCount() { return swarmCount; }, setSwarmCount: n => { swarmCount = n; }, renderer, camera, makeElf, animateElf, scene, splats, get swarm() { return swarm; }, get hits() { return hitCount; }, get distinct() { return hitSet.size; }, setWeapon, fire, paintings, goTo, get pausedPortrait() { return portraitMQ.matches; }, CHK, showCart, get cartOpen() { return cartEl.classList.contains('open'); }, windowSpots, PIT, GATE, get gateTrips() { return gateTrips; }, get falling() { return !!fall; }, LABELS, boards, get shownLabels() { return LABELS.filter(l => l.shown).length; }, lookAt: (i, dist = 3.5) => {
//#elif bilbao uffizi tags
window.game = { get move() { return move; }, get weapon() { return weapon; }, get tools() { return tools; }, startSwarm: d => startSwarm(d), get grav() { return grav; }, THREE, holo, books, splatLog, get fps() { return fpsVal; }, tier: TIER, get autoLevel() { return autoLevel; }, get autoSteps() { return window.__autoSteps || 0; }, get pipelineLevel() { return pipeline.level; }, ceilings, ROOMS, walkable, roomAt, get nPaintings() { return paintings.length; }, get chaosActive() { return chaosActive; }, get chaosT() { return chaos.state ? chaos.state.t : -1; }, get lastChaos() { return lastChaos; }, get swarmCount() { return swarmCount; }, setSwarmCount: n => { swarmCount = n; }, renderer, camera, makeElf, animateElf, scene, splats, get swarm() { return swarm; }, get hits() { return hitCount; }, get distinct() { return hitSet.size; }, setWeapon, fire, paintings, goTo, get pausedPortrait() { return portraitMQ.matches; }, CHK, showCart, get cartOpen() { return cartEl.classList.contains('open'); }, windowSpots, PIT, GATE, get gateTrips() { return gateTrips; }, get riding() { return ride ? +ride.l.cab.position.y.toFixed(1) : -1; }, NAVE, get falling() { return !!fall; }, LABELS, boards, get shownLabels() { return LABELS.filter(l => l.shown).length; }, lookAt: (i, dist = 3.5) => {
//#elif gugg-ny splat
window.game = { get move() { return move; }, get weapon() { return weapon; }, get tools() { return tools; }, startSwarm: d => startSwarm(d), get grav() { return grav; }, THREE, holo, books, splatLog, get fps() { return fpsVal; }, tier: TIER, get autoLevel() { return autoLevel; }, get autoSteps() { return window.__autoSteps || 0; }, get pipelineLevel() { return pipeline.level; }, ceilings, ROOMS, walkable, roomAt, get nPaintings() { return paintings.length; }, get chaosActive() { return chaosActive; }, get chaosT() { return chaos.state ? chaos.state.t : -1; }, get lastChaos() { return lastChaos; }, get swarmCount() { return swarmCount; }, setSwarmCount: n => { swarmCount = n; }, renderer, camera, makeElf, animateElf, scene, splats, get swarm() { return swarm; }, get hits() { return hitCount; }, get distinct() { return hitSet.size; }, setWeapon, fire, paintings, goTo, get pausedPortrait() { return portraitMQ.matches; }, CHK, showCart, get cartOpen() { return cartEl.classList.contains('open'); }, windowSpots, PIT, GATE, get gateTrips() { return gateTrips; }, get riding() { return ride ? +ride.l.cab.position.y.toFixed(1) : -1; }, get curH() { return curH; }, floorCands, floorNear, GG, NAVE, get falling() { return !!fall; }, LABELS, boards, get shownLabels() { return LABELS.filter(l => l.shown).length; }, lookAt: (i, dist = 3.5) => {
//#endif
  const g = paintings[i].group; const n = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
//#if play orsay bilbao uffizi tags
  camera.position.copy(g.position).addScaledVector(n, dist); camera.position.y = EYE + floorH(camera.position.x, camera.position.z); camera.lookAt(g.position.x, g.position.y, g.position.z); updateNearby(true); // test hook: refresh visibility after the jump
}, view: (x, z, tx, tz) => { camera.position.set(x, EYE + floorH(x, z), z); camera.lookAt(tx, EYE, tz); updateNearby(true); }, saveState: () => saveState(), hideStart: () => { window.__test = 1; if (start) start.style.display = 'none'; } };
//#elif gugg-ny splat
  camera.position.copy(g.position).addScaledVector(n, dist); curH = floorNear(camera.position.x, camera.position.z, g.position.y - 1.7); camera.position.y = EYE + curH; camera.lookAt(g.position.x, g.position.y, g.position.z); updateNearby(true);
}, view: (x, z, tx, tz, h = 0, ty) => { curH = floorNear(x, z, h); camera.position.set(x, EYE + curH, z); camera.lookAt(tx, ty === undefined ? EYE + curH : ty, tz); updateNearby(true); }, hideStart: () => { window.__test = 1; if (start) start.style.display = 'none'; } };
//#endif
//#if splat
// #212 picker hooks (splat rooms only): bring any catalog painting into the scene / take it out again (local only, nothing is saved)
window.game.addPainting = data => addPainting(data, paintings.length); window.game.base = BASE;
window.game.removePainting = p => { const k = paintings.indexOf(p); if (k >= 0) paintings.splice(k, 1); p.group.removeFromParent(); p.state = 'gone'; };
//#endif
// ?resume=1: restore the spot, view and state saved before visiting a product page
if (new URLSearchParams(location.search).get('resume') === '1') {
  try { const st = JSON.parse(sessionStorage.getItem('tjmPlayState') || 'null');
//#if play orsay bilbao uffizi tags
    if (st) { camera.position.fromArray(st.pos); camera.quaternion.fromArray(st.quat); setWeapon(1); swarmCount = st.swarmCount || 0;
//#elif gugg-ny splat
    if (st) { camera.position.fromArray(st.pos); curH = floorNear(camera.position.x, camera.position.z, camera.position.y - EYE); camera.quaternion.fromArray(st.quat); setWeapon(1); swarmCount = st.swarmCount || 0;
//#endif
      (st.cart || []).forEach(slug => { if (/^print-/.test(slug)) { const o = paintings.find(q => { const e = shopScan && shopScan.shopEntry(q.data.slug); return e && e.pr && e.pr.id === slug; }); if (o && !cart.some(c => c.slug === slug)) cart.push(printItem(o.data, shopScan.shopEntry(o.data.slug).pr)); return; } const p = paintings.find(q => q.data.slug === slug); if (p && p.state === 'wall') { p.state = 'cart'; p.group.visible = false; cart.push(p.data); } });
      renderCart(); updateNearby(); start.querySelector('p').textContent = 'TAP / CLICK TO RESUME'; window.__resumed = st; }
  } catch (e) {}
}

setWeapon(1); // the Buy Scanner is held by default (here, after everything it touches is initialised)
window.__museumCart = { count: () => cart.length, go: () => goCheckout('cart button'), get leaving() { return leaving; } };

//#if tags
// #251 hooks (HOOKS.md): player pose (yaw 0 = facing +z, increasing toward +x), then minimap + optional garden
{ const f = new THREE.Vector3(); window.game.player = () => { camera.getWorldDirection(f); return { x: camera.position.x, z: camera.position.z, y: camera.position.y, yaw: Math.atan2(f.x, f.z) }; }; }
TAGS.finish(window.game);
// #267 guided tour: only galleries whose museum.config sets MUSEUM.tour (the tag gallery) load it
import('./museum.config.js').then(({ MUSEUM }) => { if (MUSEUM.tour) import('./tour.js').then(m => m.installTour(window.game)).catch(e => console.warn('[tour]', e)); else import('./guideSkin.js').then(m => m.installGuideSkin()).catch(e => console.warn('[guide]', e)); }); // #1057: keep the ostrich guide without the tour
//#endif
