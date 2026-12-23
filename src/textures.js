// Procedūrālās PBR tekstūras (krāsa, raupjums, normāles), ģenerētas pārlūkā bez ārējiem failiem.
import * as THREE from 'three';

let RES = 1024;
export function setTextureResolution(r) { RES = r; }

/* ---------- troksnis ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function makeNoise(seed, period) {
  const r = rng(seed), P = period, g = new Float32Array(P * P);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => { // periodisks vērtību troksnis, lai tekstūras atkārtojas bez šuvēm
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const x0 = ((xi % P) + P) % P, y0 = ((yi % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = g[y0 * P + x0], b = g[y0 * P + x1], c = g[y1 * P + x0], d = g[y1 * P + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function fbm(n, x, y, oct = 4) { let s = 0, a = 0.5, f = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f); t += a; a *= 0.5; f *= 2; } return s / t; }
const hex = (c) => { const v = new THREE.Color(c); return [v.r * 255, v.g * 255, v.b * 255]; }; // sRGB vērtības 0..255
const clamp = (v, a = 0, b = 255) => (v < a ? a : v > b ? b : v);

/* Kopīgs ģenerators: fn(u,v) -> {h: augstums 0..1, c:[r,g,b] 0..255, r: raupjums 0..1} */
function generate(size, fn, { normalStrength = 2, wrap = true } = {}) {
  const N = size, col = new Uint8ClampedArray(N * N * 4), rough = new Uint8ClampedArray(N * N * 4), H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = fn(x / N, y / N, x, y), i = y * N + x;
    H[i] = o.h;
    col[i * 4] = o.c[0]; col[i * 4 + 1] = o.c[1]; col[i * 4 + 2] = o.c[2]; col[i * 4 + 3] = 255;
    const rv = clamp(o.r * 255); rough[i * 4] = rv; rough[i * 4 + 1] = rv; rough[i * 4 + 2] = rv; rough[i * 4 + 3] = 255;
  }
  const nor = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const xl = (x - 1 + N) % N, xr = (x + 1) % N, yu = (y - 1 + N) % N, yd = (y + 1) % N;
    const dx = (H[y * N + xr] - H[y * N + xl]) * normalStrength, dy = (H[yd * N + x] - H[yu * N + x]) * normalStrength;
    const l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    nor[i] = (-dx / l * 0.5 + 0.5) * 255; nor[i + 1] = (dy / l * 0.5 + 0.5) * 255; nor[i + 2] = (1 / l * 0.5 + 0.5) * 255; nor[i + 3] = 255;
  }
  const tex = (data, srgb) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  return { map: tex(col, true), roughnessMap: tex(rough, false), normalMap: tex(nor, false) };
}

const cache = new Map();
function cached(key, f) { if (!cache.has(key)) cache.set(key, f()); return cache.get(key); }

/* ---------- materiāli ---------- */
// Koka dēļi grīdai: dēļu rindas ar atšķirīgu toni, šķiedras, šuves.
export function woodPlanks(base, { rows = 8, contrast = 0.22, rough = 0.45, seed = 3 } = {}) {
  return cached('planks' + base + rows + contrast + rough + seed, () => {
    const n = makeNoise(seed, 64), n2 = makeNoise(seed + 7, 256), r = rng(seed + 1), B = hex(base);
    const tone = Array.from({ length: rows * 4 }, () => 0.82 + r() * 0.3), off = Array.from({ length: rows }, () => r());
    return generate(RES, (u, v) => {
      const row = Math.floor(v * rows), fv = v * rows - row;
      const uu = (u + off[row]) % 1, seg = Math.floor(uu * 2), fu = uu * 2 - seg;
      const t = tone[(row * 2 + seg) % tone.length];
      const grain = fbm(n2, uu * 6 + row * 13, fv * 60 + fbm(n, uu * 4, fv * 2) * 6, 3);
      const rings = Math.sin((grain * 9 + fbm(n, uu * 2 + row, fv) * 3) * Math.PI) * 0.5 + 0.5;
      const seam = Math.min(fv, 1 - fv) < 0.012 || Math.min(fu, 1 - fu) < 0.004 ? 1 : 0;
      const k = t * (1 + (rings - 0.5) * contrast + (grain - 0.5) * contrast * 0.8) * (seam ? 0.55 : 1);
      return { h: seam ? 0 : 0.6 + rings * 0.08 + grain * 0.1, c: [clamp(B[0] * k), clamp(B[1] * k), clamp(B[2] * k)], r: clamp(rough + (grain - 0.5) * 0.15 + (seam ? 0.3 : 0), 0, 1) };
    }, { normalStrength: 3 });
  });
}
// Vienlaidu koks (galda virsma, līstes): garas šķiedras.
export function woodGrain(base, { contrast = 0.25, rough = 0.38, seed = 11 } = {}) {
  return cached('grain' + base + contrast + rough + seed, () => {
    const n = makeNoise(seed, 64), n2 = makeNoise(seed + 3, 256), B = hex(base);
    return generate(RES, (u, v) => {
      const w = fbm(n, u * 3, v * 1.5, 3);
      const g = fbm(n2, u * 3 + w * 1.5, v * 90 + w * 3, 3);
      const rings = Math.sin((v * 16 + w * 1.4 + g * 0.9) * Math.PI * 2) * 0.5 + 0.5;
      const k = 1 + (rings - 0.5) * contrast + (g - 0.5) * contrast;
      return { h: 0.5 + rings * 0.06 + g * 0.08, c: [clamp(B[0] * k), clamp(B[1] * k), clamp(B[2] * k)], r: clamp(rough + (g - 0.5) * 0.12, 0, 1) };
    }, { normalStrength: 2 });
  });
}
// Audums: auduma pinums ar mikro variāciju (krēsli, akustiskie paneļi).
export function fabric(base, { scale = 90, rough = 0.92, seed = 5, melange = 0.08 } = {}) {
  return cached('fab' + base + scale + rough + seed + melange, () => {
    const n = makeNoise(seed, 256), B = hex(base), S = scale;
    return generate(RES / 2, (u, v) => {
      const wx = Math.sin(u * S * Math.PI * 2), wy = Math.sin(v * S * Math.PI * 2);
      const over = (Math.floor(u * S) + Math.floor(v * S)) % 2 ? wx : wy;
      const m = fbm(n, u * 40, v * 40, 2);
      const k = 1 + over * 0.06 + (m - 0.5) * melange * 2;
      return { h: 0.5 + over * 0.25, c: [clamp(B[0] * k), clamp(B[1] * k), clamp(B[2] * k)], r: rough };
    }, { normalStrength: 1.2 });
  });
}
// Filcs: mīksts, smalks troksnis (akustiskās plāksnes).
export function felt(base, { seed = 9 } = {}) {
  return cached('felt' + base + seed, () => {
    const n = makeNoise(seed, 256), B = hex(base);
    return generate(RES / 2, (u, v) => { const m = fbm(n, u * 64, v * 64, 3); const k = 0.94 + m * 0.12; return { h: m, c: [clamp(B[0] * k), clamp(B[1] * k), clamp(B[2] * k)], r: 0.97 }; }, { normalStrength: 1.5 });
  });
}
// Paklājflīzes: smalks cilpu tekstūrs ar flīžu virzienu maiņu.
export function carpet(base, { seed = 4, tiles = 4 } = {}) {
  return cached('carpet' + base + seed + tiles, () => {
    const n = makeNoise(seed, 256), n2 = makeNoise(seed + 1, 32), B = hex(base);
    return generate(RES, (u, v) => {
      const tx = Math.floor(u * tiles), ty = Math.floor(v * tiles), alt = (tx + ty) % 2;
      const a = alt ? u : v, b = alt ? v : u;
      const line = Math.sin(a * 600) * 0.5 + 0.5, m = fbm(n, u * 120, v * 120, 2), big = n2(u * 8, v * 8);
      const k = 0.9 + line * 0.08 + (m - 0.5) * 0.25 + (big - 0.5) * 0.06 + b * 0;
      return { h: line * 0.3 + m * 0.7, c: [clamp(B[0] * k), clamp(B[1] * k), clamp(B[2] * k)], r: 0.98 };
    }, { normalStrength: 2.5 });
  });
}
// Pulēts betons / mikrocements.
export function concrete(base, { seed = 21, rough = 0.42 } = {}) {
  return cached('conc' + base + seed + rough, () => {
    const n = makeNoise(seed, 64), n2 = makeNoise(seed + 5, 256), r = rng(seed), B = hex(base);
    const pores = new Set(); for (let i = 0; i < 900; i++) pores.add(Math.floor(r() * RES) * RES + Math.floor(r() * RES));
    return generate(RES, (u, v, x, y) => {
      const big = fbm(n, u * 4, v * 4, 4), fine = fbm(n2, u * 60, v * 60, 2), pore = pores.has(y * RES + x);
      const k = 0.88 + big * 0.2 + (fine - 0.5) * 0.08 - (pore ? 0.25 : 0);
      return { h: big * 0.3 + fine * 0.2 - (pore ? 0.3 : 0), c: [clamp(B[0] * k), clamp(B[1] * k), clamp(B[2] * k)], r: clamp(rough + (big - 0.5) * 0.25, 0, 1) };
    }, { normalStrength: 1.2 });
  });
}
// Krāsota siena: gandrīz gluda, ar ļoti vieglu faktūru.
export function paint(base, { seed = 2 } = {}) {
  return cached('paint' + base + seed, () => {
    const n = makeNoise(seed, 256), B = hex(base);
    return generate(RES / 2, (u, v) => { const m = fbm(n, u * 90, v * 90, 3); const k = 0.985 + m * 0.03; return { h: m, c: [clamp(B[0] * k), clamp(B[1] * k), clamp(B[2] * k)], r: 0.88 }; }, { normalStrength: 0.6 });
  });
}
// Āda: smalkas poras un krokas.
export function leather(base, { seed = 13 } = {}) {
  return cached('leather' + base + seed, () => {
    const n = makeNoise(seed, 256), n2 = makeNoise(seed + 2, 64), B = hex(base);
    return generate(RES / 2, (u, v) => { const c = 1 - Math.abs(fbm(n, u * 70, v * 70, 2) * 2 - 1); const big = fbm(n2, u * 6, v * 6, 3); const k = 0.9 + big * 0.16 - c * 0.06; return { h: 1 - c * 0.6 + big * 0.2, c: [clamp(B[0] * k), clamp(B[1] * k), clamp(B[2] * k)], r: clamp(0.42 + c * 0.2 + (big - 0.5) * 0.1, 0, 1) }; }, { normalStrength: 2.2 });
  });
}
// Perforēts metāls (griestu mikrofoni, skaļruņu režģi).
export function perforated(base, { holes = 40 } = {}) {
  return cached('perf' + base + holes, () => {
    const B = hex(base);
    return generate(256, (u, v) => { const fx = (u * holes) % 1 - 0.5, fy = (v * holes) % 1 - 0.5, d = Math.hypot(fx, fy); const hole = d < 0.28; const k = hole ? 0.25 : 1; return { h: hole ? 0 : 1, c: [B[0] * k, B[1] * k, B[2] * k], r: hole ? 0.9 : 0.4 }; }, { normalStrength: 1 });
  });
}
// Matēts plastmasas / pulvera krāsojums ar mikro faktūru.
export function powder(base, rough = 0.55) {
  return cached('powder' + base + rough, () => {
    const n = makeNoise(31, 256), B = hex(base);
    return generate(256, (u, v) => { const m = fbm(n, u * 80, v * 80, 2); return { h: m, c: B, r: clamp(rough + (m - 0.5) * 0.1, 0, 1) }; }, { normalStrength: 0.5 });
  });
}

/* ---------- ekrāna un skata attēli (CanvasTexture) ---------- */
// willReadFrequently: programmatūras kanva, ko Chrome neiztīra fona cilnēs; ja konteksts tomēr tiek atjaunots tukšs, pārzīmējam.
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  c.addEventListener('contextrestored', () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; }); return t; }

const PLAT = {
  teams: { name: 'Microsoft Teams Rooms', a: '#6264a7', bg: '#1f1f2b' },
  zoom: { name: 'Zoom Rooms', a: '#2d8cff', bg: '#16181d' },
  meet: { name: 'Google Meet', a: '#34a853', bg: '#202124' },
  byod: { name: 'BYOD', a: '#c4a53a', bg: '#121418' },
  hybrid: { name: 'Hybrid', a: '#c4a53a', bg: '#15181c' },
};
const people = ['#c9a27e', '#8d5b3e', '#e0b896', '#a8785a', '#f0c9a6', '#6b4a36', '#d7a88a', '#b88a6b', '#9c6b50'];
function person(g, x, y, w, h, i) {
  const grad = g.createLinearGradient(x, y, x, y + h); grad.addColorStop(0, ['#3a4656', '#4a3f3a', '#2f4a45', '#463a52'][i % 4]); grad.addColorStop(1, '#1b1e24');
  g.fillStyle = grad; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, y + h * 0.62, w, h * 0.38);
  const cx = x + w / 2, s = Math.min(w, h);
  g.fillStyle = ['#2b3442', '#5b4636', '#33433f', '#4a4150', '#3d3d3d'][i % 5];
  g.beginPath(); g.ellipse(cx, y + h * 0.98, s * 0.34, s * 0.3, 0, Math.PI, 0); g.fill();
  g.fillStyle = people[i % people.length]; g.beginPath(); g.ellipse(cx, y + h * 0.5, s * 0.13, s * 0.16, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = ['#2a1d16', '#5a3a22', '#141010', '#7a5a3a', '#3a2a20'][i % 5]; g.beginPath(); g.ellipse(cx, y + h * 0.4, s * 0.14, s * 0.09, 0, Math.PI, 0); g.fill();
}
export function screenUI(platform, kind = 'gallery', W = 1024, Hh = 576) {
  return cached('scr' + platform + kind + W, () => canvasTex(W, Hh, (g, w, h) => {
    const P = PLAT[platform] || PLAT.byod;
    g.fillStyle = P.bg; g.fillRect(0, 0, w, h);
    if (kind === 'content') {
      g.fillStyle = '#f5f5f3'; g.fillRect(w * 0.04, h * 0.06, w * 0.92, h * 0.86);
      g.fillStyle = '#1d1f24'; g.font = `600 ${h * 0.06}px Arial,sans-serif`; g.fillText('Q4 2026', w * 0.08, h * 0.17);
      g.fillStyle = '#8a8f98'; g.font = `${h * 0.032}px Arial,sans-serif`; g.fillText('Projekta pārskats · Project review', w * 0.08, h * 0.23);
      const bars = [0.35, 0.5, 0.42, 0.66, 0.58, 0.8, 0.72];
      bars.forEach((b, i) => { g.fillStyle = i === bars.length - 2 ? P.a : '#c9ccd2'; const bx = w * 0.08 + i * w * 0.07, bh = h * 0.5 * b; g.fillRect(bx, h * 0.84 - bh, w * 0.045, bh); });
      g.strokeStyle = '#e2e4e8'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(w * 0.62, h * (0.32 + i * 0.12)); g.lineTo(w * 0.9, h * (0.32 + i * 0.12)); g.stroke(); }
      g.fillStyle = P.a; g.beginPath(); g.arc(w * 0.76, h * 0.62, h * 0.0, 0, 7); g.fill();
      return;
    }
    // galerija
    const cols = 3, rows = 2, pad = w * 0.012, top = h * 0.07, bot = h * 0.13, tw = (w - pad * (cols + 1)) / cols, th = (h - top - bot - pad * (rows + 1)) / rows;
    let k = 0; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = pad + c * (tw + pad), y = top + pad + r * (th + pad); g.save(); g.beginPath(); g.roundRect(x, y, tw, th, 10); g.clip(); person(g, x, y, tw, th, k++); g.restore(); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `600 ${h * 0.035}px Arial,sans-serif`; g.fillText(P.name, pad * 2, h * 0.05);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `${h * 0.03}px Arial,sans-serif`; g.textAlign = 'right'; g.fillText('10:30', w - pad * 2, h * 0.05); g.textAlign = 'left';
    const bw = h * 0.07, by = h - bot / 2; [0, 1, 2, 3].forEach((i) => { g.fillStyle = i === 3 ? '#d93a3a' : 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(w / 2 + (i - 1.5) * bw * 1.6, by, bw / 2, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = P.a; g.fillRect(0, 0, w, h * 0.006);
  }));
}
export function touchUI(platform) {
  return cached('touch' + platform, () => canvasTex(512, 340, (g, w, h) => {
    const P = PLAT[platform] || PLAT.byod; g.fillStyle = '#16181d'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '600 26px Arial'; g.fillText('10:30', 24, 44);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '16px Arial'; g.fillText(P.name, 24, 70);
    [['#fff', 0], [P.a, 1], ['#fff', 2]].forEach(([c, i]) => { g.fillStyle = i === 1 ? P.a : 'rgba(255,255,255,.1)'; g.beginPath(); g.roundRect(24 + i * 160, 150, 140, 140, 18); g.fill(); });
  }));
}
export function schedulerUI(free = true) {
  return cached('sched' + free, () => canvasTex(256, 160, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = free ? '#2fb36b' : '#d94a3a'; g.fillRect(0, 0, w, 10); g.fillStyle = '#fff'; g.font = '600 22px Arial'; g.fillText(free ? 'Brīvs · Free' : 'Aizņemts', 16, 60); g.fillStyle = '#aaa'; g.font = '16px Arial'; g.fillText('11:00 – 12:00', 16, 92); }));
}
export function ledCabinet() {
  return cached('led', () => canvasTex(512, 288, (g, w, h) => { const t = screenUI('hybrid', 'content').image; g.drawImage(t, 0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (let x = 0; x <= w; x += w / 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += h / 4.5) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }));
}
// Skats aiz loga: debesis un tāli izplūduši nami (pilsētas ainava pēc pusdienlaika).
export function outsideView() {
  return cached('outside', () => canvasTex(2048, 640, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#9fc3e0'); sky.addColorStop(0.55, '#dce9f1'); sky.addColorStop(1, '#eef2f2'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const r = rng(77); g.filter = 'blur(3px)';
    for (let layer = 0; layer < 3; layer++) { for (let x = 0; x < w;) { const bw = 60 + r() * 200, bh = h * (0.18 + r() * 0.3) * (1 - layer * 0.25); const c = 200 - layer * 35 + r() * 20; g.fillStyle = `rgb(${c - 10},${c},${c + 12})`; g.fillRect(x, h - bh - layer * 8, bw, bh); g.fillStyle = 'rgba(255,255,255,.25)'; for (let wy = h - bh + 10; wy < h - 20; wy += 18) for (let wx = x + 8; wx < x + bw - 8; wx += 16) if (r() > 0.4) g.fillRect(wx, wy - layer * 8, 8, 9); x += bw + r() * 30; } }
    g.filter = 'blur(6px)'; g.fillStyle = '#7f9a77'; for (let x = 0; x < w; x += 40) { g.beginPath(); g.arc(x, h - 10, 30 + r() * 30, 0, Math.PI * 2); g.fill(); }
    g.filter = 'none';
  }));
}
// Mīksta ēna zem objektiem (kontakta ēna / ambient occlusion imitācija).
export function blobShadow() {
  return cached('blob', () => canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }));
}
export function rectShadow() {
  return cached('rect', () => canvasTex(256, 256, (g, w) => { g.filter = 'blur(26px)'; g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(40, 40, w - 80, w - 80); g.filter = 'none'; }));
}
export function edgeGradient() { // stūru AO joslai: tumšs pie malas, caurspīdīgs prom
  return cached('edge', () => canvasTex(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0.38)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
}
export function whiteboard() {
  return cached('wb', () => canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#fbfbfa'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b5fa8'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 60); g.bezierCurveTo(120, 30, 180, 110, 260, 70); g.stroke(); g.strokeStyle = '#2a2a2a'; g.strokeRect(300, 50, 140, 80); g.beginPath(); g.moveTo(320, 160); g.lineTo(430, 160); g.stroke(); }));
}
