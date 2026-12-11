from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import json
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://mahmoudtheanalyst1.github.io/alrayan-pools-mvp-ready/"
PREFIX = "/alrayan-pools-mvp-ready/"

class SEOParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = ""
        self.in_title = False
        self.description = ""
        self.robots = ""
        self.canonical = ""
        self.h1 = 0
        self.lang = ""
        self.direction = ""
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang", "")
            self.direction = a.get("dir", "")
        elif tag == "title":
            self.in_title = True
        elif tag == "meta" and a.get("name", "").lower() == "description":
            self.description = a.get("content", "").strip()
        elif tag == "meta" and a.get("name", "").lower() == "robots":
            self.robots = a.get("content", "").lower()
        elif tag == "link" and "canonical" in a.get("rel", "").lower().split():
            self.canonical = a.get("href", "").strip()
        elif tag == "h1":
            self.h1 += 1
    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
    def handle_data(self, data):
        if self.in_title:
            self.title += data.strip()

errors = []
pages = sorted(p for p in ROOT.rglob("*.html") if not any(x in p.parts for x in (".git", "templates", "docs")))
indexable = []
canonical_seen = {}
for page in pages:
    rel = page.relative_to(ROOT).as_posix()
    if rel == "404.html":
        continue
    parser = SEOParser()
    try:
        parser.feed(page.read_text(encoding="utf-8"))
    except Exception as exc:
        errors.append(f"{rel}: HTML parse failed: {exc}")
        continue
    noindex = "noindex" in parser.robots
    if not noindex and rel not in ("privacy.html",):
        indexable.append((rel, parser.canonical))
    if not parser.title.strip():
        errors.append(f"{rel}: missing title")
    if not noindex and not parser.description:
        errors.append(f"{rel}: missing meta description")
    if not parser.canonical:
        errors.append(f"{rel}: missing canonical URL")
    elif not parser.canonical.startswith(SITE):
        errors.append(f"{rel}: canonical is outside the current verified GitHub Pages origin: {parser.canonical}")
    if not parser.lang.startswith("ar") or parser.direction.lower() != "rtl":
        errors.append(f"{rel}: Arabic lang/RTL declaration missing")
    if parser.h1 != 1 and not noindex:
        errors.append(f"{rel}: expected exactly one H1, found {parser.h1}")
    # Legacy aliases may share the canonical URL of their replacement page only while noindex.
    if parser.canonical and not noindex:
        canonical_seen.setdefault(parser.canonical, []).append(rel)

for canonical, files in canonical_seen.items():
    if len(files) > 1:
        errors.append("duplicate canonical among indexable pages: " + canonical + " -> " + ", ".join(files))

sitemap_set = set(sitemap_urls)
for rel, canonical in indexable:
    if canonical and canonical not in sitemap_set:
        errors.append(f"indexable page missing from sitemap: {rel} -> {canonical}")

sitemap_path = ROOT / "sitemap.xml"
robots_path = ROOT / "robots.txt"
sitemap_urls = []
try:
    root = ET.parse(sitemap_path).getroot()
    ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    sitemap_urls = [node.text.strip() for node in root.findall(".//sm:loc", ns) if node.text]
except Exception as exc:
    errors.append(f"sitemap.xml: invalid XML: {exc}")

if len(sitemap_urls) != len(set(sitemap_urls)):
    errors.append("sitemap.xml: duplicate URLs")
for url in sitemap_urls:
    if not url.startswith(SITE):
        errors.append(f"sitemap URL outside current canonical origin: {url}")
        continue
    path = url[len(SITE):]
    target = ROOT / path / "index.html" if path.endswith("/") else ROOT / path
    if not path:
        target = ROOT / "index.html"
    if not target.is_file():
        errors.append(f"sitemap URL has no local page: {url}")
    else:
        parser = SEOParser()
        parser.feed(target.read_text(encoding="utf-8"))
        if parser.canonical.rstrip("/") != url.rstrip("/"):
            errors.append(f"sitemap/canonical mismatch: {url} != {parser.canonical}")

try:
    robots = robots_path.read_text(encoding="utf-8")
    expected = SITE + "sitemap.xml"
    if expected not in robots:
        errors.append("robots.txt: Sitemap directive does not match the verified sitemap URL")
except Exception as exc:
    errors.append(f"robots.txt: unable to read: {exc}")

try:
    schema = json.loads((ROOT / "schema.json").read_text(encoding="utf-8"))
    types = set()
    for item in schema.get("@graph", []):
        raw = item.get("@type", [])
        types.update(raw if isinstance(raw, list) else [raw])
    if not {"Organization", "Service"}.issubset(types):
        errors.append("schema.json: Organization and Service schema types are required")
except Exception as exc:
    errors.append(f"schema.json: invalid JSON: {exc}")

print(f"HTML pages reviewed: {len(pages)}")
print(f"Indexable landing pages reviewed: {len(indexable)}")
print(f"Unique sitemap URLs: {len(set(sitemap_urls))}")
print(f"Unique canonical URLs: {len(canonical_seen)}")
if errors:
    print("SEO VALIDATION ERRORS:")
    for error in errors:
        print(" - " + error)
    sys.exit(1)
print("SEO metadata, canonical URLs, sitemap, robots and JSON-LD syntax: PASS")
