/* the nurse's phone app lives in phone_ui.js (shared with phone.html); here its buttons act on the bed directly */
function doAct(act, id) { const f = ACTS[act]; if (f) f(id); }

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
    const st = J ? (J.mode === 'relief' ? 'bed acting' : J.mode === 'rest' ? 'resting ' + Math.max(0, Math.ceil(J.rest)) + ' s' : 'refilling') : S.hold.has(f) ? 'sensor box' : core.some(g => g.state === 'firm') ? 'taking weight' : S.tiltDir ? 'tilted' : 'mmHg';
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

