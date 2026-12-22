// #1030 Meme Gene steel helix dark-room annex off the east side of the Kinoteka.
// Two dark-vestibule doorways in the Kinoteka hall east wall (u = +6, v = 13.55 and 22.75)
// mirror the Neural Dance annex on the west wall, forming a walk-around loop with no dead end.
// 4-foot (1.2192 m) steel helix on a 0.88 m dark plinth, 63 internal warm-white rung LEDs,
// local PMREM reflections on folded stainless steel, and an annex-local 63-LED cylindrical
// ambigram shadow map baked directly from the GLB (2048px desktop / 1024px mobile).
// Zero THREE.Light objects added; renderer.shadowMap untouched.
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.__helixAnnex1030boot) return;
  window.__helixAnnex1030boot = true;

  const KINO = { D: [24.819, 14.329], F: [0.866, 0.5], T: [0.4999643302543019, -0.866045996742302], rise: 1.2 };
  const kW = (u, v) => [KINO.D[0] + u * KINO.T[0] + v * KINO.F[0], KINO.D[1] + u * KINO.T[1] + v * KINO.F[1]];
  const kL = (x, z) => { const dx = x - KINO.D[0], dz = z - KINO.D[1]; return [dx * KINO.T[0] + dz * KINO.T[1], dx * KINO.F[0] + dz * KINO.F[1]]; };

  // Dark room sits inside Kinoteka east wing (u = 6..12.7, strictly inside palace wall u = 13, clear of #898 at u >= 18)
  const ROOM = {
    uHall: 6.0, uVest: 7.1, uEast: 12.7,
    vSouth: 12.45, vNorth: 23.85,
    ceilH: 4.2, doorW: 1.8, doorH: 2.7,
    doors: [
      { v: 13.55, label: 'THE PATTERNS THAT PATTERN US · DARK ROOM' },
      { v: 22.75, label: 'THE PATTERNS THAT PATTERN US · DARK ROOM' }
    ],
    cx: 9.9, cz: 18.15,
    plinthH: 0.88, plinthR: 0.34,
    targetH: 1.2192,
    rawH: 3.301390655338764,
    rungs: 63
  };
  const SCALE = ROOM.targetH / ROOM.rawH;
  const GLB_URL = '/play/assets/helix-sculpture-only.glb';

  const RW = ROOM.uEast - ROOM.uVest;   // 5.6 m (x in [-2.8, +2.8])
  const RL = ROOM.vNorth - ROOM.vSouth; // 11.4 m (z in [-5.7, +5.7])
  const HW = RW / 2, HL = RL / 2, CH = ROOM.ceilH;
  const PHI0 = -103.1 * Math.PI / 180;
  const DPHI = -22.5 * Math.PI / 180;

  const VIEWS = {
    'meme-gene': [7.85, 15.8, ROOM.cx, ROOM.cz, 0.02],
    'helix-annex': [7.85, 15.8, ROOM.cx, ROOM.cz, 0.02],
    'kinoteka-helix': [7.85, 15.8, ROOM.cx, ROOM.cz, 0.02],
    'helix-dark-room': [7.85, 15.8, ROOM.cx, ROOM.cz, 0.02],
    'helix-annex-closeup': [9.10, 17.55, ROOM.cx, ROOM.cz, 0.04],
    'helix-annex-door': [2.2, 13.55, 8.5, 13.55, -0.02]
  };

  function inHall(u, v) { return Math.abs(u) < 6.2 && v > 7 && v < 25.2; }
  function inAnnex(u, v) { return u >= 5.85 && u <= ROOM.uEast + 0.2 && v >= ROOM.vSouth - 0.2 && v <= ROOM.vNorth + 0.2; }
  function nearKino(x, z) { const [u, v] = kL(x, z); return u > -22 && u < 24 && v > -4 && v < 36; }

  function spawnView(g, key) {
    const V = VIEWS[key] || VIEWS['meme-gene'];
    const p = kW(V[0], V[1]), t = kW(V[2], V[3]);
    g.view(p[0], p[1], t[0], t[1]);
    if (typeof g.setPitch === 'function') g.setPitch(V[4]);
    g.camera.position.y = KINO.rise + 1.6;
    g.camera.updateMatrixWorld();
  }

  function parseGLB(T, buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not glb');
    let off = 12, json = null, bin = null;
    while (off + 8 <= buf.byteLength) {
      const len = dv.getUint32(off, true), typ = dv.getUint32(off + 4, true);
      const slice = buf.slice(off + 8, off + 8 + len);
      if (typ === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(slice));
      else if (typ === 0x004E4942) bin = slice;
      off += 8 + ((len + 3) & ~3);
    }
    const acc = json.accessors, views = json.bufferViews;
    function readAcc(ai) {
      const a = acc[ai], v = views[a.bufferView];
      const base = (v.byteOffset || 0) + (a.byteOffset || 0);
      const n = a.type === 'VEC3' ? 3 : a.type === 'VEC2' ? 2 : 1;
      const cs = a.componentType === 5126 ? 4 : a.componentType === 5125 ? 4 : 2;
      const stride = v.byteStride || (n * cs);
      const dvB = new DataView(bin);
      const out = a.componentType === 5126 ? new Float32Array(a.count * n)
        : a.componentType === 5125 ? new Uint32Array(a.count * n)
        : new Uint16Array(a.count * n);
      for (let i = 0; i < a.count; i++) {
        for (let k = 0; k < n; k++) {
          const o = base + i * stride + k * cs;
          out[i * n + k] = a.componentType === 5126 ? dvB.getFloat32(o, true)
            : a.componentType === 5125 ? dvB.getUint32(o, true)
            : dvB.getUint16(o, true);
        }
      }
      return out;
    }
    const out = [];
    for (const node of (json.nodes || [])) {
      if (node.mesh == null) continue;
      const prim = json.meshes[node.mesh].primitives[0];
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(readAcc(prim.attributes.POSITION), 3));
      if (prim.attributes.NORMAL != null) geo.setAttribute('normal', new T.BufferAttribute(readAcc(prim.attributes.NORMAL), 3));
      else geo.computeVertexNormals();
      if (prim.indices != null) geo.setIndex(new T.BufferAttribute(readAcc(prim.indices), 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      out.push({ name: node.name || ('mesh' + node.mesh), geo });
    }
    return out;
  }

  function makeGlowTex(T) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 1, 32, 32, 31);
    g.addColorStop(0.0, 'rgba(255,248,230,1)');
    g.addColorStop(0.25, 'rgba(255,214,150,0.75)');
    g.addColorStop(0.6, 'rgba(255,168,82,0.22)');
    g.addColorStop(1.0, 'rgba(255,130,40,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function makeHeaderSign(T, text, wide) {
    // #1030 rename: the long entrance title is set on two lines (same plaque size, so it stays clear of the wall pilasters)
    const c = document.createElement('canvas'); c.width = 512; c.height = 72;
    const x = c.getContext('2d');
    x.fillStyle = '#120e08'; x.fillRect(0, 0, c.width, 72);
    x.strokeStyle = '#e8c050'; x.lineWidth = 4; x.strokeRect(2, 2, c.width - 4, 68);
    x.fillStyle = '#ffd860';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (wide) {
      x.font = '700 25px Georgia, serif';
      x.fillText('THE PATTERNS THAT PATTERN US', 256, 23);
      x.fillText('· DARK ROOM', 256, 51);
    } else {
      x.font = '700 28px Georgia, serif';
      x.fillText(text, 256, 38);
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  function bakeLocalPMREM(T, renderer) {
    const pmrem = new T.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new T.Scene();
    envScene.background = new T.Color(0x050609);
    const addPanel = (w, h, col, px, py, pz, rx, ry) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }));
      m.position.set(px, py, pz); m.rotation.set(rx, ry, 0); envScene.add(m);
    };
    // High-contrast dark room + warm amber bands + crisp specular ribs for real folded stainless steel
    addPanel(5, 2.4, 0x4d3216, 0, 0, -4.5, 0, 0);
    addPanel(5, 2.4, 0x4d3216, 0, 0, 4.5, 0, Math.PI);
    addPanel(5, 2.4, 0x5a3a18, -4.5, 0, 0, 0, Math.PI / 2);
    addPanel(5, 2.4, 0x5a3a18, 4.5, 0, 0, 0, -Math.PI / 2);
    addPanel(8, 0.35, 0x627898, 0, 3.8, -3.2, 0.55, 0);
    addPanel(8, 0.35, 0x627898, 0, 3.8, 3.2, -0.55, Math.PI);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const col = (i % 2 === 0) ? 0xfff0d4 : 0x8ea6c8;
      const strip = new T.Mesh(new T.PlaneGeometry(0.18, 4.2), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }));
      strip.position.set(Math.cos(a) * 3.6, 0.1, Math.sin(a) * 3.6);
      strip.lookAt(0, 0.1, 0);
      envScene.add(strip);
    }
    const prevSM = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    const rt = pmrem.fromScene(envScene, 0.018);
    renderer.shadowMap.autoUpdate = prevSM;
    envScene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    pmrem.dispose();
    return rt;
  }

  // Bake all 63 individual rung LED projections from the REAL GLB geometry into ONE cylindrical shadow map
  // (white = steel/hood blocks light, black = laser-cut ambigram opening passes light).
  function bake63LedCylMap(T, renderer, silScene, mapSize) {
    const rt = new T.WebGLRenderTarget(mapSize, mapSize, {
      generateMipmaps: false,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      wrapS: T.RepeatWrapping,
      wrapT: T.ClampToEdgeWrapping,
      type: T.UnsignedByteType
    });

    const prevRT = renderer.getRenderTarget();
    const prevCol = renderer.getClearColor(new T.Color());
    const prevAlpha = renderer.getClearAlpha();
    const prevAU = renderer.shadowMap.autoUpdate;
    const prevScissor = renderer.getScissorTest();
    const prevVP = renderer.getViewport(new T.Vector4());
    const prevSc = renderer.getScissor(new T.Vector4());
    renderer.shadowMap.autoUpdate = false;

    // Clear entire cylindrical shadow map to WHITE (occluded/dark shadow outside each hooded LED window)
    renderer.setRenderTarget(rt);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, mapSize, mapSize);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();

    // For each of the 63 rungs, render from its central LED looking radially outward through its laser-cut letters
    const cam = new T.PerspectiveCamera(34, 3.2, 0.003, 0.14);
    const rowH = mapSize / ROOM.rungs;
    const winFrac = 0.115; // ~41 deg per rung -> ~1.9 m wide x 0.42 m tall on walls (true 4-letter aspect)
    const winW = Math.round(mapSize * winFrac);
    renderer.setScissorTest(true);
    renderer.setClearColor(0x000000, 1);

    for (let k = 0; k < ROOM.rungs; k++) {
      const y = ROOM.plinthH + (0.1270 + k * 0.05079) * SCALE;
      const phi = PHI0 + k * DPHI;
      cam.position.set(0, y, 0);
      cam.lookAt(Math.cos(phi), y, Math.sin(phi));
      cam.updateMatrixWorld();

      // Map azimuth phi to u in [0, 1), matching atan(z, x) in wall shader
      let uCenter = ((phi / (Math.PI * 2)) % 1 + 1) % 1;
      const yPx = Math.floor(k * rowH);
      const hPx = Math.max(2, Math.ceil((k + 1) * rowH) - yPx);
      const x0 = Math.round(uCenter * mapSize - winW / 2);

      // Render with horizontal wrap so rungs crossing u=0/1 stay seamless
      for (const shift of [0, -mapSize, mapSize]) {
        const sx = x0 + shift;
        const cx0 = Math.max(0, sx), cx1 = Math.min(mapSize, sx + winW);
        if (cx1 <= cx0) continue;
        renderer.setViewport(sx, yPx, winW, hPx);
        renderer.setScissor(cx0, yPx, cx1 - cx0, hPx);
        renderer.clear();
        renderer.render(silScene, cam);
      }
    }

    renderer.setRenderTarget(prevRT);
    renderer.setViewport(prevVP);
    renderer.setScissor(prevSc);
    renderer.setScissorTest(prevScissor);
    renderer.setClearColor(prevCol, prevAlpha);
    renderer.shadowMap.autoUpdate = prevAU;
    return rt;
  }

  function makeProjectedWallMat(T, dummyTex, uniformsOut) {
    const U = {
      uCylMap: { value: dummyTex },
      uPx: { value: 1 / 2048 },
      uTime: { value: 0 },
      uReady: { value: 0 },
      uPlinthH: { value: ROOM.plinthH },
      uPlinthR: { value: ROOM.plinthR },
      uHelixH: { value: ROOM.targetH },
      uCeilH: { value: CH }
    };
    Object.assign(uniformsOut, U);

    const VS = [
      'varying vec3 vLocal;',
      'varying vec3 vNorm;',
      'void main() {',
      '  vLocal = position;',
      '  vNorm = normalize(normal);',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n');

    const FS = [
      'precision highp float;',
      'uniform sampler2D uCylMap;',
      'uniform float uPx;',
      'uniform float uTime;',
      'uniform float uReady;',
      'uniform float uPlinthH;',
      'uniform float uPlinthR;',
      'uniform float uHelixH;',
      'uniform float uCeilH;',
      'varying vec3 vLocal;',
      'varying vec3 vNorm;',
      'float sampleCyl(vec2 uv) {',
      '  float s = texture2D(uCylMap, uv).r * 0.44;',
      '  s += (texture2D(uCylMap, uv + vec2(uPx, 0.0)).r + texture2D(uCylMap, uv - vec2(uPx, 0.0)).r',
      '      + texture2D(uCylMap, uv + vec2(0.0, uPx)).r + texture2D(uCylMap, uv - vec2(0.0, uPx)).r) * 0.14;',
      '  return s;',
      '}',
      'void main() {',
      '  float grain = fract(sin(dot(floor(vLocal.xz * 36.0 + vLocal.y * 36.0), vec2(12.9898, 78.233))) * 43758.5453);',
      '  vec3 baseCol = vec3(0.011, 0.012, 0.017) * (0.90 + 0.20 * grain);',
      '  float rXZ = length(vLocal.xz);',
      '  vec3 center = vec3(0.0, uPlinthH + uHelixH * 0.5, 0.0);',
      '  vec3 dC = vLocal - center;',
      '  float distC = length(dC);',
      '  float ndl = max(dot(vNorm, -normalize(dC)), 0.0);',
      '  // Subtle warm dark-room ambient spill near sculpture',
      '  vec3 col = baseCol + vec3(0.022, 0.016, 0.010) / (1.0 + 0.18 * distC * distC);',
      '  if (uReady > 0.5 && ndl > 0.001) {',
      '    // Exact radial azimuth from central LED spine (matches atan(z, x) of bake cameras)',
      '    float ang = atan(vLocal.z, vLocal.x);',
      '    float u = fract(ang / 6.28318530718);',
      '    float v = 0.0;',
      '    float surfWeight = 1.0;',
      '    if (abs(vNorm.y) < 0.5) {',
      '      // Vertical dark walls: project 11 middle rungs across wall height (~0.38 m tall, natural 4-letter aspect)',
      '      float wy = clamp(vLocal.y / uCeilH, 0.0, 1.0);',
      '      v = mix(0.36, 0.54, wy);',
      '      // Soft vignette near floor/ceiling edges',
      '      surfWeight = smoothstep(0.0, 0.06, wy) * smoothstep(1.0, 0.92, wy);',
      '    } else if (vNorm.y > 0.5) {',
      '      // Dark floor: lower rungs project radially outward from plinth',
      '      float fr = clamp((rXZ - uPlinthR) / 4.2, 0.0, 1.0);',
      '      v = mix(0.04, 0.28, fr);',
      '      surfWeight = smoothstep(uPlinthR + 0.05, uPlinthR + 0.45, rXZ) * (1.0 - 0.55 * fr) * 0.72;',
      '      col *= mix(0.32, 1.0, smoothstep(uPlinthR, uPlinthR + 0.25, rXZ));',
      '    } else {',
      '      // Dark ceiling: upper rungs project radially outward across ceiling',
      '      float cr = clamp(rXZ / 4.6, 0.0, 1.0);',
      '      v = mix(0.96, 0.70, cr);',
      '      surfWeight = smoothstep(0.15, 0.65, rXZ) * (1.0 - 0.5 * cr) * 0.65;',
      '    }',
      '    float occ = sampleCyl(vec2(u, v));',
      '    float open = 1.0 - smoothstep(0.22, 0.70, occ);',
      '    // Gentle wave shimmer traveling up the 63 internal LEDs',
      '    float pulse = 1.0 + 0.05 * sin(uTime * 1.5 - v * 12.0);',
      '    float atten = 1.0 / (0.45 + 0.075 * distC * distC);',
      '    float L = open * ndl * surfWeight * atten * pulse;',
      '    vec3 beamCol = vec3(1.0, 0.80, 0.46) * 1.15;',
      '    col += beamCol * L;',
      '  }',
      '  // Soft highlight rolloff so golden letter projections stay rich and never blow out to white',
      '  col = col / (1.0 + col * 0.55);',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');

    return new T.ShaderMaterial({
      uniforms: U, vertexShader: VS, fragmentShader: FS,
      side: T.FrontSide, toneMapped: true
    });
  }

  function makeTransformedPlane(T, w, h, px, py, pz, rx, ry, rz) {
    const geo = new T.PlaneGeometry(w, h);
    const m = new T.Matrix4();
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'XYZ'));
    m.compose(new T.Vector3(px, py, pz), q, new T.Vector3(1, 1, 1));
    geo.applyMatrix4(m);
    return geo;
  }

  function install(g) {
    const T = g.THREE, scene = g.scene, cam = g.camera, renderer = g.renderer;
    const isMob = (g.tier === 'low') || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
    const mapSize = isMob ? 1024 : 2048;

    const root = new T.Group();
    root.name = 'helixAnnex1030';
    const o = kW(ROOM.cx, ROOM.cz);
    root.position.set(o[0], KINO.rise, o[1]);
    root.rotation.y = Math.atan2(KINO.F[0], KINO.F[1]);
    root.visible = false;
    scene.add(root);

    const st = window.__helixAnnex1030 = {
      built: true, loaded: false, loading: false, active: false, baked: false,
      mapSize, isMob, targetH: ROOM.targetH, scale: SCALE, rungs: ROOM.rungs,
      root, errs: 0, frames: 0,
      room: { uVest: ROOM.uVest, uEast: ROOM.uEast, vSouth: ROOM.vSouth, vNorth: ROOM.vNorth, ceilH: CH }
    };

    const prevFloor = window.__floorH800;
    window.__floorH800 = (wx, wz) => {
      const [u, v] = kL(wx, wz);
      if (inAnnex(u, v)) return KINO.rise;
      return prevFloor ? prevFloor(wx, wz) : null;
    };
    (window.__walkExtra = window.__walkExtra || []).push((wx, wz) => {
      const curY = cam.position.y - 1.6;
      if (Math.abs(curY - KINO.rise) > 0.6) return false;
      const [u, v] = kL(wx, wz);
      if (u >= 5.5 && u <= ROOM.uVest + 0.32) {
        for (const d of ROOM.doors) {
          if (Math.abs(v - d.v) < ROOM.doorW / 2 - 0.28) return true;
        }
        return false;
      }
      if (u >= ROOM.uVest + 0.32 && u <= ROOM.uEast - 0.35 && v >= ROOM.vSouth + 0.35 && v <= ROOM.vNorth - 0.35) {
        if (Math.hypot(u - ROOM.cx, v - ROOM.cz) < ROOM.plinthR + 0.26) return false;
        return true;
      }
      return false;
    });

    const hall = scene.getObjectByName('kino800-hall');
    if (hall) {
      const rise = KINO.rise;
      const segs = (v0, v1) => {
        const out = []; let v = v0;
        for (const d of [...ROOM.doors].sort((a, b) => a.v - b.v)) {
          out.push([v, d.v - ROOM.doorW / 2]); v = d.v + ROOM.doorW / 2;
        }
        out.push([v, v1]); return out;
      };
      for (const m of [...hall.children]) {
        // Hide the two east-wall sconce globes/brackets that sit right over our two doorways (v = 13.55, 22.75)
        if (m.isMesh && m.position.x > 5.4 && m.position.y > rise + 2.5 && m.position.y < rise + 3.6) {
          if (ROOM.doors.some(d => Math.abs(m.position.z - d.v) < 0.35)) { m.visible = false; continue; }
        }
        const p = m.geometry && m.geometry.parameters;
        if (!m.isMesh || !p || p.width !== 14 || Math.abs(m.position.x - 5.97) > 0.03) continue;
        const H = p.height, y0 = m.position.y - H / 2;
        m.visible = false;
        const addSeg = (va, vb, ya, yb) => {
          if (vb - va < 0.01 || yb - ya < 0.01) return;
          const q = new T.Mesh(new T.PlaneGeometry(vb - va, yb - ya), m.material);
          q.position.set(m.position.x, (ya + yb) / 2, (va + vb) / 2);
          q.rotation.copy(m.rotation);
          q.name = 'helixAnnex1030-hallwall';
          q.userData.decor800 = true; q.userData.noRay = true; q.userData.decor = true; q.userData.noGrab = true;
          hall.add(q);
        };
        for (const [va, vb] of segs(11, 25)) addSeg(va, vb, y0, y0 + H);
        for (const d of ROOM.doors) addSeg(d.v - ROOM.doorW / 2, d.v + ROOM.doorW / 2, Math.max(y0, rise + ROOM.doorH), y0 + H);
      }
      const brass = new T.MeshBasicMaterial({ color: 0xc9a24a });
      const dark = new T.MeshBasicMaterial({ color: 0x0b0b0e });
      for (const d of ROOM.doors) {
        for (const s of [-1, 1]) {
          const j = new T.Mesh(new T.PlaneGeometry(0.10, ROOM.doorH), brass);
          j.position.set(5.96, rise + ROOM.doorH / 2, d.v + s * (ROOM.doorW / 2 + 0.05));
          j.rotation.y = -Math.PI / 2;
          j.userData.decor800 = true; j.userData.noRay = true; j.userData.decor = true; j.userData.noGrab = true;
          hall.add(j);
        }
        const top = new T.Mesh(new T.PlaneGeometry(ROOM.doorW + 0.2, 0.10), brass);
        top.position.set(5.96, rise + ROOM.doorH + 0.05, d.v);
        top.rotation.y = -Math.PI / 2;
        top.userData.decor800 = true; top.userData.noRay = true; top.userData.decor = true; top.userData.noGrab = true;
        hall.add(top);

        const th = new T.Mesh(new T.PlaneGeometry(0.24, ROOM.doorW), dark);
        th.position.set(6.02, rise + 0.014, d.v);
        th.rotation.x = -Math.PI / 2;
        th.userData.decor800 = true; th.userData.noRay = true; th.userData.decor = true; th.userData.noGrab = true;
        hall.add(th);

        const signTex = makeHeaderSign(T, d.label, true);
        const sign = new T.Mesh(new T.PlaneGeometry(1.65, 0.23), new T.MeshBasicMaterial({ map: signTex, toneMapped: false }));
        sign.position.set(5.94, rise + ROOM.doorH + 0.28, d.v);
        sign.rotation.y = -Math.PI / 2;
        sign.userData.decor800 = true; sign.userData.noRay = true; sign.userData.decor = true; sign.userData.noGrab = true;
        hall.add(sign);
      }
    }

    const dummyTex = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dummyTex.needsUpdate = true;
    const wallUniforms = {};
    const wallMat = makeProjectedWallMat(T, dummyTex, wallUniforms);
    wallUniforms.uPx.value = 1 / mapSize;
    st.wallUniforms = wallUniforms;

    const addWall = (w, h, px, py, pz, rx, ry, rz, mat, name) => {
      const mesh = new T.Mesh(makeTransformedPlane(T, w, h, px, py, pz, rx, ry, rz), mat);
      mesh.name = name || 'helixAnnex1030-wall';
      mesh.userData.decor800 = true; mesh.userData.noRay = true; mesh.userData.decor = true; mesh.userData.noGrab = true;
      root.add(mesh);
      return mesh;
    };

    addWall(RW, RL, 0, 0.005, 0, -Math.PI / 2, 0, 0, wallMat, 'helixAnnex1030-floor');
    addWall(RW, RL, 0, CH, 0, Math.PI / 2, 0, 0, wallMat, 'helixAnnex1030-ceil');
    addWall(RL, CH, HW, CH / 2, 0, 0, -Math.PI / 2, 0, wallMat, 'helixAnnex1030-east');
    addWall(RW, CH, 0, CH / 2, -HL, 0, 0, 0, wallMat, 'helixAnnex1030-south');
    addWall(RW, CH, 0, CH / 2, HL, 0, Math.PI, 0, wallMat, 'helixAnnex1030-north');

    const dZs = ROOM.doors.map(d => d.v - ROOM.cz).sort((a, b) => a - b);
    const zSegs = [[-HL, dZs[0] - ROOM.doorW / 2], [dZs[0] + ROOM.doorW / 2, dZs[1] - ROOM.doorW / 2], [dZs[1] + ROOM.doorW / 2, HL]];
    for (const [za, zb] of zSegs) {
      if (zb - za > 0.01) addWall(zb - za, CH, -HW, CH / 2, (za + zb) / 2, 0, Math.PI / 2, 0, wallMat, 'helixAnnex1030-west');
    }
    for (const dz of dZs) {
      addWall(ROOM.doorW, CH - ROOM.doorH, -HW, ROOM.doorH + (CH - ROOM.doorH) / 2, dz, 0, Math.PI / 2, 0, wallMat, 'helixAnnex1030-transom');
    }

    const vestMat = new T.MeshBasicMaterial({ color: 0x060609, side: T.DoubleSide });
    const vestL = ROOM.uVest - ROOM.uHall;
    const vestX = -HW - vestL / 2;
    for (const dz of dZs) {
      const addV = (w, h, px, py, pz, rx, ry) => {
        const m = new T.Mesh(new T.PlaneGeometry(w, h), vestMat);
        m.position.set(px, py, pz); m.rotation.set(rx, ry, 0);
        m.userData.decor800 = true; m.userData.noRay = true; m.userData.decor = true; m.userData.noGrab = true;
        root.add(m);
      };
      addV(vestL, ROOM.doorW, vestX, 0.008, dz, -Math.PI / 2, 0);
      addV(vestL, ROOM.doorW, vestX, ROOM.doorH, dz, Math.PI / 2, 0);
      addV(vestL, ROOM.doorH, vestX, ROOM.doorH / 2, dz - ROOM.doorW / 2, 0, 0);
      addV(vestL, ROOM.doorH, vestX, ROOM.doorH / 2, dz + ROOM.doorW / 2, 0, Math.PI);
      const exTex = makeHeaderSign(T, 'KINOTEKA HALL');
      const ex = new T.Mesh(new T.PlaneGeometry(1.4, 0.20), new T.MeshBasicMaterial({ map: exTex, toneMapped: false }));
      ex.position.set(-HW + 0.03, ROOM.doorH + 0.24, dz);
      ex.rotation.y = Math.PI / 2;
      ex.userData.decor800 = true; ex.userData.noRay = true; ex.userData.decor = true; ex.userData.noGrab = true;
      root.add(ex);
    }

    // Dark plinth (0.88 m tall, clean non-overlapping cap & collar so zero z-fighting)
    const plinthGrp = new T.Group(); plinthGrp.name = 'helixAnnex1030-plinth';
    const plinthMat = new T.MeshStandardMaterial({ color: 0x16181e, metalness: 0.78, roughness: 0.40 });
    const collarMat = new T.MeshStandardMaterial({ color: 0x2a2016, metalness: 0.85, roughness: 0.35 });
    const bodyH = ROOM.plinthH - 0.056;
    const body = new T.Mesh(new T.CylinderGeometry(ROOM.plinthR, ROOM.plinthR + 0.02, bodyH, 32), plinthMat);
    body.position.y = 0.04 + bodyH / 2;
    const baseRecess = new T.Mesh(new T.CylinderGeometry(ROOM.plinthR - 0.04, ROOM.plinthR - 0.04, 0.04, 24), new T.MeshBasicMaterial({ color: 0x060608 }));
    baseRecess.position.y = 0.02;
    const topCap = new T.Mesh(new T.CylinderGeometry(ROOM.plinthR + 0.005, ROOM.plinthR + 0.005, 0.016, 32), collarMat);
    topCap.position.y = ROOM.plinthH - 0.008;
    for (const m of [body, baseRecess, topCap]) {
      m.userData.decor800 = true; m.userData.noRay = true; m.userData.decor = true; m.userData.noGrab = true;
      plinthGrp.add(m);
    }
    root.add(plinthGrp);

    // 63 internal warm-white rung LEDs along the central spine (InstancedMesh, zero THREE.Lights)
    const ledGrp = new T.Group(); ledGrp.name = 'helixAnnex1030-leds';
    const spine = new T.Mesh(new T.CylinderGeometry(0.0018, 0.0018, ROOM.targetH - 0.02, 6), new T.MeshBasicMaterial({ color: 0x26201a }));
    spine.position.y = ROOM.plinthH + ROOM.targetH / 2;
    spine.userData.decor800 = true; spine.userData.noRay = true; spine.userData.decor = true; spine.userData.noGrab = true;
    ledGrp.add(spine);

    const beadGeo = new T.SphereGeometry(0.0046, 8, 6);
    const beadMat = new T.MeshBasicMaterial({ color: 0xfff6e4, toneMapped: false });
    const beads = new T.InstancedMesh(beadGeo, beadMat, ROOM.rungs);
    const glowTex = makeGlowTex(T);
    const glowGeo = new T.PlaneGeometry(0.044, 0.044);
    const glowMat = new T.MeshBasicMaterial({
      map: glowTex, transparent: true, opacity: 0.78, depthWrite: false,
      blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false
    });
    const glows = new T.InstancedMesh(glowGeo, glowMat, ROOM.rungs * 2);
    const m4 = new T.Matrix4(), q0 = new T.Quaternion(), q90 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2), sc1 = new T.Vector3(1, 1, 1), pV = new T.Vector3();
    for (let k = 0; k < ROOM.rungs; k++) {
      const y = ROOM.plinthH + (0.1270 + k * 0.05079) * SCALE;
      pV.set(0, y, 0);
      m4.compose(pV, q0, sc1); beads.setMatrixAt(k, m4);
      glows.setMatrixAt(k * 2, m4);
      m4.compose(pV, q90, sc1); glows.setMatrixAt(k * 2 + 1, m4);
    }
    beads.instanceMatrix.needsUpdate = true;
    glows.instanceMatrix.needsUpdate = true;
    for (const m of [beads, glows]) {
      m.userData.decor800 = true; m.userData.noRay = true; m.userData.decor = true; m.userData.noGrab = true;
      ledGrp.add(m);
    }
    root.add(ledGrp);

    let helixGrp = null, envRT = null, cylRT = null, silScene = null;

    function disposeGPU() {
      if (cylRT) { cylRT.dispose(); cylRT = null; }
      if (envRT) { envRT.dispose(); envRT = null; }
      if (helixGrp) {
        helixGrp.traverse(o => { if (o.isMesh && o.material) { o.material.envMap = null; o.material.needsUpdate = true; } });
      }
      wallUniforms.uCylMap.value = dummyTex;
      wallUniforms.uReady.value = 0;
      st.baked = false;
    }

    function bakeGPU() {
      if (!helixGrp || !silScene) return;
      if (!envRT) {
        envRT = bakeLocalPMREM(T, renderer);
        helixGrp.traverse(o => {
          if (o.isMesh && o.material) {
            o.material.envMap = envRT.texture;
            o.material.needsUpdate = true;
          }
        });
        plinthMat.envMap = envRT.texture; plinthMat.needsUpdate = true;
        collarMat.envMap = envRT.texture; collarMat.needsUpdate = true;
      }
      if (!cylRT) {
        cylRT = bake63LedCylMap(T, renderer, silScene, mapSize);
        wallUniforms.uCylMap.value = cylRT.texture;
        wallUniforms.uReady.value = 1;
        st.baked = true;
      }
    }

    async function loadGLB() {
      if (st.loaded || st.loading) return;
      st.loading = true;
      try {
        const buf = await fetch(GLB_URL).then(r => { if (!r.ok) throw new Error('glb ' + r.status); return r.arrayBuffer(); });
        const parts = parseGLB(T, buf);
        helixGrp = new T.Group(); helixGrp.name = 'helixAnnex1030-sculpture';
        helixGrp.position.set(0, ROOM.plinthH, 0);
        helixGrp.scale.setScalar(SCALE);

        silScene = new T.Scene();
        silScene.background = new T.Color(0x000000);
        const silGrp = new T.Group();
        silGrp.position.set(0, ROOM.plinthH, 0);
        silGrp.scale.setScalar(SCALE);
        silScene.add(silGrp);
        const silMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });

        const makeSteelMat = (rough, col, envInt) => {
          const m = new T.MeshStandardMaterial({
            color: col, metalness: 1.0, roughness: rough,
            envMapIntensity: envInt, side: T.DoubleSide
          });
          m.onBeforeCompile = sh => {
            sh.vertexShader = sh.vertexShader
              .replace('#include <common>', '#include <common>\nvarying vec3 vHelixP;')
              .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHelixP = position;');
            sh.fragmentShader = sh.fragmentShader
              .replace('#include <common>', '#include <common>\nvarying vec3 vHelixP;')
              .replace('#include <emissivemap_fragment>', [
                '#include <emissivemap_fragment>',
                'float hr = length(vHelixP.xz);',
                'float coreGlow = exp(-hr * 11.5) * 0.90 + exp(-hr * 4.8) * 0.14;',
                'totalEmissiveRadiance += vec3(1.0, 0.78, 0.44) * coreGlow;'
              ].join('\n'));
          };
          m.customProgramCacheKey = () => 'helixSteel1030';
          return m;
        };

        const matInner = makeSteelMat(0.24, 0xdce2ea, 2.2);
        const matRungs = makeSteelMat(0.28, 0xd0d6e0, 1.9);

        let tris = 0;
        for (const p of parts) {
          const isRungs = /rung/i.test(p.name);
          const mesh = new T.Mesh(p.geo, isRungs ? matRungs : matInner);
          mesh.name = 'helixAnnex1030-' + p.name;
          mesh.castShadow = false; mesh.receiveShadow = false;
          mesh.userData.decor800 = true; mesh.userData.noRay = true; mesh.userData.decor = true; mesh.userData.noGrab = true;
          helixGrp.add(mesh);

          const silMesh = new T.Mesh(p.geo, silMat);
          silGrp.add(silMesh);
          tris += p.geo.index ? p.geo.index.count / 3 : p.geo.attributes.position.count / 3;
        }

        root.add(helixGrp);
        st.loaded = true; st.loading = false; st.tris = tris;
        if (st.active) bakeGPU();
      } catch (e) {
        st.errs++; st.err = String(e); st.loading = false;
        console.warn('[helixAnnex1030]', e);
      }
    }

    let lastT = performance.now();
    (function tick() {
      requestAnimationFrame(tick);
      if (document.hidden || (window.__museumPause && window.__museumPause.open)) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastT) / 1000);
      lastT = now;

      const cp = cam.position;
      const [u, v] = kL(cp.x, cp.z);
      const vis = inHall(u, v) || inAnnex(u, v);
      const near = nearKino(cp.x, cp.z);

      if (vis !== st.active) {
        st.active = vis;
        root.visible = vis;
        if (vis) {
          if (!st.loaded && !st.loading) loadGLB();
          else if (st.loaded && !st.baked) bakeGPU();
        }
      }

      if (!near && st.baked) {
        disposeGPU();
      }

      if (vis) {
        st.frames++;
        wallUniforms.uTime.value += dt;
      }
    })();

    st.spawn = key => {
      spawnView(g, key || 'meme-gene');
      if (!st.active) { st.active = true; root.visible = true; }
      if (!st.loaded && !st.loading) loadGLB();
      else if (st.loaded && !st.baked) bakeGPU();
    };
  }

  document.addEventListener('change', e => {
    const s = e.target; if (!s || s.id !== 'goto') return;
    if (s.value === '__helixAnnex1030') {
      e.stopImmediatePropagation(); e.preventDefault(); s.value = '';
      if (window.__helixAnnex1030 && window.__helixAnnex1030.spawn) window.__helixAnnex1030.spawn('meme-gene');
    }
    setTimeout(() => s.blur(), 0);
  }, true);

  function addMenuOption() {
    const s = document.getElementById('goto');
    if (!s || s.querySelector('option[value="__helixAnnex1030"]')) return;
    let og = s.querySelector('optgroup[label="Kinoteka Annex"]');
    if (!og) { og = document.createElement('optgroup'); og.label = 'Kinoteka Annex'; s.appendChild(og); }
    const o = document.createElement('option');
    o.value = '__helixAnnex1030';
    o.textContent = 'The Patterns That Pattern Us (dark room)';
    og.appendChild(o);
  }

  const q = new URLSearchParams(location.search);
  const key = (q.get('room') || q.get('goto') || '').toLowerCase();
  const deepKey = VIEWS[key] ? key : null;

  let tries = 0;
  const iv = setInterval(() => {
    addMenuOption();
    const g = window.game;
    if (g && g.scene && g.THREE && g.camera && g.renderer && !window.__helixAnnex1030) {
      try {
        install(g);
        if (deepKey) {
          window.__helixAnnex1030.spawn(deepKey);
          const re = () => {
            if (!document.pointerLockElement) return;
            document.removeEventListener('pointerlockchange', re);
            const [bu, bv] = kL(g.camera.position.x, g.camera.position.z);
            if (!(inHall(bu, bv) || inAnnex(bu, bv))) window.__helixAnnex1030.spawn(deepKey);
          };
          document.addEventListener('pointerlockchange', re);
        }
      } catch (e) {
        console.warn('[helixAnnex1030]', e);
        window.__helixAnnex1030 = { err: String(e && e.stack || e) };
      }
    }
    if (window.__helixAnnex1030 && ++tries > 40) clearInterval(iv);
  }, 200);
})();
