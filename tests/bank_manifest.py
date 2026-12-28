"""Staff-only review digest. Never emit raw fixtures, hints or solutions."""

from pathlib import Path
import json, sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
from bank_digest import manifest

if __name__ == "__main__":
    path = ROOT / "tests" / "bank-v1.json"
    if sys.argv[1:] == ["--create"]:
        with path.open("x") as out:
            json.dump(manifest(), out, indent=2, sort_keys=True)
    if manifest() != json.loads(path.read_text()):
        raise SystemExit(
            "Bank revision changed. Review affected tasks and version them before release."
        )
    print("Verified 80 task manifests")
