"""Compare local public assets against the trusted release inventory."""
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "apps" / "web"
MODEL = ROOT / "packages/detector/models/onnx"
INVENTORY = ROOT / "scripts" / "public-files.json"

def public_files():
    return {p.relative_to(WEB).as_posix(): p for p in WEB.rglob("*")
            if p.is_file() and not p.name.startswith(".")}

def digest(path):
    result = sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            result.update(chunk)
    return result.hexdigest()

def verify():
    expected = json.loads(INVENTORY.read_text(encoding="utf-8"))
    files = public_files()
    for name, checksum in expected.items():
        path = files.get(name)
        if not path or not path.resolve().is_relative_to(WEB) or digest(path) != checksum:
            raise SystemExit(f"Missing or changed asset: {name}. Restore it from a trusted copy.")
    checksum = sha256()
    for i in range(6):
        checksum.update((MODEL / f"model-{i:02d}").read_bytes())
    if checksum.hexdigest() != (WEB/"models/SHA256.txt").read_text().strip():
        raise SystemExit("Backend model checksum mismatch")
    return frozenset(expected)

if __name__ == "__main__":
    print(f"Verified {len(verify())} public files.")
