from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
import re
import json
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SKIP_TEXT = {"head", "script", "style", "noscript", "svg", "header", "footer", "nav", "aside"}

class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.main_depth = 0
        self.skip_depth = 0
        self.skip_stack = []
        self.in_title = False
        self.title_parts = []
        self.description = ""
        self.robots = ""
        self.h1 = 0
        self.h2 = 0
        self.internal_links = 0
        self.hrefs = set()
        self.missing_alt = 0
        self.faq_count = 0
        self.text_parts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "main":
            self.main_depth += 1
        if tag in SKIP_TEXT:
            self.skip_stack.append(tag)
            self.skip_depth += 1
        if tag == "title":
            self.in_title = True
        if tag == "meta" and attrs.get("name", "").lower() == "description":
            self.description = attrs.get("content", "").strip()
        if tag == "meta" and attrs.get("name", "").lower() == "robots":
            self.robots = attrs.get("content", "").lower()
        if tag == "h1":
            self.h1 += 1
        if tag == "h2":
            self.h2 += 1
        if tag == "details":
            self.faq_count += 1
        if tag == "img" and not attrs.get("alt", "").strip():
            self.missing_alt += 1
        if tag == "a":
            href = attrs.get("href", "").strip()
            if href:
                self.hrefs.add(href)
            parts = urlsplit(href)
            if href and not href.startswith("#") and parts.scheme not in {"http", "https", "mailto", "tel", "sms"} and not parts.netloc:
                self.internal_links += 1
            elif parts.scheme in {"http", "https"} and parts.netloc.lower() in {"alrayanpools.ae", "www.alrayanpools.ae"}:
                self.internal_links += 1

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "main" and self.main_depth:
            self.main_depth -= 1
        if tag in SKIP_TEXT and self.skip_stack:
            for index in range(len(self.skip_stack) - 1, -1, -1):
                if self.skip_stack[index] == tag:
                    self.skip_stack.pop(index)
                    self.skip_depth -= 1
                    break

    def handle_data(self, data):
        if self.in_title:
            self.title_parts.append(data)
        if self.main_depth > 0 and self.skip_depth == 0:
            self.text_parts.append(data)

    @property
    def title(self):
        return " ".join("".join(self.title_parts).split()).strip()

    @property
    def words(self):
        return len(re.findall(r"\w+", " ".join(self.text_parts), re.UNICODE))

pages = sorted(p for p in ROOT.rglob("*.html") if not any(x in p.parts for x in (".git", "templates", "docs")) and p.name != "404.html")
records = []
escaped_faq_separator_pages = []
for page in pages:
    parser = PageParser()
    source = page.read_text(encoding="utf-8")
    parser.feed(source)
    if re.search(r"</details>\s*\\n\s*<details", source, re.I):
        escaped_faq_separator_pages.append(page.relative_to(ROOT).as_posix())
    if "noindex" in parser.robots:
        continue
    records.append({
        "path": page.relative_to(ROOT).as_posix(),
        "words": parser.words,
        "h1": parser.h1,
        "h2": parser.h2,
        "links": parser.internal_links,
        "missing_alt": parser.missing_alt,
        "faqs": parser.faq_count,
        "title": parser.title,
        "description": parser.description,
        "hrefs": parser.hrefs,
    })

content_records = [r for r in records if r["path"] != "privacy.html"]
word_values = sorted(r["words"] for r in content_records)
link_values = sorted(r["links"] for r in records)
median_words = word_values[len(word_values) // 2] if word_values else 0
median_links = link_values[len(link_values) // 2] if link_values else 0

title_map = defaultdict(list)
description_map = defaultdict(list)
for record in records:
    if record["title"]:
        title_map[record["title"]].append(record["path"])
    if record["description"]:
        description_map[record["description"]].append(record["path"])

errors = []
english_services_path = ROOT / "en" / "pool-services-uae.html"
english_services = english_services_path.read_text(encoding="utf-8").lower()
for required_phrase in ("design and construction", "pool pumps", "filters", "supplying and installing"):
    if required_phrase not in english_services:
        errors.append(f"en/pool-services-uae.html: missing English service coverage phrase: {required_phrase}")
assessment_phrase = "the proposal should clarify the work included, materials, tests and exclusions before approval."
if english_services.count(assessment_phrase) != 1:
    errors.append("en/pool-services-uae.html: repeated or missing assessment-scope paragraph")
if escaped_faq_separator_pages:
    errors.append("literal escaped newline between visible FAQ entries: " + " | ".join(escaped_faq_separator_pages))

emirates = ["dubai", "abu-dhabi", "sharjah", "ajman", "ras-al-khaimah", "fujairah", "umm-al-quwain"]
services = [
    "equipment-installation", "equipment-supply", "filter-maintenance", "leak-detection",
    "pool-building", "pool-cleaning", "pool-construction", "pool-design", "pool-maintenance",
    "pool-renovation", "pool-repair", "pump-maintenance", "water-disinfection",
]
record_by_path = {record["path"]: record for record in records}
for emirate in emirates:
    hub_path = f"cities/{emirate}/index.html"
    hub = record_by_path.get(hub_path)
    if not hub:
        errors.append(f"{hub_path}: emirate hub is missing from the indexable page set")
        continue
    hub_targets = {urlsplit(href).path.lstrip("/") for href in hub["hrefs"]}
    missing_targets = [
        f"cities/{emirate}/{service}.html"
        for service in services
        if f"cities/{emirate}/{service}.html" not in hub_targets
    ]
    if missing_targets:
        errors.append(f"{hub_path}: missing links to service pages: " + " | ".join(missing_targets))

for r in records:
    if r["h1"] != 1:
        errors.append(f'{r["path"]}: expected 1 H1, found {r["h1"]}')
    if r["links"] < 8:
        errors.append(f'{r["path"]}: only {r["links"]} internal links (minimum 8)')
    if r["missing_alt"]:
        errors.append(f'{r["path"]}: {r["missing_alt"]} images missing alt text')
    if r["path"] != "privacy.html" and r["words"] < 300:
        errors.append(f'{r["path"]}: only {r["words"]} main-content words (minimum 300)')
    if r["path"] != "privacy.html" and r["h2"] < 2:
        errors.append(f'{r["path"]}: only {r["h2"]} H2 sections (minimum 2)')
    if re.fullmatch(r"cities/[^/]+/index\.html", r["path"]) and r["faqs"] < 3:
        errors.append(f'{r["path"]}: fewer than 3 visible FAQ entries')

duplicate_titles = {k:v for k,v in title_map.items() if len(v) > 1}
duplicate_descriptions = {k:v for k,v in description_map.items() if len(v) > 1}
for value, paths in duplicate_titles.items():
    errors.append("duplicate title: " + " | ".join(paths))
for value, paths in duplicate_descriptions.items():
    errors.append("duplicate meta description: " + " | ".join(paths))

print(f"Indexable HTML pages audited: {len(records)}")
print(f"Content pages (excluding privacy): {len(content_records)}")
print(f"Main-content words min/median/max: {word_values[0] if word_values else 0}/{median_words}/{word_values[-1] if word_values else 0}")
print(f"Internal links min/median/max: {link_values[0] if link_values else 0}/{median_links}/{link_values[-1] if link_values else 0}")
print(f"Pages with fewer than 300 words: {sum(r['words'] < 300 for r in content_records)}")
print(f"Pages with fewer than 8 internal links: {sum(r['links'] < 8 for r in records)}")
print(f"Missing image alt attributes: {sum(r['missing_alt'] for r in records)}")
print(f"Duplicate titles/descriptions: {len(duplicate_titles)}/{len(duplicate_descriptions)}")
print(f"Emirate hub service links checked: {len(emirates)} hubs x {len(services)} services")
print(f"Pages with literal escaped FAQ separators: {len(escaped_faq_separator_pages)}")
draft_indexable = []
for page in pages:
    source = page.read_text(encoding='utf-8')
    match = re.search(r"<script\b[^>]*id=['\"]page-content-meta['\"][^>]*>(.*?)</script>", source, re.I | re.S)
    if not match:
        continue
    try:
        marker = json.loads(match.group(1)).get('status', '')
    except json.JSONDecodeError:
        continue
    if marker == 'draft_noindex_until_local_review':
        draft_indexable.append(page.relative_to(ROOT).as_posix())

print(f"Pages marked draft_noindex_until_local_review but currently indexable: {len(draft_indexable)}")
if draft_indexable:
    errors.append("Pages marked draft_noindex_until_local_review are currently indexable: " + " | ".join(draft_indexable))
if errors:
    print(f"Content quality checks failed: {len(errors)} issue(s)")
    print("\n".join(errors))
    raise SystemExit(1)
print("PASS: content depth, heading structure, internal links, image alt text and metadata uniqueness checks passed.")
