// Interjera stili un to PBR materiāli.
import * as THREE from 'three';
import * as TX from './textures.js';

export const STYLES = {
  corporate: {
    name: { lv: 'Modern korporatīvs', en: 'Modern corporate' },
    floor: { kind: 'carpet', color: '#8a8c8f', m: 2 }, wall: '#efede8', ceiling: '#f4f3f0',
    slat: '#a57a52', slatBack: '#4a4540', felt: '#5d6670',
    top: { kind: 'wood', color: '#9c7353', rough: 0.32 }, metal: '#1d1e20',
    chair: { model: 'task', uph: 'fabric', color: '#5d6168', shell: '#2a2a2c', frame: 'alu' },
    light: { k: 4000, env: 0.75, sun: 2.4, amb: 0.5, exp: 1.12, strips: 1 },
    credenza: '#cfcac2', plant: true,
  },
  scandinavian: {
    name: { lv: 'Minimālistisks skandināvu', en: 'Minimalist Scandinavian' },
    floor: { kind: 'planks', color: '#c9a77e', m: 2.4 }, wall: '#f2f0eb', ceiling: '#f7f6f3',
    slat: '#c7a57d', slatBack: '#d9d6cf', felt: '#b9b4aa',
    top: { kind: 'wood', color: '#d1b088', rough: 0.42 }, metal: '#f0efec',
    chair: { model: 'task', uph: 'fabric', color: '#9da19f', shell: '#e7e5e0', frame: 'white' },
    light: { k: 3500, env: 0.85, sun: 2.6, amb: 0.55, exp: 1.15, strips: 1 },
    credenza: '#e8e4dc', plant: true,
  },
  executive: {
    name: { lv: 'Valdes zāle', en: 'Executive boardroom' },
    floor: { kind: 'planks', color: '#8a6446', m: 2.4, rows: 6 }, wall: '#e3dccf', ceiling: '#efebe4',
    slat: '#7a5435', slatBack: '#3a3430', felt: '#3c3833',
    top: { kind: 'wood', color: '#6a4429', rough: 0.18 }, metal: '#2a2522',
    chair: { model: 'exec', uph: 'leather', color: '#1f1a17', shell: '#111', frame: 'chrome' },
    light: { k: 3000, env: 0.65, sun: 2.2, amb: 0.42, exp: 1.1, strips: 1 },
    credenza: '#6a4429', plant: true,
  },
  creative: {
    name: { lv: 'Radošā telpa', en: 'Creative meeting room' },
    floor: { kind: 'concrete', color: '#b5b3ad', m: 3 }, wall: '#f1efe9', ceiling: '#f4f3f0',
    slat: '#d8b88e', slatBack: '#c45c3c', felt: '#c45c3c',
    top: { kind: 'wood', color: '#dcc29b', rough: 0.5 }, metal: '#262626',
    chair: { model: 'task', uph: 'fabric', color: '#ffffff', shell: '#202020', frame: 'black', mix: ['#d9a62b', '#2f7f7a', '#c45c3c', '#3d4f7c', '#8a9a5b'] },
    light: { k: 4000, env: 0.8, sun: 2.4, amb: 0.55, exp: 1.12, strips: 1 },
    credenza: '#2f7f7a', plant: true,
  },
  training: {
    name: { lv: 'Mācību telpa', en: 'Training room' },
    floor: { kind: 'carpet', color: '#8792a3', m: 2 }, wall: '#f3f3f1', ceiling: '#f7f7f5',
    slat: '#cfcac1', slatBack: '#e4e2dd', felt: '#7a8798',
    top: { kind: 'laminate', color: '#d6c9b0', rough: 0.45 }, metal: '#9aa0a6',
    chair: { model: 'stack', uph: 'fabric', color: '#2f4a6b', shell: '#2b2b2b', frame: 'chrome' },
    light: { k: 4800, env: 0.7, sun: 2.0, amb: 0.5, exp: 1.05, strips: 2 },
    credenza: '#d9d6cf', plant: false,
  },
};

function texSet(set, metres) { // klonē tekstūras ar savu atkārtojumu (attēls paliek kopīgs GPU)
  const o = {}; for (const k of ['map', 'roughnessMap', 'normalMap']) { const t = set[k].clone(); t.repeat.set(1 / metres, 1 / metres); t.needsUpdate = true; o[k] = t; } return o;
}
const std = (p) => new THREE.MeshStandardMaterial(p);
const phys = (p) => new THREE.MeshPhysicalMaterial(p);

export function buildMaterials(style) {
  const S = STYLES[style] || STYLES.corporate, M = {};
  const f = S.floor;
  const ft = f.kind === 'planks' ? TX.woodPlanks(f.color, { rows: f.rows || 8 }) : f.kind === 'carpet' ? TX.carpet(f.color) : TX.concrete(f.color);
  M.floor = std({ ...texSet(ft, f.m), roughness: 1, normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: f.kind === 'concrete' ? 0.8 : 0.5 });
  M.wall = std({ ...texSet(TX.paint(S.wall), 2), roughness: 1, normalScale: new THREE.Vector2(0.3, 0.3) });
  M.ceiling = std({ ...texSet(TX.paint(S.ceiling), 2), roughness: 1 });
  M.slat = std({ ...texSet(TX.woodGrain(S.slat, { rough: 0.55 }), 1.2), roughness: 1 });
  M.slatBack = std({ ...texSet(TX.felt(S.slatBack), 0.6), roughness: 1 });
  M.felt = std({ ...texSet(TX.felt(S.felt), 0.6), roughness: 1 });
  const t = S.top;
  if (t.kind === 'laminate') M.top = phys({ ...texSet(TX.powder(t.color, t.rough), 0.5), roughness: 1, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  else M.top = phys({ ...texSet(TX.woodGrain(t.color, { rough: t.rough }), 2), roughness: 1, clearcoat: t.rough < 0.25 ? 0.8 : 0.3, clearcoatRoughness: t.rough < 0.25 ? 0.08 : 0.3 });
  M.metal = std({ color: S.metal, roughness: 0.35, metalness: 0.85 });
  const ch = S.chair;
  M.uph = ch.uph === 'leather' ? std({ ...texSet(TX.leather(ch.color), 0.25), roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8) })
    : std({ ...texSet(TX.fabric(ch.color), 0.12), roughness: 1, normalScale: new THREE.Vector2(0.7, 0.7) });
  M.shell = std({ color: ch.shell, roughness: 0.55 });
  M.frame = ch.frame === 'chrome' ? std({ color: '#e8e8e8', roughness: 0.12, metalness: 1 }) : ch.frame === 'alu' ? std({ color: '#c9cbce', roughness: 0.3, metalness: 1 })
    : ch.frame === 'white' ? std({ color: '#efefec', roughness: 0.4, metalness: 0.2 }) : std({ color: '#1b1b1b', roughness: 0.45, metalness: 0.4 });
  M.caster = std({ color: '#151515', roughness: 0.5 });
  M.credenza = phys({ ...texSet(TX.woodGrain(S.credenza, { contrast: 0.12, rough: 0.5 }), 1.5), roughness: 1, clearcoat: 0.2 });
  // Kopīgie materiāli (nemainās starp stiliem)
  M.glass = phys({ color: '#dfe9ec', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false });
  M.frosted = phys({ color: '#ffffff', roughness: 0.6, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  M.mullion = std({ color: '#1e1f21', roughness: 0.4, metalness: 0.6 });
  M.bezel = std({ color: '#0c0c0d', roughness: 0.3, metalness: 0.5 });
  M.devDark = std({ ...texSet(TX.powder('#1c1d1f', 0.5), 0.2), roughness: 1, metalness: 0.2 });
  M.devLight = std({ ...texSet(TX.powder('#ecebe8', 0.45), 0.2), roughness: 1 });
  M.grille = std({ ...texSet(TX.perforated('#e9e9e6', { holes: 36 }), 0.12), roughness: 1, metalness: 0.4 });
  M.grilleDark = std({ ...texSet(TX.perforated('#2a2b2d', { holes: 36 }), 0.12), roughness: 1, metalness: 0.4 });
  M.lens = phys({ color: '#05070a', roughness: 0.05, metalness: 0.2, clearcoat: 1 });
  M.ledStrip = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color(kelvin(S.light.k)), emissiveIntensity: 3.2, roughness: 0.5 });
  M.downlight = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color(kelvin(S.light.k)), emissiveIntensity: 2.5 });
  M.housing = std({ color: '#f4f4f2', roughness: 0.6 });
  M.whiteboard = phys({ map: TX.whiteboard(), roughness: 0.15, clearcoat: 1 });
  M.leaf = std({ color: '#3f6b3a', roughness: 0.6, side: THREE.DoubleSide });
  M.leaf2 = std({ color: '#557f48', roughness: 0.6, side: THREE.DoubleSide });
  M.pot = std({ color: style === 'creative' ? '#c45c3c' : '#d7d3cc', roughness: 0.7 });
  M.soil = std({ color: '#2c241d', roughness: 1 });
  M.door = phys({ ...texSet(TX.woodGrain(S.slat, { rough: 0.45 }), 2), roughness: 1, clearcoat: 0.2 });
  M.outside = new THREE.MeshBasicMaterial({ map: TX.outsideView(), toneMapped: false });
  M.corridor = std({ color: '#7d7a75', roughness: 0.9 });
  M.blob = new THREE.MeshBasicMaterial({ map: TX.blobShadow(), transparent: true, depthWrite: false, opacity: 0.9 });
  M.rectShadow = new THREE.MeshBasicMaterial({ map: TX.rectShadow(), transparent: true, depthWrite: false, opacity: 0.85 });
  M.edgeAO = new THREE.MeshBasicMaterial({ map: TX.edgeGradient(), transparent: true, depthWrite: false });
  M.cone = new THREE.MeshBasicMaterial({ color: '#f2c94c', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  M.coneEdge = new THREE.LineBasicMaterial({ color: '#f2c94c', toneMapped: false });
  M.highlight = new THREE.MeshBasicMaterial({ color: '#d9bb4f', transparent: true, opacity: 0.35, depthWrite: false });
  M.style = S;
  return M;
}

// Krāsu temperatūra (K) -> RGB (Tanner Helland tuvinājums)
export function kelvin(k) {
  const t = k / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = (v) => Math.min(255, Math.max(0, v)) / 255; return new THREE.Color(c(r), c(g), c(b));
}
