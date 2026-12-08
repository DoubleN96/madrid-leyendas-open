# Método de efectos (VFX) en píxel

Cómo se hacen y se añaden los efectos de combate de Madrid Leyendas. Base: la librería
[pixelfx](https://github.com/patch-gg/pixelfx) (MIT, de Patch) y el método de Hugo Duprez / Sprite Fusion
(["How to make (good) pixel art effects with Claude"](https://www.spritefusion.com/blog/how-to-make-good-pixel-art-effects-with-claude)).
La skill de Claude Code está en `.claude/skills/pixelfx/SKILL.md`.

## El método (Hugo Duprez)

1. **El código es barro.** Un efecto es un fichero JS que dibuja píxeles en función del tiempo. Se moldea a base de
   vueltas: borrador → render → mirar → corregir lo peor → render otra vez.
2. **Fíate de tus ojos.** No se da por bueno sin mirar los fotogramas (hoja de contactos) y el movimiento (GIF):
   los fallos de movimiento no salen en fotos sueltas.
3. **Dale referencias.** Antes de dibujar, mira efectos buenos del mismo tipo (la galería de pixelfx, Sprite Fusion)
   y nombra qué hace cada uno: anticipación, impacto, disipación.

## Reglas del juego

- **Pixel snapping.** Todos los efectos se pintan en un único fotograma del tamaño del escenario (384×288 o el ancho
  que toque), a escala 1 y con posiciones enteras (`Math.round`). Nada de escalar sprites de efecto por 0,7: el
  escalado lo hace Phaser para toda la pantalla (`pixelArt:true`).
- **Paleta corta por tipo.** Cada efecto recibe una rampa de 7 colores (oscuro → color del tipo → casi blanco)
  calculada desde `TYPE_COLOR` de `site/data.js` (`ramp()` en `site/pfx.js`). No se inventan colores fuera de la rampa.
- **Disolver con patrón, no con transparencia.** Lo que se apaga se trama (dithering) o se deshace en píxeles;
  pixelfx ya lo hace en `p.dot(..., a)`. Evitar fundidos suaves de alfa sobre todo el sprite.
- **El brillo es una segunda capa.** pixelfx separa `color` (píxeles) y `light` (brillo aditivo). Lo caliente
  parece caliente por la capa de luz, no por subir el color a blanco.
- **Ritmo.** Ataque rápido, salida lenta, pero el combate no espera: cada efecto se recorta a una ventana
  (`desde`/`hasta` en la tabla) de ~1–1,4 s.
- **Preajustes.** Lo caro es dibujar, no simular: Alto redibuja a 30 fps con hasta 8 efectos vivos, Medio al 70 %
  (21 fps, 5), Bajo/Clásico al 40 % (12 fps, los pasos de pose de pixelfx; 3) y además se salta la cifra de crítico. Las partículas de `vfx.js` siguen el mismo factor (`VFX.k()`).

## Tabla tipo ↔ efecto

| Clave | Efecto pixelfx | Paleta |
|---|---|---|
| CASTIZO | `impacts/blunt-hit` (golpe con polvo) | tipo |
| HUMO | `fire/flame-pillar` | tipo |
| CAÑA | `water/splash` (sin piedra: espuma dorada) | tipo |
| PAPEL | `holy/feather-burst` (estallido de folios) | tipo |
| LADRILLO | `explosions/dirt-explosion` (cascotes) | tipo |
| RED | `lightning/lightning-strike` | tipo |
| TÓXICO | `nature/acid-splash` | tipo |
| MÚSCULO | `impacts/ground-slam` | tipo |
| ESPECTRO | `shadow/dark-explosion` | tipo |
| Crítico | `impacts/crit-hit` + `ui/crit-number` (cifra real) | original |
| Curación | `holy/heal` | verde |
| Resurrección | `holy/blessing` | original |
| Muerte | `spawn/disintegrate` con los píxeles del propio bicho | gris |
| Dormido / Confuso / Veneno / Parálisis / Sin voz | `status/sleep`, `confused`, `poisoned`, `stunned`, `cursed` | original / violeta / gris |

Los efectos de estado se ciñen a la silueta del bicho (actor del tamaño del sprite, sin pintar encima su cuerpo);
la muerte usa sus colores reales. «¡Fallo!» y las cifras normales siguen siendo `dnum()`: la cifra de pixelfx solo
compensa en el crítico.

## Añadir o cambiar un efecto

1. Clona pixelfx al lado: `git clone https://github.com/patch-gg/pixelfx ../pixelfx`.
2. Busca candidatos en `../pixelfx/docs/CATALOG.md` y míralos con la paleta del tipo:
   `node ../pixelfx/tools/render.mjs nature/acid-splash --gif --opts '{"palette":["#14...","..."]}'`
   (abre `records/<id>/contact.png` y el GIF). Si hace falta uno nuevo: `node tools/new.mjs`, y la vuelta
   render → mirar → corregir de la skill, con `node tools/check.mjs <id>` al final.
3. En `site/pfx.js`: `import * as x from './vendor/pixelfx/fx/<cat>/<nombre>.js'` y una fila en `FX`
   (`[módulo, desde, hasta, paleta, at, opciones, actor]`).
4. `node tools/vendor-pixelfx.mjs ../pixelfx` copia a `site/vendor/pixelfx` solo lo que importa `pfx.js`.
5. Llámalo desde el combate con `VFX.fx(escena, CLAVE, sprite | {x, y})` (y = pies).
6. Comprueba: `node tests/vfx-shots.mjs <dir> alto` y `... bajo` (0 errores de consola, pad del Pixel 7) y
   `node tests/validate.mjs`.

Licencias y créditos: `THIRD_PARTY_NOTICES.md` y `site/CREDITOS.txt`.
