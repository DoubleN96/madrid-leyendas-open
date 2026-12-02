#!/usr/bin/env python3
"""tools/asset-manifest.py — rewrites docs/ASSETS.md (engine-neutral asset list for the Godot port) from site/art and site/assets/tex. Run from the repo root."""
import os, glob
hum = sorted(os.path.basename(f)[4:-4] for f in glob.glob('site/art/hum_*.png'))
mon = sorted(os.path.basename(f)[4:-4] for f in glob.glob('site/art/mon_*.png'))
boss = [m[5:] for m in mon if m.startswith('boss_')]; mon = [m for m in mon if not m.startswith('boss_')]
bd = sorted(os.path.basename(f) for f in glob.glob('site/art/bd_*.jpg'))
tex = {d: sorted(os.listdir('site/assets/tex/' + d)) for d in sorted(os.listdir('site/assets/tex'))}
L = ["# Madrid Leyendas — asset manifest (engine-neutral)\n",
  "All paths are relative to `site/`. Every asset here is original (AI-generated from the prompts in `tools/arte/`, or code) or CC0; licences and sources are in `site/assets/CREDITS.md` and `site/CREDITOS.txt`. Regenerate with `python3 tools/asset-manifest.py`.\n",
  "## Character sheets — `art/hum_<id>.png`\n",
  "- 512×192 PNG, transparent, **64×64 frames, 8 columns × 3 rows**. Feet sit on the bottom rows of the frame (about 58 px figure height).",
  "- Rows: **0 front**, **1 back**, **2 side facing LEFT** (mirror for right).",
  "- Columns: **0 idle, 1 breath (1 px lower), 2–5 walk cycle, 6 action/wave, 7 hurt (white flash)**.",
  "- Dialogue portrait = front frame 0, crop x 8..56, y 0..48 (48×48), nearest-neighbour upscale.",
  f"- Heroes: nico, beni, leandro, vera, lola. All ids ({len(hum)}): " + ", ".join(hum) + "\n",
  "## Enemy and boss battle sheets — `art/mon_<id>.png`\n",
  "- 768×288 PNG, transparent, **96×96 frames, 8 columns × 3 rows** (rows identical; battle uses the front-facing poses).",
  "- Columns: **0 idle, 1 breath, 2–5 idle repeats, 6 attack (lunge toward the camera), 7 hurt (flash)**. The web game cycles frames 16/17 for idle, 22 attack, 23 hurt.",
  f"- Species ({len(mon)}): " + ", ".join(mon),
  f"- Human bosses in person — `art/mon_boss_<cast>.png` ({len(boss)}): " + ", ".join(boss) + "\n",
  "## Battle backdrops — `art/bd_<zone>.jpg`\n", "- " + ", ".join(bd) + "\n",
  "## Textures — `assets/tex/<set>/`\n"] + [f"- `{d}/`: " + ", ".join(fs) for d, fs in tex.items()] + ["""
Notes per set:
- PBR sets (`asphalt, grass, parquet, plaster_warm, sidewalk, tiles_marble, wall_interior, sand`) are Poly Haven CC0: `diff` (sRGB), `nor` (OpenGL normal), `rough`.
- `palace/`: `wall.jpg` (one copy per wall height, tiles horizontally), `curtain.jpg` (tiles horizontally, one copy ≈ 2 m), `carpet.jpg` (field, mirrored repeat), `border.jpg` (carpet border strip, outer gold edge at the TOP), `medallion.jpg` (round, clip to a circle), `window.jpg` (sky behind an arched window), and transparent sprites `lion.png`, `throne.png`, `tapestry.png`, `pot.png` (vertical billboards, bottom = ground).
- `temple/`: `wall.jpg`, sprites `monkey.png`, `gate.png` (candi bentar). `sewer/wall.jpg`. `region/`: `bali_facade`, `bali_thatch` (roof), `medi_facade` (Torrevieja), `castile_facade` (Peñafría, carretera); facades tile horizontally, one copy ≈ 2 storeys high.

## 3D props

The diorama props are built procedurally in `site/hd2d.js` (boxes/cylinders with vertex colours). Region landmarks are exported as GLB to `assets-export/glb/<map>_<prop>.glb` (repo root, not shipped in site/): vertex colours, origin at the base centre, 1 unit = 1 tile, built by `node tests/export-glb.mjs assets-export/glb <maps…>`. Kenney CC0 glTF props are in `site/assets/kenney/`. For other procedural props (throne-room columns, braziers, dais…) ask throne-loop.
"""]
glb = sorted(os.listdir('assets-export/glb')) if os.path.isdir('assets-export/glb') else []
L.append('GLB files (' + str(len(glb)) + '): ' + ', '.join(glb) + '\n')
open('docs/ASSETS.md', 'w').write('\n'.join(L))
print('docs/ASSETS.md:', len(hum), 'characters,', len(mon), 'species,', len(boss), 'human bosses')
