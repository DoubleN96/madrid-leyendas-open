# Metodología: un juego entero con tres IAs y un director humano

> English version: [METHODOLOGY.md](METHODOLOGY.md)

Madrid Leyendas se hizo así: **una persona decide qué quiere y tres agentes de IA lo construyen**, cada uno en lo que
mejor se le da, comunicándose a través de ficheros de datos y scripts pequeños (nada de magia, todo reproducible).

| Rol | Herramienta | Produce | Ficheros |
|---|---|---|---|
| Motor, combates, mapas, tests | **Claude Code** | JavaScript, datos de mapas, reglas, tests headless | `site/*.js`, `tests/` |
| Imágenes (sprites, fondos, texturas, props) | **Codex CLI** (generación de imagen) | PNG en bruto → scripts de posproceso | `tools/arte/`, `site/art/`, `site/assets/tex/` |
| Música | **Gemini CLI** (+ Lyria / Flow Music) | pistas instrumentales en bucle | `tools/arte/music_tracks.json`, `site/music/` |
| Dirección, guion, criterio | Tú | prompts, decisiones, «esto no me gusta» | `tools/guion-src/`, `docs/` |

La idea clave: **el contrato entre agentes son los datos**. Claude no necesita saber cómo se generó un sprite, solo que
`site/art/hum_<id>.png` mide 512×192 con 8×3 fotogramas de 64 px ([docs/ASSETS.md](ASSETS.md)). Codex no necesita saber qué
hace el motor con él. Gemini solo entrega `.ogg` con el nombre de la pista. Los tests lo comprueban todo.

---

## 0. Requisitos

- Node 20+ (tests, `guion2js`), Python 3.10+ con `numpy`, `Pillow` y `scipy` (posproceso de arte y música), `ffmpeg`.
- `npm install` (instala Playwright para los tests headless; con `CHROME_PATH=/ruta/a/chrome` usas tu propio Chromium).
- Opcionales según el rol: [Claude Code](https://claude.com/claude-code), [Codex CLI](https://github.com/openai/codex),
  [Gemini CLI](https://github.com/google-gemini/gemini-cli). **No hace falta ninguno para jugar ni para editar a mano.**

```bash
git clone https://github.com/DoubleN96/madrid-leyendas-open && cd madrid-leyendas-open
npm install
npm run serve           # http://localhost:8080
npm test                # validación + reglas + guardado + simulador de equilibrio
```

## 1. Mapa del repositorio

```
site/            el juego (HTML + JS clásico, sin bundler: Phaser 3 para 2D, three.js para la vista HD-2D)
  guion.js       GENERADO desde docs/guion-v2.json: no se edita a mano
  maps.js        mapas (tiles en texto + PNJ + puertas + carteles + encuentros)
  rules.js       clases de héroe, hechizos, fórmulas de combate, mecánicas de jefe
  data.js        elementos, movimientos, bichos, objetos
  art.js         reparto procedural (CAST) y pintores de bichos; story.js monta el STORY
  aiart.js       carga las hojas PNG de site/art/ y tiene prioridad sobre el arte procedural
  hd2d.js        escena 3D: luces, edificios, hitos de Madrid, posproceso
tools/guion-src  la historia como código Python → docs/guion-v2.json
tools/arte       prompts + scripts de posproceso de imagen y música
tests/           validate, rules-test, save-test, balance-sim, route-capitulos (juega la historia entera)
docs/            ARCHITECTURE.md (contratos entre módulos), GUION-SCHEMA.md, ASSETS.md, MUSICA.md
```

## 2. La historia (guion → datos → juego)

La historia no está escrita «en el juego»: es un JSON que el motor interpreta (condiciones, banderas, misiones, objetos
clave, vehículos, jefes con mecánicas). Esquema completo en [GUION-SCHEMA.md](GUION-SCHEMA.md).

```bash
bash tools/build-guion.sh
#  tools/guion-src/build_guion.py   héroes, habilidades, zonas, capítulos, misiones, jefes, escenas
#  tools/guion-src/extras.py        PNJ de relleno por zona (pistas, bromas, tiendas, farmacias)
#  tools/guion-src/capitulos.py     capítulos 3-9, epílogo, mecánicas de jefe
#  tools/check-guion.py             reglas de escritura: ≤110 caracteres por línea, ≤3 líneas por PNJ, términos prohibidos
#  tools/guion2js.mjs               → site/guion.js
```

Receta para **tu propia historia**:

1. Copia el repo y empieza por `build_guion.py`: cambia `title/subtitle`, `heroes`, `zones` y `chapters`.
2. Cada **capítulo** es una lista de zonas + una condición de inicio y otra de fin (`"end": "boss:<id>"`).
3. Cada **PNJ** es un dict con `cast` (su aspecto), `zone`, `lines` y, si procede, `quest`, `shop`, `boss`, `gate`…
4. Pídele a Claude Code (ejemplo real de prompt):
   > «Lee docs/GUION-SCHEMA.md y tools/guion-src/build_guion.py. Reescribe el capítulo 2 para que ocurra en un
   > faro en vez de en una estación de metro, manteniendo ids de zonas y banderas. Cuando acabes ejecuta
   > `bash tools/build-guion.sh` y arregla lo que falle.»
5. `node tests/validate.mjs` cruza referencias (PNJ colocados en mapas, bichos de jefe existentes, héroes con clase…).

> **Regla del repo:** el reparto es ficticio. Si inspiras un personaje en alguien real, cambia nombre, rasgos y
> anécdotas hasta que nadie pueda reconocerlo. No metas datos personales, empresas reales ni marcas de terceros.

## 3. Los mapas (`site/maps.js`)

Cada mapa son filas de texto (un carácter = un tile) más listas de PNJ, puertas y carteles. Leyenda y contrato en
[ARCHITECTURE.md](ARCHITECTURE.md): `.` acera, `,` césped, `"` hierba alta (encuentros), `#` fachada, `D` puerta,
`W` pared interior, `_` suelo interior… Ejemplo mínimo:

```js
mi_cueva:{ name:"Cueva del eco", theme:'interior', accent:0x5a6a8a, zone:'mi_zona',
  tiles:[ "WWWWWWWWWW", "W________W", "W__CC____W", "W________W", "WWWWD_WWWW" ],
  warps:[{x:4,y:4,to:'calle',tx:7,ty:3}], npcs:[{id:'ermitano',x:3,y:2}],
  signs:["No grites. O sí."], enc:{ rate:.1, floor:true, table:[['ratilla',2,4,100]] } },
```

Pídeselo a Claude: «Diseña un mapa de 30×20 para la zona X con dos PNJ y una salida; luego pasa `tests/validate.mjs`».
Los mapas **no** se generan: `maps.js` es la fuente de verdad (el generador antiguo solo cubría los 20 primeros).

## 4. Imágenes con Codex CLI

Formato de los activos (todo con fondo transparente, ver [ASSETS.md](ASSETS.md)):

- `art/hum_<id>.png`: 512×192, 8 columnas × 3 filas de 64 px (frente, espalda, perfil izq.).
- `art/mon_<id>.png`: 768×288, 8×3 de 96 px (los combates usan la fila frontal).
- `art/bd_<mapa>.jpg`: fondo de combate 16:9, 1280×720.
- `assets/tex/walls|props/…`: texturas 512² y objetos 256² con alfa.

Flujo **prompt → bruto → posproceso → validar**:

```bash
# 1. Prompt: tools/arte/npc_prompt_template.txt (hoja de sprites sobre fondo verde croma, 4x4)
#    y tools/arte/{bd,wall,props}_prompts.json (fondos, muros, objetos: SIN personas ni texto)
# 2. Genera con Codex CLI (necesita sesión iniciada; comprueba `codex features list` → image_generation)
codex exec --skip-git-repo-check --sandbox workspace-write \
  "$(cat mi_prompt.txt) Usa tu herramienta de generación de imagen y guarda el PNG en $PWD/_gen/hero_nuevo.png"
# 3. Posproceso: croma → hoja del juego (3 vistas × 8 fotogramas)
python3 tools/ai2sheet.py human _gen/hero_nuevo.png site/art/hum_nuevo.png
python3 tools/arte/proc_bd.py ; python3 tools/arte/proc_wall.py ; python3 tools/arte/proc_props.py   # lotes
# 4. Valida y mira
python3 tools/asset-manifest.py && node tests/arte-shots.mjs shots-arte
```

> Los scripts `proc_*.py` leen la carpeta `design/arte-bruto-interiores/` (créala; no se publica porque pesa mucho).
> En la historia original las imágenes se generaron con un generador de imagen de ChatGPT; Codex CLI usa la misma familia
> de modelos, por eso el flujo es idéntico. Si tu Codex CLI no trae generación de imagen, cualquier generador que
> produzca la rejilla 4×4 sobre verde sirve: `ai2sheet.py` es agnóstico.

**Sin gastar ni una imagen:** `tools/arte/recolor_sheet.py <in> <out> --hue 120` crea un personaje nuevo girando el
tono de la ropa de una hoja existente (así se hicieron los personajes ficticios de esta versión abierta). Y si no hay
PNG, `art.js` dibuja al personaje por código con los parámetros de `CAST` (pelo, ropa, gafas…).

## 5. Música con Gemini CLI

Las 28 pistas son instrumentales en bucle. Prompts exactos en `tools/arte/music_tracks.json` (solo instrumentos, tempo y
ambiente: **sin nombrar artistas, juegos ni canciones**). Leitmotiv común: quinta justa ascendente + caída por grados.

```bash
# 1. Pide a Gemini CLI que adapte/amplíe el catálogo de prompts a tu historia
gemini -p "Lee tools/arte/music_tracks.json y añade pistas para mis zonas (faro, cueva del eco). Mismo formato, solo instrumental."
# 2. Genera cada pista con Lyria (Flow Music o la app de Gemini con tu plan) y guarda el WAV en audio-src/<id>.wav
# 3. Bucle en compases enteros + costura en fundido cruzado + -16 LUFS + Opus 64 kbps
python3 tools/arte/build_music.py            # todas; o: build_music.py faro cueva
# 4. Asigna pista a mapa en site/game.js → MUSIC_OF   (tabla en docs/MUSICA.md)
node tests/music-check.mjs
```

## 6. Motor y combates con Claude Code

Claude Code hace todo el código. Lo que funciona:

1. **Dale el contrato**: «Lee docs/ARCHITECTURE.md antes de tocar nada». Los módulos son scripts clásicos que comparten
   globales (sin `import`), cada uno con dueño claro: `rules.js` (sin DOM) calcula, `party.js` pinta combates.
2. **Pide cambios con comprobación**: «Añade el jefe X con la mecánica Y en `rules.js`; escribe la simulación en
   `tests/balance-sim.mjs` y ajusta números hasta que gane el 60-80 % de las veces con el nivel esperado».
3. **Bucle ralph**: tests headless que juegan de verdad con el teclado (`tests/route-capitulos.mjs` pasa los 9 capítulos;
   `tests/playtest.mjs` es la versión interactiva). Si falla, Claude lee la captura, corrige y repite.
4. **Mira lo que has hecho**: `node tests/hd2d-check.mjs shots alto` saca capturas y falla si hay errores de consola,
   paneles solapados o texto ilegible.

## 7. Puertas de calidad antes de abrir un PR

```bash
node tests/validate.mjs        # referencias cruzadas de datos
node tests/rules-test.mjs      # fórmulas
node tests/save-test.mjs       # guardado local
node tests/balance-sim.mjs     # equilibrio por simulación
bash tools/build-guion.sh      # guion: escritura + esquema
```

## 8. Haz tu propio juego en una tarde

1. **Fork** → cambia `title`/`subtitle` en `build_guion.py`.
2. Cambia **héroes**: `HEROES` en `rules.js` (clase, crecimiento, hechizos) + `CAST` en `art.js` (aspecto procedural) o una hoja PNG.
3. Cambia **zonas y mapas**: `zones`/`chapters` en el guion + `maps.js` (empieza copiando un mapa de interior).
4. **Arte**: genera 3-4 sprites con el flujo del apartado 4 y un fondo de combate; recolorea el resto.
5. **Música**: 5 pistas bastan (título, calle, mazmorra, combate, jefe).
6. `bash tools/build-guion.sh && npm test && npm run serve`.
7. Publica en GitHub Pages (`site/` es estático) y abre un issue con la plantilla «Mi juego» para que lo enlacemos en el README.
