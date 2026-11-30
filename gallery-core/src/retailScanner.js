// #908 procedural retail barcode scanner viewmodel (flared head, red window,
// green LED, angled grip, yellow trigger, coiled cord, red fan beam).
// Body uses unlit dark charcoal so the warm view-model lights do not turn it tan.
// The fan beam uses red vertex colours; drawWeapon must keep the material red
// (userData.beamKeepRed) and only pulse opacity. No new lights, no shadow changes.
export function buildRetailScanner(THREE, group) {
  const box = (w, h, d, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    (parent || group).add(m);
    return m;
  };
  const body = new THREE.MeshBasicMaterial({ color: 0x2a2d33 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x17191c });
  const lip = new THREE.MeshBasicMaterial({ color: 0x3a3e45 });
  const red = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
  const led = new THREE.MeshBasicMaterial({ color: 0x3aff7a });
  const yellow = new THREE.MeshBasicMaterial({ color: 0xf2c230 });

  box(0.064, 0.056, 0.1, body, 0, 0, -0.03, group);
  const head = new THREE.Group();
  head.position.set(0, 0.014, -0.11);
  head.rotation.x = 0.1;
  group.add(head);
  box(0.18, 0.086, 0.078, body, 0, 0, 0, head);
  box(0.20, 0.098, 0.018, lip, 0, 0, -0.048, head);
  box(0.168, 0.09, 0.014, dark, 0, 0, -0.04, head);
  box(0.14, 0.007, 0.016, red, 0, 0.048, -0.036, head);
  box(0.018, 0.006, 0.018, led, 0.045, 0.042, 0.02, head);
  const windowMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.064), red);
  windowMesh.position.set(0, 0, -0.052);
  windowMesh.rotation.y = Math.PI;
  head.add(windowMesh);

  const grip = new THREE.Group();
  grip.position.set(0, -0.025, 0.035);
  grip.rotation.x = -0.36;
  group.add(grip);
  box(0.052, 0.17, 0.06, body, 0, -0.085, 0, grip);
  box(0.056, 0.12, 0.02, dark, 0, -0.09, 0.027, grip);
  box(0.03, 0.046, 0.016, yellow, 0, -0.022, -0.034, grip);
  box(0.058, 0.02, 0.066, dark, 0, -0.176, 0, grip);
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0035, 4, 10), dark);
    c.position.set(0, -0.196 - i * 0.011, 0.004);
    c.rotation.x = Math.PI / 2;
    grip.add(c);
  }

  const geo = new THREE.PlaneGeometry(1, 1);
  const pos = geo.attributes.position;
  pos.setXYZ(0, -0.05, 0, 0);
  pos.setXYZ(1, 0.05, 0, 0);
  pos.setXYZ(2, -0.48, 0, -6);
  pos.setXYZ(3, 0.48, 0, -6);
  const col = pos.clone();
  for (let i = 0; i < 4; i++) {
    const f = i < 2 ? 1 : 0.12;
    col.setXYZ(i, 1 * f, 0.14 * f, 0.08 * f);
  }
  geo.setAttribute('color', col);
  geo.computeBoundingSphere();
  const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color: 0xff2010,
    vertexColors: true,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  beam.position.set(0, 0.014, -0.16);
  group.add(beam);
  group.userData.beam = beam;
  group.userData.beamKeepRed = true;
}
