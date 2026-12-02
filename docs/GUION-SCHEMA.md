# Guion data schema (docs/guion-v2.json)

La rama `heroes` aún no tiene formato de misiones, así que el archivo usa este esquema. Reutiliza el
formato de NPC de `design/contracts.md` (`cast`, `name`, `dir`, `lines`, `after`, `gate`, `showIf`,
`hideIf`, `setFlag`, `give`, `heal`, `shop`, `trainer`) y añade los campos marcados con ★.

```jsonc
{
  "version": 2,
  "heroes": { "<id>": { "name", "cls", "join": { "flag": "<flag>" }, "skills": [[lvl, "<skillId>"]], "guest"?: true, "leave"?: { "flag" } } },
  "skillsNew": { "<skillId>": { "name", "mp", "kind": "dmg|mag|heal|random|buff|debuff|special", "target", "power"?, "mult"?, "type", "desc" } },
  "keyItems": { "<id>": { "name", "desc" } },             // ★ objetos clave (no se venden ni se gastan)
  "vehicles": { "<id>": { "name", "unlockFlag", "travel": "metro|road|sea|air|island", "desc" } },  // ★
  "zones": { "<zoneId>": { "name", "chapter", "kind": "town|field|dungeon|hub", "access": <Cond>, "mapHint" } },  // ★ access = condición para entrar
  "chapters": [ { "id", "title", "zones": [...], "start": <Cond>, "end": "<flag>", "summary" } ],
  "quests": { "<questId>": { "title", "chapter"?, "giver": "<npcId>", "main": bool,
              "steps": [ { "id", "text", "done": <Cond> } ], "reward": { "item"?, "keyItem"?, "flag"?, "join"?, "gold"? } } },  // ★
  "bosses": { "<bossId>": { "name", "zone", "lvl", "hp", "gimmick", "onWin": { "setFlags": [...], "keyItems": [...], "removeKeyItems"?: [...] } } },  // ★
  "npcs": { "<npcId>": { ...formato contracts.md..., "zone": "<zoneId>", "boss"?: "<bossId>", "quest"?: "<questId>", "keyItem"?: "<id>" } },
  "scenes": { "<sceneId>": { "trigger": <Cond>, "once": true, "lines": [ { "cast", "text" } ], "after": { "setFlags": [...], "giveKeyItems"?: [...], "removeKeyItems"?: [...], "worldState"?: "normal|dia_uno" } } },  // ★ cinemáticas
  "worldStates": { "normal": {...}, "dia_uno": { "sky", "shopMult", "encLvlBonus" } },  // ★ cambio de mundo tras el giro
  // NPC de pueblo: además "role" (hint_dungeon|hint_next|lore|shop|farmacia|joke|melancholy|changer)
  //   y "afterIf": <Cond> (cuándo cambian a "after"; chapterBossBeaten:<zona> = jefe del capítulo de esa zona vencido)
  "partyChat": { "<zona>": { "<héroe>": { "before": "…"|null, "after": "…" } } },  // ★ menú «Charla»; solo héroes del grupo activo
  "rituals": { "farmacia": {...}, "chapterEnd": {...}, "dia1": {...} },          // ★
  "writingRules": { "maxLineChars": 110, "maxLinesPerNpc": 3 }
}
// <Cond> = { "flag": "x" } | { "keyItem": "x" } | { "all": [<Cond>...] } | { "any": [<Cond>...] } | { "not": <Cond> } | true
```

Para regenerar el JSON, edita `tools/guion-src/*.py` y ejecuta
`python3 tools/guion-src/build_guion.py docs/guion-v2.json && python3 tools/guion-src/extras.py docs/guion-v2.json && python3 tools/guion-src/capitulos.py docs/guion-v2.json && python3 tools/check-guion.py && node tools/guion2js.mjs`.
`capitulos.py` añade lo que hace jugables los capítulos 3-9: quién pone cada bandera, las mecánicas de jefe
(`bosses.<id>.mech`, que interpreta `site/rules.js`), las tiendas por tramo, las zonas nuevas y el epílogo.

**Campos de NPC que entiende el motor además de los de contracts.md:** `setFlagIf` (uno o una lista de
`{when, flag, lines, keyItem?, item?}`: el primero que se cumpla), `quiz` (`{flag, qs:[[pregunta, [opciones],
buena]], need, win, fail}`), `countOnce` (`{c, when?, label, lines}`: suma 1 al contador `count:<c>` una vez).
Mapas: `air:{max, start, bubbles}` (mazmorra con aire, el Arrecife) y `epilogue:{x,y}` (la verbena). Al entrar en un
mapa el motor pone `enter:<zona>` y también `enter:<idDelMapa>` (por eso funcionan `enter:torre_6` y `enter:torre_12`).

**Mecánicas de jefe (`mech`):** idleHeal (Okupa), summon (Rata Reina), fog + steal (Julián), fine (Revisor),
sleepWall (Vecino), regenHits con Cuentas Claras (Presupuesto), mirror (Ariel), alinear (Octavio), tax (Madre de Elías),
telegraph (General Agenda), hug (Tanis), ace (Rodolfo; Rebalanceo lo anula), interest (Almirante), weather
(Coronel Monzón: cambia su tipo y sus debilidades), forbid (Comandante), cargo (Gran Recibo) y countdown
(Mensualidad Eterna; Improvisar en el 1 rompe el ciclo).
El motor debe poner `enter:<zona>` al entrar en una zona y `count:<x>` en los contadores.

Banderas que pone el motor y siguen valiendo: `starter`, `beat:<npcId>`, `got:<npcId>` y
`talk:<npcId>`. Las nuevas usan los prefijos `ch<N>:`, `boss:`, `join:`, `ki:` y `veh:`. Las
medallas y `G.badges` desaparecen: `JOINS` en `party.js` debe leer `heroes.<id>.join` en lugar de
`G.badges.length`.
