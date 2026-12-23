// Galdu un krēslu izvietojums. x = attālums no ekrāna sienas (x=0), z = šķērsām (−W/2..W/2).
// Krēsls {x,z,a}: a = virziens, uz kuru skatās sēdētājs (Three.js rotation.y, 0 = uz +x).
import * as THREE from 'three';
import { tableShapes } from './shapes.js';

export const LAYOUTS = ['rect', 'oval', 'round', 'u', 'classroom', 'theatre'];
export const AUDIO_LAYOUTS = ['open', 'cafe', 'theatre']; // telpām bez videokonferences (restorāns, veikals, zāle, āra zona)
const face = (dx, dz) => Math.atan2(-dz, dx);
const SEAT_OFF = 0.42;   // krēsla centrs no galda malas
const CLEAR = 0.8;       // brīvā eja aiz krēsla līdz sienai (no krēsla centra)

function frontGap(L, kind) { return kind === 'classroom' || kind === 'theatre' ? Math.min(Math.max(L * 0.22, 2.2), 4) : Math.min(Math.max(L * 0.2, L < 4.5 ? 1.0 : 1.4), 2.6); }

function sides(n, len, dep, x0, pitch, endSeat) {
  const seats = [], side = Math.ceil((n - endSeat) / 2);
  const start = x0 + (len - side * pitch) / 2 + pitch / 2;
  for (let i = 0; i < side; i++) { const x = start + i * pitch;
    if (seats.length < n - endSeat) seats.push({ x, z: -(dep / 2 + SEAT_OFF), a: face(0, 1) });
    if (seats.length < n - endSeat) seats.push({ x, z: dep / 2 + SEAT_OFF, a: face(0, -1) }); }
  if (endSeat) seats.push({ x: x0 + len + SEAT_OFF, z: 0, a: face(-1, 0) });
  return seats;
}

function perimeterSeats(shape, n, len, x0) { // vienmērīgi pa formas perimetru, izlaižot galu pie ekrāna
  const pts = shape.getSpacedPoints(600); const arc = [0];
  for (let i = 1; i < pts.length; i++) arc.push(arc[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const ok = pts.map((p) => p.x > -len / 2 + 0.45);
  // atrod nepārtrauktu atļauto loku (sākam aiz izslēgtās zonas)
  let s0 = ok.findIndex((v, i) => v && !ok[(i - 1 + ok.length) % ok.length]); if (s0 < 0) s0 = 0;
  const order = []; for (let k = 0; k < pts.length; k++) { const i = (s0 + k) % pts.length; if (!ok[i]) break; order.push(i); }
  let total = 0; for (let k = 1; k < order.length; k++) total += pts[order[k]].distanceTo(pts[order[k - 1]]);
  const seats = []; const step = total / n; let acc = 0, target = step / 2, k = 1;
  for (let j = 0; j < n; j++) {
    while (k < order.length) { const d = pts[order[k]].distanceTo(pts[order[k - 1]]); if (acc + d >= target) break; acc += d; k++; }
    const p = pts[order[Math.min(k, order.length - 1)]], q = pts[order[Math.max(0, Math.min(k, order.length - 1) - 1)]];
    const t = new THREE.Vector2().subVectors(p, q).normalize(); const nrm = new THREE.Vector2(t.y, -t.x); // ārējā normāle (forma pretēji pulksteņrādītājam)
    if (nrm.dot(p) < 0) nrm.negate();
    // shape y -> pasaules z (pēc rotateX(+90°) y kļūst par z)
    const x = x0 + len / 2 + p.x + nrm.x * SEAT_OFF, z = p.y + nrm.y * SEAT_OFF;
    seats.push({ x, z, a: face(-nrm.x, -nrm.y) }); target += step;
  }
  return { seats, spacing: step };
}

export function layout(kind, n, L, W, gap) {
  const x0 = gap > 0 ? gap : frontGap(L, kind); let tables = [], seats = [], extras = {};
  if (kind === 'open') return { tables, seats, need: { x: 0, z: 0 }, front: 0, extras, open: true }; // brīva telpa bez mēbelēm
  if (kind === 'cafe') { // kafejnīca: apaļi galdiņi pa 4 vietām režģī
    const pitch = 2.1, rows = Math.max(1, Math.floor((W - 0.6) / pitch)), cols = Math.max(1, Math.ceil(Math.ceil(n / 4) / rows));
    const px = cols > 1 ? Math.min(3.2, Math.max(pitch, (L - 2.6) / (cols - 1))) : pitch, pz = rows > 1 ? Math.min(3.2, Math.max(pitch, (W - 2.4) / (rows - 1))) : pitch;
    const z0 = -(rows - 1) * pz / 2; let left = n;
    for (let c = 0; c < cols && left > 0; c++) for (let r = 0; r < rows && left > 0; r++) {
      const x = 1.3 + c * px, z = z0 + r * pz, k = Math.min(4, left); left -= k;
      tables.push({ kind: 'round', x, z, len: 0.8, dep: 0.8, rot: 0 });
      for (let q = 0; q < k; q++) { const a = q * Math.PI / 2 + Math.PI / 4, dx = Math.cos(a), dz = Math.sin(a); seats.push({ x: x + dx * 0.72, z: z + dz * 0.72, a: face(-dx, -dz) }); }
    }
    let maxX = 0, maxZ = 0; for (const t of tables) { maxX = Math.max(maxX, t.x + 1.1); maxZ = Math.max(maxZ, Math.abs(t.z) + 1.1); }
    return { tables, seats, need: { x: maxX + 0.4, z: 2 * maxZ }, front: 1.3, extras };
  }
  if (kind === 'rect' || kind === 'board') {
    const pitch = kind === 'board' ? 0.86 : 0.78, end = n >= 7 && (kind === 'board' || n % 2 === 1) ? 1 : 0;
    const side = Math.ceil((n - end) / 2), len = Math.max(kind === 'board' ? 2.4 : 1.6, side * pitch + 0.4);
    const dep = kind === 'board' ? (n <= 14 ? 1.4 : 1.6) : n <= 4 ? 0.9 : n <= 6 ? 1.0 : n <= 12 ? 1.2 : 1.35;
    tables.push({ kind, x: x0 + len / 2, z: 0, len, dep, rot: 0 });
    seats = sides(n, len, dep, x0, pitch, end);
  } else if (kind === 'round') { // apaļš galds: krēsli pa apli, ekrāna pusē brīvs
    let d = 1.1, res; for (let it = 0; it < 40; it++) { res = perimeterSeats(tableShapes.round(d, d), n, d, x0); if (res.spacing >= 0.74) break; d += 0.1; }
    tables.push({ kind: 'round', x: x0 + d / 2, z: 0, len: d, dep: d, rot: 0 }); seats = res.seats;
  } else if (kind === 'oval' || kind === 'boat') {
    const dep = n <= 8 ? 1.2 : n <= 14 ? 1.4 : 1.6; let len = Math.max(2.0, n * 0.4 + 0.6), res;
    for (let it = 0; it < 40; it++) { res = perimeterSeats(tableShapes[kind](len, dep), n, len, x0); if (res.spacing >= 0.72) break; len += 0.15; }
    tables.push({ kind, x: x0 + len / 2, z: 0, len, dep, rot: 0 }); seats = res.seats;
  } else if (kind === 'u') {
    const base = Math.min(6, Math.max(1, Math.round(n / 5))), arm = Math.ceil((n - base) / 2), td = 0.6;
    const armLen = Math.max(1.6, arm * 0.75 + 0.35), baseW = Math.max(base * 0.75 + 0.3, 1.1) + 2 * td, xb = x0 + armLen;
    tables.push({ kind: 'rect', x: x0 + armLen / 2, z: -(baseW / 2 - td / 2), len: armLen, dep: td, rot: 0 }, { kind: 'rect', x: x0 + armLen / 2, z: baseW / 2 - td / 2, len: armLen, dep: td, rot: 0 }, { kind: 'rect', x: xb + td / 2, z: 0, len: baseW, dep: td, rot: Math.PI / 2 });
    for (let i = 0; i < arm; i++) { const x = x0 + 0.2 + 0.375 + i * 0.75;
      if (seats.length < n - base) seats.push({ x, z: -(baseW / 2 + SEAT_OFF), a: face(0, 1) });
      if (seats.length < n - base) seats.push({ x, z: baseW / 2 + SEAT_OFF, a: face(0, -1) }); }
    for (let j = 0; j < base; j++) seats.push({ x: xb + td + SEAT_OFF, z: (j - (base - 1) / 2) * 0.75, a: face(-1, 0) });
  } else if (kind === 'modular') {
    const tl = 1.6, td = 0.8, ends = n >= 10 ? 2 : n >= 7 ? 1 : 0, k = Math.max(1, Math.ceil((n - ends) / 4)), len = k * tl + (k - 1) * 0.01, dep = 2 * td + 0.01;
    for (let i = 0; i < k; i++) for (const s of [-1, 1]) tables.push({ kind: 'rect', x: x0 + tl / 2 + i * (tl + 0.01), z: s * (td / 2 + 0.005), len: tl, dep: td, rot: 0 });
    seats = sides(n - ends, len, dep, x0, len / Math.ceil((n - ends) / 2) > 0.95 ? 0.8 : len / Math.ceil((n - ends) / 2), 0);
    for (let e = 0; e < ends; e++) seats.push({ x: x0 + len + SEAT_OFF, z: ends === 1 ? 0 : (e ? 0.4 : -0.4), a: face(-1, 0) });
  } else { // klase / teātris
    const theatre = kind === 'theatre', unit = theatre ? 0.56 : 1.4, per = theatre ? 1 : 2, pitch = theatre ? 0.95 : 1.4;
    let usable = W - 1.4, cols = Math.max(1, Math.floor(usable / unit)), aisle = cols * per > (theatre ? 12 : 6) ? 1.1 : 0;
    if (aisle) cols = Math.max(2, Math.floor((usable - aisle) / unit));
    const perRow = cols * per, rows = Math.ceil(n / perRow), half = Math.ceil(cols / 2), totW = cols * unit + aisle;
    const zs = Array.from({ length: cols }, (_, i) => -totW / 2 + unit / 2 + i * unit + (aisle && i >= half ? aisle : 0));
    let left = n;
    for (let r = 0; r < rows; r++) {
      const x = x0 + r * pitch, inRow = Math.min(left, perRow); left -= inRow;
      const units = Math.ceil(inRow / per), use = zs.map((z, i) => ({ z, i })).sort((a, b) => Math.abs(a.z) - Math.abs(b.z)).slice(0, units).sort((a, b) => a.z - b.z);
      let placed = 0;
      for (const u of use) {
        if (!theatre) tables.push({ kind: 'desk', x: x + 0.3, z: u.z, len: unit - 0.08, dep: 0.6, rot: Math.PI / 2 });
        for (let q = 0; q < per && placed < inRow; q++, placed++) seats.push({ x: x + (theatre ? 0 : 0.3 + 0.3 + SEAT_OFF - 0.05), z: per === 1 ? u.z : u.z + (q - 0.5) * (unit / 2), a: face(-1, 0) });
      }
    }
    extras.lectern = { x: 0.9, z: W / 2 - 1.0 };
  }
  // vajadzīgais izmērs (mazās telpās pieļaujam šaurāku eju)
  const CL = W < 4 ? 0.62 : CLEAR;
  let maxX = 0, maxZ = 0; for (const s of seats) { maxX = Math.max(maxX, s.x); maxZ = Math.max(maxZ, Math.abs(s.z)); }
  for (const t of tables) { const hx = t.rot ? t.dep / 2 : t.len / 2, hz = t.rot ? t.len / 2 : t.dep / 2; maxX = Math.max(maxX, t.x + hx - CL + 0.3); maxZ = Math.max(maxZ, Math.abs(t.z) + hz - CL + 0.3); }
  const need = { x: maxX + CL * (kind === 'theatre' ? 0.75 : 1), z: 2 * (maxZ + CL * (kind === 'theatre' || kind === 'classroom' ? 0.6 : 1)) };
  return { tables, seats, need, front: x0, extras };
}

export function defaultGap(kind, L) { return frontGap(L, kind); }
export function fitLayout(kind, n, L, W, gap) {
  for (let k = n; k >= 1; k--) { const r = layout(kind, k, L, W, gap); if (r.need.x <= L + 1e-6 && r.need.z <= W + 1e-6) { r.placed = k; return r; } }
  const r = layout(kind, 1, L, W, gap); r.placed = 0; r.seats = []; r.tables = []; return r;
}
export function capacity(kind, L, W, gap) { let best = 0; for (let k = 2; k <= 200; k++) { const r = layout(kind, k, L, W, gap); if (r.need.x <= L && r.need.z <= W) best = k; else if (k > best + 6) break; } return best; }
