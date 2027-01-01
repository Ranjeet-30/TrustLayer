"""Compare local public assets against the trusted release inventory."""
from hashlib import sha256
import json
import re
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "apps" / "web"
MODEL = ROOT / "packages/detector/models/onnx"
INVENTORY = ROOT / "scripts" / "public-files.json"

PRIVATE_NAME = re.compile(
    r"\.env(?:\..*)?|\.envrc|\.npmrc|\.netrc|private|secrets|"
    r".*\.(?:key|pem|p12|pfx|jks|keystore)|(?:credentials|service-account).*\.json",
    re.I,
)
CLIENT_SECRET = re.compile(
    r"\b(?:VITE_|NEXT_PUBLIC_|REACT_APP_)[A-Z0-9_]*(?:SECRET|API_?KEY|PRIVATE_KEY|DATABASE_URL|PASSWORD|TOKEN)\b"
    r"|-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----"
    r"|(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?)://[^\s/]+:[^\s/]+@"
    r"""|\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|password)["']?\s*[:=]\s*["'][^"'\s]{8,}["']""",
    re.I,
)


def frontend_paths(folder):
    yield folder
    for base, dirs, files in os.walk(folder):
        dirs[:] = [name for name in dirs if name != "node_modules"]
        for name in dirs + files:
            yield Path(base) / name


def check_frontend(folder):
    for path in frontend_paths(folder):
        relative = path.relative_to(folder)
        if path.is_symlink() or (PRIVATE_NAME.fullmatch(path.name)
                and not (folder.name == "web-react" and relative.as_posix() == ".env.example")):
            raise SystemExit(f"Private file or link in frontend: {relative}")
        if path.suffix.lower() in {".js", ".jsx", ".ts", ".tsx", ".mjs", ".html",
                                  ".json", ".css", ".map", ".example"} and path.is_file():
            if CLIENT_SECRET.search(path.read_text(encoding="utf-8", errors="replace")):
                raise SystemExit(f"Possible credential in frontend: {relative}")


def public_files():
    check_frontend(WEB)
    return {p.relative_to(WEB).as_posix(): p for p in frontend_paths(WEB)
            if p.is_file() and not any(part.startswith(".") or part == "node_modules"
                                       for part in p.relative_to(WEB).parts)}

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
