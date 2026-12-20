/* ---------------- the nurse's phone app ----------------
   Shared by the twin page (the phone mock-up) and phone.html (the app on a real phone).
   Each page defines doAct(act, id) for the buttons; the twin may also define onPush and onTab hooks. */
let tab = 'bed', pushTimer = 0;
const SAMPLE_BEDS = [['Bed 9', 'Tilted right · every cell under the limit', 'blue'], ['Bed 10', 'On back · every cell under the limit', ''], ['Bed 11', 'Easing pressure: right heel', 'blue'], ['Bed 14', 'On back · every cell under the limit', '']];
const SCR = { bed: 'sBed', ward: 'sWard', alerts: 'sAlerts', shift: 'sShift' };
function setTab(t) {
  tab = t;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.scrn').forEach(s => s.classList.toggle('on', s.id === SCR[t]));
  $('pbody').scrollTop = 0;
  if (typeof onTab === 'function') onTab(t);
}
function pushNote(title, detail, sev) {
  const p = $('push'); if (!p) return;
  p.innerHTML = '<div class="w"><span>KarvatAlert · Bed 12</span><span>now</span></div><b>' + esc(title) + '</b><span>' + esc(detail) + '</span>';
  p.classList.add('on'); clearTimeout(pushTimer); pushTimer = setTimeout(() => p.classList.remove('on'), 4500);
  if (typeof onPush === 'function') onPush(title, detail, sev);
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
  const b = e.target.closest('[data-act]'); if (b) doAct(b.dataset.act, b.dataset.id);
});
$('push').addEventListener('click', () => { $('push').classList.remove('on'); setTab('alerts'); });
