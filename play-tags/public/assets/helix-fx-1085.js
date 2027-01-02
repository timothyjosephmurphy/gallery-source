// #1085 Helix RGB Smart-Bulb Lighting & 12-Stage Rendering Upgrades (Batch 1: A + Stages 1-4)
// Exposes window.helixToggles (group: 'sculpture') for live synced control from both the
// entrance map panel and the dome plinth panel, plus URL flags (?rgb=0, ?fx=1, ?fx=noise,ao, etc.).
// Hard rules: zero new shadow-casting lights, renderer.shadowMap untouched, 100% procedural & original.
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.__helixFX1085) return;

  // --- 1. Shared window.helixToggles registry (reuse if another branch created it first) ---
  function ensureRegistry() {
    if (window.helixToggles && typeof window.helixToggles.register === 'function') {
      return window.helixToggles;
    }
    const items = new Map();
    const listeners = new Set();
    function notify(name, val) {
      listeners.forEach(fn => { try { fn(name, val); } catch (_) {} });
    }
    const reg = {
      register(a, b, c, d, e) {
        let def;
        if (a && typeof a === 'object') {
          def = Object.assign({ group: 'sculpture', type: 'toggle' }, a);
        } else if (typeof b === 'function') {
          def = { name: a, label: a, group: 'sculpture', type: 'toggle' };
          Object.assign(def, typeof d === 'object' && d ? d : (typeof d === 'string' ? { group: d } : { default: d }), { getter: b, setter: c });
        } else {
          def = { name: a, label: b || a, group: 'sculpture', type: 'toggle', getter: c, setter: d, default: e };
        }
        def.get = def.getter; def.set = def.setter;
        items.set(def.name, def);
        notify(def.name, def.getter ? def.getter() : def.default);
        return def;
      },
      list(group) {
        const arr = Array.from(items.values());
        return group ? arr.filter(x => x.group === group) : arr;
      },
      get(name) {
        const x = items.get(name);
        return x && x.getter ? x.getter() : undefined;
      },
      set(name, val) {
        const x = items.get(name);
        if (!x || !x.setter) return false;
        x.setter(val);
        notify(name, x.getter ? x.getter() : val);
        return true;
      },
      toggle(name) {
        const x = items.get(name);
        if (x && x.setter) reg.set(name, typeof nextControlValue === 'function' ? nextControlValue(x) : !x.getter());
      },
      onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      notify,
      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      reset(group) {
        for (const x of reg.list(group)) {
          if (x.setter && x.default !== undefined) {
            x.setter(x.default);
            notify(x.name, x.getter ? x.getter() : x.default);
          }
        }
      }
    };
    window.helixToggles = reg;
    return reg;
  }

  const registry = ensureRegistry();

  // --- 2. URL flags parsing ---
  const qs = new URLSearchParams(location.search);
  const fxParam = (qs.get('fx') || '').trim().toLowerCase();
  const rgbParam = (qs.get('rgb') || '').trim().toLowerCase();
  const hueParam = qs.get('hue');
  const brightParam = qs.get('bright');
  const nylonParam = (qs.get('nylon') || '').trim().toLowerCase();

  const state = {
    rgbBulb: false, // GAL-38: default is the warm projection; RGB bulb stays a switch (?rgb=1)
    lightMode: 'warm-white', // 'rgb-bulb' | 'warm-white' | 'rainbow-cycle'
    rgbHue: 28,            // degrees 0..360
    rgbBrightness: 1.05,   // 0.2..2.0
    nylonMode: true,
    // Batch 1 Rendering Stages 1-4 (all default ON, independently toggleable live)
    noise: true,
    normal: true,
    roughness: true,
    ao: true,
    panelOpen: false
  };

  if (rgbParam === '0' || rgbParam === 'false' || rgbParam === 'off') {
    state.rgbBulb = false;
    state.lightMode = 'warm-white';
  } else if (rgbParam === 'cycle' || rgbParam === 'rainbow') {
    state.rgbBulb = true;
    state.lightMode = 'rainbow-cycle';
  } else if (rgbParam === '1' || rgbParam === 'true' || rgbParam === 'on') {
    state.rgbBulb = true;
    state.lightMode = 'rgb-bulb';
  }
  if (hueParam !== null && !isNaN(parseFloat(hueParam))) {
    state.rgbHue = ((parseFloat(hueParam) % 360) + 360) % 360;
  }
  if (brightParam !== null && !isNaN(parseFloat(brightParam))) {
    state.rgbBrightness = Math.max(0.2, Math.min(2.0, parseFloat(brightParam)));
  }
  if (nylonParam === '0' || nylonParam === 'false' || nylonParam === 'off') {
    state.nylonMode = false;
  }

  // ?fx=1 or ?panel=1 opens debug panel; ?fx=none disables stages 1-4; ?fx=noise,ao enables only named stages
  if (fxParam === '1' || fxParam === 'panel') {
    state.panelOpen = true;
  } else if (fxParam === '0' || fxParam === 'none' || fxParam === 'off') {
    state.noise = state.normal = state.roughness = state.ao = false;
  } else if (fxParam) {
    const tokens = new Set(fxParam.split(',').map(s => s.trim()).filter(Boolean));
    if (tokens.has('panel') || tokens.has('1')) state.panelOpen = true;
    const stageKeys = ['noise', 'normal', 'roughness', 'ao'];
    if (stageKeys.some(k => tokens.has(k))) {
      for (const k of stageKeys) state[k] = tokens.has(k);
    }
    if (tokens.has('rgb')) { state.rgbBulb = true; state.lightMode = 'rgb-bulb'; }
    if (tokens.has('nylon')) state.nylonMode = true;
  }
  if (qs.get('panel') === '1') state.panelOpen = true;
  for (const k of ['noise', 'normal', 'roughness', 'ao']) {
    const v = qs.get(k);
    if (v === '0' || v === 'false' || v === 'off') state[k] = false;
    else if (v === '1' || v === 'true' || v === 'on') state[k] = true;
  }

  // --- 3. 100% Procedural Multi-Channel Texture (256px desktop / 128px mobile; <= 0.25 MB GPU) ---
  // R = anisotropic brushed steel streaks, G = isotropic fBM powder/stone grain,
  // B = fine micro-height for bump/normal mapping, A = roughness variation map
  let procTex = null;
  function getProcTex(T, isMob) {
    if (procTex) return procTex;
    const sz = isMob ? 128 : 256;
    const data = new Uint8Array(sz * sz * 4);
    const hash2 = (x, y) => {
      let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
      return n - Math.floor(n);
    };
    const vnoise = (x, y, per) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const x0 = ((ix % per) + per) % per, x1 = (x0 + 1) % per;
      const y0 = ((iy % per) + per) % per, y1 = (y0 + 1) % per;
      const a = hash2(x0, y0), b = hash2(x1, y0), c = hash2(x0, y1), d = hash2(x1, y1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
    const fbm = (u, v, basePer) => {
      let val = 0, amp = 0.5, per = basePer;
      for (let o = 0; o < 4; o++) {
        val += amp * vnoise(u * per, v * per, per);
        per *= 2; amp *= 0.5;
      }
      return val;
    };
    for (let y = 0; y < sz; y++) {
      const v = y / sz;
      for (let x = 0; x < sz; x++) {
        const u = x / sz;
        // R: anisotropic brushed steel streaks (stretched along u, high-freq along v)
        const streak = 0.55 * vnoise(u * 4, v * 64, 64) + 0.30 * vnoise(u * 8, v * 128, 128) + 0.15 * hash2(x, y);
        // G: isotropic fBM powder/stone grain
        const grain = fbm(u, v, 8);
        // B: micro-height (combines fine directional brush ridges + sintered grain)
        const h = 0.50 * streak + 0.35 * grain + 0.15 * vnoise(u * 32, v * 32, 32);
        // A: roughness variation (contrasty bands for realistic steel/nylon specular breakup)
        const rgh = Math.max(0, Math.min(1, 0.5 + (streak - 0.5) * 1.45 + (grain - 0.5) * 0.75));
        const idx = (y * sz + x) * 4;
        data[idx]     = Math.round(Math.max(0, Math.min(1, streak)) * 255);
        data[idx + 1] = Math.round(Math.max(0, Math.min(1, grain)) * 255);
        data[idx + 2] = Math.round(Math.max(0, Math.min(1, h)) * 255);
        data[idx + 3] = Math.round(rgh * 255);
      }
    }
    procTex = new T.DataTexture(data, sz, sz, T.RGBAFormat);
    procTex.wrapS = T.RepeatWrapping;
    procTex.wrapT = T.RepeatWrapping;
    procTex.magFilter = T.LinearFilter;
    procTex.minFilter = isMob ? T.LinearFilter : T.LinearMipmapLinearFilter;
    procTex.generateMipmaps = !isMob;
    procTex.needsUpdate = true;
    return procTex;
  }

  // --- 4. Live Uniforms shared across wall shader, sculpture & plinth materials ---
  const sharedUniforms = {
    uRgbOn: { value: state.rgbBulb ? 1.0 : 0.0 },
    uRgbCycle: { value: state.lightMode === 'rainbow-cycle' ? 1.0 : 0.0 },
    uRgbHue: { value: state.rgbHue / 360.0 },
    uRgbBright: { value: state.rgbBrightness },
    uNylonOn: { value: state.nylonMode ? 1.0 : 0.0 },
    uNoiseOn: { value: state.noise ? 1.0 : 0.0 },
    uNormalOn: { value: state.normal ? 1.0 : 0.0 },
    uRoughnessOn: { value: state.roughness ? 1.0 : 0.0 },
    uAoOn: { value: state.ao ? 1.0 : 0.0 },
    uIsMob: { value: 0.0 },
    uTimeFX: { value: 0.0 },
    uProcTex: { value: null }
  };

  const trackedMaterials = [];
  let beadMatRef = null;

  function syncUniforms() {
    sharedUniforms.uRgbOn.value = state.rgbBulb ? 1.0 : 0.0;
    sharedUniforms.uRgbCycle.value = state.lightMode === 'rainbow-cycle' ? 1.0 : 0.0;
    sharedUniforms.uRgbHue.value = (state.rgbHue % 360) / 360.0;
    sharedUniforms.uRgbBright.value = state.rgbBrightness;
    sharedUniforms.uNylonOn.value = state.nylonMode ? 1.0 : 0.0;
    sharedUniforms.uNoiseOn.value = state.noise ? 1.0 : 0.0;
    sharedUniforms.uNormalOn.value = state.normal ? 1.0 : 0.0;
    sharedUniforms.uRoughnessOn.value = state.roughness ? 1.0 : 0.0;
    sharedUniforms.uAoOn.value = state.ao ? 1.0 : 0.0;

    for (const entry of trackedMaterials) {
      if (entry.kind === 'rungs') {
        if (state.nylonMode) {
          entry.mat.color.setHex(0xe8e4dc);
          entry.mat.metalness = 0.08;
          entry.mat.roughness = 0.58;
          entry.mat.envMapIntensity = 0.9;
        } else {
          entry.mat.color.setHex(0xd0d6e0);
          entry.mat.metalness = 1.0;
          entry.mat.roughness = 0.28;
          entry.mat.envMapIntensity = 1.9;
        }
      }
    }
    if (beadMatRef) {
      if (state.rgbBulb) beadMatRef.color.setHSL((state.rgbHue % 360) / 360, 0.45, 0.88);
      else beadMatRef.color.setHex(0xfff0cc);
    }
    if (panelEl) renderPanel();
    if (typeof mirroredRegistry !== 'undefined' && mirroredRegistry && mirroredRegistry.notify) mirroredRegistry.notify();
    else if (typeof registry !== 'undefined' && registry && registry.notify) registry.notify();
  }

  const ownControls = [];
  let mirroredRegistry = null;
  function nextControlValue(c) {
    if (c.type === 'toggle') return !c.getter();
    if (c.type === 'choice') return c.choices[(c.choices.indexOf(c.getter()) + 1) % c.choices.length];
    if (c.type === 'range') {
      let v = Number(c.getter()) + (c.max - c.min) / 6;
      if (v > c.max + 0.0001) v = c.min;
      return Math.round(v * 100) / 100;
    }
  }
  function mirrorControls() {
    const current = window.helixToggles;
    if (!current || current === registry || current === mirroredRegistry || typeof current.register !== 'function') return;
    mirroredRegistry = current;
    for (const c of ownControls) {
      const setter = v => c.setter(v === undefined ? nextControlValue(c) : v);
      if (current.unregister && current.onChange) {
        current.register(c.name, c.getter, setter, { group: c.group, label: c.label, type: c.type, default: c.default });
      } else current.register(c);
      const entry = current.list && current.list().find(x => x.name === c.name);
      if (entry) {
        entry.default = c.default;
        if (c.choices) entry.choices = c.choices;
        if (c.type === 'range') { entry.min = c.min; entry.max = c.max; entry.step = c.step; }
      }
    }
  }
  function registerControl(def) {
    ownControls.push(def);
    if (registry.unregister && registry.onChange && !registry.subscribe) return registry.register(def.name, def.getter, def.setter, def);
    return registry.register(def);
  }
  {
    const mirrorTimer = setInterval(() => mirrorControls(), 500);
    document.addEventListener('DOMContentLoaded', mirrorControls);
    setTimeout(() => { clearInterval(mirrorTimer); mirrorControls(); }, 30000);
  }

  // --- 5. Register all Batch 1 controls (A + Stages 1-4) into window.helixToggles ---
  registerControl({
    name: 'rgbBulb', label: 'RGB Smart Bulb', group: 'sculpture', type: 'toggle', default: false,
    getter: () => state.rgbBulb,
    setter: v => {
      state.rgbBulb = !!v;
      if (!state.rgbBulb) state.lightMode = 'warm-white';
      else if (state.lightMode === 'warm-white') state.lightMode = 'rgb-bulb';
      syncUniforms();
    }
  });
  registerControl({
    name: 'lightMode', label: 'Lighting Mode', group: 'sculpture', type: 'choice',
    choices: ['rgb-bulb', 'warm-white', 'rainbow-cycle'], default: 'warm-white',
    getter: () => state.lightMode,
    setter: v => {
      if (v === 'warm-white') { state.lightMode = 'warm-white'; state.rgbBulb = false; }
      else if (v === 'rainbow-cycle') { state.lightMode = 'rainbow-cycle'; state.rgbBulb = true; }
      else { state.lightMode = 'rgb-bulb'; state.rgbBulb = true; }
      syncUniforms();
    }
  });
  registerControl({
    name: 'rgbHue', label: 'Bulb Hue', group: 'sculpture', type: 'range', min: 0, max: 360, step: 1, default: 28,
    getter: () => state.rgbHue,
    setter: v => { state.rgbHue = ((parseFloat(v) || 0) % 360 + 360) % 360; syncUniforms(); }
  });
  registerControl({
    name: 'rgbBrightness', label: 'Bulb Brightness', group: 'sculpture', type: 'range', min: 0.2, max: 2.0, step: 0.05, default: 1.05,
    getter: () => state.rgbBrightness,
    setter: v => { state.rgbBrightness = Math.max(0.2, Math.min(2.0, parseFloat(v) || 1.0)); syncUniforms(); }
  });
  registerControl({
    name: 'nylonMode', label: 'White Nylon Glow', group: 'sculpture', type: 'toggle', default: true,
    getter: () => state.nylonMode,
    setter: v => { state.nylonMode = !!v; syncUniforms(); }
  });
  // Stages 1-4 independent toggles
  registerControl({
    name: 'fx_noise', label: '1. Procedural Noise', group: 'sculpture', type: 'toggle', default: true,
    getter: () => state.noise,
    setter: v => { state.noise = !!v; syncUniforms(); }
  });
  registerControl({
    name: 'fx_normal', label: '2. Normal Mapping', group: 'sculpture', type: 'toggle', default: true,
    getter: () => state.normal,
    setter: v => { state.normal = !!v; syncUniforms(); }
  });
  registerControl({
    name: 'fx_roughness', label: '3. Roughness Map', group: 'sculpture', type: 'toggle', default: true,
    getter: () => state.roughness,
    setter: v => { state.roughness = !!v; syncUniforms(); }
  });
  registerControl({
    name: 'fx_ao', label: '4. Ambient Occlusion', group: 'sculpture', type: 'toggle', default: true,
    getter: () => state.ao,
    setter: v => { state.ao = !!v; syncUniforms(); }
  });

  // --- 6. Projected Wall/Floor/Ceiling Shader (Feature A + Stage 1 Noise + Stage 4 Room AO) ---
  function makeProjectedWallMat(T, dummyTex, roomCfg, uniformsOut) {
    if (!sharedUniforms.uProcTex.value) {
      sharedUniforms.uProcTex.value = getProcTex(T, sharedUniforms.uIsMob.value > 0.5);
    }
    const U = Object.assign({
      uCylMap: { value: dummyTex },
      uPx: { value: 1 / 2048 },
      uTime: { value: 0 },
      uSpin: { value: 0 },
      uReady: { value: 0 },
      uRungCol: { value: roomCfg.rungTex || dummyTex },
      uPlinthH: { value: roomCfg.plinthH },
      uPlinthR: { value: roomCfg.plinthR },
      uHelixH: { value: roomCfg.targetH },
      uCeilH: { value: roomCfg.ceilH || roomCfg.wallH || 4.2 },
      uWallH: { value: roomCfg.wallH || roomCfg.ceilH || 3.3 },
      uSpotOn: { value: 0 },
      uSpotAz: { value: 0 },
      uIsDome: { value: roomCfg.isDome ? 1.0 : 0.0 }
    }, sharedUniforms);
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
      'uniform sampler2D uProcTex;',
      'uniform float uPx;',
      'uniform float uTime;',
      'uniform float uSpin;',
      'uniform float uReady;',
      'uniform float uPlinthH;',
      'uniform float uPlinthR;',
      'uniform float uHelixH;',
      'uniform sampler2D uRungCol;',
      'uniform float uCeilH;',
      'uniform float uWallH;',
      'uniform float uSpotOn;',
      'uniform float uSpotAz;',
      'uniform float uIsDome;',
      'uniform float uRgbOn;',
      'uniform float uRgbCycle;',
      'uniform float uRgbHue;',
      'uniform float uRgbBright;',
      'uniform float uNylonOn;',
      'uniform float uNoiseOn;',
      'uniform float uAoOn;',
      'varying vec3 vLocal;',
      'varying vec3 vNorm;',

      'vec3 hsv2rgb(vec3 c) {',
      '  vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);',
      '  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);',
      '  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);',
      '}',

      'float sampleCyl(vec2 uv) {',
      '  vec2 wuv = vec2(fract(uv.x), clamp(uv.y, 0.002, 0.998));',
      '  float s = texture2D(uCylMap, wuv).r * 0.44;',
      '  s += (texture2D(uCylMap, vec2(fract(wuv.x + uPx), wuv.y)).r + texture2D(uCylMap, vec2(fract(wuv.x - uPx), wuv.y)).r',
      '      + texture2D(uCylMap, vec2(wuv.x, clamp(wuv.y + uPx, 0.002, 0.998))).r',
      '      + texture2D(uCylMap, vec2(wuv.x, clamp(wuv.y - uPx, 0.002, 0.998))).r) * 0.14;',
      '  return s;',
      '}',

      'float spineShadowMask(float u, float v) {',
      '  float kEst = v * 63.0;',
      '  float spinePhi = (-7.25 - kEst * 22.5 + 180.0) * 0.01745329252;',
      '  float spineU = fract(spinePhi / 6.28318530718);',
      '  float du = abs(fract(u - spineU + 0.5) - 0.5);',
      '  float rib1 = 1.0 - smoothstep(0.009, 0.024, du);',
      '  float du2 = abs(fract(u - fract(spineU + 0.5) + 0.5) - 0.5);',
      '  float rib2 = (1.0 - smoothstep(0.007, 0.020, du2)) * 0.65;',
      '  return clamp(max(rib1, rib2), 0.0, 1.0);',
      '}',

      'void main() {',
      '  float facet = 0.80 + 0.20 * abs(vNorm.x * 0.7 + vNorm.z * 0.5);',
      '  // Stage 1: Procedural Noise architectural plaster/stone grain on walls & floor',
      '  vec2 pUv = (abs(vNorm.y) > 0.5) ? vLocal.xz * 0.45 : vec2(atan(vLocal.z, vLocal.x) * 1.4, vLocal.y * 0.55);',
      '  float pNoise = texture2D(uProcTex, pUv).g;',
      '  float pFine  = texture2D(uProcTex, pUv * 3.7).r;',
      '  float grainMul = mix(1.0, 0.78 + 0.44 * (0.65 * pNoise + 0.35 * pFine), uNoiseOn);',
      '  vec3 baseCol = vec3(0.024, 0.027, 0.036) * facet * grainMul;',
      '  float rXZ = length(vLocal.xz);',
      '  vec3 center = vec3(0.0, uPlinthH + uHelixH * 0.5, 0.0);',
      '  vec3 dC = vLocal - center;',
      '  float distC = length(dC);',
      '  float ndl = max(dot(vNorm, -normalize(dC)), 0.0);',
      '  vec3 ambTint = mix(vec3(0.034, 0.026, 0.018), vec3(0.032, 0.026, 0.040), uRgbOn);',
      '  vec3 col = baseCol + ambTint * uRgbBright * grainMul / (1.0 + 0.18 * distC * distC);',

      '  // Stage 4: Room Ambient Occlusion (plinth floor contact, baseboard, ceiling cove, hex corners)',
      '  float roomAO = 1.0;',
      '  if (uAoOn > 0.5) {',
      '    if (vNorm.y > 0.5) {',
      '      float plinthAO = mix(0.18, 1.0, smoothstep(uPlinthR, uPlinthR + 0.48, rXZ));',
      '      float edgeAO = mix(0.45, 1.0, smoothstep(2.95, 2.30, rXZ));',
      '      roomAO = plinthAO * edgeAO;',
      '    } else if (abs(vNorm.y) < 0.5) {',
      '      float floorCove = mix(0.42, 1.0, smoothstep(0.0, 0.55, vLocal.y));',
      '      float ceilCove  = mix(0.48, 1.0, smoothstep(uCeilH, uCeilH - 0.55, vLocal.y));',
      '      float hexAng = mod(atan(vLocal.z, vLocal.x) + 3.14159265 + 0.52359877, 1.04719755) - 0.52359877;',
      '      float cornerAO = mix(mix(0.55, 1.0, smoothstep(0.52, 0.34, abs(hexAng))), 1.0, uIsDome);',
      '      roomAO = floorCove * ceilCove * cornerAO;',
      '    } else {',
      '      roomAO = mix(0.55, 1.0, smoothstep(3.0, 2.2, rXZ));',
      '    }',
      '  }',
      '  col *= roomAO;',

      '  if (uReady > 0.5 && ndl > 0.001) {',
      '    float cs = cos(uSpin), sn = sin(uSpin);',
      '    float sx = vLocal.x * cs - vLocal.z * sn;',
      '    float sz = vLocal.x * sn + vLocal.z * cs;',
      '    float ang = atan(sz, sx);',
      '    float u = fract(ang / 6.28318530718);',
      '    float v = 0.0;',
      '    float surfWeight = 1.0;',
      '    bool isWall = abs(vNorm.y) < 0.5;',
      '    if (uIsDome > 0.5) {',
      '      // Dome room: classify by height (the curved dome cap has slanted normals) and use the dome projection ranges',
      '      isWall = vLocal.y > 0.04 && vLocal.y <= uWallH + 0.04;',
      '      if (vLocal.y <= 0.04) {',
      '        float fr = clamp((rXZ - uPlinthR) / 3.0, 0.0, 1.0);',
      '        v = mix(0.04, 0.28, fr);',
      '        surfWeight = smoothstep(uPlinthR + 0.05, uPlinthR + 0.40, rXZ) * (1.0 - 0.45 * fr) * 0.72;',
      '        col *= mix(0.32, 1.0, smoothstep(uPlinthR, uPlinthR + 0.25, rXZ));',
      '      } else if (isWall) {',
      '        float wy = clamp(vLocal.y / uWallH, 0.0, 1.0);',
      '        v = mix(0.26, 0.68, wy);',
      '        surfWeight = smoothstep(0.0, 0.05, wy) * smoothstep(1.0, 0.96, wy);',
      '      } else {',
      '        float dy = clamp((vLocal.y - uWallH) / 2.25, 0.0, 1.0);',
      '        v = mix(0.68, 0.97, dy);',
      '        surfWeight = smoothstep(0.0, 0.06, dy) * smoothstep(1.0, 0.85, dy) * 0.88;',
      '      }',
      '    } else if (isWall) {',
      '      float wy = clamp(vLocal.y / uCeilH, 0.0, 1.0);',
      '      v = mix(0.32, 0.56, wy);',
      '      surfWeight = smoothstep(0.0, 0.05, wy) * smoothstep(1.0, 0.93, wy);',
      '    } else if (vNorm.y > 0.5) {',
      '      float fr = clamp((rXZ - uPlinthR) / 3.0, 0.0, 1.0);',
      '      v = mix(0.05, 0.28, fr);',
      '      surfWeight = smoothstep(uPlinthR + 0.05, uPlinthR + 0.42, rXZ) * (1.0 - 0.50 * fr) * 0.72;',
      '      col *= mix(0.32, 1.0, smoothstep(uPlinthR, uPlinthR + 0.25, rXZ));',
      '    } else {',
      '      float cr = clamp(rXZ / 3.3, 0.0, 1.0);',
      '      v = mix(0.95, 0.68, cr);',
      '      surfWeight = smoothstep(0.15, 0.60, rXZ) * (1.0 - 0.45 * cr) * 0.62;',
      '    }',
      '    float pulse = 1.0 + 0.04 * sin(uTime * 1.4 - v * 12.0);',
      '    float atten = 1.0 / (0.38 + 0.065 * distC * distC);',
      '    float baseFactor = ndl * surfWeight * atten * pulse * uRgbBright * mix(1.0, 0.88 + 0.24 * pNoise, uNoiseOn) * mix(1.0, 0.70 + 0.30 * roomAO, uAoOn);',

      '    if (uRgbOn > 0.5) {',
      '      // Refined 3-chip RGB offset spread (tighter for crisp letter legibility + vivid rainbow fringes)',
      '      float phase = uRgbHue * 6.28318530718 + uRgbCycle * uTime * 0.45;',
      '      float spread = (0.0031 + 0.0011 * clamp(distC * 0.25, 0.0, 1.0));',
      '      vec2 dR = vec2(cos(phase), sin(phase) * 0.55) * spread;',
      '      vec2 dG = vec2(cos(phase + 2.094395), sin(phase + 2.094395) * 0.55) * spread;',
      '      vec2 dB = vec2(cos(phase + 4.188790), sin(phase + 4.188790) * 0.55) * spread;',

      '      float occR = sampleCyl(vec2(u, v) + dR);',
      '      float occG = sampleCyl(vec2(u, v) + dG);',
      '      float occB = sampleCyl(vec2(u, v) + dB);',
      '      float occW = sampleCyl(vec2(u, v));',

      '      float openR = 1.0 - smoothstep(0.18, 0.64, occR);',
      '      float openG = 1.0 - smoothstep(0.18, 0.64, occG);',
      '      float openB = 1.0 - smoothstep(0.18, 0.64, occB);',
      '      float openW = 1.0 - smoothstep(0.22, 0.68, occW);',

      '      if (isWall) {',
      '        float spR = spineShadowMask(u + dR.x * 1.6, v + dR.y * 1.6);',
      '        float spG = spineShadowMask(u + dG.x * 1.6, v + dG.y * 1.6);',
      '        float spB = spineShadowMask(u + dB.x * 1.6, v + dB.y * 1.6);',
      '        vec3 wash = vec3(1.0 - spR * 0.85, 1.0 - spG * 0.85, 1.0 - spB * 0.85);',
      '        col += wash * vec3(0.26, 0.24, 0.28) * baseFactor * 0.55;',
      '        openR *= (1.0 - spR * 0.82);',
      '        openG *= (1.0 - spG * 0.82);',
      '        openB *= (1.0 - spB * 0.82);',
      '      }',

      '      float hNorm = fract(uRgbHue + uRgbCycle * uTime * 0.07);',
      '      vec3 tintR = mix(vec3(1.0, 0.16, 0.28), hsv2rgb(vec3(hNorm, 0.85, 1.0)), 0.35);',
      '      vec3 tintG = mix(vec3(0.14, 1.0, 0.52), hsv2rgb(vec3(fract(hNorm + 0.33), 0.85, 1.0)), 0.35);',
      '      vec3 tintB = mix(vec3(0.22, 0.52, 1.0), hsv2rgb(vec3(fract(hNorm + 0.66), 0.85, 1.0)), 0.35);',

      '      vec3 rgbBeam = tintR * openR + tintG * openG + tintB * openB;',
      '      vec3 whiteCore = vec3(1.0, 0.94, 0.84) * openW * (0.36 + 0.14 * uNylonOn);',
      '      vec4 rc = texture2D(uRungCol, vec2(clamp(v, 0.008, 0.992), 0.5));',
      '      float modeAmp = mix(0.22, 1.15, clamp(rc.a, 0.0, 1.0));',
      '      col += (rgbBeam * 0.95 + whiteCore) * baseFactor * modeAmp;',
      '      if (uSpotOn > 0.5 && vLocal.y > 0.04) {',
      '        float wallAz = atan(vLocal.z, vLocal.x);',
      '        float da = atan(sin(wallAz - uSpotAz), cos(wallAz - uSpotAz));',
      '        float cone = smoothstep(0.62, 0.10, abs(da)) * smoothstep(0.0, 0.35, vLocal.y) * smoothstep(uWallH + 1.6, uWallH * 0.7, vLocal.y);',
      '        vec3 spotMask = vec3(mix(0.18, 1.0, openR), mix(0.18, 1.0, openG), mix(0.18, 1.0, openB));',
      '        col += vec3(1.0, 0.93, 0.80) * cone * spotMask * 0.78 * uRgbBright;',
      '      }',
      '    } else {',
      '      float occ = sampleCyl(vec2(u, v));',
      '      float open = 1.0 - smoothstep(0.20, 0.68, occ);',
      '      vec4 rc = texture2D(uRungCol, vec2(clamp(v, 0.008, 0.992), 0.5));',
      '      col += rc.rgb * rc.a * 1.45 * (open * baseFactor);',
      '      if (uSpotOn > 0.5 && vLocal.y > 0.04) {',
      '        float wallAz = atan(vLocal.z, vLocal.x);',
      '        float da = atan(sin(wallAz - uSpotAz), cos(wallAz - uSpotAz));',
      '        float cone = smoothstep(0.62, 0.10, abs(da)) * smoothstep(0.0, 0.35, vLocal.y) * smoothstep(uWallH + 1.6, uWallH * 0.7, vLocal.y);',
      '        float shadowMask = mix(0.18, 1.0, open);',
      '        col += vec3(1.0, 0.93, 0.80) * cone * shadowMask * 0.78 * uRgbBright;',
      '      }',
      '    }',
      '  }',

      '  col = col / (1.0 + col * 0.50);',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');

    return new T.ShaderMaterial({
      uniforms: U, vertexShader: VS, fragmentShader: FS,
      side: T.FrontSide, toneMapped: true
    });
  }

  // --- 7. Sculpture Materials with Feature A + Stages 1-4 (Procedural Noise, Normal Mapping, Roughness Map, AO) ---
  function makeSculptureMat(T, kind, rough, col, envInt) {
    if (!sharedUniforms.uProcTex.value) {
      sharedUniforms.uProcTex.value = getProcTex(T, sharedUniforms.uIsMob.value > 0.5);
    }
    const isRungs = kind === 'rungs';
    const m = new T.MeshStandardMaterial({
      color: (isRungs && state.nylonMode) ? 0xe8e4dc : col,
      metalness: (isRungs && state.nylonMode) ? 0.08 : 1.0,
      roughness: (isRungs && state.nylonMode) ? 0.58 : rough,
      envMapIntensity: (isRungs && state.nylonMode) ? 0.9 : envInt,
      side: T.DoubleSide
    });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, sharedUniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vHelixP;\nvarying vec3 vHelixN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHelixP = position;\nvHelixN = normalize(normal);');

      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', [
          '#include <common>',
          'varying vec3 vHelixP;',
          'varying vec3 vHelixN;',
          'uniform sampler2D uProcTex;',
          'uniform float uRgbOn;',
          'uniform float uRgbCycle;',
          'uniform float uRgbHue;',
          'uniform float uRgbBright;',
          'uniform float uNylonOn;',
          'uniform float uNoiseOn;',
          'uniform float uNormalOn;',
          'uniform float uRoughnessOn;',
          'uniform float uAoOn;',
          'uniform float uIsMob;',
          'uniform float uTimeFX;',
          'vec3 fxHsv2rgb(vec3 c) {',
          '  vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);',
          '  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);',
          '  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);',
          '}',
          // Cylindrical + triplanar object-space UV for seamless procedural textures on UV-less GLB
          'vec2 fxSculptUV(vec3 p) {',
          '  float ang = atan(p.z, p.x) / 6.28318530718 + 0.5;',
          '  return vec2(ang * 4.0, p.y * 1.85);',
          '}'
        ].join('\n'))
        // Stage 1: Procedural Noise (albedo micro-variation: brushed stainless vs sintered PA12 nylon)
        .replace('#include <color_fragment>', [
          '#include <color_fragment>',
          'vec2 fxUv = fxSculptUV(vHelixP);',
          'vec4 fxSample = texture2D(uProcTex, fxUv);',
          'vec4 fxFine = texture2D(uProcTex, fxUv * 3.5 + vec2(0.17, 0.43));',
          'if (uNoiseOn > 0.5) {',
          isRungs
            ? '  float nVal = mix(fxSample.r, fxSample.g * 0.65 + fxFine.g * 0.35, uNylonOn); diffuseColor.rgb *= mix(0.76, 1.20, nVal);'
            : '  float nVal = 0.72 * fxSample.r + 0.28 * fxFine.r; diffuseColor.rgb *= mix(0.72, 1.24, nVal);',
          '}'
        ].join('\n'))
        // Stage 3: Procedural Roughness Map (brushed steel specular streaks vs matte sintered nylon)
        .replace('#include <roughnessmap_fragment>', [
          '#include <roughnessmap_fragment>',
          'if (uRoughnessOn > 0.5) {',
          '  float rMap = 0.70 * fxSample.a + 0.30 * fxFine.a;',
          isRungs
            ? '  float nylonR = mix(0.40, 0.88, rMap); float steelR = mix(0.12, 0.52, rMap); roughnessFactor = mix(steelR, nylonR, uNylonOn);'
            : '  roughnessFactor = clamp(mix(0.09, 0.52, rMap), 0.06, 0.92);',
          '}'
        ].join('\n'))
        // Stage 2: Procedural Normal Mapping (tangent-free dFdx/dFdy bump perturbation from procedural height)
        .replace('#include <normal_fragment_maps>', [
          '#include <normal_fragment_maps>',
          'if (uNormalOn > 0.5) {',
          '  float hBase = 0.75 * fxSample.g + 0.25 * fxSample.r;',
          isRungs
            ? '  float layerRidges = sin(vHelixP.y * 460.0) * 0.22 * uNylonOn; float hField = hBase + layerRidges;'
            : '  float foldRib = sin(atan(vHelixP.z, vHelixP.x) * 18.0 + vHelixP.y * 24.0) * 0.14; float hField = hBase + foldRib;',
          '  float bumpStr = mix(' + (isRungs ? '0.16' : '0.22') + ', ' + (isRungs ? '0.09' : '0.12') + ', uIsMob);',
          '  vec3 dPosX = dFdx(vViewPosition);',
          '  vec3 dPosY = dFdy(vViewPosition);',
          '  float dHx = dFdx(hField);',
          '  float dHy = dFdy(hField);',
          '  vec3 r1 = cross(dPosY, normal);',
          '  vec3 r2 = cross(normal, dPosX);',
          '  float det = dot(dPosX, r1);',
          '  if (abs(det) > 1e-6) {',
          '    vec3 surfGrad = sign(det) * (dHx * r1 + dHy * r2);',
          '    normal = normalize(abs(det) * normal - bumpStr * surfGrad);',
          '  }',
          '}'
        ].join('\n'))
        // Stage 4: Ambient Occlusion (interior spine folds, between-rung crevices, plinth contact base)
        .replace('#include <aomap_fragment>', [
          '#include <aomap_fragment>',
          'if (uAoOn > 0.5) {',
          '  float rRaw = length(vHelixP.xz);',
          '  // Deepen occlusion inside the tight interior core & triangular spine folds',
          '  float coreAO = mix(0.32, 1.0, smoothstep(0.06, 0.20, rRaw));',
          '  // Crevice darkening in the narrow slots between the 63 stacked rungs',
          '  float rungPhase = abs(fract((vHelixP.y - 0.1270) / 0.05079) - 0.5) * 2.0;',
          '  float slotAO = mix(0.58, 1.0, smoothstep(0.0, 0.55, rungPhase));',
          '  // Contact shadow at base where sculpture meets plinth collar',
          '  float baseAO = mix(0.28, 1.0, smoothstep(0.0, 0.24, vHelixP.y));',
          '  float microAO = mix(0.80, 1.0, fxSample.g);',
          '  float totalAO = coreAO * slotAO * baseAO * microAO;',
          '  reflectedLight.indirectDiffuse *= totalAO;',
          '  reflectedLight.indirectSpecular *= mix(0.45, 1.0, totalAO);',
          '  reflectedLight.directDiffuse *= mix(0.65, 1.0, totalAO);',
          '}'
        ].join('\n'))
        // Feature A: RGB smart-bulb LED bounce + White PA12 nylon translucency
        .replace('#include <emissivemap_fragment>', [
          '#include <emissivemap_fragment>',
          'float kF = clamp((vHelixP.y - 0.1270) / 0.05079, 0.0, 62.0);',
          'float phiS = (-7.25 - kF * 22.5) * 0.01745329252;',
          'vec2 ledXZ = vec2(cos(phiS), sin(phiS)) * 0.196;',
          'float dLed = length(vHelixP.xz - ledXZ);',
          'float spineBounce = exp(-dLed * 22.0) * 0.65 + exp(-dLed * 7.5) * 0.14;',
          'vec3 warmEmit = vec3(1.0, 0.78, 0.44);',
          'float emitAO = mix(1.0, mix(0.55, 1.0, smoothstep(0.0, 0.22, vHelixP.y)), uAoOn);',
          'if (uRgbOn > 0.5) {',
          '  float angP = atan(vHelixP.z, vHelixP.x);',
          '  float phase = uRgbHue * 6.28318530718 + uRgbCycle * uTimeFX * 0.45;',
          '  float dR = length(vHelixP.xz - (ledXZ + vec2(cos(phase), sin(phase)) * 0.014));',
          '  float dG = length(vHelixP.xz - (ledXZ + vec2(cos(phase + 2.094), sin(phase + 2.094)) * 0.014));',
          '  float dB = length(vHelixP.xz - (ledXZ + vec2(cos(phase + 4.189), sin(phase + 4.189)) * 0.014));',
          '  vec3 rgbB = vec3(',
          '    exp(-dR * 18.0) * 0.75 + exp(-dR * 5.5) * 0.18,',
          '    exp(-dG * 18.0) * 0.75 + exp(-dG * 5.5) * 0.18,',
          '    exp(-dB * 18.0) * 0.75 + exp(-dB * 5.5) * 0.18',
          '  );',
          '  vec3 hueShift = fxHsv2rgb(vec3(fract(uRgbHue + uRgbCycle * uTimeFX * 0.07 + angP * 0.08), 0.55, 1.0));',
          '  vec3 rgbEmit = mix(rgbB, rgbB * hueShift * 1.4, 0.45);',
          isRungs
            ? [
                '  float nylonThru = uNylonOn * (0.34 * exp(-dLed * 4.2) + 0.16 * (0.5 + 0.5 * sin(vHelixP.y * 28.0 + phase)));',
                '  vec3 nylonGlow = mix(vec3(1.0, 0.92, 0.82), rgbEmit * 1.35 + vec3(0.18, 0.24, 0.26), 0.65) * nylonThru;',
                '  totalEmissiveRadiance += (rgbEmit + nylonGlow) * uRgbBright * emitAO;'
              ].join('\n')
            : '  totalEmissiveRadiance += rgbEmit * uRgbBright * emitAO;',
          '} else {',
          isRungs
            ? '  float nylonWarm = uNylonOn * 0.26 * exp(-dLed * 4.5); totalEmissiveRadiance += warmEmit * (spineBounce + nylonWarm) * uRgbBright * emitAO;'
            : '  totalEmissiveRadiance += warmEmit * spineBounce * uRgbBright * emitAO;',
          '}'
        ].join('\n'));
    };
    m.customProgramCacheKey = () => 'helixFX1085_' + kind + '_s4';
    trackedMaterials.push({ kind, mat: m });
    return m;
  }

  // --- 8. Plinth & Collar Enhancement (Stages 1-4: honed stone noise, bump, roughness variation, contact AO) ---
  function enhancePlinthMat(T, mat, kind) {
    if (!sharedUniforms.uProcTex.value) {
      sharedUniforms.uProcTex.value = getProcTex(T, sharedUniforms.uIsMob.value > 0.5);
    }
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, sharedUniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPlinthP;\nvarying vec3 vPlinthN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlinthP = position;\nvPlinthN = normalize(normal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', [
          '#include <common>',
          'varying vec3 vPlinthP;',
          'varying vec3 vPlinthN;',
          'uniform sampler2D uProcTex;',
          'uniform float uNoiseOn;',
          'uniform float uNormalOn;',
          'uniform float uRoughnessOn;',
          'uniform float uAoOn;',
          'uniform float uIsMob;'
        ].join('\n'))
        .replace('#include <color_fragment>', [
          '#include <color_fragment>',
          'vec2 plUv = (abs(vPlinthN.y) > 0.5) ? (vPlinthP.xz * 2.4) : vec2(atan(vPlinthP.z, vPlinthP.x) / 6.2831853 * 2.0, vPlinthP.y * 1.8);',
          'vec4 plS = texture2D(uProcTex, plUv);',
          'if (uNoiseOn > 0.5) {',
          '  diffuseColor.rgb *= mix(0.75, 1.30, plS.g);',
          '}'
        ].join('\n'))
        .replace('#include <roughnessmap_fragment>', [
          '#include <roughnessmap_fragment>',
          'if (uRoughnessOn > 0.5) {',
          kind === 'collar'
            ? '  roughnessFactor = mix(0.16, 0.50, plS.a);'
            : '  roughnessFactor = mix(0.24, 0.68, plS.a);',
          '}'
        ].join('\n'))
        .replace('#include <normal_fragment_maps>', [
          '#include <normal_fragment_maps>',
          'if (uNormalOn > 0.5) {',
          '  float ph = plS.g;',
          '  vec3 dPx = dFdx(vViewPosition); vec3 dPy = dFdy(vViewPosition);',
          '  vec3 r1 = cross(dPy, normal); vec3 r2 = cross(normal, dPx);',
          '  float det = dot(dPx, r1);',
          '  if (abs(det) > 1e-6) {',
          '    normal = normalize(abs(det) * normal - mix(0.06, 0.03, uIsMob) * sign(det) * (dFdx(ph) * r1 + dFdy(ph) * r2));',
          '  }',
          '}'
        ].join('\n'))
        .replace('#include <aomap_fragment>', [
          '#include <aomap_fragment>',
          'if (uAoOn > 0.5) {',
          '  float pAO = mix(0.35, 1.0, smoothstep(-0.42, -0.22, vPlinthP.y)) * mix(0.55, 1.0, smoothstep(0.42, 0.30, vPlinthP.y));',
          '  reflectedLight.indirectDiffuse *= pAO;',
          '  reflectedLight.indirectSpecular *= mix(0.55, 1.0, pAO);',
          '}'
        ].join('\n'));
    };
    mat.customProgramCacheKey = () => 'helixFX1085_plinth_' + kind;
    trackedMaterials.push({ kind: 'plinth-' + kind, mat });
    return mat;
  }

  // --- 9. Floating Debug Toggle Panel (?fx=1 or press H) ---
  let panelEl = null;
  function createPanel() {
    if (panelEl) return panelEl;
    const d = document.createElement('div');
    d.id = 'helix-fx-panel';
    const narrow = window.innerWidth < 600;
    d.style.cssText = [
      'position:fixed;z-index:2147480000;',
      narrow ? 'bottom:72px;right:8px;width:196px;max-height:55vh;overflow-y:auto;' : 'top:12px;right:12px;width:236px;',
      'background:rgba(10,12,20,0.88);backdrop-filter:blur(8px);',
      'border:1px solid rgba(255,255,255,0.18);border-radius:10px;',
      'padding:9px 11px;color:#eef2ff;font:11.5px/1.35 system-ui,-apple-system,sans-serif;',
      'box-shadow:0 8px 28px rgba(0,0,0,0.55);user-select:none;'
    ].join('');
    d.addEventListener('mousedown', e => e.stopPropagation());
    d.addEventListener('click', e => e.stopPropagation());
    d.addEventListener('pointerdown', e => e.stopPropagation());
    document.body.appendChild(d);
    panelEl = d;
    renderPanel();
    return d;
  }

  function renderPanel() {
    if (!panelEl) return;
    panelEl.style.display = state.panelOpen ? 'block' : 'none';
    if (!state.panelOpen) return;
    const ctrls = registry.list('sculpture');
    let html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;padding-bottom:5px;border-bottom:1px solid rgba(255,255,255,0.14)">' +
      '<strong style="font-size:11.5px;letter-spacing:0.4px">HELIX FX CONTROLS</strong>' +
      '<button type="button" data-close style="background:none;border:0;color:#aaa;cursor:pointer;font-size:15px;line-height:1">×</button></div>';
    for (const c of ctrls) {
      const val = c.getter ? c.getter() : (c.get ? c.get() : c.default);
      if (c.type === 'toggle') {
        html += '<label style="display:flex;justify-content:space-between;align-items:center;margin:4px 0;cursor:pointer">' +
          '<span>' + c.label + '</span>' +
          '<input type="checkbox" data-name="' + c.name + '"' + (val ? ' checked' : '') + ' style="accent-color:#6ee7b7;cursor:pointer">' +
          '</label>';
      } else if (c.type === 'choice') {
        html += '<label style="display:flex;justify-content:space-between;align-items:center;margin:5px 0;gap:6px">' +
          '<span>' + c.label + '</span>' +
          '<select data-name="' + c.name + '" style="background:#161a2b;color:#eef2ff;border:1px solid rgba(255,255,255,0.2);border-radius:5px;padding:2px 4px;font-size:11px">';
        for (const ch of (c.choices || [])) {
          html += '<option value="' + ch + '"' + (val === ch ? ' selected' : '') + '>' + ch + '</option>';
        }
        html += '</select></label>';
      } else if (c.type === 'range') {
        const disp = typeof val === 'number' ? (c.step >= 1 ? Math.round(val) : val.toFixed(2)) : val;
        html += '<div style="margin:5px 0"><div style="display:flex;justify-content:space-between;font-size:11px;opacity:0.9">' +
          '<span>' + c.label + '</span><span data-val="' + c.name + '">' + disp + '</span></div>' +
          '<input type="range" data-name="' + c.name + '" min="' + c.min + '" max="' + c.max + '" step="' + c.step + '" value="' + val + '" style="width:100%;accent-color:#f472b6;cursor:pointer"></div>';
      }
    }
    panelEl.innerHTML = html;
    const closeBtn = panelEl.querySelector('[data-close]');
    if (closeBtn) closeBtn.addEventListener('click', () => { state.panelOpen = false; renderPanel(); });
    panelEl.querySelectorAll('input[type="checkbox"]').forEach(el => {
      el.addEventListener('change', () => registry.set(el.dataset.name, el.checked));
    });
    panelEl.querySelectorAll('select').forEach(el => {
      el.addEventListener('change', () => registry.set(el.dataset.name, el.value));
    });
    panelEl.querySelectorAll('input[type="range"]').forEach(el => {
      el.addEventListener('input', () => registry.set(el.dataset.name, parseFloat(el.value)));
    });
  }

  window.addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'h' || e.key === 'H' || e.key === 'F9') {
      state.panelOpen = !state.panelOpen;
      if (state.panelOpen) createPanel();
      renderPanel();
    }
  });

  if (state.panelOpen) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', createPanel);
    else createPanel();
  }

  window.__helixFX1085 = window.helixFX = {
    version: '1085-B1',
    state,
    uniforms: sharedUniforms,
    registry,
    mirrorControls,
    makeProjectedWallMat,
    makeSculptureMat,
    enhancePlinthMat,
    registerBeadMat(m) { beadMatRef = m; syncUniforms(); },
    setMobile(isMob) { sharedUniforms.uIsMob.value = isMob ? 1.0 : 0.0; },
    tick(dt) {
      mirrorControls();
      sharedUniforms.uTimeFX.value += dt;
      if (beadMatRef && state.rgbBulb && state.lightMode === 'rainbow-cycle') {
        const h = (state.rgbHue / 360 + sharedUniforms.uTimeFX.value * 0.07) % 1.0;
        beadMatRef.color.setHSL(h, 0.55, 0.85);
      }
    },
    setPanelOpen(open) { state.panelOpen = !!open; if (state.panelOpen) createPanel(); renderPanel(); }
  };
})();
