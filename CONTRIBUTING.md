# Contributing / Cómo colaborar

**ES.** ¡Gracias! Puedes aportar de cuatro formas: (1) arreglos y mejoras del motor, (2) mapas y capítulos nuevos,
(3) arte y música, (4) **tu propio juego/historia** basado en este motor (cuéntalo en un issue y lo enlazamos).

**EN.** Thanks! Four ways to help: engine fixes/features, new maps and chapters, art and music, or **your own game** built on this engine (open an issue and we will link it).

## Setup
```bash
git clone https://github.com/DoubleN96/madrid-leyendas-open && cd madrid-leyendas-open
npm install && npm run serve        # http://localhost:8080
npm test                            # must pass before every PR
bash tools/build-guion.sh           # after editing tools/guion-src/*.py
```
Read [docs/METODOLOGIA.md](docs/METODOLOGIA.md) (ES) or [docs/METHODOLOGY.md](docs/METHODOLOGY.md) (EN) first.

## Rules
1. **Everything must be fictional and safe.** No real people, no personal data, no private places/addresses, no real companies or
   brands as jokes, no keys/tokens/URLs of private services. PRs that include them are closed.
2. **No third-party IP**: no franchise characters, no copyrighted music, no art "in the style of" a named living artist.
3. Generated assets: say which tool and prompt made them (add the prompt to `tools/arte/`). Licence: CC BY 4.0 ([LICENSE-ASSETS.md](LICENSE-ASSETS.md)); code: MIT.
4. Story text: <=110 characters per line, <=3 lines per NPC (`tools/check-guion.py` enforces it). Spanish is the base language; translations welcome as separate files.
5. Keep modules small and the style of the file you touch (classic scripts, no bundler). Do not edit `site/guion.js` by hand: it is generated.
6. One topic per PR, with before/after screenshots for visual changes (`node tests/readme-shots.mjs`).

## Checklist for PRs
- [ ] `npm test` passes  - [ ] `bash tools/build-guion.sh` passes  - [ ] screenshots attached  - [ ] no personal data (run `grep -rniE "@|https?://|\+34" your-changes`)
