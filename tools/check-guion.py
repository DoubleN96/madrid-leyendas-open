#!/usr/bin/env python3
"""Comprueba docs/guion-v2.json contra las reglas de design/investigacion-jrpg.md.
Uso: python3 tools/check-guion.py [docs/guion-v2.json]  → sale con 1 si algo falla."""
import json, re, sys

path = sys.argv[1] if len(sys.argv) > 1 else "docs/guion-v2.json"
d = json.load(open(path))
R = d["writingRules"]
errs = []
# términos de terceros prohibidos: solo sus SHA-256 (tests/banned.sha256), para no escribirlos en el repo
import hashlib, unicodedata, pathlib
_BH = set(pathlib.Path(__file__).resolve().parent.parent.joinpath("tests", "banned.sha256").read_text().split())
class _Banned:
    def search(self, t):
        w = re.findall(r"[a-z0-9]+", "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn"))
        h = lambda s: hashlib.sha256(s.encode()).hexdigest() in _BH
        for i, x in enumerate(w):
            for c in [x] + ([w[i-1] + " " + x, w[i-1] + x] if i else []):
                if h(c): return re.match(".*", c)
        return None
BANNED = _Banned()
MAIN_TOWNS = ["tetuan", "chamberi", "lavapies", "penafria", "sol", "salamanca", "torrevieja", "bali"]
NEED = {"hint_dungeon": 2, "hint_next": 1, "lore": 1, "shop": 1, "farmacia": 1, "melancholy": 1, "joke": 1}

def text_lines():
    for k, n in d["npcs"].items():
        for f in ("lines", "after"):
            for t in n.get(f, []): yield f"npc {k}.{f}", t
    for k, s in d["scenes"].items():
        for l in s["lines"]: yield f"scene {k}", l["text"]
    for z, hs in d["partyChat"].items():
        for h, v in hs.items():
            for f in ("before", "after"):
                if v[f]: yield f"chat {z}.{h}.{f}", v[f]

for where, t in text_lines():
    if len(t) > R["maxLineChars"]: errs.append(f"{where}: {len(t)} > {R['maxLineChars']} caracteres")
    if BANNED.search(t): errs.append(f"{where}: término excluido «{BANNED.search(t).group()}»")
for k, n in d["npcs"].items():
    if len(n.get("lines", [])) > R["maxLinesPerNpc"]: errs.append(f"npc {k}: más de {R['maxLinesPerNpc']} líneas")
    if n["zone"] != "*" and n["zone"] not in d["zones"]: errs.append(f"npc {k}: zona desconocida {n['zone']}")
    if "quest" in n and n["quest"] not in d["quests"]: errs.append(f"npc {k}: misión desconocida")
    if "boss" in n and n["boss"] not in d["bosses"]: errs.append(f"npc {k}: jefe desconocido")
for z in MAIN_TOWNS:
    roles = [n.get("role") for n in d["npcs"].values() if n["zone"] == z]
    for r, c in NEED.items():
        if roles.count(r) < c: errs.append(f"pueblo {z}: faltan NPC con papel {r} ({roles.count(r)}/{c})")
for b, v in d["bosses"].items():
    if v["zone"] not in d["zones"]: errs.append(f"jefe {b}: zona desconocida")
    for ki in v["onWin"].get("keyItems", []):
        if ki not in d["keyItems"]: errs.append(f"jefe {b}: objeto clave desconocido {ki}")

print("\n".join(errs) or f"OK · {len(d['npcs'])} NPC, {len(d['quests'])} misiones, {len(d['bosses'])} jefes")
sys.exit(1 if errs else 0)
