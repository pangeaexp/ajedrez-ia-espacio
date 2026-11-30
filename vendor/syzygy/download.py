"""Rebuild the offline bundle. Network is used only by this maintenance script."""
import base64
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
from urllib.request import urlopen

BASE = 'https://tablebase.lichess.ovh/tables/standard/'
DEST = Path(__file__).resolve().parent

def download(item):
    name, url, size = item
    data = urlopen(url, timeout=60).read()
    if len(data) != size:
        raise ValueError(f'{name}: unexpected size')
    return name, data

if __name__ == '__main__':
    items = []
    for kind in ['wdl', 'dtz']:
        directory = BASE + '3-4-5-' + kind + '/'
        listing = urlopen(directory, timeout=30).read().decode()
        for line in listing.splitlines():
            match = re.search(r'>([KQRBNPv]+\.rtb[wz])<.*?\s(\d+)\s*$', line)
            if match and len(match[1].split('.')[0].replace('v', '')) <= 4:
                items.append((match[1], directory + match[1], int(match[2])))
    if len(items) != 70:
        raise ValueError('Expected 35 WDL and 35 DTZ files')
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        files = dict(pool.map(download, items))
    manifest = {name: {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
                for name, data in sorted(files.items())}
    manifest_path = DEST / 'manifest.json'
    if manifest_path.exists() and json.loads(manifest_path.read_text()) != manifest:
        raise ValueError('Downloaded tables differ from pinned manifest')
    manifest_path.write_text(json.dumps(manifest, indent=2) + '\n')
    (DEST / 'tables.json').write_text(json.dumps({name: base64.b64encode(data).decode()
                                                for name, data in sorted(files.items())}, separators=(',', ':')) + '\n')
    print(f'{len(files)} files, {sum(len(data) for data in files.values())} bytes')
