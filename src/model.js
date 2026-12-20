/* ---------------- the mattress: a honeycomb of small air cells inside a quilted cover ---------------- */
// x runs head (-1) to foot (+1), z runs across; the patient's left is -z.
const HEX = .10;                          // cell size across the flats (m)
const HR = HEX / Math.sqrt(3);            // centre to corner
const ROWDX = HR * 1.5, NROW = 22;
const C30 = Math.cos(Math.PI / 6);
const hexD = (dx, dz) => Math.max(Math.abs(dz), Math.abs(dx * C30 + dz * .5), Math.abs(dx * C30 - dz * .5));
const CELLS = [], ROWSTART = [];
for (let r = 0; r < NROW; r++) {
  const x = (r - (NROW - 1) / 2) * ROWDX, n = r % 2 ? 8 : 9; ROWSTART.push(CELLS.length);
  for (let k = 0; k < n; k++) CELLS.push({ x, z: (k - (n - 1) / 2) * HEX, r, k });
}
const N = CELLS.length;
CELLS.forEach((c, i) => { c.nb = []; CELLS.forEach((d, j) => { if (i !== j && Math.hypot(c.x - d.x, c.z - d.z) < HEX * 1.05) c.nb.push(j); }); });
function cellAt(x, z) {
  const r0 = Math.round(x / ROWDX + (NROW - 1) / 2); let best = -1, bd = 1e9;
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    if (r < 0 || r >= NROW) continue;
    const n = r % 2 ? 8 : 9, k0 = Math.round(z / HEX + (n - 1) / 2);
    for (let k = k0 - 1; k <= k0 + 1; k++) { if (k < 0 || k >= n) continue; const i = ROWSTART[r] + k, c = CELLS[i], d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  }
  return best;
}

/* ---------------- where the body presses (supine) ----------------
   share = part of the body weight resting there; base = pressure for this patient lying calm (mmHg);
   rp = how wide the pressure peak is, rs = how wide the body part spreads its weight when a cell under it softens */
const SITES = [
  { id: 'head', n: 'Back of head',        s: 'Head',       x: -.86, z: 0,     rp: .05,  rs: .09,  share: .08,  base: 16, sl: 1, side: 0,  fix: 'head' },
  { id: 'scL',  n: 'Left shoulder blade',  s: 'L shoulder', x: -.50, z: -.09,  rp: .07,  rs: .11,  share: .09,  base: 20, sl: 1, side: -1, fix: 'tilt' },
  { id: 'scR',  n: 'Right shoulder blade', s: 'R shoulder', x: -.50, z: .09,   rp: .07,  rs: .11,  share: .09,  base: 20, sl: 1, side: 1,  fix: 'tilt' },
  { id: 'back', n: 'Mid back',             s: 'Mid back',   x: -.36, z: 0,     rp: .08,  rs: .12,  share: .07,  base: 12, sl: 0, side: 0,  fix: 'tilt' },
  { id: 'sac',  n: 'Sacrum',               s: 'Sacrum',     x: -.14, z: 0,     rp: .06,  rs: .11,  share: .17,  base: 26, sl: 1, side: 0,  fix: 'tilt', pelvis: 1 },
  { id: 'buL',  n: 'Left buttock',         s: 'L buttock',  x: -.01, z: -.085, rp: .07,  rs: .11,  share: .10,  base: 20, sl: 1, side: -1, fix: 'tilt', pelvis: 1 },
  { id: 'buR',  n: 'Right buttock',        s: 'R buttock',  x: -.01, z: .085,  rp: .07,  rs: .11,  share: .10,  base: 20, sl: 1, side: 1,  fix: 'tilt', pelvis: 1 },
  { id: 'elL',  n: 'Left elbow',           s: 'L elbow',    x: -.29, z: -.225, rp: .035, rs: .085, share: .02,  base: 18, sl: 1, side: -1, fix: 'arm' },
  { id: 'elR',  n: 'Right elbow',          s: 'R elbow',    x: -.29, z: .225,  rp: .035, rs: .085, share: .02,  base: 18, sl: 1, side: 1,  fix: 'arm' },
  { id: 'haL',  n: 'Left forearm',         s: 'L forearm',  x: -.04, z: -.232, rp: .05,  rs: .09,  share: .02,  base: 10, sl: 0, side: -1, fix: 'arm' },
  { id: 'haR',  n: 'Right forearm',        s: 'R forearm',  x: -.04, z: .232,  rp: .05,  rs: .09,  share: .02,  base: 10, sl: 0, side: 1,  fix: 'arm' },
  { id: 'thL',  n: 'Left thigh',           s: 'L thigh',    x: .24,  z: -.095, rp: .08,  rs: .12,  share: .05,  base: 14, sl: 0, side: -1, fix: 'legs' },
  { id: 'thR',  n: 'Right thigh',          s: 'R thigh',    x: .24,  z: .095,  rp: .08,  rs: .12,  share: .05,  base: 14, sl: 0, side: 1,  fix: 'legs' },
  { id: 'caL',  n: 'Left calf',            s: 'L calf',     x: .56,  z: -.1,   rp: .07,  rs: .11,  share: .04,  base: 12, sl: 1, side: -1, fix: 'legs' },
  { id: 'caR',  n: 'Right calf',           s: 'R calf',     x: .56,  z: .1,    rp: .07,  rs: .11,  share: .04,  base: 12, sl: 1, side: 1,  fix: 'legs' },
  { id: 'heL',  n: 'Left heel',            s: 'L heel',     x: .80,  z: -.1,   rp: .035, rs: .085, share: .025, base: 22, sl: 1, side: -1, fix: 'legs' },
  { id: 'heR',  n: 'Right heel',           s: 'R heel',     x: .80,  z: .1,    rp: .035, rs: .085, share: .025, base: 22, sl: 1, side: 1,  fix: 'legs' }
];
{ const t = SITES.reduce((a, s) => a + s.share, 0); SITES.forEach(s => { s.share /= t; }); }
const SI = {}; SITES.forEach((s, i) => { SI[s.id] = i; });
const ZSAC = SI.sac, NS = SITES.length;
SITES.forEach(s => {
  s.k = []; let gs = 0;
  CELLS.forEach((c, i) => {
    const de = Math.max(0, Math.hypot(c.x - s.x, c.z - s.z) - .04);
    const g = Math.exp(-((de / s.rs) ** 2)), ph = Math.exp(-((de / s.rp) ** 2));
    if (g > .01 || ph > .01) { s.k.push({ c: i, g, ph }); gs += g; }
  });
  s.k.forEach(e => { e.g /= gs; });
  s.core = s.k.filter(e => e.ph >= .6).map(e => e.c);
  if (!s.core.length) s.core = [cellAt(s.x, s.z)];
});

/* ---------------- valve groups (Option B): the sheet reads every cell, valves drive small groups ----------------
   one valve per cell under the head, elbows and heels; one per pair under the sacrum, buttocks and shoulder blades;
   up to four neighbouring cells per valve everywhere else */
const dS = (c, id) => Math.hypot(c.x - SITES[SI[id]].x, c.z - SITES[SI[id]].z);
const ONE = [['head', .07], ['elL', .085], ['elR', .085], ['heL', .088], ['heR', .088]];
const TWO = [['sac', .16], ['buL', .09], ['buR', .09], ['scL', .12], ['scR', .12]];
const GRP = [], gOf = new Array(N).fill(-1);
const mkG = cells => { cells.forEach(i => { gOf[i] = GRP.length; }); GRP.push({ cells }); };
CELLS.forEach((c, i) => { if (ONE.some(([id, r]) => dS(c, id) < r)) mkG([i]); });
const inTwo = c => TWO.some(([id, r]) => dS(c, id) < r);
CELLS.forEach((c, i) => {
  if (gOf[i] >= 0 || !inTwo(c)) return;
  const j = c.nb.filter(j => gOf[j] < 0 && inTwo(CELLS[j])).sort((a, b) => (CELLS[a].r - CELLS[b].r) || (CELLS[a].k - CELLS[b].k))[0];
  mkG(j === undefined ? [i] : [i, j]);
});
CELLS.forEach((c, i) => {
  if (gOf[i] >= 0) return;
  const g = [i];
  while (g.length < 4) {
    const cx = g.reduce((a, j) => a + CELLS[j].x, 0) / g.length, cz = g.reduce((a, j) => a + CELLS[j].z, 0) / g.length;
    const cand = [...new Set(g.flatMap(j => CELLS[j].nb))].filter(j => gOf[j] < 0 && !g.includes(j) && j > i);
    if (!cand.length) break;
    cand.sort((a, b) => Math.hypot(CELLS[a].x - cx, CELLS[a].z - cz) - Math.hypot(CELLS[b].x - cx, CELLS[b].z - cz));
    g.push(cand[0]);
  }
  mkG(g);
});
// a lone cell left over away from the bony spots joins a neighbouring small group
GRP.forEach((G, gi) => {
  if (G.cells.length !== 1 || G.gone) return;
  const c = CELLS[G.cells[0]]; if (ONE.some(([id, r]) => dS(c, id) < r) || inTwo(c)) return;
  const to = [...new Set(c.nb.map(j => gOf[j]))].filter(h => h !== gi && !GRP[h].gone && GRP[h].cells.length < 4 && !GRP[h].cells.some(j => inTwo(CELLS[j]) || ONE.some(([id, r]) => dS(CELLS[j], id) < r)))
    .sort((a, b) => GRP[a].cells.length - GRP[b].cells.length)[0];
  if (to === undefined) return;
  GRP[to].cells.push(G.cells[0]); G.gone = true;
});
{ const keep = GRP.filter(G => !G.gone); GRP.length = 0; keep.forEach(G => { G.cells.forEach(i => { gOf[i] = GRP.length; }); GRP.push(G); }); }
const NG = GRP.length;
GRP.forEach((G, gi) => {
  G.n = G.cells.length;
  G.x = G.cells.reduce((a, i) => a + CELLS[i].x, 0) / G.n; G.z = G.cells.reduce((a, i) => a + CELLS[i].z, 0) / G.n;
  G.nb = [...new Set(G.cells.flatMap(i => CELLS[i].nb.map(j => gOf[j])))].filter(h => h !== gi);
  G.head = G.x < -.72;
});
CELLS.forEach((c, i) => { c.g = gOf[i]; });

/* ---------------- weight, contact area and pressure ----------------
   The patient's weight never changes. Each body part rests on the cells under it. A cell that is softer than its
   neighbours pushes back less, so it carries less of that part's weight and the cells around it carry more. */
const MMHG = 133.322, WEIGHT_N = 65 * 9.81;
const CALM_SHARE = SITES.map(s => s.share);
const BASE = 18, MAXP = 45;
const PLAT = .55, FOAM = .03, CH = .14, COVER = .008;
const RELIEF_REL = .7, HEAD_REL = .8, LIFT_REL = 1.12, TILT_UP = 1.35, TILT_DOWN = .4, ROLL = 1.85;
const cellH = f => CH * (.3 + .7 * clamp(f, 0, 1.4));
const thrOf = b => b <= 12 ? 30 : b <= 14 ? 32 : b <= 18 ? 34 : 36;   // example rule: higher risk, lower limit
const thr = () => thrOf(S.braden);
const BASE_MC = { rh: 52, heelRh: 47, temp: 33.2, heelTemp: 31.6 };
const kOfRel = rel => clamp(1 + (rel - 1) * 1.8, .1, 1.45);   // how firmly a cell pushes back at this fill (1 = normal)
function solveP(L, A, kOf, sink) {
  const p = new Float32Array(N), w = new Float32Array(N), kc = new Float32Array(N);
  for (let i = 0; i < N; i++) kc[i] = kOf(gOf[i]);
  SITES.forEach((s, f) => {
    const sk = sink && s.pelvis, kk = c => sk ? 1 - (1 - kc[c]) * .12 : kc[c];   // a sinking pelvis goes down with its cells
    let K = 0; s.k.forEach(e => { K += e.g * kk(e.c); });
    const pf = L[f] / A[f] / MMHG;
    s.k.forEach(e => {
      const k = kk(e.c), rel = k / Math.max(K, 1e-6), area = k < 1 ? 1 + (sk ? .04 : .35) * (1 - k) : 1;
      const v = pf * e.ph * rel / area; p[e.c] += v * v; w[e.c] += L[f] * e.g * rel;
    });
  });
  for (let i = 0; i < N; i++) p[i] = Math.sqrt(p[i]);   // overlapping body parts: root-sum-square, not a plain sum
  return { p, w };
}
// contact areas, sized so a calm patient gives the base readings above
const AREA = SITES.map(s => s.share * WEIGHT_N / (s.base * MMHG));
{
  const L = SITES.map(s => s.share * WEIGHT_N), A0 = AREA.slice();
  for (let it = 0; it < 60; it++) {
    const { p } = solveP(L, AREA, () => 1, false);
    SITES.forEach((s, f) => { const r = Math.max(...s.core.map(c => p[c])); AREA[f] = clamp(AREA[f] * Math.pow(r / s.base, .7), A0[f] * .3, A0[f] * 20); });
  }
}
// a tilted mattress: weight moves to the down side, and the sacrum's load rolls onto the lower buttock
function siteLoads(P, a, ds) {
  const L = P.map(v => v * S.presence), A = AREA.slice();
  if (a > 0) {
    const tot = L.reduce((x, y) => x + y, 0);
    SITES.forEach((s, f) => { if (s.side === ds) { L[f] *= 1 + .45 * a; A[f] *= 1 + .45 * a; } else if (s.side === -ds) L[f] *= 1 - .45 * a; });
    const bu = SI[ds < 0 ? 'buL' : 'buR'], mv = L[ZSAC] * .5 * a; L[ZSAC] -= mv; L[bu] += mv; A[bu] *= 1 + .8 * a;
    const t2 = L.reduce((x, y) => x + y, 0); if (t2 > 0) L.forEach((v, f) => { L[f] = v * tot / t2; });
  }
  return { L, A };
}
const relNow = gi => { const g = S.g[gi]; return g.f / Math.max(.05, g.base); };
function computeOut(ov) {   // ov: Map(group → planned fill) to predict; without it, the bed as it is now
  const a = clamp(Math.abs(S.bedTilt) / 15, 0, 1), ds = S.bedTilt > 0 ? -1 : 1;
  const { L, A } = siteLoads(S.P, a, ds);
  const r = solveP(L, A, gi => kOfRel(ov && ov.has(gi) ? ov.get(gi) : relNow(gi)), S.sink);
  r.L = L; return r;
}
const coreMax = (p, f) => { let m = 0; for (const c of SITES[f].core) m = Math.max(m, p[c]); return m; };

/* ---------------- state ---------------- */
const S = { braden: 12 };
let realT = 0, logDirty = true, alertsDirty = true;
const REST_DEMO = 7;   // seconds here; about 30 minutes in the real bed
const LEAKG = gOf[cellAt(SITES[SI.thR].x, SITES[SI.thR].z)];
const STUCKG = gOf[cellAt(SITES[SI.scL].x, SITES[SI.scL].z)];
const FAULTC = CELLS.map((c, i) => i).filter(i => dS(CELLS[i], 'caL') < .1);
function freshState() {
  Object.assign(S, {
    P: CALM_SHARE.map(s => s * WEIGHT_N), push: [], drag: -1, hold: new Map(),
    presence: 1, presenceT: 1, occupied: true,
    tilt: 0, bedTilt: 0, selfRoll: 0, tiltDir: 0, tiltPending: false, sink: false,
    mains: true, battery: 100, stuck: -1,
    mc: Object.assign({}, BASE_MC), mcT: Object.assign({}, BASE_MC), ack: {},
    alerts: [], kpi: { eased: 0, alerts: 0, tilts: 0, skin: 0, pads: 0, repos: 0 },
    nurse: 0, nurseUntil: 0, nurseReach: 0, flash: null, lastBusy: 0,
    g: GRP.map(() => ({ f: 1, base: 1, rel: 1, target: 1, cmd: false, state: 'normal', job: 0, leak: 0, topups: 0, hot: 0, cool: 0, tries: 0, blocked: false, max: 0, pressure: BASE })),
    fault: new Uint8Array(N), faultT: 0, garbage: new Float32Array(N), gT: -1,
    out: new Float32Array(N), site: SITES.map(s => s.base), loadN: CALM_SHARE.map(s => s * WEIGHT_N), cellW: new Float32Array(N),
    jobs: [], jobId: 0, tiltSrc: null, reposSrc: null, manualSrc: null,
    log: [{ c: 'air', m: 'Bed set up: all ' + N + ' cells filled to the same pressure, pressure-map sheet zeroed' }, { c: 'ok', m: 'Patient on bed. Braden ' + S.braden + ' entered → limit ' + thrOf(S.braden) + ' mmHg' }]
  });
  readOut();
  logDirty = alertsDirty = true;
}
function log(m, c = 'info') { S.log.push({ c, m }); if (S.log.length > 300) S.log.shift(); logDirty = true; }
function raise(id, sev, title, detail, acts) {
  if (S.alerts.some(a => a.id === id)) return;
  S.alerts.push({ id, sev, title, detail, acts: acts || [] });
  if (sev === 'red') S.kpi.alerts++;
  log(title, sev === 'red' ? 'red' : 'amber');
  alertsDirty = true; pushNote(title, detail, sev);
}
function clearAlert(id) { const n = S.alerts.length; S.alerts = S.alerts.filter(a => a.id !== id); if (n !== S.alerts.length) alertsDirty = true; }
const has = id => S.alerts.some(a => a.id === id);

// measured readings: the pressure-map sheet over every cell
function readOut() {
  const r = computeOut();
  S.loadN = r.L; S.cellW = r.w;
  const live = S.presence > .5;
  if (Math.floor(realT * 3) !== S.gT) { S.gT = Math.floor(realT * 3); for (let i = 0; i < N; i++) S.garbage[i] = ((Math.sin((S.gT + i * 7.3) * 12.9898) * 43758.5453) % 1) * 110 - 30; }
  for (let i = 0; i < N; i++) {
    if (S.fault[i]) { S.out[i] = NaN; continue; }
    S.out[i] = Math.max(0, r.p[i] + (live && r.p[i] > .5 ? Math.sin(realT * 1.7 + i * 3.1) * .2 + Math.sin(realT * .63 + i * 1.3) * .15 : 0));
  }
  SITES.forEach((s, f) => { let m = 0, bad = false; for (const c of s.core) { if (isNaN(S.out[c])) bad = true; else m = Math.max(m, S.out[c]); } S.site[f] = bad ? NaN : m; });
  S.g.forEach((g, gi) => {
    let m = 0, bad = false; for (const c of GRP[gi].cells) { if (isNaN(S.out[c])) bad = true; else m = Math.max(m, S.out[c]); }
    g.max = bad ? NaN : m; g.pressure = BASE * Math.pow(Math.max(g.f, 0), 1.6) + (bad ? 0 : m * .3);
  });
}
// change the posture so that spot f reads v mmHg; the weight comes from (or goes to) every other part of the body
function setSitePressure(f, v) {
  for (let it = 0; it < 8; it++) {
    const cur = coreMax(computeOut().p, f), e = v - cur;
    if (Math.abs(e) < .15) break;
    const gain = S.P[f] > 1 && cur > .5 ? S.P[f] / cur : AREA[f] * MMHG;
    const tot = S.P.reduce((a, x, j) => j === f ? a : a + x, 0);
    const dP = clamp(e * gain, -S.P[f], tot * .9);
    S.P[f] += dP; S.P.forEach((x, j) => { if (j !== f) S.P[j] -= dP * x / Math.max(tot, 1e-6); });
  }
}
function settleToCalm(dt, tau) { const k = 1 - Math.exp(-dt / tau); S.P.forEach((v, f) => { S.P[f] = v + (CALM_SHARE[f] * WEIGHT_N - v) * k; }); }
// spots pressed on the sensor box (S.hold: spot → newtons): their weight is set from outside, the rest of the body
// carries what is left. It is weight, not a reading, so the bed can still soften the cells under a pressed spot.
function holdLoads() {
  const held = f => S.hold.has(f) && S.drag !== f;
  let W = 0, rest = 0, sum = 0;
  S.P.forEach((x, f) => { W += x; if (held(f)) sum += S.hold.get(f); else rest += x; });
  const k = Math.min(1, W * .9 / Math.max(sum, 1e-6)), left = W - sum * k;
  S.P.forEach((x, f) => { S.P[f] = held(f) ? S.hold.get(f) * k : x * left / Math.max(rest, 1e-6); });
}
const NODE_SITE = { occiput: () => 'head', scapula: z => z < 0 ? 'scL' : 'scR', back: () => 'back', sacrum: () => 'sac', buttock: z => z < 0 ? 'buL' : 'buR', thigh: z => z < 0 ? 'thL' : 'thR', calf: z => z < 0 ? 'caL' : 'caR', heel: z => z < 0 ? 'heL' : 'heR' };
const dentScale = (nd, z) => { const f = SI[NODE_SITE[nd.k](z)], v = S.site[f]; return clamp((isNaN(v) ? SITES[f].base : v) / SITES[f].base, .25, 1.8); };

/* ---------------- the bed's rules: one hotspot at a time, each with its own ring (all from measured pressures) ---------------- */
function setRel(gi, rel, state, job) { const g = S.g[gi]; g.rel = rel; g.state = state; g.job = job || 0; g.target = g.base * rel; g.cmd = true; }
function setBase(gi, base) { const g = S.g[gi]; g.base = base; g.target = base * g.rel; g.cmd = true; }
const free = gi => { const g = S.g[gi]; return !g.job && g.state === 'normal' && !isNaN(g.max) && S.stuck !== gi; };
const nC = gs => gs.reduce((a, h) => a + GRP[h].n, 0);
const cellsTxt = n => n + (n === 1 ? ' cell' : ' cells');
const valvesTxt = n => n + (n === 1 ? ' valve' : ' valves');
function siteAtCell(c) {   // the body part pressing hardest on this cell
  let best = SI.back, bv = -1;
  SITES.forEach((s, f) => { const e = s.k.find(e => e.c === c); if (e) { const v = e.ph * S.loadN[f] / AREA[f]; if (v > bv) { bv = v; best = f; } } });
  return best;
}
function hottest(gs) { let bc = GRP[gs[0]].cells[0], bv = -1; gs.forEach(h => GRP[h].cells.forEach(c => { if (S.out[c] > bv) { bv = S.out[c]; bc = c; } })); return { c: bc, v: bv }; }
const jobMax = J => Math.max(0, ...J.hot.map(h => S.g[h].max).filter(v => !isNaN(v)));
const ringMax = J => Math.max(0, ...J.ring.map(h => S.g[h].max).filter(v => !isNaN(v)));
const jobOf = f => S.jobs.find(J => SITES[f].core.some(c => J.hot.includes(gOf[c])));
function planJob(hot) {
  const T = thr(), hc = hottest(hot), f = siteAtCell(hc.c), s = SITES[f];
  const rel = s.id === 'head' ? HEAD_REL : RELIEF_REL;
  // 1. the ring of cell groups around the hotspot; predict the weight they would take, drop any that would reach their own limit
  //    a neighbour that is already close to the limit is part of the hotspot: it is softened too
  hot = hot.slice();
  const ringOf = () => [...new Set(hot.flatMap(h => GRP[h].nb))].filter(h => !hot.includes(h) && free(h));
  let ring = ringOf();
  for (let pass = 0; pass < 5; pass++) {
    const ov = new Map(); hot.forEach(h => ov.set(h, rel)); ring.forEach(h => ov.set(h, LIFT_REL));
    const p = computeOut(ov).p, bad = ring.filter(h => GRP[h].cells.some(c => p[c] >= T - .5));
    if (!bad.length) break;
    const join = bad.filter(h => S.g[h].max >= T * .85 && hot.length < 6);
    if (join.length) { hot.push(...join); ring = ringOf(); } else ring = ring.filter(h => !bad.includes(h));
  }
  if (!ring.length) { escalate(f, hot, 'The cells around it are already near their own limit, so there is nowhere to move the weight.'); return; }
  // 2. soften only the hotspot's cells, firm up the ring a little
  const id = ++S.jobId;
  hot.forEach(h => setRel(h, rel, 'soft', id)); ring.forEach(h => setRel(h, LIFT_REL, 'firm', id));
  S.jobs.push({ id, f, hot, ring, mode: 'relief', settle: 0, rest: 0, nbHot: 0, before: hc.v });
  log(s.n + ' at ' + Math.round(hc.v) + ' mmHg → softening the ' + cellsTxt(nC(hot)) + ' under it (' + valvesTxt(hot.length) + '), firming the ' + nC(ring) + ' around it', 'air');
  S.lastBusy = realT;
}
function refillJob(J) { J.hot.concat(J.ring).forEach(h => { if (S.g[h].job === J.id) setRel(h, 1, 'refill', J.id); }); J.mode = 'refill'; J.settle = 0; }
function dropJob(J, refill) {
  J.hot.concat(J.ring).forEach(h => { const g = S.g[h]; if (g.job !== J.id) return; if (refill && g.rel !== 1) setRel(h, 1, 'refill', 0); else { g.job = 0; if (g.state === 'refill' && !g.cmd) g.state = 'normal'; } });
  S.jobs = S.jobs.filter(x => x !== J);
}
function escalate(f, gs, why) {
  const s = SITES[f], T = thr();
  gs.forEach(h => { S.g[h].blocked = true; });
  if (s.fix === 'tilt') { S.tiltSrc = gs.slice(); raise('tilt', 'red', s.n + ' still above ' + T + ' mmHg', why + ' Tilt the patient, then check the skin.', TILT_ACTS); }
  else { S.reposSrc = gs.slice(); raise('repos', 'red', s.n + ' still above ' + T + ' mmHg', why + ' ' + FIXTXT[s.fix], [['Repositioned', 'repos']]); }
}
const FIXTXT = { arm: 'Move the arm so the elbow is free, then check the skin.', legs: 'Reposition the legs, then check the heels.', head: 'Reposition the head, then check the skin.' };
function jobRules(dt) {
  const T = thr();
  S.g.forEach((g, gi) => {
    if (S.presence < .9 || isNaN(g.max) || S.tiltPending) { g.hot = 0; return; }
    g.cool = g.max < T - 3 ? g.cool + dt : 0;
    if (g.cool > 1 && g.blocked) { g.blocked = false; g.tries = 0; }
    g.hot = free(gi) && g.max > T ? g.hot + dt : 0;
  });
  const cooled = src => src && src.every(h => S.g[h].cool > 1);
  if (has('tilt') && cooled(S.tiltSrc)) clearAlert('tilt');
  if (has('repos') && cooled(S.reposSrc)) clearAlert('repos');
  if (has('manual') && cooled(S.manualSrc)) clearAlert('manual');
  if (S.presence >= .9 && !S.tiltPending) {
    const ready = S.g.map((g, gi) => gi).filter(gi => S.g[gi].hot > 1.6 && !S.g[gi].blocked);
    if (ready.length && !S.mains) { S.manualSrc = ready; const f = siteAtCell(hottest(ready).c); raise('manual', 'red', SITES[f].n + ' pressure high, bed on battery', 'The pump is off, so reposition the patient by hand.', [['Repositioned', 'manual']]); }
    else if (ready.length) {
      const seen = new Set();
      ready.forEach(g0 => {
        if (seen.has(g0) || !free(g0)) return;
        const comp = [], st = [g0]; seen.add(g0);
        while (st.length) { const h = st.pop(); comp.push(h); GRP[h].nb.forEach(n => { if (!seen.has(n) && free(n) && S.g[n].max > T && !S.g[n].blocked) { seen.add(n); st.push(n); } }); }
        planJob(comp);
      });
    }
  }
  S.jobs.slice().forEach(J => {
    const s = SITES[J.f], p = jobMax(J), settled = J.hot.concat(J.ring).every(h => !S.g[h].cmd);
    if (J.mode === 'relief') {
      if (settled) J.settle += dt;
      if (J.settle > 1.2) {
        const b = Math.round(J.before);
        if (p < T) {
          S.flash = { f: J.f, text: s.n + ' ' + b + ' → ' + Math.round(p) + ' mmHg ✓', cls: 'good', until: realT + 3.6 };
          S.kpi.eased++;
          log(s.n + ' down from ' + b + ' to ' + Math.round(p) + ' mmHg ✓ The ring around it is at ' + Math.round(ringMax(J)) + ' mmHg. Resting', 'ok');
          Object.assign(J, { mode: 'rest', rest: REST_DEMO, nbHot: 0 });
        } else {
          S.flash = { f: J.f, text: s.n + ' still ' + Math.round(p) + ' mmHg ✗', cls: 'badl', until: realT + 4 };
          log('Softening didn\'t help: ' + s.n.toLowerCase() + ' still ' + Math.round(p) + ' mmHg. Cells refilled', 'red');
          dropJob(J, true); escalate(J.f, J.hot, 'The bed could not bring it down by itself.');
        }
      }
    } else if (J.mode === 'rest') {
      J.rest -= dt;
      // the ring carrying the extra weight gets priority: end the rest early if it reaches its own limit
      J.nbHot = ringMax(J) >= T ? J.nbHot + dt : 0;
      if (J.nbHot > 1) { log('The cells around the ' + s.n.toLowerCase() + ' reached the limit → ending its rest early', 'amber'); refillJob(J); }
      else if (J.rest <= 0) { log(s.n + ' rest over → refilling slowly, then re-checking', 'air'); refillJob(J); }
    } else if (J.mode === 'refill') {
      if (settled) J.settle += dt;
      if (J.settle > 1.2) {
        if (p < T) {
          S.flash = { f: J.f, text: s.n + ' back to normal · ' + Math.round(p) + ' mmHg ✓', cls: 'good', until: realT + 3.2 };
          log(s.n + ' refilled and re-checked: ' + Math.round(p) + ' mmHg. Back to normal', 'ok');
          J.hot.forEach(h => { S.g[h].tries = 0; }); dropJob(J, false);
        } else {
          dropJob(J, false);
          const tries = Math.max(...J.hot.map(h => ++S.g[h].tries));
          if (tries >= 2) escalate(J.f, J.hot, 'Pressure keeps coming back after each rest.');
          else log(s.n + ' back up to ' + Math.round(p) + ' mmHg after refilling → relieving again', 'amber');
        }
      }
    }
  });
}
const TILT_ACTS = [['Tilt left', 'tiltL'], ['Tilt right', 'tiltR']];
// the tilt is a smooth slope: each cell group's fill depends on how far across the mattress it sits
const tiltBase = (z, dir) => { const u = clamp(z / .3, -1, 1) * dir; return u < 0 ? 1 + u * (1 - TILT_DOWN) : 1 + u * (TILT_UP - 1); };
function setTilt(dir, why) {   // dir +1: left side down, -1: right side down, 0: flat
  if (S.presence < .5 || dir === S.tiltDir) return;
  if (!S.mains) { log('Tilt not possible on battery: the pump is off', 'amber'); return; }
  S.jobs.slice().forEach(J => dropJob(J, true));
  S.g.forEach(g => { g.blocked = false; g.tries = 0; });
  S.tiltDir = dir;
  GRP.forEach((G, gi) => { if (!G.head) setBase(gi, dir ? tiltBase(G.z, dir) : 1); });
  S.tiltPending = true;
  const where = dir > 0 ? 'left' : 'right';
  log(dir ? 'Mattress tilting patient onto their ' + where + ' side: cells deflate gradually towards the ' + where + ' and inflate towards the ' + (dir > 0 ? 'right' : 'left') + (why ? ' (' + why + ')' : '') : 'Mattress levelling out: patient back flat' + (why ? ' (' + why + ')' : ''), 'air');
  if (has('tilt')) { clearAlert('tilt'); raise('skin', 'amber', 'Check sacrum skin', 'Look and feel for redness or warmth, then tap Skin checked.', [['Skin checked', 'skin']]); }
  if (dir) S.kpi.tilts++;
  S.lastBusy = realT;
}
function nurseVisit(reach) { S.nurseUntil = realT + 4.5; S.nurseReach = reach ? 1 : 0; }
function actSkin() { S.kpi.skin++; ['skin', 'warm', 'heelwarm'].forEach(clearAlert); S.mcT.temp = BASE_MC.temp; S.mcT.heelTemp = BASE_MC.heelTemp; S.ack.warm = S.ack.heelwarm = true; log('Skin check done by nurse, skin aired', 'ok'); nurseVisit(false); }
function actPad() { S.kpi.pads++; S.mcT.rh = BASE_MC.rh; S.mcT.heelRh = BASE_MC.heelRh; S.mc.rh = Math.min(S.mc.rh, 68); S.mc.heelRh = Math.min(S.mc.heelRh, 68); ['wet', 'heelwet'].forEach(clearAlert); log('Pad changed by nurse, skin dried', 'ok'); nurseVisit(true); }
function actReposition(id) { S.P = CALM_SHARE.map(s => s * WEIGHT_N); S.push = []; clearAlert(id); S.g.forEach(g => { g.blocked = false; g.tries = 0; }); S.kpi.repos++; log('Nurse repositioned the patient', 'ok'); nurseVisit(true); }
function actBack() { S.presenceT = 1; clearAlert('exit'); log('Patient back in bed', 'ok'); }
function actLeak() { S.g.forEach((g, gi) => { g.leak = 0; g.topups = 0; if (g.state === 'normal' && !g.job && g.f < g.target * .97) { g.cmd = true; } }); clearAlert('leak'); log('Leak repaired, cells holding', 'ok'); }
function actFault() { S.fault.fill(0); S.faultT = 0; clearAlert('fault'); log('Pressure-map sheet reconnected, readings back to normal', 'ok'); }
function actPower() { if (S.mains) return; S.mains = true; ['power', 'battery'].forEach(clearAlert); log('Mains power back. Battery charging', 'ok'); }
const ACTS = { tiltL: () => setTilt(1, 'nurse, from the phone'), tiltR: () => setTilt(-1, 'nurse, from the phone'), flat: () => setTilt(0, 'nurse, from the phone'),
  skin: actSkin, pad: actPad, repos: () => actReposition('repos'), manual: () => actReposition('manual'), back: actBack, leak: actLeak, fault: actFault, power: actPower, ok: id => clearAlert(id) };
const EV = {
  exit: on => { if (on) { if (S.presence > .5) S.presenceT = 0; } else actBack(); },
  leak: on => { if (on) { S.g[LEAKG].leak = .045; S.g[LEAKG].topups = 0; } else actLeak(); },
  power: on => { if (on) { if (!S.mains) return; S.mains = false; raise('power', 'amber', 'Mains power lost: on battery', 'Valves stay shut, cells keep their air. Sensing and alarms keep running.', [['Power back', 'power']]); } else actPower(); },
  fault: on => { if (on) { FAULTC.forEach(c => { S.fault[c] = 1; }); S.faultT = 0; } else actFault(); },
  stuck: on => { if (on) { const g = S.g[STUCKG]; if (g.state === 'normal' && !g.job) { S.stuck = STUCKG; g.target = 2.2; g.cmd = true; log('Fault test: pump keeps running into the cells under the left shoulder blade', 'info'); } } else { S.stuck = -1; } }
};
const evOn = { exit: () => S.presenceT < .5, leak: () => S.g[LEAKG].leak > 0, power: () => !S.mains, fault: () => S.fault[FAULTC[0]] === 1, stuck: () => S.stuck >= 0 };

/* ---------------- one step of the bed (real seconds, no clock) ---------------- */
function tick(dt) {
  realT += dt;
  for (const k in S.mc) { const r = k.endsWith('emp') ? 1.2 : 16; S.mc[k] += clamp(S.mcT[k] - S.mc[k], -r * dt, r * dt); }
  S.presence += clamp(S.presenceT - S.presence, -dt * .6, dt * .6);
  S.nurse = clamp(S.nurse + (realT < S.nurseUntil ? dt * 1.5 : -dt * 1.2), 0, 1);
  // a recorded scenario changing the posture smoothly
  if (S.push.length) S.push = S.push.filter(({ f, v }) => { const cur = S.site[f]; if (isNaN(cur) || Math.abs(v - cur) < .4) return false; setSitePressure(f, cur + clamp(v - cur, -12 * dt, 12 * dt)); return true; });
  // while a hotspot rests (or the patient lies tilted) their weight settles back as they make small movements
  if (S.drag < 0 && !S.push.length && (S.jobs.some(J => J.mode === 'rest') || (S.tiltDir && !S.tiltPending))) settleToCalm(dt, S.tiltDir ? 3 : 2.5);
  if (S.hold.size) holdLoads();
  // more weight on one side of the trunk and legs rolls the body a little that way (the arms don't)
  let Lw = 0, Rw = 0; SITES.forEach((s, f) => { if (s.fix === 'arm') return; if (s.side < 0) Lw += S.P[f]; else if (s.side > 0) Rw += S.P[f]; });
  const rollT = clamp((Lw - Rw) / 60 * 6, -8, 8) * S.presence, k = reduceMotion ? 1 : 1 - Math.exp(-dt * 2);
  S.selfRoll += (rollT - S.selfRoll) * k;

  let pump = false;
  S.g.forEach((g, gi) => {
    g.filling = g.venting = false; g.leaking = !!g.leak;
    if (g.leak) g.f = Math.max(0, g.f - g.leak * dt);
    if (!g.cmd || !S.mains) return;
    if (g.target > g.f + .004) { g.f = Math.min(g.target, g.f + (gi === S.stuck ? .4 : g.state === 'refill' ? .18 : .25) * dt); g.filling = true; pump = true; }
    else if (g.target < g.f - .004) { g.f += (g.target - g.f) * (1 - Math.exp(-dt / .8)); g.venting = true; if (Math.abs(g.f - g.target) < .008) g.f = g.target; }
    else { g.cmd = false; if (g.state === 'refill') g.state = 'normal'; }
  });
  S.pump = pump;
  // how far the mattress is tilted, from the cell groups either side of the spine (hotspot dips left out)
  let hl = 0, hr = 0, nl = 0, nr = 0;
  GRP.forEach((G, gi) => { const g = S.g[gi]; if (G.head || G.x > .75 || Math.abs(G.z) < .08 || Math.abs(G.z) > .32 || g.rel !== 1 || g.leak) return; const h = cellH(g.f); if (G.z < 0) { hl += h; nl++; } else { hr += h; nr++; } });
  S.bedTilt = S.presence > .5 && nl && nr ? Math.atan2(hr / nr - hl / nl, .4) * 180 / Math.PI * ROLL : 0;
  if (Math.abs(S.bedTilt) < .3) S.bedTilt = 0;
  S.tilt = S.bedTilt + S.selfRoll;
  readOut();
  if (S.tiltPending && GRP.every((G, gi) => G.head || !S.g[gi].cmd || S.g[gi].leak)) {
    S.tiltPending = false;
    if (S.tiltDir) { S.flash = { f: ZSAC, text: 'Tilted ' + Math.round(Math.abs(S.bedTilt)) + '° · sacrum ' + Math.round(S.site[ZSAC]) + ' mmHg ✓', cls: 'good', until: realT + 3.4 }; log('Patient tilted ' + Math.round(Math.abs(S.bedTilt)) + '° by the mattress. Sacrum ' + Math.round(S.site[ZSAC]) + ' mmHg; ' + (S.tiltDir > 0 ? 'left' : 'right') + ' buttock ' + Math.round(S.site[SI[S.tiltDir > 0 ? 'buL' : 'buR']]) + ' mmHg', 'ok'); }
    else log('Mattress level again', 'ok');
  }
  jobRules(dt);

  // air leak, sensor fault, pump guard, bed exit
  S.g.forEach((g, gi) => {
    if (!g.cmd && g.state === 'normal' && !g.job && g.f < g.base * .8) {
      g.topups++; g.target = g.base * g.rel; g.cmd = true;
      if (g.topups === 1) raise('leak', 'amber', 'Cells under the ' + SITES[siteAtCell(GRP[gi].cells[0])].n.toLowerCase() + ' losing air', 'The pump is topping them up. Possible leak: check that cell group and its tube.', [['Leak fixed', 'leak']]);
      else if (g.topups <= 3) log('Cell group topped up again', 'amber');
    }
  });
  if (S.fault[FAULTC[0]]) { S.faultT += dt; if (S.faultT > 1.2) raise('fault', 'amber', 'Sheet fault under the left calf', 'Readings there make no sense, so they are ignored. Reconnect or replace the pressure-map sheet.', [['Sheet fixed', 'fault']]); }
  if (S.stuck >= 0 && (S.g[S.stuck].state !== 'normal' || S.g[S.stuck].job)) S.stuck = -1;
  if (S.stuck >= 0 && S.g[S.stuck].pressure >= MAXP) {
    log('Over-pressure guard: cells under the left shoulder blade reached ' + MAXP + ' mmHg → pump cut, cells vented back', 'amber');
    raise('guard', 'amber', 'Pump stopped at the safe limit', 'Cells under the left shoulder blade hit ' + MAXP + ' mmHg. Pump cut and cells vented. Service the pump.', [['OK', 'ok']]);
    const g = S.g[S.stuck]; g.target = g.base * g.rel; g.cmd = true; S.stuck = -1;
  }
  if (S.occupied && S.presence < .25) { S.occupied = false; raise('exit', 'red', 'Bed 12 is empty', 'The patient has left the bed. Check on them: fall risk at night.', [['Back in bed', 'back']]); }
  if (!S.occupied && S.presence > .8) S.occupied = true;

  // skin microclimate (the bed can't dry or cool the skin itself: it tells the nurse)
  const mc = S.mc;
  if (mc.rh >= 75) raise('wet', 'amber', 'Skin wet under the sacrum', 'Humidity ' + Math.round(mc.rh) + '%. Change the pad and dry the skin.', [['Pad changed', 'pad']]); else if (mc.rh < 70) clearAlert('wet');
  if (mc.heelRh >= 75) raise('heelwet', 'amber', 'Skin wet under the heels', 'Humidity ' + Math.round(mc.heelRh) + '%. Dry the skin and change the pad.', [['Pad changed', 'pad']]); else if (mc.heelRh < 70) clearAlert('heelwet');
  if (mc.temp >= BASE_MC.temp + 1.5 && !S.ack.warm) raise('warm', 'amber', 'Skin warming under the sacrum', 'Up ' + (mc.temp - BASE_MC.temp).toFixed(1) + ' °C from this patient\'s normal. Check the skin.', [['Skin checked', 'skin']]);
  if (mc.temp < BASE_MC.temp + 1) { clearAlert('warm'); S.ack.warm = false; }
  if (mc.heelTemp >= BASE_MC.heelTemp + 1.5 && !S.ack.heelwarm) raise('heelwarm', 'amber', 'Skin warming under the heels', 'Up ' + (mc.heelTemp - BASE_MC.heelTemp).toFixed(1) + ' °C from this patient\'s normal. Check the heels.', [['Skin checked', 'skin']]);
  if (mc.heelTemp < BASE_MC.heelTemp + 1) { clearAlert('heelwarm'); S.ack.heelwarm = false; }
  if (!S.mains) { S.battery = Math.max(0, S.battery - dt * .4); if (S.battery < 20) raise('battery', 'red', 'Bed battery low', 'Restore mains power.', [['Power back', 'power']]); }
  else S.battery = Math.min(100, S.battery + dt * .8);
  stepPlayer(dt);
}
