// #1086 (TJ): Gallery mode / Open park mode — smoothly lowers the 6 solid inner walls
// between hexagon cells into open elliptical arches supported by structural Tuscan columns
// at every hexagon vertex / wall junction. Paintings, plaques, and lamps on lowering walls
// ride down and fade out, stay non-clickable/non-buyable while hidden, and return to exact
// original position and opacity in Gallery mode.
import { WALL_H, FULL_SPRING, FULL_APEX, MARGIN, segDist } from './tags-world.js';

const DURATION = 2.5; // seconds, eased
const DROP_DIST = FULL_APEX + 0.18; // sinks completely below floor
const KNEE_T = 0.85; // wall top height <= ~0.55m -> passable
const NO_HIT_T = 0.15; // non-clickable / non-buyable while fading/hidden
const HIDE_T = 0.72; // fully faded out & hidden

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Guarded registry shared with feat/helix-dome-entrance control panel
export function ensureToggleRegistry() {
  if (typeof window === 'undefined') return null;
  if (!window.helixToggles) {
    const items = new Map();
    const listeners = new Set();
    window.helixToggles = {
      items,
      register(def) {
        if (!def || !def.name) return def;
        items.set(def.name, def);
        listeners.forEach(fn => { try { fn('register', def); } catch {} });
        return def;
      },
      get(name) { const d = items.get(name); return d ? d.get() : undefined; },
      set(name, val) {
        const d = items.get(name);
        if (!d) return;
        d.set(val);
        listeners.forEach(fn => { try { fn('change', d, val); } catch {} });
      },
      list(group) { const all = [...items.values()]; return group ? all.filter(d => d.group === group) : all; },
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    };
  }
  return window.helixToggles;
}

export function installOpenPark({ THREE, root, W, roomColors, wallMat, travMat, geoBox, segN, archShape, outerPlinthInfo, LOW }) {
  const parkWalls = W.openParkWalls || [];
  const hexCols = W.hexColumns || [];
  const getRoomMat = id => (roomColors ? roomColors.getMat(id) : wallMat);

  // 1. Structural Tuscan columns at every hexagon vertex / wall junction (42 vertices -> 3 InstancedMeshes = 3 draws)
  // Always standing in both Gallery mode and Open park mode; solid for collision via W.colliders (r = 0.14m).
  if (hexCols.length) {
    const seg = LOW ? 10 : 16;
    const baseH = 0.22, capH = 0.18, shaftH = WALL_H - baseH - capH;
    const gBase = new THREE.CylinderGeometry(0.155, 0.175, baseH, seg);
    const gShaft = new THREE.CylinderGeometry(0.125, 0.142, shaftH, seg);
    const gCap = new THREE.CylinderGeometry(0.175, 0.135, capH, seg);
    const colBaseMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.02 });
    const colShaftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 });
    const imBase = new THREE.InstancedMesh(gBase, colBaseMat, hexCols.length);
    const imShaft = new THREE.InstancedMesh(gShaft, colShaftMat, hexCols.length);
    const imCap = new THREE.InstancedMesh(gCap, colBaseMat, hexCols.length);
    imBase.name = 'hexColBase'; imShaft.name = 'hexColShaft'; imCap.name = 'hexColCap';
    imBase.receiveShadow = imShaft.receiveShadow = imCap.receiveShadow = true;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1);
    hexCols.forEach((c, i) => {
      imBase.setMatrixAt(i, mtx.compose(new THREE.Vector3(c.x, baseH / 2, c.z), q, s1));
      imShaft.setMatrixAt(i, mtx.compose(new THREE.Vector3(c.x, baseH + shaftH / 2, c.z), q, s1));
      imCap.setMatrixAt(i, mtx.compose(new THREE.Vector3(c.x, WALL_H - capH / 2, c.z), q, s1));
    });
    imBase.instanceMatrix.needsUpdate = imShaft.instanceMatrix.needsUpdate = imCap.instanceMatrix.needsUpdate = true;
    root.add(imBase, imShaft, imCap);
    if (roomColors) {
      roomColors.registerColumns(imShaft, hexCols, 'shaft');
      roomColors.registerColumns(imBase, hexCols, 'trim');
      roomColors.registerColumns(imCap, hexCols, 'trim');
    }
  }

  // 2. Arch heads (two-sided room-colored tympana + side piers) & animated room-colored wall infills + travertine arch rings
  const wOpen = 7.75, sp = FULL_SPRING, rise = FULL_APEX - FULL_SPRING;
  const ex = (sh, depth) => {
    const e = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: segN });
    e.translate(0, 0, -depth / 2);
    return e;
  };

  // Thin half-thickness slabs (0.025m) so each side of a shared hex wall displays its own room's color
  const tymHalfGeo = ex(archShape(wOpen, sp, WALL_H, null, rise), 0.025);
  const infillShape = new THREE.Shape();
  infillShape.moveTo(-wOpen / 2, 0);
  infillShape.lineTo(wOpen / 2, 0);
  infillShape.lineTo(wOpen / 2, sp);
  infillShape.absellipse(0, sp, wOpen / 2, rise, 0, Math.PI, false);
  infillShape.lineTo(-wOpen / 2, 0);
  infillShape.closePath();
  const infillHalfGeo = ex(infillShape, 0.025);
  const ringGeo = ex(archShape(wOpen, sp, 0, wOpen / 2 + 0.2, rise), 0.14);

  const imRing = parkWalls.length ? new THREE.InstancedMesh(ringGeo, travMat, parkWalls.length) : null;
  if (imRing) { imRing.name = 'openParkArchRing'; imRing.receiveShadow = true; imRing.frustumCulled = false; root.add(imRing); }

  const wallTransforms = [];
  const infillMeshes = [];
  for (let i = 0; i < parkWalls.length; i++) {
    const pw = parkWalls[i];
    const ry = -Math.atan2(pw.tz, pw.tx);
    const roomA = pw.rooms[0], roomB = pw.rooms[1] || roomA;
    // segs[0].nx,nz points outward from roomA toward roomB -> roomA face sits at -0.013*n, roomB face at +0.013*n
    const sides = [
      { roomId: roomA, offN: -0.013 },
      { roomId: roomB, offN: 0.013 },
    ];
    for (const { roomId, offN } of sides) {
      const mat = getRoomMat(roomId);
      const sx = pw.x + pw.nx * offN, sz = pw.z + pw.nz * offN;
      // Static tympanum ('overdoor' name so #481 merges per material)
      const tym = new THREE.Mesh(tymHalfGeo, mat);
      tym.position.set(sx, 0, sz);
      tym.rotation.y = ry;
      tym.receiveShadow = true;
      tym.name = 'overdoor';
      root.add(tym);

      // Animated infill face matching this room's color
      const inf = new THREE.Mesh(infillHalfGeo, mat);
      inf.position.set(sx, 0, sz);
      inf.rotation.y = ry;
      inf.receiveShadow = true;
      inf.name = 'openParkInfill';
      root.add(inf);
      infillMeshes.push(inf);

      // Static 0.25m side wall stubs bridging the column to the arch spring line
      const stubW = Math.max(0.25, (pw.fullLen - wOpen) / 2) + 0.02;
      for (const sd of [-1, 1]) {
        const offT = sd * (wOpen / 2 + stubW / 2 - 0.01);
        const stub = new THREE.Mesh(geoBox, mat);
        stub.position.set(sx + pw.tx * offT, sp / 2, sz + pw.tz * offT);
        stub.rotation.y = ry;
        stub.scale.set(stubW, sp, 0.025);
        stub.receiveShadow = true;
        stub.name = 'openParkPier';
        root.add(stub);
      }
    }

    wallTransforms.push({ pw, ry, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)) });
  }

  // State
  const qs = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const parkParam = qs.get('park');
  const startOpen = parkParam === '1' || parkParam === 'true';
  const startMid = parkParam === 'mid';

  const state = {
    rawT: startMid ? 0.5 : (startOpen ? 1 : 0),
    target: startMid ? 0.5 : (startOpen ? 1 : 0),
    eased: startMid ? 0.5 : (startOpen ? 1 : 0),
    dirty: true,
    wasPassable: startOpen,
    mapOpen: startOpen || startMid,
  };

  const boundPaintings = [];
  let gameRef = null, mmRef = null, baseDoorsRef = null;
  const parkDoors = parkWalls.map(pw => ({
    x: pw.x, z: pw.z, nx: pw.nx, nz: pw.nz, width: wOpen, kind: 'room', room: pw.rooms[0], to: pw.rooms[1] || 'court',
  }));

  const mtx = new THREE.Matrix4(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  const Z0 = new THREE.Matrix4().makeScale(0, 0, 0);

  function collectMatEntry(mesh) {
    if (!mesh || !mesh.material || Array.isArray(mesh.material)) return null;
    const m = mesh.material;
    return { mat: m, origTransparent: !!m.transparent, origOpacity: m.opacity == null ? 1 : m.opacity };
  }

  function applyState(eased) {
    state.eased = eased;
    const dropY = eased * DROP_DIST;
    const ringScaleZ = Math.min(1, eased / 0.35);

    // 1. Update animated room-colored wall infills + arch rings
    const fullyDown = eased >= 0.999;
    for (let i = 0; i < infillMeshes.length; i++) {
      const m = infillMeshes[i];
      m.visible = !fullyDown;
      m.position.y = -dropY;
    }
    if (imRing) {
      for (let i = 0; i < wallTransforms.length; i++) {
        const { pw, q } = wallTransforms[i];
        if (ringScaleZ < 0.01) {
          imRing.setMatrixAt(i, Z0);
        } else {
          pos.set(pw.x, 0, pw.z);
          scl.set(1, 1, ringScaleZ);
          imRing.setMatrixAt(i, mtx.compose(pos, q, scl));
        }
      }
      imRing.instanceMatrix.needsUpdate = true;
    }

    // 2. Sink any courtyard-side outerPlinth pieces belonging to lowering walls
    if (outerPlinthInfo && outerPlinthInfo.im && outerPlinthInfo.parkIndices.length) {
      const { im, list, H, D, parkIndices } = outerPlinthInfo;
      const pq = new THREE.Quaternion(), pe = new THREE.Euler();
      for (const idx of parkIndices) {
        const p = list[idx];
        if (fullyDown) {
          im.setMatrixAt(idx, Z0);
        } else {
          pos.set(p.x, H / 2 - eased * (H + 0.14), p.z);
          pq.setFromEuler(pe.set(0, p.ry, 0));
          scl.set(p.L, H, D);
          im.setMatrixAt(idx, mtx.compose(pos, pq, scl));
        }
      }
      im.instanceMatrix.needsUpdate = true;
    }

    // 3. Collision state (solid until below knee height)
    const isPassable = eased >= KNEE_T;
    for (const pw of parkWalls) {
      for (const w of pw.segs) w.parkOpen = isPassable;
    }
    if (state.wasPassable && !isPassable && gameRef && gameRef.camera) {
      const cp = gameRef.camera.position;
      for (const pw of parkWalls) {
        const w = pw.segs[0];
        if (!w) continue;
        const d = segDist(cp.x, cp.z, w.x0, w.z0, w.x1, w.z1);
        if (d < MARGIN + 0.22) {
          const side = ((cp.x - pw.x) * pw.nx + (cp.z - pw.z) * pw.nz) >= 0 ? 1 : -1;
          const push = (MARGIN + 0.26) - d;
          cp.x += pw.nx * side * push;
          cp.z += pw.nz * side * push;
        }
      }
    }
    state.wasPassable = isPassable;

    // 4. Paintings, plaques, and lamps on lowering walls ride down and fade out
    const fade = Math.max(0, Math.min(1, 1 - eased / HIDE_T));
    const noHit = eased > NO_HIT_T;
    const hidden = eased >= HIDE_T;
    for (const bp of boundPaintings) {
      const p = bp.p;
      if (p.state !== 'wall') continue;
      p.group.position.y = eased === 0 ? bp.origY : (bp.origY - dropY);
      p._parkNoHit = noHit;
      p._parkHidden = hidden;
      if (hidden) {
        p.group.visible = false;
      } else if (eased === 0) {
        p.group.visible = true;
      }
      for (const me of bp.mats) {
        if (eased === 0) {
          me.mat.transparent = me.origTransparent;
          me.mat.opacity = me.origOpacity;
        } else {
          me.mat.transparent = true;
          me.mat.opacity = me.origOpacity * fade;
        }
      }
    }

    // 5. Minimap reflects open state
    const mapOpen = eased >= 0.5;
    if (mmRef && baseDoorsRef && mapOpen !== state.mapOpen) {
      state.mapOpen = mapOpen;
      mmRef.setData({ doors: mapOpen ? [...baseDoorsRef, ...parkDoors] : baseDoorsRef });
    }

    updateButton();
    state.dirty = false;
  }

  let btn = null;
  function updateButton() {
    if (!btn) return;
    const open = state.target > 0.5;
    const moving = Math.abs(state.rawT - state.target) > 0.01;
    btn.textContent = moving ? (open ? 'Opening Park...' : 'Closing Park...') : (open ? 'Open Park' : 'Gallery Mode');
    btn.setAttribute('aria-pressed', String(open));
    btn.style.background = open
      ? 'linear-gradient(135deg,#3e6e48,#264c31)'
      : 'linear-gradient(135deg,#8a5a3a,#5a3924)';
  }

  if (typeof document !== 'undefined' && document.body) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'openParkToggle';
    btn.title = 'Toggle Gallery / Open Park mode (P)';
    btn.style.cssText =
      'position:fixed;top:calc(96px + env(safe-area-inset-top));right:calc(10px + env(safe-area-inset-right));z-index:32;' +
      'padding:7px 12px;border-radius:999px;border:1.5px solid #d9c9a3;color:#fff6e5;font:600 12px/1 system-ui,sans-serif;' +
      'letter-spacing:.02em;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.38);touch-action:manipulation;user-select:none';
    btn.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      setOpenPark(!(state.target > 0.5));
      btn.blur();
    });
    document.body.appendChild(btn);
    updateButton();

    addEventListener('keydown', e => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if ((e.key || '').toLowerCase() === 'p') {
        setOpenPark(!(state.target > 0.5));
      }
    });
  }

  function setOpenPark(v) {
    state.target = v ? 1 : 0;
    state.dirty = true;
    updateButton();
  }

  function setProgress(t) {
    const c = Math.max(0, Math.min(1, Number(t) || 0));
    state.rawT = c;
    state.target = c;
    applyState(c);
  }

  const reg = ensureToggleRegistry();
  if (reg) {
    reg.register({
      name: 'openParkMode',
      label: 'Open park mode',
      group: 'gallery',
      type: 'toggle',
      default: false,
      get: () => state.target > 0.5,
      set: v => setOpenPark(!!v),
    });
  }

  applyState(state.eased);

  function onGame(game, mm, baseDoors) {
    gameRef = game;
    mmRef = mm;
    baseDoorsRef = baseDoors ? [...baseDoors] : null;
    boundPaintings.length = 0;

    for (const p of game.paintings || []) {
      if (!p.data || !p.group) continue;
      const d = p.data;
      let matched = false;
      for (const pw of parkWalls) {
        const w = pw.segs[0];
        if (!w) continue;
        if (segDist(d.x, d.z, w.x0, w.z0, w.x1, w.z1) < 0.45) {
          const dot = Math.abs((d.ix || 0) * pw.nx + (d.iz || 0) * pw.nz);
          if (dot > 0.85) { matched = true; break; }
        }
      }
      if (!matched) continue;
      const mats = [];
      const mCanvas = collectMatEntry(p.mesh); if (mCanvas) mats.push(mCanvas);
      const mPlaque = collectMatEntry(p.plaque); if (mPlaque) mats.push(mPlaque);
      boundPaintings.push({ p, origY: p.group.position.y, mats });
    }

    state.mapOpen = !(state.eased >= 0.5);
    applyState(state.eased);

    if (typeof window !== 'undefined') {
      window.__openPark = {
        get: () => state.target > 0.5,
        set: setOpenPark,
        toggle: () => setOpenPark(!(state.target > 0.5)),
        setProgress,
        getProgress: () => state.eased,
        loweringWalls: parkWalls.length,
        columns: hexCols.length,
        paintingsCount: boundPaintings.length,
      };
    }
  }

  function update(dt) {
    if (Math.abs(state.rawT - state.target) > 1e-4) {
      const step = Math.min(dt || 0.016, 0.1) / DURATION;
      if (state.rawT < state.target) state.rawT = Math.min(state.target, state.rawT + step);
      else state.rawT = Math.max(state.target, state.rawT - step);
      applyState(easeInOutCubic(state.rawT));
    } else if (state.dirty) {
      applyState(easeInOutCubic(state.rawT));
    }
  }

  return { onGame, update, setOpenPark, setProgress, parkWalls, hexCols };
}
