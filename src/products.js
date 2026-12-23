// ProVision mājaslapas produkti (no WordPress, spraudnis tos padod PVRP_CONFIG.products).
// Katru produktu piesaista iekārtas veidam pēc kategorijas un nosaukuma, lai jauni produkti parādās rīkā automātiski.
const CAT = {
  display: /profesional|display|displej/i, interactive: /interakt/i, led: /led/i, projector: /projektor|projector/i, screen: /ekran|screen/i,
  vc: /video|konferen|conferenc/i, mic: /mikrofon|microphone/i, audio: /akustik|skan|audio|speaker|skaļ/i, control: /kontrol|control/i, booking: /rezerv|booking|schedul/i, present: /prezent|present/i,
};
const RULES = [
  ['share', (t) => /clickshare|airtame|share|byod/i.test(t)],
  ['videobar', (t) => /xbar|videobar|rally bar|meeting owl|\bbar\b/i.test(t)],
  ['ptzSide', (t) => /sight|crew/i.test(t)],
  ['ptz', (t, c) => /camera|kamer|ptz|\buc s\d/i.test(t) || (c.vc && /huddly|ptz/i.test(t))],
  ['ceilingMic', (t, c) => (c.mic || c.vc) && /ceiling|griestu|mxa9|teamconnect|tcc/i.test(t)],
  ['tableMic', (t, c) => !/wireless|qlx|slx|blx|hub|speaker|wall|bezvad/i.test(t) && (c.mic || /mic pod|mikrofon/i.test(t))],
  ['ceilingSpk', (t, c) => c.audio && /ceiling|griestu|designmax|dm\d+c|dm\d+p|edgemax|pendant/i.test(t)],
  ['wallSpk', (t, c) => c.audio && /speaker|skaļrun|skandas|\bdm\d+se\b|surface/i.test(t)],
  ['touch', (t, c) => !/nvx|dm-|encoder|decoder|switch|matrix|scaler|amplif|\bnav\b|navigator|scheduler/i.test(t) && (/tap|touch|tsw|ts-\d|skārien|stem controller/i.test(t) || (c.control && !/tss|room display/i.test(t)))],
  ['scheduler', (t, c) => c.booking || /humly|room display|scheduler/i.test(t)],
  ['interactive', (t, c) => c.interactive],
  ['display', (t, c) => c.display && !c.interactive],
  ['led', (t, c) => c.led],
  ['projector', (t, c) => c.projector || c.screen],
];

let BY = null;
export function productIndex(list = []) {
  BY = {};
  for (const p of list) {
    const cats = (p.cats || []).join(' '), c = {}; for (const [k, re] of Object.entries(CAT)) c[k] = re.test(cats);
    const t = p.title || '';
    for (const [id, f] of RULES) if (f(t, c)) { (BY[id] = BY[id] || []).push({ ...p, inch: inchOf(t) }); break; }
  }
  return BY;
}
function inchOf(t) { const s = String(t); let m = s.match(/(\d{2,3})\s*(″|"|''|”|-?inch|collu)/i); if (m) return +m[1]; m = s.match(/(?:^|[\s-])(\d{2,3})(?=[A-Z]{1,3}\d)/); return m && +m[1] >= 32 && +m[1] <= 136 ? +m[1] : 0; }

// Produkti konkrētam iekārtas veidam, ieteiktais pirmais (pēc ieteikuma teksta vai izmēra).
export function productsFor(id, hint = '', inch = 0) {
  const l = (BY && BY[id]) || []; if (!l.length) return l;
  const h = hint.toLowerCase();
  const score = (p) => (h && h.includes(p.title.toLowerCase().replace(/^(logitech|maxhub|crestron|barco|avtek|lg|sony)\s+/i, '').slice(0, 14)) ? 10 : 0) - (inch && p.inch ? Math.abs(p.inch - inch) / 10 : 0);
  const fit = inch ? l.filter((p) => !p.inch || Math.abs(p.inch - inch) <= 6) : l;
  return [...fit].sort((a, b) => score(b) - score(a));
}
