from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import re
import sys

ROOT = Path(".").resolve()
PROJECT_PREFIX = "/alrayan-pools-mvp-ready/"

class Collector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []
        self.imgs = []
        self.has_project_base = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "base" and a.get("href"):
            self.has_project_base = True
        if tag == "script" and a.get("src"):
            self.refs.append(("script", a["src"]))
        if tag == "link" and a.get("href"):
            self.refs.append(("link", a["href"]))
        if tag in ("img", "source") and a.get("src"):
            self.refs.append(("image", a["src"]))
        if tag == "img":
            self.imgs.append((a.get("src", ""), a.get("alt", "")))
        if tag == "a" and a.get("href"):
            self.refs.append(("anchor", a["href"]))

def local_target(ref, html_path, base_at_root):
    u = urlsplit(ref)
    if u.scheme or u.netloc or not u.path:
        return None
    path = u.path
    if path.startswith(PROJECT_PREFIX):
        path = path[len(PROJECT_PREFIX):]
        target = ROOT / path
    elif path.startswith("/"):
        target = ROOT / path.lstrip("/")
    elif base_at_root:
        target = ROOT / path
    else:
        target = html_path.parent / path
    if ref.endswith("/") or target.is_dir():
        target = target / "index.html"
    return target.resolve()

errors = []
html_files = sorted(p for p in ROOT.rglob("*.html") if ".git" not in p.parts and "templates" not in p.parts)
image_refs = set()
image_usage = {}
checked = 0
rtl_pages = 0
for page in html_files:
    parser = Collector()
    try:
        parser.feed(page.read_text(encoding="utf-8"))
    except Exception as exc:
        errors.append(f"HTML parse: {page.relative_to(ROOT)}: {exc}")
        continue
    text = page.read_text(encoding="utf-8")
    if 'dir="rtl"' in text or "dir='rtl'" in text:
        rtl_pages += 1
    base_at_root = parser.has_project_base or "projectBase" in text or "cities" in page.parts
    for src, alt in parser.imgs:
        if not alt.strip():
            errors.append(f"Missing/empty image alt: {page.relative_to(ROOT)} -> {src or '(missing src)'}")
    for kind, ref in parser.refs:
        target = local_target(ref, page, base_at_root)
        if target is None:
            continue
        checked += 1
        if kind == "image":
            image_refs.add(ref)
            image_usage.setdefault(ref, set()).add(str(page.relative_to(ROOT)))
        if not target.exists():
            errors.append(f"Broken {kind}: {page.relative_to(ROOT)} -> {ref}")

# Check image paths selected dynamically by script.js and CSS url() references.
for source in [ROOT / "script.js", ROOT / "style.css"]:
    if not source.exists():
        continue
    content = source.read_text(encoding="utf-8")
    for ref in re.findall(r'images/[A-Za-z0-9_./-]+[.](?:webp|png|avif|jpe?g|svg)', content, re.I):
        image_refs.add(ref)
        if not (ROOT / ref).exists():
            errors.append(f"Missing dynamic image: {source.name} -> {ref}")

print(f"HTML pages checked: {len(html_files)}")
print(f"RTL pages: {rtl_pages}")
print(f"Local links/assets checked: {checked}")
print(f"Unique image references: {len(image_refs)}")
print("Image references and page counts:")
for ref in sorted(image_usage):
    print(f" - {ref} [{len(image_usage[ref])} pages]")
if errors:
    print("VALIDATION ERRORS:")
    for error in errors:
        print(" - " + error)
    sys.exit(1)
print("Site link and image reference validation: PASS")
