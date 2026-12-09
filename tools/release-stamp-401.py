#!/usr/bin/env python3
"""Read version.json as the release authority; stamp entry, worker and shell hashes.
Run --write after updating the version and changed module URLs, then --check.
Does not publish, change anatomy data, or rewrite the historical import graph.
"""
import argparse, hashlib, json, re, sys
from pathlib import Path

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--repo',type=Path,default=Path.cwd())
mode=parser.add_mutually_exclusive_group(required=True)
mode.add_argument('--check',action='store_true')
mode.add_argument('--write',action='store_true')
parser.add_argument('--allow-missing',action='store_true',help='Check a partial source archive only; not a release verification.')
a=parser.parse_args();root=a.repo.resolve()
MARK='// ANATOMIQ_STATIC_HASHES_401 — generated release bytes for verified reuse only.'
def read(name):return (root/name).read_text(encoding='utf-8')
def replace_one(s,pattern,replacement):
    t,n=re.subn(pattern,lambda m:replacement,s)
    if n!=1:raise ValueError(f'Expected one release anchor, got {n}: {pattern}')
    return t
try:
    version=json.loads(read('version.json'))['version']
    if not re.fullmatch(r'\d+\.\d+\.\d+',version):raise ValueError('Invalid version.json version')
    entry=f'./app.js?build={version}'
    app=read('app.js');worker=read('sw.js');html=read('index.html');inventory=read('offline-shell-280.js')
    shell,marker,tail=inventory.partition(MARK)
    if not marker:raise ValueError('Missing generated shell hash marker')
    paths=set(re.findall(r'''["']\./([^"'?#]*)(?:\?[^"']*)?["']''',shell))
    static=sorted(x for x in paths if re.search(r'\.(?:js|mjs|css|html|wasm)$',x) and x not in ('sw.js','offline-shell-280.js') and not x.startswith('models/'))
    for name in static:
        if not (root/name).resolve().is_relative_to(root):raise ValueError('Invalid shell path '+name)
    if a.write:
        if a.allow_missing:raise ValueError('--allow-missing is only for --check')
        missing=[x for x in static if not (root/x).is_file() and not x.startswith('vendor/')]
        if missing:raise ValueError('Missing local shell sources: '+', '.join(missing))
        app=replace_one(app,r"const APP_VERSION\s*=\s*'[^']+'",f"const APP_VERSION = '{version}'")
        worker=replace_one(worker,r"const VERSION\s*=\s*'[^']+'",f"const VERSION='anatomy-shell-{version}'")
        html=replace_one(html,r"await import\('\./app\.js[^']*'\)",f"await import('{entry}')")
        shell=replace_one(shell,r'"\./app\.js[^"\n]*"',json.dumps(entry))
        updates={'app.js':app,'sw.js':worker,'index.html':html}
        hashes={name:hashlib.sha256((updates[name].encode('utf-8') if name in updates else (root/name).read_bytes())).hexdigest() for name in static if (root/name).is_file()}
        updates['offline-shell-280.js']=shell+MARK+'\nself.ANATOMIQ_STATIC_HASHES_401 = Object.freeze('+json.dumps(hashes,indent=2)+');\n'
        for name,source in updates.items():
            if read(name)!=source:(root/name).write_text(source,encoding='utf-8')
        print(f'Stamped {version}; {len(hashes)} source hashes. Review git diff and run --check.')
    else:
        if re.findall(r"const APP_VERSION\s*=\s*'([^']+)'",app)!=[version]:raise ValueError('app.js version mismatch')
        if re.findall(r"const VERSION\s*=\s*'([^']+)'",worker)!=['anatomy-shell-'+version]:raise ValueError('worker version mismatch')
        if re.findall(r"await import\('(\./app\.js[^']*)'\)",html)!=[entry]:raise ValueError('HTML entry mismatch')
        if re.findall(r'"(\./app\.js[^"\n]*)"',shell)!=[entry]:raise ValueError('offline entry mismatch')
        hashes=json.loads(tail.strip().removeprefix('self.ANATOMIQ_STATIC_HASHES_401 = Object.freeze(').removesuffix(');'))
        if not isinstance(hashes,dict) or any(k not in static for k in hashes):raise ValueError('Unexpected hash manifest entry')
        missing=[];wrong=[]
        for name in static:
            f=root/name
            if not f.is_file():
                if not name.startswith('vendor/'):missing.append(name)
                continue
            # Vendor bytes were not supplied for Pass 401; later --write can include them.
            if name.startswith('vendor/') and name not in hashes:continue
            if hashes.get(name)!=hashlib.sha256(f.read_bytes()).hexdigest():wrong.append(name)
        if wrong or (missing and not a.allow_missing):raise ValueError('Hash mismatches: '+', '.join(wrong)+'; missing: '+', '.join(missing))
        print(f'PASS release {version}: {len(hashes)} recorded hashes, {len(missing)} missing source files'+(' (partial archive only)' if missing else ''))
except (OSError,ValueError,KeyError,TypeError) as e:
    print('ERROR:',e,file=sys.stderr);sys.exit(1)
