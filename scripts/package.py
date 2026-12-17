"""Build the offline source snapshot and the separate public Pages directory."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import shutil
import subprocess
import json

root = Path(__file__).resolve().parents[1]
version = json.loads((root / 'package.json').read_text())['version']
prefix = 'ghayl-pilot-' + version
out = root / 'dist'
out.mkdir(exist_ok=True)
subprocess.run(['node', 'scripts/build-preview.mjs'], cwd=root, check=True)
source = out / (prefix + '-source.zip')
files = [p for p in root.iterdir() if p.is_file() and
         (p.suffix == '.md' or p.name in {'.gitattributes','.gitignore','package.json','Ghayl-Pilot.html','Start-Pilot.cmd'})]
for name in ['.github', 'src', 'web', 'test', 'docs', 'site', 'scripts', 'branding', 'stack']:
    files.extend(p for p in (root / name).rglob('*') if p.is_file() and
                 p.suffix.lower() in {'.md','.ps1','.mjs','.js','.html','.css','.py','.yml','.svg','.json','.tsx','.ts','.mts'})
for lang in ['ar', 'en']:
    for suffix in ['', '-mobile']:
        files.append(root/'branding'/'showcase'/('pilot-'+lang+suffix+'.png'))
with ZipFile(source,'w') as archive:
    for p in sorted(files, key=lambda item: item.relative_to(root).as_posix()):
        if p.is_symlink() or not p.resolve().is_relative_to(root):
            raise ValueError('Refusing a symlink outside the source tree')
        info = ZipInfo(prefix + '/' + p.relative_to(root).as_posix(),(2026,12,15,0,0,0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, p.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
checksum=out / (source.name+'.sha256')
checksum.write_bytes((sha256(source.read_bytes()).hexdigest()+'  '+source.name+'\n').encode('ascii'))
web = out / 'site'
web.mkdir(exist_ok=True)
for name in ['index.html','index.en.html','pilot.css','pilot.js','mark.svg','favicon.svg']:
    shutil.copyfile(root/'site'/name, web/name)
shutil.copytree(root/'site'/'docs', web/'docs', dirs_exist_ok=True)
for p in [source,checksum]:
    shutil.copyfile(p,web/p.name)
app = root/'Ghayl-Pilot.html'
shutil.copyfile(app,web/'demo.html')
shutil.copyfile(app,web/app.name)
(web/(app.name+'.sha256')).write_bytes((sha256(app.read_bytes()).hexdigest()+'  '+app.name+'\n').encode('ascii'))
(web/'.nojekyll').write_bytes(b'')
print(checksum.read_text().strip())
