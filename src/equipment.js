// AV iekārtas: ieteikums pēc telpas, platformas un izkārtojuma; 3D modeļi un izvietojums pēc AV uzstādīšanas principiem.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as TX from './textures.js';

export const EQUIPMENT = ['display', 'interactive', 'led', 'projector', 'sideDisp', 'splitter', 'owl', 'videobar', 'ptz', 'ptzRear', 'ptzSide', 'ceilingMic', 'tableMic', 'gooseneck', 'ceilingSpk', 'wallSpk', 'share', 'touch', 'scheduler', 'acoustic'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SIZES = [55, 65, 75, 86, 98];
const IN = 0.0254;
const dims = (inch) => ({ w: inch * IN * 0.8716, h: inch * IN * 0.4903 });

/* ---------- ieteikumu loģika ---------- */
export function recommend(st, lay) {
  const n = lay.placed || 0, kind = st.layout, plat = st.platform, room = kind === 'classroom' || kind === 'theatre';
  const far = lay.seats.length ? Math.max(...lay.seats.map((s) => Math.hypot(s.x, s.z * 0.6))) : st.L * 0.8;
  const tier = n <= 4 ? 'huddle' : n <= 8 ? 'small' : n <= 14 ? 'medium' : n <= 24 ? 'large' : 'hall';
  const ratio = room ? 6 : 7, needH = far / ratio, needDiag = needH * 2.04 / IN;
  const maxW = st.W - 1.0, hybrid = plat === 'hybrid';
  let disp;
  if (room) {
    if (needDiag <= 86 && n <= 30) disp = { kind: 'interactive', count: 1, inch: Math.max(65, SIZES.find((s) => s >= needDiag) || 86) };
    else disp = { kind: st.style === 'training' ? 'projector' : 'led', count: 1, widthM: Math.min(maxW * 0.8, Math.max(2.6, needH * 16 / 9)) };
  } else if (needDiag > 98 && n > 16) disp = { kind: 'led', count: 1, widthM: Math.min(maxW * 0.85, Math.max(3, needH * 16 / 9)) };
  else {
    let inch = SIZES.find((s) => s >= needDiag) || 98; if (n <= 4) inch = Math.min(inch, 65);
    const dual = hybrid ? n >= 6 : plat !== 'byod' && n >= 8;
    disp = { kind: 'display', count: dual ? 2 : 1, inch };
    while (disp.count * dims(disp.inch).w + (disp.count - 1) * 0.01 > maxW && SIZES.indexOf(disp.inch) > 0) disp.inch = SIZES[SIZES.indexOf(disp.inch) - 1];
    if (disp.count === 2 && 2 * dims(disp.inch).w + 0.01 > maxW) disp.count = 1;
  }
  // Klienta izvēle: interaktīvs vai parasts ekrāns
  if (st.screen === 'led') { // optimāla LED siena: attēla augstums ≈ tālākais skatītājs / 4, moduļi 0,6 × 0,3375 m (16:9), ierobežo siena un griesti
    const maxH = Math.max(1, st.H - 0.2 - (room ? 0.9 : 0.75)), hOpt = Math.max(far / 3.5, 1.2), h0 = Math.min(maxH, hOpt, (maxW * 0.9) * 9 / 16);
    const rows = Math.max(3, Math.min(Math.floor(maxH / 0.3375), Math.round(h0 / 0.3375))), cols = rows; // modulis jau ir 16:9
    disp = { kind: 'led', count: 1, widthM: Math.round(cols * 0.6 * 100) / 100, heightM: Math.round(rows * 0.3375 * 100) / 100, cols, rows }; disp.diag = Math.round(Math.hypot(disp.widthM, disp.heightM) / 0.0254); }
  else if (st.screen === 'projector') { // ekrāna izmērs pēc telpas: attēla augstums ≥ tālākais skatītājs / 4, cik atļauj siena un griesti (16:10)
    const bot = room ? 1.0 : 0.85, maxH = Math.max(0.9, st.H - 0.2 - bot), wRoom = maxW * 0.75, wOpt = (far / 4) * 1.6;
    const wC = Math.min(maxW * 0.9, maxH * 1.6, Math.max(1.8, wOpt, wRoom)), w = Math.floor(wC * 10) / 10;
    disp = { kind: 'projector', count: 1, widthM: w, heightM: Math.round(w / 1.6 * 100) / 100 }; disp.diag = Math.round(Math.hypot(disp.widthM, disp.heightM) / 0.0254); disp.throwM = Math.round(Math.min(st.L - 0.8, disp.widthM * 1.5) * 10) / 10; }
  else if (st.screen === 'interactive' && disp.kind !== 'interactive') disp = { kind: 'interactive', count: 1, inch: Math.max(65, Math.min(98, SIZES.find((s) => s >= needDiag) || 98)) };
  else if ((st.screen === 'display' || st.screen === 'mixed') && (disp.kind === 'interactive' || disp.kind === 'projector' || disp.kind === 'led')) { const dual = !room && (hybrid ? n >= 6 : plat !== 'byod' && n >= 8); disp = { kind: 'display', count: dual ? 2 : 1, inch: Math.max(65, SIZES.find((s) => s >= needDiag) || 98) }; }
  if (st.screen === 'mixed') disp = { kind: 'display', count: 2, inch: disp.inch || 75 };
  if ((disp.kind === 'display' || disp.kind === 'interactive') && (st.dispCount === 1 || st.dispCount === 2) && st.screen !== 'mixed') {
    if (disp.kind === 'interactive' && st.dispCount === 2) disp = { kind: 'display', count: 2, inch: disp.inch, allIa: true }; else if (disp.kind === 'display') disp.count = st.dispCount; }
  if (disp.kind === 'display') { disp.ia = Array.from({ length: disp.count }, (_, i) => (disp.allIa || (st.screen === 'mixed' && i === 1) ? 1 : 0)); if (disp.ia.some((v) => v)) disp.inch = Math.max(65, Math.min(86, disp.inch)); }
  if (st.dispInch && (disp.kind === 'display' || disp.kind === 'interactive')) disp.inch = disp.kind === 'interactive' || (disp.ia && disp.ia.some((v) => v)) ? Math.max(65, st.dispInch) : st.dispInch;
  if (disp.kind === 'display') { while (disp.count * dims(disp.inch).w + (disp.count - 1) * 0.01 > maxW && SIZES.indexOf(disp.inch) > 0) disp.inch = SIZES[SIZES.indexOf(disp.inch) - 1]; if (disp.count === 2 && 2 * dims(disp.inch).w + 0.01 > maxW) disp.count = 1; }
  while (disp.kind === 'interactive' && dims(disp.inch).w > maxW && SIZES.indexOf(disp.inch) > 0) disp.inch = SIZES[SIZES.indexOf(disp.inch) - 1];
  const on = new Set(); if (disp.kind === 'display') { if (disp.ia.some((v) => !v)) on.add('display'); if (disp.ia.some((v) => v)) on.add('interactive'); } else on.add(disp.kind);
  if (disp.kind !== 'led' && (room ? n >= 40 || far > 9 : n >= 20 || far > 7)) { on.add('sideDisp'); on.add('splitter'); } // dublējošie ekrāni sānos + signāla dalītājs
  const vc = st.use !== 'pres'; // prezentāciju telpai kameras un videozvanu mikrofoni nav vajadzīgi
  if (vc) {
    if (room) { on.add('ptzRear'); if (hybrid || n > 20) on.add('ptz'); }
    else if (n <= 10 && !hybrid && disp.kind !== 'projector') on.add('videobar');
    else { on.add('ptz'); if (hybrid && n >= 8) on.add('ptzRear'); }
    // Lielākām telpām vairāku kameru sistēma: kameras priekšējos stūros redz sānos sēdošos no priekšas.
    if (room ? n >= 30 : n >= 13 || (hybrid && n >= 10) || (kind === 'board' && n >= 10)) on.add('ptzSide');
  }
  // Skaļruņi: pēc noklusējuma Bose griestu skaļruņi; skaļruņi pie ekrāna tikai Logitech Rally komplektam (izvēlas klients).
  if (vc) {
    if (room) { on.add('ceilingMic'); on.add('ceilingSpk'); }
    else if (n >= 15 || (hybrid && n >= 8) || on.has('ptz')) { on.add('ceilingMic'); on.add('ceilingSpk'); }
    else if (n >= 9) on.add('tableMic');
    if (disp.kind === 'projector' && !room && !on.has('ceilingMic')) { if (n <= 12) on.add('tableMic'); else on.add('ceilingMic'); on.add('ceilingSpk'); }
  } else if (n >= 8 || room || disp.kind === 'projector') on.add('ceilingSpk');
  // Gatavie videokonferenču komplekti
  const kit = vc ? st.kit || 'custom' : 'custom';
  if (kit !== 'custom') { for (const k of ['videobar', 'ptz', 'ptzRear', 'ptzSide', 'ceilingMic', 'tableMic', 'ceilingSpk', 'wallSpk', 'owl']) on.delete(k);
    if (kit === 'rally') { if (n <= 10 && !room && disp.kind !== 'projector') on.add('videobar'); else { on.add('ptz'); on.add('wallSpk'); on.add('tableMic'); } }
    else { if (!room) on.add('owl'); if (room || n >= 8 || disp.kind === 'projector') on.add('videobar'); if (n >= 13) on.add('tableMic'); } }
  // Klienta izvēle: video nodrošināšana (videobārs / PTZ kameras / uz galda)
  const cam = vc && CAMS[kit].includes(st.cam) ? st.cam : null;
  if (cam === 'videobar') { for (const k of ['ptz', 'owl', 'wallSpk']) on.delete(k); on.add('videobar'); }
  else if (cam === 'ptz') { for (const k of ['videobar', 'owl']) on.delete(k); on.add('ptz'); if (kit === 'rally') { on.add('wallSpk'); on.add('tableMic'); } }
  else if (cam === 'table') { for (const k of ['videobar', 'ptz', 'ptzSide']) on.delete(k); if (room || !kind) on.add('videobar'); else on.add('owl'); }
  // Klienta izvēle: mikrofoni (uz galda / griestos / gooseneck) un skaņa (pie sienas / griestos)
  if (MICS.includes(st.mic)) { for (const k of ['ceilingMic', 'tableMic', 'gooseneck']) on.delete(k); on.add(st.mic === 'table' ? 'tableMic' : st.mic === 'ceiling' ? 'ceilingMic' : 'gooseneck'); }
  if (st.spk === 'wall') { on.delete('ceilingSpk'); on.add('wallSpk'); } else if (st.spk === 'ceiling') { on.delete('wallSpk'); on.add('ceilingSpk'); }
  on.add('scheduler'); // Barco ClickShare tikai pēc klienta izvēles
  if (plat !== 'byod' || !vc) on.add('touch');
  return { disp, on, far, tier, n };
}

/* ---------- zīmoli kopsavilkumam (ProVision pārstāvētie) ---------- */
export function brands(id, st, rec) {
  const p = st.platform, t = rec.tier;
  const B = {
    display: 'LG, Sony', interactive: 'MAXHUB, Avtek', led: 'Absen, Unilumin, YES TECH', projector: 'Sony, Canon, InFocus',
    videobar: t === 'huddle' ? (p === 'byod' ? 'Logitech Rally Bar Mini, MAXHUB XBar V50, Owl Labs Meeting Owl 5 Pro' : 'Logitech Rally Bar Mini, MAXHUB XBar V50') : 'Logitech Rally Bar, Crestron Videobar 70, MAXHUB XBar V70',
    ptz: 'Huddly Crew, Sony PTZ, Canon PTZ', ptzRear: 'Sony PTZ, Huddly', ptzSide: 'Huddly Crew, Logitech Sight', ceilingMic: st.ceiling === 'open' ? 'Shure MXA920, Sennheiser TeamConnect Ceiling 2 (pendant)' : 'Shure MXA920, Sennheiser TeamConnect Ceiling 2',
    tableMic: 'Logitech Rally Mic Pod, Crestron UCA-B70-MIC, Shure MXA310', ceilingSpk: st.ceiling === 'open' ? 'Bose Professional DesignMax DM5P' : 'Bose Professional DesignMax DM3C / DM5C', wallSpk: 'Bose Professional DesignMax DM5SE / DM6SE',
    share: st.shareB === 'crestron' ? 'Crestron AirMedia (AM-3200, AM-TX3-100 poga)' : p === 'byod' || p === 'hybrid' ? 'Barco ClickShare Hub Pro' : 'Barco ClickShare Hub Core', touch: p === 'meet' ? 'Logitech Tap' : 'Logitech Tap, Crestron touch panel',
    gooseneck: 'Shure MX412 / MX418, Sennheiser MEG 14-40', sideDisp: 'LG, Sony', splitter: 'Extron HDMI DA / matrica', scheduler: 'Humly Room Display', acoustic: (document.documentElement.lang || '').startsWith('en') || /\/en\//.test(location.pathname) ? 'ProVision acoustic design' : 'ProVision akustikas risinājums',
  };
  if (st.use !== 'pres' && st.kit === 'rally') Object.assign(B, { videobar: t === 'huddle' ? 'Logitech Rally Bar Mini' : 'Logitech Rally Bar', ptz: 'Logitech Rally Plus (Rally Camera)', tableMic: 'Logitech Rally Mic Pod', wallSpk: 'Logitech Rally Speaker', touch: 'Logitech Tap' });
  if (st.use !== 'pres' && st.kit === 'owl') Object.assign(B, { owl: 'Owl Labs Meeting Owl 4+', videobar: 'Owl Labs Owl Bar', tableMic: 'Owl Labs Expansion Mic' });
  B.owl = B.owl || 'Owl Labs Meeting Owl 4+';
  return B[id];
}

/* ---------- 3D modeļi ---------- */
const rb = (x, y, z, r = 0.01) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2 - 1e-4, y / 2 - 1e-4, z / 2 - 1e-4));
function m(geo, mat, x = 0, y = 0, z = 0, cast = true) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; }
function screenMat(tex) { return new THREE.MeshBasicMaterial({ map: tex, toneMapped: true, color: new THREE.Color(1.15, 1.15, 1.15) }); }
function glassOver(w, h, M) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0.06, transparent: true, opacity: 0.08, envMapIntensity: 1.2, depthWrite: false })); o.renderOrder = 5; return o; }

// Plakanais displejs ar ekrānu vērstu uz +x (pie priekšējās sienas)
function display(inch, tex, M) {
  const { w, h } = dims(inch), g = new THREE.Group();
  g.add(m(rb(0.055, h + 0.016, w + 0.016, 0.006), M.bezel, 0.0275, 0, 0));
  const s = m(new THREE.PlaneGeometry(w, h), screenMat(tex), 0.0565, 0, 0, false); s.rotation.y = Math.PI / 2; g.add(s);
  const o = glassOver(w, h, M); o.rotation.y = Math.PI / 2; o.position.x = 0.057; g.add(o);
  g.userData.size = { w, h }; return g;
}
function interactiveOnStand(inch, tex, M) {
  const g = new THREE.Group(), d = display(inch, tex, M), { w, h } = d.userData.size, cy = 0.95 + h / 2;
  d.position.set(0.12, cy, 0); g.add(d);
  for (const z of [-w * 0.3, w * 0.3]) { g.add(m(rb(0.06, cy + h * 0.2, 0.08, 0.01), M.devDark, 0.07, (cy + h * 0.2) / 2, z)); g.add(m(rb(0.7, 0.04, 0.09, 0.015), M.devDark, 0.2, 0.06, z));
    for (const x of [-0.12, 0.52]) g.add(m(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16).rotateX(Math.PI / 2), M.caster, x, 0.035, z)); }
  g.add(m(rb(0.05, 0.08, w * 0.6 + 0.08, 0.01), M.devDark, 0.07, cy - h / 2 - 0.1, 0));
  g.userData.size = { w, h, cy }; return g;
}
function gooseneck(M) { // galda gooseneck mikrofons: pamatne + izliekts kakls + kapsula
  const g = new THREE.Group(); g.add(m(rb(0.12, 0.03, 0.09, 0.01), M.devDark, 0, 0.015, 0));
  const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.03, 0), new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(-0.06, 0.33, 0), new THREE.Vector3(-0.16, 0.38, 0)]);
  g.add(m(new THREE.TubeGeometry(c, 24, 0.005, 8), M.devDark, 0, 0, 0)); g.add(m(new THREE.CylinderGeometry(0.009, 0.007, 0.05, 16).rotateZ(Math.PI / 2 - 0.3), M.grilleDark, -0.18, 0.385, 0));
  g.add(m(new THREE.TorusGeometry(0.008, 0.002, 6, 16).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e23b3b' }), -0.155, 0.379, 0, false)); return g; }
function owlCam(M) {
  const g = new THREE.Group();
  g.add(m(new THREE.CylinderGeometry(0.055, 0.062, 0.27, 40), M.devDark, 0, 0.135, 0));
  g.add(m(new THREE.CylinderGeometry(0.056, 0.056, 0.09, 40, 1, true), M.grilleDark, 0, 0.12, 0, false));
  g.add(m(new THREE.CylinderGeometry(0.035, 0.05, 0.03, 40), M.lens, 0, 0.285, 0));
  for (const a of [0, Math.PI]) { const e = m(new THREE.SphereGeometry(0.01, 12, 12), new THREE.MeshBasicMaterial({ color: '#f2b13c' }), Math.cos(a) * 0.056, 0.235, Math.sin(a) * 0.056, false); g.add(e); }
  return g;
}
function videobar(len, M) {
  const g = new THREE.Group();
  g.add(m(rb(0.1, 0.085, len, 0.03), M.devDark, 0.05, 0, 0));
  const gr = m(rb(0.004, 0.06, len - 0.1, 0.002), M.grilleDark, 0.1, 0, 0, false); g.add(gr);
  for (const z of len > 0.7 ? [-0.06, 0.06] : [0]) { const l = m(new THREE.CylinderGeometry(0.018, 0.02, 0.012, 24).rotateZ(Math.PI / 2), M.lens, 0.104, 0.005, z, false); g.add(l); }
  const led = m(new THREE.SphereGeometry(0.004, 8, 8), new THREE.MeshBasicMaterial({ color: '#45d07a' }), 0.103, 0.03, 0.12, false); g.add(led);
  g.add(m(rb(0.06, 0.03, 0.12, 0.005), M.devDark, 0.02, 0.05, 0)); return g;
}
function ptz(M, white = false) {
  const g = new THREE.Group(), mat = white ? M.devLight : M.devDark;
  g.add(m(rb(0.16, 0.055, 0.16, 0.02), mat, 0, 0.0275, 0));
  for (const z of [-0.075, 0.075]) g.add(m(rb(0.06, 0.13, 0.015, 0.006), mat, 0, 0.11, z));
  const head = new THREE.Group(); head.position.set(0, 0.13, 0);
  head.add(m(rb(0.16, 0.11, 0.13, 0.03), mat, 0, 0, 0));
  head.add(m(new THREE.CylinderGeometry(0.035, 0.04, 0.04, 28).rotateZ(Math.PI / 2), M.devDark, 0.09, 0, 0));
  head.add(m(new THREE.CylinderGeometry(0.028, 0.028, 0.005, 28).rotateZ(Math.PI / 2), M.lens, 0.112, 0, 0, false));
  g.add(head); return g;
}
function ceilingMic(M, open) { if (open) { const g = new THREE.Group(), d = 0.3; g.add(m(new THREE.CylinderGeometry(0.0025, 0.0025, d, 6), M.devDark, 0, -d / 2, 0, false)); g.add(m(rb(0.6, 0.035, 0.6, 0.008), M.housing, 0, -d - 0.0175, 0)); g.add(m(new THREE.PlaneGeometry(0.56, 0.56).rotateX(Math.PI / 2), M.grille, 0, -d - 0.036, 0, false)); return g; }
  { const g = new THREE.Group(); g.add(m(rb(0.6, 0.035, 0.6, 0.008), M.housing, 0, -0.0175, 0, false)); const gr = m(new THREE.PlaneGeometry(0.56, 0.56).rotateX(Math.PI / 2), M.grille, 0, -0.036, 0, false); g.add(gr); return g; } }
function ceilingSpk(M, open) { if (open) { const g = new THREE.Group(), d = 0.15; g.add(m(new THREE.CylinderGeometry(0.0025, 0.0025, d, 6), M.devDark, 0, -d / 2, 0, false)); g.add(m(new THREE.CylinderGeometry(0.1, 0.11, 0.3, 40), M.housing, 0, -d - 0.15, 0)); g.add(m(new THREE.CircleGeometry(0.1, 40).rotateX(Math.PI / 2), M.grille, 0, -d - 0.302, 0, false)); return g; }
  { const g = new THREE.Group(); g.add(m(new THREE.CylinderGeometry(0.125, 0.125, 0.012, 40), M.housing, 0, -0.006, 0, false)); g.add(m(new THREE.CircleGeometry(0.105, 40).rotateX(Math.PI / 2), M.grille, 0, -0.0125, 0, false)); return g; } }
function wallSpk(M) { const g = new THREE.Group(); g.add(m(rb(0.11, 0.62, 0.12, 0.02), M.devDark, 0.055, 0, 0)); const f = m(new THREE.PlaneGeometry(0.1, 0.58), M.grilleDark, 0.111, 0, 0, false); f.rotation.y = Math.PI / 2; g.add(f); return g; }
function tableMic(M) { const g = new THREE.Group(); g.add(m(new THREE.CylinderGeometry(0.055, 0.06, 0.028, 32), M.devDark, 0, 0.014, 0)); g.add(m(new THREE.CircleGeometry(0.05, 32).rotateX(-Math.PI / 2), M.grilleDark, 0, 0.0285, 0, false)); g.add(m(new THREE.TorusGeometry(0.057, 0.0025, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#35c5d8' }), 0, 0.022, 0, false)); return g; }
function crestronButton(M) { // Crestron AirMedia poga: melns apaļš disks ar zaļu LED gredzenu un USB-C vadu
  const g = new THREE.Group(), blk = new THREE.MeshStandardMaterial({ color: '#1d1e20', roughness: 0.5 }), led = new THREE.MeshBasicMaterial({ color: '#3cff5a' });
  g.add(m(new THREE.CylinderGeometry(0.04, 0.041, 0.012, 48), blk, 0, 0.006, 0));
  g.add(m(new THREE.CylinderGeometry(0.0412, 0.0412, 0.0025, 48, 1, true), led, 0, 0.0095, 0, false));
  g.add(m(new THREE.CylinderGeometry(0.039, 0.04, 0.006, 48), blk, 0, 0.0138, 0, false));
  for (const [x, z] of [[-0.014, 0.01], [0.012, -0.012]]) g.add(m(new THREE.TorusGeometry(0.004, 0.0009, 6, 20).rotateX(Math.PI / 2), led, x, 0.0172, z, false));
  g.add(m(rb(0.075, 0.005, 0.01, 0.0025), blk, 0.075, 0.003, 0));
  g.add(m(rb(0.016, 0.006, 0.009, 0.002), new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: 0.3, metalness: 0.4 }), 0.12, 0.003, 0));
  return g; }
function shareButton(M) { // Barco ClickShare poga: melns noapaļots kvadrāts, pelēks gredzens, mazā poga, USB-C vads
  const g = new THREE.Group(), blk = new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.55 }), gry = new THREE.MeshStandardMaterial({ color: '#8a8d91', roughness: 0.4 });
  g.add(m(rb(0.07, 0.014, 0.07, 0.012), blk, 0, 0.007, 0));
  g.add(m(new THREE.TorusGeometry(0.02, 0.0022, 8, 40).rotateX(Math.PI / 2), gry, -0.004, 0.0142, 0.004, false));
  g.add(m(new THREE.CylinderGeometry(0.018, 0.018, 0.002, 32), blk, -0.004, 0.0142, 0.004, false));
  g.add(m(new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 20), blk, 0.022, 0.0155, -0.022, false));
  g.add(m(rb(0.07, 0.006, 0.009, 0.003), blk, 0.065, 0.004, 0.0));
  g.add(m(rb(0.016, 0.006, 0.01, 0.002), new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: 0.3, metalness: 0.4 }), 0.105, 0.004, 0));
  return g; }
function touchPanel(tex, M) { const g = new THREE.Group(), p = new THREE.Group(); p.rotation.z = 0.5; p.position.y = 0.09;
  p.add(m(rb(0.02, 0.18, 0.27, 0.008), M.devDark, 0, 0, 0)); const s = m(new THREE.PlaneGeometry(0.25, 0.16), screenMat(tex), 0.0105, 0, 0, false); s.rotation.y = Math.PI / 2; p.add(s);
  g.add(p); g.add(m(rb(0.12, 0.02, 0.16, 0.008), M.devDark, -0.02, 0.01, 0)); return g; }
function wallTouch(tex, M) { const g = new THREE.Group(); g.add(m(rb(0.03, 0.18, 0.27, 0.008), M.devDark, 0.015, 0, 0)); const s = m(new THREE.PlaneGeometry(0.25, 0.16), screenMat(tex), 0.0305, 0, 0, false); s.rotation.y = Math.PI / 2; g.add(s); return g; }
function scheduler(M) { const g = new THREE.Group(); g.add(m(rb(0.025, 0.14, 0.21, 0.008), M.devLight, 0.0125, 0, 0)); const s = m(new THREE.PlaneGeometry(0.18, 0.11), screenMat(TX.schedulerUI(true)), 0.0255, 0, 0, false); s.rotation.y = Math.PI / 2; g.add(s);
  for (const z of [-0.108, 0.108]) g.add(m(new THREE.BoxGeometry(0.02, 0.12, 0.004), new THREE.MeshBasicMaterial({ color: '#33d17a' }), 0.012, 0, z, false)); return g; }

function fovCone(origin, dir, fovDeg, range, M, L, W) { // kameras redzeslauks galda augstumā, apgriezts pie sienām
  const half = (fovDeg / 2) * Math.PI / 180, a0 = Math.atan2(-dir.z, dir.x), y = 0.79, pts = [new THREE.Vector3(origin.x, y, origin.z)];
  for (let k = 0; k <= 48; k++) { const a = a0 - half + (2 * half * k) / 48, dx = Math.cos(a), dz = -Math.sin(a); let t = range;
    if (dx > 1e-6) t = Math.min(t, (L - 0.05 - origin.x) / dx); if (dx < -1e-6) t = Math.min(t, (0.05 - origin.x) / dx);
    if (dz > 1e-6) t = Math.min(t, (W / 2 - 0.05 - origin.z) / dz); if (dz < -1e-6) t = Math.min(t, (-W / 2 + 0.05 - origin.z) / dz);
    pts.push(new THREE.Vector3(origin.x + dx * t, y, origin.z + dz * t)); }
  const g = new THREE.Group(), idx = []; for (let k = 1; k < pts.length - 1; k++) idx.push(0, k, k + 1);
  const geo = new THREE.BufferGeometry().setFromPoints(pts); geo.setIndex(idx);
  const o = new THREE.Mesh(geo, M.cone); o.renderOrder = 5; g.add(o);
  const ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map((p) => p.clone().setY(y + 0.003))), M.coneEdge); ln.renderOrder = 6; g.add(ln);
  return g;
}

export const MICS = ['table', 'ceiling', 'gooseneck'];
export const CAMS = { custom: ['videobar', 'ptz', 'table'], rally: ['videobar', 'ptz'], owl: ['table', 'videobar'] };
export function screenType(st) { const ok = st.ceiling === 'open' ? ['pendant', 'wall', 'frame'] : ['recessed', 'wall', 'frame']; return ok.includes(st.pscreen) ? st.pscreen : 'frame'; }
export const SCREEN_TYPES = (st) => (st.ceiling === 'open' ? ['pendant', 'wall', 'frame'] : ['recessed', 'wall', 'frame']);

/* Izvieto iekārtas. Atgriež Group ar apakšgrupām pēc id (redzamību pārslēdz app). */
export function placeEquipment({ st, lay, rec, M, room, showFov }) {
  const root = new THREE.Group(), G = {}, { L, W, H } = st; const grp = (id) => (G[id] = G[id] || Object.assign(new THREE.Group(), { name: id })); EQUIPMENT.forEach((id) => root.add(grp(id)));
  const d = rec.disp, plat = st.platform, room_ = st.layout === 'classroom' || st.layout === 'theatre';
  let bottom = 1.0, top = 2.0, dispW = 1.2, dispZ = 0;
  const T1 = TX.screenUI(plat, plat === 'byod' ? 'content' : 'gallery'), T2 = TX.screenUI(plat, 'content');
  // --- displeji ---
  if (d.kind === 'display') {
    const { w, h } = dims(d.inch); bottom = Math.max(0.92, Math.min(1.15, H - 0.35 - h)); const cy = bottom + h / 2; top = bottom + h;
    const gap = 0.01; dispW = d.count * w + (d.count - 1) * gap;
    if (d.ia && d.ia.some((v) => v)) { bottom = Math.max(0.8, Math.min(0.92, H - 0.25 - h)); top = bottom + h; }
    for (let i = 0; i < d.count; i++) { const ia = d.ia && d.ia[i], o = display(d.inch, ia || (i === 1 && !d.ia?.some((v) => v)) ? T2 : T1, M), z = -dispW / 2 + w / 2 + i * (w + gap); o.position.set(0.06, bottom + h / 2, z); grp(ia ? 'interactive' : 'display').add(o);
      if (ia) grp('interactive').add(m(rb(0.07, 0.025, Math.min(0.6, w * 0.4), 0.008), M.devDark, 0.09, bottom - 0.03, z)); }
  } else if (d.kind === 'interactive') {
    const { w, h } = dims(d.inch); bottom = Math.max(0.75, Math.min(0.9, H - 0.2 - h)); top = bottom + h; dispW = w; // pie sienas, ērtā skāriena augstumā
    const o = display(d.inch, TX.screenUI(plat, 'content'), M); o.position.set(0.06, bottom + h / 2, 0); grp('interactive').add(o);
    grp('interactive').add(m(rb(0.07, 0.025, Math.min(0.6, w * 0.4), 0.008), M.devDark, 0.09, bottom - 0.03, 0));
  } else if (d.kind === 'led') {
    const w = d.widthM, h = d.heightM || w * 9 / 16; bottom = Math.max(0.75, Math.min(1.1, H - 0.2 - h)); top = bottom + h; dispW = w;
    const g = grp('led'); g.add(m(rb(0.1, h + 0.03, w + 0.03, 0.005), M.bezel, 0.07, bottom + h / 2, 0)); const s = m(new THREE.PlaneGeometry(w, h), screenMat(TX.ledCabinet()), 0.121, bottom + h / 2, 0, false); s.rotation.y = Math.PI / 2; g.add(s);
  } else if (d.kind === 'projector') {
    const w = d.widthM, h = d.heightM || w / 1.6; top = Math.min(H - 0.2, (room_ ? 1.0 : 0.85) + h + 0.15); bottom = top - h; dispW = w;
    const g = grp('projector'), fr = 0.07, ps = screenType(st); // ekrāna veids: rāmja / sienas / griestos iebūvēts / griestos iekārts
    if (ps === 'frame') { for (const [yy, hh, zz, ww] of [[top + fr / 2, fr, 0, w + 2 * fr], [bottom - fr / 2, fr, 0, w + 2 * fr], [bottom + h / 2, h, -(w / 2 + fr / 2), fr], [bottom + h / 2, h, w / 2 + fr / 2, fr]]) g.add(m(rb(0.04, hh, ww, 0.004), M.bezel, 0.07, yy, zz)); }
    else {
      const caseW = w + 0.25, drop = (y0) => { if (y0 - top > 0.02) g.add(m(new THREE.BoxGeometry(0.004, y0 - top, w + 0.04), M.bezel, 0.1, (y0 + top) / 2, 0, false)); };
      g.add(m(new THREE.BoxGeometry(0.004, 0.06, w + 0.04), M.bezel, 0.1, top + 0.03, 0, false)); g.add(m(new THREE.BoxGeometry(0.004, 0.05, w + 0.04), M.bezel, 0.1, bottom - 0.025, 0, false));
      g.add(m(rb(0.03, 0.03, w + 0.06, 0.01), M.devDark, 0.1, bottom - 0.065, 0)); // apakšējā svara līste
      if (ps === 'wall') { const yC = Math.min(H - 0.1, top + 0.15); g.add(m(rb(0.12, 0.12, caseW, 0.02), M.devLight, 0.08, yC, 0)); drop(yC - 0.06); }
      else if (ps === 'recessed') { g.add(m(rb(0.2, 0.012, caseW, 0.003), M.devLight, 0.16, H - 0.006, 0)); g.add(m(new THREE.BoxGeometry(0.01, 0.004, caseW - 0.05), M.bezel, 0.1, H - 0.013, 0, false)); drop(H - 0.012); }
      else { const yC = H - 0.12; g.add(m(rb(0.13, 0.13, caseW, 0.02), M.devLight, 0.14, yC, 0)); for (const zz of [-caseW / 2 + 0.15, caseW / 2 - 0.15]) g.add(m(new THREE.CylinderGeometry(0.003, 0.003, H - yC, 6), M.mullion, 0.14, (H + yC) / 2, zz, false)); drop(yC - 0.065); }
    }
    const scr = m(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: TX.screenUI(plat, 'content'), roughness: 0.9, emissive: '#ffffff', emissiveMap: TX.screenUI(plat, 'content'), emissiveIntensity: 0.55 }), 0.075, bottom + h / 2, 0, false); scr.rotation.y = Math.PI / 2; g.add(scr);
    const px = Math.min(L - 1, d.throwM || w * 1.5); const pj = new THREE.Group(); pj.position.set(px, H - 0.45, 0);
    pj.add(m(rb(0.5, 0.17, 0.48, 0.03), M.devLight, 0, 0, 0)); pj.add(m(new THREE.CylinderGeometry(0.06, 0.065, 0.05, 28).rotateZ(Math.PI / 2), M.lens, -0.27, 0, 0.1)); pj.add(m(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 10), M.mullion, 0, 0.26, 0)); g.add(pj);
  }
  { // dublējošie displeji uz sānu sienām (signāls caur dalītāju)
    const si = W > 9 ? 75 : 65, { w: sw, h: sh } = dims(si), sx = clamp(L * 0.45, sw / 2 + 0.6, L - sw / 2 - 0.6);
    for (const s of [-1, 1]) { const o = display(si, T2, M); o.rotation.y = s < 0 ? -Math.PI / 2 : Math.PI / 2; o.position.set(sx, Math.max(1.3, Math.min(1.6, H - 0.3 - sh)) + sh / 2, s * (W / 2 - 0.06)); grp('sideDisp').add(o); }
    grp('splitter').add(m(rb(0.2, 0.04, 0.12, 0.005), M.devDark, 0.3, 0.02, -W / 2 + 0.4)); }
  // --- gooseneck mikrofoni: pie sēdvietām uz galda, bez galdiem uz lekternas ---
  if (lay.tables && lay.tables.length) { const step = lay.seats.length > 12 ? 2 : 1; lay.seats.forEach((s, i) => { if (i % step) return; const dx = Math.cos(s.a), dz = -Math.sin(s.a), o = gooseneck(M); o.position.set(s.x + dx * 0.62, 0.742, s.z + dz * 0.62); o.rotation.y = s.a; grp('gooseneck').add(o); }); }
  else { const lx = lay.extras.lectern || { x: 0.9, z: W / 2 - 1.0 }, o = gooseneck(M); o.position.set(lx.x + 0.05, 1.12, lx.z); grp('gooseneck').add(o); }
  // --- Owl Labs 360° kamera galda centrā ---
  if (lay.tables && lay.tables.length) { const t = lay.tables[0], cnt = lay.seats.length > 10 ? 2 : 1;
    for (let i = 0; i < cnt; i++) { const o = owlCam(M), off = cnt === 2 ? (i ? 1 : -1) * (t.len || 1) / 4 : 0; o.position.set(t.x + off, 0.74, t.z || 0); grp('owl').add(o); } }
  // --- kameras ---
  const showCone = (origin, dir, fov, range) => { if (showFov) root.add(fovCone(origin, dir, fov, range, M, L, W)); };
  const seatFar = lay.seats.length ? Math.max(...lay.seats.map((s) => s.x)) + 0.5 : L * 0.7;
  const side = d.kind === 'projector'; // projekcijas gadījumā kameras ekrāna sānos, ne virs/zem ekrāna
  const sideZ = Math.min(W / 2 - 0.25, dispW / 2 + 0.3), camY = Math.min(H - 0.3, Math.max(1.3, bottom + (top - bottom) * 0.4)), aim = Math.atan2(sideZ, Math.max(1, (lay.seats.length ? lay.seats.reduce((a, s) => a + s.x, 0) / lay.seats.length : L / 2)));
  if (side) {
    const vb = videobar(0.7, M); vb.position.set(0.07, camY - 0.25, sideZ); vb.rotation.y = aim; grp('videobar').add(vb);
    const pz = ptz(M, true); pz.position.set(0.12, camY, sideZ); pz.rotation.y = aim; grp('ptz').add(pz); grp('ptz').add(m(rb(0.22, 0.012, 0.22, 0.004), M.devLight, 0.12, camY - 0.006, sideZ));
  } else if (!room_) {
    const vb = videobar(dispW > 1.6 ? 0.92 : 0.7, M); vb.position.set(0.07, bottom - 0.09, dispZ); grp('videobar').add(vb);
    const pz = ptz(M); pz.position.set(0.04, bottom - 0.2, dispZ); grp('ptz').add(pz); grp('ptz').add(m(rb(0.2, 0.012, 0.22, 0.004), M.devDark, 0.08, bottom - 0.206, dispZ));
  } else {
    const pz = ptz(M, true); pz.position.set(0.05, top + 0.12, 0); grp('ptz').add(pz); grp('ptz').add(m(rb(0.2, 0.012, 0.22, 0.004), M.devLight, 0.08, top + 0.114, 0));
  }
  const rp = ptz(M, true); rp.rotation.set(Math.PI, Math.PI, 0); rp.position.set(L - 0.35, H - 0.02, 0); grp('ptzRear').add(rp);
  { const tx = room_ ? L * 0.4 : L * 0.42; for (const sideZ of [-1, 1]) { const z = sideZ * (W / 2 - 0.18), y = Math.min(H - 0.4, 2.15); const c = ptz(M, true); c.position.set(0.18, y, z); c.rotation.y = Math.atan2(z, tx - 0.18); grp('ptzSide').add(c); grp('ptzSide').add(m(rb(0.16, 0.012, 0.16, 0.004), M.devLight, 0.18, y - 0.006 - 0.01, z)); } }
  if (showFov) {
    const on = (id) => (st.eq && id in st.eq ? st.eq[id] : rec.on.has(id)), o = new THREE.Vector3(0.15, 0, side ? sideZ : 0), dr = side ? new THREE.Vector3(Math.cos(aim), 0, -Math.sin(aim)) : new THREE.Vector3(1, 0, 0), rng = Math.min(seatFar, L - 0.2);
    if (on('videobar')) showCone(o, dr, 120, rng); else if (on('ptz')) showCone(o, dr, 80, rng);
    if (on('ptzSide')) for (const s of [-1, 1]) { const z = s * (W / 2 - 0.18), tx = room_ ? L * 0.4 : L * 0.42, a = Math.atan2(z, tx - 0.18); showCone(new THREE.Vector3(0.18, 0, z), new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), 95, rng); }
  }
  // --- audio ---
  const xs = lay.seats.map((s) => s.x), zs = lay.seats.map((s) => s.z);
  const x0 = xs.length ? Math.min(...xs) : 1, x1 = xs.length ? Math.max(...xs) : L - 1, zSpan = zs.length ? Math.max(...zs) - Math.min(...zs) : 2;
  const mx = Math.max(1, Math.ceil((x1 - x0) / 3.6)), mz = zSpan > 5 ? 2 : 1;
  for (let i = 0; i < mx; i++) for (let j = 0; j < mz; j++) { const cm = ceilingMic(M, st.ceiling === 'open'); cm.position.set(mx === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * (i + 0.5) / mx, H, mz === 1 ? 0 : (j - 0.5) * zSpan * 0.55); grp('ceilingMic').add(cm); }
  const sp = Math.max(2.4, 2 * (H - 1.2)), sx = Math.max(1, Math.round(L / sp)), sz = Math.max(1, Math.round(W / sp));
  for (let i = 0; i < sx; i++) for (let j = 0; j < sz; j++) { const s = ceilingSpk(M, st.ceiling === 'open'); s.position.set((i + 0.5) * L / sx, H, (j + 0.5) * W / sz - W / 2 + (sz === 1 ? (W > 3.5 ? 0.9 : 0) : 0)); grp('ceilingSpk').add(s); }
  for (const s of [-1, 1]) { const ws = wallSpk(M); ws.position.set(0.0, Math.min(H - 0.5, (bottom + top) / 2), s * (dispW / 2 + 0.3)); grp('wallSpk').add(ws); }
  // galda iekārtas
  const main = lay.tables.find((t) => t.kind !== 'desk') || null;
  if (main) {
    const along = main.rot ? 0 : 1, len = main.len;
    const pods = Math.max(1, Math.ceil(lay.placed / 6));
    for (let i = 0; i < pods; i++) { const p = tableMic(M); p.position.set(main.x - len / 2 + len * (i + 0.5) / pods, 0.742, main.z); grp('tableMic').add(p); }
    const sb = st.shareB === 'crestron' ? crestronButton(M) : shareButton(M); sb.position.set(main.x - len / 2 + Math.min(0.5, len * 0.2), 0.742, main.z + (main.dep > 1 ? 0.18 : 0.1)); grp('share').add(sb);
    if (st.layout === 'u') sb.position.set(lay.tables[2].x - 0.05, 0.742, -0.4);
  }
  // vadības panelis: pēc noklusējuma pie sienas blakus durvīm; ar lekternu uz lekternas
  const door = room.walls.back.userData.door, lecOn = room_ && !!st.lectern;
  if (lecOn) { const lx = lay.extras.lectern || { x: Math.min(0.75, Math.max(0.5, lay.front - 0.55)), z: W / 2 - 0.55 }; const tp = touchPanel(TX.touchUI(plat), M); tp.position.set(lx.x + 0.02, 1.1, lx.z); tp.rotation.y = Math.PI; grp('touch').add(tp); if (!main) { const sb = shareButton(M); sb.position.set(lx.x + 0.02, 1.1, lx.z - 0.18); grp('share').add(sb); } }
  else if (main) { const tp = touchPanel(TX.touchUI(plat), M); if (st.layout === 'u') tp.position.set(lay.tables[2].x - 0.05, 0.742, 0.4); else tp.position.set(main.x - main.len / 2 + Math.min(0.45, main.len * 0.18), 0.742, main.z - (main.dep > 1 ? 0.2 : 0.1)); { let best = null, bd = 1e9; for (const s of lay.seats) { const d = (s.x - tp.position.x) ** 2 + (s.z - tp.position.z) ** 2; if (d < bd) { bd = d; best = s; } } tp.rotation.y = best ? Math.atan2(-(best.z - tp.position.z), best.x - tp.position.x) : 0; } grp('touch').add(tp); } // uz galda, ekrāns vērsts tajā pašā virzienā kā displejs
  else { const wt = wallTouch(TX.touchUI(plat), M); wt.position.set(0, 1.2, Math.min(W / 2 - 0.3, dispW / 2 + 0.45)); grp('touch').add(wt); } // pie sienas blakus displejam
  // telpu rezervācijas panelis pie durvīm (koridora pusē)
   const sc = scheduler(M); sc.position.set(L + 0.065, 1.4, door.z - door.w / 2 - 0.2); grp('scheduler').add(sc);
  return { root, groups: G, mount: { bottom, top, dispW } };
}
