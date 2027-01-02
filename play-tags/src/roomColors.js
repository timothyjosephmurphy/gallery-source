// #1087 (TJ): Per-hexagon-room muted museum wall colors, toggleable ("Varied wall colors", group: 'gallery').
// Deterministic table: no two neighboring rooms share a color; dark accents limited to 3 rooms;
// colors chosen to flatter each room's paintings. Material/color only — zero new textures, zero new lights.
import { ensureToggleRegistry } from './openPark.js';

export const NEUTRAL_WALL = '#ece6da';

// Muted museum palette assigned per hexagon room (checked against full room adjacency graph)
export const ROOM_WALL_COLORS = {
  'room-01': { name: 'Muted Sage',       hex: '#9aa494' }, // Landscapes · Tahoma / Rainier · Denny Blaine
  'room-02': { name: 'Charcoal',         hex: '#43464b' }, // Bounty of Satoshi · Forest Triptych (dark accent 1)
  'room-03': { name: 'Soft Greige',      hex: '#c9c0b2' }, // Mexico · Pacific Northwest
  'room-04': { name: 'Deep Aubergine',   hex: '#4f3d52' }, // Festival · Burning Man · Bass Coast (dark accent 2)
  'room-05': { name: 'Warm White',       hex: '#f0ebe0' }, // Family · Father Paul
  'room-06': { name: 'Muted Sage',       hex: '#9aa494' }, // Portraits and Studies
  'room-07': { name: 'Pale Stone',       hex: '#d8d1c2' }, // Bitcoiners · Portrait Grid
  'room-08': { name: 'Dusty Slate Blue', hex: '#7d8f9e' }, // El Salvador · Sunset
  'room-09': { name: 'Pale Stone',       hex: '#d8d1c2' }, // Sunset · Hummingbirds
  'room-10': { name: 'Deep Oxblood',     hex: '#66353a' }, // Bitcoiners (dark accent 3)
  'room-11': { name: 'Warm White',       hex: '#f0ebe0' }, // Portrait · Ukraine (entrance room)
  'room-12': { name: 'Dusty Slate Blue', hex: '#7d8f9e' }, // Tahoma / Rainier · Denny Blaine · Seattle
};

export function createRoomColors({ THREE, std, travHex = '#d8cbb8' }) {
  const qs = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const cParam = qs.get('colors');
  let enabled = !(cParam === '0' || cParam === 'false'); // ON by default in preview

  const neutralMat = std(new THREE.Color(NEUTRAL_WALL));
  const roomMats = new Map();
  const colTargets = []; // { im, cols, mode: 'shaft' | 'trim' }

  function getMat(roomId) {
    if (!roomId || !ROOM_WALL_COLORS[roomId]) return neutralMat;
    if (!roomMats.has(roomId)) {
      const hex = enabled ? ROOM_WALL_COLORS[roomId].hex : NEUTRAL_WALL;
      roomMats.set(roomId, std(new THREE.Color(hex)));
    }
    return roomMats.get(roomId);
  }

  const tmpCol = new THREE.Color(), travCol = new THREE.Color(travHex);
  function applyColumns() {
    for (const { im, cols, mode } of colTargets) {
      for (let i = 0; i < cols.length; i++) {
        if (!enabled) {
          im.setColorAt(i, travCol);
        } else {
          const rooms = cols[i].rooms || [];
          const primary = rooms.find(id => ROOM_WALL_COLORS[id]);
          const hex = primary ? ROOM_WALL_COLORS[primary].hex : NEUTRAL_WALL;
          tmpCol.set(hex);
          if (mode === 'trim') tmpCol.lerp(travCol, 0.35); // base/cap subtly bridges floor & room wall
          im.setColorAt(i, tmpCol);
        }
      }
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  function registerColumns(im, cols, mode = 'shaft') {
    colTargets.push({ im, cols, mode });
    applyColumns();
  }

  let btn = null;
  function updateButton() {
    if (!btn) return;
    btn.textContent = enabled ? 'Wall Colors: On' : 'Wall Colors: Off';
    btn.setAttribute('aria-pressed', String(enabled));
    btn.style.background = enabled
      ? 'linear-gradient(135deg,#5a4b66,#3b3347)'
      : 'linear-gradient(135deg,#766c5e,#4f483f)';
  }

  function set(v) {
    enabled = !!v;
    for (const [roomId, mat] of roomMats) {
      mat.color.set(enabled ? ROOM_WALL_COLORS[roomId].hex : NEUTRAL_WALL);
    }
    applyColumns();
    updateButton();
  }

  if (typeof document !== 'undefined' && document.body) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'variedWallColorsToggle';
    btn.title = 'Toggle per-room varied wall colors';
    btn.style.cssText =
      'position:fixed;top:calc(130px + env(safe-area-inset-top));right:calc(10px + env(safe-area-inset-right));z-index:32;' +
      'padding:6px 11px;border-radius:999px;border:1.5px solid #d9c9a3;color:#fff6e5;font:600 11px/1 system-ui,sans-serif;' +
      'letter-spacing:.02em;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35);touch-action:manipulation;user-select:none';
    btn.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      set(!enabled);
      btn.blur();
    });
    document.body.appendChild(btn);
    updateButton();
  }

  const reg = ensureToggleRegistry();
  if (reg) {
    reg.register({
      name: 'variedWallColors',
      label: 'Varied wall colors',
      group: 'gallery',
      type: 'toggle',
      default: true,
      get: () => enabled,
      set,
    });
  }

  if (typeof window !== 'undefined') {
    window.__wallColors = {
      get: () => enabled,
      set,
      toggle: () => set(!enabled),
      palette: ROOM_WALL_COLORS,
    };
  }

  return { getMat, neutralMat, registerColumns, get: () => enabled, set };
}
