"""Add a version to every CSS and JS link in the built pages (style.css?v=1a2b3c4d).

Why: Cloudflare tells browsers they may reuse CSS and JS files for a few hours, so right
after an update a returning visitor could get the new page with the old styles and scripts.
The version is a short fingerprint of each file's contents, so it changes only when that file
changes, and browsers fetch the new copy straight away.

Usage: python3 scripts/version_assets.py dist
"""
import hashlib, pathlib, re, sys

dist = pathlib.Path(sys.argv[1])
for page in dist.rglob("*.html"):
    html = page.read_text()
    def stamp(m):
        attr, path = m.group(1), m.group(2)
        target = (page.parent / path).resolve()
        if not target.is_file():
            return m.group(0)
        v = hashlib.sha256(target.read_bytes()).hexdigest()[:8]
        return f'{attr}="{path}?v={v}"'
    new = re.sub(r'(href|src)="((?:\.\./)*[\w./-]+\.(?:css|js))"', stamp, html)
    if new != html:
        page.write_text(new)
