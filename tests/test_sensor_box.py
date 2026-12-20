#!/usr/bin/env python3
"""Headless check of the sensor box link (two pressure pads on an ESP32, read over Web Serial).

There is no real board here: a fake serial port stands in for the ESP32 and sends the same lines the
sketch sends ("KA,<pad 1 mV>,<pad 2 mV>", 20 a second). Checks that:
the twin finds the box and ignores boot noise, a press takes over from a playing scenario and puts weight
on the pad's spot (the reading matches, total weight stays 65 kg), the bed still relieves that spot while
the pad stays pressed, letting go hands the spot back, calibration sets the pad's range and is remembered,
unplugging and disconnecting clean up. Also fails on any page error.

    pip install playwright && playwright install chromium
    python3 build.py
    python3 tests/test_sensor_box.py
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent

FAKE_SERIAL = """(() => {
  const enc = new TextEncoder(); window.__ports = [];
  function makePort() {
    let ctl; const port = { closed: false, signals: null,
      readable: new ReadableStream({ start(c) { ctl = c; } }),
      open: async () => {}, close: async () => { port.closed = true; },
      setSignals: async s => { port.signals = s; }, addEventListener() {}, getInfo: () => ({}) };
    port.feed = s => ctl.enqueue(enc.encode(s));
    port.unplug = () => { port.readable = null; ctl.error(new DOMException('The device has been lost.', 'NetworkError')); };
    window.__ports.push(port); return port;
  }
  const serial = { requestPort: async () => makePort(), getPorts: async () => [], addEventListener() {} };
  Object.defineProperty(Navigator.prototype, 'serial', { configurable: true, get: () => serial });
  window.__feed = s => window.__ports[window.__ports.length - 1].feed(s);
})();"""


def lines(a, b, n):
    return "".join(f"KA,{a},{b}\r\n" for _ in range(n))


def main():
    errors, results = [], []

    def check(name, ok, extra=""):
        results.append(bool(ok))
        print(("ok   " if ok else "FAIL ") + name + (f"  ({extra})" if extra else ""))

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        ctx.add_init_script("window.requestAnimationFrame = () => 0;")   # drive the bed's clock ourselves
        ctx.add_init_script(FAKE_SERIAL)
        twin = ctx.new_page()
        twin.on("pageerror", lambda e: errors.append(str(e)))
        twin.goto((ROOT / "index.html").as_uri())
        twin.wait_for_function("window.__twin", polling=100)
        ev = twin.evaluate
        run = lambda secs: ev(f"(() => {{ const T = window.__twin; for (let i = 0; i < {int(secs / .05)}; i++) T.tick(.05); T.frameOnce(.016); }})()")

        def feed(text, n):
            n0 = ev("window.__twin.box.BOX.n")
            ev("s => window.__feed(s)", text)
            twin.wait_for_function(f"window.__twin.box.BOX.n >= {n0 + n}", polling=100, timeout=4000)

        sac = ev("window.__twin.SI.sac")
        check("Connect sensor box button shows when Web Serial is there", twin.is_visible("#connectBox"))

        twin.click("#connectBox"); twin.click("#boxConn")
        twin.wait_for_function("document.getElementById('boxState').textContent.startsWith('Connected')", polling=100)
        check("port opened without holding the ESP32 in reset", ev("window.__ports[0].signals") == {"dataTerminalReady": False, "requestToSend": False})
        feed("\u00ff\u00fe ets Jun  8 2016 00:22:57\r\nrst:0x1 (POWERON_RESET)\r\nKA-BOX ready\r\n" + lines(0, 0, 20), 20)
        ev("window.__feed('KA,0')")   # a line split across two USB packets
        feed(",0\r\n", 1)
        check("box found: tag shown, boot noise ignored, 21 readings", twin.is_visible("#boxTag") and ev("window.__twin.box.BOX.n") == 21)
        check("untouched pads hold nothing", ev("window.__twin.S.hold.size") == 0)

        ev("window.__twin.playScenario(0)")
        feed(lines(1800, 0, 20), 20)
        st = ev(f"""(() => {{ const T = window.__twin, B = T.box.BOX;
          return {{ pl: !!T.PL, held: T.S.hold.has({sac}), n: T.S.hold.size, push: T.S.push.length, v: B.pads[0].v }}; }})()""")
        check("a press stops the playing scenario", not st["pl"] and st["push"] == 0)
        check("pad 1 holds the sacrum, pad 2 holds nothing", st["held"] and st["n"] == 1)
        run(.3)
        r = ev(f"""(() => {{ const T = window.__twin, S = T.S;
          return {{ site: S.site[{sac}], kg: S.loadN.reduce((a, b) => a + b, 0) / 9.81,
                    tag: document.querySelector('#zo{sac} small').textContent }}; }})()""")
        check("sacrum reads what the pad asks for", abs(r["site"] - st["v"]) < 3, f"{r['site']:.1f} vs {st['v']:.1f} mmHg")
        check("total weight stays 65 kg", abs(r["kg"] - 65) < .1, f"{r['kg']:.2f} kg")
        check("sacrum slider says 'sensor box'", r["tag"] == "sensor box", r["tag"])

        feed(lines(1800, 0, 4), 4)
        r = ev(f"""(() => {{ const T = window.__twin, S = T.S; let lo = 1e9, job = false;
          for (let i = 0; i < 120; i++) {{ T.tick(.05); lo = Math.min(lo, S.site[{sac}]); job = job || !!T.jobOf({sac}); }}
          return {{ lo, job, held: S.hold.has({sac}), v: T.box.BOX.pads[0].v }}; }})()""")
        check("bed relieves the sacrum while the pad stays pressed", r["job"] and r["held"] and r["lo"] < r["v"] - 5, f"lowest {r['lo']:.1f} mmHg, pad {r['v']:.1f}")

        feed(lines(0, 0, 12), 12)
        run(.5)
        r = ev(f"""(() => {{ const T = window.__twin, S = T.S, W = 65 * 9.81, tot = T.SITES.reduce((a, s) => a + s.share, 0);
          return {{ held: S.hold.has({sac}), ratio: S.P[{sac}] / (T.SITES[{sac}].share / tot * W) }}; }})()""")
        check("let go: sacrum weight back to calm", r["held"] and abs(r["ratio"] - 1) < .05, f"{r['ratio']:.3f} of calm")
        feed(lines(0, 0, 30), 30)
        check("1.5 s later the box hands the sacrum back", ev("window.__twin.S.hold.size") == 0)

        feed(lines(1800, 0, 6), 6)
        twin.wait_for_function("document.getElementById('boxState').textContent.startsWith('No readings')", polling=100, timeout=4000)
        check("readings stop mid-press: the spot is let go", ev("window.__twin.S.hold.size") == 0)
        feed(lines(0, 0, 2), 2)
        check("readings resume: the warning clears", twin.text_content("#boxState") == "Readings back.")

        twin.click("#boxCal")
        feed(lines(120, 80, 30), 30)
        ramp = "".join(f"KA,{int(120 + 2480 * min(1, k / 20))},80\r\n" for k in range(45)) + lines(120, 80, 45)
        feed(ramp, 90)
        cal = ev("window.__twin.box.BOX.pads.map(p => ({ zero: p.zero, full: p.full }))")
        msg = twin.text_content("#boxState")
        check("calibration: pad 1 zero and range from the presses", abs(cal[0]["zero"] - 120) < 5 and abs(cal[0]["full"] - (120 + 2480 * .9)) < 40, str(cal[0]))
        check("calibration: pad 2 not pressed, kept its range", "Pad 2 wasn't pressed" in msg and cal[1]["full"] >= 380, msg)
        twin.select_option("#boxSite1", value=str(ev("window.__twin.SI.scL")))
        saved = ev("JSON.parse(localStorage.getItem('karvatalert-box'))")
        check("calibration and pad spots saved", saved["pads"][0]["full"] == round(cal[0]["full"]) and saved["pads"][1]["site"] == "scL", str(saved))

        feed(lines(2400, 0, 10), 10)
        ev("window.__ports[0].unplug()")
        twin.wait_for_function("document.getElementById('boxTag').hidden", polling=100, timeout=3000)
        check("unplugged: tag hidden, message shown, spot released",
              "unplugged" in twin.text_content("#boxState") and ev("window.__twin.S.hold.size") == 0 and twin.text_content("#connectBox") == "Connect sensor box")

        twin.click("#boxConn")
        twin.wait_for_function("window.__ports.length === 2 && document.getElementById('boxState').textContent.startsWith('Connected')", polling=100)
        feed(lines(0, 0, 5), 5)
        twin.click("#boxConn")
        twin.wait_for_function("document.getElementById('boxState').textContent === 'Disconnected.'", polling=100, timeout=3000)
        check("reconnect, then disconnect closes the port", ev("window.__ports[1].closed") and twin.is_hidden("#boxTag"))

        twin.reload(); twin.wait_for_function("window.__twin", polling=100)
        r = ev("window.__twin.box.BOX.pads.map(p => [window.__twin.SITES[p.f].id, Math.round(p.full)])")
        check("after a reload the calibration is remembered", r == [["sac", round(cal[0]["full"])], ["scL", round(cal[1]["full"])]], str(r))
        browser.close()

    check("no page errors", not errors, "; ".join(errors))
    print(f"\n{sum(results)}/{len(results)} checks passed")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
