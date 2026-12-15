"""Offline consistency and first-load budget check. No external dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids, self.links, self.eager = set(), [], {path}
        source = path.read_text()
        assert source.count('Built with AI assistance; I reviewed, tested and can explain every change.') == 1, path
        assert 'ai-log' not in source, path
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            assert a['id'] not in self.ids, a
            self.ids.add(a['id'])
        for key in ('href', 'src', 'data-full'):
            if key in a:
                self.links.append(a[key])
        for entry in a.get('srcset', '').split(','):
            if entry.strip():
                self.links.append(entry.split()[0])
        if tag in ('script', 'img') and a.get('src') and a.get('loading') != 'lazy':
            self.eager.add(Path(a['src']))
        if tag == 'link' and a.get('rel') in ('stylesheet', 'icon', 'preload'):
            self.eager.add(Path(a['href']))

pages = {p: Page(p) for p in Path('.').glob('*.html')}
count = 0
for path, page in pages.items():
    for link in page.links:
        url = urlsplit(link)
        if url.scheme or url.netloc or url.path == 'cv.pdf':
            continue
        dest = Path(url.path.lstrip('/') or 'index.html') if url.path else path
        assert dest.is_file(), (path, link)
        if url.fragment:
            assert url.fragment in pages[dest].ids, (path, link)
        count += 1
home = pages[Path('index.html')].eager | {Path('assets/inter.woff2')}
size = sum(p.stat().st_size for p in home)
print(len(pages), 'pages,', count, 'local references,', size, 'initial homepage bytes excluding lazy assets and API responses')
assert size < 1000000
