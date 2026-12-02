# Asset and content licence / Licencia de los assets y contenido

**EN.** Original game content in this repository (story text in `tools/guion-src/` and `docs/`, sprites and
backdrops in `site/art/`, textures and props generated for the game in `site/assets/tex/`, music in `site/music/`)
is released under **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/): use it, remix it, ship it in your own
game, just credit "Madrid Leyendas Open".

Important notes about AI-generated assets:

- The images and music were produced with generative AI tools (image models driven from the prompts in `tools/arte/*.json`;
  instrumental music from the prompts in `tools/arte/music_tracks.json`). Prompts only describe style, instruments and
  scenes: they name no artist, franchise, composer or song.
- In several jurisdictions purely AI-generated output may not be protected by copyright. We publish it under CC BY 4.0
  *to the extent any rights exist* and make no warranty. If you need guaranteed exclusivity for your own game, replace the
  assets with your own (the pipeline in `docs/METODOLOGIA.md` exists precisely for that).
- All characters, towns' inhabitants and plots in this open version are **fictional**. Madrid, Torrevieja and Bali landmarks are
  low-poly interpretative models of public places, with no logos or trademarks.

**ES.** El contenido original (texto de la historia, sprites, fondos, texturas generadas, música) se publica bajo
**CC BY 4.0**: úsalo, remézclalo y distribúyelo en tu juego citando «Madrid Leyendas Open». Las imágenes y la música se
generaron con IA; en algunas jurisdicciones lo generado solo por IA puede no tener derechos de autor, así que se ofrece
«tal cual» y sin garantía. Todos los personajes y tramas de esta versión abierta son **ficticios**.

## Third-party material (kept under its own licence)

| What | Where | Licence |
|---|---|---|
| Phaser 3.90 | `site/phaser.min.js` | MIT (Phaser Studio Inc.) |
| three.js r170 + addons | `site/vendor/three/` | MIT |
| Kenney kits and particles | `site/assets/kenney/`, `site/assets/vfx/` | CC0 |
| Poly Haven PBR textures | `site/assets/tex/` (several folders) | CC0 |
| Pixelify Sans font (loaded from Google Fonts) | `site/index.html` | SIL OFL 1.1 |

Details per file: `site/assets/CREDITS.md` and `site/CREDITOS.txt`.
