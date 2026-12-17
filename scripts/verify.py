"""Run after package.py, before publishing either distribution."""
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
from zipfile import ZipFile
import json
root=Path(__file__).resolve().parents[1]
web=root/'dist/site'
version=json.loads((root/'package.json').read_text())['version']
name='ghayl-pilot-'+version+'-source.zip'
data=(web/name).read_bytes()
assert (web/(name+'.sha256')).read_text().split()==[sha256(data).hexdigest(),name]
assert (root/'Ghayl-Pilot.html').read_bytes()==(web/'demo.html').read_bytes()
app=web/'Ghayl-Pilot.html'
assert app.read_bytes()==(web/'demo.html').read_bytes()
assert (web/(app.name+'.sha256')).read_text().split()==[sha256(app.read_bytes()).hexdigest(),app.name]
with ZipFile(web/name) as f:
    assert f.testzip() is None
    assert len(f.namelist()) == len(set(f.namelist()))
    for entry in f.namelist():
        assert entry.startswith('ghayl-pilot-'+version+'/')
        p=root/entry.split('/',1)[1]
        assert p.resolve().is_relative_to(root)
        assert p.read_bytes()==f.read(entry)
class Inspect(HTMLParser):
    def __init__(self):
        self.ids=set()
        self.links=[]
        super().__init__()
    def handle_starttag(self,tag,attrs):
        fields=dict(attrs)
        if 'id' in fields:
            assert fields['id'] not in self.ids
            self.ids.add(fields['id'])
        for k in ('href','src'):
            if k in fields:self.links.append(fields[k])
pages={}
for p in web.rglob('*.html'):
    parser=Inspect()
    parser.feed(p.read_text(encoding="utf-8"))
    pages[p.resolve()]=parser
for p,parser in pages.items():
    for href in parser.links:
        u=urlparse(href)
        if u.scheme:
            assert u.scheme in ('data','https')
            continue
        t=(p.parent/u.path).resolve() if u.path else p
        if t.is_dir(): t=t/'index.html'
        assert t.is_file() and t.is_relative_to(web.resolve()),(p,href)
        if u.fragment:assert u.fragment in pages[t].ids,(p,href)
for lang in ('ar','en'):
    p=web/('index.html' if lang=='ar' else 'index.en.html')
    assert {'case','start'}<=pages[p.resolve()].ids
    assert (web/'docs'/lang/'index.html').is_file()
    release='https://github.com/GhaylStack/ghayl-pilot/releases/tag/v'+version
    assert release in pages[p.resolve()].links
    assert release in pages[(web/'docs'/lang/'index.html').resolve()].links
    assert name in pages[p.resolve()].links
    assert 'Ghayl-Pilot.html' in pages[p.resolve()].links
    assert 'Ghayl-Pilot.html.sha256' in pages[p.resolve()].links
    assert 'demo.html?lang='+lang+'&mode=steps' in pages[p.resolve()].links
print('Verified release',version,sha256(data).hexdigest(),len(pages),'HTML files')
