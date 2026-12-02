#!/usr/bin/env bash
# Story pipeline: python sources -> docs/guion-v2.json -> site/guion.js. Run from the repo root.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=docs/guion-v2.json
python3 tools/guion-src/build_guion.py "$OUT"      # heroes, skills, zones, chapters, quests, bosses, base NPCs, scenes
python3 tools/guion-src/extras.py "$OUT"           # filler NPCs per zone (hints, jokes, shops, pharmacies)
python3 tools/guion-src/capitulos.py "$OUT"        # chapters 3-9, epilogue, boss mechanics, shops
python3 tools/check-guion.py "$OUT"                # writing rules (<=110 chars/line, <=3 lines/NPC, banned words...)
node tools/guion2js.mjs                            # -> site/guion.js (what the browser loads)
