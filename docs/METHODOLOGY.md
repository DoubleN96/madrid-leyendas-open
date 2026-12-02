# Methodology: a whole game with three AIs and a human director

> Versión en español: [METODOLOGIA.md](METODOLOGIA.md) (more detailed, with all commands).

**One human decides what they want; three AI agents build it**, each doing what it does best, talking through data files
and small scripts.

| Role | Tool | Produces | Where |
|---|---|---|---|
| Engine, battles, maps, tests | **Claude Code** | JS, map data, rules, headless tests | `site/*.js`, `tests/` |
| Images (sprites, backdrops, textures, props) | **Codex CLI** (image generation) | raw PNG -> post-processing scripts | `tools/arte/`, `site/art/` |
| Music | **Gemini CLI** (+ Lyria / Flow Music) | looping instrumental tracks | `tools/arte/music_tracks.json`, `site/music/` |
| Direction and story | You | prompts, taste, decisions | `tools/guion-src/`, `docs/` |

The contract between agents is **data**: a sprite sheet is 512x192 with 8x3 frames of 64 px, a track is an `.ogg` named after
its id, the story is a JSON validated by `tools/check-guion.py`. See [ASSETS.md](ASSETS.md), [GUION-SCHEMA.md](GUION-SCHEMA.md),
[ARCHITECTURE.md](ARCHITECTURE.md).

## The loop

1. **Story** - edit `tools/guion-src/*.py`, run `bash tools/build-guion.sh` (writes `docs/guion-v2.json` and `site/guion.js`).
2. **Maps** - edit `site/maps.js` (text tiles + NPCs + warps + signs). Ask Claude Code for new maps and run `node tests/validate.mjs`.
3. **Images** - prompt template in `tools/arte/npc_prompt_template.txt` -> Codex CLI (`codex exec ... use your image generation tool ...`)
   -> `tools/ai2sheet.py` / `tools/arte/proc_*.py` -> `site/art/`. Quick variants without any model: `tools/arte/recolor_sheet.py`.
4. **Music** - prompts in `tools/arte/music_tracks.json` (ask Gemini CLI to extend them) -> generate WAVs with Lyria -> `audio-src/` ->
   `python3 tools/arte/build_music.py` -> map the track in `MUSIC_OF` (`site/game.js`).
5. **Engine** - Claude Code with the rule "read docs/ARCHITECTURE.md first"; every change ends with `npm test`.
   `node tests/route-capitulos.mjs` plays the whole story with real key presses.
6. **Look at it** - `node tests/readme-shots.mjs shots` takes the screenshots; fix what looks wrong; repeat.

## Make your own game in an afternoon

Fork -> change title/heroes/zones in `build_guion.py` and `rules.js` -> copy a map in `maps.js` -> 3-4 sprites + 1 backdrop
+ 5 tracks -> `bash tools/build-guion.sh && npm test && npm run serve` -> publish `site/` on GitHub Pages.

**Rule of the repo:** characters are fictional. If a character is inspired by someone real, change name, traits and anecdotes
until nobody can recognise them; never include personal data, real companies or third-party trademarks.
