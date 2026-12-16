// Page-turning viewer for The Bounty of Satoshi book on the room-10 plinth (a 2D DOM overlay, no 3D cost).
// Desktop: two-page spreads (the first page, the front cover, stands alone on the right). Mobile / narrow: one page at a time.
// Prev / next arrows, keyboard arrows (plus PageUp / PageDown), swipe, page counter, Close button and Esc. Opening releases pointer
// lock and sets window.__reading so the game pauses its clicks and the pause panel stays away; closing clears it and returns to the game.
// Pages lazy-load: only the current view and the views next to it are fetched, and images further away are dropped.
import { BOUNTY_PAGES, bountyPageFile } from './bountyPages.js';

const CSS = `#bv1004{position:fixed;inset:0;z-index:2147483000;display:none;flex-direction:column;background:rgba(8,6,5,.94);color:#f3e9d2;font:500 15px/1.3 system-ui,sans-serif;touch-action:none;overscroll-behavior:contain}
#bv1004.on{display:flex}
#bv1004 .bv-top{display:flex;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top)) 12px 6px;flex:0 0 auto}
#bv1004 .bv-title{font:600 16px/1.2 Georgia,serif;letter-spacing:.5px;flex:1 1 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bv1004 a.bv-link{color:#1a120a;background:#e8c878;border-radius:14px;padding:6px 12px;text-decoration:none;font-weight:600;white-space:nowrap}
#bv1004 button{font:600 15px/1 system-ui,sans-serif;color:#f3e9d2;background:rgba(255,255,255,.08);border:1px solid rgba(243,233,210,.45);border-radius:18px;cursor:pointer}
#bv1004 .bv-close{padding:8px 14px}
#bv1004 .bv-stage{position:relative;flex:1 1 auto;display:flex;align-items:center;justify-content:center;min-height:0;padding:4px 64px;perspective:2400px}
#bv1004 .bv-book{display:flex;align-items:center;justify-content:center;height:100%;max-width:100%;transform-style:preserve-3d}
#bv1004 .bv-slot{position:relative;height:100%;aspect-ratio:905/1206;max-width:50%;background:#f6f1e6;box-shadow:0 10px 40px rgba(0,0,0,.6);overflow:hidden}
#bv1004 .bv-slot.blank{background:transparent;box-shadow:none}
#bv1004 img{-webkit-user-drag:none;user-select:none}#bv1004 .bv-slot img{display:block;width:100%;height:100%;object-fit:contain}
#bv1004 .bv-slot.l{border-radius:6px 0 0 6px;box-shadow:inset -18px 0 22px -18px rgba(0,0,0,.45),0 10px 40px rgba(0,0,0,.6)}
#bv1004 .bv-slot.r{border-radius:0 6px 6px 0;box-shadow:inset 18px 0 22px -18px rgba(0,0,0,.45),0 10px 40px rgba(0,0,0,.6)}
#bv1004.single .bv-slot{max-width:100%;border-radius:6px;height:auto;max-height:100%;aspect-ratio:auto;background:none;box-shadow:none}#bv1004.single .bv-slot img{width:auto;height:auto;max-width:calc(100vw - 16px);max-height:calc(100dvh - 120px);border-radius:6px}
#bv1004 .bv-leaf{position:absolute;top:0;bottom:0;width:50%;pointer-events:none;background:#f6f1e6;box-shadow:0 0 30px rgba(0,0,0,.5);transition:transform .38s ease-in-out;z-index:3}
#bv1004 .bv-leaf img{width:100%;height:100%;object-fit:contain}
#bv1004 .bv-leaf.fwd{right:0;transform-origin:left center}
#bv1004 .bv-leaf.back{left:0;transform-origin:right center}
#bv1004 .bv-leaf.fwd.go{transform:rotateY(-180deg)}
#bv1004 .bv-leaf.back.go{transform:rotateY(180deg)}
#bv1004 .bv-nav{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:72px;font-size:34px;z-index:4}
#bv1004 .bv-prev{left:8px}#bv1004 .bv-next{right:8px}
#bv1004 button:disabled{opacity:.3;cursor:default}
#bv1004 .bv-bot{flex:0 0 auto;text-align:center;padding:6px 12px calc(8px + env(safe-area-inset-bottom));opacity:.9}
@media (max-width:700px){#bv1004 .bv-title{display:none}#bv1004 .bv-top{justify-content:flex-end}#bv1004 .bv-stage{padding:4px 8px 4px}#bv1004 .bv-nav{top:auto;bottom:6px;transform:none;width:56px;height:44px;font-size:26px;background:rgba(8,6,5,.7)}#bv1004 .bv-leaf{display:none}}
@media (prefers-reduced-motion:reduce){#bv1004 .bv-leaf{transition:none}}`;

export function createBountyViewer({ game, linkState, linkUrl }) {
  const PAGES = BOUNTY_PAGES.slice(), N = PAGES.length, BASE = import.meta.env.BASE_URL;
  const st = window.__bountyViewer = { open: false, view: 0, views: 0, single: false, pages: PAGES.slice(), loaded: [], opened: 0 };
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = document.createElement('div'); el.id = 'bv1004'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'The Bounty of Satoshi, art book');
  el.innerHTML = '<div class="bv-top"><span class="bv-title">The Bounty of Satoshi</span><a class="bv-link" target="_blank" rel="noopener" hidden>View the book page on tjm.art</a><button type="button" class="bv-close" aria-label="Close book">Close</button></div>' +
    '<div class="bv-stage"><button type="button" class="bv-nav bv-prev" aria-label="Previous page">\u2039</button><div class="bv-book"><div class="bv-slot l"></div><div class="bv-slot r"></div></div><button type="button" class="bv-nav bv-next" aria-label="Next page">\u203a</button></div>' +
    '<div class="bv-bot bv-count" aria-live="polite"></div>';
  document.body.appendChild(el);
  const q = s => el.querySelector(s), stage = q('.bv-stage'), book = q('.bv-book'), slotL = q('.bv-slot.l'), slotR = q('.bv-slot.r');
  const prevB = q('.bv-prev'), nextB = q('.bv-next'), closeB = q('.bv-close'), link = q('.bv-link'), count = q('.bv-count');
  link.href = linkUrl;
  el.addEventListener('dragstart', e => e.preventDefault());
  ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation(), { passive: true }));

  const coarse = () => matchMedia('(pointer:coarse)').matches;
  const single = () => coarse() || innerWidth < 760 || innerHeight > innerWidth * 1.15;
  // views: single -> one page each; spread -> [cover alone], then pairs
  const views = () => { if (single()) return PAGES.map((_, i) => [i]); const v = [[0]]; for (let i = 1; i < N; i += 2) v.push(i + 1 < N ? [i, i + 1] : [i]); return v; };
  let V = views(), cur = 0, pageIdx = 0, wasLocked = false;
  const cache = new Map(); // idx -> HTMLImageElement
  const url = i => BASE + bountyPageFile(PAGES[i]);
  function img(i) { let im = cache.get(i); if (!im) { im = new Image(); im.decoding = 'async'; im.alt = 'The Bounty of Satoshi, book page ' + PAGES[i]; im.src = url(i); cache.set(i, im); } return im; }
  function keepNear() { const want = new Set(); for (let k = cur - 1; k <= cur + 1; k++) if (V[k]) V[k].forEach(i => want.add(i));
    if (!single()) for (let k = cur - 2; k <= cur + 2; k++) if (V[k]) V[k].forEach(i => want.add(i));
    want.forEach(i => img(i));
    for (const [i, im] of cache) if (!want.has(i)) { im.removeAttribute('src'); cache.delete(i); }
    st.loaded = [...cache.keys()].map(i => PAGES[i]).sort((a, b) => a - b); }
  function put(slot, i, side) { slot.className = 'bv-slot ' + side; slot.innerHTML = ''; if (i == null) { slot.classList.add('blank'); return; } slot.appendChild(img(i)); }
  function render() {
    const v = V[cur], s = single(); el.classList.toggle('single', s);
    if (s) { slotL.style.display = 'none'; put(slotR, v[0], 'r'); }
    else { slotL.style.display = ''; if (v.length === 2) { put(slotL, v[0], 'l'); put(slotR, v[1], 'r'); } else if (cur === 0) { put(slotL, null, 'l'); put(slotR, v[0], 'r'); } else { put(slotL, v[0], 'l'); put(slotR, null, 'r'); } }
    const nums = v.map(i => i + 1);
    count.textContent = (nums.length === 2 ? 'Pages ' + nums[0] + '\u2013' + nums[1] : 'Page ' + nums[0]) + ' of ' + N;
    prevB.disabled = cur === 0; nextB.disabled = cur >= V.length - 1;
    link.hidden = !(linkState && linkState());
    pageIdx = v[0]; st.view = cur; st.views = V.length; st.single = s; st.shown = v.map(i => PAGES[i]);
    keepNear();
  }
  let flipping = false;
  function go(dir) { const n = cur + dir; if (n < 0 || n >= V.length || flipping) return;
    const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
    if (single() || reduce) { cur = n; render(); return; }
    // CSS page flip: a leaf turns over the side being left, then the new spread is shown
    const leaf = document.createElement('div'); leaf.className = 'bv-leaf ' + (dir > 0 ? 'fwd' : 'back');
    const from = V[cur], to = V[n]; const face = dir > 0 ? from[from.length - 1] : from[0];
    if (face != null && cache.get(face)) { const im = new Image(); im.src = cache.get(face).src; leaf.appendChild(im); }
    book.appendChild(leaf); flipping = true;
    requestAnimationFrame(() => requestAnimationFrame(() => leaf.classList.add('go')));
    setTimeout(() => { cur = n; render(); leaf.remove(); flipping = false; }, 400);
  }
  document.addEventListener('pointerlockchange', () => { if (st.open && document.pointerLockElement) { wasLocked = true; try { document.exitPointerLock(); } catch (e) {} } });
  setInterval(() => { if (st.open && !window.__reading) { window.__reading = true; st.readingResets = (st.readingResets || 0) + 1; } if (st.open) document.body.classList.add('reading'); }, 200); // other modules may clear the shared flag; keep the game paused while the book is open
  function onResize() { if (!st.open) return; const p = pageIdx; V = views(); cur = Math.max(0, V.findIndex(v => v.includes(p))); render(); }
  addEventListener('resize', onResize);

  function open() { if (st.open) return; st.open = true; st.opened++;
    wasLocked = !!document.pointerLockElement; const se = document.getElementById('start'); startWas = se ? getComputedStyle(se).display : 'none';
    window.__reading = true; document.body.classList.add('reading');
    if (wasLocked) { try { document.exitPointerLock(); } catch (e) {} }
    V = views(); cur = 0; pageIdx = 0; render(); el.classList.add('on');
    setTimeout(() => { try { closeB.focus({ preventScroll: true }); } catch (e) {} }, 0);
  }
  function close(why) { if (!st.open) return; st.open = false; st.closed = why;
    el.classList.remove('on'); book.querySelectorAll('.bv-leaf').forEach(l => l.remove()); flipping = false;
    for (const [, im] of cache) im.removeAttribute('src'); cache.clear(); st.loaded = [];
    slotL.innerHTML = ''; slotR.innerHTML = '';
    document.body.classList.remove('reading');
    setTimeout(() => { window.__reading = false; }, 0);
    const se = document.getElementById('start'); if (se && startWas === 'none') se.style.display = 'none'; // never leave the player on the start screen
    if (wasLocked && !coarse()) { try { const p = document.body.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  }
  st.api = { open, close: () => close('api'), next: () => go(1), prev: () => go(-1) };
  closeB.addEventListener('click', () => close('button'));
  prevB.addEventListener('click', () => go(-1));
  nextB.addEventListener('click', () => go(1));
  addEventListener('keydown', e => { if (!st.open) return;
    if (e.key === 'Escape') { st.escAt = performance.now(); close('esc'); }
    else if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1);
    else if (e.key === 'Tab') { return; }
    e.stopPropagation(); if (e.key !== 'Tab') e.preventDefault(); }, true);
  let ts = null, startWas = 'none';
  el.addEventListener('pointerdown', e => { ts = e.target.closest && e.target.closest('button,a') ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
  addEventListener('pointerup', e => { if (!st.open || !ts) return; const dx = e.clientX - ts.x, dy = e.clientY - ts.y; ts = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1); }, { passive: true, capture: true });
  return { open, close, isOpen: () => st.open };
}
