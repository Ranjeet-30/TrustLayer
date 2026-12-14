"""Developer command. Review all changed and new public files before running."""
import json
from integrity import public_files, digest, INVENTORY

if input("Have you reviewed every file under apps/web for publication? Type REVIEWED: ") != "REVIEWED":
    raise SystemExit("Cancelled")
INVENTORY.write_text(json.dumps({k:digest(v) for k,v in public_files().items()},
                               indent=2, sort_keys=True)+"\n",encoding="utf-8")
