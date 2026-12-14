"""Optional recovery of licensed media from pinned Hugging Face records."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

from research.training.fit_pilot import DATA, read_data

SOURCES = {
    "faces": "shravya11/human-faces-dataset/resolve/7da26143df54a2ef5544bb67376061942eb0b04d",
    "guard": "Sowaiba01/Deepfake/resolve/d8b189507fc026b3e0c794a06c318cb13d0c8743",
    "chrono": "safeaipnw/Chrono-TriClass-100k/resolve/193b7ebc7704c42fe7b9e8d2a33770b1f9cdd085",
    "tamperflow": "kriyam-ai/kriyam-tamperflow/resolve/281155b75f62ea0db538dcff38d06109be58e912",
}
CACHE = DATA.parent / 'private_media'


def fetch(row):
    digest = row['sha256']
    suffix = Path(row['path']).suffix.lower()
    if (len(digest) != 64 or any(c not in '0123456789abcdef' for c in digest)
            or suffix not in {'.mp4', '.jpg', '.jpeg', '.png'}
            or '..' in row['path'] or row['path'].startswith('/')):
        raise ValueError("Unexpected media reference")
    dest = CACHE / (digest + suffix)
    if dest.exists() and sha256(dest.read_bytes()).hexdigest() == digest:
        return dest
    url = 'https://huggingface.co/datasets/' + SOURCES[row['source']] + '/' + quote(row['path'])
    tmp = dest.with_suffix('.partial')
    try:
        with urlopen(url, timeout=120) as response, tmp.open('wb') as writer:
            if not response.geturl().startswith('https://'):
                raise ValueError('Unexpected transport')
            while chunk := response.read(256 * 1024):
                if writer.tell() + len(chunk) > 100_000_000:
                    raise ValueError('Oversized response')
                writer.write(chunk)
        if sha256(tmp.read_bytes()).hexdigest() != digest:
            raise ValueError("Content changed for " + row['path'])
        tmp.replace(dest)
    finally:
        tmp.unlink(missing_ok=True)
    return dest


def rebuild(kind, limit, recompute):
    path = DATA / (kind + '.jsonl')
    read_data(path, kind)
    rows = [json.loads(s) for s in path.read_text().splitlines()][:limit]
    CACHE.mkdir(exist_ok=True, parents=True)
    if recompute:
        from research.training.encode import encode
        from scripts.integrity import MODEL, verify
        from packages.detector.inference.runtime import Detector
        verify()
        detector = Detector(MODEL) if kind != 'document' else None
    with ThreadPoolExecutor(3) as workers:
        for i, (row, dest) in enumerate(zip(rows, workers.map(fetch, rows)), 1):
            if recompute:
                row['x'] = encode(dest, kind, detector).tolist()
            if i % 25 == 0:
                print(i, 'verified', flush=True)
    print('Verified source files', len(rows))
    if recompute:
        output = DATA.parent / 'recomputed'
        output.mkdir(exist_ok=True)
        target = output / path.name
        target.write_text(''.join(json.dumps(r)+'\n' for r in rows), newline='\n')
        print('Recomputed features in', target)


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('kind', choices=['image','document','video'])
    p.add_argument('--limit', type=int)
    p.add_argument('--recompute', action='store_true')
    args = p.parse_args()
    if args.limit is not None and args.limit < 1:
        p.error('Limit must be positive')
    rebuild(args.kind, args.limit, args.recompute)
