// Skaņas sistēmas 3D attēlojums: skaļruņu modeļi pēc datu lapas izmēriem, pārklājuma zonas, līmeņu karte, pastiprinātājs un kabeļu trases.
// Viss tiek zīmēts no aprēķina rezultāta (engine.design), lai attēls atbilstu aprēķinam.
import * as THREE from 'three';
import { coverageGrid } from './engine.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...o });
const WHITE = mat('#eceae6'), GRILLE = mat('#d9d7d2', { roughness: 0.8 }), DARK = mat('#2a2c30'), CABLE = mat('#30343a'), RACK = mat('#1d1f23', { roughness: 0.4, metalness: 0.3 });
const GOLD = '#98842B';

function ceilingModel(spk) { // iebūvēts griestos: redzams tikai režģis (diametrs no datu lapas)
  const r = (spk.dims.d || 200) / 2000, g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 40), WHITE); rim.position.y = -0.006; g.add(rim);
  const grill = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 40).rotateX(Math.PI / 2), GRILLE); grill.position.y = -0.0125; g.add(grill);
  return g;
}
function pendantModel(spk, drop) { // piekarams: korpuss + trose līdz griestiem
  const r = (spk.dims.d || 200) / 2000, h = (spk.dims.depth || 250) / 1000, g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, h, 36), WHITE); body.position.y = h / 2; body.castShadow = true; g.add(body);
  const grill = new THREE.Mesh(new THREE.CircleGeometry(r * 0.88, 36).rotateX(Math.PI / 2), GRILLE); grill.position.y = 0.002; g.add(grill);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, Math.max(0.05, drop - h), 6), CABLE); c.position.y = h + Math.max(0.05, drop - h) / 2; g.add(c);
  return g;
}
function surfaceModel(spk) { // sienas: korpuss uz kronšteina, vērsts pa aim vektoru
  const d = spk.dims, h = (d.h || 250) / 1000, w = (d.w || 160) / 1000, dp = (d.depth || 160) / 1000, g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(dp, h, w), DARK); body.castShadow = true; g.add(body);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.92).rotateY(Math.PI / 2), mat('#3a3d42', { roughness: 0.9 })); f.position.x = dp / 2 + 0.001; g.add(f);
  return g;
}

// Krāsa pēc novirzes no vidējā līmeņa (vienmērīgums): ≤1,5 dB tumši zaļš, ≤3 dB zaļš, ≤5 dB dzeltens, citādi sarkans.
export const HEAT = [[1.5, '#1f8a4c'], [3, '#53b36b'], [5, '#e2b93b'], [Infinity, '#d4553f']];
const heatColor = (dev) => HEAT.find(([t]) => Math.abs(dev) <= t)[1];

export function buildAudio3D(res, { L, W, H, showCoverage, ampPos, outdoor }) { // āra zonā kabeļi pa zemi (kabeļu kanālā)
  const root = new THREE.Group(), cov = new THREE.Group(), cables = new THREE.Group(); root.add(cov, cables);
  if (!res || res.error) return { root, cov, cables };
  const spk = res.speaker;
  // Skaļruņi
  for (const p of res.positions) {
    let o;
    if (spk.mount === 'ceiling') { o = ceilingModel(spk); o.position.set(p.x, H, p.z); }
    else if (spk.mount === 'pendant') { o = pendantModel(spk, H - p.y); o.position.set(p.x, p.y, p.z); }
    else { o = surfaceModel(spk); o.position.set(p.x, p.y, p.z); const yaw = Math.atan2(-p.aim[2], p.aim[0]), pitch = Math.asin(p.aim[1]); o.rotation.set(0, yaw, pitch, 'YXZ'); }
    o.userData.audio = true; root.add(o);
    if (outdoor && spk.mount === 'surface') { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, p.y + 0.2, 12), mat('#55595f', { metalness: 0.5, roughness: 0.4 })); pole.position.set(p.x, (p.y + 0.2) / 2, p.z + Math.sign(p.z || 1) * 0.12); pole.castShadow = true; root.add(pole); }
  }
  // Pārklājuma zonas: −6 dB robeža klausītāja augstumā (griestu un piekaramajiem skaļruņiem)
  if (spk.mount !== 'surface') {
    const rr = (res.mountH - res.listenerH) * Math.tan((spk.spec.ca * Math.PI / 180) / 2);
    for (const p of res.positions) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(rr - 0.025, rr, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.85, depthWrite: false }));
      ring.position.set(p.x, 0.02, p.z); ring.renderOrder = 3; cov.add(ring);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GOLD })); dot.position.set(p.x, 0.021, p.z); cov.add(dot);
    }
  }
  // Līmeņu karte grīdas līmenī (aprēķināta klausītāja augstumā)
  const g = coverageGrid(spk.spec, res.positions, { L, W, listenerH: res.listenerH, inset: 0.125, step: 0.25 });
  const nx = Math.round((L - 0.25) / 0.25) + 1, nz = Math.round((W - 0.25) / 0.25) + 1, cv = document.createElement('canvas'); cv.width = nx; cv.height = nz;
  const ctx = cv.getContext('2d'), avg = g.avg;
  g.cells.forEach((c, i) => { const ix = Math.round((c.x - 0.125) / 0.25), iz = Math.round((c.z + W / 2 - 0.125) / 0.25); ctx.fillStyle = heatColor(c.l - avg); ctx.fillRect(ix, iz, 1, 1); });
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.LinearFilter; tex.colorSpace = THREE.SRGBColorSpace;
  const heat = new THREE.Mesh(new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.5, depthWrite: false }));
  heat.position.set(L / 2, 0.012, 0); heat.renderOrder = 2; cov.add(heat);
  cov.visible = !!showCoverage;
  // Pastiprinātājs (statne/skapis) un kabeļu trases griestos: viena līnija uz katru pastiprinātāja kanālu, skaļruņi virknē.
  if (res.amp) {
    const ap = ampPos || { x: 0.35, z: W / 2 - 0.35 }, units = res.amp.units, rack = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12 + 0.06 * units, 0.45), RACK); box.position.y = 0.06 + 0.03 * units; box.castShadow = true; rack.add(box);
    const led = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.012), new THREE.MeshBasicMaterial({ color: '#4fd06a' })); led.position.set(0.251, box.position.y, 0); led.rotation.y = Math.PI / 2; rack.add(led);
    rack.position.set(ap.x, 0, ap.z); root.add(rack);
    const ch = Math.max(1, res.amp.channels), y = outdoor ? 0.03 : Math.min(H, res.mountH + (res.speaker.mount === 'pendant' ? H - res.mountH : 0)) - 0.03;
    const order = [...res.positions].sort((a, b) => a.x - b.x || a.z - b.z), per = Math.ceil(order.length / ch);
    const colors = ['#98842B', '#607382', '#b07a4a', '#5b8f73'];
    for (let c = 0; c < ch; c++) {
      const part = order.slice(c * per, (c + 1) * per); if (!part.length) continue;
      const pts = [new THREE.Vector3(ap.x, 0.3, ap.z), new THREE.Vector3(ap.x, y, ap.z)];
      for (const p of part) { const last = pts[pts.length - 1]; pts.push(new THREE.Vector3(p.x, y, last.z)); pts.push(new THREE.Vector3(p.x, y, p.z)); if (outdoor) { pts.push(new THREE.Vector3(p.x, p.y, p.z)); pts.push(new THREE.Vector3(p.x, y, p.z)); } }
      const geo = new THREE.BufferGeometry().setFromPoints(pts), line = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: colors[c % colors.length], dashSize: 0.18, gapSize: 0.1 }));
      line.computeLineDistances(); cables.add(line);
    }
    cables.visible = !!showCoverage;
  }
  return { root, cov, cables };
}
