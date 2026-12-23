// Aprēķinu testi: salīdzina ar Bose Professional griestu skaļruņu projektēšanas rokasgrāmatas tabulām un pārbauda loģiku.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPEAKERS, AMPS, GUIDE_MAX_LEVEL, GUIDE_MULT, speakerById } from '../src/audio/db.js';
import { lsd, gridAxis, layoutCeiling, levelAt, coverageGrid, pickTap, planAmp, design, reverbTime, offAxisDb } from '../src/audio/engine.js';

test('datubāze: katram skaļrunim ir datu lapa un pamatdati', () => {
  for (const s of SPEAKERS) {
    assert.match(s.tds, /^https:\/\/assets\.boseprofessional\.com\/.+\.pdf$/, s.id);
    for (const k of ['sens', 'ca', 'pBose', 'z', 'lf', 'maxSpl']) assert.ok(typeof s.spec[k] === 'number', `${s.id}.${k}`);
    // datu lapas maks. SPL = jutība + 10·lg(jauda) (±1 dB noapaļošana) — pārbauda pārrakstīšanas kļūdas
    assert.ok(Math.abs(s.spec.sens + 10 * Math.log10(s.spec.pBose) - s.spec.maxSpl) <= 1.2, `${s.id} maxSpl`);
    for (const t of s.spec.taps100) assert.ok(t <= s.spec.pBose, `${s.id} tap ${t}`);
  }
  for (const a of AMPS) assert.ok(a.ch >= 1 && a.pCh > 0 && a.tds.endsWith('.pdf'), a.id);
});

test('tiešā līmeņa formula sakrīt ar Bose rokasgrāmatas maks. līmeņa tabulu (±1 dB)', () => {
  for (const [key, row] of Object.entries(GUIDE_MAX_LEVEL.rows)) {
    const [id, w] = key.split('@'), s = speakerById(id);
    GUIDE_MAX_LEVEL.heights.forEach((h, i) => {
      const l = levelAt(s.spec, { x: 0, y: h, z: 0, aim: [0, -1, 0] }, +w, 0, 1.5, 0);
      assert.ok(Math.abs(l - row[i]) <= 1.0, `${key} @${h} m: ${l.toFixed(1)} vs ${row[i]}`);
    });
  }
});

test('LSD = (H − L) × M ar rokasgrāmatas reizinātājiem', () => {
  assert.equal(lsd(3, 1.5, 'large', 'min').toFixed(2), (1.5 * 1.84).toFixed(2));
  assert.equal(lsd(4, 1, 'small', 'edge').toFixed(2), (3 * 3.46).toFixed(2));
  assert.deepEqual(GUIDE_MULT.large, { edge: 2.61, min: 1.84, c2c: 1.30 });
});

test('režģis: pirmais skaļrunis ½ LSD no sienas, ārpus perimetra izmet, centrē', () => {
  assert.deepEqual(gridAxis(10, 4).map((v) => +v.toFixed(2)), [3, 7]); // 2, 6, (10 izmet) → centrēts 3, 7
  assert.deepEqual(gridAxis(2, 4), [1]);
  const lay = layoutCeiling({ L: 12, W: 8, mountH: 3, listenerH: 1.5, woofer: 'large', density: 'min' });
  assert.equal(lay.speakers.length, gridAxis(12, lay.spacing).length * gridAxis(8, lay.spacing).length);
  for (const p of lay.speakers) { assert.ok(p.x > 0 && p.x < 12 && Math.abs(p.z) < 4); }
});

test('virziena vājinājums: −6 dB pie pārklājuma leņķa robežas', () => {
  assert.ok(Math.abs(offAxisDb(0, 120)) < 1e-12);
  assert.ok(Math.abs(offAxisDb(Math.PI / 3, 120) + 6) < 1e-9);
});

test('atzara izvēle un 70/100 V pastiprinātāja slodze ar 10 % rezervi', () => {
  assert.deepEqual(pickTap([5, 10, 20, 40, 80], 12), { tap: 20, enough: true });
  assert.deepEqual(pickTap([2, 4, 8, 16], 30), { tap: 16, enough: false });
  const spec = speakerById('DM6C').spec, p = planAmp({ count: 12, tapW: 20, spec, dist: '100V', needW: 15 });
  assert.ok(p, 'plāns');
  assert.ok(p.maxChLoad <= p.chCap / 1.10 + 1e-9, 'kanāls ar 10 % rezervi');
  assert.ok(p.loading <= 1 / 1.10 + 1e-9);
});

test('zemā pretestība: 8 Ω skaļruņi pa 2 paralēli uz kanālu pie 4 Ω min.', () => {
  const p = planAmp({ count: 4, tapW: 0, spec: speakerById('DM6C').spec, dist: 'lowZ', needW: 5 });
  assert.equal(p.perCh, 2); assert.equal(p.zLoad, 4);
});

test('Sabīna atbalss laiks', () => {
  const r = reverbTime({ L: 10, W: 5, H: 3, walls: 'concrete', ceiling: 'concrete', floor: 'concrete' });
  const A = (2 * 15 * 3 + 50 + 50) * 0.02; assert.ok(Math.abs(r.t - 0.161 * 150 / A) < 1e-9);
  assert.equal(reverbTime({ L: 10, W: 5, H: 3, outdoor: true }), null);
});

test('pilns aprēķins: konferenču telpa 5×4×3 m — zaļš rezultāts', () => {
  const r = design({ L: 5, W: 4, H: 3, type: 'conference', ceiling: 'suspended' });
  assert.equal(r.mount, 'ceiling');
  assert.ok(r.count >= 1 && r.count <= 6, `skaits ${r.count}`);
  assert.ok(r.levels.min >= r.target, 'pietiekams līmenis');
  assert.ok(r.amp, 'pastiprinātājs');
  assert.notEqual(r.status, 'red', JSON.stringify(r.checks.filter((c) => c.level !== 'green')));
});

test('ārā: tikai IP55 skaļruņi; iekštelpu modelis ārā = sarkans', () => {
  const r = design({ L: 20, W: 10, H: 4, type: 'outdoor', outdoor: true });
  assert.ok(r.speaker.spec.outdoor, r.speaker.id);
  const bad = design({ L: 20, W: 10, H: 4, type: 'outdoor', outdoor: true, model: 'DM6C' });
  assert.ok(bad.checks.some((c) => c.code === 'indoorOnly' && c.level === 'red'));
});

test('atvērti griesti → piekaramie skaļruņi', () => {
  const r = design({ L: 12, W: 8, H: 5, type: 'restaurant', ceiling: 'open' });
  assert.equal(r.mount, 'pendant');
});

test('lielas telpas: vairāk skaļruņu, pastiprinātājs nav pārslogots', () => {
  const r = design({ L: 30, W: 20, H: 4, type: 'retail', ceiling: 'suspended' });
  assert.ok(r.count >= 12, `skaits ${r.count}`);
  assert.ok(!r.checks.some((c) => c.code === 'ampOver'));
});

test('par zemiem griestiem (2,2 m) — sarkans', () => {
  const r = design({ L: 6, W: 4, H: 2.2, type: 'office', model: 'DM6C' });
  assert.ok(r.checks.some((c) => c.code === 'heightUnsupported' && c.level === 'red'));
});
