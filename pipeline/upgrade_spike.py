"""Turn the 20-root spike bundle (v1) into an app bundle v2 with rule tiers.

Stopgap until build.py runs on the dump: lets the app ship real Wiktionary
data now. Run from the repo root:  python3 pipeline/upgrade_spike.py | head -1
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pack  # noqa: E402
import quality  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
if "--force" not in sys.argv:
    sys.exit("This replaces the real data in public/data with the 20-root spike. Add --force if you mean it.")
src = json.loads((ROOT / "data/wiktionary-spike/bundle.json").read_text())
for w in src["words"]:
    if isinstance(w.get("ipa"), dict) and isinstance(w["ipa"]["value"], str):
        w["ipa"] = {"value": [{"value": w["ipa"]["value"]}], "from": w["ipa"]["from"]}
stats = quality.assign(src)
src["version"] = 2
print(dict(stats), pack.write(src, ROOT / "public/data"))
for r in src["roots"]:
    core = [i for i in r["family"] if next(w for w in src["words"] if w["id"] == i)["tier"] == "core"]
    print(f"{r['id']:7} score={r['score']:6} completeAt={r['completeAt']} core={core}")
