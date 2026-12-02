# Música de Madrid Leyendas — pistas y dónde suenan

Generadas con Google Flow Music (Lyria 3.5, instrumental, plan de suscripción, sin gasto extra) el 01/12/2026 las 16 marcadas «r4»; el resto, 27-29/11. Prompts en `tools/arte/music_tracks.json`, bruto en `~/music-raw/`, posproceso `tools/arte/build_music.py` (bucle en compases enteros ≤100 s, costura en fundido cruzado, -16 LUFS, Opus 64k). Leitmotiv común: quinta justa ascendente + caída por grados. Peso total `site/music/`: 19,5 MB (29 pistas).

Mediciones (ffmpeg loudnorm): todas entre -15,7 y -17,5 LUFS, pico real < -1 dBTP (casino/palacio/boss_torre/villain/ending se bajaron 1,5 dB para cumplirlo).

| pista | uso | mapas / evento |
|---|---|---|
| title | título, fin tras el final | pantalla de título |
| calle (r4) | calle y mercado | tetuan, chamberi, lavapies, sol, salamanca, usera |
| parque (r4) | parques | castellana, retiro, moncloa, faro |
| azca (r4) | ciudad moderna | azca |
| casa (r4) | hogar | casa, trastero, escuelas |
| palacio (r4) | corte | palacio, gym_octavio |
| liga (r4) | arena | liga |
| gym | gimnasios | gym_leandro, gym_soraya, gym_alba, gym_saul, gym_elias |
| fantasma (r4) | misterio | gym_julian, gym_ariel |
| dungeon | mazmorra | cloacas, escuelas_sotano, barco |
| meseta (r4) | carretera y pueblo | carretera, penafria |
| costa (r4) | mar | torrevieja, laguna |
| casino (r4) | juego | casino |
| bali (r4) | templo y selva | bali, templo_monos, arrecife |
| torre (r4) | reloj | torre, torre_6, torre_12 |
| verbena (r4) | verbena | verbena |
| calle | respaldo | mapas sin pista propia |
| battle | combate normal | cualquier combate |
| gym | jefe de gimnasio | gym_* con jefe |
| boss | jefe genérico | resto de jefes |
| boss_final (r4) | jefe final | palacio, gym_octavio, torre_12 |
| boss_torre (r4) | jefe del tiempo | torre, torre_6 |
| villain | villano | Decreto, Octavio, Comandante |
| champion | campeón | combate final de la Liga |
| victory | fanfarria | tras ganar |
| sad | derrota | tras perder |
| inn | jingle | curación en farmacia |
| capitulo (r4) | jingle 24 s | fin de capítulo |
| ending | final | tras el campeonato (luego vuelve a title) |

## Comportamiento (game.js, objeto `Music`)
- Fundido cruzado de potencia constante de 1,6 s entre pistas (0,5 s al entrar en combate): el tema que sale se apaga mientras entra el nuevo, sin hueco.
- Si el mapa nuevo usa la misma pista, no se reinicia (`play` ignora la pista en curso). Mapas vecinos comparten pista a propósito.
- Cada pista recuerda por dónde iba (`Music.pos`): al volver de un combate o de un jingle retoma ahí en vez de empezar.
- Al entrar en un mapa se precargan las pistas de sus puertas (`Music.prefetch`).
- La tabla vive en `MUSIC_OF` / `bossMusic` de `site/game.js`.
