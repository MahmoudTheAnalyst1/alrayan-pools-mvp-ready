#!/usr/bin/env python3
"""Read-only PR validation for canonical metadata, schema and local asset paths."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
import json, re, sys, xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
DOMAIN = "https://alrayanpools.ae/"
OLD_HOST = "mahmoudtheanalyst1.github.io"

class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs, self.canonicals, self.og_urls, self.jsonld = [], [], [], []
        self._jsonld = False
        self.root_base = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "base" and a.get("href") == "/": self.root_base = True
        if tag == "script":
            typ = (a.get("type") or "").lower()
            if typ == "application/ld+json": self._jsonld = True
            if a.get("src"): self.refs.append(("JavaScript", a["src"]))
        if tag == "link" and a.get("href"):
            rel = (a.get("rel") or "").lower().split()
            self.refs.append(("link", a["href"]))
            if "canonical" in rel: self.canonicals.append(a["href"])
        if tag == "meta" and (a.get("property") or "").lower() == "og:url":
            self.og_urls.append(a.get("content", ""))
        for attr in ("src", "poster"):
            if a.get(attr) and tag in ("img", "source", "video", "audio", "iframe", "script"):
                kind = "image" if tag in ("img", "source") else ("JavaScript" if tag == "script" else "media")
                self.refs.append((kind, a[attr]))
        if a.get("srcset"):
            for candidate in a["srcset"].split(","):
                bits = candidate.strip().split()
                if bits: self.refs.append(("image", bits[0]))
        if tag == "a" and a.get("href"): self.refs.append(("internal link", a["href"]))
    def handle_data(self, data):
        if self._jsonld: self.jsonld.append(data)
    def handle_endtag(self, tag):
        if tag == "script": self._jsonld = False

def canonical_for(page):
    rel = page.relative_to(ROOT).as_posix()
    return DOMAIN if rel == "index.html" else DOMAIN + rel

def local_path(ref, source_file, base_root=False):
    u = urlsplit(ref.strip())
    if u.scheme or u.netloc or not u.path: return None
    p = unquote(u.path)
    if p.startswith("/") or base_root: target = ROOT / p.lstrip("/")
    else: target = source_file.parent / p
    if p.endswith("/"): target = target / "index.html"
    return target.resolve()

def check_url_host(value, where, errors):
    if not value: errors.append(f"{where}: empty URL"); return
    u = urlsplit(value)
    if u.scheme not in ("https", "http") or u.netloc.lower() != "alrayanpools.ae":
        errors.append(f"{where}: unexpected URL host/value: {value}")

errors, counts = [], {}
html_files = sorted(p for p in ROOT.rglob("*.html") if ".git" not in p.parts and "node_modules" not in p.parts)
counts["HTML files"] = len(html_files)
if len(html_files) != 118: errors.append(f"Expected 118 HTML files after adding seven English landing pages and one Arabic guide; found {len(html_files)}")

all_html_text = []
for page in html_files:
    rel = page.relative_to(ROOT).as_posix()
    content = page.read_text(encoding="utf-8")
    all_html_text.append(content)
    parser = PageParser()
    try: parser.feed(content)
    except Exception as exc: errors.append(f"{rel}: HTML parse error: {exc}")
    is_template = "templates" in page.parts
    if not is_template and rel != "404.html":
        noindex = bool(re.search(r"""<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex""", content, re.I))
        expected = canonical_for(page)
        if len(parser.canonicals) != 1: errors.append(f"{rel}: expected exactly one canonical URL, found {len(parser.canonicals)}")
        else: check_url_host(parser.canonicals[0], f"{rel} canonical", errors)
        if not noindex and len(parser.og_urls) != 1: errors.append(f"{rel}: expected exactly one og:url, found {len(parser.og_urls)}")
        elif parser.og_urls and (len(parser.og_urls) != 1 or parser.og_urls[0].rstrip("/") != (parser.canonicals[0].rstrip("/") if parser.canonicals else "")):
            errors.append(f"{rel}: og:url does not match canonical")
        for block in parser.jsonld:
            try:
                obj = json.loads(block)
                stack = [obj]
                while stack:
                    item = stack.pop()
                    if isinstance(item, dict):
                        for k, v in item.items():
                            if k in ("url", "@id") and isinstance(v, str) and v.startswith(("http://", "https://")):
                                check_url_host(v, f"{rel} JSON-LD {k}", errors)
                            elif isinstance(v, (dict, list)): stack.append(v)
                    elif isinstance(item, list): stack.extend(item)
            except Exception as exc: errors.append(f"{rel}: invalid JSON-LD: {exc}")
    for kind, ref in parser.refs:
        target = local_path(ref, page, parser.root_base)
        if target is not None and not target.exists() and not is_template and "{{" not in ref and "${" not in ref:
            errors.append(f"{rel}: missing {kind} path {ref}")

# Scan all text files for stale Pages host references.
text_files = list(ROOT.rglob("*.html")) + list(ROOT.rglob("*.js")) + list(ROOT.rglob("*.css")) + [ROOT/"schema.json", ROOT/"sitemap.xml", ROOT/"robots.txt", ROOT/"CNAME"]
old_refs = []
for f in text_files:
    if f.is_file():
        txt = f.read_text(encoding="utf-8", errors="replace")
        if OLD_HOST.lower() in txt.lower(): old_refs.append(str(f.relative_to(ROOT)))
if old_refs: errors.append("Old GitHub Pages host remains in: " + ", ".join(old_refs))
counts["Old GitHub Pages references"] = 0 if not old_refs else len(old_refs)

# Validate CSS url() and @import paths, plus runtime image paths referenced by JavaScript.
asset_refs = set()
for css in ROOT.rglob("*.css"):
    if ".git" in css.parts or "node_modules" in css.parts: continue
    txt = css.read_text(encoding="utf-8", errors="replace")
    for value in re.findall(r"url\(\s*['\"]?([^'\")]+)", txt, re.I):
        asset_refs.add(("CSS asset", value.strip(), css))
    for value in re.findall(r"@import\s+(?:url\()?['\"]([^'\"]+)", txt, re.I):
        asset_refs.add(("CSS import", value.strip(), css))
for js in ROOT.rglob("*.js"):
    if ".git" in js.parts or "node_modules" in js.parts: continue
    txt = js.read_text(encoding="utf-8", errors="replace")
    for value in re.findall(r"""['"]((?:images|assets)/[^'"]+\.(?:webp|png|jpe?g|avif|svg|css|js))['"]""", txt, re.I):
        asset_refs.add(("JavaScript asset", value, js))
for kind, value, source in sorted(asset_refs, key=lambda x:(str(x[2]),x[1])):
    target = local_path(value, source)
    if target is not None and not target.exists():
        errors.append(f"{source.relative_to(ROOT)}: missing {kind} {value}")
counts["CSS/JavaScript asset paths"] = len(asset_refs)

# sitemap.xml
sitemap = ROOT / "sitemap.xml"
sitemap_count = 0
try:
    root = ET.parse(sitemap).getroot()
    for node in root.findall(".//{*}loc"):
        url = (node.text or "").strip()
        sitemap_count += 1
        check_url_host(url, "sitemap.xml", errors)
        path = urlsplit(url).path
        target = ROOT / path.lstrip("/")
        if path.endswith("/") or target.is_dir(): target = target / "index.html"
        if not target.is_file(): errors.append(f"sitemap.xml: URL target missing: {url}")
except Exception as exc: errors.append(f"sitemap.xml invalid/unreadable: {exc}")
counts["Sitemap URLs"] = sitemap_count
if sitemap_count == 0: errors.append("sitemap.xml contains no loc entries")

# robots.txt and CNAME
robots = ROOT / "robots.txt"
if not robots.is_file(): errors.append("robots.txt missing")
else:
    rt = robots.read_text(encoding="utf-8")
    matches = re.findall(r"(?im)^\s*Sitemap:\s*(\S+)", rt)
    if len(matches) != 1 or matches[0].rstrip("/") != (DOMAIN + "sitemap.xml").rstrip("/"):
        errors.append(f"robots.txt sitemap directive incorrect: {matches}")
cname = ROOT / "CNAME"
if not cname.is_file() or cname.read_text(encoding="utf-8").strip().lower() != "alrayanpools.ae":
    errors.append("CNAME must contain exactly alrayanpools.ae")

# schema.json
schema = ROOT / "schema.json"
try:
    obj = json.loads(schema.read_text(encoding="utf-8"))
    stack = [obj]
    schema_urls = 0
    while stack:
        item = stack.pop()
        if isinstance(item, dict):
            for k,v in item.items():
                if k in ("url", "@id") and isinstance(v, str) and v.startswith(("http://","https://")):
                    schema_urls += 1; check_url_host(v, "schema.json " + k, errors)
                elif isinstance(v,(dict,list)): stack.append(v)
        elif isinstance(item,list): stack.extend(item)
    counts["schema.json URLs"] = schema_urls
except Exception as exc: errors.append(f"schema.json invalid/unreadable: {exc}")

print("PR #9 read-only site validation")
for k,v in counts.items(): print(f"{k}: {v}")
print(f"Errors: {len(errors)}")
for err in errors: print("FAIL: " + err)
if errors: sys.exit(1)
print("RESULT: PASS")
