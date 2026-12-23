import * as THREE from 'three';
export function roundedRect(len, dep, r) { const s = new THREE.Shape(), x = -len / 2, y = -dep / 2; r = Math.min(r, len / 2, dep / 2);
  s.moveTo(x + r, y); s.lineTo(x + len - r, y); s.quadraticCurveTo(x + len, y, x + len, y + r); s.lineTo(x + len, y + dep - r); s.quadraticCurveTo(x + len, y + dep, x + len - r, y + dep); s.lineTo(x + r, y + dep); s.quadraticCurveTo(x, y + dep, x, y + dep - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
export function ovalShape(len, dep) { // "stadiona" ovāls ar pilniem pusapļiem galos
  const s = new THREE.Shape(), r = dep / 2, a = len / 2 - r;
  s.moveTo(-a, -r); s.lineTo(a, -r); s.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-a, r); s.absarc(-a, 0, r, Math.PI / 2, Math.PI * 1.5, false); return s; }
export function boatShape(len, dep) { // laivas forma: platāka vidū, šaurāki gali
  const s = new THREE.Shape(), e = dep * 0.36, h = len / 2, r = 0.12;
  s.moveTo(-h + r, -e); s.quadraticCurveTo(0, -dep / 2 * 1.18, h - r, -e); s.quadraticCurveTo(h, -e, h, -e + r); s.lineTo(h, e - r); s.quadraticCurveTo(h, e, h - r, e);
  s.quadraticCurveTo(0, dep / 2 * 1.18, -h + r, e); s.quadraticCurveTo(-h, e, -h, e - r); s.lineTo(-h, -e + r); s.quadraticCurveTo(-h, -e, -h + r, -e); return s; }

export function circleShape(d) { const s = new THREE.Shape(); s.absarc(0, 0, d / 2, 0, Math.PI * 2, false); return s; }
export const tableShapes = { round: (l) => circleShape(l), oval: ovalShape, boat: boatShape, rect: (l, d) => roundedRect(l, d, 0.025) };
