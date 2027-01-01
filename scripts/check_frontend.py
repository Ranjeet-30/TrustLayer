"""Check local frontend files without model weights or a Git checkout."""
from integrity import ROOT, WEB, check_frontend

if __name__ == "__main__":
    for folder in (WEB, ROOT / "apps/web-react"):
        if not folder.is_dir():
            raise SystemExit(f"Missing frontend: {folder.name}")
        check_frontend(folder)
    print("No matching private files or credential patterns found. Review changes manually too.")
