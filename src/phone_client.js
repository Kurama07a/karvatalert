/* ---------------- phone.html: the nurse app on a real phone ----------------
   Draws the same screens as the twin's phone mock-up (phone_ui.js) from the state the twin sends
   through serve.py, and sends every tap back to the twin. The bed itself only runs on the laptop. */
const HIPX = -.06;   // hip joint x, as in scene3d.js (places the body outline on the pressure map)
let actxP = null, connected = false, twins = 0, gotState = false, lastAlertsKey = '', lastLogKey = '';
function post(path, data) {
  return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).catch(() => { });
}
function doAct(act, id) { post('/act', { act, id: id || null }); if (navigator.vibrate) navigator.vibrate(15); }

// alerts: banner (pushNote), vibration (Android), beep
function beepP(times) {
  if (!actxP) return;
  for (let k = 0; k < times; k++) {
    const o = actxP.createOscillator(), g = actxP.createGain(), t = actxP.currentTime + k * .22;
    o.frequency.value = 1046; o.type = 'square'; g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(.06, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .15);
    o.connect(g).connect(actxP.destination); o.start(t); o.stop(t + .17);
  }
}
function alertBuzz(sev) {
  const red = sev === 'red';
  if (navigator.vibrate) navigator.vibrate(red ? [400, 150, 400, 150, 400] : [200, 100, 200]);
  beepP(red ? 3 : 1);
}

// connection status in the app bar
function setConn() {
  const el = document.querySelector('.appbar span'); if (!el) return;
  const ok = connected && twins > 0;
  el.className = 'conn' + (ok ? ' ok' : '');
  el.textContent = !connected ? 'Reconnecting…' : twins > 0 ? 'Live · Bed 12' : 'Twin not open on the laptop';
  if ($('gateNote')) $('gateNote').textContent = !connected ? 'Can\'t reach the laptop yet. Is serve.py running, and is this phone on the same Wi-Fi or hotspot?' : twins > 0 ? 'Connected to the digital twin.' : 'Connected. Open the twin on the laptop.';
}

// copy the state the twin sent into S, then redraw with the shared phone code
function applyState(s) {
  S.braden = s.braden;
  S.out = Float32Array.from(s.out, v => v === null ? NaN : v);
  S.g = s.gs.map((st, i) => ({ state: st === 1 ? 'soft' : st === 2 ? 'firm' : 'normal', max: s.gm[i] === null ? NaN : s.gm[i] }));
  S.presence = s.presence; S.tilt = s.tilt || 0; S.tiltDir = s.tiltDir; S.bedTilt = s.bedTilt || 0;
  S.site = s.site.map(v => v === null ? NaN : v);
  S.jobs = s.jobs; S.alerts = s.alerts; S.log = s.log; S.kpi = s.kpi; S.mc = s.mc;
  const ak = JSON.stringify(s.alerts); if (ak !== lastAlertsKey) { lastAlertsKey = ak; alertsDirty = true; }
  const lk = s.logN + '|' + JSON.stringify(s.log[s.log.length - 1] || null); if (lk !== lastLogKey) { lastLogKey = lk; logDirty = true; }
  const sel = $('braden'); if (document.activeElement !== sel && sel.value !== String(S.braden)) sel.value = String(S.braden);
  gotState = true;
  updatePhone(true);
}

function connect() {
  const es = new EventSource('/events?role=phone');
  es.onopen = () => { connected = true; setConn(); };
  es.onerror = () => { connected = false; setConn(); };
  es.addEventListener('twin', e => { twins = +JSON.parse(e.data).n || 0; setConn(); });
  es.addEventListener('state', e => applyState(JSON.parse(e.data)));
  es.addEventListener('push', e => { const m = JSON.parse(e.data); pushNote(m.title, m.detail, m.sev); alertBuzz(m.sev); });
  es.addEventListener('tab', e => setTab(JSON.parse(e.data).t));
}

// boot
buildPhone();
$('braden').onchange = e => post('/braden', { b: +e.target.value });
$('copy').onclick = () => {
  const txt = S.log ? S.log.map((e, i) => (i + 1) + '. ' + e.m).join('\n') : '';
  const done = ok => { $('copy').textContent = ok ? 'Copied' : 'Blocked'; setTimeout(() => { $('copy').textContent = 'Copy'; }, 1600); };
  if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(txt).then(() => done(true), () => done(false)); return; }
  const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (err) { } ta.remove(); done(ok);
};
$('go').onclick = () => {
  try { actxP = new (window.AudioContext || window.webkitAudioContext)(); actxP.resume(); } catch (e) { }
  if (navigator.vibrate) navigator.vibrate(30);
  if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => { });   // keeps the screen on where allowed (https or localhost)
  $('gate').remove(); beepP(1);
};
setConn(); connect();
