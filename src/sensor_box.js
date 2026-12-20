/* ---------------- sensor box: two pressure pads read by an ESP32, plugged in by USB ----------------
   Uses Web Serial, so it needs Chrome or Edge on a computer; elsewhere the button stays hidden and nothing changes.
   The ESP32 sends one line 20 times a second, "KA,<pad 1 mV>,<pad 2 mV>" (hardware/sensor_box/sensor_box.ino).
   Each pad stands for one spot on the body: untouched = this patient lying calm, a hard press = 60 mmHg.
   The box sets the weight on that spot (S.hold, see holdLoads in model.js). The bed responds as it does to the
   sliders, so a relieved spot comes down in the twin even while the pad stays pressed. */
const BOX_DT = .05;                  // seconds between lines: the sketch sends 20 a second
const BOX_MAX = 60, BOX_TOUCH = 50;  // mmHg for a hard press; mV above the hands-off reading before a touch counts
const BOX_KEY = 'karvatalert-box';
const BOX = {
  port: null, reader: null, piped: null, on: false, seen: false, stale: false, n: 0, lastT: 0, cal: null,
  pads: ['sac', 'heR'].map(id => ({ f: SI[id], zero: 0, full: 2000, sm: NaN, norm: 0, v: 0, down: false, active: false, quiet: 0 }))
};
function boxLoad() {
  try {
    JSON.parse(localStorage.getItem(BOX_KEY)).pads.forEach((q, i) => {
      const p = BOX.pads[i]; if (!p || !q) return;
      if (q.site in SI && SITES[SI[q.site]].sl) p.f = SI[q.site];
      if (q.full > q.zero) { p.zero = q.zero; p.full = q.full; }
    });
  } catch (e) { }
}
function boxSave() {
  try { localStorage.setItem(BOX_KEY, JSON.stringify({ pads: BOX.pads.map(p => ({ site: SITES[p.f].id, zero: Math.round(p.zero), full: Math.round(p.full) })) })); } catch (e) { }
}
const boxState = t => { $('boxState').textContent = t; };
function boxUi() {
  const live = BOX.on && BOX.seen;
  $('boxTag').hidden = !live;
  $('connectBox').textContent = BOX.on ? 'Sensor box' : 'Connect sensor box';
  $('boxConn').textContent = BOX.on ? 'Disconnect' : 'Connect';
  $('boxCal').disabled = !live || !!BOX.cal;
}

// one line from the box; boot messages and anything else that isn't a reading are ignored
function boxLine(s) {
  const m = /^KA,(-?\d+),(-?\d+)/.exec(s.trim()); if (!m) return;
  BOX.n++; BOX.lastT = performance.now();
  if (!BOX.seen) { BOX.seen = true; boxState('Box found. Press a pad.'); boxUi(); }
  if (BOX.stale) { BOX.stale = false; boxState('Readings back.'); }
  [+m[1], +m[2]].forEach((mv, i) => { const p = BOX.pads[i]; p.sm = isNaN(p.sm) ? mv : p.sm + (mv - p.sm) * .35; });
  if (BOX.cal) boxCalStep(); else boxDrive();
}
function boxDrive() {
  let pressed = false;
  BOX.pads.forEach(p => {
    p.norm = clamp((p.sm - p.zero - BOX_TOUCH) / Math.max(100, p.full - p.zero - BOX_TOUCH), 0, 1);
    const was = p.down; p.down = p.norm > (was ? .02 : .05);
    if (p.down && !was) pressed = true;
  });
  if (pressed) { takeOver(); S.push = []; }   // a press takes over from a recorded scenario, like a slider does
  BOX.pads.forEach(p => {
    const s = SITES[p.f]; p.v = s.base + (BOX_MAX - s.base) * p.norm;
    // let go: the spot goes back to calm, and 1.5 s later the box hands it back to the sliders and scenarios
    if (p.down) { p.active = true; p.quiet = 0; } else if (p.active && (p.quiet += BOX_DT) > 1.5) { p.active = false; S.hold.delete(p.f); }
    if (p.active) S.hold.set(p.f, CALM_SHARE[p.f] * WEIGHT_N * p.v / s.base);   // weight that reads v on normal cells
  });
}
function boxRelease() { BOX.pads.forEach(p => { if (p.active) S.hold.delete(p.f); p.active = p.down = false; p.quiet = 0; p.norm = 0; }); }

// calibrate: 1.5 s hands off (the zero), then 4.5 s to press each pad as hard as in the demo (that press = 60 mmHg)
const CAL_ZERO = 30, CAL_END = 120;   // in lines
function boxCalibrate() { if (!BOX.seen) return; boxRelease(); BOX.cal = { n: 0, z: [0, 0], hi: [-1e9, -1e9] }; boxUi(); }
function boxCalStep() {
  const C = BOX.cal; C.n++;
  if (C.n <= CAL_ZERO) {
    if (C.n > CAL_ZERO / 2) BOX.pads.forEach((p, i) => { C.z[i] += p.sm / (CAL_ZERO / 2); });
    boxState('Calibrating: hands off both pads…'); return;
  }
  BOX.pads.forEach((p, i) => { C.hi[i] = Math.max(C.hi[i], p.sm); });
  if (C.n < CAL_END) { boxState('Now press each pad as hard as you will in the demo… ' + Math.ceil((CAL_END - C.n) * BOX_DT)); return; }
  const kept = [];
  BOX.pads.forEach((p, i) => {
    p.zero = C.z[i];
    if (C.hi[i] - p.zero >= 200) p.full = p.zero + (C.hi[i] - p.zero) * .9;   // 90%, so a firm press reaches the top
    else { p.full = Math.max(p.full, p.zero + 300); kept.push(i + 1); }
  });
  BOX.cal = null; boxSave(); boxUi();
  boxState('Calibrated: a press that hard now reads ' + BOX_MAX + ' mmHg.' + (kept.length ? ' Pad ' + kept.join(' and ') + ' wasn\'t pressed, so it kept its old range.' : ''));
}

async function boxConnect() {
  let port;
  try { port = await navigator.serial.requestPort(); }
  catch (e) { boxState(e.name === 'NotFoundError' ? 'No port chosen.' : 'This page can\'t reach USB devices here. Open the twin directly in Chrome or Edge.'); return; }
  try { await port.open({ baudRate: 115200 }); }
  catch (e) { boxState('Could not open the port. Close the Arduino serial monitor if it is open.' + (/Linux/.test(navigator.userAgent) ? ' On Linux, also check that you are in the dialout group.' : '')); return; }
  port.setSignals({ dataTerminalReady: false, requestToSend: false }).catch(() => { });   // don't hold the ESP32 in reset
  Object.assign(BOX, { port, on: true, seen: false, n: 0, lastT: performance.now() });
  BOX.pads.forEach(p => { p.sm = NaN; });
  boxState('Connected. Waiting for readings…'); boxUi();
  setTimeout(() => { if (BOX.port === port && !BOX.seen) boxState('No readings yet. Is the sketch uploaded? Try pressing EN on the board.'); }, 3000);
  boxRead(port);
}
async function boxRead(port) {
  while (port.readable && BOX.port === port) {
    const dec = new TextDecoderStream(), reader = dec.readable.getReader();
    BOX.reader = reader; BOX.piped = port.readable.pipeTo(dec.writable).catch(() => { });
    let buf = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value; let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const s = buf.slice(0, i); buf = buf.slice(i + 1);
          try { boxLine(s); } catch (e) { setTimeout(() => { throw e; }); }   // report it, but keep reading
        }
        if (buf.length > 256) buf = '';
      }
    } catch (e) { } finally { reader.releaseLock(); }
    await BOX.piped;
  }
  if (BOX.port === port) boxLost('Sensor box unplugged. Plug it back in and click Connect.');
}
async function boxDisconnect() {
  const port = BOX.port, reader = BOX.reader, piped = BOX.piped;
  BOX.port = null; boxRelease();
  try { if (reader) await reader.cancel(); } catch (e) { }
  if (piped) await piped;
  try { await port.close(); } catch (e) { }
  BOX.on = BOX.seen = false; BOX.cal = null; boxState('Disconnected.'); boxUi();
}
function boxLost(msg) {
  const port = BOX.port; BOX.port = null; boxRelease();
  if (port) port.close().catch(() => { });
  BOX.on = BOX.seen = false; BOX.cal = null; boxState(msg); boxUi();
}

function boxTick() {
  // readings stopped while a pad was pressed (cable pulled, board reset): let go rather than freeze the spot
  if (BOX.on && BOX.seen && performance.now() - BOX.lastT > 1500 && BOX.pads.some(p => p.active)) { boxRelease(); BOX.stale = true; boxState('No readings for a moment: check the USB cable.'); }
  if (!$('boxDlg').open) return;
  BOX.pads.forEach((p, i) => {
    $('boxBar' + i).style.width = Math.round((BOX.cal ? clamp(p.sm / 3300, 0, 1) : p.norm) * 100) + '%';
    $('boxOut' + i).innerHTML = !BOX.seen || isNaN(p.sm) ? '<b>—</b>' : '<b>' + (BOX.cal ? '…' : p.down ? Math.round(p.v) + ' mmHg' : 'not pressed') + '</b><small>' + Math.round(p.sm) + ' mV</small>';
  });
}
function initBox() {
  if (!('serial' in navigator)) return;
  boxLoad();
  $('boxPads').innerHTML = BOX.pads.map((p, i) => '<div class="pad"><label for="boxSite' + i + '">Pad ' + (i + 1) + '</label><select id="boxSite' + i + '">' +
    SL.map(f => '<option value="' + f + '"' + (f === p.f ? ' selected' : '') + '>' + esc(SITES[f].n) + '</option>').join('') +
    '</select><output id="boxOut' + i + '"><b>—</b></output><div class="bar"><i id="boxBar' + i + '"></i></div></div>').join('');
  BOX.pads.forEach((p, i) => { $('boxSite' + i).onchange = e => { if (p.active) S.hold.delete(p.f); p.active = p.down = false; p.f = +e.target.value; boxSave(); }; });
  const btn = $('connectBox'); btn.hidden = false;
  btn.onclick = () => { boxTick(); $('boxDlg').showModal(); };
  $('boxConn').onclick = () => { if (BOX.on) boxDisconnect(); else boxConnect(); };
  $('boxCal').onclick = boxCalibrate;
  boxUi(); setInterval(boxTick, 100);
}
