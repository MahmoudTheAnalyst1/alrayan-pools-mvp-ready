from html import unescape
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DETAIL = re.compile(r'<details\\b[^>]*>\\s*<summary\\b[^>]*>(.*?)</summary>(.*?)</details>', re.I | re.S)
ANSWER = re.compile(r'<p\\b[^>]*>(.*?)</p>', re.I | re.S)
JSON_LD = re.compile(r'<script\\b[^>]*type=[\"\\']application/ld\\+json[\"\\'][^>]*>(.*?)</script>', re.I | re.S)

def clean(value):
    value = re.sub(r'<[^>]+>', ' ', value)
    return re.sub(r'\\s+', ' ', unescape(value)).strip()

def visible_faqs(source):
    result = []
    for question, body in DETAIL.findall(source):
        answer = ANSWER.search(body)
        if answer:
            result.append({'q': clean(question), 'a': clean(answer.group(1))})
    return result

def schema_faqs(source):
    result = []
    for raw in JSON_LD.findall(source):
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            continue
        graph = data.get('@graph', [data]) if isinstance(data, dict) else []
        for node in graph:
            types = node.get('@type', []) if isinstance(node, dict) else []
            if types == 'FAQPage' or (isinstance(types, list) and 'FAQPage' in types):
                for item in node.get('mainEntity', []):
                    answer = item.get('acceptedAnswer', {})
                    result.append({'q': clean(item.get('name', '')), 'a': clean(answer.get('text', ''))})
    return result

def is_indexable(source):
    match = re.search(r'<meta\\b[^>]*name=[\"\\']robots[\"\\'][^>]*content=[\"\\']([^\"\\']*)', source, re.I)
    if not match:
        match = re.search(r'<meta\\b[^>]*content=[\"\\']([^\"\\']*)[\"\\'][^>]*name=[\"\\']robots[\"\\']', source, re.I)
    return not (match and 'noindex' in match.group(1).lower())

errors = []
checked = 0
for page in sorted(ROOT.rglob('*.html')):
    if any(part in page.parts for part in ('.git', 'templates', 'docs')) or page.name == '404.html':
        continue
    source = page.read_text(encoding='utf-8')
    if not is_indexable(source):
        continue
    schema = schema_faqs(source)
    if not schema:
        continue
    visible = visible_faqs(source)
    checked += 1
    if visible != schema:
        rel = page.relative_to(ROOT).as_posix()
        errors.append(f'{rel}: visible FAQs ({len(visible)}) do not match FAQPage schema ({len(schema)})')

print(f'Indexable pages with FAQPage schema checked: {checked}')
if errors:
    print(f'FAQ schema consistency failed: {len(errors)} page(s)')
    print('\\n'.join(errors))
    raise SystemExit(1)
print('PASS: FAQPage questions and answers match visible page content.')