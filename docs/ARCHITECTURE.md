# Module contracts — Madrid Leyendas

All files are classic browser scripts sharing globals (no import/export). Keep them valid ES2020.

> **2026-11-27 (b) heroes JRPG:** no capture, no starters. `site/rules.js` (no DOM) owns HEROES (classes, growth,
> spells/skills by level, starting gear), SPELLS, BOSSES (`npcId → { at, hpx, strx, types, moves, minions, acts }`),
> all battle formulas, the event-producing `act()` and the tactics AI `heroPlan()`; the game (party.js battle UI,
> menus.js) and `tests/balance-sim.mjs` both call it. ITEMS (data.js): consumables `heal|mp|revive|cure` and
> `kind:'equip'` with `slot` (weapon/armor/shield/helmet/acc), `who` (hero ids) and stat bonuses. NPC fields added:
> `joins:<heroId>`, `joinIf:{badges|flag}`, `joinLines`; `badge` now grants the key item named in `STORY.keys`.
> SPECIES are enemies only (`learn` = their moves; `evo`/`catch` unused). The sections below describe the old formulas.
>
> **2026-11-27 (c) guion v2:** the story is data in `docs/guion-v2.json` (schema in docs/GUION-v2.md §9) →
> `node tools/guion2js.mjs` → `site/guion.js`. `story.js` builds STORY.npcs from it; `site/quest.js` evaluates its
> conditions and runs scenes/joins/quests/vehicles/world state. Each map in maps.js has `zone` (a GUION zone, or
> `null` = closed) and dungeon maps can set `enc.floor:true` (encounters on `_`). Badges, `STORY.keys`, `npc.joins`
> and the BOSSES table are gone: bosses come from `GUION.bosses`, tuned by `BOSS_TUNE` in rules.js.
`art.js` already defines: `CAST` (people looks), `FOE_PAINT` (creature painters), `SK` (skin tones).

## site/data.js  (owner: game-designer / systems-designer)
```js
const TYPES = ['CASTIZO','HUMO','CAÑA','PAPEL','LADRILLO','RED','TÓXICO','MÚSCULO','ESPECTRO'];
const TYPE_COLOR = { CASTIZO:'#c8b89a', ... };          // css colours for UI chips
const CHART = { HUMO:{PAPEL:2, CAÑA:.5, ...}, ... };     // attacker -> defender -> mult (missing = 1; 0 allowed)
const MOVES = {
  id: { name:'Ladrillazo', type:'LADRILLO', power:40, acc:95,
        effect: undefined | 'heal' | 'atkUp' | 'defUp' | 'spdUp' | 'atkDown' | 'defDown' | 'spdDown' | 'drain' | 'poison' | 'sleep',
        // status moves have power 0 and an effect; damaging moves may have an effect with chance:
        chance: 30, desc:'...' }
};
const SPECIES = {
  id: { name:'Ratilla', types:['CASTIZO'], shape:'rat' | ... | 'partner', color:0xa08060,
        stage: 0|1|2 (only for shape 'partner'), scale: 1 (0.8..1.4 visual size),
        base:{hp:45, atk:50, def:40, spd:56},   // 20..130 each, total ~250 basic, ~380 mid, ~470 final
        learn:[[1,'placaje'],[5,'...'], ...],    // level-ordered; must give >=2 moves at lvl 1-5
        evo: {lvl:18, to:'ratonbar'} | undefined,
        catch: 190,          // 3..255 (higher = easier)
        xp: 55,              // base exp yield
        dex:'Una línea de humor castizo.' }
};
const STARTERS = ['excelin','farolin','canita'];
const ITEMS = {
  cromo:      { name:'Cromo',           kind:'catch', rate:1,   price:200, desc:'...' },
  cromo_oro:  { name:'Cromo Dorado',    kind:'catch', rate:2,   price:600, desc:'...' },
  bocata:     { name:'Bocata de calamares', kind:'heal', amount:30,  price:150, desc:'...' },
  tortilla:   { name:'Pincho de tortilla',  kind:'heal', amount:80,  price:400, desc:'...' },
  tupper:     { name:'Tupper de la abuela', kind:'heal', amount:9999, price:1200, desc:'...' },
  cafe:       { name:'Café de tres minutos', kind:'revive', price:900, desc:'Revive con la mitad de PS' },
};
```
Stats formula used by the engine (so balance against it):
`hp = floor(base.hp*2*lvl/100)+lvl+10`, other = `floor(base.x*2*lvl/100)+5`.
Damage = `floor(((2*lvl/5+2)*power*atk/def)/50+2) * STAB(1.5) * typeMult * rand(.85..1)`.
XP to reach level L = `L^3` (medium curve). XP gained = `floor(xp*lvlFoe/7)` (x1.5 vs trainers).

## site/story.js  (owner: narrative-director / writer)
```js
Object.assign(CAST, { decreto:{...paintHuman params}, soraya:{...}, ariel:{...}, vecina:{...}, ... });
// paintHuman params: name, skin (SK.light|mid|tan|brown|dark|pale or 0xRRGGBB), hair
// ('afro','bowl','short','slick','quiff','buzz','sides','receding','patchy','messy','long','wavy',
//  'longmessy','bob','bun','bald'), hc hair colour, top colour, tt top type ('hoodie','suit','polo',
//  'tank','none','vest','leather','cardigan' or omitted=tshirt), inner, tie, pants, h height (.8-1.2),
//  w width (.75-1.75), belly (0-1.7), glasses, cig, beard ('stubble'|'big'), stache, chin, septum,
//  phones, eye, frown, hunch, chains.
const STORY = {
  title:'MADRID LEYENDAS', subtitle:'La Liga Chamberí',
  intro:[ {cast:'cuco', text:'...'}, ... ],      // slides before you control Nico (cast optional)
  badges:['Liquidez','Velocidad','Niebla','Cerveza','Contrato','Hipoteca','Revisión','Orden'],
  ending:[ {cast:'hugo', text:'...'}, ... ],           // after beating the Champion
  npcs:{
    id:{ cast:'hugo', name:'HUGO', dir:'down'|'up'|'left'|'right',
         lines:['...'],                 // said when talked to (before a battle if trainer)
         after:['...'],                 // said once its trainer is beaten / its one-shot is done
         trainer:{ party:[['ratilla',5],...], partyByStarter:{excelin:[...],farolin:[...],canita:[...]},
                   prize:300, win:['...player won...'], lose:['...player lost...'] },
         badge:'Liquidez',              // beating this trainer grants the badge (gym leaders)
         gate:{ badges:1 } | { flag:'beat:hugo1' },  // NPC stands (solid) until condition true, then is gone
         showIf:'flag', hideIf:'flag',  // visibility by flags
         setFlag:'flag',                // set after talking (non-trainers)
         give:{ item:'cromo', qty:5 },  // given once
         heal:true, shop:['cromo','bocata', ...],
         starter:true,                  // opens the starter choice (sets flag 'starter')
         final:true }                   // Champion: beating him plays STORY.ending
  }
};
```
Flags the engine sets: `starter`, `beat:<npcId>` for every trainer beaten, `got:<npcId>` after give,
`talk:<npcId>` after any talk. Badges are counted by number obtained.

## site/maps.js  (owner: level-designer / world-builder)
```js
const MAPS = {
  tetuan:{ name:'Tetuán · Maravillas', theme:'street'|'park'|'interior'|'gym'|'station'|'palace'|'liga',
           accent:0xc8503a,                       // gym type colour / building tint
           tiles:[ '##########', ... ],          // equal-length rows, 20..40 wide, 12..30 tall
           enc:{ rate:0.12, table:[['ratilla',2,4,40],['palomo',2,4,30], ...] },  // [species,min,max,weight]
           warps:[{ x:5, y:9, to:'casa', tx:3, ty:6 }],   // step on (x,y) -> go to map `to` at (tx,ty)
           npcs:[{ id:'anselmo', x:10, y:0 }],
           signs:[{ x:4, y:3, text:'...' }],
           start:{x,y} }                          // only for 'casa' (new game spawn)
};
```
Tile legend: `.` acera · `,` césped · `"` hierba alta (encounters) · `=` calzada · `*` flores ·
`#` fachada (solid) · `^` tejado (solid) · `T` árbol (solid) · `~` agua (solid) · `f` valla (solid) ·
`L` farola (solid) · `B` banco/obstáculo (solid) · `S` cartel (solid, text from signs) ·
`D` puerta (needs a warp at that tile, or says "Cerrado") · `G` puerta de gimnasio (warp) ·
`M` boca de Metro (warp) · `P` Farmacia de guardia (walk-in: heal + quiosco) ·
`_` suelo interior · `W` pared interior (solid) · `C` mostrador/mesa (solid) · `R` alfombra.
Every warp target tile must be walkable, and every walkable region reachable. NPCs stand on
walkable tiles. A gate NPC must physically block the only way forward (corridor of width 1 or
standing in the exit tile).
