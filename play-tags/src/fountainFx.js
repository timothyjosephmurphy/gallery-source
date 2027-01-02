// #1084: Realistic procedural fountain at (0,0,0) + matching control plinth at the center courtyard entrance.
// Procedural & original, zero downloaded assets, zero new shadow-casting lights, shadowMap untouched.
// Registers 'realistic-fountain' (group:'gallery') and fountain controls (group:'fountain') in window.helixToggles.
import * as THREE from 'three';

const PATTERNS = ['Classic Crown', 'Tall Spire', 'Dancing Pulse'];
const COLORS = [
  { name: 'Warm Gold', hex: 0xffd27a, rgb: [1.0, 0.82, 0.48] },
  { name: 'Aqua Cyan', hex: 0x5ee8ff, rgb: [0.37, 0.91, 1.0] },
  { name: 'Rose Amber', hex: 0xff7ea8, rgb: [1.0, 0.50, 0.66] },
  { name: 'Prism Cycle', hex: 0xffffff, rgb: [1.0, 0.9, 0.8] },
];
const BRIGHTS = [
  { name: '100%', v: 1.0 },
  { name: '70%', v: 0.7 },
  { name: '40%', v: 0.4 },
  { name: 'Off', v: 0.0 },
];

export function installRealisticFountain({ root, fountainGroup, plainParts, low }) {
  const RM = 2.0;
  let realistic = new URLSearchParams(typeof location !== 'undefined' ? location.search : '').get('fountain') !== '0';
  let waterOn = true;
  let patIdx = 0;
  let colIdx = 0;
  let briIdx = 0;

  const fxGroup = new THREE.Group();
  fxGroup.name = 'realisticFountain1084';
  fountainGroup.add(fxGroup);

  // 1. Realistic water pool surface: Fresnel + animated caustics + planar/env reflection approximation
  const poolUniforms = {
    uTime: { value: 0 },
    uWaterOn: { value: 1 },
    uLightCol: { value: new THREE.Color(COLORS[0].hex) },
    uBright: { value: 1.0 },
    uLow: { value: low ? 1.0 : 0.0 },
  };
  const poolMat = new THREE.ShaderMaterial({
    uniforms: poolUniforms,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorld;
      varying vec2 vLocal;
      void main() {
        vLocal = position.xy;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime, uWaterOn, uBright, uLow;
      uniform vec3 uLightCol;
      varying vec3 vWorld;
      varying vec2 vLocal;

      float wave(vec2 p, float t) {
        float r = length(p);
        float w = sin(r * 16.0 - t * 3.8) * 0.35;
        w += sin(p.x * 11.0 + p.y * 9.0 + t * 2.4) * 0.25;
        w += cos(p.x * 8.0 - p.y * 13.0 - t * 2.9) * 0.25;
        w += sin(r * 28.0 - t * 5.2) * 0.15;
        return w;
      }

      float caustic(vec2 p, float t) {
        vec2 uv = p * 2.4;
        float a = sin(uv.x * 3.1 + t * 1.6 + cos(uv.y * 2.7 - t * 1.3));
        float b = cos(uv.y * 3.5 - t * 1.8 + sin(uv.x * 2.9 + t * 1.4));
        float c = pow(max(0.0, 1.0 - abs(a + b) * 0.65), 3.0);
        if (uLow < 0.5) {
          vec2 uv2 = p * 4.1 + vec2(1.7, -2.3);
          float d = sin(uv2.x * 2.5 - t * 2.1) + cos(uv2.y * 2.8 + t * 1.7);
          c = max(c, pow(max(0.0, 1.0 - abs(d) * 0.62), 3.5) * 0.75);
        }
        return c;
      }

      void main() {
        float r = length(vLocal);
        float edge = smoothstep(2.0, 1.82, r);
        if (edge <= 0.001) discard;
        float t = uTime * mix(0.18, 1.0, uWaterOn);
        vec3 V = normalize(cameraPosition - vWorld);
        float eps = 0.04;
        float h0 = wave(vLocal, t);
        float hx = wave(vLocal + vec2(eps, 0.0), t);
        float hz = wave(vLocal + vec2(0.0, eps), t);
        vec3 N = normalize(vec3((h0 - hx) * 0.22, 1.0, (h0 - hz) * 0.22));
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        // Schlick Fresnel
        float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 4.0);
        // Planar-style sky & dome reflection (richer on desktop, lightweight on phone)
        vec3 R = reflect(-V, N);
        vec3 skyLow = vec3(0.96, 0.72, 0.54);
        vec3 skyMid = vec3(0.68, 0.78, 0.92);
        vec3 skyTop = vec3(0.42, 0.62, 0.88);
        vec3 refl = mix(skyLow, skyMid, smoothstep(0.0, 0.35, max(0.0, R.y)));
        refl = mix(refl, skyTop, smoothstep(0.35, 0.9, max(0.0, R.y)));
        // Sun specular glint
        vec3 sunDir = normalize(vec3(0.85, 0.28, 0.35));
        float spec = pow(max(0.0, dot(R, sunDir)), uLow < 0.5 ? 64.0 : 28.0) * 1.1;
        // Animated underwater caustics + underwater uplighting
        float caust = caustic(vLocal, t) * (0.45 + 0.55 * uWaterOn);
        float uplight = exp(-r * r * 0.85) * uBright * (0.55 + 0.45 * uWaterOn);
        vec3 waterTint = vec3(0.10, 0.30, 0.42);
        vec3 col = mix(waterTint, refl, 0.30 + 0.65 * fresnel);
        col += uLightCol * (caust * (0.38 + 0.52 * uBright) + uplight * 0.72);
        col += vec3(1.0, 0.94, 0.82) * spec;
        // Foam ring near splash landing zone
        float splash = exp(-pow((r - 1.15) * 3.8, 2.0)) * uWaterOn * (0.20 + 0.14 * sin(t * 5.0 + atan(vLocal.y, vLocal.x) * 8.0));
        col += mix(vec3(0.92, 0.97, 1.0), uLightCol, 0.35) * splash;
        float alpha = (0.34 + 0.44 * fresnel + 0.18 * uplight + 0.15 * caust) * edge;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
  const poolMesh = new THREE.Mesh(new THREE.CircleGeometry(RM, low ? 36 : 64), poolMat);
  poolMesh.rotation.x = -Math.PI / 2;
  poolMesh.position.y = 0.082;
  poolMesh.renderOrder = 3.5; // keep the checkout ring and glow visible above the water
  poolMesh.name = 'realisticPool1084';
  fxGroup.add(poolMesh);

  // 2. Underwater uplight glow disc + soft upward bloom cone (zero THREE.Light)
  const uplightMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(COLORS[0].hex) }, uBright: { value: 1.0 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uCol; uniform float uBright, uTime; varying vec2 vUv;
      void main() {
        float h = vUv.y;
        float fade = (1.0 - h) * smoothstep(0.0, 0.08, h);
        float shimmer = 0.85 + 0.15 * sin(vUv.x * 18.84 + uTime * 3.0 - h * 8.0);
        gl_FragColor = vec4(uCol * fade * shimmer * 0.20 * uBright, 1.0);
      }
    `,
  });
  const uplightCone = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.22, 2.5, low ? 16 : 28, 1, true), uplightMat);
  uplightCone.position.y = 1.3;
  uplightCone.renderOrder = 6.5;
  uplightCone.raycast = () => {};
  uplightCone.name = 'fountainUplight1084';
  fxGroup.add(uplightCone);

  // 3. Instanced ballistic water jets & spray particles (1 draw call, phone-friendly!)
  const COUNT = low ? 120 : 260;
  const dropGeo = new THREE.SphereGeometry(0.032, 6, 5);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.62, // translucent spray leaves the checkout beam readable
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, COUNT);
  drops.name = 'fountainSpray1084';
  drops.frustumCulled = false;
  drops.renderOrder = 7;
  // Water is decorative: tapping the fountain itself still checks out.
  drops.raycast = () => {};
  poolMesh.raycast = () => {};
  fxGroup.add(drops);

  const pData = [];
  for (let i = 0; i < COUNT; i++) {
    const ring = i < COUNT * 0.28 ? 0 : i < COUNT * 0.68 ? 1 : 2;
    const arm = ring === 0 ? 0 : (i % (ring === 1 ? 8 : 12));
    const baseAng = ring === 0 ? (i * 2.39996) : (arm / (ring === 1 ? 8 : 12)) * Math.PI * 2;
    pData.push({
      ring,
      phase: (i * 0.6180339) % 1,
      ang: baseAng + ((i * 17) % 11 - 5) * 0.015,
      jitter: ((i * 31) % 13) / 13,
    });
  }
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), posV = new THREE.Vector3(), sclV = new THREE.Vector3();
  const tmpCol = new THREE.Color(), waterWhite = new THREE.Color(0xdaf4ff);

  // 4. Fountain Control Plinth just inside the courtyard entrance from room-11, beside the doorway.
  const PLINTH_X = 3.30, PLINTH_Z = -5.49;
  const plinthGrp = new THREE.Group();
  plinthGrp.name = 'fountainPlinth1084';
  plinthGrp.position.set(PLINTH_X, 0, PLINTH_Z);
  plinthGrp.rotation.y = Math.atan2(-3.0 * 0.30, -1.0); // faces the visitor arriving through the courtyard entrance
  root.add(plinthGrp);

  const pDark = new THREE.MeshStandardMaterial({ color: 0x171a22, metalness: 0.72, roughness: 0.38 });
  const pBrass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.82, roughness: 0.32 });
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.90, 0.38), pDark);
  ped.position.y = 0.45;
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 0.46), pBrass);
  pedBase.position.y = 0.03;
  const pedCollar = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.03, 0.42), pBrass);
  pedCollar.position.y = 0.915;
  plinthGrp.add(ped, pedBase, pedCollar);

  const CW = 512, CH = 384;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const cx = cv.getContext('2d');
  const cTex = new THREE.CanvasTexture(cv); cTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: cTex, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.38), screenMat);
  screen.position.set(0, 1.03, 0.02);
  screen.rotation.x = -0.58;
  screen.name = 'fountainPlinthScreen1084';
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.03), pBrass);
  frame.position.set(0, 1.015, 0.005);
  frame.rotation.x = -0.58;
  plinthGrp.add(frame, screen);

  const hitBoxes = [];
  function drawPlinth() {
    hitBoxes.length = 0;
    cx.fillStyle = '#0e131c'; cx.fillRect(0, 0, CW, CH);
    cx.strokeStyle = '#c9a24a'; cx.lineWidth = 6; cx.strokeRect(4, 4, CW - 8, CH - 8);
    cx.fillStyle = '#ffd87a'; cx.font = '700 26px Georgia, serif'; cx.textAlign = 'center';
    cx.fillText('FOUNTAIN CONTROLS', CW / 2, 42);
    cx.fillStyle = '#9aa8bd'; cx.font = '500 15px system-ui, sans-serif';
    cx.fillText('Click or tap any switch (synced with Entrance Map Panel)', CW / 2, 68);

    const rows = [
      { id: 'fountain-water', label: 'Water Jets', val: waterOn ? 'ON' : 'OFF', on: waterOn },
      { id: 'fountain-pattern', label: 'Jet Pattern', val: PATTERNS[patIdx], on: true },
      { id: 'fountain-color', label: 'Uplight Color', val: COLORS[colIdx].name, on: true },
      { id: 'fountain-bright', label: 'Brightness', val: BRIGHTS[briIdx].name, on: briIdx < 3 },
    ];
    let y = 94;
    for (const row of rows) {
      const rx = 28, rw = CW - 56, rh = 58;
      cx.fillStyle = row.on ? '#1c293d' : '#181c24';
      cx.fillRect(rx, y, rw, rh);
      cx.strokeStyle = row.on ? '#58c4f0' : '#4a5568';
      cx.lineWidth = 2.5; cx.strokeRect(rx, y, rw, rh);
      cx.fillStyle = '#e8f0fa'; cx.font = '600 21px system-ui, sans-serif'; cx.textAlign = 'left';
      cx.fillText(row.label, rx + 18, y + 36);
      cx.fillStyle = row.on ? '#7ee4ff' : '#8b95a5'; cx.font = '700 20px system-ui, sans-serif'; cx.textAlign = 'right';
      cx.fillText(row.val, rx + rw - 18, y + 36);
      hitBoxes.push({ id: row.id, u0: rx / CW, u1: (rx + rw) / CW, v0: 1 - (y + rh) / CH, v1: 1 - y / CH });
      y += rh + 12;
    }
    cTex.needsUpdate = true;
  }

  function applyVisibility() {
    fxGroup.visible = realistic;
    if (plainParts) {
      if (plainParts.water) plainParts.water.visible = !realistic && waterOn;
      if (plainParts.col) plainParts.col.visible = !realistic && waterOn;
      for (const j of plainParts.jets || []) j.visible = !realistic && waterOn;
    }
    drawPlinth();
  }

  function notify() {
    applyVisibility();
    if (window.helixToggles && window.helixToggles.notify) window.helixToggles.notify();
  }

  const api = {
    get realistic() { return realistic; },
    setRealistic(v) { realistic = !!v; notify(); },
    get waterOn() { return waterOn; },
    setWater(v) { waterOn = !!v; notify(); },
    get pattern() { return PATTERNS[patIdx]; },
    nextPattern() { patIdx = (patIdx + 1) % PATTERNS.length; notify(); },
    setPattern(v) {
      const i = typeof v === 'number' ? ((v % PATTERNS.length) + PATTERNS.length) % PATTERNS.length : PATTERNS.indexOf(v);
      if (i >= 0) patIdx = i; else patIdx = (patIdx + 1) % PATTERNS.length;
      notify();
    },
    get color() { return COLORS[colIdx].name; },
    nextColor() { colIdx = (colIdx + 1) % COLORS.length; notify(); },
    setColor(v) {
      const i = typeof v === 'number' ? ((v % COLORS.length) + COLORS.length) % COLORS.length : COLORS.findIndex(c => c.name === v);
      if (i >= 0) colIdx = i; else colIdx = (colIdx + 1) % COLORS.length;
      notify();
    },
    get brightness() { return BRIGHTS[briIdx].name; },
    nextBrightness() { briIdx = (briIdx + 1) % BRIGHTS.length; notify(); },
    setBrightness(v) {
      const i = typeof v === 'number' ? ((v % BRIGHTS.length) + BRIGHTS.length) % BRIGHTS.length : BRIGHTS.findIndex(b => b.name === v);
      if (i >= 0) briIdx = i; else briIdx = (briIdx + 1) % BRIGHTS.length;
      notify();
    },
    plinthPos: [PLINTH_X, PLINTH_Z],
  };
  window.__fountainFx1084 = api;

  // Register in window.helixToggles (retry briefly if sidecar hasn't booted yet)
  function regAll() {
    const reg = window.helixToggles;
    if (!reg || !reg.register) return false;
    reg.register('realistic-fountain', () => realistic, v => api.setRealistic(v), { group: 'gallery', label: 'Realistic fountain', type: 'toggle' });
    reg.register('fountain-water', () => waterOn, v => api.setWater(v), { group: 'fountain', label: 'Fountain Water', type: 'toggle' });
    reg.register('fountain-pattern', () => PATTERNS[patIdx], v => api.setPattern(v), { group: 'fountain', label: 'Jet Pattern', type: 'cycle' });
    reg.register('fountain-color', () => COLORS[colIdx].name, v => api.setColor(v), { group: 'fountain', label: 'Uplight Color', type: 'cycle' });
    reg.register('fountain-bright', () => BRIGHTS[briIdx].name, v => api.setBrightness(v), { group: 'fountain', label: 'Uplight Brightness', type: 'cycle' });
    reg.onChange(() => drawPlinth());
    return true;
  }
  if (!regAll()) {
    const iv = setInterval(() => { if (regAll()) clearInterval(iv); }, 200);
    setTimeout(() => clearInterval(iv), 15000);
  }

  // Click / tap on the 3D plinth screen
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function tryHit(cx0, cy0) {
    const cam = window.game && window.game.camera;
    if (!cam) return false;
    if (Math.hypot(cam.position.x - PLINTH_X, cam.position.z - PLINTH_Z) > 6.5) return false;
    ndc.set((cx0 / innerWidth) * 2 - 1, -(cy0 / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hits = ray.intersectObject(screen, false);
    if (!hits.length || !hits[0].uv) return false;
    const { x: u, y: v } = hits[0].uv;
    for (const hb of hitBoxes) {
      if (u >= hb.u0 && u <= hb.u1 && v >= hb.v0 && v <= hb.v1) {
        if (hb.id === 'fountain-water') api.setWater(!waterOn);
        else if (hb.id === 'fountain-pattern') api.nextPattern();
        else if (hb.id === 'fountain-color') api.nextColor();
        else if (hb.id === 'fountain-bright') api.nextBrightness();
        return true;
      }
    }
    return false;
  }
  addEventListener('pointerdown', e => { if (e.button === 0 && tryHit(e.clientX, e.clientY)) e.stopPropagation(); }, true);

  applyVisibility();

  return {
    update(t, cam) {
      // Soft push-out around plinth so visitors don't clip through it
      if (cam) {
        const dx = cam.x - PLINTH_X, dz = cam.z - PLINTH_Z, d = Math.hypot(dx, dz);
        if (d < 0.52 && d > 0.001) { cam.x = PLINTH_X + (dx / d) * 0.52; cam.z = PLINTH_Z + (dz / d) * 0.52; }
      }
      if (!realistic) return;
      const bri = BRIGHTS[briIdx].v;
      if (colIdx === 3) {
        tmpCol.setHSL((t * 0.08) % 1, 0.9, 0.58);
      } else {
        tmpCol.setHex(COLORS[colIdx].hex);
      }
      poolUniforms.uTime.value = t;
      poolUniforms.uWaterOn.value = waterOn ? 1.0 : 0.0;
      poolUniforms.uLightCol.value.copy(tmpCol);
      poolUniforms.uBright.value = bri;

      uplightMat.uniforms.uCol.value.copy(tmpCol);
      uplightMat.uniforms.uBright.value = bri * (waterOn ? 1.0 : 0.25);
      uplightMat.uniforms.uTime.value = t;
      uplightCone.visible = bri > 0.01;

      drops.visible = waterOn;
      if (!waterOn) return;

      const pulse = patIdx === 2 ? (0.65 + 0.45 * Math.sin(t * 2.6)) : 1.0;
      for (let i = 0; i < COUNT; i++) {
        const pd = pData[i];
        const speed = pd.ring === 0 ? 0.62 : pd.ring === 1 ? 0.52 : 0.44;
        const u = (pd.phase + t * speed) % 1;
        let maxH, maxR, startR = 0.06;
        if (patIdx === 0) { // Classic Crown
          maxH = pd.ring === 0 ? 2.55 : pd.ring === 1 ? 1.65 : 1.05;
          maxR = pd.ring === 0 ? 0.35 : pd.ring === 1 ? 1.25 : 1.72;
        } else if (patIdx === 1) { // Tall Spire
          maxH = pd.ring === 0 ? 3.45 : pd.ring === 1 ? 2.25 : 1.35;
          maxR = pd.ring === 0 ? 0.22 : pd.ring === 1 ? 0.85 : 1.45;
        } else { // Dancing Pulse
          const p2 = 0.7 + 0.35 * Math.sin(t * 3.1 + pd.ring * 1.4);
          maxH = (pd.ring === 0 ? 2.8 : pd.ring === 1 ? 1.8 : 1.2) * p2;
          maxR = (pd.ring === 0 ? 0.38 : pd.ring === 1 ? 1.35 : 1.75) * (0.85 + 0.2 * pulse);
        }
        const y = 0.08 + 4.0 * u * (1.0 - u) * maxH;
        const r = startR + u * maxR + pd.jitter * 0.06;
        const ang = pd.ang + (patIdx === 2 ? t * 0.25 : 0);
        posV.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
        const s = (0.75 + 0.85 * Math.sin(u * Math.PI)) * (pd.ring === 0 ? 1.15 : 0.9);
        sclV.set(s, s * (1.35 + Math.abs(0.5 - u) * 1.4), s);
        m4.compose(posV, q0, sclV);
        drops.setMatrixAt(i, m4);
        const mixK = bri * Math.max(0, 1.0 - y / (maxH * 1.15));
        const c = waterWhite.clone().lerp(tmpCol, Math.min(0.9, mixK * 0.85));
        drops.setColorAt(i, c);
      }
      drops.instanceMatrix.needsUpdate = true;
      if (drops.instanceColor) drops.instanceColor.needsUpdate = true;
    },
  };
}
