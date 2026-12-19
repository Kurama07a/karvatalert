/* ---------------- the nurse's phone app ---------------- */
let tab = 'bed', pushTimer = 0;
const SAMPLE_BEDS = [['Bed 9', 'Tilted right · every cell under the limit', 'blue'], ['Bed 10', 'On back · every cell under the limit', ''], ['Bed 11', 'Easing pressure: right heel', 'blue'], ['Bed 14', 'On back · every cell under the limit', '']];
const SCR = { bed: 'sBed', ward: 'sWard', alerts: 'sAlerts', shift: 'sShift' };
function setTab(t) {
  tab = t;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.scrn').forEach(s => s.classList.toggle('on', s.id === SCR[t]));
  $('pbody').scrollTop = 0;
}
function pushNote(title, detail) {
  const p = $('push'); if (!p) return;
  p.innerHTML = '<div class="w"><span>KarvatAlert · Bed 12</span><span>now</span></div><b>' + esc(title) + '</b><span>' + esc(detail) + '</span>';
  p.classList.add('on'); clearTimeout(pushTimer); pushTimer = setTimeout(() => p.classList.remove('on'), 4500);
}
// pressure map: the mattress seen from above, head at the top, the patient's left on the right
const MK = 178, MX = z => 110 - z * MK, MY = x => 8 + (x + 1) * MK;
function buildPhone() {
  $('braden').innerHTML = Array.from({ length: 18 }, (_, i) => i + 6).map(v => '<option value="' + v + '"' + (v === S.braden ? ' selected' : '') + '>' + v + '</option>').join('');
  const rr = HR - .005;
  const pts = c => Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3; return MX(c.z + rr * Math.sin(a)).toFixed(1) + ',' + MY(c.x + rr * Math.cos(a)).toFixed(1); }).join(' ');
  const cells = CELLS.map((c, i) => '<polygon id="mc' + i + '" points="' + pts(c) + '" fill="#e9eef3"/>').join('');
  const bx = x => MY(HIPX + x), bz = z => MX(z);
  const body = '<g fill="none" stroke="#4d5966" stroke-width="1.1">' +
    '<ellipse cx="110" cy="' + bx(-.765) + '" rx="' + (.084 * MK) + '" ry="' + (.106 * MK) + '"/>' +
    '<path d="M' + bz(.19) + ' ' + bx(-.5) + ' Q' + bz(.2) + ' ' + bx(-.55) + ' 110 ' + bx(-.56) + ' Q' + bz(-.2) + ' ' + bx(-.55) + ' ' + bz(-.19) + ' ' + bx(-.5) + ' L' + bz(-.146) + ' ' + bx(-.2) + ' L' + bz(-.18) + ' ' + bx(.04) + ' L' + bz(-.17) + ' ' + bx(.14) + ' L' + bz(.17) + ' ' + bx(.14) + ' L' + bz(.18) + ' ' + bx(.04) + ' L' + bz(.146) + ' ' + bx(-.2) + ' Z"/>' +
    [-1, 1].map(s => '<path d="M' + bz(s * .2) + ' ' + bx(-.52) + ' L' + bz(s * .225) + ' ' + bx(-.23) + ' L' + bz(s * .235) + ' ' + bx(.14) + '"/>' +
      '<path d="M' + bz(s * .09) + ' ' + bx(.14) + ' L' + bz(s * .1) + ' ' + bx(.88) + '"/>').join('') + '</g>';
  $('map').innerHTML = '<rect x="' + MX(.47) + '" y="4" width="' + (.94 * MK) + '" height="364" rx="12" fill="#f4f6f9" stroke="#d6dde5"/>' + cells + '<g opacity=".28">' + body + '</g>' +
    '<text x="' + (MX(.47) + 4) + '" y="366" font-size="9" fill="#5c6672">R</text><text x="' + (MX(-.47) - 10) + '" y="366" font-size="9" fill="#5c6672">L</text>';
  $('wardOthers').innerHTML = SAMPLE_BEDS.map(([b, s, c]) => '<div class="bed"><i class="dot ' + c + '"></i><div><b>' + b + '</b><span>' + s + '</span></div></div>').join('');
}
// pressure-map colours: no contact, light, ok, nearing the limit, over it
const RAMP = [[0, [233, 238, 243]], [.15, [204, 225, 244]], [.45, [184, 226, 196]], [.72, [214, 234, 150]], [.9, [246, 214, 139]], [1, [242, 166, 166]], [1.2, [226, 104, 104]]];
function rampCol(p) {
  let k = 1; while (k < RAMP.length - 1 && p > RAMP[k][0]) k++;
  const [p0, c0] = RAMP[k - 1], [p1, c1] = RAMP[k], t = clamp((p - p0) / (p1 - p0), 0, 1);
  return 'rgb(' + c0.map((v, j) => Math.round(v + (c1[j] - v) * t)).join(',') + ')';
}
const siteList = js => [...new Set(js.map(J => SITES[J.f].n.toLowerCase()))].join(', ');
function bedStatus() {
  const red = S.alerts.find(a => a.sev === 'red'), amb = S.alerts.find(a => a.sev !== 'red');
  if (red) return ['red', red.title];
  if (S.jobs.length) {
    const a = S.jobs.filter(J => J.mode === 'relief'), r = S.jobs.filter(J => J.mode === 'rest'), f = S.jobs.filter(J => J.mode === 'refill');
    return ['blue', a.length ? 'Easing pressure: ' + siteList(a) : r.length ? 'Off-loaded, resting: ' + siteList(r) : 'Refilling, re-checking: ' + siteList(f)];
  }
  if (amb) return ['amber', amb.title];
  if (S.tiltDir) return ['blue', 'Tilted ' + (S.tiltDir > 0 ? 'left ' : 'right ') + Math.round(Math.abs(S.bedTilt)) + '° by the mattress'];
  return ['', 'Every cell under ' + thr() + ' mmHg'];
}
let lastPhone = -1;
function updatePhone(force) {
  if (!force && realT - lastPhone < .15) return; lastPhone = realT;
  const T = thr();
  $('limit').textContent = T;
  $('pPos').textContent = S.presence < .5 ? 'Out of bed' : Math.abs(S.tilt) < 4 ? 'On back' : (S.tilt > 0 ? 'Tilted left ' : 'Tilted right ') + Math.round(Math.abs(S.tilt)) + '°';
  $('pTL').classList.toggle('on', S.tiltDir > 0); $('pTF').classList.toggle('on', S.tiltDir === 0); $('pTR').classList.toggle('on', S.tiltDir < 0);
  const [cls, txt] = bedStatus(); const st = $('pStat'); st.className = 'stat ' + cls; st.textContent = txt;
  $('w12d').className = 'dot ' + cls; $('w12s').textContent = txt;
  for (let i = 0; i < N; i++) {
    const v = S.out[i], g = S.g[gOf[i]], el = $('mc' + i);
    el.setAttribute('fill', isNaN(v) ? '#c9ced4' : S.presence < .3 ? 'rgb(233,238,243)' : rampCol(v / T));
    el.setAttribute('stroke', g.state === 'soft' ? '#1769c9' : g.state === 'firm' ? '#7aa7d9' : '#fff');
    el.setAttribute('stroke-width', g.state === 'soft' ? 2 : g.state === 'firm' ? 1.2 : .8);
  }
  const hot = S.jobs.map(J => { const s = SITES[J.f], p = jobMax(J); return '<div class="hs"><i></i><b>' + esc(s.n) + '</b><span>' + Math.round(J.before) + ' → ' + Math.round(p) + ' mmHg · ' + (J.mode === 'relief' ? 'easing' : J.mode === 'rest' ? 'resting' : 're-checking') + '</span></div>'; });
  let top = -1; SITES.forEach((s, f) => { if (!isNaN(S.site[f]) && (top < 0 || S.site[f] > S.site[top])) top = f; });
  $('pHot').innerHTML = hot.length ? '<div class="h3" style="margin:0 0 2px">Hotspots</div>' + hot.join('') :
    S.presence < .3 ? '<div class="none" style="padding:0">No one on the bed.</div>' : '<div class="none" style="padding:0">No hotspots. Highest: <b style="color:#14181d">' + esc(SITES[top].n) + ' ' + Math.round(S.site[top]) + ' mmHg</b></div>';
  const w = has('wet') || has('warm'), hw = has('heelwet') || has('heelwarm');
  $('pMicro').innerHTML = '<div' + (w ? ' class="w"' : '') + '>Under sacrum<b>' + S.mc.temp.toFixed(1) + ' °C · ' + Math.round(S.mc.rh) + '%</b></div><div' + (hw ? ' class="w"' : '') + '>Under heels<b>' + S.mc.heelTemp.toFixed(1) + ' °C · ' + Math.round(S.mc.heelRh) + '%</b></div>';
  const K = S.kpi;
  $('pKpi').innerHTML = [[K.eased, 'Hotspots eased'], [K.alerts, 'Nurse alerts'], [K.tilts, 'Tilts'], [K.repos, 'Repositions'], [K.skin, 'Skin checks'], [K.pads, 'Pad changes']]
    .map(([v, k]) => '<div><b>' + v + '</b><span>' + k + '</span></div>').join('');
  const n = S.alerts.length, bd = $('badge'); bd.textContent = n; bd.style.display = n ? 'block' : 'none';
  if (alertsDirty) {
    alertsDirty = false;
    const list = S.alerts.slice().sort((a, b) => (a.sev === 'red' ? 0 : 1) - (b.sev === 'red' ? 0 : 1));
    $('pAlerts').innerHTML = list.length ? list.map(a => '<div class="al ' + (a.sev === 'red' ? 'red' : '') + '"><div class="t">' + esc(a.title) + '</div><div class="d">Bed 12 · ' + esc(a.detail) + '</div><div class="a">' + a.acts.map(([l, f]) => '<button data-act="' + f + '" data-id="' + a.id + '">' + esc(l) + '</button>').join('') + '</div></div>').join('') : '<div class="none">No active alerts.</div>';
  }
  if (logDirty) {
    logDirty = false;
    const li = e => '<li><i class="' + e.c + '"></i><span>' + esc(e.m) + '</span></li>';
    const rev = S.log.slice().reverse();
    $('pLog').innerHTML = rev.map(li).join(''); $('pRecent').innerHTML = rev.slice(0, 4).map(li).join('');
  }
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'); if (t) { setTab(t.dataset.tab); return; }
  const b = e.target.closest('[data-act]'); if (b) { const f = ACTS[b.dataset.act]; if (f) f(b.dataset.id); }
});
$('push').addEventListener('click', () => { $('push').classList.remove('on'); setTab('alerts'); });

/* ---------------- recorded scenarios ---------------- */
const PZ = (...a) => () => { S.push = []; for (let k = 0; k < a.length; k += 2) S.push.push({ f: SI[a[k]], v: a[k + 1] }); };
const md = id => { const J = jobOf(SI[id]); return J ? J.mode : 'normal'; };
const all = (m, ...ids) => () => ids.every(id => md(id) === m);
const SCEN = [
  { t: 'Sacrum pressure builds up', d: 'Only the cells under it dip', steps: [
    { c: 'A patient lies still on their back. Inside the cover is a honeycomb of ' + N + ' small air cells, and a thin sheet reads the pressure over every one. Everything is under this patient\'s limit of 30 mmHg.', d: 5, v: 'overview', x: true },
    { c: 'The patient slides down the bed: the sacrum takes 38 mmHg. That weight came off the rest of the body, so every other spot gets a little lighter.', d: 4.5, v: 'side', r: PZ('sac', 38) },
    { c: 'The bed lets air out of only the few cells under the sacrum and firms up the ring of cells around them a little.', d: 3, v: 'side', w: all('rest', 'sac') },
    { c: 'Sacrum down to 20 mmHg or less. The ring around it carries more, still under the limit. The rest of the mattress hasn\'t moved.', d: 5, v: 'overview', x: true },
    { c: 'Those cells rest: about 30 minutes in the real bed, a few seconds here. Meanwhile the patient settles.', d: 2, v: 'overview', w: all('refill', 'sac') },
    { c: 'The cells refill slowly and the bed re-checks the sacrum. Back to normal.', d: 3, v: 'overview', w: all('normal', 'sac') }
  ] },
  { t: 'Pressure on the elbow', d: 'One cell responds', steps: [
    { c: 'Elbows are small and bony. Each elbow rests on a single cell with its own valve.', d: 4, v: 'elbow', x: true },
    { c: 'The patient leans on the left elbow: 38 mmHg. Everywhere else gets a little lighter.', d: 4, v: 'elbow', x: true, r: PZ('elL', 38) },
    { c: 'Only the cell under the elbow softens, a dip of about 3 cm, and the cells around it firm up a little. The arm settles; the back and pelvis don\'t move.', d: 4, v: 'elbow', w: all('rest', 'elL') },
    { c: 'Left elbow down to about 11 mmHg. The cells around it take that weight, well under the limit.', d: 4, v: 'elbow', x: true },
    { c: 'After the rest the cell refills and the bed re-checks. Back to normal.', d: 3, v: 'overview', w: all('normal', 'elL') }
  ] },
  { t: 'Heels under pressure', d: 'Each heel gets its own dip', steps: [
    { c: 'Heels are small and bony, so even a little weight there means high pressure. Each heel rests on its own cell.', d: 4, v: 'heels' },
    { c: 'The legs straighten and more weight lands on both heels: 38 mmHg.', d: 3.5, v: 'heels', r: PZ('heL', 38, 'heR', 38) },
    { c: 'The cell under each heel softens and the cells around the ankles and calves firm up a little.', d: 3.5, v: 'heels', w: all('rest', 'heL', 'heR') },
    { c: 'Heel pressure is down to about 14 mmHg. The ankles and calves carry that weight instead, still under the limit.', d: 4.5, v: 'heels', x: true },
    { c: 'After the rest the heel cells refill slowly and the bed re-checks. Back to normal.', d: 3, v: 'overview', w: all('normal', 'heL', 'heR') }
  ] },
  { t: 'Two spots at once', d: 'Each with its own ring', steps: [
    { c: 'Several spots can need help at the same time. The bed handles each one on its own.', d: 3.5, v: 'top', x: true },
    { c: 'The right elbow reaches 36 mmHg and the left heel 37 mmHg.', d: 4, v: 'top', x: true, r: PZ('elR', 36, 'heL', 37) },
    { c: 'Two small dips at the same time, each with its own ring of firmer cells. Nothing else changes.', d: 3.5, v: 'top', x: true, w: all('rest', 'elR', 'heL') },
    { c: 'Both are down to about 10 to 15 mmHg, well under the limit.', d: 4, v: 'top', x: true },
    { c: 'Each rests, refills and is re-checked on its own. Back to normal.', d: 3, v: 'overview', w: all('normal', 'elR', 'heL') }
  ] },
  { t: 'Relief isn\'t enough', d: 'The phone asks the nurse to tilt', steps: [
    { c: 'A heavier patient slides down: the sacrum takes 44 mmHg.', d: 3.5, v: 'side', r: () => { S.sink = true; S.push = [{ f: ZSAC, v: 44 }]; } },
    { c: 'The bed softens the cells under the sacrum, but the body sinks with them, so the pressure stays above the limit.', d: 3, v: 'side', w: () => has('tilt') },
    { c: 'The bed doesn\'t pretend. The nurse\'s phone gets an alert: tilt the patient.', d: 4, v: 'overview', r: () => setTab('alerts') },
    { c: 'The nurse taps Tilt left. Cells deflate gradually towards the left and inflate towards the right: a smooth slope that rolls the patient about 15°. No lifting, no pillows.', d: 3.5, v: 'foot', r: () => setTilt(1, 'nurse, from the phone'), w: () => !S.tiltPending },
    { c: 'The sacrum drops below the limit. The left buttock and shoulder carry more, still under it. The phone asks for a skin check.', d: 4.5, v: 'foot', r: () => setTab('bed') },
    { c: 'The nurse checks the skin and taps Skin checked.', d: 3.5, v: 'overview', r: actSkin },
    { c: 'Once the patient has settled, the nurse levels the mattress from the phone. Back to normal.', d: 3.5, v: 'overview', r: () => { S.sink = false; setTilt(0, 'nurse, from the phone'); }, w: () => !S.tiltPending }
  ] },
  { t: 'Weight on the left shoulder blade', d: 'Only the cells under it respond', steps: [
    { c: 'The patient leans towards their left side.', d: 3, v: 'overview' },
    { c: 'More weight on the left shoulder blade: 36 mmHg. The rest of the body gets a little lighter.', d: 3.5, v: 'overview', x: true, r: PZ('scL', 36) },
    { c: 'Only the cell pairs under the shoulder blade soften. The cells around them firm up a little and take the weight.', d: 3, v: 'overview', x: true, w: all('rest', 'scL') },
    { c: 'Left shoulder blade down to about 16 mmHg. The cells around it carry more, still under the limit.', d: 4, v: 'overview', x: true },
    { c: 'After the rest the cells refill and the bed re-checks. Back to normal.', d: 3, v: 'overview', w: all('normal', 'scL') }
  ] },
  { t: 'Wet pad', d: 'Humidity under the sacrum', steps: [
    { c: 'A temperature and humidity sensor sits under the sacrum, and another under the heels.', d: 3.5, v: 'overview', x: true },
    { c: 'Sweat or incontinence: humidity under the sacrum climbs to 85%.', d: 4, v: 'overview', r: () => { S.mcT.rh = 85; } },
    { c: 'The bedside light turns amber and the nurse\'s phone says: change the pad.', d: 4, v: 'overview' },
    { c: 'The nurse changes the pad and taps Pad changed. Humidity drops back to normal.', d: 4.5, v: 'overview', r: actPad }
  ] },
  { t: 'Skin warming', d: 'An early warning sign', steps: [
    { c: 'The same sensor tracks skin temperature under the sacrum.', d: 3, v: 'overview', x: true },
    { c: 'The skin there warms up to 1.8 °C above this patient\'s normal.', d: 4.5, v: 'overview', r: () => { S.mcT.temp = 35.0; } },
    { c: 'Warmth can come before visible damage, so the phone asks for a skin check.', d: 4, v: 'overview' },
    { c: 'The nurse checks the skin and taps Skin checked. The check is logged.', d: 4.5, v: 'overview', r: () => { actSkin(); S.mcT.temp = 33.4; } }
  ] },
  { t: 'Patient leaves the bed', d: 'Fall-risk alert', steps: [
    { c: 'At night, the patient tries to get out of bed alone.', d: 3, v: 'overview' },
    { c: 'Every cell loses its load at once.', d: 4, v: 'overview', r: () => EV.exit(true) },
    { c: 'The phone raises a fall-risk alert straight away.', d: 4, v: 'overview' },
    { c: 'The nurse helps the patient back. The alert clears and readings return.', d: 4.5, v: 'overview', r: actBack }
  ] },
  { t: 'A cell group loses air', d: 'Leak detection', steps: [
    { c: 'Every cell group should hold its air between commands.', d: 3, v: 'overview', x: true },
    { c: 'The cells under the right thigh start leaking.', d: 5, v: 'overview', x: true, r: () => EV.leak(true) },
    { c: 'The pump tops them up, and the phone reports a possible leak.', d: 4, v: 'overview', x: true },
    { c: 'After a repair, the cells hold their air again.', d: 4, v: 'overview', r: actLeak }
  ] },
  { t: 'Power cut', d: 'Cells keep their air', steps: [
    { c: 'Under the bed: the pump, a bank of ' + NG + ' valves (one per cell group), the controller and a backup battery.', d: 4, v: 'air' },
    { c: 'Mains power fails. The valves stay shut, so every cell keeps its air.', d: 4.5, v: 'air', r: () => EV.power(true) },
    { c: 'The battery keeps sensing and alarms running, and the phone shows the bed is on battery.', d: 4, v: 'overview' },
    { c: 'Power returns and the battery recharges.', d: 4, v: 'overview', r: actPower }
  ] },
  { t: 'Sheet fault', d: 'Bad readings are ignored', steps: [
    { c: 'The pressure-map sheet reads every cell.', d: 3, v: 'overview', x: true },
    { c: 'A strip of the sheet under the left calf starts sending readings that make no sense.', d: 4, v: 'overview', x: true, r: () => EV.fault(true) },
    { c: 'The bed flags it and ignores those readings instead of acting on them.', d: 4, v: 'overview', x: true },
    { c: 'Once the sheet is reconnected, readings are back to normal.', d: 4, v: 'overview', r: actFault }
  ] },
  { t: 'Pump stuck on', d: 'Over-pressure guard', steps: [
    { c: 'Each cell group has a safe maximum pressure.', d: 3, v: 'overview', x: true },
    { c: 'A pump fault keeps pumping air into the cells under the left shoulder blade.', d: 5, v: 'overview', x: true, r: () => EV.stuck(true) },
    { c: 'At 45 mmHg the guard cuts the pump and vents those cells back to normal. The phone asks for a service.', d: 4.5, v: 'overview' }
  ] }
];
let PL = null;   // { i, k, t, playing, all }
function calmState(keepLog) {
  const keep = keepLog ? { log: S.log, kpi: S.kpi } : null;
  freshState(); if (keep) Object.assign(S, keep);
  S.log.push({ c: 'info', m: '—' }); logDirty = true;
}
function playScenario(i, all) {
  if (i >= SCEN.length) { stopPlayer(); return; }
  calmState(!!(PL && PL.all && all));
  PL = { i, k: -1, t: 0, playing: true, all: !!all };
  setMode('scen'); renderList(); setTab('bed');
  log('Scenario: ' + SCEN[i].t, 'info');
  nextStep();
}
function applyStep(st) { if (st.r) st.r(); }
function nextStep() {
  const sc = SCEN[PL.i]; PL.k++; PL.t = 0;
  if (PL.k >= sc.steps.length) {
    if (PL.all && PL.i + 1 < SCEN.length) { playScenario(PL.i + 1, true); return; }
    PL.k = sc.steps.length - 1; PL.t = sc.steps[PL.k].d; PL.playing = false; showCap(); return;
  }
  const st = sc.steps[PL.k];
  setView(st.v || 'overview'); setXray(!!st.x); setExplode(false);
  applyStep(st); showCap();
}
function goStep(k) {   // jump: replay earlier steps without drawing, then show step k
  const i = PL.i, all = PL.all; calmState(false);
  PL = { i, k: -1, t: 0, playing: false, all };
  const sc = SCEN[i];
  for (let j = 0; j < k; j++) { const st = sc.steps[j]; applyStep(st); for (let n = 0, tt = 0; n < 1000; n++, tt += .05) { if ((tt >= st.d && (!st.w || st.w())) || tt >= st.d + 20) break; tick(.05); } }
  PL.playing = true; PL.k = k - 1; nextStep();
}
function stepPlayer(dt) {
  if (!PL || !PL.playing) return;
  PL.t += dt; const st = SCEN[PL.i].steps[PL.k];
  if ((PL.t >= st.d && (!st.w || st.w())) || PL.t >= st.d + 20) nextStep();
}
function stopPlayer() { PL = null; $('cap').style.display = 'none'; $('hint').style.display = ''; renderList(); }
function showCap() {
  if (!PL) return;
  const sc = SCEN[PL.i], st = sc.steps[PL.k];
  $('cap').style.display = 'block'; $('hint').style.display = 'none';
  $('cText').textContent = st.c;
  $('cStep').textContent = sc.t + ' · ' + (PL.k + 1) + ' / ' + sc.steps.length + (PL.all ? ' · scenario ' + (PL.i + 1) + ' of ' + SCEN.length : '');
  $('cPlay').textContent = PL.playing ? 'Pause' : (PL.k === sc.steps.length - 1 && PL.t >= st.d ? 'Replay' : 'Play');
  $('cBack').disabled = PL.k === 0;
  $('cNext').textContent = PL.k === sc.steps.length - 1 ? (PL.all && PL.i + 1 < SCEN.length ? 'Next scenario' : 'Done') : 'Next';
  renderList();
}
function renderList() {
  $('scList').innerHTML = SCEN.map((s, i) => '<li><button data-sc="' + i + '" class="' + (PL && PL.i === i ? 'on' : '') + '"><i>' + (i + 1) + '</i><b>' + esc(s.t) + '</b><span>' + esc(s.d) + '</span></button></li>').join('');
}
$('scList').addEventListener('click', e => { const b = e.target.closest('[data-sc]'); if (b) playScenario(+b.dataset.sc, false); });
$('playAll').onclick = () => playScenario(0, true);
$('cPlay').onclick = () => {
  if (!PL) return; const sc = SCEN[PL.i], last = PL.k === sc.steps.length - 1 && PL.t >= sc.steps[PL.k].d;
  if (last && !PL.playing) { playScenario(PL.i, PL.all); return; }
  PL.playing = !PL.playing; showCap();
};
$('cNext').onclick = () => { if (!PL) return; const sc = SCEN[PL.i]; if (PL.k === sc.steps.length - 1) { if (PL.all && PL.i + 1 < SCEN.length) playScenario(PL.i + 1, true); else stopPlayer(); } else { PL.playing = true; nextStep(); } };
$('cBack').onclick = () => { if (PL && PL.k > 0) goStep(PL.k - 1); };
$('cClose').onclick = stopPlayer;
document.addEventListener('keydown', e => {
  if (!PL || /input|select|textarea/i.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight') $('cNext').click(); else if (e.key === 'ArrowLeft') $('cBack').click(); else if (e.key === ' ') { e.preventDefault(); $('cPlay').click(); } else if (e.key === 'Escape') stopPlayer();
});

/* ---------------- try it yourself: sliders ---------------- */
const MC = [['rh', 'Humidity, sacrum', 30, 100, 1, '%'], ['heelRh', 'Humidity, heels', 30, 100, 1, '%'], ['temp', 'Skin temp, sacrum', 31, 38, .1, '°C'], ['heelTemp', 'Skin temp, heels', 29, 36, .1, '°C']];
const SL = SITES.map((_, f) => f).filter(f => SITES[f].sl);
function setMode(m) {
  document.querySelectorAll('.mtabs button').forEach(b => { b.classList.toggle('on', b.dataset.mode === m); b.setAttribute('aria-selected', b.dataset.mode === m); });
  $('pScen').hidden = m !== 'scen'; $('pTry').hidden = m !== 'try';
}
document.querySelectorAll('.mtabs button').forEach(b => b.onclick = () => { setMode(b.dataset.mode); if (b.dataset.mode === 'try' && PL) stopPlayer(); });
function buildSliders() {
  $('zSliders').innerHTML = SL.map(f => { const s = SITES[f]; return '<div class="sl"><label for="z' + f + '" title="' + esc(s.n) + '">' + esc(s.s) + '</label><input type="range" id="z' + f + '" min="0" max="60" step="1" value="' + s.base + '" aria-label="' + esc(s.n) + ' pressure"><output id="zo' + f + '"></output></div>'; }).join('');
  $('mSliders').innerHTML = MC.map(([k, n, a, b, s]) => '<div class="sl"><label for="m' + k + '">' + esc(n) + '</label><input type="range" id="m' + k + '" min="' + a + '" max="' + b + '" step="' + s + '"><output id="mo' + k + '"></output></div>').join('');
  SL.forEach(f => {
    const el = $('z' + f);
    el.addEventListener('pointerdown', () => { S.drag = f; });
    ['pointerup', 'pointercancel', 'change', 'blur'].forEach(ev => el.addEventListener(ev, () => { if (S.drag === f) S.drag = -1; }));
    el.addEventListener('input', e => { takeOver(); S.push = []; setSitePressure(f, +e.target.value); });
  });
  MC.forEach(([k]) => $('m' + k).addEventListener('input', e => { takeOver(); S.mcT[k] = +e.target.value; if (k === 'temp' || k === 'heelTemp') S.ack[k === 'temp' ? 'warm' : 'heelwarm'] = false; }));
  document.querySelectorAll('#evts button').forEach(b => b.onclick = () => { takeOver(); const k = b.dataset.ev; EV[k](!evOn[k]()); });
  $('calm').onclick = () => { takeOver(); calmState(true); log('Reset to a calm patient', 'info'); };
}
function takeOver() { if (PL) stopPlayer(); }
let lastCtrl = -1;
function updateCtrl() {
  if (realT - lastCtrl < .1) return; lastCtrl = realT;
  const T = thr();
  SL.forEach(f => {
    const inp = $('z' + f), v = S.site[f], J = jobOf(f), core = SITES[f].core.map(c => S.g[gOf[c]]);
    if (S.drag !== f && !isNaN(v)) inp.value = Math.round(v);
    const st = J ? (J.mode === 'relief' ? 'bed acting' : J.mode === 'rest' ? 'resting ' + Math.max(0, Math.ceil(J.rest)) + ' s' : 'refilling') : core.some(g => g.state === 'firm') ? 'taking weight' : S.tiltDir ? 'tilted' : 'mmHg';
    const cls = isNaN(v) ? '' : v >= T ? 'bad' : v >= T * .9 ? 'warn' : 'ok';
    $('zo' + f).innerHTML = '<b class="' + cls + '">' + (isNaN(v) ? '—' : Math.round(v)) + '</b><small>' + st + '</small>';
  });
  $('wsum').textContent = 'Weight on the mattress: ' + (S.loadN.reduce((a, b) => a + b, 0) / 9.81).toFixed(1) + ' kg. It never changes: when one spot goes up, the rest of the body gets lighter.';
  MC.forEach(([k, , , , s, u]) => {
    const inp = $('m' + k); if (document.activeElement !== inp) inp.value = S.mcT[k];
    $('mo' + k).innerHTML = '<b>' + (s < 1 ? S.mc[k].toFixed(1) : Math.round(S.mc[k])) + '</b><small>' + u + '</small>';
  });
  document.querySelectorAll('#evts button').forEach(b => b.setAttribute('aria-pressed', evOn[b.dataset.ev]()));
}

