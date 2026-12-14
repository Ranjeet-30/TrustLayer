"""Run from any folder with Python 3. Checks resources, not detection accuracy."""
from pathlib import Path
from hashlib import sha256
import re

root = Path(__file__).resolve().parents[1] / "apps" / "web"
html = (root / 'index.html').read_text(encoding='utf-8')
for ref in re.findall(r'(?:src|href)="([^"#?]+)', html):
    if ':' not in ref and not (root / ref).is_file():
        raise SystemExit('Missing asset: ' + ref)
digest = sha256()
for i in range(6):
    digest.update((root.parents[1] / 'packages/detector/models/onnx' / f'model-{i:02d}').read_bytes())
if digest.hexdigest() != (root / 'models' / 'SHA256.txt').read_text().strip():
    raise SystemExit('Model checksum mismatch')
print('Page assets and all six model parts verified.')
