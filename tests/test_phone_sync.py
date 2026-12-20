#!/usr/bin/env python3
"""Headless check of the live link between the digital twin and the nurse app on a phone.

Starts serve.py, opens the twin (laptop) and phone.html (a phone-sized window), then checks that:
the twin hides its phone mock-up when a phone connects, a hotspot on the twin shows on the phone,
taps on the phone (Tilt left, Braden) act on the twin, an alert on the twin pops up on the phone,
and the mock-up comes back when the phone leaves. Also fails on any page error.

    pip install playwright && playwright install chromium
    python3 build.py --offline node_modules/three
    python3 tests/test_phone_sync.py
"""
import pathlib
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PORT = 8765
BASE = f"http://127.0.0.1:{PORT}"


def wait_server(timeout=10):
    end = time.time() + timeout
    while time.time() < end:
        try:
            urllib.request.urlopen(BASE + "/info", timeout=1).read()
            return
        except OSError:
            time.sleep(.2)
    sys.exit("serve.py did not start")


def main():
    srv = subprocess.Popen([sys.executable, str(ROOT / "serve.py"), str(PORT)], stdout=subprocess.DEVNULL)
    errors, results = [], []

    def check(name, ok):
        results.append(ok)
        print(("ok   " if ok else "FAIL ") + name)

    try:
        wait_server()
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
            twin = browser.new_page(viewport={"width": 1440, "height": 900})
            twin.add_init_script("window.requestAnimationFrame = () => 0;")   # drive the bed's clock ourselves (so twin waits poll on a timer)
            twin.on("pageerror", lambda e: errors.append("twin: " + str(e)))
            twin.goto(BASE + "/")
            twin.wait_for_selector("#connectPhone:not([hidden])", timeout=8000)
            run = lambda secs: twin.evaluate(f"(() => {{ const T = window.__twin; for (let i = 0; i < {int(secs / .05)}; i++) T.tick(.05); T.frameOnce(.016); }})()")

            phone_ctx = browser.new_context(viewport={"width": 412, "height": 915}, is_mobile=True, has_touch=True)
            phone = phone_ctx.new_page()
            phone.on("pageerror", lambda e: errors.append("phone: " + str(e)))
            phone.goto(BASE + "/phone")
            phone.click("#go")

            twin.wait_for_function("document.body.classList.contains('phone-remote')", polling=100, timeout=6000)
            check("twin hides its phone mock-up when a phone connects", twin.evaluate("getComputedStyle(document.getElementById('phoneCol')).display === 'none'"))
            phone.wait_for_function("document.querySelector('.appbar span').textContent.includes('Live')", timeout=6000)
            check("phone shows it is live", True)
            check("phone draws all 187 cells", phone.evaluate("document.querySelectorAll('#map polygon').length") == 187)

            twin.evaluate("window.__twin.setSitePressure(window.__twin.SI.sac, 40)")
            run(2.5)
            try:
                phone.wait_for_function("document.getElementById('pHot').textContent.includes('Sacrum')", timeout=4000)
                check("sacrum hotspot on the twin shows on the phone", True)
            except Exception:
                check("sacrum hotspot on the twin shows on the phone", False)

            phone.click("#pTL")
            try:
                twin.wait_for_function("window.__twin.S.tiltDir === 1", polling=100, timeout=4000)
                check("Tilt left tapped on the phone tilts the twin", True)
            except Exception:
                check("Tilt left tapped on the phone tilts the twin", False)
            twin.evaluate("window.__twin.setTilt(0, 'test')")

            phone.select_option("#braden", "16")
            try:
                twin.wait_for_function("window.__twin.S.braden === 16", polling=100, timeout=4000)
                check("Braden changed on the phone updates the twin", True)
            except Exception:
                check("Braden changed on the phone updates the twin", False)

            twin.evaluate("document.querySelector('#evts button[data-ev=exit]').click()")
            run(3)
            try:
                phone.wait_for_function("document.getElementById('push').classList.contains('on') && document.getElementById('push').textContent.includes('empty')", timeout=4000)
                check("an alert on the twin pops up on the phone", True)
            except Exception:
                check("an alert on the twin pops up on the phone", False)

            phone_ctx.close()
            try:
                twin.wait_for_function("!document.body.classList.contains('phone-remote')", polling=100, timeout=9000)
                check("twin shows its phone mock-up again when the phone leaves", True)
            except Exception:
                check("twin shows its phone mock-up again when the phone leaves", False)
            browser.close()
    finally:
        srv.terminate()
        srv.wait(timeout=5)
    for e in errors:
        print("page error:", e)
    sys.exit(0 if all(results) and not errors else 1)


if __name__ == "__main__":
    main()
