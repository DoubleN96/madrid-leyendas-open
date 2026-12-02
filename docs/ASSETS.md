# Madrid Leyendas — asset manifest (engine-neutral)

All paths are relative to `site/`. Every asset here is original (AI-generated from the prompts in `tools/arte/`, or code) or CC0; licences and sources are in `site/assets/CREDITS.md` and `site/CREDITOS.txt`. Regenerate with `python3 tools/asset-manifest.py`.

## Character sheets — `art/hum_<id>.png`

- 512×192 PNG, transparent, **64×64 frames, 8 columns × 3 rows**. Feet sit on the bottom rows of the frame (about 58 px figure height).
- Rows: **0 front**, **1 back**, **2 side facing LEFT** (mirror for right).
- Columns: **0 idle, 1 breath (1 px lower), 2–5 walk cycle, 6 action/wave, 7 hurt (white flash)**.
- Dialogue portrait = front frame 0, crop x 8..56, y 0..48 (48×48), nearest-neighbour upscale.
- Heroes: nico, beni, leandro, vera, lola. All ids (60): abuela, abuelo, alba, ariel, artista, becario, beni, bruno, camarero, camionero, casero, chaval, cipriano, comandante, crupier, cuco, decreto, dependienta, elias, estudiante, farmaceutica, fermin, gael, guia, hipster, hugo, ivo, julian, jun, leandro, lola, madre, mauro, mei, musico, nico, octavio, oficinista, opositor, patriarca, pija, poeta, quiosquero, repartidor, revisor, rodolfo, rufo, runner, saul, skater, soraya, tanis, teo, tio, trader, turista, ujier, vecina, vecino, vera

## Enemy and boss battle sheets — `art/mon_<id>.png`

- 768×288 PNG, transparent, **96×96 frames, 8 columns × 3 rows** (rows identical; battle uses the front-facing poses).
- Columns: **0 idle, 1 breath, 2–5 idle repeats, 6 attack (lunge toward the camera), 7 hurt (flash)**. The web game cycles frames 16/17 for idle, 22 attack, 23 hurt.
- Species (53): almirante, ardillacapa, ardillon, bolsin, bugcito, camionete, canita, charcazo, charquito, climatin, coronel_monzon, cuervo, dia_uno, doblete, duende, escamarron, excelator, excelin, excelor, fantasmin, farolafantasma, farolazo, farolin, farolon, gaviota, general_agenda, jarrazo, ladrillin, madronero, medusa, mimo, mimotirano, monedin, monedon, murallon, okupa, osazo, osito, palomazo, palomo, pantallazo, polilla, polillin, presupuesto, rata_reina, ratalcantarilla, ratilla, ratonbar, toxitarra, trailer, vapeador, vapin, vecino_silencio
- Human bosses in person — `art/mon_boss_<cast>.png` (0): 

## Battle backdrops — `art/bd_<zone>.jpg`

- bd_arrecife.jpg, bd_barco.jpg, bd_casa.jpg, bd_casino.jpg, bd_cloacas.jpg, bd_escuelas_sotano.jpg, bd_gym.jpg, bd_gym_alba.jpg, bd_gym_ariel.jpg, bd_gym_elias.jpg, bd_gym_julian.jpg, bd_gym_leandro.jpg, bd_gym_saul.jpg, bd_gym_soraya.jpg, bd_liga.jpg, bd_palacio.jpg, bd_retiro.jpg, bd_templo_monos.jpg, bd_tetuan.jpg, bd_torre.jpg, bd_torre_12.jpg, bd_trastero.jpg, bd_verbena.jpg

## Textures — `assets/tex/<set>/`

- `asphalt/`: diff.jpg, nor.jpg, rough.jpg
- `grass/`: diff.jpg, nor.jpg, rough.jpg
- `palace/`: border.jpg, carpet.jpg, curtain.jpg, lion.png, medallion.jpg, pot.png, tapestry.png, throne.png, wall.jpg, window.jpg
- `parquet/`: diff.jpg, nor.jpg, rough.jpg
- `plaster_warm/`: diff.jpg, nor.jpg, rough.jpg
- `props/`: barco_0.png, barco_1.png, barco_2.png, barco_3.png, casino_0.png, casino_1.png, casino_2.png, casino_3.png, gym_alba_0.png, gym_alba_1.png, gym_alba_2.png, gym_alba_3.png, gym_ariel_0.png, gym_ariel_1.png, gym_ariel_2.png, gym_ariel_3.png, gym_elias_0.png, gym_elias_1.png, gym_elias_2.png, gym_elias_3.png, gym_julian_0.png, gym_julian_1.png, gym_julian_2.png, gym_julian_3.png, gym_leandro_0.png, gym_leandro_1.png, gym_leandro_2.png, gym_leandro_3.png, gym_saul_0.png, gym_saul_1.png, gym_saul_2.png, gym_saul_3.png, gym_soraya_0.png, gym_soraya_1.png, gym_soraya_2.png, gym_soraya_3.png, liga_0.png, liga_1.png, liga_2.png, liga_3.png, torre_0.png, torre_1.png, torre_2.png, torre_3.png
- `region/`: bali_facade.jpg, bali_thatch.jpg, castile_facade.jpg, medi_facade.jpg
- `sand/`: diff.jpg, nor.jpg, rough.jpg
- `sewer/`: wall.jpg
- `sidewalk/`: diff.jpg, nor.jpg, rough.jpg
- `temple/`: gate.png, monkey.png, wall.jpg
- `tiles_marble/`: diff.jpg, nor.jpg, rough.jpg
- `wall_interior/`: diff.jpg, nor.jpg, rough.jpg
- `walls/`: arrecife.jpg, barco.jpg, casa.jpg, casino.jpg, escuelas.jpg, escuelas_sotano.jpg, gym_alba.jpg, gym_ariel.jpg, gym_elias.jpg, gym_julian.jpg, gym_leandro.jpg, gym_saul.jpg, gym_soraya.jpg, liga.jpg, torre.jpg, trastero.jpg, verbena.jpg

Notes per set:
- PBR sets (`asphalt, grass, parquet, plaster_warm, sidewalk, tiles_marble, wall_interior, sand`) are Poly Haven CC0: `diff` (sRGB), `nor` (OpenGL normal), `rough`.
- `palace/`: `wall.jpg` (one copy per wall height, tiles horizontally), `curtain.jpg` (tiles horizontally, one copy ≈ 2 m), `carpet.jpg` (field, mirrored repeat), `border.jpg` (carpet border strip, outer gold edge at the TOP), `medallion.jpg` (round, clip to a circle), `window.jpg` (sky behind an arched window), and transparent sprites `lion.png`, `throne.png`, `tapestry.png`, `pot.png` (vertical billboards, bottom = ground).
- `temple/`: `wall.jpg`, sprites `monkey.png`, `gate.png` (candi bentar). `sewer/wall.jpg`. `region/`: `bali_facade`, `bali_thatch` (roof), `medi_facade` (Torrevieja), `castile_facade` (Peñafría, carretera); facades tile horizontally, one copy ≈ 2 storeys high.

## 3D props

The diorama props are built procedurally in `site/hd2d.js` (boxes/cylinders with vertex colours). Region landmarks are exported as GLB to `assets-export/glb/<map>_<prop>.glb` (repo root, not shipped in site/): vertex colours, origin at the base centre, 1 unit = 1 tile, built by `node tests/export-glb.mjs assets-export/glb <maps…>`. Kenney CC0 glTF props are in `site/assets/kenney/`. For other procedural props (throne-room columns, braziers, dais…) ask throne-loop.

GLB files (0): 
