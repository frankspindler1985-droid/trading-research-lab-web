"""Package the public dashboard shell for GitHub Pages and the Android updater."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
# This release was distributed as version 29. Count subsequent dashboard changes,
# independently of the 15-minute feed schedule. Checkout must include its history.
V29 = '5a65ee4ea3ff781152dda5002a137e6c9aebcf22'
FILES = ('index.html', 'exchange-import.js', 'ledger-import.js', 'bingx-live.js',
         'performance-home.js', 'manifest.webmanifest')


def build(destination):
    subprocess.run(['git', 'merge-base', '--is-ancestor', V29, 'HEAD'], cwd=ROOT, check=True)
    count = subprocess.check_output(['git', 'rev-list', '--first-parent', '--count',
                                     V29+'..HEAD', '--', *FILES], cwd=ROOT, text=True)
    version = 29 + int(count)
    if version > 100000:
        raise ValueError('Version exceeds the Android update limit')
    destination.mkdir()
    hashes = {}
    for name in FILES:
        data = (ROOT/name).read_bytes()
        if len(data) > 2_000_000:
            raise ValueError(f'{name} exceeds the Android size limit')
        (destination/name).write_bytes(data)
        hashes[name] = hashlib.sha256(data).hexdigest()
    # A new editorial brief is independent of the installed app version.
    brief = (ROOT / 'market_briefing.json').read_bytes()
    if len(brief) > 16000:
        raise ValueError('Daily briefing payload too large')
    decoded = json.loads(brief)
    if not isinstance(decoded.get('items'), list) or not 1 <= len(decoded['items']) <= 4:
        raise ValueError('Daily briefing requires one to four items')
    extra = decoded.get('extra_items', [])
    if not isinstance(extra, list) or len(extra) > 2:
        raise ValueError('Daily briefing allows at most two additional items')
    (destination / 'market_briefing.json').write_bytes(brief)
    shutil.copyfile(ROOT/'sw.js', destination/'sw.js')
    (destination/'manifest.json').write_text(json.dumps({'version': version, 'files': hashes}, indent=2)+'\n')
    (destination/'.nojekyll').touch()
    print(f'Dashboard v{version}, {len(hashes)} verified files')


if __name__ == '__main__':
    build(Path(sys.argv[1]))
