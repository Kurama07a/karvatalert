#!/usr/bin/env python3
"""Build the KarvatAlert digital twin.

    python3 build.py                      # writes index.html (loads three.js from a CDN)
    python3 build.py --offline THREE_DIR  # also writes KarvatAlert-digital-twin-offline.html,
                                          # with three.js r128 built in (THREE_DIR = node_modules/three)

Get three.js r128 for the offline build with:  npm install three@0.128.0
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
CDN_THREE = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
CDN_ORBIT = '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"></script>'


def build_page() -> str:
    page = (SRC / "template.html").read_text(encoding="utf-8")
    for marker, name in (("/*__MODEL__*/", "model.js"), ("/*__3D__*/", "scene3d.js"), ("/*__UI__*/", "ui.js")):
        if marker not in page:
            sys.exit(f"marker {marker} missing from src/template.html")
        page = page.replace(marker, (SRC / name).read_text(encoding="utf-8"))
    return page


def inline_three(page: str, three_dir: pathlib.Path) -> str:
    three = (three_dir / "build" / "three.min.js").read_text(encoding="utf-8")
    orbit = (three_dir / "examples" / "js" / "controls" / "OrbitControls.js").read_text(encoding="utf-8")
    safe = lambda js: "<script>" + js.replace("</script", "<\\/script") + "</script>"
    page = page.replace(CDN_THREE, safe(three)).replace(CDN_ORBIT, safe(orbit))
    page = re.sub(r'<link rel="preconnect"[^>]*>\n?', "", page)
    page = re.sub(r'<link href="https://fonts.googleapis.com[^>]*>\n?', "", page)
    return page


if __name__ == "__main__":
    page = build_page()
    (ROOT / "index.html").write_text(page, encoding="utf-8")
    print("wrote index.html", len(page), "bytes")
    if len(sys.argv) >= 3 and sys.argv[1] == "--offline":
        off = inline_three(page, pathlib.Path(sys.argv[2]))
        (ROOT / "KarvatAlert-digital-twin-offline.html").write_text(off, encoding="utf-8")
        print("wrote KarvatAlert-digital-twin-offline.html", len(off), "bytes")
