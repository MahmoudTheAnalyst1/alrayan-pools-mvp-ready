from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import json
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://alrayanpools.ae/"
DOMAIN = "alrayanpools.ae"

class SEOParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = ""
        self.in_title = False
        self.description = ""
        self.robots = ""
        self.canonicals = []
        self.og_urls = []
        self.social_images = []
        self.h1 = 0
        self.lang = ""
        self.direction = ""
        self.in_ld_json = False
        self.ld_current = []
        self.ld_blocks = []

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
            self.canonicals.append(a.get("href", "").strip())
        elif tag == "meta" and a.get("property", "").lower() == "og:url":
            self.og_urls.append(a.get("content", "").strip())
        elif tag == "meta" and (a.get("property", "").lower() == "og:image" or a.get("name", "").lower() == "twitter:image"):
            self.social_images.append(a.get("content", "").strip())
        elif tag == "h1":
            self.h1 += 1
        elif tag == "script" and a.get("type", "").lower() == "application/ld+json":
            self.in_ld_json = True
            self.ld_current = []

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        elif tag == "script" and self.in_ld_json:
            self.ld_blocks.append("".join(self.ld_current))
            self.in_ld_json = False
            self.ld_current = []

    def handle_data(self, data):
        if self.in_title:
            self.title += data.strip()
        if self.in_ld_json:
            self.ld_current.append(data)

def schema_urls(value, key=""):
    if isinstance(value, dict):
        for child_key, child_value in value.items():
            yield from schema_urls(child_value, child_key)
    elif isinstance(value, list):
        for item in value:
            yield from schema_urls(item, key)
    elif isinstance(value, str) and value.startswith(("https://", "http://")):
        yield key, value

errors = []
pages = sorted(p for p in ROOT.rglob("*.html") if not any(x in p.parts for x in (".git", "templates", "docs")))
indexable = []
canonical_seen = {}
schema_blocks = 0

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
    if not noindex:
        indexable.append((rel, parser.canonicals[0] if len(parser.canonicals) == 1 else ""))

    if not parser.title.strip():
        errors.append(f"{rel}: missing title")
    if not noindex and not parser.description:
        errors.append(f"{rel}: missing meta description")
    if len(parser.canonicals) != 1:
        errors.append(f"{rel}: expected exactly one canonical, found {len(parser.canonicals)}")
    elif not parser.canonicals[0].startswith(SITE):
        errors.append(f"{rel}: canonical is outside custom domain: {parser.canonicals[0]}")

    language_ok = (parser.lang.lower().startswith("ar") and parser.direction.lower() == "rtl") or (parser.lang.lower().startswith("en") and parser.direction.lower() == "ltr")
    if not language_ok:
        errors.append(f"{rel}: expected Arabic/RTL or English/LTR language declaration")
    if not noindex and parser.h1 != 1:
        errors.append(f"{rel}: expected exactly one H1, found {parser.h1}")

    canonical = parser.canonicals[0] if len(parser.canonicals) == 1 else ""
    if parser.og_urls and (len(parser.og_urls) != 1 or parser.og_urls[0] != canonical):
        errors.append(f"{rel}: Open Graph URL does not match canonical")
    if not noindex and canonical:
        canonical_seen.setdefault(canonical, []).append(rel)

    for image_url in parser.social_images:
        parts = urlsplit(image_url)
        if parts.scheme != "https" or parts.netloc != DOMAIN:
            errors.append(f"{rel}: social image is not on custom domain: {image_url}")
            continue
        target = ROOT / parts.path.lstrip("/")
        if not target.is_file():
            errors.append(f"{rel}: social image does not exist: {image_url}")

    for block_number, raw in enumerate(parser.ld_blocks, start=1):
        try:
            data = json.loads(raw)
            schema_blocks += 1
            for key, value in schema_urls(data):
                if value != "https://schema.org" and not value.startswith(SITE):
                    errors.append(f"{rel}: JSON-LD {key} URL is outside custom domain: {value}")
        except Exception as exc:
            errors.append(f"{rel}: invalid JSON-LD block {block_number}: {exc}")

for canonical, files in canonical_seen.items():
    if len(files) > 1:
        errors.append("duplicate canonical among indexable pages: " + canonical + " -> " + ", ".join(files))

sitemap_urls = []
try:
    root = ET.parse(ROOT / "sitemap.xml").getroot()
    ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    sitemap_urls = [node.text.strip() for node in root.findall(".//sm:loc", ns) if node.text]
except Exception as exc:
    errors.append(f"sitemap.xml: invalid XML: {exc}")

sitemap_set = set(sitemap_urls)
for rel, canonical in indexable:
    if canonical and canonical not in sitemap_set:
        errors.append(f"indexable page missing from sitemap: {rel} -> {canonical}")

if len(sitemap_urls) != len(sitemap_set):
    errors.append("sitemap.xml: duplicate URLs")

for url in sitemap_urls:
    if not url.startswith(SITE):
        errors.append(f"sitemap URL outside custom domain: {url}")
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
        if len(parser.canonicals) != 1 or parser.canonicals[0].rstrip("/") != url.rstrip("/"):
            errors.append(f"sitemap/canonical mismatch: {url}")

try:
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
    if SITE + "sitemap.xml" not in robots:
        errors.append("robots.txt: Sitemap directive does not match custom-domain sitemap URL")
except Exception as exc:
    errors.append(f"robots.txt: unable to read: {exc}")

try:
    cname = (ROOT / "CNAME").read_text(encoding="utf-8").strip()
    if cname != DOMAIN:
        errors.append(f"CNAME: expected {DOMAIN}, found {cname}")
except Exception as exc:
    errors.append(f"CNAME: unable to read: {exc}")

try:
    schema = json.loads((ROOT / "schema.json").read_text(encoding="utf-8"))
    types = set()
    for item in schema.get("@graph", []):
        raw = item.get("@type", [])
        types.update(raw if isinstance(raw, list) else [raw])
    if not {"Organization", "Service"}.issubset(types):
        errors.append("schema.json: Organization and Service schema types are required")
    for key, value in schema_urls(schema):
        if value != "https://schema.org" and not value.startswith(SITE):
            errors.append(f"schema.json: {key} URL is outside custom domain: {value}")
except Exception as exc:
    errors.append(f"schema.json: invalid JSON: {exc}")

print(f"HTML pages reviewed: {len(pages)}")
print(f"Indexable landing pages reviewed: {len(indexable)}")
print(f"Unique canonical URLs: {len(canonical_seen)}")
print(f"Unique sitemap URLs: {len(sitemap_set)}")
print(f"Valid JSON-LD blocks: {schema_blocks}")
if errors:
    print("CUSTOM-DOMAIN SEO VALIDATION ERRORS:")
    for error in errors:
        print(" - " + error)
    sys.exit(1)
print("Custom-domain canonicals, Open Graph, JSON-LD, sitemap, robots, CNAME and social images: PASS")
