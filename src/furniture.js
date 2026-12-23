// Mēbeļu modeļi: krēsli (3 veidi), galdi (8 izkārtojumiem), skapītis, augs, katedra.
// Visas mēbeles veidotas no gludām, noapaļotām formām; nekas nav "kaste ar kājām".
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ni = (g) => (g.index ? g.toNonIndexed() : g);
function merge(list) { const g = mergeGeometries(list.map((x) => { const n = ni(x); if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); return n; }), false); g.computeBoundingSphere(); return g; }
function rbox(x, y, z, r = 0.01, seg = 2) { return new RoundedBoxGeometry(x, y, z, seg, Math.min(r, x / 2 - 1e-4, y / 2 - 1e-4, z / 2 - 1e-4)); }
function cyl(r1, r2, h, seg = 20) { return new THREE.CylinderGeometry(r1, r2, h, seg); }
function at(g, x, y, z, rx = 0, ry = 0, rz = 0) { const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)); g.applyMatrix4(m); return g; }

/* Polsterējums: plāksne ar noapaļotiem stūriem, mīkstām malām, izliekumu un "spilvena" efektu.
   Biezums pa x, augstums pa y, platums pa z. */
export function cushion(w, h, d, { r = 0.06, puff = 0.35, bend = 0, sy = 14, sz = 18 } = {}) {
  const g = new THREE.BoxGeometry(d, h, w, 2, sy, sz), p = g.attributes.position;
  const hy = h / 2, hz = w / 2;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // noapaļoti stūri y-z plaknē
    const cy = hy - r, cz = hz - r, ay = Math.abs(y), az = Math.abs(z);
    if (ay > cy && az > cz) { const dy = ay - cy, dz = az - cz, L = Math.hypot(dy, dz); if (L > r) { y = Math.sign(y) * (cy + dy / L * r); z = Math.sign(z) * (cz + dz / L * r); } }
    const ny = y / hy, nz = z / hz, edge = Math.max(Math.abs(ny), Math.abs(nz));
    const soft = Math.sqrt(Math.max(0, 1 - Math.pow(edge, 8))) * 0.75 + 0.25; // malas plānākas, mīkstas
    x *= soft * (1 + puff * (1 - ny * ny) * (1 - nz * nz));
    if (bend) { const a = z / bend, R = bend; const nx = R - (R - x) * Math.cos(a); z = (R - x) * Math.sin(a); x = nx; }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}
function tube(points, r, seg = 24) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, r, 10, false); }

function starBase(slots, { r = 0.33, y = 0.085, legW = 0.045 } = {}) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const leg = rbox(r - 0.02, 0.03, legW, 0.012); at(leg, (r - 0.02) / 2 + 0.03, 0, 0, 0, 0, -0.12); at(leg, 0, y, 0, 0, a, 0); slots.frame.push(leg);
    const c = cyl(0.026, 0.026, 0.026, 16); at(c, 0, 0, 0, Math.PI / 2, 0, 0); at(c, r, 0.026, 0); at(c, 0, 0, 0, 0, a, 0); slots.caster.push(c);
    const st = cyl(0.012, 0.012, 0.04, 8); at(st, r, 0.05, 0); at(st, 0, 0, 0, 0, a, 0); slots.caster.push(st);
  }
  slots.frame.push(at(cyl(0.05, 0.055, 0.06, 20), 0, 0.1, 0));
}

// Krēslu modeļi. Priekšpuse = +x. Atgriež {slots: {uph, shell, frame, caster}} sapludinātas ģeometrijas.
export function chairModel(kind) {
  const s = { uph: [], shell: [], frame: [], caster: [] };
  if (kind === 'stack') {
    s.uph.push(at(cushion(0.46, 0.44, 0.045, { r: 0.07, puff: 0.25 }), 0.01, 0.46, 0, 0, 0, Math.PI / 2));
    s.uph.push(at(cushion(0.44, 0.3, 0.035, { r: 0.08, puff: 0.2, bend: 0.55 }), -0.22, 0.76, 0, 0, 0, 0.14));
    for (const [x, z] of [[0.19, 0.19], [0.19, -0.19], [-0.19, 0.19], [-0.19, -0.19]]) s.frame.push(tube([V(x * 1.1, 0.0, z * 1.08), V(x, 0.43, z)], 0.011, 4));
    for (const z of [0.18, -0.18]) s.frame.push(tube([V(-0.2, 0.43, z), V(-0.215, 0.6, z), V(-0.24, 0.74, z)], 0.011, 8));
    s.frame.push(tube([V(0.2, 0.43, 0.19), V(0.2, 0.43, -0.19)], 0.01, 4), tube([V(-0.2, 0.43, 0.19), V(-0.2, 0.43, -0.19)], 0.01, 4));
    for (const [x, z] of [[0.21, 0.205], [0.21, -0.205], [-0.21, 0.205], [-0.21, -0.205]]) s.caster.push(at(cyl(0.014, 0.014, 0.01, 10), x, 0.005, z));
  } else if (kind === 'exec') {
    s.uph.push(at(cushion(0.54, 0.52, 0.1, { r: 0.08, puff: 0.45 }), 0.02, 0.48, 0, 0, 0, Math.PI / 2));
    s.uph.push(at(cushion(0.52, 0.78, 0.09, { r: 0.12, puff: 0.5, bend: 0.75, sy: 18 }), -0.27, 0.98, 0, 0, 0, 0.16));
    s.shell.push(at(rbox(0.5, 0.03, 0.5, 0.012), 0.01, 0.42, 0));
    s.shell.push(at(rbox(0.05, 0.62, 0.46, 0.02), -0.33, 0.96, 0, 0, 0, 0.16));
    for (const z of [0.29, -0.29]) {
      s.frame.push(tube([V(0.2, 0.44, z * 0.93), V(0.22, 0.6, z), V(0.12, 0.67, z), V(-0.12, 0.67, z), V(-0.2, 0.6, z * 0.97), V(-0.18, 0.45, z * 0.93)], 0.014, 40));
      s.shell.push(at(rbox(0.25, 0.03, 0.07, 0.014), 0.0, 0.685, z));
    }
    s.frame.push(at(cyl(0.022, 0.022, 0.24, 16), 0, 0.3, 0)); s.shell.push(at(cyl(0.032, 0.034, 0.12, 18), 0, 0.2, 0));
    starBase(s, { r: 0.35 });
  } else {
    s.uph.push(at(cushion(0.5, 0.48, 0.075, { r: 0.07, puff: 0.35 }), 0.02, 0.47, 0, 0, 0, Math.PI / 2));
    s.uph.push(at(cushion(0.47, 0.54, 0.055, { r: 0.1, puff: 0.3, bend: 0.7 }), -0.25, 0.82, 0, 0, 0, 0.17));
    s.shell.push(at(rbox(0.44, 0.025, 0.44, 0.01), 0.01, 0.425, 0));
    s.shell.push(tube([V(-0.18, 0.43, 0), V(-0.27, 0.48, 0), V(-0.3, 0.62, 0)], 0.022, 10));
    for (const z of [0.262, -0.262]) {
      s.shell.push(at(rbox(0.04, 0.22, 0.03, 0.012), -0.04, 0.53, z, 0, 0, 0.08));
      s.shell.push(at(rbox(0.26, 0.028, 0.075, 0.013), 0.0, 0.652, z));
    }
    s.frame.push(at(cyl(0.022, 0.022, 0.22, 16), 0, 0.3, 0)); s.shell.push(at(cyl(0.03, 0.033, 0.13, 18), 0, 0.19, 0));
    starBase(s);
  }
  const out = {}; for (const k in s) if (s[k].length) out[k] = merge(s[k]); return out;
}

/* ---------- galdi ---------- */
import { roundedRect, ovalShape, boatShape, tableShapes } from './shapes.js';
export const TABLE_H = 0.74;
function topFromShape(shape, th) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: th - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 48 });
  g.rotateX(Math.PI / 2); g.translate(0, TABLE_H - 0.004, 0); return g; // virsma TABLE_H augstumā, biezums uz leju
}
function sledLegs(list, len, dep, inset = 0.12) {
  for (const sx of [-1, 1]) {
    const x = sx * (len / 2 - inset);
    for (const sz of [-1, 1]) list.push(at(rbox(0.045, TABLE_H - 0.03, 0.045, 0.008), x, (TABLE_H - 0.03) / 2, sz * (dep / 2 - 0.09)));
    list.push(at(rbox(0.05, 0.03, dep - 0.12, 0.01), x, 0.015, 0));
    list.push(at(rbox(0.05, 0.04, dep - 0.16, 0.01), x, TABLE_H - 0.06, 0));
  }
}

/* spec: {kind, x, z, len, dep, rot}. Atgriež { geo: {top, metal, wood, dark}, shadow: [{x,z,sx,sz,rot}] } */
export function tableGeometry(spec) {
  const { kind, len, dep } = spec, th = kind === 'board' ? 0.055 : kind === 'desk' ? 0.03 : 0.04;
  const top = [], metal = [], wood = [], dark = [];
  const shape = kind === 'round' ? tableShapes.round(len) : kind === 'oval' ? ovalShape(len, dep) : kind === 'boat' ? boatShape(len, dep) : roundedRect(len, dep, kind === 'board' ? 0.03 : kind === 'desk' ? 0.015 : 0.025);
  top.push(topFromShape(shape, th));
  if (kind === 'oval' || kind === 'boat' || kind === 'round') {
    const n = len > 2.6 ? 2 : 1;
    for (let i = 0; i < n; i++) { const x = n === 1 ? 0 : (i ? 1 : -1) * len * 0.26;
      metal.push(at(cyl(0.07, 0.085, TABLE_H - 0.02, 28), x, (TABLE_H - 0.02) / 2, 0));
      const plate = cyl(0.34, 0.36, 0.018, 40); plate.scale(1.2, 1, Math.min(1, dep / 1.2)); metal.push(at(plate, x, 0.009, 0)); }
  } else if (kind === 'board') {
    const n = Math.max(2, Math.round(len / 2.4));
    for (let i = 0; i < n; i++) { const x = -len / 2 + len * (i + 0.5) / n;
      wood.push(at(rbox(0.55, TABLE_H - th - 0.05, dep * 0.42, 0.01), x, (TABLE_H - th - 0.05) / 2 + 0.05, 0));
      metal.push(at(rbox(0.5, 0.05, dep * 0.38, 0.005), x, 0.025, 0)); }
    const k = Math.max(1, Math.floor(len / 1.6)); // iebūvētie pieslēgumu moduļi galda vidū
    for (let i = 0; i < k; i++) dark.push(at(rbox(0.26, 0.006, 0.1, 0.01), -len / 2 + len * (i + 0.5) / k, TABLE_H + 0.002, 0));
  } else if (kind === 'desk') {
    sledLegs(metal, len, dep, 0.06);
    metal.push(at(rbox(len - 0.16, 0.28, 0.015, 0.005), 0, TABLE_H - 0.2, -dep / 2 + 0.04)); // priekšējais panelis
  } else {
    sledLegs(metal, len, dep);
    if (len > 1.2) dark.push(at(rbox(0.22, 0.006, 0.09, 0.01), 0, TABLE_H + 0.002, 0));
  }
  const geo = {}; for (const [k, l] of Object.entries({ top, metal, wood, dark })) if (l.length) geo[k] = merge(l);
  return geo;
}

export function credenza(len) {
  const h = 0.62, d = 0.45, body = [], top = [], metal = [], dark = [];
  body.push(at(rbox(d, h - 0.08, len, 0.008), 0, 0.08 + (h - 0.08) / 2, 0));
  top.push(at(rbox(d + 0.02, 0.025, len + 0.02, 0.006), 0, h + 0.0125, 0));
  const n = Math.max(2, Math.round(len / 0.6)); for (let i = 1; i < n; i++) dark.push(at(new THREE.BoxGeometry(0.004, h - 0.12, 0.004), d / 2 + 0.001, 0.08 + (h - 0.08) / 2, -len / 2 + (len * i) / n));
  for (const z of [-len / 2 + 0.08, len / 2 - 0.08]) for (const x of [-d / 2 + 0.06, d / 2 - 0.06]) metal.push(at(cyl(0.012, 0.01, 0.08, 10), x, 0.04, z));
  return { credenza: merge(body), top: merge(top), metal: merge(metal), dark: merge(dark) };
}

export function plant(seed = 1) {
  let s = seed; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const potPts = [V(0, 0, 0), V(0.17, 0, 0), V(0.2, 0.05, 0), V(0.21, 0.42, 0), V(0.19, 0.44, 0), V(0.18, 0.4, 0)].map((p) => new THREE.Vector2(p.x, p.y));
  const pot = new THREE.LatheGeometry(potPts, 40), soil = at(cyl(0.185, 0.185, 0.01, 30), 0, 0.39, 0);
  const leafA = [], leafB = [], stem = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, tilt = 0.25 + r() * 0.7, len = 0.45 + r() * 0.5, h0 = 0.42 + r() * 0.1;
    const dir = V(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
    const base = V(Math.cos(a) * 0.03, h0, Math.sin(a) * 0.03), tip = base.clone().addScaledVector(dir, len * 0.55);
    stem.push(tube([base, base.clone().lerp(tip, 0.5).add(V(0, 0.03, 0)), tip], 0.006, 6));
    const sh = new THREE.Shape(); const L = len * 0.55, Wd = 0.06 + r() * 0.04;
    sh.moveTo(0, 0); sh.quadraticCurveTo(Wd, L * 0.4, 0, L); sh.quadraticCurveTo(-Wd, L * 0.4, 0, 0);
    const lg = new THREE.ShapeGeometry(sh, 8); const p = lg.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), x = p.getX(k); p.setZ(k, -y * y * 0.6 + Math.abs(x) * 0.3); }
    lg.computeVertexNormals();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().add(V(0, -0.35, 0)).normalize());
    lg.applyQuaternion(q); lg.rotateY(r() * 0.6); lg.translate(tip.x, tip.y, tip.z);
    (i % 2 ? leafA : leafB).push(lg);
  }
  return { pot, soil, leafA: merge(leafA), leafB: merge(leafB), stem: merge(stem) };
}

export function lectern() {
  const wood = [at(rbox(0.45, 1.0, 0.55, 0.015), 0, 0.5, 0)], top = [at(rbox(0.52, 0.03, 0.62, 0.01), 0.02, 1.08, 0, 0, 0, -0.25)];
  const metal = [tube([V(0.08, 1.1, 0.18), V(0.12, 1.25, 0.16), V(0.22, 1.32, 0.12)], 0.006, 16), at(cyl(0.012, 0.009, 0.06, 10), 0.24, 1.33, 0.11, 0, 0, -1.2)];
  return { wood: merge(wood), top: merge(top), metal: merge(metal) };
}
