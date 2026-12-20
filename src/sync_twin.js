/* ---------------- link to the nurse app on a real phone ----------------
   Only active when this page is served by serve.py (it answers /info). Opened from a file or from
   GitHub Pages, the twin behaves exactly as before. The twin sends the phone what its app screens show
   (/state, /push, /tab); the phone sends back taps (/act, /braden). serve.py relays both ways. */
let syncOn = false, phones = 0, posting = false;
function post(path, data) {
  return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).catch(() => { });
}
const r1 = v => (v === null || isNaN(v)) ? null : Math.round(v * 10) / 10;
// everything the phone app's screens read (see updatePhone in phone_ui.js), and nothing else
function phoneSnapshot() {
  return {
    braden: S.braden,
    out: Array.from(S.out, r1),
    gs: S.g.map(g => g.state === 'soft' ? 1 : g.state === 'firm' ? 2 : 0),
    gm: S.g.map(g => r1(g.max)),
    presence: Math.round(S.presence * 100) / 100, tilt: r1(S.tilt), tiltDir: S.tiltDir, bedTilt: r1(S.bedTilt),
    site: S.site.map(r1),
    jobs: S.jobs.map(J => ({ f: J.f, before: J.before, hot: J.hot, mode: J.mode })),
    alerts: S.alerts.map(a => ({ id: a.id, sev: a.sev, title: a.title, detail: a.detail, acts: a.acts })),
    log: S.log.slice(-100), logN: S.log.length,
    kpi: S.kpi, mc: { temp: S.mc.temp, rh: S.mc.rh, heelTemp: S.mc.heelTemp, heelRh: S.mc.heelRh }
  };
}
function publishState() {
  if (!syncOn || !phones || posting) return;
  posting = true;
  post('/state', phoneSnapshot()).finally(() => { posting = false; });
}
// hooks called from phone_ui.js
function onPush(title, detail, sev) { if (syncOn && phones) post('/push', { title, detail, sev: sev || 'amber' }); }
function onTab(t) { if (syncOn && phones && PL) post('/tab', { t }); }   // during a recorded scenario the phone follows the story
function setPhones(n) {
  const was = phones; phones = n;
  document.body.classList.toggle('phone-remote', n > 0);
  $('remoteTag').hidden = !(n > 0);
  $('qrState').textContent = n > 0 ? 'Phone connected.' : 'Waiting for a phone…';
  if (n > 0 && !was) { publishState(); if ($('qrDlg').open) setTimeout(() => $('qrDlg').close(), 1200); }
}
function drawQR(info) {
  $('qrUrl').textContent = info.phoneUrl;
  const alt = (info.ips || []).slice(1).map(ip => info.phoneUrl.replace(/\/\/[^:/]+/, '//' + ip));
  $('qrState').textContent = (phones > 0 ? 'Phone connected.' : 'Waiting for a phone…') + (alt.length ? ' If it doesn\'t open, try: ' + alt.join(' or ') : '');
  try {
    const q = qrcode(0, 'M'); q.addData(info.phoneUrl); q.make();
    $('qrBox').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: 'QR code for ' + info.phoneUrl });
  } catch (e) { $('qrBox').textContent = 'QR code unavailable: type the address below on the phone.'; }
}
function initSync() {
  if (!/^https?:$/.test(location.protocol)) return;
  fetch('/info', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(info => {
    if (!info || !info.phoneUrl) return;
    syncOn = true;
    const btn = $('connectPhone'); btn.hidden = false;
    btn.onclick = () => { drawQR(info); $('qrDlg').showModal(); };
    const es = new EventSource('/events?role=twin');
    es.addEventListener('act', e => { const m = JSON.parse(e.data); doAct(m.act, m.id || undefined); });
    es.addEventListener('braden', e => { const b = Math.round(+JSON.parse(e.data).b); if (b >= 6 && b <= 23) setBraden(b); });
    es.addEventListener('phones', e => setPhones(+JSON.parse(e.data).n || 0));
    es.onerror = () => setPhones(0);   // serve.py stopped: bring the phone mock-up back
    setInterval(publishState, 200);
  }).catch(() => { });
}
