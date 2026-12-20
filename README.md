# KarvatAlert

**A smart honeycomb air mattress that eases pressure exactly where it builds, before a bedsore starts.**

GENESIS KGMU Med-Tech Hackathon 2026 · Problem 3: Preventing bedsores
Team: Srishti Singh, Sparsh Gautam, Prakhar Shukla

![The KarvatAlert digital twin](report/img/03_hero_sacrum_relief.jpg)

> **Concept stage.** The numbers in the simulation and the report are illustrative; the pressure limits are example rules that would need clinical validation.

## What it is

KarvatAlert is a hospital air mattress made of **187 small hexagonal air cells** (about 10 cm across) under a wipe-clean cover. A thin **pressure-map sheet** reads the pressure over every cell. When one spot of the body — an elbow, a heel, the sacrum — stays above the patient's limit, the bed lets air out of **only the few cells under that spot** (about a 3 cm dip) and firms up the ring of cells around it. After a rest the cells refill and the bed re-checks. If it cannot bring the pressure down, it alerts the nurse's phone, and the nurse can **tilt the patient from the phone**: the mattress inflates gradually from one side to the other, making a smooth slope with no lifting and no pillows.

- 187 cells, 69 valves: one valve per cell under the head, elbows and heels; pairs under the sacrum, buttocks and shoulder blades; groups of up to 4 elsewhere
- Temperature and humidity sensing under the sacrum and heels
- Phone companion app: live pressure map, hotspots, alerts, tilt, handover log
- Safety: valves hold air in a power cut, battery backup, over-pressure guard, leak and sensor-fault detection

## Try it

| | |
|---|---|
| **Live simulation** | https://kurama07a.github.io/karvatalert/ (served by GitHub Pages from this repo) |
| **Offline copy** | [`KarvatAlert-digital-twin-offline.html`](KarvatAlert-digital-twin-offline.html) — download and open in Chrome; works with no internet |
| **Report** | [PDF](report/KarvatAlert-report.pdf) · [Markdown](report/KarvatAlert-report.md) — how it works, the algorithm, safety, the simulation guide, the presenter script and Q&A |
| **Deck** | [8-slide pitch deck (PDF)](deck/KarvatAlert-deck-8-slides.pdf) |

In the simulation: pick a recorded scenario (13 of them, from *Pressure on the elbow* to *Power cut*), or open **Try it yourself** and drag a slider above the limit to watch the bed respond. Use **X-ray** to see every cell coloured by pressure and **Exploded** to see the layers.

## Nurse app on your phone

Run the twin on the laptop and the nurse app on a real phone, linked live. The phone shows the pressure map, hotspots, alerts and shift log, and its buttons (Tilt, Skin checked, Pad changed, alert actions, Braden score) act on the twin. No internet is needed.

1. On the laptop, in this folder: `python3 serve.py` (Python 3 only, nothing to install). Keep that window open.
2. Open **http://localhost:8000** in Chrome or Edge on the laptop.
3. Connect the phone to the **same Wi-Fi or hotspot** as the laptop. Click **Connect phone** in the twin and scan the QR code, or type the address that `serve.py` prints.
4. Tap **Start** on the phone (this turns on alert sound and vibration). The phone mock-up on the laptop hides while the real phone is connected, and comes back if it disconnects.

Tips:
- If the venue Wi-Fi stops devices from seeing each other, turn on the phone's hotspot and connect the laptop to it.
- On Windows, allow Python through the firewall when asked.
- Set the phone's screen timeout to 10 minutes or more for the demo.
- Optional: Chrome menu → **Add to Home screen** gives the app an icon.

Opened from GitHub Pages or as a file, the twin works on its own as before (no Connect phone button).

## Repository

```
index.html                              the simulation (three.js from a CDN) — GitHub Pages entry point
KarvatAlert-digital-twin-offline.html   the same page with three.js built in
phone.html                              the nurse app for a real phone (served by serve.py)
serve.py                                runs the twin and the phone app together on your Wi-Fi (standard library only)
src/model.js                            honeycomb layout, valve groups, weight-conserving pressure model, rules, events
src/scene3d.js                          3D scene: skinned patient, body-settling solver, cells, cover, air system
src/ui.js                               recorded scenarios, sliders
src/phone_app.html, phone.css, phone_ui.js   the nurse app's screens, shared by the twin's mock-up and phone.html
src/phone_template.html, phone_client.js     phone.html: full-screen layout and the live link to the twin
src/sync_twin.js                        the twin's side of the live link (only active when served by serve.py)
src/vendor/qrcode.js                    QR code generator (Kazuhiko Arase, MIT licence)
src/template.html                       page layout and styles
build.py                                assembles index.html, phone.html (and the offline copy)
tests/test_scenarios.py                 plays every scenario headlessly and checks the results
tests/test_phone_sync.py                checks the live link between the twin and the phone app
report/                                 report (Markdown + PDF), screenshots, PDF build script
deck/                                   8-slide pitch deck (PDF)
```

## Build and test

```bash
python3 build.py                                    # rebuild index.html and phone.html from src/
npm install three@0.128.0                           # only for the offline copy
python3 build.py --offline node_modules/three       # rebuild the offline copy
pip install playwright && playwright install chromium
python3 tests/test_scenarios.py                     # play all 13 scenarios headlessly
python3 tests/test_phone_sync.py                    # check the twin ↔ phone live link
```

The simulation is a single self-contained HTML page using [three.js](https://threejs.org/) r128 (MIT licence). No server is needed for the twin on its own; `serve.py` is only for the phone link.
