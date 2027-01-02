// #1084 (builds on #1030 / #1034): "The Patterns That Pattern Us" domed circular dark room
// outside the gallery's front entrance (cx=1.6, cz=-33.4), replacing the parked car.
// Features:
//  - Small domed circular room (R=3.35 m, wall H=3.30 m, dome apex 5.45 m) with travertine exterior
//  - Title "THE PATTERNS THAT PATTERN US" above the exterior door
//  - Exterior plaque beside the door (TJ's first-person text drafted from blog posts)
//  - 4-ft steel helix inside on 0.88 m dark plinth, 2 RPM spin, 63 hidden outer-spine LEDs,
//    local PMREM, and all 5 lighting modes (1 N/S/E/W, 2 Traveling wave, 3 Full light,
//    4 Spotlight, 5 1 per wall) + Warm white / RGB rainbow via baked cutout shadow map +
//    63x1 rung DataTexture. Zero THREE.Light objects added; renderer.shadowMap untouched.
//  - Extensible window.helixToggles registry with group support ('gallery','sculpture','guitar','fountain')
//  - Two synced panels: (1) Main Panel by the entrance Gallery Map (all switches, incl. Dome vs Old Kinoteka Annex)
//    and (2) Sculpture Control Plinth just inside the dome entrance (lighting modes + group:'sculpture' only)
//  - ?dome=0 flag or main-panel toggle switches cleanly back to old Kinoteka annex + car + closed fence
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.__helixAnnex1030boot) return;
  window.__helixAnnex1030boot = true;

  // ---- Extensible toggle registry: window.helixToggles ----
  const _prevReg = window.helixToggles;
  const _entries = new Map();
  const _listeners = new Set();
  function _notify() { for (const fn of _listeners) { try { fn(); } catch (e) {} } }
  const helixToggles = window.helixToggles = {
    register(name, getter, setter, opts) {
      if (name && typeof name === 'object') {
        const d = name;
        _entries.set(d.name, {
          name: d.name,
          group: d.group || 'gallery',
          label: d.label || d.name,
          type: d.type || 'toggle',
          default: d.default,
          get: d.get || d.getter,
          set: d.set || d.setter,
        });
        _notify();
        return helixToggles;
      }
      const o = typeof opts === 'string' ? { group: opts } : (opts || {});
      _entries.set(name, {
        name,
        group: o.group || 'gallery',
        label: o.label || name,
        type: o.type || 'toggle',
        default: o.default,
        get: getter,
        set: setter,
      });
      _notify();
      return helixToggles;
    },
    unregister(name) { _entries.delete(name); _notify(); },
    list(group) {
      const all = [..._entries.values()];
      return group ? all.filter(e => e.group === group) : all;
    },
    get(name) { const e = _entries.get(name); return e ? e.get() : undefined; },
    set(name, val) { const e = _entries.get(name); if (e && e.set) { e.set(val); _notify(); } },
    toggle(name) {
      const e = _entries.get(name);
      if (!e || !e.set) return;
      if (e.type === 'toggle') e.set(!e.get());
      else e.set();
      _notify();
    },
    onChange(fn) { _listeners.add(fn); return () => _listeners.delete(fn); },
    notify: _notify,
  };
  if (_prevReg && typeof _prevReg.list === 'function') {
    for (const d of _prevReg.list()) {
      if (d && d.name && !_entries.has(d.name)) helixToggles.register(d);
    }
  }
  if (window.helixFX && window.helixFX.mirrorControls) window.helixFX.mirrorControls();

  // ---- Geometry constants ----
  // New domed circular room outside the front entrance (where the car sat)
  const DOME = {
    cx: 1.6, cz: -34.7,
    R: 3.35, Rout: 3.60,
    wallH: 3.30, domeScaleY: 0.64, // apex = 3.30 + 3.35 * 0.64 = 5.444 m
    doorW: 1.90, doorH: 2.65,
    portalZ: 3.95, // local +z of exterior entrance face -> world z = -29.45
    plinthH: 0.88, plinthR: 0.34,
    ctrlLocal: [-2.22, 4.62], // control plinth on the outside apron, left of the door and clear of the walkway
    targetH: 1.2192,
    rawH: 3.301390655338764,
    rungs: 63,
  };

  // Old Kinoteka east-wall hexagonal annex (shown ONLY when dome is toggled OFF / ?dome=0)
  const KINO = { D: [24.819, 14.329], F: [0.866, 0.5], T: [0.4999643302543019, -0.866045996742302], rise: 1.2 };
  const kW = (u, v) => [KINO.D[0] + u * KINO.T[0] + v * KINO.F[0], KINO.D[1] + u * KINO.T[1] + v * KINO.F[1]];
  const kL = (x, z) => { const dx = x - KINO.D[0], dz = z - KINO.D[1]; return [dx * KINO.T[0] + dz * KINO.T[1], dx * KINO.F[0] + dz * KINO.F[1]]; };
  const AP = 2.90, HEX_R = AP / (Math.sqrt(3) / 2), SIDE = HEX_R, KCH = 4.2;
  const KROOM = { uHall: 6.0, uVest: 6.95, cx: 9.85, cz: 18.15, doorW: 1.8, doorH: 2.7, doorV: 18.15 };
  const HEX_NORMS = Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3), Math.sin((i * Math.PI) / 3)]);
  const HEX_VERTS = Array.from({ length: 6 }, (_, i) => {
    const a = ((i * 60 + 30) * Math.PI) / 180;
    return [HEX_R * Math.cos(a), HEX_R * Math.sin(a)];
  });
  function inHexLocal(dx, dz, margin) {
    const lim = AP - margin;
    for (let i = 0; i < 6; i++) if (dx * HEX_NORMS[i][0] + dz * HEX_NORMS[i][1] > lim) return false;
    return true;
  }

  const SCALE = DOME.targetH / DOME.rawH;
  const GLB_URL = '/play/assets/helix-sculpture-only.glb';
  const DPHI = -22.5 * Math.PI / 180;
  const LED_PHI0 = -7.25 * Math.PI / 180;
  const OUT_PHI0 = 183.5 * Math.PI / 180;
  const LED_R_RAW = 0.196;
  const OMEGA = (Math.PI * 2) / 30; // 2 RPM
  const NORTH = -Math.PI / 2;
  const NORTH_HALF = 22.5 * Math.PI / 180;
  const STEP_K = 22.5 * Math.PI / 180;
  const WAVE_PERIOD = 15;
  const RAINBOW_PERIOD = 12;

  const MODE_LABELS = ['1 N/S/E/W', '2 Traveling wave', '3 Full light', '4 Spotlight', '5 1 per wall'];

  // Exact plaque text drafted from TJ's two blog posts (86 words, first-person, no forbidden words)
  const PLAQUE_TEXT =
    'I designed "The Patterns That Pattern Us" in 2008 as a 10-foot MEME-GENE / SOUL-BODY ambigram double helix. ' +
    'Look through one side and the cutouts read MEME or SOUL; walk around and the same cutouts read GENE or BODY. ' +
    'Read three rungs at a time like DNA codons, all 63 rungs encode the parametric equation of a helix: xt=cost, yt=sint, zt=t. ' +
    'Eighteen years later, I folded and riveted the first steel prototype by hand from laser-cut mild steel, bringing the project off the screen into real metal.';

  // ---- GLB parser (self-contained, zero extra loaders) ----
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
      const Ctor = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : Uint16Array;
      const out = new Ctor(a.count * n);
      const bv = new DataView(bin);
      for (let i = 0; i < a.count; i++) {
        const p = base + i * stride;
        for (let k = 0; k < n; k++) {
          out[i * n + k] = a.componentType === 5126 ? bv.getFloat32(p + k * 4, true)
            : a.componentType === 5125 ? bv.getUint32(p + k * 4, true)
            : bv.getUint16(p + k * 2, true);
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

  function makeTitleSignTex(T, text, sub) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
    const x = c.getContext('2d');
    x.fillStyle = '#15120e'; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = '#d4ad52'; x.lineWidth = 8; x.strokeRect(5, 5, c.width - 10, c.height - 10);
    x.strokeStyle = '#6c5628'; x.lineWidth = 2; x.strokeRect(14, 14, c.width - 28, c.height - 28);
    x.fillStyle = '#ffdf88';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (sub) {
      x.font = '700 40px Georgia, serif';
      x.fillText(text, 512, 62);
      x.fillStyle = '#d6c193';
      x.font = '600 24px Georgia, serif';
      x.fillText(sub, 512, 114);
    } else {
      x.font = '700 46px Georgia, serif';
      x.fillText(text, 512, 82);
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  function makeExteriorPlaqueTex(T) {
    const W = 1024, H = 768;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#171411'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#d4ad52'; x.lineWidth = 10; x.strokeRect(8, 8, W - 16, H - 16);
    x.strokeStyle = '#755d2e'; x.lineWidth = 2; x.strokeRect(20, 20, W - 40, H - 40);

    x.fillStyle = '#ffdf88';
    x.font = '700 38px Georgia, serif';
    x.textAlign = 'center'; x.textBaseline = 'top';
    x.fillText('THE PATTERNS THAT PATTERN US', W / 2, 46);

    x.fillStyle = '#c9b48a';
    x.font = 'italic 24px Georgia, serif';
    x.fillText('TJ Murphy · Designed 2008 · First Steel Prototype 2026', W / 2, 98);

    x.strokeStyle = '#755d2e'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(76, 142); x.lineTo(W - 76, 142); x.stroke();

    // Word-wrap PLAQUE_TEXT cleanly
    x.fillStyle = '#f2e8d5';
    x.font = '400 31px Georgia, serif';
    x.textAlign = 'left';
    const maxW = W - 136;
    const words = PLAQUE_TEXT.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (x.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    let y = 172;
    for (const ln of lines) {
      x.fillText(ln, 68, y);
      y += 45;
    }

    x.fillStyle = '#a89674';
    x.font = '500 22px system-ui, sans-serif';
    x.textAlign = 'center';
    x.fillText('Step inside · Use the control plinth to explore the lighting modes', W / 2, H - 62);

    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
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
    addPanel(5, 2.4, 0x4d3216, 0, 0, -4.5, 0, 0);
    addPanel(5, 2.4, 0x4d3216, 0, 0, 4.5, 0, Math.PI);
    addPanel(5, 2.4, 0x5a3a18, -4.5, 0, 0, 0, Math.PI / 2);
    addPanel(5, 2.4, 0x5a3a18, 4.5, 0, 0, 0, -Math.PI / 2);
    addPanel(8, 0.35, 0x627898, 0, 3.8, -3.2, 0.55, 0);
    addPanel(8, 0.35, 0x627898, 0, 3.8, 3.2, -0.55, Math.PI);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const col = i % 2 === 0 ? 0xffcb80 : 0xa0b4d0;
      const strip = new T.Mesh(new T.PlaneGeometry(0.18, 4.2), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }));
      strip.position.set(Math.cos(a) * 3.8, 0.5, Math.sin(a) * 3.8);
      strip.lookAt(0, 0.5, 0);
      envScene.add(strip);
    }
    const envRT = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return envRT;
  }

  function bakeCylShadowMap(T, renderer, silScene, mapSize) {
    const rt = new T.WebGLRenderTarget(mapSize, mapSize, {
      minFilter: T.LinearFilter, magFilter: T.LinearFilter,
      format: T.RGBAFormat, type: T.UnsignedByteType,
      wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping,
      depthBuffer: true, stencilBuffer: false, generateMipmaps: false,
    });
    const prevRT = renderer.getRenderTarget();
    const prevVP = new T.Vector4(), prevSc = new T.Vector4();
    renderer.getViewport(prevVP); renderer.getScissor(prevSc);
    const prevScissor = renderer.getScissorTest();
    const prevCol = renderer.getClearColor(new T.Color());
    const prevAlpha = renderer.getClearAlpha();
    const prevAU = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;

    renderer.setRenderTarget(rt);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, mapSize, mapSize);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();

    const cam = new T.PerspectiveCamera(15.5, 2.35, 0.012, 0.145);
    const rowH = mapSize / DOME.rungs;
    const winW = Math.round(mapSize * 0.100);
    const rLed = LED_R_RAW * SCALE;
    renderer.setScissorTest(true);
    renderer.setClearColor(0x000000, 1);

    for (let k = 0; k < DOME.rungs; k++) {
      const y = DOME.plinthH + (0.1270 + k * 0.05079) * SCALE;
      const phiLed = LED_PHI0 + k * DPHI;
      const phiOut = OUT_PHI0 + k * DPHI;
      const lx = Math.cos(phiLed) * rLed;
      const lz = Math.sin(phiLed) * rLed;
      cam.position.set(lx, y, lz);
      cam.lookAt(lx + Math.cos(phiOut), y, lz + Math.sin(phiOut));
      cam.updateMatrixWorld();

      const uCenter = ((phiOut / (Math.PI * 2)) % 1 + 1) % 1;
      const yPx = Math.floor(k * rowH);
      const hPx = Math.max(2, Math.ceil((k + 1) * rowH) - yPx);
      const x0 = Math.round(uCenter * mapSize - winW / 2);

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

  // Projected ambigram shader supporting circular wall, hemispherical dome, floor, and all 5 lighting modes
  function makeProjectedWallMat(T, dummyTex, rungTex, wallH, uniformsOut) {
    const U = {
      uCylMap: { value: dummyTex },
      uRungCol: { value: rungTex },
      uPx: { value: 1 / 2048 },
      uTime: { value: 0 },
      uSpin: { value: 0 },
      uReady: { value: 0 },
      uPlinthH: { value: DOME.plinthH },
      uPlinthR: { value: DOME.plinthR },
      uHelixH: { value: DOME.targetH },
      uWallH: { value: wallH },
      uSpotOn: { value: 0 },
      uSpotAz: { value: -Math.PI / 2 },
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
      'uniform sampler2D uRungCol;',
      'uniform float uPx, uTime, uSpin, uReady, uPlinthH, uPlinthR, uHelixH, uWallH, uSpotOn, uSpotAz;',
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
      '  float facet = 0.82 + 0.18 * abs(vNorm.x * 0.7 + vNorm.z * 0.5);',
      '  vec3 baseCol = vec3(0.022, 0.025, 0.034) * facet * (0.90 + 0.20 * grain);',
      '  float rXZ = length(vLocal.xz);',
      '  vec3 center = vec3(0.0, uPlinthH + uHelixH * 0.5, 0.0);',
      '  vec3 toC = center - vLocal;',
      '  float distC = max(0.35, length(toC));',
      '  float ndl = max(0.0, dot(normalize(vNorm), normalize(toC)));',
      '  vec3 col = baseCol + vec3(0.038, 0.026, 0.014) * (1.0 / (0.65 + 0.16 * distC * distC)) * (0.35 + 0.65 * ndl);',
      '  if (uReady > 0.5 && rXZ > 0.08) {',
      '    float cs = cos(uSpin), sn = sin(uSpin);',
      '    float sx = vLocal.x * cs - vLocal.z * sn;',
      '    float sz = vLocal.x * sn + vLocal.z * cs;',
      '    float ang = atan(sz, sx);',
      '    float u = fract(ang / 6.28318530718);',
      '    float v = 0.0;',
      '    float surfWeight = 1.0;',
      '    if (vLocal.y <= 0.04) {',
      '      float fr = clamp((rXZ - uPlinthR) / 3.0, 0.0, 1.0);',
      '      v = mix(0.04, 0.28, fr);',
      '      surfWeight = smoothstep(uPlinthR + 0.05, uPlinthR + 0.40, rXZ) * (1.0 - 0.45 * fr) * 0.72;',
      '      col *= mix(0.32, 1.0, smoothstep(uPlinthR, uPlinthR + 0.25, rXZ));',
      '    } else if (vLocal.y <= uWallH + 0.04) {',
      '      float wy = clamp(vLocal.y / uWallH, 0.0, 1.0);',
      '      v = mix(0.26, 0.68, wy);',
      '      surfWeight = smoothstep(0.0, 0.05, wy) * smoothstep(1.0, 0.96, wy);',
      '    } else {',
      '      // Hemispherical dome ceiling: upper rungs sweep gracefully toward the zenith',
      '      float dy = clamp((vLocal.y - uWallH) / 2.25, 0.0, 1.0);',
      '      v = mix(0.68, 0.97, dy);',
      '      surfWeight = smoothstep(0.0, 0.06, dy) * smoothstep(1.0, 0.85, dy) * 0.88;',
      '    }',
      '    float occ = sampleCyl(vec2(u, v));',
      '    float open = 1.0 - smoothstep(0.20, 0.68, occ);',
      '    vec4 rc = texture2D(uRungCol, vec2(clamp(v, 0.008, 0.992), 0.5));',
      '    float pulse = 1.0 + 0.03 * sin(uTime * 1.4 - v * 12.0);',
      '    float atten = 1.0 / (0.36 + 0.060 * distC * distC);',
      '    float L = open * ndl * surfWeight * atten * pulse;',
      '    col += rc.rgb * rc.a * 1.55 * L;',
      '    // Mode 4 Spotlight: warm spotlight cone + helix cutout shadow cast onto aimed wall quadrant (zero THREE.Light)',
      '    if (uSpotOn > 0.5 && vLocal.y > 0.04) {',
      '      float wallAz = atan(vLocal.z, vLocal.x);',
      '      float da = atan(sin(wallAz - uSpotAz), cos(wallAz - uSpotAz));',
      '      float cone = smoothstep(0.62, 0.10, abs(da)) * smoothstep(0.0, 0.35, vLocal.y) * smoothstep(uWallH + 1.6, uWallH * 0.7, vLocal.y);',
      '      float shadowMask = mix(0.18, 1.0, open);',
      '      col += vec3(1.0, 0.93, 0.80) * cone * shadowMask * 0.78;',
      '    }',
      '  }',
      '  col = col / (1.0 + col * 0.50);',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');

    return new T.ShaderMaterial({
      uniforms: U, vertexShader: VS, fragmentShader: FS,
      side: T.FrontSide, toneMapped: true,
    });
  }

  // Build circular drum wall with doorway cut at +z (theta = +PI/2)
  function makeCircularWallWithDoorGeo(T, R, H, doorW, doorH, inward) {
    const segs = 64;
    const halfAng = Math.asin(Math.min(0.95, (doorW / 2) / R));
    const doorCenter = Math.PI / 2; // +z in (R*cos(a), y, R*sin(a))
    const pos = [], norm = [], idx = [];
    let vi = 0;

    function addArcBand(a0, a1, y0, y1, nSteps) {
      const base = vi;
      for (let i = 0; i <= nSteps; i++) {
        const a = a0 + (a1 - a0) * (i / nSteps);
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = inward ? -ca : ca, nz = inward ? -sa : sa;
        pos.push(R * ca, y0, R * sa, R * ca, y1, R * sa);
        norm.push(nx, 0, nz, nx, 0, nz);
        vi += 2;
      }
      for (let i = 0; i < nSteps; i++) {
        const b = base + i * 2;
        if (inward) idx.push(b, b + 3, b + 1, b, b + 2, b + 3);
        else idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
      }
    }

    // Main circular wall from doorCenter + halfAng around to doorCenter + 2*PI - halfAng
    addArcBand(doorCenter + halfAng, doorCenter + Math.PI * 2 - halfAng, 0, H, segs);
    // Transom strip above the doorway
    addArcBand(doorCenter - halfAng, doorCenter + halfAng, doorH, H, 10);

    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
    g.setIndex(idx);
    return g;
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
      const [vx, vz] = HEX_VERTS[i];
      if (i === 0) shape.moveTo(vx, vz); else shape.lineTo(vx, vz);
    }
    shape.closePath();
    const geo = new T.ShapeGeometry(shape);
    const m = new T.Matrix4();
    const q = new T.Quaternion().setFromEuler(new T.Euler(faceUp ? -Math.PI / 2 : Math.PI / 2, 0, 0, 'XYZ'));
    m.compose(new T.Vector3(0, yPos, 0), q, new T.Vector3(1, 1, 1));
    geo.applyMatrix4(m);
    return geo;
  }

  // ---- Deep-link views ----
  const VIEWS = {
    'helix-dome': [DOME.cx - 0.5, DOME.cz + 2.35, DOME.cx, DOME.cz, 0.04],
    'meme-gene': [DOME.cx - 0.5, DOME.cz + 2.35, DOME.cx, DOME.cz, 0.04],
    'helix-annex': [DOME.cx - 0.5, DOME.cz + 2.35, DOME.cx, DOME.cz, 0.04],
    'helix-dark-room': [DOME.cx - 0.5, DOME.cz + 2.35, DOME.cx, DOME.cz, 0.04],
    'helix-exterior': [DOME.cx - 0.6, -24.5, DOME.cx, DOME.cz + 2.5, 0.04],
    'helix-plinth': [DOME.cx - 0.5, DOME.cz + 5.55, DOME.cx + DOME.ctrlLocal[0], DOME.cz + DOME.ctrlLocal[1], -0.22],
    'map-panel': [-4.2, -26.4, -7.30, -27.25, -0.02],
  };

  function install(g) {
    const T = g.THREE, scene = g.scene, cam = g.camera, renderer = g.renderer;
    const isMob = (g.tier === 'low') || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
    const mapSize = isMob ? 1024 : 2048;

    const qUrl = new URLSearchParams(location.search);
    let domeOn = qUrl.get('dome') !== '0';
    let mode = Math.min(5, Math.max(1, parseInt(qUrl.get('mode') || '3', 10) || 3)); // default 3 Full light
    let rgb = qUrl.get('rgb') === '1';
    let spinOn = true;
    let spinAngle = 0, spinTravel = 0, waveClock = 0, rainbowClock = 0;
    let spotShadowAz = -Math.PI / 2;

    const ledAxis = [];
    for (let k = 0; k < DOME.rungs; k++) {
      const po = (183.5 - k * 22.5) * Math.PI / 180;
      ledAxis.push(Math.atan2(Math.sin(po), Math.cos(po)));
    }
    const weights = new Float32Array(DOME.rungs);
    const colors = Array.from({ length: DOME.rungs }, () => new T.Color());
    const WARM = new T.Color(1.0, 0.80, 0.46);
    const AMBER = new T.Color(1.0, 0.55, 0.12);

    // 63x1 RGBA DataTexture carrying live per-rung color * weight into wall/dome shader (252 bytes)
    const rungData = new Uint8Array(DOME.rungs * 4);
    const rungTex = new T.DataTexture(rungData, DOME.rungs, 1, T.RGBAFormat);
    rungTex.minFilter = T.LinearFilter; rungTex.magFilter = T.LinearFilter;
    rungTex.wrapS = T.ClampToEdgeWrapping; rungTex.wrapT = T.ClampToEdgeWrapping;
    rungTex.needsUpdate = true;

    const dummyTex = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dummyTex.needsUpdate = true;

    const tagDecor = m => {
      m.userData.decor = true; m.userData.noRay = true; m.userData.noGrab = true;
      m.castShadow = false; m.receiveShadow = false;
      return m;
    };

    // =========================================================================
    // 1. NEW DOMED CIRCULAR ROOM AT FRONT ENTRANCE (cx = 1.6, cz = -33.4, y = 0)
    // =========================================================================
    // Align the whole dome (including its apron, title, plaque and plinths) with the fence opening.
    const startFences = (g.tags && g.tags.world && g.tags.world.fences) || [];
    const fenceW = startFences.find(f => f.id === 'courtyard-start-outer-fence-w');
    const fenceE = startFences.find(f => f.id === 'courtyard-start-outer-fence-e');
    if (fenceW && fenceE) DOME.cx = (fenceW.x1 + fenceE.x0) / 2;
    for (const k of Object.keys(VIEWS)) {
      if (k === 'map-panel') continue;
      const v = VIEWS[k];
      if (k === 'helix-exterior') { VIEWS[k] = [DOME.cx, -24.5, DOME.cx, DOME.cz + 2.5, 0.04]; }
      else if (k === 'helix-plinth') { VIEWS[k] = [DOME.cx - 0.5, DOME.cz + 5.55, DOME.cx + DOME.ctrlLocal[0], DOME.cz + DOME.ctrlLocal[1], v[4]]; }
      else { VIEWS[k] = [DOME.cx - 0.5, DOME.cz + 2.35, DOME.cx, DOME.cz, v[4]]; }
    }
    const domeRoot = new T.Group();
    domeRoot.name = 'helixDome1084';
    domeRoot.position.set(DOME.cx, 0, DOME.cz);
    domeRoot.rotation.set(0, 0, 0); // door faces +z, toward the fence opening
    domeRoot.visible = domeOn;
    scene.add(domeRoot);

    const domeUniforms = {};
    if (window.helixFX && window.helixFX.setMobile) window.helixFX.setMobile(isMob);
    const domeWallMat = (window.helixFX && window.helixFX.makeProjectedWallMat)
      ? window.helixFX.makeProjectedWallMat(T, dummyTex, { plinthH: DOME.plinthH, plinthR: DOME.plinthR, targetH: DOME.targetH, wallH: DOME.wallH, ceilH: DOME.wallH, rungTex, isDome: true }, domeUniforms)
      : makeProjectedWallMat(T, dummyTex, rungTex, DOME.wallH, domeUniforms);

    // Interior circular drum wall (with doorway opening at +z)
    const inWall = tagDecor(new T.Mesh(makeCircularWallWithDoorGeo(T, DOME.R, DOME.wallH, DOME.doorW, DOME.doorH, true), domeWallMat));
    inWall.name = 'helixDome1084-inWall';
    domeRoot.add(inWall);

    // Interior floor (circular dark floor receiving projected lower-rung shadows)
    const inFloor = tagDecor(new T.Mesh(new T.CircleGeometry(DOME.R + 0.04, 64), domeWallMat));
    inFloor.rotation.x = -Math.PI / 2; inFloor.position.y = 0.015;
    inFloor.name = 'helixDome1084-inFloor';
    domeRoot.add(inFloor);

    // Interior hemispherical dome cap (SphereGeometry upper hemisphere, BackSide so normals point inward!)
    const inDomeGeo = new T.SphereGeometry(DOME.R, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    // Flip normals inward and bake position transform so vLocal in shader matches room coordinates
    inDomeGeo.scale(1, DOME.domeScaleY, 1);
    inDomeGeo.translate(0, DOME.wallH, 0);
    // Invert winding & normals so FrontSide renders cleanly on interior
    const dPos = inDomeGeo.attributes.position, dNorm = inDomeGeo.attributes.normal, dIdx = inDomeGeo.index;
    for (let i = 0; i < dNorm.count; i++) dNorm.setXYZ(i, -dNorm.getX(i), -dNorm.getY(i), -dNorm.getZ(i));
    for (let i = 0; i < dIdx.count; i += 3) { const b = dIdx.getX(i + 1); dIdx.setX(i + 1, dIdx.getX(i + 2)); dIdx.setX(i + 2, b); }
    inDomeGeo.index.needsUpdate = true; dNorm.needsUpdate = true;
    const inDome = tagDecor(new T.Mesh(inDomeGeo, domeWallMat));
    inDome.name = 'helixDome1084-inDome';
    domeRoot.add(inDome);

    // Exterior architecture: travertine drum + cornice + dome + bronze oculus + portal + walkway apron
    const travMat = new T.MeshStandardMaterial({ color: 0xe4d7c1, roughness: 0.72, metalness: 0.06 });
    const domeExtMat = new T.MeshStandardMaterial({ color: 0xd9cbb3, roughness: 0.65, metalness: 0.12 });
    const bronzeMat = new T.MeshStandardMaterial({ color: 0x3b332a, roughness: 0.48, metalness: 0.68 });
    const brassMat = new T.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.34, metalness: 0.82 });
    const vestDarkMat = new T.MeshBasicMaterial({ color: 0x07080c, side: T.DoubleSide });

    const extWall = tagDecor(new T.Mesh(makeCircularWallWithDoorGeo(T, DOME.Rout, DOME.wallH + 0.08, DOME.doorW + 0.12, DOME.doorH + 0.06, false), travMat));
    extWall.name = 'helixDome1084-extWall';
    domeRoot.add(extWall);

    // Base plinth ring & cornice ring
    const baseRing = tagDecor(new T.Mesh(new T.CylinderGeometry(DOME.Rout + 0.08, DOME.Rout + 0.12, 0.20, 48, 1, true), bronzeMat));
    baseRing.position.y = 0.10; domeRoot.add(baseRing);
    const cornice = tagDecor(new T.Mesh(new T.TorusGeometry(DOME.Rout + 0.05, 0.09, 10, 48), travMat));
    cornice.rotation.x = Math.PI / 2; cornice.position.y = DOME.wallH + 0.05; domeRoot.add(cornice);
    const corniceTrim = tagDecor(new T.Mesh(new T.TorusGeometry(DOME.Rout + 0.10, 0.035, 8, 48), brassMat));
    corniceTrim.rotation.x = Math.PI / 2; corniceTrim.position.y = DOME.wallH + 0.14; domeRoot.add(corniceTrim);

    // Exterior dome cap + bronze oculus finial
    const extDome = tagDecor(new T.Mesh(new T.SphereGeometry(DOME.Rout + 0.02, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), domeExtMat));
    extDome.scale.set(1, DOME.domeScaleY, 1); extDome.position.y = DOME.wallH + 0.05;
    extDome.name = 'helixDome1084-extDome';
    domeRoot.add(extDome);
    const oculus = tagDecor(new T.Mesh(new T.CylinderGeometry(0.46, 0.54, 0.18, 24), bronzeMat));
    oculus.position.y = DOME.wallH + DOME.Rout * DOME.domeScaleY + 0.05; domeRoot.add(oculus);
    const finial = tagDecor(new T.Mesh(new T.SphereGeometry(0.16, 16, 12), brassMat));
    finial.position.y = DOME.wallH + DOME.Rout * DOME.domeScaleY + 0.22; domeRoot.add(finial);

    // Exterior entrance portal on +z face (local z from 3.10 to 3.95, total width 3.80 m)
    const pZ = DOME.portalZ, pDepth = 0.85, pMidZ = pZ - pDepth / 2;
    const halfD = DOME.doorW / 2; // 0.95 m
    // Left pier (x from -1.90 to -0.95) & Right pier (x from +0.95 to +1.90, carries the exterior plaque!)
    const pierL = tagDecor(new T.Mesh(new T.BoxGeometry(0.95, DOME.wallH + 0.15, pDepth), travMat));
    pierL.position.set(-halfD - 0.475, (DOME.wallH + 0.15) / 2, pMidZ); domeRoot.add(pierL);
    const pierR = tagDecor(new T.Mesh(new T.BoxGeometry(0.95, DOME.wallH + 0.15, pDepth), travMat));
    pierR.position.set(+halfD + 0.475, (DOME.wallH + 0.15) / 2, pMidZ); domeRoot.add(pierR);
    // Lintel above door (y from 2.65 to 3.45, width 3.96 m)
    const lintel = tagDecor(new T.Mesh(new T.BoxGeometry(3.96, 0.82, pDepth + 0.08), travMat));
    lintel.position.set(0, DOME.doorH + 0.41, pMidZ + 0.02); domeRoot.add(lintel);
    const capStone = tagDecor(new T.Mesh(new T.BoxGeometry(4.12, 0.12, pDepth + 0.18), bronzeMat));
    capStone.position.set(0, DOME.doorH + 0.86, pMidZ + 0.02); domeRoot.add(capStone);

    // Dark vestibule inner cheeks + ceiling + brass door surround
    const cheekL = tagDecor(new T.Mesh(new T.PlaneGeometry(pDepth + 0.25, DOME.doorH), vestDarkMat));
    cheekL.position.set(-halfD + 0.01, DOME.doorH / 2, pMidZ - 0.05); cheekL.rotation.y = Math.PI / 2; domeRoot.add(cheekL);
    const cheekR = tagDecor(new T.Mesh(new T.PlaneGeometry(pDepth + 0.25, DOME.doorH), vestDarkMat));
    cheekR.position.set(+halfD - 0.01, DOME.doorH / 2, pMidZ - 0.05); cheekR.rotation.y = -Math.PI / 2; domeRoot.add(cheekR);
    const vestCeil = tagDecor(new T.Mesh(new T.PlaneGeometry(DOME.doorW, pDepth + 0.25), vestDarkMat));
    vestCeil.position.set(0, DOME.doorH - 0.01, pMidZ - 0.05); vestCeil.rotation.x = Math.PI / 2; domeRoot.add(vestCeil);
    // Brass door frame
    const jL = tagDecor(new T.Mesh(new T.BoxGeometry(0.08, DOME.doorH + 0.06, 0.08), brassMat));
    jL.position.set(-halfD, DOME.doorH / 2, pZ + 0.02); domeRoot.add(jL);
    const jR = tagDecor(new T.Mesh(new T.BoxGeometry(0.08, DOME.doorH + 0.06, 0.08), brassMat));
    jR.position.set(+halfD, DOME.doorH / 2, pZ + 0.02); domeRoot.add(jR);
    const jT = tagDecor(new T.Mesh(new T.BoxGeometry(DOME.doorW + 0.16, 0.08, 0.08), brassMat));
    jT.position.set(0, DOME.doorH + 0.02, pZ + 0.02); domeRoot.add(jT);

    // Paved travertine entrance apron bridging courtyard-start to the doorway.
    const apronStart = 3.0, apronEnd = -28.35 - DOME.cz;
    const apron = tagDecor(new T.Mesh(new T.BoxGeometry(3.85, 0.03, apronEnd - apronStart), travMat));
    apron.position.set(0, 0.015, (apronStart + apronEnd) / 2); apron.name = 'helixDome1084-apron';
    domeRoot.add(apron);
    // Widen the outside apron on the console side, without extending under the fence.
    const sideEnd = -28.85 - DOME.cz, sideStart = 3.65;
    const sideApron = tagDecor(new T.Mesh(new T.BoxGeometry(0.65, 0.03, sideEnd - sideStart), travMat));
    sideApron.position.set(-2.20, 0.015, (sideStart + sideEnd) / 2); sideApron.name = 'helixDome1084-consoleApron';
    domeRoot.add(sideApron);

    // TITLE ABOVE THE DOOR: "THE PATTERNS THAT PATTERN US"
    const titleSign = tagDecor(new T.Mesh(
      new T.PlaneGeometry(2.96, 0.44),
      new T.MeshBasicMaterial({ map: makeTitleSignTex(T, 'THE PATTERNS THAT PATTERN US'), toneMapped: false })
    ));
    titleSign.position.set(0, DOME.doorH + 0.41, pZ + 0.065);
    titleSign.name = 'helixDome1084-titleSign';
    domeRoot.add(titleSign);

    // EXTERIOR PLAQUE ON THE OUTSIDE OF THE DOOR (right pier, eye level y = 1.45 m)
    const plaqueFrame = tagDecor(new T.Mesh(new T.BoxGeometry(0.88, 0.66, 0.03), brassMat));
    plaqueFrame.position.set(halfD + 0.475, 1.45, pZ + 0.015);
    domeRoot.add(plaqueFrame);
    const plaqueMesh = tagDecor(new T.Mesh(
      new T.PlaneGeometry(0.84, 0.62),
      new T.MeshBasicMaterial({ map: makeExteriorPlaqueTex(T), toneMapped: false })
    ));
    plaqueMesh.position.set(halfD + 0.475, 1.45, pZ + 0.035);
    plaqueMesh.name = 'helixDome1084-plaque';
    domeRoot.add(plaqueMesh);

    // Central dark sculpture plinth (0.88 m tall)
    const plinthGrp = new T.Group(); plinthGrp.name = 'helixAnnex1030-plinth';
    const plinthMat = new T.MeshStandardMaterial({ color: 0x16181e, metalness: 0.78, roughness: 0.40 });
    const collarMat = new T.MeshStandardMaterial({ color: 0x2a2016, metalness: 0.85, roughness: 0.35 });
    if (window.helixFX && window.helixFX.enhancePlinthMat) { window.helixFX.enhancePlinthMat(T, plinthMat, 'body'); window.helixFX.enhancePlinthMat(T, collarMat, 'collar'); }
    const bodyH = DOME.plinthH - 0.056;
    const pBody = new T.Mesh(new T.CylinderGeometry(DOME.plinthR, DOME.plinthR + 0.02, bodyH, 32), plinthMat);
    pBody.position.y = 0.04 + bodyH / 2;
    const pBase = new T.Mesh(new T.CylinderGeometry(DOME.plinthR - 0.04, DOME.plinthR - 0.04, 0.04, 24), new T.MeshBasicMaterial({ color: 0x050507 }));
    pBase.position.y = 0.02;
    const pTop = new T.Mesh(new T.CylinderGeometry(DOME.plinthR + 0.005, DOME.plinthR + 0.005, 0.016, 32), collarMat);
    pTop.position.y = DOME.plinthH - 0.008;
    for (const m of [pBody, pBase, pTop]) plinthGrp.add(tagDecor(m));
    domeRoot.add(plinthGrp);

    // =========================================================================
    // 2. PANEL 2: SCULPTURE CONTROL PLINTH ON THE OUTSIDE APRON
    // =========================================================================
    // Walls, portal and plaque are the dome's own architecture; props remain subject to doorway checks.
    domeRoot.traverse(o => { if (o.isMesh) o.userData.domeArchitecture1084 = true; });
    plinthGrp.traverse(o => { delete o.userData.domeArchitecture1084; });
    const ctrlGrp = new T.Group();
    ctrlGrp.name = 'helixControlPlinth1084';
    ctrlGrp.position.set(DOME.ctrlLocal[0], 0, DOME.ctrlLocal[1]);
    ctrlGrp.rotation.y = 0.30; // angled toward visitors arriving from the courtyard
    domeRoot.add(ctrlGrp);

    const pedMat = new T.MeshStandardMaterial({ color: 0x171a22, metalness: 0.72, roughness: 0.38 });
    const ped = tagDecor(new T.Mesh(new T.BoxGeometry(0.62, 0.80, 0.40), pedMat)); ped.position.y = 0.40;
    const pedBase = tagDecor(new T.Mesh(new T.BoxGeometry(0.70, 0.06, 0.48), brassMat)); pedBase.position.y = 0.03;
    const pedCap = tagDecor(new T.Mesh(new T.BoxGeometry(0.66, 0.03, 0.44), brassMat)); pedCap.position.y = 0.815;
    ctrlGrp.add(ped, pedBase, pedCap);

    // GAL-38: larger sculpture console, readable and tappable from standing distance on phone.
    const SCW = 1024, SCH = 832;
    const sCv = document.createElement('canvas'); sCv.width = SCW; sCv.height = SCH;
    const sCtx = sCv.getContext('2d');
    const sTex = new T.CanvasTexture(sCv); sTex.colorSpace = T.SRGBColorSpace;
    const sScreen = new T.Mesh(new T.PlaneGeometry(1.16, 0.94), new T.MeshBasicMaterial({ map: sTex, toneMapped: false }));
    sScreen.position.set(0, 1.20, 0.06); sScreen.rotation.x = -0.50;
    sScreen.name = 'helixPlinthScreen1084';
    const sFrame = tagDecor(new T.Mesh(new T.BoxGeometry(1.22, 1.00, 0.03), brassMat));
    sFrame.position.set(0, 1.185, 0.045); sFrame.rotation.x = -0.50;
    ctrlGrp.add(sFrame, sScreen);

    const sculptureHits = [];
    function drawSculpturePlinth() {
      sculptureHits.length = 0;
      sCtx.fillStyle = '#0e1118'; sCtx.fillRect(0, 0, SCW, SCH);
      sCtx.strokeStyle = '#d4ad52'; sCtx.lineWidth = 8; sCtx.strokeRect(5, 5, SCW - 10, SCH - 10);
      sCtx.fillStyle = '#ffdf88'; sCtx.font = '700 40px Georgia, serif'; sCtx.textAlign = 'center';
      sCtx.fillText('HELIX LIGHTING CONTROLS', SCW / 2, 58);

      const btnW = 300, btnH = 84, gap = 18;
      for (let i = 0; i < 5; i++) {
        const row = i < 3 ? 0 : 1;
        const col = i < 3 ? i : i - 3;
        const count = row === 0 ? 3 : 2;
        const totalW = count * btnW + (count - 1) * gap;
        const bx = (SCW - totalW) / 2 + col * (btnW + gap);
        const by = 80 + row * (btnH + 14);
        const on = mode === i + 1;
        sCtx.fillStyle = on ? '#3a2d14' : '#181c26';
        sCtx.fillRect(bx, by, btnW, btnH);
        sCtx.strokeStyle = on ? '#ffd860' : '#4a5568';
        sCtx.lineWidth = on ? 5 : 3; sCtx.strokeRect(bx, by, btnW, btnH);
        sCtx.fillStyle = on ? '#fff0b8' : '#c8d2e0';
        sCtx.font = '700 32px system-ui, sans-serif'; sCtx.textAlign = 'center';
        sCtx.fillText(MODE_LABELS[i], bx + btnW / 2, by + 54);
        sculptureHits.push({ kind: 'mode', val: i + 1, u0: bx / SCW, u1: (bx + btnW) / SCW, v0: 1 - (by + btnH) / SCH, v1: 1 - by / SCH });
      }

      const sToggles = helixToggles.list('sculpture');
      const cols = sToggles.length > 4 ? 2 : 1;
      const rows = Math.ceil(sToggles.length / cols);
      const startY = 282, padX = 28, colGap = 18, rowGap = 12;
      const rw = (SCW - padX * 2 - colGap * (cols - 1)) / cols;
      const maxH = Math.min(84, Math.max(44, Math.floor((SCH - startY - 22 - rowGap * Math.max(0, rows - 1)) / Math.max(1, rows))));
      for (let idx = 0; idx < sToggles.length; idx++) {
        const e = sToggles[idx];
        const col = idx % cols, row = Math.floor(idx / cols);
        const rx = padX + col * (rw + colGap);
        const ty = startY + row * (maxH + rowGap);
        if (ty + maxH > SCH - 8) break;
        const val = e.get();
        const isOn = e.type === 'toggle' ? !!val : true;
        sCtx.fillStyle = isOn ? '#1e2c3e' : '#151922';
        sCtx.fillRect(rx, ty, rw, maxH);
        sCtx.strokeStyle = isOn ? '#e8c050' : '#4a5568';
        sCtx.lineWidth = 3; sCtx.strokeRect(rx, ty, rw, maxH);
        const lbl = e.label.length > 22 ? e.label.slice(0, 21) + '…' : e.label;
        sCtx.fillStyle = '#edf2f7'; sCtx.font = '600 28px system-ui, sans-serif'; sCtx.textAlign = 'left';
        sCtx.fillText(lbl, rx + 16, ty + maxH * 0.64);
        const vStr = e.type === 'toggle' ? (val ? 'ON' : 'OFF') : String(val);
        sCtx.fillStyle = isOn ? '#ffd860' : '#9aa6b8'; sCtx.font = '700 26px system-ui, sans-serif'; sCtx.textAlign = 'right';
        sCtx.fillText(vStr.length > 13 ? vStr.slice(0, 12) + '…' : vStr, rx + rw - 16, ty + maxH * 0.64);
        sculptureHits.push({ kind: 'toggle', name: e.name, u0: rx / SCW, u1: (rx + rw) / SCW, v0: 1 - (ty + maxH) / SCH, v1: 1 - ty / SCH });
      }
      sTex.needsUpdate = true;
    }

    // =========================================================================
    // 3. PANEL 1: MAIN PANEL BY THE GALLERY MAP AT ENTRANCE (courtyard-start)
    // Mounted on room-04/5o beside the map (s = +2.50, n = [0.866, -0.5], t = [-0.5, -0.866])
    // =========================================================================
    const MAP_WALL = { mid: [-6.118, -25.047], n: [0.866, -0.5], t: [-0.5, -0.866], s: 2.50 };
    const MP_X = MAP_WALL.mid[0] + MAP_WALL.t[0] * MAP_WALL.s + MAP_WALL.n[0] * 0.085;
    const MP_Z = MAP_WALL.mid[1] + MAP_WALL.t[1] * MAP_WALL.s + MAP_WALL.n[1] * 0.085;
    const mapPanelGrp = new T.Group();
    mapPanelGrp.name = 'mainTogglePanel1084';
    mapPanelGrp.position.set(MP_X, 1.58, MP_Z);
    mapPanelGrp.rotation.y = Math.atan2(MAP_WALL.n[0], MAP_WALL.n[1]);
    scene.add(mapPanelGrp);

    const MPW = 1024, MPH = 1280;
    const mCv = document.createElement('canvas'); mCv.width = MPW; mCv.height = MPH;
    const mCtx = mCv.getContext('2d');
    const mTex = new T.CanvasTexture(mCv); mTex.colorSpace = T.SRGBColorSpace;
    const mFrame = tagDecor(new T.Mesh(new T.BoxGeometry(1.42, 1.76, 0.05), bronzeMat));
    mFrame.position.z = -0.028;
    const mBrass = tagDecor(new T.Mesh(new T.BoxGeometry(1.46, 1.80, 0.03), brassMat));
    mBrass.position.z = -0.038;
    const mScreen = new T.Mesh(new T.PlaneGeometry(1.36, 1.70), new T.MeshBasicMaterial({ map: mTex, toneMapped: false }));
    mScreen.name = 'mainTogglePanelScreen1084';
    mapPanelGrp.add(mBrass, mFrame, mScreen);

    const mainHits = [];
    function drawMainPanel() {
      mainHits.length = 0;
      mCtx.fillStyle = '#11151e'; mCtx.fillRect(0, 0, MPW, MPH);
      mCtx.strokeStyle = '#d4ad52'; mCtx.lineWidth = 8; mCtx.strokeRect(6, 6, MPW - 12, MPH - 12);
      mCtx.fillStyle = '#ffdf88'; mCtx.font = '700 32px Georgia, serif'; mCtx.textAlign = 'center';
      mCtx.fillText('GALLERY CONTROLS', MPW / 2, 46);
      mCtx.fillStyle = '#9aa8bd'; mCtx.font = '500 18px system-ui, sans-serif';
      mCtx.fillText('Click or tap any switch · Synced with room plinths', MPW / 2, 76);

      const groups = [
        { key: 'gallery', title: 'GALLERY ENHANCEMENTS' },
        { key: 'sculpture', title: 'HELIX SCULPTURE' },
        { key: 'guitar', title: 'GUITAR HOLOGRAM' },
        { key: 'fountain', title: 'CENTER FOUNTAIN' },
      ];
      // Include any extra custom groups registered by other branches
      const known = new Set(groups.map(g => g.key));
      for (const e of helixToggles.list()) {
        if (!known.has(e.group)) { known.add(e.group); groups.push({ key: e.group, title: e.group.toUpperCase() }); }
      }

      let y = 100;
      const padX = 32, colGap = 16, colW = (MPW - padX * 2 - colGap) / 2;
      const drawTile = (e, x, ty, w, bh) => {
        const val = e.get();
        const isOn = e.type === 'toggle' ? !!val : true;
        mCtx.fillStyle = isOn ? '#1c2a3a' : '#161922';
        mCtx.fillRect(x, ty, w, bh);
        mCtx.strokeStyle = isOn ? '#66c2e8' : '#434c5e';
        mCtx.lineWidth = 2; mCtx.strokeRect(x, ty, w, bh);
        const pillW = w < 560 ? 116 : 156;
        const pillX = x + w - pillW - 10;
        const maxLbl = w < 560 ? 22 : 36;
        const lbl = e.label.length > maxLbl ? e.label.slice(0, maxLbl - 1) + '…' : e.label;
        mCtx.fillStyle = '#edf2f7'; mCtx.font = (w < 560 ? '600 19px' : '600 21px') + ' system-ui, sans-serif'; mCtx.textAlign = 'left';
        mCtx.fillText(lbl, x + 14, ty + bh * 0.64);
        mCtx.fillStyle = e.type === 'toggle' ? (isOn ? '#2c7a4b' : '#4a262a') : '#2a384c';
        mCtx.fillRect(pillX, ty + 6, pillW, bh - 12);
        mCtx.fillStyle = '#ffffff'; mCtx.font = '700 17px system-ui, sans-serif'; mCtx.textAlign = 'center';
        const vStr = e.type === 'toggle' ? (isOn ? 'ON' : 'OFF') : String(val);
        mCtx.fillText(vStr.length > 11 ? vStr.slice(0, 10) + '…' : vStr, pillX + pillW / 2, ty + bh * 0.64);
        mainHits.push({ name: e.name, u0: x / MPW, u1: (x + w) / MPW, v0: 1 - (ty + bh) / MPH, v1: 1 - ty / MPH });
      };

      for (const grp of groups) {
        const items = helixToggles.list(grp.key);
        if (!items.length) continue;
        mCtx.fillStyle = '#d4ad52'; mCtx.font = '700 20px system-ui, sans-serif'; mCtx.textAlign = 'left';
        mCtx.fillText(grp.title, padX, y + 18);
        mCtx.strokeStyle = '#3a3428'; mCtx.lineWidth = 2;
        mCtx.beginPath(); mCtx.moveTo(padX, y + 26); mCtx.lineTo(MPW - padX, y + 26); mCtx.stroke();
        y += 34;

        let i = 0;
        const twoCol = items.length >= 3;
        while (i < items.length) {
          const e = items[i];
          if (e.name === 'guitar-prev' && items[i + 1] && items[i + 1].name === 'guitar-next') {
            const e2 = items[i + 1];
            const bh = 46;
            for (const [bx, item] of [[padX, e], [padX + colW + colGap, e2]]) {
              mCtx.fillStyle = '#1b2d42'; mCtx.fillRect(bx, y, colW, bh);
              mCtx.strokeStyle = '#58c4f0'; mCtx.lineWidth = 2; mCtx.strokeRect(bx, y, colW, bh);
              mCtx.fillStyle = '#e8faff'; mCtx.font = '700 20px system-ui, sans-serif'; mCtx.textAlign = 'center';
              mCtx.fillText(String(item.get()), bx + colW / 2, y + 30);
              mainHits.push({ name: item.name, u0: bx / MPW, u1: (bx + colW) / MPW, v0: 1 - (y + bh) / MPH, v1: 1 - y / MPH });
            }
            y += bh + 8;
            i += 2;
            continue;
          }
          if (e.type === 'info') {
            const bh = 40;
            mCtx.fillStyle = '#171d29'; mCtx.fillRect(padX, y, MPW - padX * 2, bh);
            mCtx.fillStyle = '#ffd87a'; mCtx.font = '600 19px system-ui, sans-serif'; mCtx.textAlign = 'left';
            const txt = String(e.get());
            mCtx.fillText(txt.length > 68 ? txt.slice(0, 66) + '…' : txt, padX + 14, y + 27);
            y += bh + 8;
            i++;
            continue;
          }
          const bh = 46;
          if (twoCol && items[i + 1] && items[i + 1].type !== 'info' && items[i + 1].name !== 'guitar-prev') {
            drawTile(e, padX, y, colW, bh);
            drawTile(items[i + 1], padX + colW + colGap, y, colW, bh);
            y += bh + 8;
            i += 2;
          } else {
            drawTile(e, padX, y, MPW - padX * 2, bh);
            y += bh + 8;
            i++;
          }
        }
        y += 10;
      }
      mTex.needsUpdate = true;
    }

    // =========================================================================
    // 4. REMOVABLE FENCE GATE (closes the split fence at z=-28.68 when dome is OFF)
    // =========================================================================
    const fenceGateGrp = new T.Group();
    fenceGateGrp.name = 'startFenceGate1084';
    fenceGateGrp.visible = !domeOn;
    scene.add(fenceGateGrp);
    {
      const fMat = new T.MeshStandardMaterial({ color: 0x3a3228, roughness: 0.55, metalness: 0.65 });
      const topBar = tagDecor(new T.Mesh(new T.BoxGeometry(3.92, 0.06, 0.06), fMat));
      topBar.position.set(1.6, 0.96, -28.68); fenceGateGrp.add(topBar);
      const midBar = tagDecor(new T.Mesh(new T.BoxGeometry(3.92, 0.05, 0.05), fMat));
      midBar.position.set(1.6, 0.48, -28.68); fenceGateGrp.add(midBar);
      for (let x = -0.3; x <= 3.51; x += 0.475) {
        const post = tagDecor(new T.Mesh(new T.BoxGeometry(0.05, 1.0, 0.05), fMat));
        post.position.set(x, 0.5, -28.68); fenceGateGrp.add(post);
      }
    }

    // =========================================================================
    // 5. OLD KINOTEKA HEXAGONAL ANNEX (built hidden; shown ONLY when domeOn === false)
    // =========================================================================
    const kinoRoot = new T.Group();
    kinoRoot.name = 'helixAnnex1030';
    const ko = kW(KROOM.cx, KROOM.cz);
    kinoRoot.position.set(ko[0], KINO.rise, ko[1]);
    kinoRoot.rotation.y = Math.atan2(KINO.F[0], KINO.F[1]);
    kinoRoot.visible = false;
    scene.add(kinoRoot);

    const kinoUniforms = {};
    const kinoWallMat = (window.helixFX && window.helixFX.makeProjectedWallMat)
      ? window.helixFX.makeProjectedWallMat(T, dummyTex, { plinthH: DOME.plinthH, plinthR: DOME.plinthR, targetH: DOME.targetH, wallH: KCH, ceilH: KCH, rungTex, isDome: false }, kinoUniforms)
      : makeProjectedWallMat(T, dummyTex, rungTex, KCH, kinoUniforms);
    const addKWall = (w, h, px, py, pz, rx, ry, rz, mat, name) => {
      const m = tagDecor(new T.Mesh(makeTransformedPlane(T, w, h, px, py, pz, rx, ry, rz), mat));
      m.name = name; kinoRoot.add(m);
    };
    const kFloor = tagDecor(new T.Mesh(makeHexCapGeo(T, 0.015, true), kinoWallMat)); kinoRoot.add(kFloor);
    const kCeil = tagDecor(new T.Mesh(makeHexCapGeo(T, KCH, false), kinoWallMat)); kinoRoot.add(kCeil);
    for (let i = 0; i < 6; i++) {
      if (i === 3) continue;
      const [nx, nz] = HEX_NORMS[i];
      addKWall(SIDE, KCH, AP * nx, KCH / 2, AP * nz, 0, Math.atan2(-nx, -nz), 0, kinoWallMat, 'kinoHex-w' + i);
    }
    const kHalfD = KROOM.doorW / 2, kSideW = (SIDE - KROOM.doorW) / 2;
    addKWall(kSideW, KCH, -AP, KCH / 2, -(kHalfD + kSideW / 2), 0, Math.PI / 2, 0, kinoWallMat, 'kinoHex-ws');
    addKWall(kSideW, KCH, -AP, KCH / 2, +(kHalfD + kSideW / 2), 0, Math.PI / 2, 0, kinoWallMat, 'kinoHex-wn');
    addKWall(KROOM.doorW, KCH - KROOM.doorH, -AP, KROOM.doorH + (KCH - KROOM.doorH) / 2, 0, 0, Math.PI / 2, 0, kinoWallMat, 'kinoHex-wt');
    // Old Kinoteka plinth
    const kPlinth = plinthGrp.clone();
    kinoRoot.add(kPlinth);

    // Kinoteka east wall cut management (ONLY cut when domeOn === false; restored cleanly when domeOn === true)
    let kinoCutState = null;
    function syncKinotekaWall() {
      const hall = scene.getObjectByName('kino800-hall');
      if (!hall) return;
      if (!domeOn && !kinoCutState) {
        const hiddenOrig = [], addedSegs = [];
        const rise = KINO.rise;
        for (const m of [...hall.children]) {
          if (m.isMesh && m.position.x > 5.4 && m.position.y > rise + 2.5 && m.position.y < rise + 3.6 && Math.abs(m.position.z - KROOM.doorV) < 0.35) {
            hiddenOrig.push(m); m.visible = false; continue;
          }
          const p = m.geometry && m.geometry.parameters;
          if (!m.isMesh || !p || p.width !== 14 || Math.abs(m.position.x - 5.97) > 0.03) continue;
          const H = p.height, y0 = m.position.y - H / 2;
          hiddenOrig.push(m); m.visible = false;
          const addSeg = (va, vb, ya, yb) => {
            if (vb - va < 0.01 || yb - ya < 0.01) return;
            const q = new T.Mesh(new T.PlaneGeometry(vb - va, yb - ya), m.material);
            q.position.set(m.position.x, (ya + yb) / 2, (va + vb) / 2);
            q.rotation.copy(m.rotation);
            q.name = 'helixAnnex1030-hallwall';
            q.userData.decor800 = true; q.userData.noRay = true; q.userData.decor = true; q.userData.noGrab = true;
            hall.add(q); addedSegs.push(q);
          };
          addSeg(11, KROOM.doorV - kHalfD, y0, y0 + H);
          addSeg(KROOM.doorV + kHalfD, 25, y0, y0 + H);
          if (y0 + H > rise + KROOM.doorH + 0.01) addSeg(KROOM.doorV - kHalfD, KROOM.doorV + kHalfD, Math.max(y0, rise + KROOM.doorH), y0 + H);
        }
        kinoCutState = { hiddenOrig, addedSegs };
      } else if (domeOn && kinoCutState) {
        for (const m of kinoCutState.hiddenOrig) m.visible = true;
        for (const q of kinoCutState.addedSegs) { q.parent && q.parent.remove(q); q.geometry.dispose(); }
        kinoCutState = null;
      }
    }

    // =========================================================================
    // 6. HELIX SCULPTURE LOADING & GPU BAKE (shared between dome & old annex!)
    // =========================================================================
    let helixGrp = null, spineLeds = null, envRT = null, cylRT = null, silScene = null;

    function attachHelixToActiveRoom() {
      if (!helixGrp) return;
      const parent = domeOn ? domeRoot : kinoRoot;
      if (helixGrp.parent !== parent) parent.add(helixGrp);
    }

    function disposeGPU() {
      if (helixGrp) {
        helixGrp.traverse(o => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) { o.material.envMap = null; o.material.needsUpdate = true; } });
      }
      plinthMat.envMap = null; plinthMat.needsUpdate = true;
      for (const u of [domeUniforms, kinoUniforms]) { u.uCylMap.value = dummyTex; u.uReady.value = 0; }
      if (envRT) { envRT.dispose(); envRT = null; }
      if (cylRT) { cylRT.dispose(); cylRT = null; }
      st.baked = false;
    }

    function bakeGPU() {
      if (!helixGrp || !silScene) return;
      if (!envRT) {
        envRT = bakeLocalPMREM(T, renderer);
        helixGrp.traverse(o => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) { o.material.envMap = envRT.texture; o.material.needsUpdate = true; } });
        plinthMat.envMap = envRT.texture; plinthMat.needsUpdate = true;
      }
      if (!cylRT) {
        cylRT = bakeCylShadowMap(T, renderer, silScene, mapSize);
        for (const u of [domeUniforms, kinoUniforms]) {
          u.uCylMap.value = cylRT.texture;
          u.uPx.value = 1 / mapSize;
          u.uReady.value = 1;
        }
      }
      st.baked = true;
    }

    async function loadGLB() {
      if (st.loading || st.loaded) return;
      st.loading = true;
      try {
        const res = await fetch(GLB_URL);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const parts = parseGLB(T, await res.arrayBuffer());
        helixGrp = new T.Group(); helixGrp.name = 'helixAnnex1030-sculpture';
        helixGrp.position.set(0, DOME.plinthH, 0);
        helixGrp.scale.setScalar(SCALE);
        helixGrp.rotation.y = spinAngle;

        silScene = new T.Scene(); silScene.background = new T.Color(0x000000);
        const silGrp = new T.Group(); silGrp.position.set(0, DOME.plinthH, 0); silGrp.scale.setScalar(SCALE);
        silScene.add(silGrp);
        const silMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });

        const makeSteelMat = (col, rough, envI) => {
          const mat = new T.MeshStandardMaterial({
            color: col, metalness: 1.0, roughness: rough,
            envMapIntensity: envI, side: T.DoubleSide,
          });
          mat.onBeforeCompile = shader => {
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nvarying vec3 vHelixPos;')
              .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHelixPos = position;');
            shader.fragmentShader = shader.fragmentShader
              .replace('#include <common>', '#include <common>\nvarying vec3 vHelixPos;')
              .replace('#include <emissivemap_fragment>', [
                '#include <emissivemap_fragment>',
                'float kR = clamp((vHelixPos.y - 0.1270) / 0.05079, 0.0, 62.0);',
                'float phiL = -0.12653637 - kR * 0.39269908;',
                'vec2 ledP = vec2(cos(phiL), sin(phiL)) * 0.196;',
                'float dLed = length(vHelixPos.xz - ledP);',
                'float spineBounce = exp(-dLed * 22.0) * 0.65 + exp(-dLed * 7.5) * 0.14;',
                'totalEmissiveRadiance += vec3(1.0, 0.78, 0.44) * spineBounce;',
              ].join('\n'));
          };
          return mat;
        };

        const matInner = (window.helixFX && window.helixFX.makeSculptureMat) ? window.helixFX.makeSculptureMat(T, 'inner', 0.24, 0xdce2ea, 1.30) : makeSteelMat(0xdce2ea, 0.24, 1.30);
        const matRungs = (window.helixFX && window.helixFX.makeSculptureMat) ? window.helixFX.makeSculptureMat(T, 'rungs', 0.16, 0xf0f4f8, 1.45) : makeSteelMat(0xf0f4f8, 0.16, 1.45);
        for (const p of parts) {
          const isRungs = /rung/i.test(p.name);
          const mesh = tagDecor(new T.Mesh(p.geo, isRungs ? matRungs : matInner));
          mesh.name = 'helixAnnex1030-' + p.name;
          helixGrp.add(mesh);
          silGrp.add(new T.Mesh(p.geo, silMat));
        }

        const beadGeo = new T.SphereGeometry(0.006, 6, 5);
        const beadMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
        if (window.helixFX && window.helixFX.registerBeadMat) window.helixFX.registerBeadMat(beadMat);
        spineLeds = tagDecor(new T.InstancedMesh(beadGeo, beadMat, DOME.rungs));
        spineLeds.name = 'helixAnnex1030-spine-leds';
        const m4 = new T.Matrix4(), q0 = new T.Quaternion(), sc1 = new T.Vector3(1, 1, 1), pV = new T.Vector3();
        for (let k = 0; k < DOME.rungs; k++) {
          const yRaw = 0.1270 + k * 0.05079;
          const phiLed = LED_PHI0 + k * DPHI;
          pV.set(Math.cos(phiLed) * LED_R_RAW, yRaw, Math.sin(phiLed) * LED_R_RAW);
          m4.compose(pV, q0, sc1);
          spineLeds.setMatrixAt(k, m4);
          spineLeds.setColorAt(k, WARM);
        }
        spineLeds.instanceMatrix.needsUpdate = true;
        if (spineLeds.instanceColor) spineLeds.instanceColor.needsUpdate = true;
        helixGrp.add(spineLeds);

        attachHelixToActiveRoom();
        st.loaded = true; st.loading = false;
        if (st.active) bakeGPU();
      } catch (e) {
        st.errs++; st.err = String(e); st.loading = false;
        console.warn('[helixAnnex1030]', e);
      }
    }

    // =========================================================================
    // 7. LIGHTING MODE MATH (from helix-standalone/src/room.js) + FLOATING UI
    // =========================================================================
    function computeWeightsAndColors() {
      weights.fill(0);
      if (mode === 3) {
        weights.fill(1);
      } else if (mode === 1) {
        for (let k = 0; k < DOME.rungs; k++) {
          let best = 0;
          for (let c = 0; c < 4; c++) {
            let d = ledAxis[k] - spinAngle - (NORTH + c * Math.PI / 2);
            d = Math.atan2(Math.sin(d), Math.cos(d));
            if (Math.abs(d) < NORTH_HALF) best = Math.max(best, 0.5 * (1 + Math.cos(Math.PI * d / NORTH_HALF)));
          }
          weights[k] = best;
        }
      } else if (mode === 4) {
        for (let k = 0; k < DOME.rungs; k++) {
          let best = 0;
          for (let c = 1; c < 4; c++) {
            let d = ledAxis[k] - spinAngle - (spotShadowAz + c * Math.PI / 2);
            d = Math.atan2(Math.sin(d), Math.cos(d));
            if (Math.abs(d) < NORTH_HALF) best = Math.max(best, 0.5 * (1 + Math.cos(Math.PI * d / NORTH_HALF)));
          }
          weights[k] = best;
        }
      } else if (mode === 5) {
        const kap = -spinTravel / (2 * STEP_K);
        for (let j = 0; j < 4; j++) {
          let p = (kap + j * 12) % DOME.rungs; if (p < 0) p += DOME.rungs;
          const k0 = Math.floor(p), f = p - k0, k1 = (k0 + 1) % DOME.rungs;
          weights[k0] = Math.max(weights[k0], 1 - f);
          weights[k1] = Math.max(weights[k1], f);
        }
      } else { // Mode 2: Traveling wave
        const u = ((waveClock / WAVE_PERIOD) % 1 + 1) % 1;
        const tri = u < 0.5 ? u * 2 : 2 - 2 * u;
        const pos = tri * (DOME.rungs - 1);
        const k0 = Math.min(DOME.rungs - 2, Math.floor(pos)), f = pos - k0;
        weights[k0] = 1 - f; weights[k0 + 1] = f;
        // Soft neighbor glow so the traveling band reads vividly on the circular dome
        if (k0 > 0) weights[k0 - 1] = Math.max(weights[k0 - 1], 0.35 * (1 - f));
        if (k0 + 2 < DOME.rungs) weights[k0 + 2] = Math.max(weights[k0 + 2], 0.35 * f);
      }

      for (let k = 0; k < DOME.rungs; k++) {
        if (rgb) {
          const h = ((k / DOME.rungs + rainbowClock / RAINBOW_PERIOD) % 1 + 1) % 1;
          colors[k].setHSL(h, 1.0, 0.55);
        } else if (mode === 4) {
          colors[k].copy(AMBER);
        } else {
          colors[k].copy(WARM);
        }
        const w = weights[k];
        const i4 = k * 4;
        rungData[i4] = Math.min(255, Math.round(colors[k].r * 255));
        rungData[i4 + 1] = Math.min(255, Math.round(colors[k].g * 255));
        rungData[i4 + 2] = Math.min(255, Math.round(colors[k].b * 255));
        rungData[i4 + 3] = Math.min(255, Math.round(w * 255));
        if (spineLeds) {
          const ledC = colors[k].clone().multiplyScalar(0.15 + 0.85 * w);
          spineLeds.setColorAt(k, ledC);
        }
      }
      rungTex.needsUpdate = true;
      if (spineLeds && spineLeds.instanceColor) spineLeds.instanceColor.needsUpdate = true;
      for (const u of [domeUniforms, kinoUniforms]) {
        u.uSpotOn.value = mode === 4 ? 1.0 : 0.0;
        u.uSpotAz.value = spotShadowAz;
      }
    }

    // Compact floating HTML control strip (reused from helix-standalone/src/room.js), visible ONLY while inside the dome
    const ui = document.createElement('div');
    ui.id = 'helixModeUI1084';
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    ui.style.cssText = 'position:fixed;right:calc(8px + env(safe-area-inset-right));top:calc(112px + env(safe-area-inset-top));display:none;flex-direction:column;align-items:flex-end;gap:4px;z-index:42;font:10px system-ui,sans-serif;pointer-events:auto';
    const hudStyle = document.createElement('style');
    hudStyle.id = 'gal38HudStyle';
    hudStyle.textContent = '#hud{opacity:.62;transform:translateX(-50%) scale(.86);transform-origin:50% 100%}#hud .wpn{font-size:9px;padding:2px 5px}@media (pointer:coarse){#tfire{width:52px!important;height:52px!important;opacity:.62}#tswap{opacity:.62}}';
    document.head.appendChild(hudStyle);
    const mkBtn = label => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label;
      b.style.cssText = 'background:#0f142088;color:#d8dde6;border:1px solid #d4ad5255;border-radius:999px;padding:3px 7px;cursor:pointer;font:500 10px system-ui,sans-serif;backdrop-filter:blur(3px);line-height:1.2';
      ['mousedown', 'pointerdown', 'touchstart'].forEach(ev => b.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
      return b;
    };
    const toggleBtn = mkBtn('Lights');
    toggleBtn.id = 'helixModeToggle1084';
    toggleBtn.setAttribute('aria-expanded', 'false');
    const strip = document.createElement('div');
    strip.id = 'helixModeStrip1084';
    strip.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;max-width:min(340px,70vw)';
    let uiOpen = !coarse; // collapsed by default on phone
    const modeBtns = MODE_LABELS.map((t, i) => {
      const b = mkBtn(t);
      b.addEventListener('click', e => { setMode(i + 1); b.blur(); e.stopPropagation(); });
      strip.appendChild(b); return b;
    });
    const colorBtn = mkBtn('Color: Warm white');
    colorBtn.addEventListener('click', e => { setRGB(!rgb); colorBtn.blur(); e.stopPropagation(); });
    strip.appendChild(colorBtn);
    toggleBtn.addEventListener('click', e => { uiOpen = !uiOpen; syncStrip(); toggleBtn.blur(); e.stopPropagation(); });
    ui.appendChild(toggleBtn);
    ui.appendChild(strip);
    document.body.appendChild(ui);
    function syncStrip() {
      strip.style.display = uiOpen ? 'flex' : 'none';
      toggleBtn.textContent = uiOpen ? 'Lights \u25b4' : 'Lights \u25be';
      toggleBtn.setAttribute('aria-expanded', uiOpen ? 'true' : 'false');
    }
    syncStrip();

    function refreshFloatingUI() {
      modeBtns.forEach((b, i) => {
        const on = mode === i + 1;
        b.style.background = on ? '#d4ad5299' : '#0f142088';
        b.style.color = on ? '#120e08' : '#d8dde6';
        b.style.fontWeight = on ? '700' : '500';
      });
      colorBtn.textContent = rgb ? 'Color: RGB rainbow' : 'Color: Warm white';
      colorBtn.style.background = rgb ? '#d4ad5299' : '#0f142088';
      colorBtn.style.color = rgb ? '#120e08' : '#d8dde6';
    }

    function setMode(m) {
      mode = Math.min(5, Math.max(1, Math.round(m)));
      if (mode === 4) {
        // Aim spotlight shadow onto the wall ahead of viewer
        const fwd = new T.Vector3(); cam.getWorldDirection(fwd);
        spotShadowAz = Math.atan2(fwd.z, fwd.x);
      }
      refreshFloatingUI();
      drawSculpturePlinth();
      return mode;
    }
    function setRGB(v) { rgb = !!v; refreshFloatingUI(); helixToggles.notify(); return rgb; }
    function setSpin(v) { spinOn = !!v; helixToggles.notify(); return spinOn; }

    function setDome(on) {
      domeOn = !!on;
      domeRoot.visible = domeOn;
      const dw = g.tags && g.tags.world && g.tags.world.helixDome;
      if (dw) dw.setEnabled(domeOn);
      const hd = g.tags && g.tags.doors;
      if (hd && dw) {
        const i = hd.findIndex(d => d.helixDome);
        if (domeOn && i < 0) hd.push({ ...dw.door, id: 'courtyard-start' });
        if (!domeOn && i >= 0) hd.splice(i, 1);
      }
      fenceGateGrp.visible = !domeOn;
      if (window.__roadster785 && typeof window.__roadster785.setVisible === 'function') {
        window.__roadster785.setVisible(!domeOn);
      }
      syncKinotekaWall();
      attachHelixToActiveRoom();
      // If visitor was standing inside the room that just closed, step them safely to courtyard-start or Kinoteka hall
      if (!domeOn && cam.position.z < -28.4) {
        g.view(0.5, -27.8, 1.6, -31.6);
      } else if (domeOn) {
        const [u, v] = kL(cam.position.x, cam.position.z);
        if (u > 5.8 && v > 14 && v < 22) {
          const p = kW(4.2, 18.15), t = kW(6.0, 18.15);
          g.view(p[0], p[1], t[0], t[1]);
        }
      }
      drawMainPanel();
      return domeOn;
    }

    // Register toggles in window.helixToggles
    helixToggles.register('domed-entrance', () => domeOn, v => setDome(v), { group: 'gallery', label: 'Domed Entrance Room', type: 'toggle' });
    helixToggles.register('helix-spin', () => spinOn, v => setSpin(v), { group: 'sculpture', label: 'Helix Spin (2 RPM)', type: 'toggle' });
    helixToggles.register('helix-rainbow', () => rgb, v => setRGB(v), { group: 'sculpture', label: 'RGB Rainbow Color', type: 'toggle' });
    helixToggles.onChange(() => { drawMainPanel(); drawSculpturePlinth(); refreshFloatingUI(); });

    // =========================================================================
    // 8. WALKABILITY, MINIMAP REGISTRATION, RAYCAST INTERACTION, & GOTO MENU
    // =========================================================================
    const prevFloor = window.__floorH800;
    window.__floorH800 = (wx, wz) => {
      if (!domeOn) {
        const [u, v] = kL(wx, wz);
        if ((u >= 5.85 && u <= KROOM.uVest + 0.35 && Math.abs(v - KROOM.doorV) <= KROOM.doorW / 2 + 0.2) || inHexLocal(u - KROOM.cx, v - KROOM.cz, -0.2)) {
          return KINO.rise;
        }
      }
      return prevFloor ? prevFloor(wx, wz) : null;
    };

    (window.__walkExtra = window.__walkExtra || []).push((wx, wz) => {
      if (domeOn) {
        // The shared world now contains the dome floor, doorway and colliders.
        return false;
      } else {
        // Old Kinoteka hexagonal annex walkability when dome is OFF
        const curY = cam.position.y - 1.6;
        if (Math.abs(curY - KINO.rise) > 0.6) return false;
        const [u, v] = kL(wx, wz);
        if (u >= 5.5 && u <= KROOM.uVest + 0.36) return Math.abs(v - KROOM.doorV) < KROOM.doorW / 2 - 0.28;
        if (inHexLocal(u - KROOM.cx, v - KROOM.cz, 0.35)) return Math.hypot(u - KROOM.cx, v - KROOM.cz) >= DOME.plinthR + 0.26;
        return false;
      }
    });

    let minimapDome = domeOn;
    // The shared world registers the dome room, door and colliders before the gallery starts.
    try {
      const W = g.tags && g.tags.world;
      if (g.tags && g.tags.minimap && typeof g.tags.minimap.setData === 'function' && W) {
        const updateMinimap = () => g.tags.minimap.setData({
          rooms: W.rooms, doors: [...(g.tags.doors || [])], checkout: { x: 0, z: 0, width: 3.2 }
        });
        updateMinimap();
        helixToggles.onChange(() => {
          if (W.helixDome && W.helixDome.enabled !== minimapDome) {
            minimapDome = W.helixDome.enabled; updateMinimap();
          }
        });
      }
    } catch (e) { console.warn('[helixDome1084] minimap register:', e); }

    // Click / tap raycasting for BOTH panels (Main Panel by Map & Sculpture Control Plinth)
    const ray = new T.Raycaster(), ndc = new T.Vector2();
    function tryPanelHit(cx0, cy0) {
      ndc.set((cx0 / innerWidth) * 2 - 1, -(cy0 / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      // 1. Check Main Panel by the Map
      if (Math.hypot(cam.position.x - MP_X, cam.position.z - MP_Z) < 9.0) {
        const mh = ray.intersectObject(mScreen, false);
        if (mh.length && mh[0].uv) {
          const { x: u, y: v } = mh[0].uv;
          for (const hb of mainHits) {
            if (u >= hb.u0 && u <= hb.u1 && v >= hb.v0 && v <= hb.v1) {
              helixToggles.toggle(hb.name);
              return true;
            }
          }
        }
      }
      // 2. Check Sculpture Control Plinth inside dome
      if (domeOn && Math.hypot(cam.position.x - (DOME.cx + DOME.ctrlLocal[0]), cam.position.z - (DOME.cz + DOME.ctrlLocal[1])) < 5.5) {
        const sh = ray.intersectObject(sScreen, false);
        if (sh.length && sh[0].uv) {
          const { x: u, y: v } = sh[0].uv;
          for (const hb of sculptureHits) {
            if (u >= hb.u0 && u <= hb.u1 && v >= hb.v0 && v <= hb.v1) {
              if (hb.kind === 'mode') setMode(hb.val);
              else if (hb.kind === 'toggle') helixToggles.toggle(hb.name);
              return true;
            }
          }
        }
      }
      return false;
    }
    addEventListener('pointerdown', e => { if (e.button === 0 && tryPanelHit(e.clientX, e.clientY)) e.stopPropagation(); }, true);

    const st = window.__helixAnnex1030 = {
      built: true, loaded: false, loading: false, active: false, baked: false,
      version: 1084, shape: 'circular-dome', plaqueText: PLAQUE_TEXT,
      domeRoot, kinoRoot, mapPanelPos: [MP_X, MP_Z],
      ctrlPlinthPos: [DOME.cx + DOME.ctrlLocal[0], DOME.cz + DOME.ctrlLocal[1]],
      get domeOn() { return domeOn; }, setDome,
      get mode() { return mode; }, setMode,
      get rgb() { return rgb; }, setRGB,
      get spinOn() { return spinOn; }, setSpin,
      get spinAngle() { return spinAngle; },
      setSpinAngle(rad) {
        spinAngle = ((rad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (helixGrp) helixGrp.rotation.y = spinAngle;
        for (const u of [domeUniforms, kinoUniforms]) u.uSpin.value = spinAngle;
        return spinAngle;
      },
      errs: 0, frames: 0,
      spawn(key) {
        const V = VIEWS[key] || VIEWS['helix-dome'];
        g.view(V[0], V[1], V[2], V[3]);
        if (typeof g.setPitch === 'function') g.setPitch(V[4]);
        g.camera.position.y = 1.6;
        g.camera.updateMatrixWorld();
        if (!st.loaded && !st.loading) loadGLB();
        else if (st.loaded && !st.baked) bakeGPU();
      },
    };

    // Initial sync
    setDome(domeOn);
    refreshFloatingUI();
    drawMainPanel();
    drawSculpturePlinth();

    let lastT = performance.now();
    (function tick() {
      requestAnimationFrame(tick);
      if (document.hidden || (window.__museumPause && window.__museumPause.open)) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastT) / 1000);
      lastT = now;

      const cp = cam.position;
      // Check proximity to whichever room is active
      let near = false, insideDome = false, showKino = false;
      if (domeOn) {
        const dDome = Math.hypot(cp.x - DOME.cx, cp.z - DOME.cz);
        near = dDome < 24;
        insideDome = dDome < DOME.R + 0.45 && cp.z < DOME.cz + DOME.portalZ;
        kinoRoot.visible = false;
      } else {
        const [u, v] = kL(cp.x, cp.z);
        near = u > -22 && u < 24 && v > -4 && v < 36;
        showKino = (Math.abs(u) < 6.2 && v > 7 && v < 25.2) || inHexLocal(u - KROOM.cx, v - KROOM.cz, -0.4);
        kinoRoot.visible = showKino;
        syncKinotekaWall();
      }

      ui.style.display = insideDome ? 'flex' : 'none';

      const vis = domeOn ? near : showKino;
      if (vis !== st.active) {
        st.active = vis;
        if (vis) {
          if (!st.loaded && !st.loading) loadGLB();
          else if (st.loaded && !st.baked) bakeGPU();
        }
      }
      if (!near && st.baked) disposeGPU();

      if (vis) {
        st.frames++;
        waveClock += dt;
        rainbowClock += dt;
        if (spinOn) {
          spinTravel += OMEGA * dt;
          spinAngle = (spinAngle + OMEGA * dt) % (Math.PI * 2);
          if (helixGrp) helixGrp.rotation.y = spinAngle;
        }
        if (window.helixFX && window.helixFX.tick) window.helixFX.tick(dt);
        for (const u of [domeUniforms, kinoUniforms]) {
          u.uTime.value += dt;
          u.uSpin.value = spinAngle;
        }
        computeWeightsAndColors();
      }
    })();
  }

  document.addEventListener('change', e => {
    const s = e.target; if (!s || s.id !== 'goto') return;
    if (s.value === '__helixAnnex1030') {
      e.stopImmediatePropagation(); e.preventDefault(); s.value = '';
      if (window.__helixAnnex1030 && window.__helixAnnex1030.spawn) window.__helixAnnex1030.spawn('helix-dome');
    }
    setTimeout(() => s.blur(), 0);
  }, true);

  function addMenuOption() {
    const s = document.getElementById('goto');
    if (!s || s.querySelector('option[value="__helixAnnex1030"]')) return;
    let og = s.querySelector('optgroup[label="Front Entrance"]');
    if (!og) { og = document.createElement('optgroup'); og.label = 'Front Entrance'; s.appendChild(og); }
    const o = document.createElement('option');
    o.value = '__helixAnnex1030';
    o.textContent = 'The Patterns That Pattern Us (domed room)';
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
        if (deepKey) window.__helixAnnex1030.spawn(deepKey);
      } catch (e) {
        console.warn('[helixAnnex1030]', e);
        window.__helixAnnex1030 = { err: String(e && e.stack || e) };
      }
    }
    if (window.__helixAnnex1030 && ++tries > 40) clearInterval(iv);
  }, 200);
})();
