// Skaņas iekārtu datubāze. Visas vērtības laukā `spec` ir pārrakstītas no ražotāja oficiālajām tehniskajām datu lapām (TDS),
// saite laukā `tds`. Ja vērtības datu lapā nav, tā ir null (nezināma) un netiek izmantota kā pārbaudīta.
// Jaunu produktu pievieno, ierakstot jaunu objektu šajā sarakstā; aprēķinu dzinējs (engine.js) nav jāmaina.
//
// spec.sens: jutība dB SPL / 1 W @ 1 m (vidēji 100 Hz–10 kHz); spec.sensSpace: mērījuma telpa (half = pustelpa, whole = pilna telpa)
// spec.ca: nominālais pārklājuma leņķis 1–4 kHz (konusveida, grādos; -6 dB robeža); spec.ca10: 1–10 kHz
// spec.pAes / spec.pBose: ilgtermiņa jauda, W (AES tests / Bose Professional pagarinātā kalpošanas laika tests)
// spec.maxSpl: aprēķinātais maksimālais SPL @ 1 m, nepārtraukts (no datu lapas, Bose kolonna)
// spec.taps70 / spec.taps100: transformatora atzari, W; spec.z: nominālā pretestība, Ω (transformators apiets)
// spec.lf: zemākā frekvence (-10 dB), Hz; spec.ip: aizsardzības klase vai null; spec.outdoor: drīkst lietot ārā
// woofer: 'small' (2–4,5 collas) vai 'large' (5–12 collas) — Bose griestu skaļruņu projektēšanas rokasgrāmatas grupas

const A = 'https://assets.boseprofessional.com/m/';
const P = 'https://boseprofessional.com/products/loudspeakers/';
export const BOSE_DESIGN_GUIDE = A + '5ff2073b7bd1ba82/original/dg_in-ceiling_loudspeakers_EN.pdf';

export const SPEAKERS = [
  // --- Iebūvējamie griestu skaļruņi ---
  { id: 'DM2C-LP', brand: 'Bose Professional', model: 'DesignMax DM2C-LP', mount: 'ceiling', woofer: 'small', guide: true, dims: { d: 198, depth: 110 }, kg: null,
    spec: { lf: 85, ca: 150, ca10: 140, sens: 84, sensSpace: 'half', pAes: 20, pBose: 16, maxSpl: 96, z: 16, taps70: [1.2, 2.3, 4.5, 9], taps100: [2.3, 4.5, 9], ip: null, outdoor: false },
    tds: A + '178b8b93924aad8b/original/tds_DesignMax_DM2C-LP_LTR_enUS.pdf', page: P + 'ceiling-mount/designmax/designmax-dm2c-lp-1-pair' },
  { id: 'FS2C', brand: 'Bose Professional', model: 'FreeSpace FS2C', mount: 'ceiling', woofer: 'small', guide: true, dims: { d: 182, depth: 132 }, kg: null,
    spec: { lf: 83, ca: 150, ca10: 145, sens: 86, sensSpace: 'half', pAes: 20, pBose: 16, maxSpl: 98, z: 16, taps70: [1, 2, 4, 8, 16], taps100: [2, 4, 8, 16], ip: null, outdoor: false },
    tds: A + '2e5cca68f250f74b/original/TDS_FreeSpace_FS2C_A4_enUS.pdf', page: P + 'ceiling-mount/freespace/freespace-fs2c-in-ceiling-loudspeaker' },
  { id: 'DM3C', brand: 'Bose Professional', model: 'DesignMax DM3C', mount: 'ceiling', woofer: 'small', guide: true, dims: { d: 255, depth: 154 }, kg: null,
    spec: { lf: 75, ca: 135, ca10: 135, sens: 83, sensSpace: 'half', pAes: 30, pBose: 25, maxSpl: 97, z: 8, taps70: [3, 6, 12, 25], taps100: [6, 12, 25], ip: null, outdoor: false },
    tds: A + '6c668848a0adc0df/original/tds_DesignMax_DM3C_LTR_enUS.pdf', page: P + 'ceiling-mount/designmax/designmax-dm3c-1-pair' },
  { id: 'FS4CE', brand: 'Bose Professional', model: 'FreeSpace FS4CE', mount: 'ceiling', woofer: 'small', guide: true, dims: { d: 272, depth: 172 }, kg: null,
    spec: { lf: 70, ca: 145, ca10: 115, sens: 88, sensSpace: 'half', pAes: 50, pBose: 40, maxSpl: 104, z: 8, taps70: [2.5, 5, 10, 20, 40], taps100: [5, 10, 20, 40], ip: 'IP55', outdoor: true },
    tds: A + '687ed921ef7270ec/original/tds_FreeSpace_FS4CE_ltr_enUS.pdf', page: P + 'ceiling-mount/freespace/freespace-fs4ce-in-ceiling-loudspeaker' },
  { id: 'DM5C', brand: 'Bose Professional', model: 'DesignMax DM5C', mount: 'ceiling', woofer: 'large', guide: true, dims: { d: 303, depth: 205 }, kg: null,
    spec: { lf: 65, ca: 130, ca10: 135, sens: 87, sensSpace: 'half', pAes: 60, pBose: 50, maxSpl: 104, z: 8, taps70: [3, 6, 12, 25, 50], taps100: [6, 12, 25, 50], ip: null, outdoor: false },
    tds: A + 'ae945fddf6780af/original/tds_DesignMax_DM5C_LTR_enUS.pdf', page: P + 'ceiling-mount/designmax/designmax-dm5c-1-pair' },
  { id: 'DM6C', brand: 'Bose Professional', model: 'DesignMax DM6C', mount: 'ceiling', woofer: 'large', guide: true, dims: { d: 356, depth: 239 }, kg: 6.5,
    spec: { lf: 59, ca: 120, ca10: 125, sens: 88, sensSpace: 'half', pAes: 125, pBose: 100, maxSpl: 108, z: 8, taps70: [2.5, 5, 10, 20, 40, 80], taps100: [5, 10, 20, 40, 80], ip: null, outdoor: false },
    tds: A + '45b11f1f533e6087/original/tds_DesignMax_DM6C_LTR_enUS.pdf', page: P + 'ceiling-mount/designmax/designmax-dm6c-1-pair' },
  { id: 'DM8C', brand: 'Bose Professional', model: 'DesignMax DM8C', mount: 'ceiling', woofer: 'large', guide: true, dims: { d: 409, depth: 255 }, kg: null,
    spec: { lf: 52, ca: 135, ca10: 120, sens: 91, sensSpace: 'half', pAes: 150, pBose: 125, maxSpl: 112, z: 8, taps70: [2.5, 5, 10, 20, 40, 80], taps100: [5, 10, 20, 40, 80], ip: null, outdoor: false },
    tds: A + '60f9f8cfdb1756b9/original/tds_DesignMax_DM8C_LTR_enUS.pdf', page: P + 'ceiling-mount/designmax/designmax-dm8c' },
  // --- Piekaramie (pendant) skaļruņi atvērtiem griestiem ---
  { id: 'FS2P', brand: 'Bose Professional', model: 'FreeSpace FS2P', mount: 'pendant', woofer: 'small', guide: false, dims: { d: 149, depth: 183 }, kg: 1.47,
    spec: { lf: 83, ca: 140, ca10: 130, sens: 87, sensSpace: 'whole', pAes: 20, pBose: 16, maxSpl: 99, z: 16, taps70: [1, 2, 4, 8, 16], taps100: [2, 4, 8, 16], ip: null, outdoor: false },
    tds: A + '4957126a4973b93d/original/tds_FreeSpace_FS2P_LTR_enUS.pdf', page: P + 'pendant-mount/freespace-pendant-mount/freespace-fs2p-pendant-mount-loudspeaker' },
  { id: 'DM3P', brand: 'Bose Professional', model: 'DesignMax DM3P', mount: 'pendant', woofer: 'small', guide: false, dims: { d: 207, depth: 248 }, kg: 2.5,
    spec: { lf: 75, ca: 130, ca10: 130, sens: 84, sensSpace: 'whole', pAes: 30, pBose: 25, maxSpl: 98, z: 8, taps70: [3, 6, 12, 25], taps100: [6, 12, 25], ip: null, outdoor: false },
    tds: A + '37a7117a9f9c23e6/original/tds_DesignMax_DM3P_LTR_enUS.pdf', page: P + 'pendant-mount/designmax-pendant-mount/designmax-dm3p-loudspeaker-1-pair' },
  { id: 'DM5P', brand: 'Bose Professional', model: 'DesignMax DM5P', mount: 'pendant', woofer: 'large', guide: false, dims: { d: 259, depth: 300 }, kg: 4.1,
    spec: { lf: 65, ca: 120, ca10: 120, sens: 87, sensSpace: 'whole', pAes: 60, pBose: 50, maxSpl: 104, z: 8, taps70: [3, 6, 12, 25, 50], taps100: [6, 12, 25, 50], ip: null, outdoor: false },
    tds: A + '1b256b77ca4aefcc/original/tds_DesignMax_DM5P_LTR_enUS.pdf', page: P + 'pendant-mount/designmax-pendant-mount/designmax-dm5p-loudspeaker-1-pair' },
  { id: 'DM6PE', brand: 'Bose Professional', model: 'DesignMax DM6PE', mount: 'pendant', woofer: 'large', guide: false, dims: { d: 308, depth: 375 }, kg: 5.7,
    spec: { lf: 62, ca: 115, ca10: 115, sens: 89, sensSpace: 'whole', pAes: 125, pBose: 100, maxSpl: 109, z: 8, taps70: [2.5, 5, 10, 20, 40, 80], taps100: [5, 10, 20, 40, 80], ip: 'IP55', outdoor: true },
    tds: A + '179f86e3a96993f6/original/tds_DesignMax_DM6PE_LTR_enUS.pdf', page: P + 'pendant-mount/designmax-pendant-mount/designmax-dm6pe-loudspeaker-1-pair' },
  { id: 'DML88P', brand: 'Bose Professional', model: 'DesignMax Luna DML88P', mount: 'pendant', woofer: 'large', guide: false, dims: { d: 308, depth: 492 }, kg: 10,
    spec: { lf: 40, ca: 140, ca10: null, sens: 85, sensSpace: 'whole', pAes: 140, pBose: 100, maxSpl: 105, z: 8, taps70: [12, 25, 50, 100], taps100: [25, 50, 100], ip: null, outdoor: false },
    tds: A + '36a75ebb2f002f/original/tds_DesignMax_Luna_DML88P_ltr_EN.pdf', page: P + 'pendant-mount/designmax-pendant-mount/designmax-luna-dml88p-loudspeaker' },
  // --- Virsmas (sienas) skaļruņi ---
  { id: 'FS2SE', brand: 'Bose Professional', model: 'FreeSpace FS2SE', mount: 'surface', woofer: 'small', guide: false, dims: { h: 182, w: 113, depth: 114 }, kg: 1.43,
    spec: { lf: 83, ca: 140, ca10: 130, sens: 87, sensSpace: 'whole', pAes: 20, pBose: 16, maxSpl: 99, z: 16, taps70: [1, 2, 4, 8, 16], taps100: [2, 4, 8, 16], ip: 'IP55', outdoor: true },
    tds: A + '3eb5a7c1858ba7b3/original/tds_FreeSpace_FS2SE_LTR_enUS.pdf', page: P + 'surface-mount/freespace-surface-mount/freespace-fs2se-surface-mount-loudspeaker' },
  { id: 'DM3SE', brand: 'Bose Professional', model: 'DesignMax DM3SE', mount: 'surface', woofer: 'small', guide: false, dims: { h: 232, w: 154, depth: 155 }, kg: 2.5,
    spec: { lf: 75, ca: 140, ca10: 135, sens: 86, sensSpace: 'half', pAes: 30, pBose: 25, maxSpl: 100, z: 8, taps70: [3, 6, 12, 25], taps100: [6, 12, 25], ip: 'IP55', outdoor: true },
    tds: A + '480241d9c1fa39f4/original/tds_DesignMax_DM3SE_LTR_enUS.pdf', page: P + 'surface-mount/designmax-surface-mount/designmax-dm3se-1-pair' },
  { id: 'FS4SE', brand: 'Bose Professional', model: 'FreeSpace FS4SE', mount: 'surface', woofer: 'small', guide: false, dims: { h: 254, w: 171, depth: 174 }, kg: 3.08,
    spec: { lf: 70, ca: 125, ca10: 100, sens: 89, sensSpace: 'whole', pAes: 50, pBose: 40, maxSpl: 105, z: 8, taps70: [2.5, 5, 10, 20, 40], taps100: [5, 10, 20, 40], ip: 'IP55', outdoor: true },
    tds: A + '222d652c0ab4d057/original/tds_FreeSpace_FS4SE_LTR_enUS.pdf', page: P + 'surface-mount/freespace-surface-mount/freespace-fs4se-surface-mount-loudspeaker' },
  { id: 'DM5SE', brand: 'Bose Professional', model: 'DesignMax DM5SE', mount: 'surface', woofer: 'large', guide: false, dims: { h: 286, w: 192, depth: 197 }, kg: 4.4,
    spec: { lf: 65, ca: 135, ca10: 130, sens: 89, sensSpace: 'half', pAes: 60, pBose: 50, maxSpl: 106, z: 8, taps70: [3, 6, 12, 25, 50], taps100: [6, 12, 25, 50], ip: 'IP55', outdoor: true },
    tds: A + '68410d847b2ccaa8/original/tds_DesignMax_DM5SE_LTR_enUS.pdf', page: P + 'surface-mount/designmax-surface-mount/designmax-dm5se-1-pair' },
  { id: 'DM6SE', brand: 'Bose Professional', model: 'DesignMax DM6SE', mount: 'surface', woofer: 'large', guide: false, dims: { h: 340, w: 222, depth: 229 }, kg: 5.93,
    spec: { lf: 59, ca: 125, ca10: 115, sens: 90, sensSpace: 'half', pAes: 125, pBose: 100, maxSpl: 110, z: 8, taps70: [2.5, 5, 10, 20, 40, 80], taps100: [5, 10, 20, 40, 80], ip: 'IP55', outdoor: true },
    tds: A + '79d2f140628b805d/original/tds_DesignMax_DM6SE_LTR_enUS.pdf', page: P + 'surface-mount/designmax-surface-mount/designmax-dm6se-1-pair' },
  { id: 'DM8SE', brand: 'Bose Professional', model: 'DesignMax DM8SE', mount: 'surface', woofer: 'large', guide: false, dims: { h: 395, w: 249, depth: 255 }, kg: 10.3,
    spec: { lf: 52, ca: 130, ca10: 115, sens: 93, sensSpace: 'half', pAes: 150, pBose: 125, maxSpl: 114, z: 8, taps70: [2.5, 5, 10, 20, 40, 80], taps100: [5, 10, 20, 40, 80], ip: 'IP55', outdoor: true },
    tds: A + '62fc89666ef89e9b/original/tds_DesignMax_DM8SE_a4_EN.pdf', page: P + 'surface-mount/designmax-surface-mount/designmax-dm8se-loudspeaker' },
  { id: 'DM12SE', brand: 'Bose Professional', model: 'DesignMax DM12SE', mount: 'surface', woofer: 'large', guide: false, dims: { h: 485, w: 407, depth: 406 }, kg: 16.9,
    spec: { lf: 38, ca: 102, ca10: null, sens: 94, sensSpace: 'whole', pAes: 300, pBose: 200, maxSpl: 117, z: 8, taps70: [], taps100: [], ip: 'IP55', outdoor: true },
    tds: A + 'ab003d41e10438b/original/tds_DesIgnMax_DM12SE_ltr_EN.pdf', page: P + 'surface-mount/designmax-surface-mount/designmax-dm12se-loudspeaker' },
];

// Pastiprinātāji. type: 'hz' = tikai 70/100 V; 'lz' = tikai zemā pretestība; 'both' = jebkurš kanāls 4–8 Ω vai 70/100 V.
// ch: kanālu skaits; pCh: nominālā jauda kanālā (W) pie 4–8 Ω un 70/100 V; pCh8: jauda pie 8 Ω, ja atšķiras (IZA LZ);
// share: PowerShare — kopējā jauda (W), ko var sadalīt starp kanāliem, un pMaxCh maksimālā jauda vienā kanālā; minZ: minimālā slodze Ω.
const AMP = 'https://boseprofessional.com/products/power-amplifiers/';
export const AMPS = [
  { id: 'IZA190HZ', model: 'FreeSpace IZA 190-HZ', type: 'hz', ch: 1, pCh: 90, minZ: null, tds: A + '7bb69e46a9fd7c65/original/tds_FreeSpace_IZA_250-LZ-190-HZ_LTR_enUS.pdf', page: AMP + 'mixer-amps/iza/freespace-iza-190-hz-integrated-zone-amplifier', mixer: true },
  { id: 'IZA250LZ', model: 'FreeSpace IZA 250-LZ', type: 'lz', ch: 2, pCh: 50, pCh8: 25, minZ: 4, tds: A + '7bb69e46a9fd7c65/original/tds_FreeSpace_IZA_250-LZ-190-HZ_LTR_enUS.pdf', page: AMP + 'mixer-amps/iza/freespace-iza-250-lz-integrated-zone-amplifier', mixer: true },
  { id: 'IZA2120HZ', model: 'FreeSpace IZA 2120-HZ', type: 'hz', ch: 2, pCh: 120, minZ: null, tds: A + '757c74b2882debd1/original/tds_FreeSpace_IZA_2120-HZ_LTR_enUS.pdf', page: AMP + 'mixer-amps/iza/freespace-iza-2120-hz-integrated-zone-amplifier', mixer: true },
  { id: 'IZA2120LZ', model: 'FreeSpace IZA 2120-LZ', type: 'lz', ch: 2, pCh: 120, pCh8: 60, minZ: 4, tds: A + '14e8cda2a0b9964a/original/tds_FreeSpace_IZA_2120_LZ_LTR_enUS.pdf', page: AMP + 'mixer-amps/iza/freespace-iza-2120-lz-integrated-zone-amplifier', mixer: true },
  { id: 'PS404D', model: 'PowerShare PS404D', type: 'both', ch: 4, pCh: 100, share: 400, pMaxCh: 400, minZ: 4, tds: A + '1ede82a7012a0db1/original/tds_PowerShare_PS404D_LTR_enUS.pdf', page: AMP + 'multichannel-dsp/powershare/powershare-ps404d' },
  { id: 'PS604D', model: 'PowerShare PS604D', type: 'both', ch: 4, pCh: 150, share: 600, pMaxCh: 600, minZ: 4, tds: A + '2f85cec8359761e1/original/tds_PowerShare_PS604D_LTR_enUS.pdf', page: AMP + 'multichannel-dsp/powershare/powershare-ps604d' },
  { id: 'P4150', model: 'PowerSpace P4150+', type: 'both', ch: 4, pCh: 150, minZ: 4, tds: A + '3fd41a58add09979/original/tds_PowerSpace_P4150-_ltr_EN.pdf', page: AMP + 'multichannel-dsp/powerspace/powerspace-p4150' },
  { id: 'P4300', model: 'PowerSpace P4300+', type: 'both', ch: 4, pCh: 300, minZ: 4, tds: A + '7b0e3554100ee263/original/tds_PowerSpace_P4300-_ltr_EN.pdf', page: AMP + 'multichannel-dsp/powerspace/powerspace-p4300' },
  { id: 'P2600A', model: 'PowerSpace P2600A', type: 'both', ch: 2, pCh: 600, minZ: 4, tds: A + '574054f23259ced3/original/tds_PowerSpace_P2600A_ltr_EN.pdf', page: AMP + 'non-dsp/powerspace-non-dsp/powerspace-p2600' },
  { id: 'P21000A', model: 'PowerSpace P21000A', type: 'both', ch: 2, pCh: 1000, minZ: 4, tds: A + '585123b77c83dc93/original/tds_PowerSpace_P21000A_ltr_EN.pdf', page: AMP + 'non-dsp/powerspace-non-dsp/powerspace-p21000' },
  { id: 'PSX1204D', model: 'PowerShareX PSX1204D', type: 'both', ch: 4, pCh: 300, minZ: 4, tds: A + '463512bb5bf26b5f/original/tds_PowerShareX_series_ltr_EN.pdf', page: AMP + 'multichannel-dsp/powershare/powersharex-psx1204d' },
  { id: 'PSX2404D', model: 'PowerShareX PSX2404D', type: 'both', ch: 4, pCh: 600, minZ: 4, tds: A + '463512bb5bf26b5f/original/tds_PowerShareX_series_ltr_EN.pdf', page: AMP + 'multichannel-dsp/powershare/powersharex-psx2404d' },
];

// Bose griestu skaļruņu projektēšanas rokasgrāmatas (dg_in-ceiling_loudspeakers) dati — izmanto testos aprēķinu salīdzināšanai.
// Maksimālais nepārtrauktais līmenis (dB SPL) stāvošam klausītājam (1,5 m), minimālās pārklāšanās izvietojumā, bez telpas atstarojumiem.
export const GUIDE_MAX_LEVEL = {
  heights: [2.4, 2.7, 3, 3.7, 4, 4.3, 5, 5.5, 6, 6.7, 8, 9.8],
  rows: { 'DM3C@25': [98, 95, 93, 90, 89, 88, 86, 85, 84, 83, 81, 79], 'FS4CE@40': [105, 102, 100, 97, 96, 95, 93, 92, 91, 90, 88, 86], 'DM5C@50': [105, 102, 100, 97, 96, 95, 93, 92, 91, 90, 88, 86],
    'DM6C@80': [108, 105, 103, 100, 99, 98, 96, 95, 94, 93, 91, 89], 'DM6C@100': [109, 106, 104, 101, 100, 99, 97, 96, 95, 94, 92, 90], 'DM8C@80': [111, 108, 106, 103, 102, 101, 99, 98, 97, 96, 94, 92], 'DM8C@125': [113, 110, 108, 105, 104, 103, 101, 100, 99, 98, 96, 94] },
};
// Bose rokasgrāmatas izvietojuma reizinātāji M (LSD = (H − L) × M) un ieteiktie montāžas augstumi.
export const GUIDE_MULT = { small: { edge: 3.46, min: 2.45, c2c: 1.73 }, large: { edge: 2.61, min: 1.84, c2c: 1.30 } };
export const GUIDE_HEIGHT = { small: [2.5, 6.1], large: [3, 10] };
export const GUIDE_AMP_HEADROOM = 1.10; // pastiprinātāja izmērs = vajadzīgā jauda × 1,10
export const GUIDE_TRANSFORMER_LOSS = [1, 2]; // dB, 70/100 V transformatora ievades zudumi

export const speakerById = (id) => SPEAKERS.find((s) => s.id === id) || null;
export const ampById = (id) => AMPS.find((a) => a.id === id) || null;
