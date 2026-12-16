// #1004 (TJ Dec 15 2026): "The Bounty of Satoshi" art book, closed hardcover at true size (20.8 x 27.2 x 2.3 cm), leaning on a small
// stand on a plinth at the centre of room-10 (Bitcoiners; next to the Bounty of Satoshi room). No plaque (plaques stay on hold).
// Textures come from the book's own cover wrap (public/bounty1004/). Click / tap / E opens it with the same in-world lectern-book interface as the other gallery books (gallery-core books.js):
// the camera moves up to the book, the cover swings open and pages turn in place, Myst-style, at the book's true size.
// The book's own bar has the product link, shown only once that page answers 200, so a dead link can never appear. No lights are added; the printed faces use unlit materials so the cover colours read true.
import * as THREE from 'three';
import { BOUNTY_PAGES, bountyPageFile } from './bountyPages.js'; // the page list (all 79 pages)
export const BOUNTY_ROOM = 'room-10';
export const BOUNTY_LINK = 'https://tjm.art/products/bounty-of-satoshi/';
const CM = 0.01, BW = 20.8 * CM, BH = 27.2 * CM, BT = 2.3 * CM, BOARD = 0.35 * CM, INSET = 0.3 * CM;
const PLINTH = 0.42, PLINTH_H = 1.0, CAP_H = 0.04, TILT = 0.5; // plinth footprint (m), height, cap, lean back (rad)

export function installBounty1004({ game, W, root, low }) {
  const st = window.__bounty1004 = { state: 'init', link: false, linkChecked: false };
  const room = (W.rooms || []).find(r => r.id === BOUNTY_ROOM);
  if (!room || !room.center) { st.state = 'no-room'; return st; }
  const open = new Set(((W.T && W.T.openCourts) || []).map(o => o.id)); if (open.has(room.id)) { st.state = 'open-court'; return st; }
  const [cx, cz] = room.center, yaw = Math.atan2(-cx, -cz), BASE = import.meta.env.BASE_URL + 'bounty1004/';
  const g = new THREE.Group(); g.name = 'bounty1004'; g.position.set(cx, 0, cz); g.rotation.y = yaw; root.add(g);

  const stone = new THREE.MeshStandardMaterial({ color: 0x2c2a2e, roughness: 0.55, metalness: 0.15 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x8a8d92, roughness: 0.35, metalness: 0.8 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.5, metalness: 0.6 });
  const col = new THREE.Mesh(new THREE.BoxGeometry(PLINTH, PLINTH_H, PLINTH), stone); col.position.y = PLINTH_H / 2; col.name = 'bounty1004-plinth'; g.add(col);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(PLINTH + 0.08, CAP_H, PLINTH + 0.08), [rim, rim, metal, rim, rim, rim]); cap.position.y = PLINTH_H + CAP_H / 2; g.add(cap);
  const top = PLINTH_H + CAP_H;

  // small easel stand: a front ledge the book rests on, and a slim back strut
  const stand = new THREE.Group(); stand.name = 'bounty1004-stand'; stand.position.set(0, top, 0); g.add(stand);
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(BW * 0.9, 0.018, 0.045), metal); ledge.position.set(0, 0.009, 0.045); stand.add(ledge);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(BW * 0.9, 0.03, 0.008), metal); lip.position.set(0, 0.03, 0.0675); stand.add(lip);
  { const ys = 0.55 * BH, E = [0.02 + ys * Math.cos(TILT) - BT * Math.sin(TILT), 0.0475 - ys * Math.sin(TILT) - BT * Math.cos(TILT)], S = [0.0, -0.2], dy = E[0] - S[0], dz = E[1] - S[1], L = Math.hypot(dy, dz);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.02, L, 0.008), metal); strut.position.set(0, (E[0] + S[0]) / 2, (E[1] + S[1]) / 2); strut.rotation.x = Math.atan2(dz, dy); stand.add(strut); }
  // book: bottom edge on the ledge, leaning back by TILT; origin at the bottom-front edge centre
  const bookPivot = new THREE.Group(); bookPivot.position.set(0, 0.02, 0.0475); bookPivot.rotation.x = -TILT; stand.add(bookPivot);
  const book = new THREE.Group(); book.name = 'bounty1004-book'; book.position.set(0, BH / 2, -BT / 2); bookPivot.add(book);
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
  const tex = (f, flipX) => { const t = loader.load(BASE + f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = low ? 2 : 8; return t; };
  const mat = (map, c) => { if (map) { const m = new THREE.MeshBasicMaterial({ map }); m.toneMapped = false; m.fog = false; return m; } return new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.02 }); }; // cover art drawn as printed (same as the lectern books)
  const cloud = new THREE.Color(0x2b2118); // dark cloth for board edges
  const frontMat = mat(tex(low ? 'front-low.webp' : 'front.webp')), backMat = mat(tex('back.webp')), spineMat = mat(tex('spine.webp'));
  const edge = mat(null, cloud.getHex());
  const pageTex = (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#efe7d3'; x.fillRect(0, 0, 8, 128); x.fillStyle = 'rgba(120,100,70,.28)'; for (let i = 0; i < 128; i += 3) x.fillRect(0, i, 8, 1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const pages = new THREE.MeshStandardMaterial({ map: pageTex, color: 0xffffff, roughness: 0.9 }), pagesSide = new THREE.MeshStandardMaterial({ color: 0xece3cf, roughness: 0.9 });
  // boards (front +z, back -z)
  const fb = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BOARD), [edge, edge, edge, edge, frontMat, edge]); fb.position.z = BT / 2 - BOARD / 2; book.add(fb);
  const bb = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BOARD), [edge, edge, edge, edge, edge, backMat]); bb.position.z = -BT / 2 + BOARD / 2; book.add(bb);
  // page block, inset on the top, bottom and fore-edge; flush with the spine
  const pw = BW - INSET - 0.004, pt = BT - 2 * BOARD;
  const pb = new THREE.Mesh(new THREE.BoxGeometry(pw, BH - 2 * INSET, pt), [pages, pagesSide, pages, pages, pagesSide, pagesSide]); pb.position.set(BW / 2 - INSET - pw / 2 + 0.0, 0, 0); book.add(pb);
  // spine (left edge as seen from the front)
  const sp = new THREE.Mesh(new THREE.BoxGeometry(BOARD, BH, BT), [edge, spineMat, edge, edge, edge, edge]); sp.position.x = -BW / 2 + BOARD / 2; book.add(sp);
  st.state = 'ready'; st.pos = [+cx.toFixed(2), +cz.toFixed(2)]; st.dims = { w: BW, h: BH, t: BT };

  // solid: nobody walks through the plinth (same collider list as the other props)
  if (game.tags && game.tags.addCollider) game.tags.addCollider({ kind: 'bounty1004', x: cx, z: cz, r: 0.45 });

  // ---- link: only once the page answers 200 (so there is never a dead link)
  const checkLink = async () => { try { let r = await fetch(BOUNTY_LINK, { method: 'HEAD', cache: 'no-store' }); if (r.status === 405) r = await fetch(BOUNTY_LINK, { method: 'GET', cache: 'no-store' }); st.link = r.ok && r.status === 200; st.linkStatus = r.status; } catch (e) { st.link = false; st.linkErr = String(e); } st.linkChecked = true; if (st.link) { const a = document.querySelector('#bookui .bk-link'); if (a && game.books && game.books.state.book === 'bounty') a.hidden = false; } };
  if (/(^|\.)tjm\.art$/.test(location.hostname) || window.__bountyTest) setTimeout(checkLink, 4000); else st.linkSkip = 'other-origin'; // the check is same-origin, so preview hosts never log a CORS error

  // ---- the other books' interface (gallery-core/src/books.js), registered for this plinth
  const PAGE_BASE = import.meta.env.BASE_URL;
  const pageOf = n => PAGE_BASE + bountyPageFile(BOUNTY_PAGES[n - 1]);
  const lean = Math.PI / 2 - TILT; // desk tilt that leans the open book back exactly like the closed one
  const centre = [0.02 + (BH / 2) * Math.cos(TILT) + (-BT / 2) * Math.sin(TILT), 0.0475 + (BH / 2) * Math.sin(-TILT) + (-BT / 2) * Math.cos(TILT)]; // closed book centre in the stand frame (y, z)
  const zc = centre[1] - 0.033 * Math.sin(TILT), yc = top + centre[0] + 0.033 * Math.cos(TILT); // desk origin, one page-plane offset behind the cover
  const closed = [fb, bb, pb, sp];
  const d = { id: 'bounty', room: BOUNTY_ROOM, x: cx, z: cz, yaw, title: 'The Bounty of Satoshi', url: BOUNTY_LINK, linkVisible: () => !!st.link,
    pages: BOUNTY_PAGES.length, aspect: BW / BH, ph: BH, cover: 'bounty1004/front.webp', stand: { pos: [0, yc, zc], tilt: lean,
      onOpen: on => { for (const m of closed) m.visible = !on; } },
    pageUrl: n => pageOf(n), ownsUrl: u => u.includes('bounty1004/pages/') };
  let rec = null;
  const reg = () => { if (rec || !(game.books && game.books.addBook)) return; rec = game.books.addBook(d); st.registered = true;
    // closed, the reading book is hidden; its cover and page block still take clicks (Mesh.raycast ignores visibility), like the lectern books
    rec.hit.length = 0; for (const m of closed) { m.userData.book = rec; rec.hit.push(m); }
    rec.coverPivot.children.forEach(m => { m.userData.book = rec; rec.hit.push(m); }); };
  reg(); if (!rec) { const t = setInterval(() => { reg(); if (rec) clearInterval(t); }, 200); setTimeout(() => clearInterval(t), 20000); }

  const near = () => Math.hypot(game.camera.position.x - cx, game.camera.position.z - cz) < 5;
  const ray = new THREE.Raycaster(), v = new THREE.Vector2();
  const hit = (cxn, cyn) => { v.set(cxn, cyn); ray.setFromCamera(v, game.camera); ray.far = 4.5; return ray.intersectObject(g, true).filter(h => h.object.visible).length > 0; };
  const openBook = () => { reg(); if (!rec || game.books.reading) return; st.opened = (st.opened || 0) + 1; game.books.open(rec); };
  // E / click while pointer-locked / tap are handled by main.js through books.tryOpen (the closed book is in its hit list).
  // A click without pointer lock is not, so handle that one here, the same way.
  let down = null;
  addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; }, true);
  addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 12) { down = null; return; } down = null;
    if (document.pointerLockElement || game.freeze || window.__reading || (e.target.closest && e.target.closest('#bookui,#soundbtn,#homebtn,#hud,button,a'))) return;
    const r = game.renderer && game.renderer.domElement; if (r && e.target !== r) return;
    if (near() && hit(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)) openBook(); }, true);
  st.open = openBook;
  return st;
}
