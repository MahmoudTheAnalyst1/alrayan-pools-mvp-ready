from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class MetadataParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title_parts = []
        self.in_title = False
        self.description = ''
        self.robots = ''
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'title':
            self.in_title = True
        elif tag == 'meta' and attrs.get('name', '').lower() == 'description':
            self.description = attrs.get('content', '').strip()
        elif tag == 'meta' and attrs.get('name', '').lower() == 'robots':
            self.robots = attrs.get('content', '').lower()
    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False
    def handle_data(self, data):
        if self.in_title:
            self.title_parts.append(data)
    @property
    def title(self):
        return ''.join(self.title_parts).strip()

pages = sorted(p for p in ROOT.rglob('*.html') if not any(x in p.parts for x in ('.git', 'templates', 'docs')))
errors = []
indexable = 0
for page in pages:
    parser = MetadataParser()
    parser.feed(page.read_text(encoding='utf-8'))
    if 'noindex' in parser.robots:
        continue
    indexable += 1
    rel = page.relative_to(ROOT).as_posix()
    if not parser.title:
        errors.append(f'{rel}: missing title')
    elif len(parser.title) > 60:
        errors.append(f'{rel}: title is {len(parser.title)} characters (max 60): {parser.title}')
    if not parser.description:
        errors.append(f'{rel}: missing meta description')
    elif len(parser.description) > 160:
        errors.append(f'{rel}: description is {len(parser.description)} characters (max 160)')

print(f'HTML files scanned: {len(pages)}')
print(f'Indexable pages checked: {indexable}')
if errors:
    print(f'Metadata length validation failed: {len(errors)} issue(s)')
    print('\n'.join(errors))
    raise SystemExit(1)
print('PASS: all indexable titles are <= 60 characters and descriptions are <= 160 characters.')