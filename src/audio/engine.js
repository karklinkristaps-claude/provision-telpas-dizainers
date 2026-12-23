// Skaņas sistēmas aprēķinu dzinējs. Nav atkarīgs no 3D vai lietotāja saskarnes, tāpēc to var testēt atsevišķi (test/audio.test.mjs).
// Metodes:
//  • skaļruņu skaits un izvietojums griestos — Bose Professional "In-Ceiling Loudspeakers Design Guide" (LSD = (H − L) × M, režģis no ½ LSD);
//  • tiešās skaņas līmenis — L = jutība + 10·lg(P) − 20·lg(r) + virziena vājinājums (enerģētiski summējot visus skaļruņus);
//  • pastiprinātāja izmērs — vajadzīgā jauda × 1,10 (Bose rokasgrāmata); 70/100 V līnijā slodze = atzaru summa;
//  • atbalss laiks — Sabīna formula ar tipiskām literatūras absorbcijas vērtībām (aptuveni, nav mērījums).
// Katrs rezultāts norāda, vai vērtība ir no ražotāja datu lapas (verified), aprēķināta (calc) vai pieņēmums (assumption).

import { SPEAKERS, AMPS, GUIDE_MULT, GUIDE_HEIGHT, GUIDE_AMP_HEADROOM, BOSE_DESIGN_GUIDE, speakerById } from './db.js';

export const lg = (x) => Math.log10(x);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sumDb = (arr) => 10 * lg(arr.reduce((s, l) => s + Math.pow(10, l / 10), 0));

// --- Telpu tipi: tipisks fona troksnis (dBA) un atbalss laika mērķis (s). Pieņēmumi, ko klients var mainīt. ---
export const ROOM_TYPES = {
  conference: { noise: 40, use: 'speech', listener: 'seated', density: 'min', rt: 0.6 },
  office: { noise: 45, use: 'bgm', listener: 'seated', density: 'edge', rt: 0.6 },
  classroom: { noise: 45, use: 'speech', listener: 'seated', density: 'min', rt: 0.6 },
  restaurant: { noise: 60, use: 'bgm', listener: 'seated', density: 'min', rt: 0.9 },
  retail: { noise: 55, use: 'bgm', listener: 'standing', density: 'edge', rt: 1.0 },
  lobby: { noise: 55, use: 'bgm', listener: 'standing', density: 'edge', rt: 1.2 },
  church: { noise: 35, use: 'speech', listener: 'seated', density: 'min', rt: 1.6 },
  gym: { noise: 65, use: 'fgm', listener: 'standing', density: 'min', rt: 1.2 },
  outdoor: { noise: 55, use: 'bgm', listener: 'standing', density: 'min', rt: 0 },
};

// --- Lietojuma mērķi: vidējais programmas līmenis virs fona trokšņa (dB) un rezerve pīķiem (dB). ---
// bgm +5 dB — Bose rokasgrāmatas piemērs fona mūzikai; runai un paziņojumiem +10 dB, priekšplāna mūzikai +10 dB — ProVision pieņēmums.
export const USES = {
  bgm: { above: 5, headroom: 6, music: true, src: 'bose' },
  fgm: { above: 10, headroom: 6, music: true, src: 'assumption' },
  speech: { above: 10, headroom: 6, music: false, src: 'assumption' },
  paging: { above: 10, headroom: 6, music: false, src: 'assumption' },
  mixed: { above: 10, headroom: 6, music: true, src: 'assumption' },
};

// --- Virsmu materiāli: vidējais absorbcijas koeficients 500 Hz–1 kHz (tipiskas vērtības no akustikas literatūras; aptuveni). ---
export const MATERIALS = {
  concrete: 0.02, plaster: 0.03, gypsum: 0.06, brick: 0.04, glass: 0.12, wood: 0.08, woodpanel: 0.12,
  acousticTile: 0.65, acousticPanel: 0.85, carpet: 0.3, vinyl: 0.03, tiles: 0.02, curtains: 0.45,
};
const PERSON_ABS = 0.45; // m² Sabīna uz cilvēku (tipiska vērtība)

export function reverbTime({ L, W, H, walls = 'gypsum', ceiling = 'acousticTile', floor = 'carpet', people = 0, outdoor = false }) {
  if (outdoor) return null;
  const V = L * W * H, Sw = 2 * (L + W) * H, Sc = L * W, Sf = L * W;
  const A = Sw * (MATERIALS[walls] ?? 0.05) + Sc * (MATERIALS[ceiling] ?? 0.05) + Sf * (MATERIALS[floor] ?? 0.05) + people * PERSON_ABS;
  return { t: 0.161 * V / A, V, A, kind: 'calc' };
}

// --- Virziena vājinājums: pārklājuma leņķis datu lapā ir definēts pie −6 dB (Bose rokasgrāmata). Starp asi un robežu pieņemts kvadrātisks kritums. ---
export function offAxisDb(theta, ca) { const half = (ca * Math.PI / 180) / 2; return Math.max(-24, -6 * Math.pow(theta / half, 2)); }

// Tiešās skaņas līmenis punktā no viena skaļruņa (dB SPL). sp = { x, y, z, aim: [ax, ay, az] vienības vektors }, P vatos.
export function levelAt(spec, sp, P, x, y, z) {
  const dx = x - sp.x, dy = y - sp.y, dz = z - sp.z, r = Math.max(0.3, Math.hypot(dx, dy, dz));
  const cos = clamp((dx * sp.aim[0] + dy * sp.aim[1] + dz * sp.aim[2]) / r, -1, 1);
  return spec.sens + 10 * lg(Math.max(P, 1e-6)) - 20 * lg(r) + offAxisDb(Math.acos(cos), spec.ca);
}

// Līmeņu karte klausīšanās plaknē (ar 1 W uz skaļruni; citām jaudām pieskaita 10·lg(P)).
export function coverageGrid(spec, speakers, { L, W, listenerH, inset = 0.5, step = 0.25 }) {
  const cells = [], xs = [], zs = [];
  for (let x = inset; x <= L - inset + 1e-9; x += step) xs.push(x);
  for (let z = -W / 2 + inset; z <= W / 2 - inset + 1e-9; z += step) zs.push(z);
  if (!xs.length) xs.push(L / 2); if (!zs.length) zs.push(0);
  let min = Infinity, max = -Infinity, sum = 0;
  for (const x of xs) for (const z of zs) {
    const l = sumDb(speakers.map((s) => levelAt(spec, s, 1, x, listenerH, z)));
    cells.push({ x, z, l }); min = Math.min(min, l); max = Math.max(max, l); sum += l;
  }
  return { cells, min, max, avg: sum / cells.length, spread: max - min, step };
}

// --- Bose rokasgrāmatas izvietojums griestos: LSD = (H − L) × M; pirmais ½ LSD no stūra; rindas ārpus perimetra izmet; atlikušās centrē. ---
export function lsd(mountH, listenerH, woofer, density) { return Math.max(0.5, (mountH - listenerH) * GUIDE_MULT[woofer][density]); }
export function gridAxis(len, s) {
  let n = 0; while (s / 2 + n * s < len) n++; n = Math.max(1, n);
  const span = (n - 1) * s, start = (len - span) / 2; return Array.from({ length: n }, (_, i) => start + i * s);
}
export function layoutCeiling({ L, W, mountH, listenerH, woofer, density }) {
  const s = lsd(mountH, listenerH, woofer, density), xs = gridAxis(L, s), zs = gridAxis(W, s).map((z) => z - W / 2);
  const out = []; for (const x of xs) for (const z of zs) out.push({ x, y: mountH, z, aim: [0, -1, 0] });
  return { speakers: out, spacing: s };
}

// Sienas skaļruņi uz garajām sienām, vērsti uz telpas vidu klausītāja augstumā. Skaitu palielina, līdz pārklājums ir pietiekami vienmērīgs.
export function layoutSurface({ L, W, H, listenerH, spec, maxSpread = 6, bothWalls }) {
  const h = clamp(Math.min(H - 0.3, 3), 2.2, 6), walls = bothWalls ?? W >= 5 ? [-1, 1] : [-1];
  let best = null;
  for (let n = 1; n <= 16; n++) {
    const sp = [];
    for (const side of walls) for (let i = 0; i < n; i++) {
      const x = L * (i + 0.5) / n, z = side * (W / 2 - 0.15), tx = x, tz = walls.length === 2 ? 0 : W / 2 * 0.35, ty = listenerH;
      const v = [tx - x, ty - h, tz - z], m = Math.hypot(...v); sp.push({ x, y: h, z, aim: v.map((c) => c / m) });
    }
    const g = coverageGrid(spec, sp, { L, W, listenerH, step: 0.5 });
    if (!best || g.spread < best.g.spread - 0.5) best = { sp, g, n };
    if (g.spread <= maxSpread && n * walls.length >= 2) return { speakers: sp, spacing: L / n, mountH: h };
  }
  return { speakers: best.sp, spacing: L / best.n, mountH: h };
}

// --- Montāžas augstums pēc veida ---
export function mountHeight(mount, H) {
  if (mount === 'ceiling') return H;
  if (mount === 'pendant') return H < 2.7 ? H - 0.15 : clamp(H - 0.6, 2.6, 6); // piekares garums: pieņēmums
  return clamp(Math.min(H - 0.3, 3), 2.2, 6);
}

// --- Atzara izvēle 70/100 V: mazākais atzars, kas dod vajadzīgo jaudu; ja nepietiek — lielākais un atzīme. ---
export function pickTap(taps, needW) {
  const t = [...taps].sort((a, b) => a - b); const ok = t.find((x) => x >= needW - 1e-9);
  return ok != null ? { tap: ok, enough: true } : { tap: t[t.length - 1], enough: false };
}

// --- Pastiprinātāja plāns ---
// 70/100 V: kanāla slodze = atzaru summa, nedrīkst pārsniegt kanāla jaudu / 1,10. Zemā pretestība: paralēli tik skaļruņu, lai slodze ≥ min. pretestība.
export function planAmp({ count, tapW, spec, dist, needW, preferMixer = false }) {
  const plans = [];
  for (const a of AMPS) {
    if (dist === 'lowZ' ? a.type === 'hz' : a.type === 'lz') continue;
    if (dist === 'lowZ') {
      const perCh = Math.max(1, Math.floor(spec.z / (a.minZ || 4)));
      const chNeeded = Math.ceil(count / perCh), units = Math.ceil(chNeeded / a.ch), zLoad = spec.z / Math.min(perCh, count);
      const pChAt = zLoad >= 8 && a.pCh8 ? a.pCh8 : a.pCh, perSpk = pChAt / Math.min(perCh, count);
      plans.push({ amp: a, units, channels: chNeeded, perCh, zLoad, perSpk, loading: null, ok: perSpk >= needW, total: units * a.ch * a.pCh });
    } else {
      const limit = (a.share ? Math.min(a.pMaxCh, a.share) : a.pCh) / GUIDE_AMP_HEADROOM;
      const perCh = Math.floor(limit / tapW); if (perCh < 1) continue;
      let chNeeded = Math.ceil(count / perCh), units = Math.ceil(chNeeded / a.ch), load = count * tapW;
      if (a.share) { units = Math.max(units, Math.ceil(load * GUIDE_AMP_HEADROOM / a.share)); chNeeded = Math.max(chNeeded, 1); }
      const capacity = a.share ? units * a.share : units * a.ch * a.pCh;
      plans.push({ amp: a, units, channels: chNeeded, perCh, load, loading: load / capacity, maxChLoad: Math.min(count, perCh) * tapW, chCap: a.share ? Math.min(a.pMaxCh, a.share) : a.pCh, ok: true, total: capacity });
    }
  }
  const ok = plans.filter((p) => p.ok);
  ok.sort((p, q) => (p.loading > 0.8) - (q.loading > 0.8) || p.units - q.units || (preferMixer ? (q.amp.mixer ? 1 : 0) - (p.amp.mixer ? 1 : 0) : 0) || p.total - q.total);
  return ok[0] || null;
}

// --- Modeļu atlase ---
export function candidates({ mount, outdoor, H, use }) {
  return SPEAKERS.filter((s) => (mount === 'auto' || s.mount === mount) && (!outdoor || s.spec.outdoor) && (s.spec.taps100.length || s.spec.taps70.length || mount === 'surface')
    && (s.mount !== 'ceiling' || (H >= 2.4 && H <= 10)) && !(USES[use]?.music && s.spec.lf > 80));
}
const RANK = ['DM2C-LP', 'FS2C', 'DM3C', 'FS4CE', 'DM5C', 'DM6C', 'DM8C', 'FS2P', 'DM3P', 'DM5P', 'DM6PE', 'DML88P', 'FS2SE', 'DM3SE', 'FS4SE', 'DM5SE', 'DM6SE', 'DM8SE', 'DM12SE'];

// =====================================================================================
// Galvenā funkcija: no telpas un prasībām izveido sistēmu un pārbaudes.
// input: { L, W, H, type, outdoor, ceiling ('suspended'|'open'), mount ('auto'|'ceiling'|'pendant'|'surface'), model (id vai null),
//          use, noise, listener ('seated'|'standing'), density ('edge'|'min'|'c2c'), dist ('100V'|'70V'|'lowZ'), walls, ceilMat, floor, people }
// =====================================================================================
export function design(inp) {
  const t = ROOM_TYPES[inp.type] || ROOM_TYPES.conference;
  const use = inp.use || t.use, U = USES[use] || USES.bgm, noise = inp.noise ?? t.noise, listenerH = (inp.listener || t.listener) === 'standing' ? 1.5 : 1.0;
  const density = inp.density || t.density, dist = inp.dist || '100V', outdoor = !!inp.outdoor, L = inp.L, W = inp.W, H = inp.H;
  const target = noise + U.above, required = target + U.headroom;
  let mount = inp.mount || 'auto';
  if (mount === 'auto') mount = outdoor ? 'surface' : inp.ceiling === 'open' ? 'pendant' : 'ceiling';
  if (mount === 'ceiling' && inp.ceiling === 'open' && !outdoor) mount = 'pendant';

  const build = (spk, dens = density) => {
    const mH = mountHeight(spk.mount, H);
    const lay = spk.mount === 'surface' ? layoutSurface({ L, W, H, listenerH, spec: spk.spec }) : layoutCeiling({ L, W, mountH: mH, listenerH, woofer: spk.woofer, density: dens });
    const grid = coverageGrid(spk.spec, lay.speakers, { L, W, listenerH });
    const taps = dist === '70V' ? spk.spec.taps70 : spk.spec.taps100;
    const loss0 = dist === 'lowZ' || !taps.length ? 0 : 1; // transformatora zudumi 1–2 dB (Bose); izmanto 1 dB
    const needW = Math.pow(10, (required + loss0 - grid.min) / 10); // jauda uz skaļruni, lai vājākajā vietā sasniegtu vajadzīgo līmeni
    let tapW, enough, perSpkW;
    if (dist === 'lowZ' || !taps.length) { const amp = planAmp({ count: lay.speakers.length, tapW: 0, spec: spk.spec, dist: 'lowZ', needW }); perSpkW = amp ? Math.min(amp.perSpk, spk.spec.pBose) : 0; tapW = null; enough = perSpkW >= needW; }
    else { const p = pickTap(taps, needW); tapW = p.tap; enough = p.enough; perSpkW = tapW; }
    const loss = loss0;
    const lmin = grid.min + 10 * lg(perSpkW || 1e-6) - loss, lmax = grid.max + 10 * lg(perSpkW || 1e-6) - loss;
    return { spk, dens, mountH: lay.mountH ?? mH, lay, grid, needW, tapW, perSpkW, enough, lmin, lmax, avg: grid.avg + 10 * lg(perSpkW || 1e-6) - loss, dist: dist === 'lowZ' || !taps.length ? 'lowZ' : dist };
  };

  // Ja pārklājums nav pietiekami vienmērīgs (> 6 dB), izmanto nākamo Bose blīvuma pakāpi (malu pie malas → minimāla pārklāšanās → centrs pie centra).
  const DENS = ['edge', 'min', 'c2c'];
  const buildBest = (spk) => {
    if (inp.densityFixed || spk.mount === 'surface') return build(spk);
    let r = build(spk, density);
    for (let i = DENS.indexOf(density) + 1; r.grid.spread > 6 && i < DENS.length; i++) { const n = build(spk, DENS[i]); if (n.grid.spread < r.grid.spread) r = n; }
    return r;
  };
  let chosen;
  if (inp.model && speakerById(inp.model)) chosen = buildBest(speakerById(inp.model));
  else {
    const list = candidates({ mount, outdoor, H, use }).sort((a, b) => RANK.indexOf(a.id) - RANK.indexOf(b.id));
    const inRange = list.filter((s) => s.mount !== 'ceiling' || (H >= GUIDE_HEIGHT[s.woofer][0] && H <= GUIDE_HEIGHT[s.woofer][1]));
    const pool = inRange.length ? inRange : list;
    for (const s of pool) { const r = buildBest(s); if (r.enough && r.grid.spread <= 6) { chosen = r; break; } if (!chosen || r.lmin > chosen.lmin) chosen = r; }
  }
  if (!chosen) return { error: 'no-speaker', input: inp };

  const n = chosen.lay.speakers.length;
  const amp = planAmp({ count: n, tapW: chosen.tapW || 0, spec: chosen.spk.spec, dist: chosen.dist, needW: chosen.needW, preferMixer: n <= 6 });
  const rt = reverbTime({ L, W, H, walls: inp.walls, ceiling: inp.ceilMat || (inp.ceiling === 'open' ? 'concrete' : 'acousticTile'), floor: inp.floor, people: inp.people || 0, outdoor });
  const res = { input: inp, use, noise, target, required, listenerH, density: chosen.dens, mount: chosen.spk.mount, speaker: chosen.spk, count: n, positions: chosen.lay.speakers, spacing: chosen.lay.spacing,
    mountH: chosen.mountH, tapW: chosen.tapW, perSpkW: chosen.perSpkW, dist: chosen.dist, levels: { min: chosen.lmin, max: chosen.lmax, avg: chosen.avg, spread: chosen.grid.spread },
    grid: chosen.grid, amp, rt, rtTarget: t.rt };
  res.checks = validate(res);
  res.status = res.checks.some((c) => c.level === 'red') ? 'red' : res.checks.some((c) => c.level === 'yellow') ? 'yellow' : 'green';
  return res;
}

// =====================================================================================
// Pārbaudes: zaļš — atbilst, dzeltens — pieņemams ar ierobežojumiem, sarkans — jālabo.
// =====================================================================================
export function validate(r) {
  const c = [], s = r.speaker.spec, ref = r.speaker.tds, add = (level, code, data = {}) => c.push({ level, code, ...data });
  const outdoor = !!r.input.outdoor;
  // Vide
  if (outdoor && !s.outdoor) add('red', 'indoorOnly', { ref }); else add('green', outdoor ? 'outdoorOk' : 'envOk', { ref, ip: s.ip });
  // Montāžas augstums (Bose rokasgrāmata griestu skaļruņiem)
  if (r.speaker.mount === 'ceiling') {
    const [a, b] = GUIDE_HEIGHT[r.speaker.woofer];
    if (r.mountH < 2.4 || r.mountH > 10) add('red', 'heightUnsupported', { h: r.mountH, ref: BOSE_DESIGN_GUIDE });
    else if (r.mountH < a || r.mountH > b) add('yellow', 'heightOutside', { h: r.mountH, a, b, ref: BOSE_DESIGN_GUIDE });
    else add('green', 'heightOk', { h: r.mountH, a, b, ref: BOSE_DESIGN_GUIDE });
  }
  // Skaņas līmenis
  if (r.levels.min < r.target) add('red', 'splLow', { min: r.levels.min, target: r.target });
  else if (r.levels.min < r.required - 0.5) add('yellow', 'splHeadroom', { min: r.levels.min, required: r.required });
  else add('green', 'splOk', { min: r.levels.min, required: r.required });
  // Vienmērīgums
  const sp = r.levels.spread;
  add(sp <= 6 ? 'green' : sp <= 10 ? 'yellow' : 'red', 'uniformity', { spread: sp });
  // Zemās frekvences mūzikai
  if (USES[r.use]?.music && s.lf > 80) add('yellow', 'bass', { lf: s.lf, ref }); else add('green', 'bassOk', { lf: s.lf, ref });
  // Pastiprinātājs
  if (!r.amp) add('red', 'noAmp');
  else if (r.dist === 'lowZ') {
    if (r.count > 8) add('yellow', 'lowZMany', { n: r.count });
    if (r.amp.perSpk > s.pBose * 1.0001) add('yellow', 'ampOverSpeaker', { p: r.amp.perSpk, pmax: s.pBose, ref });
    add('green', 'lowZOk', { z: r.amp.zLoad, perCh: r.amp.perCh, ref: r.amp.amp.tds });
  } else {
    const ld = r.amp.loading, chLd = r.amp.maxChLoad / r.amp.chCap;
    if (chLd > 1 / GUIDE_AMP_HEADROOM + 1e-9) add('red', 'ampOver', { ld: chLd, ref: BOSE_DESIGN_GUIDE });
    else if (ld > 0.8) add('yellow', 'ampHigh', { ld, ref: BOSE_DESIGN_GUIDE });
    else add('green', 'ampOk', { ld, ref: BOSE_DESIGN_GUIDE });
    if (r.tapW > s.pBose) add('red', 'tapOverSpeaker', { ref });
  }
  // Atbalss laiks
  if (r.rt) {
    const tt = r.rtTarget || 0.8, rt = r.rt.t;
    if (r.use === 'speech' || r.use === 'paging' || r.use === 'mixed') add(rt <= tt * 1.25 ? 'green' : rt <= tt * 2 ? 'yellow' : 'red', 'reverb', { rt, target: tt });
    else add(rt <= tt * 1.6 ? 'green' : 'yellow', 'reverb', { rt, target: tt });
  }
  return c;
}
