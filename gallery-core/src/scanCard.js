// #908 Buy Scanner info card: click or tap SCAN to read a book-approved
// story (or title + details). Right-click / two-finger / ctrl-click buys
// through the existing buy flow. Touch cards have Buy and Close buttons.
// #152 is not touched. Plaques stay on hold.

const STORIES_URL = 'assets/stories908.json';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
}[c]));

const STYLE = `#scan908{position:fixed;z-index:46;right:16px;top:64px;width:min(420px,38vw);max-height:calc(100vh - 190px);overflow:auto;padding:14px 16px 12px;border-radius:14px;background:#0d1620ee;border:1px solid #ff5a4a88;color:#eaf6ff;font:14px/1.5 system-ui,sans-serif;box-shadow:0 8px 30px #0008}#scan908[hidden]{display:none}#scan908 .k{font:700 11px system-ui,sans-serif;letter-spacing:.08em;color:#ff8a7a;margin-bottom:4px}#scan908 h3{margin:0 0 4px;font:700 18px Georgia,serif;color:#fff}#scan908 .d{font-size:12.5px;opacity:.8;margin-bottom:8px}#scan908 .s p{margin:0 0 8px}#scan908 .f{display:flex;gap:10px;margin-top:6px;font-size:12px;opacity:.85}#scan908 button{flex:1;padding:11px;border-radius:10px;border:1px solid #fff6;font:700 15px system-ui,sans-serif;color:#fff;background:#26475f}#scan908 button.go{background:#2f7d4f;border-color:#bdf5cf}@media (pointer:coarse){#scan908{left:10px;right:10px;width:auto;top:170px;max-height:44vh}}@media (pointer:coarse) and (orientation:landscape){#scan908{top:12px;left:auto;width:min(440px,52vw);max-height:calc(100vh - 110px)}}`;

export function createScanCard(deps) {
  const { camera, controls, getWeapon, aimHit, hitTargets, buy, buyPrint, say, scanBeep, setRecoil } = deps;
  const shop = () => deps.shopScan;
  let root = null, open = null, stories = null;
  fetch(STORIES_URL).then(r => r.ok ? r.json() : {}).then(j => { stories = j; if (open) render(); }).catch(() => { stories = {}; });

  const isTouch = () => matchMedia('(pointer:coarse)').matches;

  function ensure() {
    if (root) return root;
    const st = document.createElement('style');
    st.textContent = STYLE;
    document.head.appendChild(st);
    root = document.createElement('div');
    root.id = 'scan908';
    root.hidden = true;
    document.body.appendChild(root);
    ['mousedown', 'touchstart', 'touchend', 'touchmove', 'wheel'].forEach(ev =>
      root.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const o = open;
      close();
      if (b.dataset.a === 'buy' && o && o.buy) {
        if (setRecoil) setRecoil(0.28);
        o.buy();
      }
    });
    addEventListener('wheel', e => {
      if (open && root && !root.hidden) {
        root.scrollTop += e.deltaY;
        e.stopImmediatePropagation();
      }
    }, { capture: true });
    setInterval(() => {
      if (!open) return;
      if (getWeapon() !== 1 || window.__reading || camera.position.distanceTo(open.at) > 3) close();
    }, 300);
    controls.addEventListener('unlock', () => { if (open && !isTouch()) close(); });
    return root;
  }

  function render() {
    const o = open, d = o.d, s = (stories || {})[d.id];
    const buyable = !!o.entry || d.status === 'available';
    const det = [];
    if (d.caption) det.push(d.caption);
    else if (d.medium) det.push(d.medium);
    if (o.entry) det.push('Print, ' + o.entry.size + ', ' + o.entry.frame + ' frame');
    else det.push(d.status === 'sold' ? 'Sold' : d.status === 'available' ? 'Original available' : 'Original not for sale');
    const kicker = s ? "FROM TJ'S BOOK <i>IN THE CHANGING LIGHT</i>" : 'PAINTING DETAILS';
    const story = s ? `<div class="s">${s.p.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : '';
    const foot = isTouch()
      ? (buyable ? '<button type="button" data-a="buy" class="go">Buy</button>' : '') + '<button type="button" data-a="x">Close</button>'
      : `<span>${buyable ? 'Right-click (or two-finger click) to buy · ' : ''}E: product page · click again to close</span>`;
    root.innerHTML = `<div class="k">${kicker}</div><h3>${esc(d.title)}</h3><div class="d">${esc(det.join(' · '))}</div>${story}<div class="f">${foot}</div>`;
    root.hidden = false;
    root.scrollTop = 0;
    window.__scan908 = { id: d.id, story: !!s, buyable, print: !!o.entry };
  }

  function show(o) {
    ensure();
    o.at = camera.position.clone();
    open = o;
    render();
  }

  function close() {
    open = null;
    if (root) root.hidden = true;
    window.__scan908 = null;
  }

  function info() {
    ensure();
    const pr = shop() && shop().printAt && shop().printAt(hitTargets());
    if (pr) {
      if (scanBeep) scanBeep(true);
      return show({ d: pr.p.data, entry: pr.entry, buy: () => buyPrint(pr) });
    }
    const h = aimHit();
    if (!h) {
      close();
      if (scanBeep) scanBeep(false);
      return say('AIM AT A PAINTING');
    }
    const p = h.object.userData.p;
    if (open && open.d === p.data && !open.entry) return close();
    if (scanBeep) scanBeep(true);
    show({ d: p.data, buy: () => buy(h) });
  }

  function buyNow() {
    if (!controls.isLocked || window.__reading) return;
    if (setRecoil) setRecoil(0.28);
    close();
    buy();
  }

  const api = { info, buy: buyNow, close, get open() { return !!open; } };
  window.__scan908api = api;
  return api;
}
