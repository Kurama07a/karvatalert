import markdown, re, pathlib
from playwright.sync_api import sync_playwright
src = pathlib.Path('KarvatAlert-report.md').read_text()
html = markdown.markdown(src, extensions=['tables', 'extra', 'sane_lists', 'toc'])
# images followed by an italic caption → figure
html = re.sub(r'<p><img alt="([^"]*)" src="([^"]+)" ?/?></p>\s*<p><em>(.*?)</em></p>', r'<figure><img alt="\1" src="\2"><figcaption>\3</figcaption></figure>', html, flags=re.S)
html = re.sub(r'<p><img alt="([^"]*)" src="([^"]+)" ?/?></p>', r'<figure><img alt="\1" src="\2"></figure>', html)
css = """
@page { size: A4; margin: 18mm 17mm 18mm 17mm; }
body { font-family: 'Inter','Segoe UI',Roboto,Arial,sans-serif; font-size: 11pt; line-height: 1.5; color: #15181c; }
h1 { font-size: 30pt; margin: 0 0 4pt; color: #0f4f99; }
h1 + p { font-size: 14pt; margin-top: 0; }
h2 { font-size: 17pt; color: #0f4f99; margin: 22pt 0 8pt; break-after: avoid; padding-top: 4pt; border-top: 1px solid #dfe5ec; }
h3 { font-size: 13pt; margin: 16pt 0 6pt; break-after: avoid; }
p, li { orphans: 3; widows: 3; }
table { border-collapse: collapse; width: 100%; margin: 8pt 0 12pt; font-size: 10pt; break-inside: avoid; }
th, td { border: 1px solid #d6dde5; padding: 5pt 7pt; text-align: left; vertical-align: top; }
th { background: #eef3f9; }
thead:has(th:empty) { display: none; }
figure { margin: 10pt 0 14pt; break-inside: avoid; text-align: center; }
figure img { max-width: 100%; max-height: 100mm; border: 1px solid #e3e8ee; border-radius: 4pt; }
figcaption { font-size: 9.5pt; color: #59626d; margin-top: 4pt; text-align: left; }
p > img { border: 1px solid #e3e8ee; border-radius: 4pt; margin-right: 1%; }
blockquote { margin: 10pt 0; padding: 8pt 12pt; background: #fff7e3; border: 1px solid #f0d89a; border-radius: 4pt; }
blockquote p { margin: 0; }
hr { border: 0; margin: 6pt 0; }
code { font-size: 9.5pt; background: #f1f3f6; padding: 0 3pt; border-radius: 3pt; }
strong { color: #0b1d33; }
h2#contents, h2[id="7-presentation-manual-and-script"] { break-before: page; }
h2#contents + ol { columns: 2; }
"""
doc = f"<!DOCTYPE html><html><head><meta charset='utf-8'><title>KarvatAlert: technical report and presentation manual</title><style>{css}</style></head><body>{html}</body></html>"
pathlib.Path('_report.html').write_text(doc)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    pg.goto('file://' + str(pathlib.Path('_report.html').resolve())); pg.wait_for_timeout(500)
    pg.pdf(path='KarvatAlert-report.pdf', format='A4', print_background=True, prefer_css_page_size=True,
           display_header_footer=True, header_template='<span></span>',
           footer_template='<div style="font-size:8pt;color:#8a939d;width:100%;padding:0 17mm;display:flex;justify-content:space-between"><span>KarvatAlert · technical report and presentation manual</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>')
    b.close()
print('ok')
