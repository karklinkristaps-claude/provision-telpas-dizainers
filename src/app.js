// ProVision Baltic: premium 3D konferenču telpas dizainers.
import * as THREE from 'three';
import { I18N } from './i18n.js';
import { STYLES, buildMaterials, kelvin } from './styles.js';
import { setTextureResolution } from './textures.js';
import { chairModel, tableGeometry, credenza, plant, lectern, TABLE_H } from './furniture.js';
import { LAYOUTS, AUDIO_LAYOUTS, fitLayout, capacity, defaultGap } from './layouts.js';
import { design, ROOM_TYPES, candidates } from './audio/engine.js';
import { AT } from './audio/text.js';
import { buildAudio3D, HEAT } from './audio/audio3d.js';
import { openReport } from './audio/report.js';
import { productIndex, productsFor } from './products.js';
import { buildRoom } from './room.js';
import { EQUIPMENT, recommend, placeEquipment, brands, screenType, SCREEN_TYPES, CAMS, MICS } from './equipment.js';
import { Viewer } from './viewer.js';

const CFG = window.PVRP_CONFIG || {};
const EMAIL = CFG.email || 'provision@provision.lv';
const EN = /^en/i.test(document.documentElement.lang || '') || /\/en\//.test(location.pathname) || CFG.lang === 'en';
const T = EN ? I18N.en : I18N.lv, LANG = EN ? 'en' : 'lv', A = EN ? AT.en : AT.lv;
Object.assign(T.L, A.Lx);
const MOBILE = matchMedia('(max-width: 900px)').matches || /Mobi|Android/i.test(navigator.userAgent);
setTextureResolution(MOBILE ? 512 : 1024);
const r1 = (v) => Math.round(v * 10) / 10, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- stāvoklis ---------- */
const S = { L: 5, W: 4, H: 3, N: 6, gap: 0, pscreen: 'frame', use: 'vc', kit: 'custom', cam: null, mic: null, spk: null, lectern: false, shareB: 'barco', layout: 'rect', style: 'corporate', platform: 'teams', ceiling: 'suspended', screen: 'display', dispCount: 0, dispInch: 86, eq: {}, fov: false, chairs: {}, rtype: 'conference', au: { walls: 'gypsum', ceilMat: null, floor: 'carpet' } };
// Telpu veidi: videokonferenču telpas (pilns plānotājs) un telpas, kurām plāno tikai skaņas sistēmu.
const AV_TYPES = ['conference', 'classroom'];
const audioOnly = () => !AV_TYPES.includes(S.rtype);
const RT_DEF = {
  conference: { L: 5, W: 4, H: 3, N: 6, layout: 'rect', ceiling: 'suspended', walls: 'gypsum', ceilMat: null, floor: 'carpet' },
  classroom: { L: 9, W: 7, H: 3.2, N: 24, layout: 'classroom', ceiling: 'suspended', walls: 'gypsum', ceilMat: null, floor: 'vinyl' },
  office: { L: 14, W: 9, H: 3, N: 30, layout: 'open', ceiling: 'suspended', walls: 'gypsum', ceilMat: null, floor: 'carpet' },
  restaurant: { L: 14, W: 9, H: 3.2, N: 40, layout: 'cafe', ceiling: 'suspended', walls: 'plaster', ceilMat: 'gypsum', floor: 'wood' },
  retail: { L: 20, W: 12, H: 3.6, N: 40, layout: 'open', ceiling: 'suspended', walls: 'gypsum', ceilMat: null, floor: 'tiles' },
  lobby: { L: 12, W: 9, H: 4.5, N: 30, layout: 'open', ceiling: 'suspended', walls: 'glass', ceilMat: 'gypsum', floor: 'tiles' },
  church: { L: 24, W: 12, H: 8, N: 120, layout: 'theatre', ceiling: 'suspended', walls: 'plaster', ceilMat: 'wood', floor: 'tiles' },
  gym: { L: 30, W: 18, H: 7, N: 60, layout: 'open', ceiling: 'open', walls: 'concrete', ceilMat: null, floor: 'wood' },
  outdoor: { L: 20, W: 12, H: 4, N: 60, layout: 'open', ceiling: 'open', walls: 'concrete', ceilMat: null, floor: 'concrete' },
};
const LIM = { L: [3, 60], W: [2.5, 40], H: [2.4, 12] };
function setRoomType(t) {
  const d = RT_DEF[t] || RT_DEF.conference; S.rtype = t;
  Object.assign(S, { L: d.L, W: d.W, H: d.H, N: d.N, layout: d.layout, ceiling: d.ceiling, gap: 0, eq: {}, lectern: false, use: t === 'classroom' ? 'pres' : 'vc' });
  S.au = { walls: d.walls, ceilMat: d.ceilMat, floor: d.floor };
}
function readHash() { const m = location.hash.match(/pvs=([A-Za-z0-9_-]+)/); if (!m) return; try { const o = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))); Object.assign(S, o); } catch (e) { /* nederīga saite */ } }
function hashOf() { const o = { L: S.L, W: S.W, H: S.H, N: S.N, gap: S.gap, pscreen: S.pscreen, use: S.use, kit: S.kit, cam: S.cam, mic: S.mic, spk: S.spk, lectern: S.lectern, layout: S.layout, style: S.style, platform: S.platform, ceiling: S.ceiling, screen: S.screen, dispCount: S.dispCount, dispInch: S.dispInch, eq: S.eq, chairs: S.chairs, rtype: S.rtype, au: S.au }; return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
const link = () => `${location.href.split('#')[0]}#pvs=${hashOf()}`; // tikai kopīgotai saitei
if (/#pv=/.test(location.hash)) { try { history.replaceState(null, '', location.href.split('#')[0]); } catch (e) {} } // vecās versijas automātiski saglabātā izvēle — neielādē
readHash();
productIndex(CFG.products || []);

/* ---------- saskarne ---------- */
const host = document.getElementById(CFG.mount || 'pvrd');
const icon = {
  rect: '<rect x="12" y="9" width="24" height="10" rx="1.5"/>', round: '<circle cx="24" cy="14" r="7"/>', oval: '<rect x="11" y="9" width="26" height="10" rx="5"/>', boat: '<path d="M11 14c0-3 1-5 3-5h20c2 0 3 2 3 5s-1 5-3 5H14c-2 0-3-2-3-5z" transform="matrix(1 0 0 1 0 0)"/>',
  u: '<path d="M12 7h24v14H12v-3h20V10H12z"/>', board: '<rect x="9" y="8.5" width="30" height="11" rx="1"/><rect x="14" y="13" width="20" height="2" fill="#0003"/>', modular: '<rect x="11" y="8" width="8" height="6"/><rect x="20" y="8" width="8" height="6"/><rect x="29" y="8" width="8" height="6"/><rect x="11" y="15" width="8" height="6"/><rect x="20" y="15" width="8" height="6"/><rect x="29" y="15" width="8" height="6"/>',
  classroom: '<rect x="12" y="5" width="10" height="3"/><rect x="26" y="5" width="10" height="3"/><rect x="12" y="12.5" width="10" height="3"/><rect x="26" y="12.5" width="10" height="3"/><rect x="12" y="20" width="10" height="3"/><rect x="26" y="20" width="10" height="3"/>',
  open: '<rect x="10" y="5" width="30" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 2"/>',
  cafe: [[16, 9], [32, 9], [16, 19], [32, 19]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2"/><circle cx="${x - 5}" cy="${y}" r="1.2" opacity=".6"/><circle cx="${x + 5}" cy="${y}" r="1.2" opacity=".6"/>`).join(''),
  theatre: [5, 10, 15, 20].map((y) => [13, 19, 25, 31, 37].map((x) => `<circle cx="${x}" cy="${y + 1.5}" r="1.6"/>`).join('')).join(''),
};
const svg = (k) => `<svg viewBox="0 0 48 28" aria-hidden="true"><rect x="2" y="7" width="2" height="14" rx="1" opacity=".55"/>${icon[k]}</svg>`;
const swatch = (k) => { const s = STYLES[k]; return `<span class="sw"><i style="background:${s.wall}"></i><i style="background:${s.floor.color}"></i><i style="background:${s.top.color}"></i><i style="background:${s.chair.mix ? s.chair.mix[0] : s.chair.color}"></i></span>`; };
host.classList.add('pvrd');
host.innerHTML = `
<aside class="pvrd-left" aria-label="${esc(T.room)}">
  <section data-step="1"><button type="button" class="sh" data-s="1"><b>1</b><span class="t">${T.steps[0]}</span><span class="v" id="pv-sv1"></span></button><div class="sb">
    <h5>${A.rtypeT}</h5><div class="chips rtype" id="pv-rtype">${Object.keys(A.rtype).map((k) => `<button type="button" data-v="${k}">${A.rtype[k]}</button>`).join('')}</div>
    <h5>${T.dimsT}</h5>${[['L', T.len, 3, 60], ['W', T.wid, 2.5, 40], ['H', T.hei, 2.4, 12]].map(([k, l, a, b]) => `<label class="num"><span>${l}</span><span class="inp"><input type="number" inputmode="decimal" id="pv-${k}" min="${a}" max="${b}" step="0.1"><i>${T.m}</i></span></label>`).join('')}
    <h5>${T.ceilT}</h5><div class="cards ceil" id="pv-ceil"><button type="button" data-v="suspended"><svg viewBox="0 0 64 36" aria-hidden="true"><path d="M4 6h56" stroke="currentColor" stroke-width="1.5" opacity=".5"/><path d="M6 14h52M6 14v-2M19 14v-2M32 14v-2M45 14v-2M58 14v-2" stroke="currentColor" stroke-width="2" fill="none"/><path d="M14 8v6M50 8v6" stroke="currentColor" opacity=".5"/><rect x="27" y="14" width="10" height="2.5" rx="1"/><path d="M4 33h56" stroke="currentColor" opacity=".35"/></svg><span>${T.ceil.suspended}</span><small>${T.ceilD.suspended}</small></button><button type="button" data-v="open"><svg viewBox="0 0 64 36" aria-hidden="true"><path d="M4 6h56" stroke="currentColor" stroke-width="2"/><path d="M12 6v3M40 6v3" stroke="currentColor" opacity=".5"/><rect x="8" y="9" width="48" height="3" rx="1.5" opacity=".45"/><path d="M24 6v12M48 6v10" stroke="currentColor"/><rect x="20" y="18" width="8" height="4" rx="1"/><circle cx="48" cy="18" r="2.5"/><path d="M4 33h56" stroke="currentColor" opacity=".35"/></svg><span>${T.ceil.open}</span><small>${T.ceilD.open}</small></button></div>
    <h5>${T.layout}</h5><div class="cards" id="pv-layouts">${[...LAYOUTS, 'open', 'cafe'].map((k) => `<button type="button" data-v="${k}">${svg(k)}<span>${T.L[k]}</span></button>`).join('')}</div>
    <h5 id="pv-seatsT">${T.seats}</h5><div class="chips" id="pv-presets">${[2, 4, 6, 8, 10, 12, 16, 20, 24].map((n) => `<button type="button" data-n="${n}">${n}</button>`).join('')}</div>
    <label class="num"><span>${T.people}</span><span class="inp"><input type="number" inputmode="numeric" id="pv-N" min="2" max="200" step="1"></span></label>
    <button type="button" class="btn sec fillbtn" hidden>${T.fill}</button>
    <p class="hint" id="pv-cap"></p>
    <label class="num"><span>${T.gap}</span><span class="inp"><input type="number" inputmode="decimal" id="pv-gap" min="0.6" max="10" step="0.1"><i>${T.m}</i></span></label>
    <div id="pv-lecbox"><h5>${T.lecT}</h5><div class="chips" id="pv-lec"><button type="button" data-v="1">${T.lec.y}</button><button type="button" data-v="0">${T.lec.n}</button></div></div>
    <h5>${T.style}</h5><div class="list" id="pv-styles">${Object.keys(STYLES).map((k) => `<button type="button" data-v="${k}">${swatch(k)}<span>${STYLES[k].name[LANG]}</span></button>`).join('')}</div>
    <div id="pv-usebox"><h5>${T.useT}</h5></div><div class="chips" id="pv-use"><button type="button" data-v="vc">${T.use.vc}</button><button type="button" data-v="pres">${T.use.pres}</button></div>
    <button type="button" class="btn nextb">${T.next}</button></div></section>
  <section data-step="2"><button type="button" class="sh" data-s="2"><b>2</b><span class="t">${T.steps[1]}</span><span class="v" id="pv-sv2"></span></button><div class="sb"><div class="chips wide" id="pv-kitbox"><h5>${T.kitT}</h5><div class="chips wide" id="pv-kit">${Object.keys(T.kit).map((k) => `<button type="button" data-v="${k}">${T.kit[k]}</button>`).join('')}</div><h5>${T.camT}</h5><div class="chips wide" id="pv-cam"></div><h5>${T.platform}</h5></div><div class="chips wide" id="pv-plat">${Object.keys(T.P).map((k) => `<button type="button" data-v="${k}">${T.P[k]}</button>`).join('')}</div><p class="hint" id="pv-noplat" hidden>${T.noPlat}</p><h5>${T.micT}</h5><div class="chips wide" id="pv-mic">${MICS.map((k) => `<button type="button" data-v="${k}">${T.mic[k]}</button>`).join('')}</div><h5>${T.spkT}</h5><div class="chips" id="pv-spk"><button type="button" data-v="wall">${T.spk.wall}</button><button type="button" data-v="ceiling">${T.spk.ceiling}</button></div><p class="hint" id="pv-spkhint"></p>
    <button type="button" class="btn nextb">${T.next}</button></div></section>
  <section data-step="3"><button type="button" class="sh" data-s="3"><b>3</b><span class="t">${T.steps[2]}</span><span class="v" id="pv-sv3"></span></button><div class="sb"><div class="chips wide" id="pv-screen"><button type="button" data-v="display">${T.scrMain.disp}</button><button type="button" data-v="interactive">${T.scrMain.ia}</button><button type="button" data-v="projector">${T.scrMain.projector}</button><button type="button" data-v="led">${T.scrMain.led}</button></div>
    <div id="pv-dbox"><h5>${T.sizeT}</h5><div class="chips" id="pv-dinch">${[55, 65, 75, 86, 98].map((n) => `<button type="button" data-v="${n}">${n}″</button>`).join('')}</div><h5>${T.countT}</h5><div class="chips" id="pv-dcount"><button type="button" data-v="1">${T.dc1}</button><button type="button" data-v="2">${T.dc2}</button></div></div>
    <div id="pv-psbox" hidden><h5>${T.psT}</h5><div class="chips wide" id="pv-ps"></div></div>
    <p class="hint" id="pv-projhint" hidden></p>
    <button type="button" class="btn nextb">${T.next}</button></div></section>
  <section data-step="4"><button type="button" class="sh" data-s="4"><b>4</b><span class="t">${A.stepT}</span><span class="v" id="pv-sva"></span></button><div class="sb">
    <div id="pv-auoff" hidden><p class="hint">${A.offHint}</p><button type="button" class="btn sec" id="pv-auadd">${A.addCeil}</button></div>
    <div id="pv-auon"><p class="hint">${A.onD}</p>
      <h5>${A.useT}</h5><div class="chips wide" id="pv-auuse">${Object.keys(A.use).map((k) => `<button type="button" data-v="${k}">${A.use[k]}</button>`).join('')}</div><p class="hint" id="pv-auusehint"></p>
      <h5>${A.mountT}</h5><div class="chips wide" id="pv-aumount">${Object.keys(A.mount).map((k) => `<button type="button" data-v="${k}">${A.mount[k]}</button>`).join('')}</div>
      <h5>${A.densT}</h5><div class="chips" id="pv-audens">${Object.keys(A.dens).map((k) => `<button type="button" data-v="${k}">${A.dens[k]}</button>`).join('')}</div><p class="hint" id="pv-audenshint"></p>
      <h5>${A.listenerT}</h5><div class="chips" id="pv-aulis">${Object.keys(A.listener).map((k) => `<button type="button" data-v="${k}">${A.listener[k]}</button>`).join('')}</div>
      <label class="num"><span>${A.noiseT}</span><span class="inp"><input type="number" inputmode="numeric" id="pv-aunoise" min="25" max="90" step="1"><i>dB</i></span></label><p class="hint" id="pv-aunoisehint"></p>
      <div id="pv-aumat"><h5>${A.matT}</h5>${['walls', 'ceil', 'floor'].map((k) => `<label class="sel"><span>${A.mat[k]}</span><select id="pv-aum-${k}">${Object.keys(A.M).map((m) => `<option value="${m}">${A.M[m]}</option>`).join('')}</select></label>`).join('')}</div>
      <details class="adv"><summary>${A.advT}</summary><h5>${A.distT}</h5><div class="chips wide" id="pv-audist">${Object.keys(A.dist).map((k) => `<button type="button" data-v="${k}">${A.dist[k]}</button>`).join('')}</div><p class="hint">${A.distD}</p>
        <label class="sel"><span>${A.modelT}</span><select id="pv-aumodel"></select></label></details>
      <label class="tog"><input type="checkbox" id="pv-aucov"><span>${A.showCov}</span></label>
      <button type="button" class="btn sec" id="pv-report">${A.rep.btn}</button></div>
    <button type="button" class="btn nextb">${T.next}</button></div></section>
  <section data-step="5"><button type="button" class="sh" data-s="5"><b>5</b><span class="t">${T.steps[3]}</span><span class="v" id="pv-sv4"></span></button><div class="sb"><div class="eq" id="pv-eq"></div><div class="chips" id="pv-shb" hidden><button type="button" data-v="barco">Barco ClickShare</button><button type="button" data-v="crestron">Crestron AirMedia</button></div>
    <label class="tog"><input type="checkbox" id="pv-fov"><span>${T.fov}</span></label>
    <button type="button" class="link" id="pv-eqreset">${T.resetEq}</button>
    <button type="button" class="btn" id="pv-quote2">${T.quote}</button>
    </div></section>
</aside>
<div class="pvrd-stage" id="pv-stage">
  <div class="pvrd-loading" id="pv-loading"><div class="spin"></div><span>${T.loading}</span></div>
  <div class="ov tl"><div id="pv-badge"></div><div class="hint2">${T.rotHint}</div></div>
  <button type="button" class="mq" id="pv-mquote">${T.quote}</button>
  <div class="ov br legend" id="pv-legend" hidden><span>${A.legendT}</span>${HEAT.map(([, c], i) => `<i style="background:${c}"></i><em>${A.legend[i]}</em>`).join('')}</div>
  <div class="ov tr" id="pv-views">${Object.keys(T.views).map((k) => `<button type="button" data-view="${k}">${T.views[k]}</button>`).join('')}</div>
  <div class="ov bl" hidden><span class="lbl">${T.walls}</span><div class="seg" id="pv-wallmode"><button type="button" data-m="auto">${T.wAuto}</button><button type="button" data-m="all">${T.wAll}</button></div>
    <div class="seg" id="pv-walls">${Object.keys(T.W).filter((k) => k !== 'ceiling').map((k) => `<button type="button" data-w="${k}" aria-pressed="true">${T.W[k]}</button>`).join('')}</div></div>
  
</div>
<aside class="pvrd-right">
  <h3>${T.summary}</h3>
  <div class="tier" id="pv-tier"></div>
  <dl class="facts" id="pv-facts"></dl>
  <div class="warn" id="pv-warn" hidden></div>
  <div class="audio" id="pv-audio" hidden></div>
  <h4>${T.selected}</h4>
  <ul class="sel" id="pv-sel"></ul>
  <div class="cta">
    <button type="button" class="btn" id="pv-quote">${T.quote}</button>
    <div class="row"><button type="button" class="btn sec" id="pv-copy">${T.copy}</button><button type="button" class="btn sec" id="pv-shot">${T.shot}</button></div>
  </div>
</aside>
<div class="pvrd-modal" id="pv-modal" hidden><form class="card" id="pv-form" novalidate>
  <h3>${T.form.title}</h3><p>${T.form.lead}</p>
  <div class="grid2"><label>${T.form.name} *<input name="name" autocomplete="name" required></label><label>${T.form.company}<input name="company" autocomplete="organization"></label>
  <label>${T.form.email} *<input name="email" type="email" autocomplete="email" required></label><label>${T.form.phone}<input name="phone" type="tel" autocomplete="tel"></label></div>
  <label>${T.form.comment}<textarea name="comment" rows="3"></textarea></label>
  <label class="tog"><input type="checkbox" name="consent" required><span>${T.form.consent}</span></label>
  <p class="err" id="pv-ferr" hidden></p><pre class="sumtxt" id="pv-sumtxt" hidden></pre>
  <div class="row"><button type="button" class="btn sec" id="pv-cancel">${T.form.cancel}</button><button type="submit" class="btn" id="pv-send">${T.form.send}</button></div>
</form></div>`;
const $ = (id) => document.getElementById('pv-' + id);
const setHTML = (el, h) => { if (el.__h !== h) { el.__h = h; el.innerHTML = h; } }; // nepārzīmē pogas bez izmaiņām (citādi klikšķis var pazust)

/* ---------- 3D ---------- */
const stage = $('stage');
const V = new Viewer(stage, { mobile: MOBILE });
const scene = V.scene;
let AU = null, AU3 = null;
let world = null, eqObj = null, roomObj = null, lay = null, rec = null, chairMeshes = [], blobMesh = null, Mcache = {};
const chairModels = {};
const getModel = (k) => (chairModels[k] = chairModels[k] || chairModel(k));
const mats = (style) => (Mcache[style] = Mcache[style] || buildMaterials(style));

function disposeTree(o) { o.traverse((c) => { if (c.geometry && !c.userData.shared) c.geometry.dispose(); }); }
const eqOn = (id) => (id in S.eq ? S.eq[id] : id === 'ceilingSpk' && S.eq.wallSpk ? false : id === 'splitter' && 'sideDisp' in S.eq ? S.eq.sideDisp : rec.on.has(id));

function chairKind() { if (S.layout === 'classroom' || S.layout === 'theatre') return 'stack'; return STYLES[S.style].chair.model; }
function setChairMatrices(k = 1) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const n = lay.seats.length;
  lay.seats.forEach((s, i) => {
    const t = clamp(k * (1 + n * 0.04) - i * 0.04, 0, 1), e = 1 - Math.pow(1 - t, 3);
    p.set(s.x, (1 - e) * 0.35, s.z); q.setFromAxisAngle(up, s.a); sc.setScalar(0.85 + 0.15 * e);
    m4.compose(p, q, sc); for (const im of chairMeshes) im.setMatrixAt(i, m4);
    if (blobMesh) { m4.compose(new THREE.Vector3(s.x, 0.004, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(0.85 * e, 0.85 * e, 1)); blobMesh.setMatrixAt(i, m4); }
  });
  for (const im of chairMeshes) im.instanceMatrix.needsUpdate = true; if (blobMesh) blobMesh.instanceMatrix.needsUpdate = true;
}

function build({ animateChairs = false } = {}) {
  const M = mats(S.style), st = STYLES[S.style];
  lay = fitLayout(S.layout, S.N, S.L, S.W, S.gap);
  rec = recommend(S, lay);
  if (audioOnly()) rec.on = new Set(['ceilingSpk']); // bez videokonferences: tikai skaņas sistēma
  if (world) { scene.remove(world); disposeTree(world); }
  world = new THREE.Group(); scene.add(world);
  roomObj = buildRoom({ L: S.L, W: S.W, H: S.H, M, opts: { acoustic: true } }); world.add(roomObj.root);
  // gaismas virs darba zonas
  const kc = kelvin(st.light.k);
  const main = lay.tables.find((t) => t.kind !== 'desk');
  const room_ = S.layout === 'classroom' || S.layout === 'theatre';
  let rectN = 0; const addStrip = (x0, x1, z) => roomObj.walls.ceiling.userData.addStrip(x0, x1, z, rectN++ < (MOBILE ? 1 : 3) ? { color: kc, intensity: 9 * (st.light.strips || 1) } : null);
  if (main && !room_ && !audioOnly()) {
    const span = main.rot ? main.dep : main.len, x0 = main.x - span / 2 + 0.2, x1 = main.x + span / 2 - 0.2;
    if (S.layout === 'u') { addStrip(x0 - 0.2, lay.tables[2].x - 0.3, 0); }
    else if (main.dep > 1.25 && S.W > 4.5) { addStrip(x0, x1, -0.35); addStrip(x0, x1, 0.35); } else addStrip(x0, x1, 0);
  } else { const rows = S.W > 6 ? [-S.W / 4, S.W / 4] : [0]; for (const z of rows) addStrip(1.2, S.L - 1.0, z); }
  // galdi
  const furn = new THREE.Group(); world.add(furn);
  for (const t of lay.tables) {
    const g = tableGeometry(t), grp = new THREE.Group(); grp.position.set(t.x, 0, t.z); grp.rotation.y = t.rot;
    const mm = { top: M.top, metal: M.metal, wood: M.credenza, dark: M.devDark };
    for (const [k, geo] of Object.entries(g)) { const me = new THREE.Mesh(geo, mm[k]); me.castShadow = true; me.receiveShadow = true; grp.add(me); }
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(t.len * 1.25, t.dep * 1.35).rotateX(-Math.PI / 2), M.rectShadow); sh.position.y = 0.003; sh.renderOrder = 1; grp.add(sh);
    furn.add(grp);
  }
  // krēsli (instancēti)
  chairMeshes = []; const model = getModel(chairKind()), n = Math.max(1, lay.seats.length);
  const slotMat = { uph: M.uph, shell: M.shell, frame: M.frame, caster: M.caster };
  for (const [k, geo] of Object.entries(model)) {
    geo.userData.shared = true;
    const im = new THREE.InstancedMesh(geo, slotMat[k], n); im.count = lay.seats.length; im.castShadow = true; im.receiveShadow = true; im.userData.chairSlot = k;
    if (k === 'uph' && st.chair.mix && chairKind() !== 'stack') lay.seats.forEach((_, i) => im.setColorAt(i, new THREE.Color(st.chair.mix[i % st.chair.mix.length])));
    chairMeshes.push(im); furn.add(im);
  }
  const bg = new THREE.PlaneGeometry(0.9, 0.9); blobMesh = new THREE.InstancedMesh(bg, M.blob, n); blobMesh.count = lay.seats.length; blobMesh.renderOrder = 1; furn.add(blobMesh);
  setChairMatrices(animateChairs ? 0 : 1);
  if (animateChairs) V.animate((k) => setChairMatrices(k), 700 + lay.seats.length * 18);
  // skapītis zem ekrāna, augi, katedra
  const dispW = rec.disp.inch ? rec.disp.count * rec.disp.inch * 0.0254 * 0.87 : 2;
  if (!room_ && !audioOnly() && lay.front > 1.15 && rec.disp.kind !== 'interactive' && rec.disp.kind !== 'projector' && !(rec.disp.ia || []).some((v) => v)) { const cl = clamp(dispW * 0.9, 1.2, S.W - 2.2); const c = credenza(cl), g = new THREE.Group(); g.position.set(0.26, 0, 0);
    for (const [k, geo] of Object.entries(c)) { const me = new THREE.Mesh(geo, { credenza: M.credenza, top: M.top, metal: M.metal, dark: M.devDark }[k]); me.castShadow = me.receiveShadow = true; g.add(me); } furn.add(g); }
  if (st.plant) {
    const spots = [[S.L - 0.45, S.W / 2 - 0.45], [0.45, -S.W / 2 + 0.55]];
    spots.forEach(([x, z], i) => { if (lay.seats.some((s) => Math.hypot(s.x - x, s.z - z) < 0.9)) return; const p = plant(3 + i * 7), g = new THREE.Group(); g.position.set(x, 0, z);
      [['pot', M.pot], ['soil', M.soil], ['leafA', M.leaf], ['leafB', M.leaf2], ['stem', M.leaf]].forEach(([k, mt]) => { const me = new THREE.Mesh(p[k], mt); me.castShadow = true; me.receiveShadow = true; g.add(me); });
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), M.blob); b.position.y = 0.004; g.add(b); furn.add(g); });
  }
  const lecOn = room_ && !!S.lectern, lp = lay.extras.lectern || { x: Math.min(0.75, Math.max(0.5, lay.front - 0.55)), z: S.W / 2 - 0.55 };
  if (lecOn) { const l = lectern(), g = new THREE.Group(); g.position.set(lp.x, 0, lp.z); g.rotation.y = Math.PI;
    [['wood', M.credenza], ['top', M.top], ['metal', M.metal]].forEach(([k, mt]) => { const me = new THREE.Mesh(l[k], mt); me.castShadow = true; g.add(me); }); furn.add(g); }
  // iekārtas
  eqObj = placeEquipment({ st: S, lay, rec, M, room: roomObj, showFov: S.fov }); world.add(eqObj.root);
  // skaņas sistēma: skaļruņu izvietojums, modeļi un pārklājums no aprēķinu dzinēja
  AU = audioActive() ? design(audioInput()) : null; AU3 = null;
  if (AU && !AU.error) { const g = eqObj.groups.ceilingSpk; g.clear(); AU3 = buildAudio3D(AU, { L: S.L, W: S.W, H: S.H, showCoverage: S.au.cov, outdoor: S.rtype === 'outdoor' }); g.add(AU3.root); }
  applyEq(false);
  V.wallOverride = S.rtype === 'outdoor' ? { front: false, back: false, left: false, right: false, ceiling: false } : {};
  V.setWalls(roomObj.walls); V.setLighting(st.light, S);
  scene.background = new THREE.Color(MOBILE ? '#15171a' : '#15171a');
  V.kick(3);
}
function audioActive() { return audioOnly() || eqOn('ceilingSpk'); }
function audioInput() {
  const a = S.au;
  return { L: S.L, W: S.W, H: S.H, type: S.rtype, outdoor: S.rtype === 'outdoor', ceiling: S.ceiling, mount: a.mount || 'auto', model: a.model || null, use: a.use || undefined,
    noise: a.noise ?? undefined, listener: a.listener || undefined, density: a.density || undefined, densityFixed: !!a.density, dist: a.dist || '100V',
    walls: a.walls, ceilMat: a.ceilMat || undefined, floor: a.floor, people: S.N };
}
function applyEq(anim, changedId) {
  for (const id of EQUIPMENT) {
    const g = eqObj.groups[id]; if (!g) continue; const on = eqOn(id);
    if (id === 'acoustic') { roomObj.root.traverse((o) => { if (o.userData.part === 'acoustic') o.visible = on; }); continue; }
    if (anim && id === changedId) { if (on) { g.visible = true; g.scale.setScalar(0.001); V.animate((k) => { const e = 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2); g.scale.setScalar(Math.max(0.001, e)); }, 500); } else V.animate((k) => { g.scale.setScalar(Math.max(0.001, 1 - k)); if (k >= 1) g.visible = false; }, 260); }
    else { g.visible = on; g.scale.setScalar(1); }
  }
  V.kick();
}

/* ---------- skati ---------- */
let view = 'overview';
function setView(v, ms = 1100) {
  view = v; const { L, W, H } = S, span = Math.max(L, W * 1.2);
  host.querySelectorAll('#pv-views button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v));
  if (v === 'outside') { V.wallMode = 'all'; } else V.wallMode = wallMode;
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  if (v === 'top') V.flyTo(P(L / 2 + 0.01, span * 1.35 + H, 0.02), P(L / 2, 0, 0), ms);
  else if (v === 'seat' && lay.seats.length) { const s = lay.seats.reduce((a, b) => (b.x > a.x ? b : a)); const fx = Math.cos(s.a), fz = -Math.sin(s.a); V.flyTo(P(s.x + fx * 0.12, 1.2, s.z + fz * 0.12), P(0, 1.35, rec.disp.kind === 'display' ? 0 : 0), ms); }
  else if (v === 'entrance') { const d = roomObj.walls.back.userData.door; V.flyTo(P(L - 0.5, 1.62, clamp(d.z - 0.2, -W / 2 + 0.4, W / 2 - 0.4)), P(L * 0.25, 1.1, -W * 0.15), ms); }
  else if (v === 'outside') V.flyTo(P(L + 4.2, 1.7, W * 0.32), P(L * 0.45, 1.2, 0), ms);
  else { const k = clamp(1.3 / V.camera.aspect, 1, 2.3) * 0.92; V.flyTo(P(L * 0.48 + span * 0.62 * k, H + span * 0.6 * k, span * 0.78 * k), P(L * 0.48, 0.5, 0), ms); }
  V.kick();
}

/* ---------- saskarnes atjaunošana ---------- */
function syncUI() { $('shb').hidden = !eqOn('share'); $('shb').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === (S.shareB || 'barco')));
  for (const k of ['L', 'W', 'H']) if (document.activeElement !== $(k)) $(k).value = r1(S[k]);
  if (document.activeElement !== $('N')) $('N').value = S.N;
  host.querySelectorAll('#pv-presets button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.n === S.N));
  host.querySelectorAll('#pv-layouts button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S.layout));
  host.querySelectorAll('#pv-styles button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S.style));
  host.querySelectorAll('#pv-plat button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S.platform));
  const isP = rec.disp.kind === 'projector', cnt = rec.disp.kind === 'display' ? rec.disp.count : 1, dt = rec.disp.kind === 'interactive' || rec.disp.allIa ? 'interactive' : rec.disp.ia && rec.disp.ia.some((v) => v) ? 'mixed' : 'display';
  host.querySelectorAll('#pv-screen button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === (isP ? 'projector' : rec.disp.kind === 'led' ? 'led' : dt === 'interactive' ? 'interactive' : 'display'))); $('dbox').hidden = isP || rec.disp.kind === 'led';
  host.querySelectorAll('#pv-dinch button').forEach((b) => { b.setAttribute('aria-pressed', +b.dataset.v === rec.disp.inch); b.disabled = +b.dataset.v === 55 && dt !== 'display'; });
  host.querySelectorAll('#pv-dcount button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.v === cnt));
  host.querySelectorAll('#pv-ceil button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S.ceiling));
  $('fov').checked = S.fov;
  if (document.activeElement !== $('gap')) { $('gap').value = S.gap > 0 ? r1(S.gap) : ''; $('gap').placeholder = `${r1(defaultGap(S.layout, S.L))}`; }
  host.querySelectorAll('.fillbtn').forEach((b) => { b.hidden = !(S.layout === 'theatre' || S.layout === 'classroom'); });
  $('psbox').hidden = rec.disp.kind !== 'projector'; const pst = screenType(S); setHTML($('ps'), SCREEN_TYPES(S).map((k) => `<button type="button" data-v="${k}" aria-pressed="${k === pst}">${T.ps[k]}</button>`).join(''));
  const room_ = S.layout === 'classroom' || S.layout === 'theatre', lecOn = room_ && !!S.lectern; $('lecbox').hidden = !room_;
  host.querySelectorAll('#pv-lec button').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.v === '1') === lecOn));
  host.querySelectorAll('#pv-use button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S.use));
  host.querySelectorAll('#pv-kit button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === (S.kit || 'custom'))); $('kitbox').hidden = S.use === 'pres';
  const curCam = rec.on.has('owl') ? 'table' : rec.on.has('ptz') ? 'ptz' : rec.on.has('videobar') ? 'videobar' : '';
  setHTML($('cam'), CAMS[S.kit || 'custom'].map((k) => `<button type="button" data-v="${k}" aria-pressed="${k === curCam}">${T.cam[k]}</button>`).join(''));
  const curMic = eqOn('gooseneck') ? 'gooseneck' : eqOn('ceilingMic') ? 'ceiling' : eqOn('tableMic') ? 'table' : '';
  host.querySelectorAll('#pv-mic button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === curMic));
  const curSpk = eqOn('wallSpk') ? 'wall' : eqOn('ceilingSpk') ? 'ceiling' : '';
  host.querySelectorAll('#pv-spk button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === curSpk)); $('spkhint').textContent = curSpk === 'ceiling' ? `${T.ceilT}: ${(T.ceil[S.ceiling] || T.ceil.suspended).toLowerCase()}` : '';
  $('plat').hidden = S.use === 'pres'; $('noplat').hidden = S.use !== 'pres';
  $('sv1').textContent = `${r1(S.L)}×${r1(S.W)} m · ${lay.placed} · ${T.L[S.layout]}`; $('sv2').textContent = S.use === 'pres' ? '–' : `${S.kit && S.kit !== 'custom' ? T.kit[S.kit] + ' · ' : ''}${T.P[S.platform]}`;
  $('sv3').textContent = rec.disp.kind === 'projector' ? T.scrMain.projector : rec.disp.kind === 'led' ? T.E.led : `${rec.disp.kind === 'display' ? rec.disp.count : 1} × ${rec.disp.inch}"`; $('sv4').textContent = '';
  const ph = $('projhint'); ph.hidden = rec.disp.kind !== 'projector' && rec.disp.kind !== 'led'; if (!ph.hidden) ph.textContent = T.projSize(r1(rec.disp.widthM), rec.disp.heightM, rec.disp.diag);
  const cap = capacity(S.layout, S.L, S.W, S.gap); $('cap').textContent = T.capHint(cap);
  setHTML($('eq'), EQUIPMENT.map((id) => { const avail = !!eqObj.groups[id]?.children.length; if (!avail || id === 'acoustic') return ''; return `<label class="tog${rec.on.has(id) ? ' rec' : ''}"><input type="checkbox" data-eq="${id}" ${eqOn(id) ? 'checked' : ''}><span>${T.E[id]}</span>${rec.on.has(id) ? `<em>${T.recommended}</em>` : ''}</label>`; }).join(''));
  // kopsavilkums
  $('badge').innerHTML = `<b>${r1(S.L * S.W)} m²</b> · ${audioOnly() ? `${S.N} ${EN ? 'people' : 'cilvēki'}` : `${lay.placed} ${EN ? 'seats' : 'vietas'}`} · ${T.L[S.layout]}`;
  $('tier').textContent = audioOnly() ? A.rtype[S.rtype] : T.tier[rec.tier];
  const facts = audioOnly() ? [[A.rtypeT, A.rtype[S.rtype]], [T.room, `${r1(S.L)} × ${r1(S.W)} × ${r1(S.H)} m`], [T.area, `${r1(S.L * S.W)} m²`], [EN ? 'Volume' : 'Tilpums', `${Math.round(S.L * S.W * S.H)} m³`], [A.peopleT, String(S.N)], [T.layout, T.L[S.layout]], ...(S.rtype === 'outdoor' ? [] : [[T.ceilT, T.ceil[S.ceiling] || T.ceil.suspended]])] : [[T.room, `${r1(S.L)} × ${r1(S.W)} × ${r1(S.H)} m`], [T.area, `${r1(S.L * S.W)} m²`], [T.capacity, `${lay.placed} (${T.max} ${cap})`], [T.layout, T.L[S.layout]], [T.style, STYLES[S.style].name[LANG]], [T.useT, T.use[S.use] || T.use.vc], ...(S.use === 'pres' ? [] : [[T.platform, T.P[S.platform]]]), [T.ceilT, T.ceil[S.ceiling] || T.ceil.suspended], [T.farthest, `${r1(rec.far)} m`]];
  $('facts').innerHTML = facts.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('');
  const w = $('warn'); if (lay.placed < S.N) { w.hidden = false; w.textContent = T.fitWarn(S.N, lay.placed); } else w.hidden = true;
  $('sel').innerHTML = selected().map((i) => `<li><span class="n">${i.count > 1 ? i.count + ' × ' : ''}${esc(i.name)}</span><span class="b">${i.prods.length ? i.prods.map((p) => `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>`).join(', ') : i.page ? `<a href="${esc(i.page)}" target="_blank" rel="noopener">${esc(i.brand || '')}</a>` : esc(i.brand || '')}</span></li>`).join('');
  syncAudioUI();
}
const fx = (v) => (Math.round(v * 10) / 10).toLocaleString(EN ? 'en' : 'lv');
const pressed = (sel, v) => host.querySelectorAll(sel + ' button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(v)));
function auRows(R) { // [nosaukums, vērtība, avots: v = datu lapa, c = aprēķins, a = pieņēmums]
  const sp = R.speaker.spec, amp = R.amp;
  const spec = [[A.spec.sens, `${sp.sens} dB`, 'v'], [A.spec.maxSpl, `${sp.maxSpl} dB`, 'v'], [A.spec.ca, `${sp.ca}°`, 'v'], [A.spec.lf, `${sp.lf} Hz`, 'v'], [A.spec.p, `${sp.pBose} W`, 'v'], [A.spec.ip, sp.ip || A.unknown, sp.ip ? 'v' : '']];
  const calc = [[A.rows.noise, `${R.noise} dB`, 'a'], [A.rows.target, `${Math.round(R.target)} dB`, 'c'], [A.rows.req, `${Math.round(R.required)} dB`, 'c'], [A.rows.min, `${Math.round(R.levels.min)} dB`, 'c'], [A.rows.spread, `${fx(R.levels.spread)} dB`, 'c'],
    [A.rows.lsd, `${fx(R.spacing)} m`, 'c'], [A.rows.mountH, `${fx(R.mountH)} m`, 'c'],
    ...(R.tapW ? [[A.rows.tap, `${fx(R.tapW)} W (${R.dist})`, 'c'], [A.rows.load, `${fx(R.tapW * R.count)} W`, 'c']] : [[A.rows.perSpk, `${fx(R.perSpkW)} W`, 'c']]),
    ...(amp && amp.loading != null ? [[A.rows.ampLoad, `${Math.round(amp.loading * 100)} %`, 'c']] : []), ...(R.rt ? [[A.rows.rt, `${fx(R.rt.t)} s`, 'c']] : [])];
  return { spec, calc };
}
const tag = (k) => `<em class="src ${k}">${k === 'v' ? A.verified : k === 'a' ? A.assumption : A.estimate}</em>`;
function syncAudioUI() {
  const ao = audioOnly(), act = !!AU && !AU.error, ty = ROOM_TYPES[S.rtype] || ROOM_TYPES.conference, a = S.au;
  pressed('#pv-rtype', S.rtype);
  host.querySelectorAll('#pv-layouts button').forEach((b) => { b.hidden = ao ? !AUDIO_LAYOUTS.includes(b.dataset.v) : !LAYOUTS.includes(b.dataset.v); });
  for (const n of [2, 3]) host.querySelector(`.pvrd-left section[data-step="${n}"]`).hidden = ao;
  $('usebox').hidden = ao; $('use').hidden = ao; $('seatsT').textContent = ao ? A.peopleT : T.seats;
  let k = 0; host.querySelectorAll('.pvrd-left section[data-step]').forEach((el) => { if (!el.hidden) el.querySelector('.sh b').textContent = ++k; });
  $('auoff').hidden = act || ao; $('auon').hidden = !act && !ao;
  const use = a.use || (AU && AU.use) || ty.use, dens = a.density || (AU && AU.density) || ty.density;
  pressed('#pv-auuse', use); $('auusehint').textContent = A.useD[use] || '';
  pressed('#pv-aumount', a.mount || 'auto'); pressed('#pv-audens', dens); $('audenshint').textContent = A.densD[dens] || '';
  pressed('#pv-aulis', a.listener || ty.listener); pressed('#pv-audist', a.dist || '100V');
  if (document.activeElement !== $('aunoise')) $('aunoise').value = a.noise ?? ty.noise; $('aunoisehint').textContent = A.noiseD(ty.noise);
  $('aumat').hidden = S.rtype === 'outdoor';
  $('aum-walls').value = a.walls || 'gypsum'; $('aum-ceil').value = a.ceilMat || (S.ceiling === 'open' ? 'concrete' : 'acousticTile'); $('aum-floor').value = a.floor || 'carpet';
  const eff = a.mount && a.mount !== 'auto' ? a.mount : AU && !AU.error ? AU.mount : 'ceiling';
  const list = candidates({ mount: eff, outdoor: S.rtype === 'outdoor', H: S.H, use });
  setHTML($('aumodel'), `<option value="">${A.modelAuto}${act && !a.model ? ` (${esc(AU.speaker.model)})` : ''}</option>` + list.map((s) => `<option value="${s.id}">${esc(s.brand)} ${esc(s.model)}${s.spec.ip ? ' · ' + s.spec.ip : ''}</option>`).join(''));
  $('aumodel').value = a.model && list.some((s) => s.id === a.model) ? a.model : '';
  $('aucov').checked = !!a.cov;
  $('sva').textContent = act ? `${AU.count} × ${AU.speaker.model.replace(/^(DesignMax|FreeSpace|EdgeMax)\s+/, '')}` : '–';
  $('legend').hidden = !(act && a.cov && (ao || eqOn('ceilingSpk')));
  const box = $('audio'); box.hidden = !act; if (!act) { box.innerHTML = ''; return; }
  const R = AU, sp = R.speaker, amp = R.amp, ext = (u, t = A.source) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`, rows = auRows(R);
  const dl = (arr) => `<dl class="facts">${arr.map(([n, v, k]) => `<dt>${n}</dt><dd>${esc(v)} ${k ? tag(k) : ''}</dd>`).join('')}</dl>`;
  setHTML(box, `<h4>${A.checkT}</h4><div class="st ${R.status}"><i></i>${A.status[R.status]}</div>
    <p class="sys"><b>${R.count} × ${esc(sp.brand)} ${esc(sp.model)}</b> ${ext(sp.tds)}${amp ? `<br>${amp.units} × ${esc(amp.amp.model)} ${ext(amp.amp.tds)}` : ''}</p>
    <ul class="checks">${R.checks.map((c) => `<li class="${c.level}"><i></i><span>${esc(A.C[c.code] ? A.C[c.code](c) : c.code)}${c.ref ? ' ' + ext(c.ref) : ''}</span></li>`).join('')}</ul>
    <details class="tech"><summary>${A.techT}</summary><h5>${A.specT}</h5>${dl(rows.spec)}<h5>${A.calcT}</h5>${dl(rows.calc)}</details>`);
}
const KITW = { rally: /logitech/i, owl: /owl/i };
function selected() {
  const out = [];
  for (const id of EQUIPMENT) { if (!eqOn(id)) continue; const g = eqObj.groups[id]; if (id !== 'acoustic' && id !== 'splitter' && !(g && g.children.length)) continue;
    let name = T.E[id], count = id === 'acoustic' ? 1 : g.children.filter((c) => c.isGroup).length || 1;
    if (id === 'display') { name = `${rec.disp.inch}" ${T.E.display}`; count = rec.disp.ia ? rec.disp.ia.filter((v) => !v).length : rec.disp.count; }
    if (id === 'interactive') { name = `${rec.disp.inch}" ${T.E.interactive}`; count = rec.disp.ia ? rec.disp.ia.filter((v) => v).length : 1; }
    if (id === 'sideDisp') { name = `${T.E.sideDisp} (${S.W > 9 ? 75 : 65}")`; count = 2; }
    if (id === 'splitter') count = 1;
    if (id === 'led') { name = `${T.E[id]}, ${T.projSize(rec.disp.widthM, rec.disp.heightM, rec.disp.diag)}`; count = 1; }
    if (id === 'projector') { name = `${T.E.projector} (${T.ps[screenType(S)].toLowerCase()}), ${T.projSize(r1(rec.disp.widthM), rec.disp.heightM, rec.disp.diag)}`; count = 1; }
    if (id === 'ptz' || id === 'ptzRear') count = 1;
    if (id === 'owl') count = eqObj.groups.owl.children.length;
    if (id === 'ceilingSpk' && AU && !AU.error) { const sp = AU.speaker, tok = sp.id.toLowerCase();
      out.push({ id, name: `${A.spk}: ${sp.model}`, count: AU.count, brand: `${sp.brand} ${sp.model}`, page: sp.page, prods: [...productsFor('ceilingSpk'), ...productsFor('wallSpk')].filter((p) => p.title.toLowerCase().replace(/\s+/g, '').includes(tok.replace(/-/g, ''))).slice(0, 2) });
      if (AU.amp) out.push({ id: 'amp', name: `${A.amp}: ${AU.amp.amp.model}`, count: AU.amp.units, brand: 'Bose Professional', page: AU.amp.amp.page, prods: [] });
      continue; }
    const brand = brands(id, S, rec), inch = rec.disp.inch || 0; out.push({ id, name, count, brand, prods: productsFor(id, brand, id === 'display' || id === 'interactive' ? inch : 0).filter((p) => !KITW[S.kit] || S.use === 'pres' || !['videobar', 'ptz', 'tableMic', 'wallSpk', 'owl'].includes(id) || KITW[S.kit].test(p.title)).slice(0, 2) }); }
  return out;
}
function summaryText() {
  const au = AU && !AU.error ? (() => { const rows = auRows(AU); return ['', `${A.stepT}:`, `- ${A.status[AU.status]}`, `- ${AU.count} × ${AU.speaker.brand} ${AU.speaker.model}${AU.amp ? `, ${AU.amp.units} × ${AU.amp.amp.model}` : ''}`, `- ${A.useT} ${A.use[AU.use] || AU.use}`, ...rows.calc.map(([n, v]) => `- ${n}: ${v}`), ...AU.checks.filter((c) => c.level !== 'green').map((c) => `! ${A.C[c.code] ? A.C[c.code](c) : c.code}`)]; })() : [];
  if (audioOnly()) return [T.sumHead, '', `${A.rtypeT}: ${A.rtype[S.rtype]}`, `${T.room}: ${r1(S.L)} × ${r1(S.W)} × ${r1(S.H)} m (${r1(S.L * S.W)} m²)`, `${A.peopleT}: ${S.N}`, `${T.layout}: ${T.L[S.layout]}`, ...(S.rtype === 'outdoor' ? [] : [`${T.ceilT}: ${T.ceil[S.ceiling] || T.ceil.suspended}`]), '', `${T.selected}:`, ...selected().map((i) => `- ${i.count > 1 ? i.count + ' × ' : ''}${i.name} (${i.prods.length ? i.prods.map((p) => p.title).join(' / ') : i.brand})`), ...au, '', `${T.link}: ${link()}`].join('\n');
  return [T.sumHead, '', `${A.rtypeT}: ${A.rtype[S.rtype]}`, `${T.room}: ${r1(S.L)} × ${r1(S.W)} × ${r1(S.H)} m (${r1(S.L * S.W)} m²)`, `${T.capacity}: ${lay.placed}${lay.placed < S.N ? ` (${EN ? 'requested' : 'vēlas'} ${S.N})` : ''}`, `${T.layout}: ${T.L[S.layout]}`, `${T.style}: ${STYLES[S.style].name[LANG]}`, `${T.useT}: ${T.use[S.use] || T.use.vc}`, ...(S.use === 'pres' ? [] : [`${T.platform}: ${T.P[S.platform]}`]), ...(S.layout === 'classroom' || S.layout === 'theatre' ? [`${T.lecT}: ${S.lectern ? T.lec.y : T.lec.n}`] : []), `${T.ceilT}: ${T.ceil[S.ceiling] || T.ceil.suspended}`, `${T.gap}: ${r1(S.gap > 0 ? S.gap : defaultGap(S.layout, S.L))} m`, `${T.farthest}: ${r1(rec.far)} m`, '', `${T.selected}:`, ...selected().map((i) => `- ${i.count > 1 ? i.count + ' × ' : ''}${i.name} (${i.prods.length ? i.prods.map((p) => p.title).join(' / ') : i.brand})`), ...au, '', `${T.link}: ${link()}`].join('\n');
}
function update(opts = {}) {
  S.L = clamp(+S.L || 8, ...LIM.L); S.W = clamp(+S.W || 5, ...LIM.W); S.H = clamp(+S.H || 3, ...LIM.H); S.N = Math.round(clamp(+S.N || 8, 2, 200));
  if (!RT_DEF[S.rtype]) S.rtype = 'conference'; if (!S.au || typeof S.au !== 'object') S.au = {};
  if (!STYLES[S.style]) S.style = 'corporate'; if (!(audioOnly() ? AUDIO_LAYOUTS : LAYOUTS).includes(S.layout)) S.layout = audioOnly() ? RT_DEF[S.rtype].layout : 'rect'; if (!T.P[S.platform]) S.platform = 'teams'; if (!T.ceil[S.ceiling]) S.ceiling = 'suspended';
  build(opts); syncUI(); fillGF();
}

/* ---------- notikumi ---------- */
let tmr = 0, wallMode = 'auto';
for (const k of ['L', 'W', 'H']) {
  const lim = LIM[k];
  $(k).addEventListener('input', (e) => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (!(v >= lim[0] && v <= lim[1])) return; S[k] = v; clearTimeout(tmr); tmr = setTimeout(() => update(), 350); });
  $(k).addEventListener('change', (e) => { const v = parseFloat(String(e.target.value).replace(',', '.')); S[k] = clamp(isNaN(v) ? S[k] : v, lim[0], lim[1]); e.target.value = r1(S[k]); update(); setView(view === 'outside' || view === 'top' || view === 'overview' ? view : 'overview', 700); });
}
$('N').addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); if (!(v >= 2 && v <= 200)) return; S.N = v; clearTimeout(tmr); tmr = setTimeout(() => { fitRoomFor(); update({ animateChairs: true }); }, 450); });
$('N').addEventListener('change', (e) => { const v = parseInt(e.target.value, 10); S.N = clamp(isNaN(v) ? S.N : v, 2, 200); e.target.value = S.N; });
host.querySelector('#pv-presets').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.N = +b.dataset.n; fitRoomFor(); update({ animateChairs: true }); setView(view, 800); });
host.querySelector('#pv-layouts').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.layout = b.dataset.v; S.eq = {}; fitRoomFor(); update({ animateChairs: true }); setView(view === 'seat' ? 'overview' : view, 900); });
host.querySelector('#pv-styles').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.style = b.dataset.v; fade(() => update()); });
host.querySelector('#pv-screen').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.screen = b.dataset.v; delete S.eq.display; delete S.eq.interactive; delete S.eq.led; delete S.eq.projector; update(); });
host.querySelector('#pv-dcount').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.dispCount = +b.dataset.v; if (S.dispCount === 1 && S.screen === 'mixed') S.screen = 'display'; if (S.screen === 'projector' || S.screen === 'auto') S.screen = rec.disp.kind === 'interactive' ? 'interactive' : 'display'; update(); });
host.querySelector('#pv-dinch').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.dispInch = +b.dataset.v; update(); });
host.querySelector('#pv-ps').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.pscreen = b.dataset.v; update(); });
host.querySelector('#pv-ceil').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.ceiling = b.dataset.v; update(); });
host.querySelector('#pv-plat').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.platform = b.dataset.v; S.eq = {}; update(); });
host.querySelector('#pv-shb').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.shareB = b.dataset.v; update(); });
host.querySelector('#pv-eq').addEventListener('change', (e) => { const id = e.target.dataset.eq; if (!id) return; S.eq[id] = e.target.checked; applyEq(true, id); syncUI(); fillGF(); });
$('fov').addEventListener('change', (e) => { S.fov = e.target.checked; update(); });
$('eqreset').addEventListener('click', () => { S.eq = {}; update(); });
host.querySelector('#pv-views').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setView(b.dataset.view); });
host.querySelector('#pv-wallmode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; wallMode = b.dataset.m; V.wallMode = wallMode; syncWallUI(); V.kick(); });
host.querySelector('#pv-walls').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const w = b.dataset.w; V.wallOverride[w] = V.wallOverride[w] === false ? undefined : false; syncWallUI(); V.kick(); });
function syncWallUI() { host.querySelectorAll('#pv-wallmode button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === wallMode)); host.querySelectorAll('#pv-walls button').forEach((b) => b.setAttribute('aria-pressed', V.wallOverride[b.dataset.w] !== false)); }
function fitRoomFor() { // ja izvēlētais krēslu skaits neietilpst, palielina telpu (līdz robežām)
  for (let i = 0; i < 40; i++) { const r = fitLayout(S.layout, S.N, S.L, S.W, S.gap); if (r.placed >= S.N) break; const need = (r.placed ? r : fitLayout(S.layout, 2, S.L, S.W));
    const lr = fitLayout(S.layout, S.N, 99, 99, S.gap).need; S.L = clamp(Math.max(S.L, Math.ceil(lr.x * 10) / 10), ...LIM.L); S.W = clamp(Math.max(S.W, Math.ceil(lr.z * 10) / 10), ...LIM.W); void need; break; }
}
function fade(fn) { stage.classList.add('fading'); setTimeout(() => { fn(); requestAnimationFrame(() => stage.classList.remove('fading')); }, 180); }

/* ---------- pieprasījums ---------- */
function gf() { return document.querySelector(CFG.formSelector || '.gform_wrapper form, form[id^="gform_"]'); }
function gfField(cls) { return document.querySelector(`.${cls} textarea, .${cls} input:not([type=hidden]), .${cls} input`); }
function fillGF() { const f = gfField('pvrp-planner-data'); if (f) { f.value = summaryText(); f.readOnly = true; } }
document.addEventListener('gform_post_render', fillGF); if (window.jQuery) window.jQuery(document).on('gform_post_render', fillGF);
const openQuote = () => { $('modal').hidden = false; $('ferr').hidden = true; $('sumtxt').hidden = true; setTimeout(() => $('form').elements.name.focus(), 50); };
$('quote').addEventListener('click', openQuote); $('quote2').addEventListener('click', openQuote); $('mquote').addEventListener('click', openQuote);
$('cancel').addEventListener('click', () => { $('modal').hidden = true; });
$('modal').addEventListener('click', (e) => { if (e.target === $('modal')) $('modal').hidden = true; });
$('form').addEventListener('submit', (e) => {
  e.preventDefault(); const F = e.target.elements;
  if (!F.name.value.trim() || !/.+@.+\..+/.test(F.email.value) || !F.consent.checked) { $('ferr').textContent = T.form.required; $('ferr').hidden = false; return; }
  const form = gf();
  if (form && gfField('pvrp-planner-data')) {
    const set = (cls, v) => { const el = gfField(cls); if (el) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); } };
    set('pvrp-f-name', F.name.value); set('pvrp-f-company', F.company.value); set('pvrp-f-email', F.email.value); set('pvrp-f-phone', F.phone.value); set('pvrp-f-comment', F.comment.value);
    fillGF(); const c = form.querySelector('.gfield--type-consent input[type=checkbox], .ginput_container_consent input'); if (c) c.checked = true;
    const btn = form.querySelector('[type=submit], .gform_button'); $('send').disabled = true;
    const done = () => { $('send').disabled = false; $('form').innerHTML = `<h3>${T.form.title}</h3><p class="ok">${T.form.sent}</p><div class="row"><button type="button" class="btn" onclick="this.closest('.pvrd-modal').hidden=true">OK</button></div>`; };
    let ok = false; const fin = () => { if (!ok) { ok = true; done(); } };
    if (window.jQuery) window.jQuery(document).one('gform_confirmation_loaded', fin); else setTimeout(fin, 2500);
    setTimeout(() => { if (ok) return; const v = form.closest('.gform_wrapper')?.querySelector('.validation_message, .gform_validation_errors'); if (v) { $('send').disabled = false; $('ferr').hidden = false; $('ferr').textContent = v.textContent.trim() || T.form.required; } else fin(); }, 9000);
    if (btn) btn.click(); else form.requestSubmit ? form.requestSubmit() : form.submit();
    return;
  }
  const body = `${summaryText()}\n\n${T.form.name}: ${F.name.value}\n${T.form.company}: ${F.company.value}\n${T.form.email}: ${F.email.value}\n${T.form.phone}: ${F.phone.value}\n\n${F.comment.value}`;
  location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(T.quote + ': ' + (F.company.value || F.name.value))}&body=${encodeURIComponent(body)}`;
  $('ferr').hidden = false; $('ferr').textContent = T.form.mailto(EMAIL); $('sumtxt').hidden = false; $('sumtxt').textContent = body;
});
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link()); } catch (e) {} const b = $('copy'), o = b.textContent; b.textContent = T.copied; setTimeout(() => (b.textContent = o), 1600); });
$('shot').addEventListener('click', () => { const a = document.createElement('a'); a.href = V.snapshot(); a.download = 'provision-telpa.jpg'; a.click(); });

/* ---------- soļi ---------- */
let step = 1;
function setStep(n) { const vis = [...host.querySelectorAll('.pvrd-left section[data-step]')].filter((el) => !el.hidden).map((el) => +el.dataset.step);
  if (!vis.includes(n)) n = n > step ? vis.find((v) => v > step) ?? vis[vis.length - 1] : [...vis].reverse().find((v) => v < step) ?? vis[0]; step = clamp(n, 1, 5);
  host.querySelectorAll('.pvrd-left section[data-step]').forEach((el) => { const k = +el.dataset.step; el.classList.toggle('on', k === step); el.classList.toggle('done', k < step); });
  const el = host.querySelector(`.pvrd-left section[data-step="${step}"]`); if (el && el.offsetParent) { const sc = host.querySelector('.pvrd-left'); sc.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' }); } }
host.querySelectorAll('.pvrd-left .sh').forEach((b) => b.addEventListener('click', () => setStep(+b.dataset.s)));
host.querySelectorAll('.pvrd-left .nextb').forEach((b) => b.addEventListener('click', () => setStep(step + 1)));
// telpas veids un skaņas sistēma
host.querySelector('#pv-rtype').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.dataset.v === S.rtype) return; setRoomType(b.dataset.v); fade(() => { update({ animateChairs: true }); setView('overview', 900); }); });
const auSet = (k, v) => { S.au[k] = v; if (k === 'mount') S.au.model = null; update(); };
for (const [id, k] of [['auuse', 'use'], ['aumount', 'mount'], ['audens', 'density'], ['aulis', 'listener'], ['audist', 'dist']]) host.querySelector('#pv-' + id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) auSet(k, b.dataset.v); });
$('aunoise').addEventListener('change', (e) => { const v = parseFloat(e.target.value); S.au.noise = v >= 25 && v <= 90 ? v : null; update(); });
for (const [k, f] of [['walls', 'walls'], ['ceil', 'ceilMat'], ['floor', 'floor']]) $('aum-' + k).addEventListener('change', (e) => auSet(f, e.target.value));
$('aumodel').addEventListener('change', (e) => { S.au.model = e.target.value || null; update(); });
$('aucov').addEventListener('change', (e) => { S.au.cov = e.target.checked; if (AU3) { AU3.cov.visible = S.au.cov; AU3.cables.visible = S.au.cov; } syncAudioUI(); V.kick(); if (S.au.cov && view !== 'top') setView('top'); });
$('auadd').addEventListener('click', () => { S.spk = 'ceiling'; S.eq = {}; update(); });
$('report').addEventListener('click', () => { if (AU && !AU.error) openReport({ AU, S, T, A, EN, rows: auRows(AU), selected: selected(), images: reportImages(), summary: summaryText() }); });
function reportImages() { // divi skati atskaitei: pārskats un skats no augšas ar pārklājumu
  const cam = V.camera, p0 = cam.position.clone(), t0 = V.controls.target.clone(), cov = AU3 ? AU3.cov.visible : false, out = {};
  V.cancelTween(); const span = Math.max(S.L, S.W * 1.2), set = (p, t) => { cam.position.copy(p); V.controls.target.copy(t); cam.lookAt(t); V.controls.update(); V.updateWalls(); };
  const k = clamp(1.3 / cam.aspect, 1, 2.3) * 0.92;
  set(new THREE.Vector3(S.L * 0.48 + span * 0.62 * k, S.H + span * 0.6 * k, span * 0.78 * k), new THREE.Vector3(S.L * 0.48, 0.5, 0)); out.view = V.snapshot();
  if (AU3) { AU3.cov.visible = true; AU3.cables.visible = true; }
  set(new THREE.Vector3(S.L / 2 + 0.01, span * 1.35 + S.H, 0.02), new THREE.Vector3(S.L / 2, 0, 0)); out.top = V.snapshot();
  if (AU3) { AU3.cov.visible = cov; AU3.cables.visible = cov; }
  set(p0, t0); V.kick(); return out;
}
host.querySelector('#pv-lec').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.lectern = b.dataset.v === '1'; update(); });
host.querySelector('#pv-cam').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.cam = b.dataset.v; S.eq = {}; update(); });
host.querySelector('#pv-mic').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.mic = b.dataset.v; S.eq = {}; update(); });
host.querySelector('#pv-spk').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.spk = b.dataset.v; S.eq = {}; update(); });
host.querySelector('#pv-kit').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.kit = b.dataset.v; S.cam = null; S.eq = {}; update(); });
host.querySelector('#pv-use').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.use = b.dataset.v; S.eq = {}; update(); });
setStep(1);

/* ---------- starts ---------- */
syncWallUI();
requestAnimationFrame(() => setTimeout(() => {
  update({ animateChairs: true });
  const span = Math.max(S.L, S.W * 1.2); V.camera.position.set(S.L + span * 1.1, S.H + span * 1.2, S.W / 2 + span * 1.3); V.controls.target.set(S.L / 2, 0.5, 0); setView('overview', 1600);
  $('loading').classList.add('done');
}, 30));
window.addEventListener('hashchange', () => { readHash(); update(); });
window.__pvrd = { S, V, update, setView, get lay() { return lay; }, get rec() { return rec; }, summaryText };
