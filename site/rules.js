'use strict';
// =====================================================================
//  MADRID LEYENDAS · reglas del JRPG de héroes (sin DOM).
//  Lo usan el juego (party.js / menus.js) y la simulación de balance
//  (tests/balance-sim.mjs), así que lo que se prueba es lo que se juega.
//  Depende de data.js (SPECIES, MOVES, CHART, ITEMS) y story.js (STORY).
// =====================================================================
let RNG = Math.random;                         // la simulación lo cambia por uno con semilla
const rollf = (a, b) => a + RNG() * (b - a);
const pickOne = a => a[(RNG() * a.length) | 0];
const STATS = ['hp', 'mp', 'str', 'def', 'agi', 'int', 'luck'];
const STAT_NAME = { hp:'PV', mp:'PM', str:'FUE', def:'DEF', agi:'AGI', int:'INT', luck:'SUE' };
const SLOTS = ['weapon', 'armor', 'shield', 'helmet', 'acc'];
const SLOT_NAME = { weapon:'Arma', armor:'Armadura', shield:'Escudo', helmet:'Casco', acc:'Accesorio' };

// ---------------- héroes: clase, crecimiento por nivel, lo que aprenden ----------------
// stat(L) = base + grow·(L−1) (+ equipo). spells = hechizos (PM, usan INT); skills = habilidades (técnicas).
const HEROES = {
  nico:{ name:'Nico', cls:'Buscavidas', min:1,
    base:{ hp:26, mp:6, str:10, def:8, agi:9, int:6, luck:9 }, grow:{ hp:6.6, mp:2.0, str:2.5, def:1.7, agi:1.7, int:1.5, luck:1.2 },
    spells:[[3, 'tapita'], [5, 'chispazo'], [12, 'ronda'], [17, 'llamarada'], [21, 'bis'], [29, 'tapeo']],
    skills:[[1, 'improvisar'], [7, 'labia'], [14, 'golpe_suerte'], [24, 'tormenta']],
    start:{ weapon:'paraguas', armor:'sudadera' } },
  beni:{ name:'Beni', cls:'Portero', min:2,
    base:{ hp:34, mp:3, str:12, def:10, agi:5, int:2, luck:5 }, grow:{ hp:8.2, mp:.7, str:2.9, def:2.0, agi:1.2, int:.4, luck:.8 },
    spells:[], skills:[[1, 'placaje'], [9, 'abrazo'], [15, 'cabezazo'], [20, 'cordon'], [27, 'puno']],
    start:{ weapon:'barra_pan', armor:'sudadera', helmet:'gorra' } },
  leandro:{ name:'Leandro', cls:'Inversor', min:7,
    base:{ hp:20, mp:14, str:5, def:6, agi:7, int:12, luck:7 }, grow:{ hp:4.9, mp:3.6, str:1.2, def:1.1, agi:1.5, int:3.0, luck:1.0 },
    spells:[[1, 'dividendo'], [4, 'ladrillazo'], [7, 'burocracia'], [10, 'recorte'], [14, 'pelotazo'], [19, 'inflacion'], [24, 'apagon'], [30, 'crash']],
    skills:[[1, 'calculo']],
    start:{ weapon:'calculadora', armor:'traje' } },
  vera:{ name:'Vera', cls:'DJ', min:12,
    base:{ hp:22, mp:12, str:7, def:6, agi:11, int:9, luck:9 }, grow:{ hp:5.6, mp:3.2, str:1.6, def:1.3, agi:2.1, int:2.3, luck:1.3 },
    spells:[[1, 'temazo'], [1, 'bachata'], [8, 'nana'], [13, 'fiesta'], [16, 'resucita'], [26, 'gran_fiesta']],
    skills:[[1, 'subidon'], [10, 'ritmo'], [14, 'drop']],
    start:{ weapon:'microfono', armor:'chupa' } },
  soraya:{ name:'Soraya', cls:'Trader', min:10,
    base:{ hp:22, mp:12, str:8, def:6, agi:13, int:10, luck:10 }, grow:{ hp:5.4, mp:3.0, str:1.8, def:1.3, agi:2.4, int:2.2, luck:1.5 },
    spells:[[1, 'dividendo'], [9, 'inflacion']], skills:[],
    start:{ weapon:'palo_selfie', armor:'chupa' } },
  octavio:{ name:'Octavio', cls:'Estratega', min:20,
    base:{ hp:26, mp:14, str:9, def:9, agi:8, int:12, luck:6 }, grow:{ hp:6.2, mp:3.0, str:2.0, def:2.0, agi:1.5, int:2.6, luck:1.0 },
    spells:[[20, 'recorte'], [24, 'burocracia']], skills:[],
    start:{ weapon:'pluma', armor:'abrigo' } },
  fermin:{ name:'Fermín', cls:'Fisio', min:28,
    base:{ hp:30, mp:10, str:12, def:9, agi:8, int:8, luck:7 }, grow:{ hp:7.4, mp:2.4, str:2.6, def:1.9, agi:1.5, int:1.8, luck:1.1 },
    spells:[[28, 'fiesta']], skills:[],
    start:{ weapon:'bate', armor:'peto_obra' } },
  teo:{ name:'Teo', cls:'Arquitecto', min:34,
    base:{ hp:32, mp:10, str:12, def:12, agi:6, int:8, luck:6 }, grow:{ hp:7.8, mp:2.2, str:2.6, def:2.4, agi:1.2, int:1.8, luck:1.0 },
    spells:[], skills:[],
    start:{ weapon:'garrote', armor:'chaleco_atrezo' } },
  lola:{ name:'Lola', cls:'Programador', min:16,
    base:{ hp:26, mp:12, str:11, def:8, agi:11, int:10, luck:9 }, grow:{ hp:6.4, mp:2.8, str:2.3, def:1.6, agi:2.0, int:2.2, luck:1.3 },
    spells:[[16, 'infusion'], [16, 'deploy_viernes'], [24, 'asado']], skills:[[16, 'cuatro_intentos'], [20, 'modo_turbo'], [30, 'parche_seguridad']],
    start:{ weapon:'llave_inglesa', armor:'chaleco' } },
  hugo:{ name:'Hugo', cls:'Ejecutivo', min:40,
    base:{ hp:28, mp:16, str:11, def:9, agi:10, int:13, luck:8 }, grow:{ hp:6.6, mp:3.4, str:2.4, def:1.9, agi:2.0, int:2.8, luck:1.2 },
    spells:[[40, 'llamarada'], [40, 'apagon']], skills:[],
    start:{ weapon:'portatil', armor:'traje_luces' } },
};
// el guion manda en las habilidades «de personaje» y en cuándo se une cada uno (GUION.heroes[id].join / leave / guest)
if (typeof GUION !== 'undefined') for (const [id, gh] of Object.entries(GUION.heroes)){
  const H = HEROES[id]; if (!H) continue;
  const mine = new Set([...H.spells, ...H.skills].map(([, k]) => k));
  H.skills = [...H.skills, ...(gh.skills || []).filter(([, k]) => !mine.has(k))].sort((a, b) => a[0] - b[0]);
  H.join = gh.join; H.leave = gh.leave; H.guest = !!gh.guest;
}
// quién se une y cuándo lo decide story.js (npc.joins); este orden es el de la fila del grupo
const HERO_ORDER = ['nico', 'beni', 'leandro', 'soraya', 'vera', 'lola', 'octavio', 'fermin', 'teo', 'hugo'];
const xpFor = L => L <= 1 ? 0 : Math.round(9 * (L - 1) ** 2.35);

// kind: mag (daño mágico, INT) · phys (golpe x mult, FUE) · heal · revive · cure · buff · debuff · status · random · scan
// target: one (enemigo) · all (enemigos) · ally · allies · ko (aliado caído)
const SPELLS = {
  // Nico
  tapita:{ name:'Tapita', mp:3, kind:'heal', target:'ally', power:30, desc:'Una tapa repone a cualquiera.' },
  chispazo:{ name:'Chispazo', mp:2, kind:'mag', target:'one', power:14, elem:'HUMO', desc:'Mechero de bar a la cara.' },
  ronda:{ name:'Ronda', mp:8, kind:'heal', target:'allies', power:26, desc:'Invita a todo el grupo.' },
  llamarada:{ name:'Llamarada', mp:7, kind:'mag', target:'all', power:30, elem:'HUMO', desc:'La barbacoa de la azotea, pero encima de ellos.' },
  bis:{ name:'¡Otra, otra!', mp:12, kind:'revive', target:'ko', power:.5, desc:'Levanta a un compañero caído.' },
  tapeo:{ name:'Tapeo', mp:6, kind:'heal', target:'ally', power:120, desc:'Una ruta de tapas entera.' },
  improvisar:{ name:'Improvisar', mp:2, kind:'random', target:'one', mult:1, desc:'Sale bien o sale regular.' },
  labia:{ name:'Labia', mp:4, kind:'status', target:'all', status:'conf', chance:.5, desc:'Los lía hasta que se pegan entre ellos.' },
  golpe_suerte:{ name:'Golpe de suerte', mp:5, kind:'phys', target:'one', mult:1.4, crit:.35, desc:'Si sale, sale muy bien.' },
  tormenta:{ name:'Tormenta castiza', mp:10, kind:'phys', target:'all', mult:1.05, desc:'Un chotis que barre la calle.' },
  // Beni
  placaje:{ name:'Placaje de puerta', mp:2, kind:'phys', target:'one', mult:1.5, desc:'Hoy no entras.' },
  abrazo:{ name:'Abrazo de oso', mp:4, kind:'phys', target:'all', mult:.8, desc:'A todos a la vez.' },
  cabezazo:{ name:'Cabezazo', mp:3, kind:'phys', target:'one', mult:1.3, status:'para', chance:.3, desc:'Puede dejarlo tieso.' },
  cordon:{ name:'Cordón de seguridad', mp:5, kind:'buff', target:'allies', stat:'def', amt:.5, desc:'Sube la defensa de todo el grupo.' },
  puno:{ name:'Puño de hierro', mp:6, kind:'phys', target:'one', mult:2.3, desc:'El último aviso del portero.' },
  // Leandro
  dividendo:{ name:'Dividendo', mp:2, kind:'mag', target:'one', power:16, elem:'PAPEL', desc:'Le reparte un buen golpe de rentabilidad.' },
  ladrillazo:{ name:'Ladrillazo', mp:4, kind:'mag', target:'all', power:12, elem:'LADRILLO', desc:'Invierte en ladrillo... sobre ellos.' },
  burocracia:{ name:'Burocracia', mp:3, kind:'status', target:'one', status:'para', chance:.7, desc:'Ventanilla equivocada: lo deja paralizado.' },
  recorte:{ name:'Recorte', mp:3, kind:'debuff', target:'all', stat:'def', amt:-.3, desc:'Recorta la defensa de todos.' },
  pelotazo:{ name:'Pelotazo', mp:5, kind:'mag', target:'one', power:48, elem:'LADRILLO', desc:'Recalificación salvaje.' },
  inflacion:{ name:'Inflación', mp:8, kind:'mag', target:'all', power:38, elem:'PAPEL', desc:'Todo sube. Sobre todo el daño.' },
  apagon:{ name:'Apagón', mp:11, kind:'mag', target:'all', power:58, elem:'RED', desc:'Se cae la red de todo el barrio.' },
  crash:{ name:'Crash bursátil', mp:18, kind:'mag', target:'all', power:95, elem:'ESPECTRO', desc:'El lunes negro, en directo.' },
  calculo:{ name:'Cálculo', mp:0, kind:'scan', target:'one', desc:'Le saca las debilidades en una hoja de cálculo.' },
  // Vera
  temazo:{ name:'Temazo', mp:3, kind:'heal', target:'ally', power:32, desc:'Una canción que levanta a cualquiera.' },
  bachata:{ name:'Bachata curativa', mp:2, kind:'cure', target:'ally', desc:'Quita veneno, sueño, parálisis y confusión.' },
  nana:{ name:'Nana', mp:4, kind:'status', target:'all', status:'sleep', chance:.6, desc:'Los duerme a todos.' },
  fiesta:{ name:'Fiesta', mp:7, kind:'heal', target:'allies', power:30, desc:'Nadie se queda en el sofá.' },
  resucita:{ name:'Resucitón', mp:10, kind:'revive', target:'ko', power:.6, desc:'El temazo que levanta a los muertos.' },
  gran_fiesta:{ name:'Gran fiesta', mp:14, kind:'heal', target:'allies', power:90, desc:'Hasta que salga el sol.' },
  subidon:{ name:'Subidón', mp:4, kind:'buff', target:'allies', stat:'str', amt:.3, desc:'Sube la fuerza del grupo.' },
  ritmo:{ name:'Ritmo', mp:3, kind:'buff', target:'allies', stat:'agi', amt:.4, desc:'Todos más rápidos.' },
  drop:{ name:'Drop de bajo', mp:5, kind:'mag', target:'all', power:22, elem:'RED', desc:'Retumba en toda la calle.' },
  // habilidades que trae el guion v2 (GUION.skillsNew), traducidas a las reglas del motor
  bajo:{ name:'Drop de bajo', mp:5, kind:'mag', target:'all', power:18, elem:'RED', desc:'Retumba en toda la calle.' },
  liquidez:{ name:'Liquidez', mp:7, kind:'heal', target:'allies', power:20, desc:'Cura a todo el grupo.' },
  imitacion_barrio:{ name:'Imitación de Barrio', mp:6, kind:'random', target:'one', mult:1, desc:'Copia la mejor idea del grupo… con su propio estilo.' },
  cuentas_claras:{ name:'Cuentas Claras', mp:9, kind:'mag', target:'all', power:34, elem:'PAPEL', desc:'Reparte la cuenta (y el daño) entre todos.' },
  si_a_todo:{ name:'Sí a todo', mp:5, kind:'buff', target:'allies', stat:'def', amt:.35, desc:'Se pone delante de todo. No sabe decir que no.' },
  cartera_blindada:{ name:'Cartera blindada', mp:6, kind:'buff', target:'allies', stat:'str', amt:.35, desc:'«Cartera blindada, socio. Que vengan los gastos.»' },
  alta_frecuencia:{ name:'Alta frecuencia', mp:3, kind:'phys', target:'one', mult:.7, hits:3, desc:'Tres operaciones en lo que tú parpadeas.' },
  rebalanceo:{ name:'Rebalanceo', mp:5, kind:'buff', target:'allies', stat:'agi', amt:.5, desc:'Reordena los turnos: el grupo actúa antes.' },
  sevillanas:{ name:'Sevillanas', mp:7, kind:'status', target:'all', status:'conf', chance:.55, desc:'Cuatro palos seguidos y nadie sabe dónde está.' },
  alinear:{ name:'Alinear', mp:4, kind:'buff', target:'allies', stat:'def', amt:.4, desc:'Todo en su sitio: defensa arriba.' },
  decreto_inverso:{ name:'Decreto inverso', mp:6, kind:'status', target:'one', status:'para', chance:.8, desc:'Anula lo próximo que iba a hacer.' },
  masaje:{ name:'Masaje descontracturante', mp:3, kind:'heal', target:'ally', power:28, desc:'Cura y quita contracturas.' },
  llave_fisio:{ name:'Llave de fisio', mp:4, kind:'phys', target:'one', mult:1.7, desc:'Sabe exactamente dónde duele.' },
  libreta_favores:{ name:'Libreta de favores', mp:8, kind:'mag', target:'all', power:40, elem:'PAPEL', desc:'Cobra con un 10 % de interés.' },
  muro:{ name:'Muro de carga', mp:4, kind:'buff', target:'allies', stat:'def', amt:.45, desc:'Levanta un muro delante del grupo.' },
  chapuza_genial:{ name:'Chapuza genial', mp:5, kind:'phys', target:'one', mult:2.2, desc:'No le deja hacerlo bien, y le sale genial.' },
  villa:{ name:'Obra terminada (casi)', mp:10, kind:'heal', target:'allies', power:35, desc:'Todos a la obra a descansar.' },
  humo:{ name:'Cortina de humo', mp:3, kind:'debuff', target:'all', stat:'agi', amt:-.3, desc:'Nadie ve nada.' },
  informe_impecable:{ name:'Informe impecable', mp:8, kind:'mag', target:'all', power:60, elem:'PAPEL', desc:'Una tabla dinámica de poder infinito.' },
  // Lola
  infusion:{ name:'Té de menta', mp:4, kind:'heal', target:'ally', power:40, wakes:1, desc:'Una infusión caliente. Nadie le dice que no.' },
  deploy_viernes:{ name:'Deploy en viernes', mp:6, kind:'mag', target:'all', power:28, elem:'RED', desc:'Sube a producción un viernes. Algo se rompe: ojalá lo suyo.' },
  asado:{ name:'Barbacoa de oficina', mp:9, kind:'heal', target:'allies', power:34, desc:'¿Quién ha traído el carbón?' },
  cuatro_intentos:{ name:'Cuatro intentos', mp:3, kind:'phys', target:'one', mult:.6, hits:4, desc:'Cuatro intentos seguidos. El último compila.' },
  modo_turbo:{ name:'Modo turbo', mp:5, kind:'buff', target:'allies', stat:'str', amt:.3, desc:'Grita el nombre del ataque. Funciona.' },
  parche_seguridad:{ name:'Parche de seguridad', mp:4, kind:'buff', target:'allies', stat:'def', amt:.4, desc:'Cierra todas las puertas traseras.' },
  mejor:{ name:'«Visto.»', mp:4, kind:'buff', target:'allies', stat:'str', amt:.3, desc:'Una palabra. Suficiente.' },
};

// ---------------- jefes ----------------
// Los jefes (nombre, zona, nivel, esbirros, qué dan al ganar) vienen del guion: GUION.bosses.
// Aquí solo el ajuste de dificultad que calibra tests/balance-sim.mjs (TUNE=1): hpx · strx · acts.
const BOSS_TUNE = {okupa:{hpx:1.9,strx:1.84},rata_reina:{hpx:1.5,strx:0.6},julian:{hpx:2.4,strx:0.89},revisor_eterno:{hpx:2.4,strx:0.72},vecino_silencio:{hpx:2.4,strx:1.84},presupuesto:{hpx:2.4,strx:1.48},ariel:{hpx:2.4,strx:1.71},octavio:{hpx:2.4,strx:1.47},elias_madre:{hpx:2.4,strx:1.75},general_agenda:{hpx:2.4,strx:0.95},tanis:{hpx:2.4,strx:1.38},rodolfo:{hpx:2.4,strx:0.95},almirante:{hpx:2.4,strx:1.34},coronel_monzon:{hpx:2.4,strx:1.22},comandante:{hpx:2.9,strx:1.56},dia_uno_1:{hpx:2.4,strx:0.83},dia_uno_2:{hpx:2.8,strx:1.48}};
const bossDef = id => GUION.bosses[id];
const bossAt = id => Math.max(1, Math.round(heroEq(bossDef(id).lvl)));
const bossTune = id => ({ at:bossAt(id), hpx:2.4, strx:1.4, acts:bossDef(id).lvl >= 15 ? 2 : 1, ...BOSS_TUNE[id] });

// ---------------- estadísticas ----------------
function equipBonus(h){
  const b = { str:0, def:0, agi:0, int:0, luck:0 }, ward = [];
  for (const s of SLOTS){ const it = ITEMS[h.eq?.[s]]; if (!it) continue; for (const k in b) b[k] += it[k] || 0; ward.push(...(it.ward || [])); }
  return { b, ward };
}
function heroBase(h){ const H = HEROES[h.id], o = {}; for (const k of STATS) o[k] = Math.floor(H.base[k] + H.grow[k] * (h.lvl - 1)); return o; }
function heroStats(h){ const s = heroBase(h), { b, ward } = equipBonus(h); for (const k in b) s[k] += b[k]; s.ward = ward; return s; }
const known = (list, lvl) => list.filter(([l]) => l <= lvl).map(([, k]) => k);
const heroSpells = h => known(HEROES[h.id].spells, h.lvl);
const heroSkills = h => known(HEROES[h.id].skills, h.lvl);
function newHero(id, lvl){
  const h = { id, lvl:Math.max(lvl, HEROES[id].min), xp:0, eq:{ ...HEROES[id].start }, st:{}, tac:'cabeza' };
  h.xp = xpFor(h.lvl); const s = heroStats(h); h.hp = s.hp; h.mp = s.mp; return h;
}
// nivel equivalente de héroe para un bicho de nivel L (los niveles de story.js/maps.js son de la escala antigua)
const heroEq = L => Math.max(1, .72 * L + .6);
function enemyStats(sp, L){
  const b = SPECIES[sp].base, h = heroEq(L), r = k => b[k] / 70;
  return { hp:Math.round(r('hp') * (5 + 4.3 * h)), str:Math.round(r('atk') * (7 + 2.75 * h)), def:Math.round(r('def') * (3 + 1.9 * h)),
    agi:Math.round(r('spd') * (4 + 1.8 * h)), int:Math.round(r('atk') * (3 + 1.6 * h)) };
}
function bossStats(id){
  const d = bossTune(id), h = d.at;
  return { hp:Math.round((30 + 14 * h + .75 * h * h) * d.hpx), str:Math.round((8 + 2.7 * h + .07 * h * h) * (d.strx || 1)), def:Math.round(4 + 1.8 * h + .035 * h * h), agi:Math.round(6 + 2.0 * h), int:Math.round(6 + 2.2 * h + .05 * h * h) };
}
const enemyMoves = (sp, L) => { const m = known(SPECIES[sp].learn, L).filter(k => MOVES[k]); if (aiOf(sp) === 'mago' && L >= 8 && !m.includes('sermon')) m.push('sermon'); return m.slice(-4); };   // R2: los magos silencian

// ---------------- combatientes ----------------
function heroFighter(h){ const s = heroStats(h); return { side:'hero', ref:h, id:h.id, name:HEROES[h.id].name, max:s, hp:h.hp, mp:h.mp, st:{ ...(h.st || {}) }, buff:{}, ward:s.ward }; }
// IA con personalidad (JRPG clásico): 'bruto' pega, 'mago' tira trucos, 'curandero' cura a los suyos, 'pelmazo' se queda mirando
const AI_KINDS = ['bruto', 'mago', 'curandero', 'pelmazo', 'bruto'], aiOf = sp => AI_KINDS[[...sp].reduce((a, c) => a + c.charCodeAt(0), 0) % AI_KINDS.length];
const mpCost = k => Math.max(2, Math.ceil((MOVES[k]?.power || 30) / 20));   // los bichos gastan PM al usar un movimiento (los jefes no)
function foeFighter(sp, L){ const s = enemyStats(sp, L), sd = SPECIES[sp];
  return { side:'foe', sp, lvl:L, name:sd.name, types:sd.types, ai:aiOf(sp), max:{ ...s, mp:6 + L }, hp:s.hp, mp:6 + L, st:{}, buff:{}, moves:enemyMoves(sp, L), acts:1,
    xp:Math.round((sd.xp || 60) * heroEq(L) / 9), gold:Math.round((4 + heroEq(L) * 2 + heroEq(L) ** 2 * .12) * (sd.xp || 60) / 70) }; }
// el jefe en persona si tiene figura propia (CAST, no provisional); si no, el primer bicho de su grupo es el jefe
function bossFighter(id){
  const d = bossDef(id), t = bossTune(id), s = bossStats(id), npc = Object.values(STORY.npcs).find(n => n.boss === id);
  const human = npc && CAST[npc.cast] && !CAST[npc.cast].placeholder, sp = human ? null : d.party?.[0]?.[0];
  return { side:'foe', boss:id, cast:human ? npc.cast : null, sp, name:d.name.replace(/ ·.*/, ''), types:sp && SPECIES[sp] ? SPECIES[sp].types : ['CASTIZO'],
    max:{ ...s, mp:999 }, hp:s.hp, mp:999, st:{}, buff:{}, moves:sp && SPECIES[sp] ? enemyMoves(sp, d.lvl) : ['empujon', 'cotilleo'], acts:t.acts,
    xp:Math.round(18 * t.at ** 1.6 + 20), gold:Math.round(40 + 22 * t.at) };
}
// grupo de enemigos de un combate. wild = [sp, L] de la tabla del mapa
let NIGHT_FN = () => false;   // clock.js lo sustituye: de noche salen otros bichos
const NIGHT_SP = ['fantasmin', 'cuervo', 'polillin'];
function nightTable(enc){   // R2: noche = el reparto de la zona + un bicho nocturno (distinto según la zona) con ~25 % de peso
  if (!NIGHT_FN()) return enc.table;
  const sp = NIGHT_SP[enc.table[0][0].length % 3], lv = enc.table.reduce((a, r) => a + (r[1] + r[2]) / 2, 0) / enc.table.length;
  if (enc.table.some(r => r[0] === sp)) return enc.table;
  return [...enc.table, [sp, Math.round(lv), Math.round(lv) + 1, Math.ceil(enc.table.reduce((a, r) => a + (r[3] || 1), 0) / 3)]];
}
function wildGroup(enc0, row){
  const enc = { ...enc0, table:nightTable(enc0) };
  const n = 1 + (RNG() < .55) + (RNG() < .35) + (RNG() < .18) + (RNG() < .08);   // 1–5
  const tot = enc.table.reduce((a, r) => a + (r[3] || 1), 0);
  const roll = () => { let r = RNG() * tot; for (const e of enc.table){ r -= e[3] || 1; if (r <= 0) return e; } return enc.table[0]; };
  const out = []; for (let i = 0; i < n; i++){ const e = i === 0 && row ? row : roll(); out.push(foeFighter(e[0], e[1] + ((RNG() * (e[2] - e[1] + 1)) | 0))); }
  if (RNG() < 1 / 40){ const m = out[out.length - 1];   // Chamarilero dorado: poca vida, mucha defensa, huye, da un montón de XP
    m.metal = true; m.name += ' dorado'; m.max.def *= 3; m.hp = m.max.hp = Math.max(4, Math.ceil(m.hp * .35)); m.xp *= 12; m.gold *= 5; }
  return out;
}
function trainerGroup(npcId, bossId){
  const n = STORY.npcs[npcId], b = bossId || n?.trainer?.boss;
  if (b){ const boss = bossFighter(b), rest = (bossDef(b).party || []).slice(boss.cast ? 0 : 1, 4); return [boss, ...rest.map(([s, l]) => foeFighter(s, l))]; }
  const st = typeof G !== 'undefined' && G?.flags?.starterId, byS = n.trainer.partyByStarter;
  const party = n.trainer.party || (byS ? byS[st] || Object.values(byS)[0] : []);
  return party.slice(0, 5).map(([s, l]) => foeFighter(s, l));
}

// ---------------- botín (JRPG clásico: 1/16 común, 1/64 raro; el dorado suelta siempre el raro) ----------------
const DROP_BY_TYPE = { CASTIZO:['bocata', 'tortilla'], HUMO:['manzanilla', 'botiquin'], 'CAÑA':['bocata', 'horchata'], PAPEL:['manzanilla', 'horchata'], LADRILLO:['bocata', 'cafe'],
  RED:['botiquin', 'horchata'], 'TÓXICO':['manzanilla', 'tupper'], 'MÚSCULO':['tortilla', 'cana_infinita'], ESPECTRO:['botiquin', 'cafe'] };
const dropsOf = sp => { const t = SPECIES[sp]?.types?.[0]; return DROP_BY_TYPE[t] || DROP_BY_TYPE.CASTIZO; };
function rollDrops(B){
  const out = [];
  for (const f of B.foes){ if (f.fled || f.hp > 0 || !f.sp || f.boss) continue; const [c, r] = dropsOf(f.sp);
    if (f.metal || RNG() < 1 / 64) out.push({ who:f, item:r }); else if (RNG() < 1 / 16) out.push({ who:f, item:c }); }
  return out;
}
// ---------------- cálculo ----------------
const BUFF_CAP = .8;
const eff = (f, k) => f.max[k] * (1 + (f.buff[k] || 0));
const elemMult = (elem, f) => !elem || !f.types ? 1 : f.types.reduce((a, t) => a * ((CHART[elem] || {})[t] ?? 1), 1);
function physical(a, d, mult = 1, critBonus = 0){
  const missP = Math.min(.15, Math.max(.02, .04 + (eff(d, 'agi') - eff(a, 'agi')) / 500)) + (a.blind ? .2 : 0);
  if (RNG() < missP) return { miss:true, n:0 };
  const crit = RNG() < (a.side === 'hero' ? 1 / 32 + (a.max.luck || 0) / 900 : 1 / 64) + critBonus;   // JRPG clásico: los enemigos también crititan (1/64)
  const atk = eff(a, 'str'), def = eff(d, 'def') * (d.defending ? 2 : 1);
  let n = crit ? atk * rollf(.48, .55) : (atk / 2 - def / 4) * rollf(.85, 1.15);
  n = Math.max(RNG() < .5 ? 1 : 0, Math.round(n * mult * tmulOf(a)));
  return { n:d.defending && crit ? Math.round(n / 2) : n, crit };
}
function magical(a, d, power, elem){
  const m = elemMult(elem, d);
  return { n:Math.max(1, Math.round(power * tmulOf(a) * (1 + eff(a, 'int') / 90) * m * rollf(.9, 1.1) / (d.defending ? 1.5 : 1))), mult:m };
}
// golpe de un movimiento de bicho/jefe (MOVES): escala con su potencia
function moveHit(a, d, mv){
  if (RNG() * 100 >= (mv.acc ?? 100) + 4) return { miss:true, n:0 };
  const atk = eff(a, 'str') * .55 + eff(a, 'int') * .45, def = eff(d, 'def') * (d.defending ? 2 : 1);
  return { n:Math.max(1, Math.round((atk / 2 - def / 4) * (.55 + mv.power / 90) * rollf(.85, 1.15))) };
}
const STATUS_NAME = { sleep:'dormido', poison:'envenenado', para:'paralizado', conf:'confuso', mute:'sin voz' };
// TENSIÓN (JRPG clásico): «Concentrar» sube de nivel (máx. 3) y el siguiente golpe o hechizo que haga daño sale multiplicado; después se vacía
const TENSION = [1, 1.6, 2.4, 3.4], tmulOf = a => TENSION[a.tension || 0];
function inflict(B, f, st, ev){
  if (f.hp <= 0 || f.st[st] || f.ward?.includes(st)) { ev.push({ t:'msg', text:`No afecta a ${f.name}.` }); return false; }
  if (f.boss && st !== 'poison' && RNG() < .65){ ev.push({ t:'msg', text:`${f.name} ni se inmuta.` }); return false; }
  f.st[st] = st === 'sleep' ? 2 + ((RNG() * 2) | 0) : st === 'conf' ? 2 + ((RNG() * 3) | 0) : st === 'mute' ? 3 : 1;
  ev.push({ t:'status', who:f, st }, { t:'msg', text:`¡${f.name} está ${STATUS_NAME[st]}!` }); return true;
}
// RUPTURA (bucle r2, lección de los 2.5D por turnos): cada enemigo tiene una guardia; cada golpe la baja 1 (2 si le duele
// el elemento). A 0 queda aturdido: pierde su próxima acción y recibe +50 % hasta que se recompone al final de la ronda siguiente.
const GUARD_BOSS = 8, guardOf = f => f.boss ? GUARD_BOSS : 2 + Math.min(3, (f.lvl / 12) | 0);
// dificultad elegible (bucle r7, lección FF Resonance): solo cambia el daño que recibe el grupo; la simulación usa Normal
const DIFF = { facil:.7, normal:1, dificil:1.3 }, diffMult = () => (typeof G !== 'undefined' && G && DIFF[G.diff]) || 1;
function hurt(B, f, n, ev, extra = {}){
  if (f.side === 'hero' && n > 0) n = Math.max(1, Math.round(n * diffMult()));
  if (f.side === 'foe' && !extra.poison && f.hp > 0){
    if (f.broken != null) n = Math.round(n * (f.boss ? 1.25 : 1.5));   // jefe: ruptura solo abre la guardia, no pierde turno (balance-sim)
    else { f.guard = (f.guard ?? guardOf(f)) - (extra.mult > 1 ? 2 : 1);
      if (f.guard <= 0){ f.broken = B.round + 1; ev.push({ t:'break', who:f }, { t:'msg', text:`¡RUPTURA! ${f.name} se queda sin guardia.` }); } }
  }
  f.hp = Math.max(0, f.hp - n); ev.push({ t:'dmg', who:f, n, ...extra });
  if (f.st.sleep && f.hp > 0 && RNG() < .4){ delete f.st.sleep; ev.push({ t:'msg', text:`¡${f.name} se despierta del golpe!` }); }
  if (f.hp <= 0){ f.st = f.side === 'hero' ? {} : f.st; f.buff = {}; ev.push({ t:'ko', who:f }); }
}
const live = list => list.filter(f => f.hp > 0);

// ---------------- un combate ----------------
function makeBattle(heroes, foes, opts = {}){ return { heroes:heroes.map(heroFighter), foes, bag:opts.bag || {}, boss:foes.some(f => f.boss), round:0, opts }; }
// emboscada (JRPG clásico): 1/12 de los combates salvajes; la mitad os sorprenden, la otra mitad pilláis desprevenidos
function rollOpening(B){ if (B.boss || B.opts.trainer) return null; const r = RNG(); return (B.opening = r < 1 / 24 ? 'foe' : r < 1 / 12 ? 'hero' : null); }
const sideOf = (B, f) => f.side === 'hero' ? B.heroes : B.foes;
const enemiesOf = (B, f) => f.side === 'hero' ? B.foes : B.heroes;
// ¿puede actuar este turno? (estados al empezar su acción)
function canAct(B, f, ev){
  if (f.hp <= 0) return false;
  if (f.broken != null){ if (B.round <= f.broken && !f.boss){ ev.push({ t:'msg', text:`${f.name} está aturdido y no reacciona.` }); return false; }
    f.broken = null; f.guard = guardOf(f); ev.push({ t:'msg', text:`${f.name} se recompone.` }); }
  if (f.st.sleep){ if (--f.st.sleep <= 0 || RNG() < .25){ delete f.st.sleep; ev.push({ t:'msg', text:`${f.name} se despierta.` }); return true; } ev.push({ t:'msg', text:`${f.name} está echando la siesta...` }); return false; }
  if (f.st.para){ if (RNG() < .3){ delete f.st.para; ev.push({ t:'msg', text:`${f.name} vuelve a moverse.` }); return true; } ev.push({ t:'msg', text:`${f.name} está paralizado y no puede moverse.` }); return false; }
  return true;
}
// orden de turno por AGI (con algo de azar); defender va primero
function turnOrder(B, plans){
  return plans.map(p => ({ p, k:p.kind === 'defend' ? 1e6 : eff(p.actor, 'agi') * rollf(.75, 1.25) })).sort((a, b) => b.k - a.k).map(o => o.p);
}
function retarget(B, p){   // el objetivo cayó: otro de su bando
  const t = p.target;
  if (!t || t === 'all' || t.hp > 0 || p.kind === 'item' && ITEMS[p.item]?.kind === 'revive' || SPELLS[p.id]?.target === 'ko') return t;
  const pool = live(t.side === 'hero' ? B.heroes : B.foes); return pool.length ? pickOne(pool) : null;
}
// resuelve UNA acción y devuelve la lista de eventos para que la interfaz los pinte
function act(B, p){
  const ev = mechBefore(B, p);
  if (ev) return ev;
  const out = act0(B, p); mechAfter(B, p, out);
  if (p.actor.tension && out.some(e => e.t === 'dmg' && e.who.side !== p.actor.side)) p.actor.tension = 0;
  return out;
}
function act0(B, p){
  const a = p.actor, ev = [];
  if (a.hp <= 0) return ev;
  if (p.kind === 'defend'){ ev.push({ t:'msg', text:`${a.name} se pone en guardia.` }); return ev; }
  if (p.kind === 'tension'){ a.tension = Math.min(3, (a.tension || 0) + 1); ev.push({ t:'msg', text:`${a.name} se concentra... ¡Tensión nivel ${a.tension}!` }, { t:'tension', who:a, n:a.tension }); return ev; }
  if (p.kind === 'idle'){ ev.push({ t:'msg', text:`${a.name} se queda mirando con cara de pasmo.` }); return ev; }
  if (p.kind === 'flee'){ a.fled = true; a.hp = 0; ev.push({ t:'msg', text:`¡${a.name} sale por piernas!` }, { t:'run', who:a }); return ev; }
  if (p.kind === 'cure' && a.hp > 0 && canAct(B, a, ev)){ const w = p.target.hp > 0 ? p.target : a, n = Math.min(w.max.hp - w.hp, Math.round(w.max.hp * .4)); w.hp += n;
    ev.push({ t:'msg', text:`¡${a.name} lame las heridas de ${w.name}!` }, { t:'act', who:a, target:w }, { t:'heal', who:w, n }); return ev; }
  if (!canAct(B, a, ev)) return ev;
  if (a.st.conf){
    if (--a.st.conf <= 0){ delete a.st.conf; ev.push({ t:'msg', text:`${a.name} vuelve en sí.` }); }
    else if (RNG() < .5){ const pool = live([...B.heroes, ...B.foes]).filter(f => f !== a), t = pickOne(pool);
      ev.push({ t:'msg', text:`${a.name} está confuso y ataca a ${t.name}!` }, { t:'act', who:a, target:t });
      const r = physical(a, t); if (r.miss) ev.push({ t:'miss', who:t }); else hurt(B, t, r.n, ev, { crit:r.crit }); return ev; }
  }
  p.target = retarget(B, p);
  if (p.target === null) return ev;
  if (p.kind === 'attack'){ if (p.ace) ev.push({ t:'msg', text:`${a.name} saca un as de la manga. ¡Golpe crítico seguro!` }); return attack(B, a, p.target, ev, p.ace || 1); }
  if (p.kind === 'item') return useItem(B, a, p.item, p.target, ev);
  if (p.kind === 'move'){ if (!a.boss) a.mp = Math.max(0, a.mp - mpCost(p.move)); return foeMove(B, a, p.move, p.target, ev); }
  if ((p.kind === 'spell' || p.kind === 'skill') && a.st.mute && SPELLS[p.id]?.mp){ ev.push({ t:'msg', text:`¡${a.name} abre la boca y no le sale ni un hechizo!` }); return ev; }
  if (p.kind === 'spell' || p.kind === 'skill') return cast(B, a, p.id, p.target, ev);
  return ev;
}
function attack(B, a, t, ev, mult, critBonus = 0){
  ev.push({ t:'msg', text:`¡${a.name} ataca!` }, { t:'act', who:a, target:t });
  const r = physical(a, t, mult, critBonus);
  if (r.miss){ ev.push({ t:'miss', who:t }, { t:'msg', text:`¡${t.name} lo esquiva!` }); return ev; }
  hurt(B, t, r.n, ev, { crit:r.crit }); if (r.crit) ev.push({ t:'msg', text:a.side === 'hero' ? '¡Golpe en todo el orgullo!' : `¡${a.name} acierta de lleno!` });
  return ev;
}
function cast(B, a, id, target, ev){
  const s = SPELLS[id]; if (a.mp < s.mp){ ev.push({ t:'msg', text:`${a.name} no tiene PM suficientes.` }); return ev; }
  a.mp -= s.mp; ev.push({ t:'msg', text:`¡${a.name} usa ${s.name}!` }, { t:'cast', who:a, spell:id });
  const allies = sideOf(B, a), foes = enemiesOf(B, a);
  const tgts = s.target === 'all' ? live(foes) : s.target === 'allies' ? live(allies) : [target];
  if (s.kind === 'scan'){ const t = tgts[0], w = Object.keys(CHART).filter(e => elemMult(e, t) > 1);
    ev.push({ t:'msg', text:`${t.name}: ${t.hp}/${t.max.hp} PV. ${w.length ? 'Le duele: ' + w.join(', ') + '.' : 'No tiene debilidades claras.'}` }); return ev; }
  for (const t of tgts){
    if (!t) continue;
    if (s.kind === 'heal'){ if (t.hp <= 0) continue; const n = Math.min(t.max.hp - t.hp, Math.round(s.power * (1 + eff(a, 'int') / 140) * rollf(.9, 1.1))); t.hp += n; ev.push({ t:'heal', who:t, n });
      if (t.st.sleep){ delete t.st.sleep; ev.push({ t:'msg', text:`¡${t.name} se despierta!` }); } }
    else if (s.kind === 'revive'){ if (t.hp > 0){ ev.push({ t:'msg', text:'No tendría ningún efecto.' }); continue; } t.hp = Math.max(1, Math.round(t.max.hp * s.power)); ev.push({ t:'revive', who:t, n:t.hp }, { t:'msg', text:`¡${t.name} vuelve a la pelea!` }); }
    else if (s.kind === 'cure'){ const had = Object.keys(t.st).length; t.st = {}; ev.push({ t:'msg', text:had ? `${t.name} se recupera del todo.` : 'No tenía nada que curar.' }); }
    else if (s.kind === 'buff' || s.kind === 'debuff'){ if (t.hp <= 0) continue; t.buff[s.stat] = Math.max(-.5, Math.min(BUFF_CAP, (t.buff[s.stat] || 0) + s.amt));
      ev.push({ t:'stat', who:t, up:s.amt > 0 }, { t:'msg', text:`${s.amt > 0 ? 'Sube' : 'Baja'} la ${STAT_NAME[s.stat]} de ${t.name}.` }); }
    else if (s.kind === 'status'){ if (RNG() < s.chance) inflict(B, t, s.status, ev); else ev.push({ t:'msg', text:`${t.name} no cae en la trampa.` }); }
    else if (s.kind === 'mag'){ const r = magical(a, t, s.power, s.elem); hurt(B, t, r.n, ev, { mult:r.mult, elem:s.elem }); if (r.mult > 1) ev.push({ t:'msg', text:'¡Le duele de verdad!' }); }
    else if (s.kind === 'phys' || s.kind === 'random'){
      const mult = s.kind === 'random' ? pickOne([.5, 1, 1.4, 2.4]) : s.mult;
      for (let k = 0; k < (s.hits || 1) && t.hp > 0; k++){
        const r = physical(a, t, mult, s.crit || 0);
        if (r.miss){ ev.push({ t:'miss', who:t }); continue; }
        hurt(B, t, r.n, ev, { crit:r.crit, mult:mult > 1.3 ? 2 : 1 });
      }
      if (s.status && t.hp > 0 && RNG() < s.chance) inflict(B, t, s.status, ev);
      if (s.kind === 'random') ev.push({ t:'msg', text:mult < 1 ? 'Sale regular.' : mult > 2 ? '¡Le ha salido redondo!' : 'Ni tan mal.' });
    }
  }
  return ev;
}
function useItem(B, a, key, t, ev){
  const it = ITEMS[key]; if (!B.bag[key]){ ev.push({ t:'msg', text:'Ya no queda.' }); return ev; }
  B.bag[key]--; ev.push({ t:'msg', text:`${a.name} usa ${it.name}.` });
  const tax = a.side === 'hero' && mechOf(B)[1]?.tax; if (tax) ev.push({ t:'tax', n:tax }, { t:'msg', text:`La Madre de Elías os cobra ${tax} € por usarlo. «Aquí todo se cobra.»` });
  if (it.kind === 'heal'){ if (t.hp <= 0) { ev.push({ t:'msg', text:'No tendría ningún efecto.' }); return ev; } const n = Math.min(t.max.hp - t.hp, it.amount); t.hp += n; ev.push({ t:'heal', who:t, n }); }
  if (it.kind === 'mp'){ const n = Math.min(t.max.mp - t.mp, it.amount); t.mp += n; ev.push({ t:'mpup', who:t, n }, { t:'msg', text:`${t.name} recupera ${n} PM.` }); }
  if (it.kind === 'revive'){ if (t.hp > 0) ev.push({ t:'msg', text:'No tendría ningún efecto.' }); else { t.hp = Math.round(t.max.hp / 2); ev.push({ t:'revive', who:t, n:t.hp }, { t:'msg', text:`¡${t.name} vuelve a la pelea!` }); } }
  if (it.kind === 'cure'){ for (const s of it.cures) delete t.st[s]; ev.push({ t:'msg', text:`${t.name} se encuentra mejor.` }); }
  return ev;
}
function foeMove(B, a, key, t, ev){
  const mv = MOVES[key];
  ev.push({ t:'msg', text:`¡${a.name} usa ${mv.name}!` }, { t:'act', who:a, target:t, elem:mv.type });
  if (!mv.power){
    const self = { heal:1, atkUp:'str', defUp:'def', spdUp:'agi' }[mv.effect];
    if (mv.effect === 'heal'){ if (a.boss) a.healN = (a.healN || 0) + 1; const n = Math.min(a.max.hp - a.hp, Math.round(a.max.hp * (a.boss ? .12 : .35))); a.hp += n; ev.push({ t:'heal', who:a, n }); return ev; }
    if (self){ a.buff[self] = Math.min(BUFF_CAP, (a.buff[self] || 0) + .25); ev.push({ t:'msg', text:`Sube la ${STAT_NAME[self]} de ${a.name}.` }); return ev; }
    return moveEffect(B, a, t, mv, ev, true);
  }
  const r = moveHit(a, t, mv);
  if (r.miss){ ev.push({ t:'miss', who:t }, { t:'msg', text:`¡${t.name} lo esquiva!` }); return ev; }
  hurt(B, t, r.n, ev, { elem:mv.type });
  if (mv.effect === 'drain' && a.hp > 0){ const n = Math.min(a.max.hp - a.hp, Math.ceil(r.n / 2)); a.hp += n; ev.push({ t:'heal', who:a, n }); }
  else if (mv.effect && t.hp > 0 && RNG() * 100 < (mv.chance ?? 100)) moveEffect(B, a, t, mv, ev, false);
  return ev;
}
function moveEffect(B, a, t, mv, ev, sure){
  const st = { poison:'poison', sleep:'sleep', para:'para', conf:'conf', mute:'mute' }[mv.effect];
  if (st){ if (!sure || RNG() < .75) inflict(B, t, st, ev); else ev.push({ t:'msg', text:`${t.name} aguanta.` }); return ev; }
  const down = { atkDown:'str', defDown:'def', spdDown:'agi' }[mv.effect];
  if (down){ t.buff[down] = Math.max(-.5, (t.buff[down] || 0) - .2); ev.push({ t:'msg', text:`Baja la ${STAT_NAME[down]} de ${t.name}.` }); }
  return ev;
}
// IA enemiga: ataque normal o uno de sus movimientos
function foePlan(B, f){
  if (f.boss && bossDef(f.boss).mech){ const m = mechPlan(B, f); if (m) return m; }
  const lh = live(B.heroes); let t = pickOne(lh); if (!t) return null;
  if (f.ai === 'bruto' && RNG() < .4) t = lh.reduce((a, b) => b.hp < a.hp ? b : a);   // R2: el bruto remata al más flojo
  if (f.metal && RNG() < .33) return { actor:f, kind:'flee' };
  if (f.ai === 'pelmazo' && !f.boss && RNG() < .18) return { actor:f, kind:'idle' };
  const ok = k => MOVES[k] && (f.boss || f.mp >= mpCost(k));
  const mv = f.moves.filter(ok), heal = mv.find(k => MOVES[k].effect === 'heal');
  if (f.ai === 'curandero'){ const w = live(B.foes).filter(x => x.hp < x.max.hp * .5).sort((a, b) => a.hp / a.max.hp - b.hp / b.max.hp)[0];
    if (w && RNG() < .6) return { actor:f, kind:'cure', target:w }; }
  if (heal && f.hp < f.max.hp * .35 && (!f.boss || (f.healN || 0) < 2) && RNG() < .6) return { actor:f, kind:'move', move:heal, target:f };
  const pool = mv.filter(k => MOVES[k].effect !== 'heal' && !(MOVES[k].effect === 'mute' && lh.every(h => h.st.mute)));
  if (f.ai === 'mago' && pool.includes('sermon') && RNG() < .35){ const c = lh.find(h => !h.st.mute && h.mp > 0); if (c) return { actor:f, kind:'move', move:'sermon', target:c }; }
  if (pool.length && RNG() < (f.boss ? .65 : f.ai === 'mago' ? .7 : .4)) return { actor:f, kind:'move', move:pickOne(pool), target:t };
  return { actor:f, kind:'attack', target:t };
}
// fin de ronda: veneno
function endRound(B){
  const ev = mechRound(B); B.round++;
  for (const f of [...B.heroes, ...B.foes]) if (f.hp > 0 && f.st.poison){ const n = Math.max(1, Math.round(f.max.hp / (f.boss ? 25 : 10))); ev.push({ t:'msg', text:`${f.name} sufre por el veneno.` }); hurt(B, f, n, ev, { poison:true }); }
  for (const f of [...B.heroes, ...B.foes]) if (f.hp > 0 && f.st.mute && --f.st.mute <= 0){ delete f.st.mute; ev.push({ t:'msg', text:`${f.name} recupera la voz.` }); }
  for (const f of B.heroes) f.defending = false;
  for (const f of B.foes) f.defending = false;
  return ev;
}
const outcome = B => !live(B.heroes).length ? 'lose' : !live(B.foes).length ? 'win' : null;
function fleeChance(B){ if (B.boss || B.opts.trainer) return 0; const ha = Math.max(...live(B.heroes).map(f => eff(f, 'agi'))), fa = Math.max(...live(B.foes).map(f => eff(f, 'agi'))); return Math.min(.9, Math.max(.25, .55 + (ha - fa) / 120)); }
function rewards(B){ if (B.rew) return B.rew; const fs = B.foes.filter(f => !f.fled); return (B.rew = { xp:fs.reduce((a, f) => a + f.xp, 0), gold:fs.reduce((a, f) => a + f.gold, 0), drops:rollDrops(B) }); }
// vuelca el combate en los héroes y reparte la experiencia (dividida entre los que siguen en pie)
function settle(B, win){
  for (const f of B.heroes){ const h = f.ref; h.hp = f.hp; h.mp = f.mp; h.st = {}; if (f.st.poison) h.st.poison = 1; if (f.st.para) h.st.para = 1; }
  if (!win) return [];
  const { xp } = rewards(B), up = live(B.heroes), share = Math.ceil(xp / Math.max(1, up.length)), ups = [];
  for (const f of up){ const h = f.ref, before = { lvl:h.lvl, s:heroBase(h), spells:heroSpells(h), skills:heroSkills(h) };
    h.xp += share; while (h.lvl < 99 && h.xp >= xpFor(h.lvl + 1)) h.lvl++;
    if (h.lvl > before.lvl){ const s = heroBase(h), d = {}; for (const k of STATS) d[k] = s[k] - before.s[k]; h.hp += d.hp; h.mp += d.mp;
      ups.push({ h, lvl:h.lvl, d, from:before.s, to:s, from_lvl:before.lvl, learn:[...heroSpells(h).filter(k => !before.spells.includes(k)), ...heroSkills(h).filter(k => !before.skills.includes(k))] }); } }
  return ups;
}
function healHero(h){ const s = heroStats(h); h.hp = s.hp; h.mp = s.mp; h.st = {}; }

// ---------------- tácticas (combate automático y simulación) ----------------
const TACTICS = { todas:'¡A por todas!', cabeza:'Con cabeza', cuidaos:'Cuidaos', sinmagia:'Sin magia', manual:'Lo que yo diga' };
const estPhys = (a, d, mult = 1) => Math.max(1, (eff(a, 'str') / 2 - eff(d, 'def') / 4) * mult);
const estMag = (a, d, s) => s.power * (1 + eff(a, 'int') / 90) * elemMult(s.elem, d);
// mejor golpe contra un objetivo: [plan, daño estimado]
function bestHit(B, f, foes, useMp, frugal){
  const can = id => SPELLS[id].mp <= f.mp && (useMp || !SPELLS[id].mp);
  const own = [...heroSpells(f.ref), ...heroSkills(f.ref)].filter(can).map(id => [id, SPELLS[id]]).filter(([, s]) => ['mag', 'phys'].includes(s.kind));
  const bossFight = foes.some(x => x.boss), totalHp = foes.reduce((a, x) => a + x.hp, 0);
  let best = null;
  for (const t of foes){   // ataque normal: al que tenga menos vida (rematar) cuenta un poco más
    const v = Math.min(t.hp, estPhys(f, t)) * (1 + (t.hp <= estPhys(f, t) ? .3 : 0));
    if (!best || v > best[1]) best = [{ actor:f, kind:'attack', target:t }, v];
  }
  for (const [id, s] of own){
    const tg = s.target === 'all' ? foes : foes;
    const val = t => Math.min(t.hp, s.kind === 'mag' ? estMag(f, t, s) : estPhys(f, t, s.mult) * (1 + (s.crit || 0)));
    const v = s.target === 'all' ? foes.reduce((a, t) => a + val(t), 0) : Math.max(...tg.map(val));
    const t = s.target === 'all' ? 'all' : tg.reduce((a, b) => val(b) > val(a) ? b : a);
    // con cabeza: no gastar PM si el combate se gana a tortas o si el golpe normal ya basta
    if (frugal && !bossFight && (totalHp <= estPhys(f, foes[0]) * 2.2 * live(B.heroes).length || v < best[1] * 1.6)) continue;
    if (frugal && f.mp < f.max.mp * .3 && !bossFight) continue;
    if (v > best[1] * 1.05) best = [{ actor:f, kind:SPELLS[id] && f.ref && heroSpells(f.ref).includes(id) ? 'spell' : 'skill', id, target:t }, v];
  }
  return best[0];
}
function supportPlan(B, f, hpLine, useMp){
  const allies = B.heroes, low = live(allies).filter(a => a.hp < a.max.hp * hpLine).sort((a, b) => a.hp / a.max.hp - b.hp / b.max.hp);
  const ko = allies.filter(a => a.hp <= 0), mine = [...heroSpells(f.ref), ...heroSkills(f.ref)].filter(id => useMp && SPELLS[id].mp <= f.mp);
  const kindOf = id => heroSpells(f.ref).includes(id) ? 'spell' : 'skill';
  const rev = mine.find(id => SPELLS[id].kind === 'revive');
  if (ko.length && rev) return { actor:f, kind:kindOf(rev), id:rev, target:ko[0] };
  if (low.length){
    const group = mine.filter(id => SPELLS[id].kind === 'heal' && SPELLS[id].target === 'allies').sort((a, b) => SPELLS[b].power - SPELLS[a].power)[0];
    const one = mine.filter(id => SPELLS[id].kind === 'heal' && SPELLS[id].target === 'ally').sort((a, b) => SPELLS[a].power - SPELLS[b].power);
    if (group && low.length >= 2) return { actor:f, kind:kindOf(group), id:group, target:'all' };
    const need = low[0].max.hp - low[0].hp, pick = one.find(id => SPELLS[id].power * 1.2 >= need) || one[one.length - 1];
    if (pick) return { actor:f, kind:kindOf(pick), id:pick, target:low[0] };
  }
  const cure = mine.find(id => SPELLS[id].kind === 'cure'), sick = live(allies).find(a => a.st.sleep || a.st.para || a.st.conf);
  if (cure && sick) return { actor:f, kind:kindOf(cure), id:cure, target:sick };
  return null;
}
// objetos solo en apuros: alguien a < 25 % o caído y nadie más puede curarlo
function pinchItem(B, f){
  const bag = B.bag, has = k => bag[k] > 0, ko = B.heroes.find(a => a.hp <= 0), low = live(B.heroes).find(a => a.hp < a.max.hp * .25);
  if (ko && has('cafe')) return { actor:f, kind:'item', item:'cafe', target:ko };
  if (low){ const k = ['tortilla', 'bocata', 'tupper'].find(has); if (k) return { actor:f, kind:'item', item:k, target:low }; }
  return null;
}
function heroPlan(B, f, tactic = 'cabeza'){
  const p = heroPlan0(B, f, tactic), m = mechOf(B)[1];
  if (!m || tactic === 'manual') return p;
  if (B.warnAt === B.round + 1 && B.warnAt) return { actor:f, kind:'defend' };
  if (m.countdown && B.count === 1 && f.id === 'nico' && f.mp >= SPELLS.improvisar.mp) return { actor:f, kind:'skill', id:'improvisar', target:live(B.foes).find(x => x.boss) || live(B.foes)[0] };
  if (B.forbid && forbidden(B, p)) return B.forbid === 'item' ? bestHit(B, f, live(B.foes), true, false) : pinchItem(B, f) || { actor:f, kind:'attack', target:live(B.foes)[0] };
  if (m.regenHits && f.id === 'nico' && !(B.mechOff > B.round) && f.mp >= SPELLS.cuentas_claras.mp && heroSkills(f.ref).includes('cuentas_claras')) return { actor:f, kind:'skill', id:'cuentas_claras', target:'all' };
  return p;
}
function heroPlan0(B, f, tactic = 'cabeza'){
  const foes = live(B.foes); if (!foes.length) return { actor:f, kind:'defend' };
  const healers = live(B.heroes).filter(a => [...heroSpells(a.ref), ...heroSkills(a.ref)].some(id => SPELLS[id].kind === 'heal' && SPELLS[id].mp <= a.mp));
  if (tactic === 'todas') return supportPlan(B, f, .2, true) || bestHit(B, f, foes, true, false);
  if (tactic === 'cuidaos'){
    if (B.round === 0){ const buff = [...heroSkills(f.ref), ...heroSpells(f.ref)].find(id => SPELLS[id].kind === 'buff' && SPELLS[id].mp <= f.mp && (foes.some(x => x.boss) || foes.length >= 3));
      if (buff) return { actor:f, kind:heroSpells(f.ref).includes(buff) ? 'spell' : 'skill', id:buff, target:'all' }; }
    return supportPlan(B, f, .6, true) || (!healers.length && pinchItem(B, f)) || bestHit(B, f, foes, true, true);
  }
  if (tactic === 'sinmagia') return pinchItem(B, f) || bestHit(B, f, foes, false, true);
  return supportPlan(B, f, .4, true) || (!healers.length && pinchItem(B, f)) || bestHit(B, f, foes, true, true);
}

// ---------------- mecánicas de jefe (datos: GUION.bosses[id].mech) ----------------
// Primitivas genéricas: idleHeal, summon, fog, steal, fine, sleepWall, regenHits, mirror, alinear, tax, telegraph,
// hug, ace, interest, weather, forbid, cargo, countdown. Las usan el juego (party.js) y la simulación por igual.
function mechOf(B){ const b = live(B.foes).find(f => f.boss); const m = b && bossDef(b.boss).mech; return m ? [b, m] : [null, null]; }
const forbidden = (B, p) => p && (B.forbid === 'item' ? p.kind === 'item' : (p.kind === 'spell' || p.kind === 'skill'));
const fastestHero = B => live(B.heroes).reduce((a, b) => eff(b, 'agi') > eff(a, 'agi') ? b : a);
function mechBefore(B, p){
  const [b, m] = mechOf(B), a = p.actor; if (!m || a.side !== 'hero' || a.hp <= 0) return null;
  if (m.alinear && B.round % 2 === 1 && a === fastestHero(B)) return [{ t:'msg', text:`${b.name} alinea a ${a.name}: «Tú, a tu sitio. Este turno no.»` }];
  if (B.forbid && forbidden(B, p)) return [{ t:'msg', text:`DECRETO: prohibido ${B.forbid === 'item' ? 'usar objetos' : 'usar habilidades'} este turno. ${a.name} se queda quieto.` }];
  return null;
}
function mechAfter(B, p, ev){
  const [b, m] = mechOf(B), a = p.actor; if (!m && !B.foes.some(f => f.boss)) return;
  const dmg = ev.filter(e => e.t === 'dmg' && e.who.side === 'foe');
  if (a.side === 'hero'){
    const n = dmg.reduce((x, e) => x + e.n, 0); B.dmgBy = B.dmgBy || {}; B.dmgBy[a.id] = (B.dmgBy[a.id] || 0) + n;
    if (n > (B.topHit || 0)) B.topHit = n;
    if (b && dmg.some(e => e.who === b)) B.bossHit = true;
    if (p.id === 'improvisar') B.improvised = true;
    if (p.id === 'rebalanceo' && m?.ace){ B.aceOff = B.round + 3; ev.push({ t:'msg', text:'Soraya cuenta la mesa: «Dame un momentito… ya. El as está en la manga izquierda».' }); }
    if (m?.regenHits && p.id === m.regenHits.cancel){ B.mechOff = B.round + m.regenHits.off; ev.push({ t:'msg', text:'¡Cuentas Claras! La cuenta se reparte entre todos: el Presupuesto ya no puede abrir partidas nuevas.' }); }
    if (b && m?.regenHits && !(B.mechOff > B.round)){
      B.hits = (B.hits || 0) + dmg.filter(e => e.who === b).length;
      if (B.hits >= m.regenHits.hits){ B.hits = 0; const k = Math.min(b.max.hp - b.hp, Math.round(b.max.hp * m.regenHits.pct)); b.hp += k;
        ev.push({ t:'msg', text:'«¡Aparecen partidas nuevas!» El Presupuesto se infla.' }, { t:'heal', who:b, n:k }); }
    }
  }
}
function mechPlan(B, f){
  const m = bossDef(f.boss).mech, t = pickOne(live(B.heroes)); if (!t) return null;
  if (m.ace && (B.round + 1) % m.ace.every === 0 && !(B.aceOff > B.round)) return { actor:f, kind:'attack', target:t, ace:m.ace.mult };
  return null;
}
function mechRound(B){
  const ev = [], [b, m] = mechOf(B); if (!m) return ev;
  const r = B.round + 1, heroes = live(B.heroes), rand = () => pickOne(live(B.heroes));
  const big = (mult, who, text) => { ev.push({ t:'msg', text }); for (const h of who){ if (h.hp <= 0) continue;
    const n = Math.max(1, Math.round((eff(b, 'str') / 2 - eff(h, 'def') / 4) * mult * rollf(.9, 1.1) * (h.defending ? .3 : 1))); hurt(B, h, n, ev); } };
  if (m.telegraph){
    if (B.warnAt === r) big(m.telegraph.mult, heroes, `¡${m.telegraph.name}! Lo tenía en la agenda.`);
    else if (!B.warnAt || B.warnAt < r) if (r % m.telegraph.every === 1){ B.warnAt = r + 2; ev.push({ t:'msg', text:`${b.name} apunta en la agenda: «Dentro de dos turnos: ${m.telegraph.name}». (¡Defendeos ese turno!)` }); }
  }
  if (m.idleHeal && !B.bossHit){ const k = Math.min(b.max.hp - b.hp, Math.round(b.max.hp * m.idleHeal)); if (k){ ev.push({ t:'msg', text:'«De aquí no me muevo.» Nadie le ha tocado y se acomoda.' }, { t:'heal', who:b, n:k }); } }
  if (m.interest && !B.bossHit){ b.buff.str = Math.min(1.5, (b.buff.str || 0) + m.interest); ev.push({ t:'msg', text:`Nadie le paga: el interés del Almirante sube (+${Math.round(m.interest * 100)} % de ataque).` }); }
  if (m.summon && r % m.summon.every === 0){
    const dead = B.foes.find(f => !f.boss && f.hp <= 0);
    const fresh = dead || (B.foes.length < m.summon.max ? null : undefined);
    if (fresh !== undefined){ const nf = foeFighter(m.summon.sp, m.summon.lvl); if (dead) B.foes[B.foes.indexOf(dead)] = nf; else B.foes.push(nf);
      ev.push({ t:'msg', text:m.summon.text || `¡${b.name} llama a ${nf.name}!` }, { t:'summon', who:nf }); }
  }
  if (m.fog && r === 1){ for (const h of heroes) h.blind = 1; ev.push({ t:'msg', text:'Niebla de vapor por todo el andén: el grupo apenas ve dónde pega.' }); }
  if (m.steal && r % m.steal === 0){ const k = ['tupper', 'tortilla', 'bocata'].find(x => B.bag[x] > 0);
    if (k){ B.bag[k]--; const n = Math.min(b.max.hp - b.hp, Math.round(b.max.hp * .06)); ev.push({ t:'msg', text:`Julián os quita un ${ITEMS[k].name} de la mochila y se lo come. «Solo miro.»` }, { t:'heal', who:b, n }); } }
  if (m.fine && B.dmgBy){ const top = heroes.filter(h => B.dmgBy[h.id]).sort((x, y) => B.dmgBy[y.id] - B.dmgBy[x.id])[0];
    if (top){ ev.push({ t:'msg', text:`MULTA para ${top.name} por exceso de daño.` }); inflict(B, top, 'poison', ev); } }
  if (m.sleepWall && heroes.length > 1 && RNG() < m.sleepWall){ const h = pickOne(heroes.filter(x => !x.st.sleep)); if (h){ ev.push({ t:'msg', text:'¡POM, POM! Golpes en la pared.' }); inflict(B, h, 'sleep', ev); } }
  if (m.mirror && B.topHit){ const h = rand(); ev.push({ t:'msg', text:`Ariel revisa vuestro mejor golpe… y os lo devuelve corregido.` }); hurt(B, h, Math.max(1, Math.round(B.topHit * m.mirror)), ev); }
  if (m.hug && r % m.hug === 0){ const h = rand(); ev.push({ t:'msg', text:`¡Abrazo de oso de Tanis a ${h.name}!` }); inflict(B, h, 'para', ev); }
  if (m.weather && r % m.weather.every === 0){ const w = m.weather.list[(r / m.weather.every) % m.weather.list.length];
    b.types = [w.type]; B.weather = w.name; ev.push({ t:'msg', text:`El Coronel cambia el tiempo: ${w.name}. Ahora es de tipo ${w.type}.` }); }
  if (m.forbid){ B.forbid = r % 2 ? 'skill' : 'item'; ev.push({ t:'msg', text:`DECRETO del Comandante para el próximo turno: prohibido ${B.forbid === 'item' ? 'usar objetos' : 'usar habilidades'}.` }); }
  if (m.cargo && r % m.cargo === 0){ big(.9, heroes, '¡CARGO EN CUENTA! El Gran Recibo os pasa la factura a todos.');
    for (const h of live(B.heroes)){ const k = Math.round(h.mp * .3); h.mp -= k; } ev.push({ t:'msg', text:'Domiciliación: os quita un 30 % de los PM.' }); }
  if (m.countdown){
    B.count = B.count ?? m.countdown;
    if (B.count === 1){ if (B.improvised){ b.st.para = 1; b.buff.def = Math.max(-.5, (b.buff.def || 0) - .3); ev.push({ t:'msg', text:'¡Nico improvisa! El Día Uno no lo vio venir: el ciclo se rompe y se queda bloqueado.' }); }
      else { for (const h of live(B.heroes)) h.mp = 0; ev.push({ t:'msg', text:'El contador llega a 1. «Día 1.» Todos perdéis los PM.' }); }
      B.count = m.countdown; }
    else { B.count--; ev.push({ t:'msg', text:`El contador del Día Uno baja: ${B.count}.${B.count === 1 ? ' (Alguien tendrá que improvisar.)' : ''}` }); }
  }
  B.bossHit = false; B.dmgBy = {}; B.topHit = 0; B.improvised = false;
  return ev;
}
// cursor de un menú en rejilla de c columnas (se dibuja por filas): ↓/↑ = misma columna, fila siguiente/anterior (da la vuelta);
// ←/→ = dentro de la fila (da la vuelta sin saltar de fila). Con c = 1, ←/→ no mueven.
function gridMove(sel, k, c, n){
  const col = sel % c, row0 = sel - col, rowEnd = Math.min(row0 + c, n) - 1;
  if (k === 'down') return sel + c < n ? sel + c : col;
  if (k === 'up') return sel - c >= 0 ? sel - c : col + c * Math.floor((n - 1 - col) / c);
  if (c === 1) return sel;
  if (k === 'right') return sel < rowEnd ? sel + 1 : row0;
  if (k === 'left') return sel > row0 ? sel - 1 : rowEnd;
  return sel;
}
