// Telpas arhitektūra: grīda, sienas (akustiskā līstu siena, logu siena, stikla starpsiena ar durvīm, krāsota siena), griesti ar gaismām.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const T = 0.14; // sienas biezums
function worldUV(geo, axes) { // UV metros, lai tekstūras mērogs nemainās ar telpas izmēru
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2), n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    let u, v; const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (axes) { u = p.getComponent(i, axes[0]); v = p.getComponent(i, axes[1]); }
    else if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
function mesh(geo, mat, { cast = true, receive = true, part } = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; if (part) m.userData.part = part; return m; }
function wallBox(w, h, M, x, y, z, ry = 0) { // w gar sienu, h augstums; pozīcija = sienas iekšējās virsmas centrs
  const g = worldUV(new THREE.BoxGeometry(w, h, T)); g.translate(0, 0, -T / 2); // iekšējā virsma pie z=0
  const m = mesh(g, M); m.position.set(x, y, z); m.rotation.y = ry; return m;
}
function edgeAO(M, len, depth, x, y, z, rx, ry) { const g = new THREE.PlaneGeometry(len, depth); g.translate(0, -depth / 2, 0); g.scale(1, 1, 1); const m = mesh(g, M.edgeAO, { cast: false, receive: false }); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.renderOrder = 2; return m; }

export function buildRoom({ L, W, H, M, opts }) {
  const root = new THREE.Group(), walls = {};
  const mk = (name, normal, center) => { const g = new THREE.Group(); g.name = name; g.userData = { normal, center }; root.add(g); walls[name] = g; return g; };
  const front = mk('front', new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, H / 2, 0));
  const back = mk('back', new THREE.Vector3(1, 0, 0), new THREE.Vector3(L, H / 2, 0));
  const left = mk('left', new THREE.Vector3(0, 0, -1), new THREE.Vector3(L / 2, H / 2, -W / 2));
  const right = mk('right', new THREE.Vector3(0, 0, 1), new THREE.Vector3(L / 2, H / 2, W / 2));
  const ceil = mk('ceiling', new THREE.Vector3(0, 1, 0), new THREE.Vector3(L / 2, H, 0));
  const lights = [];

  // Grīda (+ koridors aiz stikla sienas un zeme aiz logiem)
  const fg = worldUV(new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2)); fg.translate(L / 2, 0, 0);
  root.add(mesh(fg, M.floor, { cast: false, part: 'floor' }));
  const plinth = mesh(new THREE.BoxGeometry(L + 2 * T + 0.1, 0.25, W + 2 * T + 0.1), M.mullion, { cast: false }); plinth.position.set(L / 2, -0.126, 0); root.add(plinth);

  // Priekšējā siena: koka līstes uz filca (akustika), ekrāni tiks piestiprināti tai priekšā
  front.add(wallBox(W + 2 * T, H, M.wall, -0.0, H / 2, 0, Math.PI / 2));
  front.children[0].position.x = 0; front.children[0].rotation.y = Math.PI / 2; // iekšējā virsma x=0, vērsta uz +x
  const felt = mesh(worldUV(new THREE.PlaneGeometry(W, H - 0.1), [2, 1]).rotateY(Math.PI / 2), M.slatBack, { cast: false }); felt.position.set(0.012, H / 2 + 0.03, 0); front.add(felt);
  const sw = 0.045, sp = 0.085, n = Math.floor((W - 0.1) / sp);
  const sg = new RoundedBoxGeometry(0.028, H - 0.12, sw, 2, 0.006); worldUV(sg, [2, 1]);
  const slats = new THREE.InstancedMesh(sg, M.slat, n); slats.castShadow = true; slats.receiveShadow = true;
  const m4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) { m4.makeTranslation(0.03, H / 2 + 0.03, -((n - 1) * sp) / 2 + i * sp); slats.setMatrixAt(i, m4); }
  front.add(slats);
  const sk = mesh(new THREE.BoxGeometry(0.05, 0.06, W), M.mullion, { cast: false }); sk.position.set(0.025, 0.03, 0); front.add(sk);

  // Kreisā siena: grīdas-griestu stiklojums ar skatu uz pilsētu
  const head = 0.28, gl = H - head;
  left.add(wallBox(L + 2 * T, head, M.wall, L / 2, H - head / 2, -W / 2, 0));
  const mullN = Math.max(2, Math.round(L / 1.5));
  for (let i = 0; i <= mullN; i++) { const m = mesh(new THREE.BoxGeometry(0.06, gl, 0.1), M.mullion); m.position.set((L * i) / mullN, gl / 2, -W / 2 - 0.05); left.add(m); }
  for (const y of [0.02, gl - 0.02]) { const m = mesh(new THREE.BoxGeometry(L, 0.05, 0.1), M.mullion); m.position.set(L / 2, y, -W / 2 - 0.05); left.add(m); }
  const lg = mesh(new THREE.PlaneGeometry(L, gl), M.glass, { cast: false, receive: false }); lg.position.set(L / 2, gl / 2, -W / 2 - 0.06); lg.renderOrder = 3; left.add(lg);
  // vieglie aizkari logu galos
  for (const x of [0.35, L - 0.35]) {
    const cg = new THREE.PlaneGeometry(0.6, gl - 0.05, 24, 1); const p = cg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 38) * 0.035); cg.computeVertexNormals();
    const c = mesh(cg, new THREE.MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.95, transparent: true, opacity: 0.82, side: THREE.DoubleSide }), { cast: false }); c.position.set(x, (gl - 0.05) / 2 + 0.03, -W / 2 + 0.1); left.add(c);
  }

  // Aizmugurējā siena: stikla starpsiena ar matētu joslu un stikla durvīm
  const bm = Math.max(2, Math.round(W / 1.2)), doorW = 1.0, doorZ = W / 2 - 0.9;
  for (let i = 0; i <= bm; i++) { const z = -W / 2 + (W * i) / bm; if (Math.abs(z - doorZ) < doorW / 2 + 0.05) continue; const m = mesh(new THREE.BoxGeometry(0.08, H, 0.05), M.mullion); m.position.set(L + 0.04, H / 2, z); back.add(m); }
  for (const z of [doorZ - doorW / 2, doorZ + doorW / 2]) { const m = mesh(new THREE.BoxGeometry(0.08, H, 0.05), M.mullion); m.position.set(L + 0.04, H / 2, z); back.add(m); }
  for (const y of [0.025, H - 0.025, 2.25]) { const m = mesh(new THREE.BoxGeometry(0.08, 0.05, W), M.mullion); m.position.set(L + 0.04, y, 0); back.add(m); }
  const bg = mesh(new THREE.PlaneGeometry(W, H).rotateY(Math.PI / 2), M.glass, { cast: false, receive: false }); bg.position.set(L + 0.04, H / 2, 0); bg.renderOrder = 3; back.add(bg);
  const fr = mesh(new THREE.PlaneGeometry(W, 0.3).rotateY(Math.PI / 2), M.frosted, { cast: false, receive: false }); fr.position.set(L + 0.035, 1.25, 0); fr.renderOrder = 4; back.add(fr);
  const handle = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 12), new THREE.MeshStandardMaterial({ color: '#d5d5d5', metalness: 1, roughness: 0.2 })); handle.position.set(L - 0.02, 1.05, doorZ - doorW / 2 + 0.12); back.add(handle);
  back.userData.door = { x: L, z: doorZ, w: doorW };

  // Labā siena: krāsota, ar akustiskajiem filca paneļiem
  right.add(wallBox(L + 2 * T, H, M.wall, L / 2, H / 2, W / 2, Math.PI));
  const rsk = mesh(new THREE.BoxGeometry(L, 0.06, 0.012), M.mullion, { cast: false }); rsk.position.set(L / 2, 0.03, W / 2 - 0.006); right.add(rsk);
  if (opts.acoustic) {
    const pn = Math.max(1, Math.floor((L - 1.2) / 1.6)), pw = Math.min(1.3, (L - 1.2) / pn - 0.25);
    for (let i = 0; i < pn; i++) { const g = new RoundedBoxGeometry(pw, 1.2, 0.05, 3, 0.02); worldUV(g, [0, 1]); const m = mesh(g, M.felt, { part: 'acoustic' }); m.position.set(0.6 + (i + 0.5) * ((L - 1.2) / pn), 1.55, W / 2 - 0.03); right.add(m); }
  }

  // Griesti ar lineārajām LED gaismām un iebūvētajiem gaismekļiem
  const cg = worldUV(new THREE.PlaneGeometry(L + 2 * T, W + 2 * T).rotateX(Math.PI / 2)); cg.translate(L / 2, H, 0);
  void cg; // griesti netiek zīmēti: redzamas tikai griestu iekārtas (mikrofoni, skaļruņi)
  // Lineārās gaismas virs darba zonas (precīzi novietos app.js pēc galda), šeit tikai metode
  ceil.userData.addStrip = (x0, x1, z, rect) => {
    const len = Math.max(0.6, x1 - x0); // tikai gaisma, bez redzama gaismekļa
    if (rect) { const l = new THREE.RectAreaLight(rect.color, rect.intensity, len, 0.07); l.position.set((x0 + x1) / 2, H - 0.41, z); l.lookAt((x0 + x1) / 2, 0, z); root.add(l); lights.push(l); }
  };

  // Stūru ēnojums (ambient occlusion imitācija) grīdā pie sienām
  const floorAO = (len, depth, x, z, ry, parent) => { const g = new THREE.Group(); const p = edgeAO(M, len, depth, 0, 0, 0, 0, 0); p.rotation.set(-Math.PI / 2, 0, 0); g.add(p); g.position.set(x, 0.003, z); g.rotation.y = ry; parent.add(g); };
  floorAO(L, 0.5, L / 2, W / 2, Math.PI, right);
  floorAO(W, 0.5, 0, 0, Math.PI / 2, front);

  return { root, walls, lights };
}
