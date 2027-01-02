// #1030 / #1034 Patterns That Pattern Us dark-room annex off the east side of the Kinoteka.
// Hexagonal dark room (apothem 2.90 m, circumradius 3.3486 m) with a single brass-framed
// dark-vestibule doorway in the Kinoteka hall east wall (u = +6, v = 18.15), strictly inside
// the east wing (u in [6.0, 12.75], clear of #898 at u >= 18).
// 4-foot (1.2192 m) steel helix on a 0.88 m dark plinth, slowly spinning at 2 RPM (30 s/rev,
// matching H8), with 63 warm-white LED emitters tucked hidden into the back corner of the
// triangular outer spine (NO center column light), local PMREM reflections on folded stainless
// steel, and an offscreen cylindrical ambigram shadow map baked from those hidden outer-spine
// corner positions through the real GLB cutouts (2048px desktop / 1024px mobile) that sweeps
// across all 6 hexagonal walls as the sculpture spins.
// Zero THREE.Light objects added; renderer.shadowMap untouched.
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.__helixAnnex1030boot) return;
  window.__helixAnnex1030boot = true;

  const KINO = { D: [24.819, 14.329], F: [0.866, 0.5], T: [0.4999643302543019, -0.866045996742302], rise: 1.2 };
  const kW = (u, v) => [KINO.D[0] + u * KINO.T[0] + v * KINO.F[0], KINO.D[1] + u * KINO.T[1] + v * KINO.F[1]];
  const kL = (x, z) => { const dx = x - KINO.D[0], dz = z - KINO.D[1]; return [dx * KINO.T[0] + dz * KINO.T[1], dx * KINO.F[0] + dz * KINO.F[1]]; };

  // Regular hexagonal dark room centered at (9.85, 18.15) with flat west & east faces:
  // West face at uVest = 6.95, east face at uEast = 12.75 -> apothem = 2.90 m, circumradius = 3.3486 m.
  const AP = 2.90;
  const HEX_R = AP / (Math.sqrt(3) / 2); // 3.34863... m (also equal to each wall side length)
  const SIDE = HEX_R;
  const ROOM = {
    uHall: 6.0, uVest: 6.95, uEast: 12.75,
    cx: 9.85, cz: 18.15,
    apothem: AP, radius: HEX_R, side: SIDE,
    ceilH: 4.2, doorW: 1.8, doorH: 2.7,
    doors: [
      { v: 18.15, label: 'THE PATTERNS THAT PATTERN US · DARK ROOM' }
    ],
    plinthH: 0.88, plinthR: 0.34,
    targetH: 1.2192,
    rawH: 3.301390655338764,
    rungs: 63
  };
  const SCALE = ROOM.targetH / ROOM.rawH;
  const CH = ROOM.ceilH;
  const GLB_URL = '/play/assets/helix-sculpture-only.glb';

  // Exact outer-spine geometry measured from helix-sculpture-only.glb:
  // Back corner of triangular outer spine at rung k sits at r_raw = 0.196, phi_led(k) = (-7.25 - k * 22.5) deg.
  // Ray from that hidden back-corner light passes straight through rung k's ambigram letter cutout at phi_out(k) = (179.0 - k * 22.5) deg.
  const DPHI = -22.5 * Math.PI / 180;
  const LED_PHI0 = -7.25 * Math.PI / 180;
  const OUT_PHI0 = 183.5 * Math.PI / 180;
  const LED_R_RAW = 0.196;
  const OMEGA = (Math.PI * 2) / 30; // 2 RPM (30 s per full turn), matching H8 (helix876-r876.js)

  // 6 outward face normals of the flat-east/flat-west regular hexagon in local (dx, dz) = (u - cx, v - cz)
  const HEX_NORMS = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3;
    return [Math.cos(a), Math.sin(a)];
  });
  // 6 vertices in local (dx, dz) at 30, 90, 150, 210, 270, 330 deg
  const HEX_VERTS_LOCAL = Array.from({ length: 6 }, (_, i) => {
    const a = ((i * 60 + 30) * Math.PI) / 180;
    return [HEX_R * Math.cos(a), HEX_R * Math.sin(a)];
  });

  function inHexLocal(dx, dz, margin) {
    const lim = AP - margin;
    for (let i = 0; i < 6; i++) {
      if (dx * HEX_NORMS[i][0] + dz * HEX_NORMS[i][1] > lim) return false;
    }
    return true;
  }

  const VIEWS = {
    'meme-gene': [7.55, 17.50, ROOM.cx, ROOM.cz, 0.02],
    'helix-annex': [7.55, 17.50, ROOM.cx, ROOM.cz, 0.02],
    'kinoteka-helix': [7.55, 17.50, ROOM.cx, ROOM.cz, 0.02],
    'helix-dark-room': [7.55, 17.50, ROOM.cx, ROOM.cz, 0.02],
    'helix-annex-closeup': [9.05, 17.85, ROOM.cx, ROOM.cz, 0.06],
    'helix-annex-door': [2.2, 18.15, 8.5, 18.15, -0.02]
  };

  function inHall(u, v) { return Math.abs(u) < 6.2 && v > 7 && v < 25.2; }
  function inAnnex(u, v) {
    if (u >= 5.85 && u <= ROOM.uVest + 0.35 && Math.abs(v - ROOM.doors[0].v) <= ROOM.doorW / 2 + 0.2) return true;
    return inHexLocal(u - ROOM.cx, v - ROOM.cz, -0.2);
  }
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
      const out = a.componentType === 5126 ? new Float32Array(a.count * n)
        : a.componentType === 5125 ? new Uint32Array(a.count * n) : new Uint16Array(a.count * n);
      const bv = new DataView(bin);
      for (let i = 0; i < a.count; i++) {
        const o = base + i * stride;
        for (let k = 0; k < n; k++) {
          out[i * n + k] = a.componentType === 5126 ? bv.getFloat32(o + k * 4, true)
            : a.componentType === 5125 ? bv.getUint32(o + k * 4, true) : bv.getUint16(o + k * 2, true);
        }
      }
      return out;
    }
    const out = [];
    for (const node of json.nodes || []) {
      if (node.mesh == null) continue;
      const meshDef = json.meshes[node.mesh];
      const prim = meshDef.primitives[0];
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
    // High-contrast dark room + warm amber bands + crisp specular ribs for folded stainless steel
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

  // Bake all 63 rung projections from the REAL GLB geometry into ONE cylindrical shadow map.
  // Each bake camera sits tucked inside the back corner of that rung's triangular outer spine
  // and looks straight through the laser-cut ambigram letters onto the far hexagonal walls
  // (white = steel/spine blocks light, black = laser-cut ambigram opening passes light).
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

    // Clear entire cylindrical shadow map to WHITE (occluded/dark shadow outside each hooded spine window)
    renderer.setRenderTarget(rt);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, mapSize, mapSize);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();

    // From the back corner of the triangular outer spine (r = 0.196 raw -> 0.0724 m),
    // the ambigram cutout plate sits ~0.078 m ahead, subtending ~42 deg horiz x ~15 deg vert.
    const cam = new T.PerspectiveCamera(15.5, 2.35, 0.012, 0.145);
    const rowH = mapSize / ROOM.rungs;
    const winFrac = 0.100; // ~36.0 deg horizontal window framed tightly inside the letter plate
    const winW = Math.round(mapSize * winFrac);
    const rLed = LED_R_RAW * SCALE;
    renderer.setScissorTest(true);
    renderer.setClearColor(0x000000, 1);

    for (let k = 0; k < ROOM.rungs; k++) {
      const y = ROOM.plinthH + (0.1270 + k * 0.05079) * SCALE;
      const phiLed = LED_PHI0 + k * DPHI;
      const phiOut = OUT_PHI0 + k * DPHI;
      const lx = Math.cos(phiLed) * rLed;
      const lz = Math.sin(phiLed) * rLed;
      cam.position.set(lx, y, lz);
      cam.lookAt(lx + Math.cos(phiOut), y, lz + Math.sin(phiOut));
      cam.updateMatrixWorld();

      // Map outgoing projection azimuth phiOut to u in [0, 1), matching atan(sz, sx) in wall shader
      const uCenter = ((phiOut / (Math.PI * 2)) % 1 + 1) % 1;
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
      uSpin: { value: 0 },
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
      'uniform float uSpin;',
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
      '  float facet = 0.80 + 0.20 * abs(vNorm.x * 0.7 + vNorm.z * 0.5);',
      '  vec3 baseCol = vec3(0.022, 0.025, 0.034) * facet * (0.90 + 0.20 * grain);',
      '  float rXZ = length(vLocal.xz);',
      '  vec3 center = vec3(0.0, uPlinthH + uHelixH * 0.5, 0.0);',
      '  vec3 dC = vLocal - center;',
      '  float distC = length(dC);',
      '  float ndl = max(dot(vNorm, -normalize(dC)), 0.0);',
      '  // Subtle warm dark-room ambient spill near sculpture',
      '  vec3 col = baseCol + vec3(0.034, 0.026, 0.018) / (1.0 + 0.18 * distC * distC);',
      '  if (uReady > 0.5 && ndl > 0.001) {',
      '    // Rotate room-local XZ into the spinning sculpture frame (inverse of Three.js Y-rotation by uSpin)',
      '    float cs = cos(uSpin), sn = sin(uSpin);',
      '    float sx = vLocal.x * cs - vLocal.z * sn;',
      '    float sz = vLocal.x * sn + vLocal.z * cs;',
      '    float ang = atan(sz, sx);',
      '    float u = fract(ang / 6.28318530718);',
      '    float v = 0.0;',
      '    float surfWeight = 1.0;',
      '    if (abs(vNorm.y) < 0.5) {',
      '      // Hexagonal dark walls: project ~14 rungs across 4.2 m height so ambigram cutouts sweep crisply',
      '      float wy = clamp(vLocal.y / uCeilH, 0.0, 1.0);',
      '      v = mix(0.32, 0.56, wy);',
      '      surfWeight = smoothstep(0.0, 0.05, wy) * smoothstep(1.0, 0.93, wy);',
      '    } else if (vNorm.y > 0.5) {',
      '      // Dark hexagonal floor: lower rungs project radially outward from plinth',
      '      float fr = clamp((rXZ - uPlinthR) / 3.0, 0.0, 1.0);',
      '      v = mix(0.05, 0.28, fr);',
      '      surfWeight = smoothstep(uPlinthR + 0.05, uPlinthR + 0.42, rXZ) * (1.0 - 0.50 * fr) * 0.72;',
      '      col *= mix(0.32, 1.0, smoothstep(uPlinthR, uPlinthR + 0.25, rXZ));',
      '    } else {',
      '      // Dark hexagonal ceiling: upper rungs project radially outward',
      '      float cr = clamp(rXZ / 3.3, 0.0, 1.0);',
      '      v = mix(0.95, 0.68, cr);',
      '      surfWeight = smoothstep(0.15, 0.60, rXZ) * (1.0 - 0.45 * cr) * 0.62;',
      '    }',
      '    float occ = sampleCyl(vec2(u, v));',
      '    float open = 1.0 - smoothstep(0.20, 0.68, occ);',
      '    float pulse = 1.0 + 0.04 * sin(uTime * 1.4 - v * 12.0);',
      '    float atten = 1.0 / (0.38 + 0.065 * distC * distC);',
      '    float L = open * ndl * surfWeight * atten * pulse;',
      '    vec3 beamCol = vec3(1.0, 0.80, 0.46) * 1.30;',
      '    col += beamCol * L;',
      '  }',
      '  // Soft highlight rolloff so golden letter projections stay rich and legible',
      '  col = col / (1.0 + col * 0.52);',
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

  function makeHexCapGeo(T, yPos, faceUp) {
    const shape = new T.Shape();
    for (let i = 0; i < 6; i++) {
      const [vx, vz] = HEX_VERTS_LOCAL[i];
      if (i === 0) shape.moveTo(vx, vz);
      else shape.lineTo(vx, vz);
    }
    shape.closePath();
    const geo = new T.ShapeGeometry(shape);
    const m = new T.Matrix4();
    const rx = faceUp ? -Math.PI / 2 : Math.PI / 2;
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, 0, 0, 'XYZ'));
    m.compose(new T.Vector3(0, yPos, 0), q, new T.Vector3(1, 1, 1));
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

    let spinAngle = 0;
    let spinOn = true;

    const st = window.__helixAnnex1030 = {
      built: true, loaded: false, loading: false, active: false, baked: false,
      version: 1034, shape: 'hexagon', doorCount: 1, lightLoc: 'outer-spine-back-corner',
      mapSize, isMob, targetH: ROOM.targetH, scale: SCALE, rungs: ROOM.rungs, omega: OMEGA,
      root, errs: 0, frames: 0,
      room: { cx: ROOM.cx, cz: ROOM.cz, apothem: AP, radius: HEX_R, uVest: ROOM.uVest, uEast: ROOM.uEast, ceilH: CH },
      get spinAngle() { return spinAngle; },
      setSpin(on) { spinOn = !!on; },
      setSpinAngle(rad) {
        spinAngle = ((rad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (helixGrp) helixGrp.rotation.y = spinAngle;
        wallUniforms.uSpin.value = spinAngle;
        return spinAngle;
      }
    };

    // Register hexagonal dark room polygon + single door in TAGS world & minimap
    try {
      const hexPolyWorld = HEX_VERTS_LOCAL.map(([dx, dz]) => kW(ROOM.cx + dx, ROOM.cz + dz));
      const doorWorld = kW(ROOM.uHall, ROOM.doors[0].v);
      const W = g.tags && g.tags.world;
      if (W && Array.isArray(W.rooms) && !W.rooms.some(r => r.id === 'kinoteka-hex-dark-room')) {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [px, pz] of hexPolyWorld) {
          minX = Math.min(minX, px); maxX = Math.max(maxX, px);
          minZ = Math.min(minZ, pz); maxZ = Math.max(maxZ, pz);
        }
        W.rooms.push({
          id: 'kinoteka-hex-dark-room',
          label: 'The Patterns That Pattern Us',
          kind: 'room',
          center: o,
          radius: HEX_R,
          apothem: AP,
          poly: hexPolyWorld,
          bounds: { minX, maxX, minZ, maxZ },
          wallH: CH
        });
      }
      const hexDoor = {
        x: doorWorld[0], z: doorWorld[1],
        nx: KINO.T[0], nz: KINO.T[1],
        width: ROOM.doorW,
        room: 'kinoteka-hex-dark-room',
        to: 'kino800'
      };
      if (g.tags && g.tags.minimap && typeof g.tags.minimap.setData === 'function' && W) {
        g.tags.minimap.setData({ rooms: W.rooms, doors: [...(g.tags.doors || []), hexDoor], checkout: { x: 0, z: 0, width: 3.2 } });
      }
      st.hexPolyWorld = hexPolyWorld;
    } catch (e) {
      console.warn('[helixAnnex1030] minimap/room register:', e);
    }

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
      // Single dark vestibule doorway corridor
      if (u >= 5.5 && u <= ROOM.uVest + 0.36) {
        return Math.abs(v - ROOM.doors[0].v) < ROOM.doorW / 2 - 0.28;
      }
      // Inside regular hexagonal chamber (0.35 m wall margin, clear of central plinth)
      if (inHexLocal(u - ROOM.cx, v - ROOM.cz, 0.35)) {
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
        // Hide only the single east-wall sconce globe/bracket sitting over our single doorway (v = 18.15)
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
    if (window.helixFX && window.helixFX.setMobile) window.helixFX.setMobile(isMob);
    const wallMat = (window.helixFX && window.helixFX.makeProjectedWallMat) ? window.helixFX.makeProjectedWallMat(T, dummyTex, ROOM, wallUniforms) : makeProjectedWallMat(T, dummyTex, wallUniforms);
    wallUniforms.uPx.value = 1 / mapSize;
    st.wallUniforms = wallUniforms;

    const tagDecor = m => {
      m.userData.decor800 = true; m.userData.noRay = true; m.userData.decor = true; m.userData.noGrab = true;
      return m;
    };

    const addWall = (w, h, px, py, pz, rx, ry, rz, mat, name) => {
      const mesh = tagDecor(new T.Mesh(makeTransformedPlane(T, w, h, px, py, pz, rx, ry, rz), mat));
      mesh.name = name || 'helixAnnex1030-wall';
      root.add(mesh);
      return mesh;
    };

    // Hexagonal floor and ceiling
    const floorMesh = tagDecor(new T.Mesh(makeHexCapGeo(T, 0.005, true), wallMat));
    floorMesh.name = 'helixAnnex1030-floor';
    root.add(floorMesh);

    const ceilMesh = tagDecor(new T.Mesh(makeHexCapGeo(T, CH, false), wallMat));
    ceilMesh.name = 'helixAnnex1030-ceil';
    root.add(ceilMesh);

    // 6 hexagonal walls: i = 0 (east), 1 (NE), 2 (NW), 3 (west with single door), 4 (SW), 5 (SE)
    const wallNames = ['east', 'ne', 'nw', 'west', 'sw', 'se'];
    for (let i = 0; i < 6; i++) {
      if (i === 3) continue; // West wall is split around the single doorway below
      const a = (i * Math.PI) / 3;
      const nx = Math.cos(a), nz = Math.sin(a);
      const ry = Math.atan2(-nx, -nz);
      addWall(SIDE, CH, AP * nx, CH / 2, AP * nz, 0, ry, 0, wallMat, 'helixAnnex1030-' + wallNames[i]);
    }

    // West wall (x = -AP, facing +x, spans z in [-SIDE/2, +SIDE/2]) split around the single centered door (z in [-doorW/2, +doorW/2])
    const halfSide = SIDE / 2;
    const halfDoor = ROOM.doorW / 2;
    const sideSegW = halfSide - halfDoor;
    if (sideSegW > 0.01) {
      addWall(sideSegW, CH, -AP, CH / 2, -(halfDoor + sideSegW / 2), 0, Math.PI / 2, 0, wallMat, 'helixAnnex1030-west-s');
      addWall(sideSegW, CH, -AP, CH / 2, +(halfDoor + sideSegW / 2), 0, Math.PI / 2, 0, wallMat, 'helixAnnex1030-west-n');
    }
    addWall(ROOM.doorW, CH - ROOM.doorH, -AP, ROOM.doorH + (CH - ROOM.doorH) / 2, 0, 0, Math.PI / 2, 0, wallMat, 'helixAnnex1030-transom');

    // Single dark vestibule connecting Kinoteka hall east wall (u = 6.0) to hex room west face (u = 6.95)
    const vestMat = new T.MeshBasicMaterial({ color: 0x060609, side: T.DoubleSide });
    const vestL = ROOM.uVest - ROOM.uHall;
    const vestX = -AP - vestL / 2;
    const addV = (w, h, px, py, pz, rx, ry) => {
      const m = tagDecor(new T.Mesh(new T.PlaneGeometry(w, h), vestMat));
      m.position.set(px, py, pz); m.rotation.set(rx, ry, 0);
      root.add(m);
    };
    addV(vestL, ROOM.doorW, vestX, 0.008, 0, -Math.PI / 2, 0);
    addV(vestL, ROOM.doorW, vestX, ROOM.doorH, 0, Math.PI / 2, 0);
    addV(vestL, ROOM.doorH, vestX, ROOM.doorH / 2, -halfDoor, 0, 0);
    addV(vestL, ROOM.doorH, vestX, ROOM.doorH / 2, +halfDoor, 0, Math.PI);
    const exTex = makeHeaderSign(T, 'KINOTEKA HALL');
    const ex = tagDecor(new T.Mesh(new T.PlaneGeometry(1.4, 0.20), new T.MeshBasicMaterial({ map: exTex, toneMapped: false })));
    ex.position.set(-AP + 0.03, ROOM.doorH + 0.24, 0);
    ex.rotation.y = Math.PI / 2;
    root.add(ex);

    // Dark plinth (0.88 m tall, clean non-overlapping cap & collar so zero z-fighting)
    const plinthGrp = new T.Group(); plinthGrp.name = 'helixAnnex1030-plinth';
    const plinthMat = new T.MeshStandardMaterial({ color: 0x16181e, metalness: 0.78, roughness: 0.40 });
    const collarMat = new T.MeshStandardMaterial({ color: 0x2a2016, metalness: 0.85, roughness: 0.35 });
    if (window.helixFX && window.helixFX.enhancePlinthMat) { window.helixFX.enhancePlinthMat(T, plinthMat, 'body'); window.helixFX.enhancePlinthMat(T, collarMat, 'collar'); }
    const bodyH = ROOM.plinthH - 0.056;
    const body = new T.Mesh(new T.CylinderGeometry(ROOM.plinthR, ROOM.plinthR + 0.02, bodyH, 32), plinthMat);
    body.position.y = 0.04 + bodyH / 2;
    const baseRecess = new T.Mesh(new T.CylinderGeometry(ROOM.plinthR - 0.04, ROOM.plinthR - 0.04, 0.04, 24), new T.MeshBasicMaterial({ color: 0x060608 }));
    baseRecess.position.y = 0.02;
    const topCap = new T.Mesh(new T.CylinderGeometry(ROOM.plinthR + 0.005, ROOM.plinthR + 0.005, 0.016, 32), collarMat);
    topCap.position.y = ROOM.plinthH - 0.008;
    for (const m of [body, baseRecess, topCap]) plinthGrp.add(tagDecor(m));
    root.add(plinthGrp);

    let helixGrp = null, envRT = null, cylRT = null, silScene = null;

    function disposeGPU() {
      if (cylRT) { cylRT.dispose(); cylRT = null; }
      if (envRT) { envRT.dispose(); envRT = null; }
      if (helixGrp) {
        helixGrp.traverse(o => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) { o.material.envMap = null; o.material.needsUpdate = true; } });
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
          if (o.isMesh && o.material && o.material.isMeshStandardMaterial) {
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
        helixGrp.rotation.y = spinAngle;

        silScene = new T.Scene();
        silScene.background = new T.Color(0x000000);
        const silGrp = new T.Group();
        silGrp.position.set(0, ROOM.plinthH, 0);
        silGrp.scale.setScalar(SCALE);
        silScene.add(silGrp);
        const silMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });

        // Folded stainless steel material: warm amber bounce from the hidden outer-spine corner LEDs
        // (NO center-column glow; center stays clean and open through the laser-cut ambigrams)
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
                'float kF = clamp((vHelixP.y - 0.1270) / 0.05079, 0.0, 62.0);',
                'float phiS = (-7.25 - kF * 22.5) * 0.01745329252;',
                'vec2 ledXZ = vec2(cos(phiS), sin(phiS)) * 0.196;',
                'float dLed = length(vHelixP.xz - ledXZ);',
                'float spineBounce = exp(-dLed * 22.0) * 0.65 + exp(-dLed * 7.5) * 0.14;',
                'totalEmissiveRadiance += vec3(1.0, 0.78, 0.44) * spineBounce;'
              ].join('\n'));
          };
          m.customProgramCacheKey = () => 'helixSteel1034';
          return m;
        };

        const matInner = (window.helixFX && window.helixFX.makeSculptureMat) ? window.helixFX.makeSculptureMat(T, 'inner', 0.24, 0xdce2ea, 2.2) : makeSteelMat(0.24, 0xdce2ea, 2.2);
        const matRungs = (window.helixFX && window.helixFX.makeSculptureMat) ? window.helixFX.makeSculptureMat(T, 'rungs', 0.28, 0xd0d6e0, 1.9) : makeSteelMat(0.28, 0xd0d6e0, 1.9);

        let tris = 0;
        for (const p of parts) {
          const isRungs = /rung/i.test(p.name);
          const mesh = tagDecor(new T.Mesh(p.geo, isRungs ? matRungs : matInner));
          mesh.name = 'helixAnnex1030-' + p.name;
          mesh.castShadow = false; mesh.receiveShadow = false;
          helixGrp.add(mesh);

          const silMesh = new T.Mesh(p.geo, silMat);
          silGrp.add(silMesh);
          tris += p.geo.index ? p.geo.index.count / 3 : p.geo.attributes.position.count / 3;
        }

        // 63 tiny warm-white LED emitters tucked hidden into the back corner of the triangular outer spine
        // (parented to helixGrp so they rotate with the sculpture; hidden from outside views by the spine walls)
        const beadGeo = new T.SphereGeometry(0.006, 6, 5);
        const beadMat = new T.MeshBasicMaterial({ color: 0xfff0cc, toneMapped: false });
        if (window.helixFX && window.helixFX.registerBeadMat) window.helixFX.registerBeadMat(beadMat);
        const spineLeds = tagDecor(new T.InstancedMesh(beadGeo, beadMat, ROOM.rungs));
        spineLeds.name = 'helixAnnex1030-spine-leds';
        const m4 = new T.Matrix4(), q0 = new T.Quaternion(), sc1 = new T.Vector3(1, 1, 1), pV = new T.Vector3();
        for (let k = 0; k < ROOM.rungs; k++) {
          const yRaw = 0.1270 + k * 0.05079;
          const phiLed = LED_PHI0 + k * DPHI;
          pV.set(Math.cos(phiLed) * LED_R_RAW, yRaw, Math.sin(phiLed) * LED_R_RAW);
          m4.compose(pV, q0, sc1);
          spineLeds.setMatrixAt(k, m4);
        }
        spineLeds.instanceMatrix.needsUpdate = true;
        helixGrp.add(spineLeds);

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
        if (window.helixFX && window.helixFX.tick) window.helixFX.tick(dt);
        if (spinOn && helixGrp) {
          spinAngle = (spinAngle + OMEGA * dt) % (Math.PI * 2);
          helixGrp.rotation.y = spinAngle;
          wallUniforms.uSpin.value = spinAngle;
        }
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
