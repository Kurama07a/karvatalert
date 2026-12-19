#!/usr/bin/env python3
"""Headless check of the digital twin: plays every recorded scenario and checks that
the bed returns to normal, the weight on the mattress stays at 65.0 kg, and the page
throws no errors.

    pip install playwright && playwright install chromium
    python3 tests/test_scenarios.py [path/to/page.html]

Defaults to the offline copy (three.js built in), so no network is needed.
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "KarvatAlert-digital-twin-offline.html"

STATE = """(() => { const T = window.__twin, S = T.S;
  return JSON.stringify({ jobs: S.jobs.length, alerts: S.alerts.map(a => a.id),
    kg: +(S.loadN.reduce((a, b) => a + b, 0) / 9.81).toFixed(1),
    sites: Object.fromEntries(T.SITES.map((s, f) => [s.id, Math.round(S.site[f])])) }); })()"""

def main():
    errors, failed = [], 0
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.add_init_script("window.requestAnimationFrame = () => 0;")   # drive the clock ourselves
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(PAGE.resolve().as_uri())
        page.wait_for_timeout(500)
        run = lambda secs: page.evaluate(f"(() => {{ const T = window.__twin; for (let i = 0; i < {int(secs / .05)}; i++) T.tick(.05); T.frameOnce(.016); }})()")
        n = page.evaluate("window.__twin.SCEN.length")
        print(f"{page.evaluate('window.__twin.N')} cells, {page.evaluate('window.__twin.NG')} valve groups, {n} scenarios")
        for i in range(n):
            page.evaluate(f"window.__twin.playScenario({i}, false)")
            secs = 0
            while page.evaluate("!!window.__twin.PL && window.__twin.PL.playing") and secs < 150:
                run(1); secs += 1
            st = json.loads(page.evaluate(STATE))
            ok = st["jobs"] == 0 and st["kg"] == 65.0 and set(st["alerts"]) <= {"guard"}
            failed += not ok
            print(f"{'ok  ' if ok else 'FAIL'} {i + 1:2d}. {page.evaluate(f'window.__twin.SCEN[{i}].t')} ({secs} s) kg={st['kg']} alerts={st['alerts']}")
        browser.close()
    for e in errors:
        print("page error:", e)
    sys.exit(1 if failed or errors else 0)

if __name__ == "__main__":
    main()
