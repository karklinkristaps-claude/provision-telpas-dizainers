// Sākotnējā projekta atskaite (ProVision Baltic zīmols). Atver drukājamu lapu; pārlūka logā "Saglabāt kā PDF".
import { BOSE_DESIGN_GUIDE } from './db.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `
@page{size:A4;margin:14mm 13mm 16mm}
*{box-sizing:border-box}body{margin:0;font:10.5pt/1.45 "Outfit","Helvetica Neue",Arial,sans-serif;color:#1f2124;background:#fff}
.bar{position:sticky;top:0;background:#2C2D30;color:#fff;padding:10px 16px;display:flex;gap:12px;align-items:center;z-index:2}
.bar button{background:#98842B;color:#fff;border:0;border-radius:8px;padding:8px 14px;font:inherit;cursor:pointer}.bar span{opacity:.75;font-size:9.5pt}
main{max-width:186mm;margin:0 auto;padding:10mm 0}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.5px solid #98842B;padding-bottom:8px;margin-bottom:12px}
.brand{font-weight:700;font-size:17pt;letter-spacing:.01em;color:#2C2D30}.brand b{color:#98842B}.brand small{display:block;font-weight:400;font-size:8.5pt;color:#607382;letter-spacing:.08em;text-transform:uppercase}
header .meta{text-align:right;font-size:9pt;color:#607382}
h1{font-size:16pt;margin:4px 0 2px;color:#2C2D30}h2{font-size:11.5pt;margin:16px 0 6px;color:#98842B;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid #e5e1d3;padding-bottom:3px;break-after:avoid}
.disc{background:#f6f3ea;border-left:4px solid #98842B;padding:8px 11px;font-size:9.5pt;margin:8px 0 4px}
table{width:100%;border-collapse:collapse;font-size:9.5pt}th,td{text-align:left;padding:4px 6px;border-bottom:1px solid #ecebe7;vertical-align:top}th{color:#607382;font-weight:600;background:#f7f7f5}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.kv td:first-child{color:#607382;width:46%}
.imgs{display:grid;grid-template-columns:1fr 1fr;gap:8px}.imgs img{width:100%;border-radius:6px;border:1px solid #ddd}.imgs figcaption{font-size:8.5pt;color:#607382;margin-top:2px}
.st{display:inline-flex;align-items:center;gap:7px;font-weight:600;padding:5px 11px;border-radius:20px;margin:2px 0 6px}.st i{width:10px;height:10px;border-radius:50%}
.green{color:#1f7a45}.green i,.st.green i{background:#2e9d5b}.st.green{background:#e7f4ec}
.yellow{color:#8a6a00}.yellow i,.st.yellow i{background:#e2b93b}.st.yellow{background:#fbf3dc}
.red{color:#a63a2a}.red i,.st.red i{background:#d4553f}.st.red{background:#fbe6e2}
ul.ch{list-style:none;padding:0;margin:0}ul.ch li{display:flex;gap:8px;padding:4px 0;border-bottom:1px solid #f0efeb;color:#1f2124}ul.ch li i{flex:0 0 9px;height:9px;border-radius:50%;margin-top:5px}
em.src{font-style:normal;font-size:7.5pt;padding:1px 5px;border-radius:8px;margin-left:4px;white-space:nowrap}em.v{background:#e7f4ec;color:#1f7a45}em.c{background:#e9eef2;color:#3f5361}em.a{background:#f6f0dc;color:#7a6320}
ol{padding-left:18px;margin:4px 0}ol li{margin:3px 0}a{color:#607382}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}
footer{margin-top:18px;border-top:1px solid #ddd;padding-top:6px;font-size:8.5pt;color:#607382;display:flex;justify-content:space-between}
section{break-inside:avoid}
@media print{.bar{display:none}main{padding:0}a{color:#1f2124;text-decoration:none}}
`;

export function openReport({ AU, S, T, A, EN, rows, selected, images }) {
  const R = AU, sp = R.speaker, amp = R.amp, P = A.rep, f1 = (v) => (Math.round(v * 10) / 10).toLocaleString(EN ? 'en' : 'lv'), f2 = (v) => (Math.round(v * 100) / 100).toLocaleString(EN ? 'en' : 'lv');
  const date = new Date().toLocaleDateString(EN ? 'en-GB' : 'lv-LV'), tag = (k) => `<em class="src ${k}">${k === 'v' ? A.verified : k === 'a' ? A.assumption : A.estimate}</em>`;
  const link = (u, t) => `<a href="${esc(u)}">${esc(t || u)}</a>`;
  const kv = (arr) => `<table class="kv">${arr.map(([a, b, k]) => `<tr><td>${esc(a)}</td><td>${esc(b)}${k ? tag(k) : ''}</td></tr>`).join('')}</table>`;
  const room = [[A.rtypeT, A.rtype[S.rtype]], [T.room, `${f1(S.L)} × ${f1(S.W)} × ${f1(S.H)} m`], [T.area, `${f1(S.L * S.W)} m²`], [EN ? 'Volume' : 'Tilpums', `${Math.round(S.L * S.W * S.H)} m³`],
    ...(S.rtype === 'outdoor' ? [] : [[T.ceilT, T.ceil[S.ceiling] || ''], [A.mat.walls, A.M[S.au.walls] || ''], [A.mat.ceil, A.M[S.au.ceilMat || (S.ceiling === 'open' ? 'concrete' : 'acousticTile')] || ''], [A.mat.floor, A.M[S.au.floor] || '']]),
    [A.peopleT, String(S.N)], [A.useT, A.use[R.use] || R.use], [A.listenerT, A.listener[R.listenerH > 1.2 ? 'standing' : 'seated']]];
  const sys = [[A.spk, `${R.count} × ${sp.brand} ${sp.model}`], [A.mountT, A.mount[R.mount]], [A.densT, A.dens[R.density]], [A.distT, A.dist[R.dist] || R.dist], ...(amp ? [[A.amp, `${amp.units} × ${amp.amp.model}`]] : [])];
  const pos = R.positions.map((p, i) => `<tr><td>${i + 1}</td><td class="n">${f2(p.x)}</td><td class="n">${f2(p.z + S.W / 2)}</td><td class="n">${f2(p.y)}</td><td class="n">${f1(R.tapW || R.perSpkW)} W</td></tr>`).join('');
  const docs = [[`${sp.brand} ${sp.model} — ${EN ? 'technical data sheet' : 'tehniskā datu lapa'}`, sp.tds], [`${sp.brand} ${sp.model} — ${A.page.toLowerCase()}`, sp.page],
    ...(amp ? [[`${amp.amp.model} — ${EN ? 'technical data sheet' : 'tehniskā datu lapa'}`, amp.amp.tds], [`${amp.amp.model} — ${A.page.toLowerCase()}`, amp.amp.page]] : []),
    ['Bose Professional — In-Ceiling Loudspeakers Design Guide', BOSE_DESIGN_GUIDE]].filter(([, u]) => u);
  const html = `<!DOCTYPE html><html lang="${EN ? 'en' : 'lv'}"><head><meta charset="utf-8"><title>${esc(P.title)} — ProVision Baltic</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&display=swap" rel="stylesheet"><style>${CSS}</style></head><body>
<div class="bar"><button onclick="print()">${EN ? 'Save as PDF / print' : 'Saglabāt PDF / drukāt'}</button><span>${EN ? 'In the print window choose “Save as PDF”.' : 'Drukāšanas logā izvēlieties “Saglabāt kā PDF”.'}</span></div>
<main>
<header><div class="brand">Pro<b>Vision</b> Baltic<small>${EN ? 'Audio-visual solutions' : 'Audiovizuālie risinājumi'}</small></div><div class="meta">${P.date}: ${esc(date)}<br>provision.lv</div></header>
<h1>${esc(P.title)}</h1><div>${esc(A.rtype[S.rtype])} · ${f1(S.L)} × ${f1(S.W)} m · ${esc(P.prepared)}</div>
<div class="disc">${esc(P.disclaimer)}</div>
<section><h2>${P.checks}</h2><div class="st ${R.status}"><i></i>${esc(A.status[R.status])}</div>
<ul class="ch">${R.checks.map((c) => `<li class="${c.level}"><i></i><span>${esc(A.C[c.code] ? A.C[c.code](c) : c.code)}${c.ref ? ` — ${link(c.ref, A.source)}` : ''}</span></li>`).join('')}</ul></section>
<div class="two"><section><h2>${P.room}</h2>${kv(room)}</section><section><h2>${P.system}</h2>${kv(sys)}</section></div>
<section><h2>${P.views}</h2><div class="imgs"><figure style="margin:0"><img src="${images.view}" alt=""><figcaption>${EN ? '3D view' : '3D skats'}</figcaption></figure><figure style="margin:0"><img src="${images.top}" alt=""><figcaption>${EN ? 'Top view: speaker positions, −6 dB coverage circles at listening height, level map and cable routes' : 'Skats no augšas: skaļruņu vietas, −6 dB pārklājuma apļi klausītāju augstumā, līmeņu karte un kabeļu trases'}</figcaption></figure></div></section>
<div class="two"><section><h2>${A.specT} (${esc(sp.model)})</h2>${kv(rows.spec)}</section><section><h2>${P.calc}</h2>${kv(rows.calc)}</section></div>
<section><h2>${P.positions}</h2><table><tr><th>#</th><th class="n">${P.th.x}</th><th class="n">${P.th.z}</th><th class="n">${P.th.y}</th><th class="n">${P.th.tap}</th></tr>${pos}</table>
<p style="font-size:8.5pt;color:#607382">${EN ? 'X is measured from the front (screen) wall, Z from the left wall.' : 'X mēra no priekšējās (ekrāna) sienas, Z — no kreisās sienas.'}</p></section>
<section><h2>${P.equipment}</h2><table><tr><th>${P.th.model}</th><th class="n">${P.th.qty}</th></tr>${selected.map((i) => `<tr><td>${esc(i.name)}${i.brand && !i.name.includes(i.brand) ? ` <span style="color:#607382">(${esc(i.brand)})</span>` : ''}</td><td class="n">${i.count}</td></tr>`).join('')}</table></section>
<section><h2>${P.assumptions}</h2><ol>${P.assume.map((a) => `<li>${esc(a)}</li>`).join('')}</ol></section>
<section><h2>${P.docs}</h2><ol>${docs.map(([t, u]) => `<li>${link(u, t)}</li>`).join('')}</ol></section>
<footer><span>ProVision Baltic · provision.lv · provision@provision.lv</span><span>${esc(P.prepared)}</span></footer>
</main><scr${''}ipt>window.addEventListener('load',()=>setTimeout(()=>print(),400));</scr${''}ipt></body></html>`;
  const w = window.open('', '_blank');
  if (w) { w.document.open(); w.document.write(html); w.document.close(); return w; }
  // ja uznirstošie logi bloķēti: drukā caur paslēptu rāmi
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
  f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close(); setTimeout(() => f.remove(), 60000); return null;
}
