#!/usr/bin/env python3
"""Build the KarvatAlert digital twin and the nurse phone app.

    python3 build.py                      # writes index.html (loads three.js from a CDN) and phone.html
    python3 build.py --offline THREE_DIR  # also writes KarvatAlert-digital-twin-offline.html,
                                          # with three.js r128 built in (THREE_DIR = node_modules/three)

Get three.js r128 for the offline build with:  npm install three@0.128.0

The phone app's screens (src/phone_app.html, src/phone.css, src/phone_ui.js) are shared by the
twin's phone mock-up and by phone.html, which runs on a real phone through serve.py.

src/sensor_box.js is the twin's side of the sensor box (two pressure pads on an ESP32, over Web Serial);
the board's sketch and wiring guide are in hardware/.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
CDN_THREE = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
CDN_ORBIT = '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"></script>'


def src(name: str) -> str:
    return (SRC / name).read_text(encoding="utf-8")


def script_tag(js: str) -> str:
    return "<script>" + js.replace("</script", "<\\/script") + "</script>"


def fill(template: str, parts) -> str:
    page = src(template)
    for marker, text in parts:
        if marker not in page:
            sys.exit(f"marker {marker} missing from src/{template}")
        page = page.replace(marker, text)
    return page


def build_page() -> str:
    return fill("template.html", (
        ("/*__PHONECSS__*/", src("phone.css")),
        ("<!--__PHONEAPP__-->", src("phone_app.html")),
        ("<!--__QRLIB__-->", script_tag(src("vendor/qrcode.js"))),
        ("/*__MODEL__*/", src("model.js")),
        ("/*__3D__*/", src("scene3d.js")),
        ("/*__UI__*/", src("phone_ui.js") + "\n" + src("ui.js")),
        ("/*__SYNC__*/", src("sync_twin.js")),
        ("/*__BOX__*/", src("sensor_box.js")),
    ))


def build_phone() -> str:
    return fill("phone_template.html", (
        ("/*__PHONECSS__*/", src("phone.css")),
        ("<!--__PHONEAPP__-->", src("phone_app.html")),
        ("/*__MODEL__*/", src("model.js")),
        ("/*__PHONE__*/", src("phone_ui.js")),
        ("/*__PHONECLIENT__*/", src("phone_client.js")),
    ))


def inline_three(page: str, three_dir: pathlib.Path) -> str:
    three = (three_dir / "build" / "three.min.js").read_text(encoding="utf-8")
    orbit = (three_dir / "examples" / "js" / "controls" / "OrbitControls.js").read_text(encoding="utf-8")
    page = page.replace(CDN_THREE, script_tag(three)).replace(CDN_ORBIT, script_tag(orbit))
    page = re.sub(r'<link rel="preconnect"[^>]*>\n?', "", page)
    page = re.sub(r'<link href="https://fonts.googleapis.com[^>]*>\n?', "", page)
    return page


if __name__ == "__main__":
    page = build_page()
    (ROOT / "index.html").write_text(page, encoding="utf-8")
    print("wrote index.html", len(page), "bytes")
    phone = build_phone()
    (ROOT / "phone.html").write_text(phone, encoding="utf-8")
    print("wrote phone.html", len(phone), "bytes")
    if len(sys.argv) >= 3 and sys.argv[1] == "--offline":
        off = inline_three(page, pathlib.Path(sys.argv[2]))
        (ROOT / "KarvatAlert-digital-twin-offline.html").write_text(off, encoding="utf-8")
        print("wrote KarvatAlert-digital-twin-offline.html", len(off), "bytes")
