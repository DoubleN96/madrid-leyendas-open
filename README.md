<div align="center">

# 🏙️ MADRID LEYENDAS · Las Baldosas del Kilómetro Cero

**Un RPG por turnos 2.5D con un Madrid castizo y fantástico, hecho entero con IA, y la metodología para que hagas el tuyo.**
**A Madrid-flavoured 2.5D turn-based RPG built entirely with AI agents, plus the method to make your own.**

[▶ **Jugar / Play**](https://doublen96.github.io/madrid-leyendas-open/) · [Metodología](docs/METODOLOGIA.md) · [Methodology (EN)](docs/METHODOLOGY.md) · [Cómo colaborar](CONTRIBUTING.md)

![Título](docs/img/01-title.jpg)

</div>

---

## 🇪🇸 Qué es

**Madrid Leyendas** es un RPG por turnos en el que un buscavidas de Tetuán, su compañero de piso (que solo contesta «Visto.») y una
pandilla de amigos recuperan las **seis Baldosas del Kilómetro Cero** antes de que el **Día Uno** (el recibo eterno) se lo cobre todo.
Diez capítulos, 27 zonas (Tetuán, Chamberí, Lavapiés, Sol, el Palacio, Salamanca, Torrevieja, Bali, la Torre del Calendario…),
17 jefes con mecánicas propias, 156 personajes, 24 misiones, 9 elementos con su tabla de debilidades (¡CAÑA vence a HUMO!)
y 28 pistas de música.

Se juega **en el navegador**, con teclado o táctil, sin instalar nada. La historia de esta edición es **100 % ficticia**.

| | |
|---|---|
| ![Intro](docs/img/02-intro.jpg) | ![Casa](docs/img/03-home.jpg) |
| ![Tetuán](docs/img/04-tetuan.jpg) | ![Cloacas](docs/img/05-cloacas.jpg) |
| ![Combate jefe](docs/img/20-boss-rata-reina.jpg) | ![Combate final](docs/img/24-boss-final.jpg) |

<details><summary>Más capturas / more screenshots</summary>

![Chamberí](docs/img/06-chamberi.jpg) ![Lavapiés](docs/img/07-lavapies.jpg) ![Sol](docs/img/08-sol.jpg) ![Palacio](docs/img/09-palacio.jpg)
![Torrevieja](docs/img/10-torrevieja.jpg) ![Bali](docs/img/11-bali.jpg) ![Arrecife](docs/img/12-arrecife.jpg) ![Torre](docs/img/13-torre.jpg)
![Verbena](docs/img/14-verbena.jpg) ![Vecino](docs/img/21-boss-vecino.jpg) ![General](docs/img/22-boss-general.jpg) ![Almirante](docs/img/23-boss-almirante.jpg)

</details>

### ✨ Lo que hay dentro

- **Vista 2.5D** (sprites pixel-art sobre diorama 3D con three.js: luces, niebla, bloom, AO) y escena 2D con Phaser 3.
- **Combate por turnos** con héroes de clase propia, hechizos, habilidades, estados, tabla de elementos y **jefes con mecánicas** (curan si no los tocas, anuncian sus golpes con dos turnos, cambian de clima…).
- **Historia como datos**: un JSON (generado desde Python) con capítulos, condiciones, banderas, misiones, vehículos y escenas. Cambias el JSON, cambias el juego.
- **Todo generado con IA y reproducible**: guion, código, sprites, fondos y música salen de prompts versionados en el repo.
- **Tests headless** que juegan de verdad con el teclado y un simulador de equilibrio.

## 🧪 La metodología (lo importante)

> Claude Code → motor, combates, mapas y tests · Codex CLI → imágenes · Gemini CLI → música · tú → dirección.

```
prompt ─► asset bruto ─► script de posproceso ─► site/ ─► tests/validate ─► capturas ─► corriges el prompt ─► ⟲
```

Lee [**docs/METODOLOGIA.md**](docs/METODOLOGIA.md): cómo conectar cada CLI, el formato de cada asset, cómo escribir tu guion
(`tools/guion-src/`), cómo diseñar mapas (`site/maps.js`), cómo crear personajes (hoja de sprites o recoloreado) y cómo
publicarlo en una tarde.

### 💥 Efectos de combate con pixelfx

Los golpes, críticos, estados, curaciones y muertes se pintan **en vivo** con [pixelfx](https://github.com/patch-gg/pixelfx)
(MIT, de Patch, con el método de Hugo Duprez / Sprite Fusion): cada efecto es código, se recolorea con la paleta de su
tipo (`TYPE_COLOR`) y se dibuja en un único fotograma del escenario a píxel 1:1. Cada tipo tiene el suyo (HUMO → columna
de fuego, RED → rayo, TÓXICO → ácido…), y al morir el bicho se desintegra con sus propios píxeles.

- `site/pfx.js`: la tabla tipo ↔ efecto y el bucle de dibujado; `site/vendor/pixelfx/`: solo los efectos usados.
- `site/vfx.js`: partículas cuadradas, destello blanco y `VFX.fx(escena, CLAVE, sprite)` para lanzarlos desde el combate.
- Preajustes gráficos: Alto 30 fps y 8 efectos a la vez, Medio 21/5, Bajo/Clásico 12/3.

### 🎨 Cómo crear tu propio efecto con la skill

En `.claude/skills/pixelfx/` va la skill de Claude Code. Pídele algo como «un golpe de hielo para el tipo X» y sigue la
vuelta **borrador → render → mirar → corregir**: clona pixelfx al lado, renderiza la hoja de contactos con la paleta de
tu tipo, añade una fila a `FX` en `site/pfx.js`, ejecuta `node tools/vendor-pixelfx.mjs ../pixelfx` y compruébalo con
`node tests/vfx-shots.mjs shots-vfx bajo`. Paso a paso en [**docs/METODO-VFX.md**](docs/METODO-VFX.md); licencias en
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## 🚀 Empezar

```bash
git clone https://github.com/DoubleN96/madrid-leyendas-open && cd madrid-leyendas-open
npm install
npm run serve          # http://localhost:8080  (flechas/WASD, Z/Espacio = A, X = B, M = menú)
npm test               # validación + reglas + guardado + equilibrio
bash tools/build-guion.sh   # tras editar tools/guion-src/*.py
```

Sin nube ni cuentas: la partida se guarda en el navegador (`localStorage`).

## 🤝 Colabora y abre tu propia historia

Haz un fork, cambia héroes, zonas y mapas, y cuéntanos tu juego con la plantilla **«Mi juego»** en *Issues*: lo enlazamos aquí.
Reglas: reparto ficticio, sin datos personales, sin marcas ni IP de terceros ([CONTRIBUTING.md](CONTRIBUTING.md)).

---

## 🇬🇧 What is it

**Madrid Leyendas** is a turn-based 2.5D RPG set in a fantastical, tongue-in-cheek Madrid: a hustler from Tetuán, his
one-word flatmate and a crew of friends recover the **six Tiles of Kilometre Zero** before **Day One** (the eternal invoice)
collects everything. Ten chapters, 27 zones, 17 bosses with unique mechanics, 156 characters, 24 quests, a 9-element weakness
chart and 28 music tracks. It plays **in the browser** (keyboard or touch). Every character and plot in this edition is **fictional**.

**Built with a three-AI pipeline:** Claude Code (engine, battles, maps, tests), Codex CLI (image generation), Gemini CLI
(music), and a human director. The repo ships the prompts, the post-processing scripts, the story-as-data pipeline and the
headless tests, so you can make **your own game**: see [docs/METHODOLOGY.md](docs/METHODOLOGY.md).

```bash
git clone https://github.com/DoubleN96/madrid-leyendas-open && cd madrid-leyendas-open
npm install && npm run serve   # open http://localhost:8080
```

## 📁 Layout

| Path | What |
|---|---|
| `site/` | the game (static: HTML + classic JS, Phaser 3 + three.js vendored) |
| `tools/guion-src/` | the story as Python → `docs/guion-v2.json` → `site/guion.js` |
| `tools/arte/`, `tools/ai2sheet.py` | image / music prompts and post-processing |
| `tests/` | headless tests (Playwright) and the balance simulator |
| `docs/` | architecture, data schema, asset formats, music table, methodology |

## 📜 Licences

Code: **MIT** ([LICENSE](LICENSE)). Original images, music and text: **CC BY 4.0** ([LICENSE-ASSETS.md](LICENSE-ASSETS.md)); the
art and music are AI-generated, see the notes there. Phaser, three.js, pixelfx (MIT, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)), Kenney and Poly Haven (CC0), Pixelify Sans (OFL): see
[site/CREDITOS.txt](site/CREDITOS.txt).
