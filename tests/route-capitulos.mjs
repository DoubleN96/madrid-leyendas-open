// Ruta de los capítulos 2-9 y el epílogo (sigue a route.mjs). Mismas reglas: combates reales en cada mazmorra,
// jefes en automático con «buenas tácticas»; los atajos quedan marcados como SHORTCUT en el log:
//   · SHORTCUT level: subir al grupo al nivel esperado del jefe (+2) en vez de horas de grinding
//   · SHORTCUT dinero: completar lo que falte para el mejor equipo de las tiendas ya abiertas
//   · SHORTCUT teleport: volver al mapa del jefe tras perder (la farmacia puede estar a varias zonas)
// Al acabar cada capítulo guarda el estado en tests/shots/state-<cap>.json; FROM=<cap> arranca desde ahí.
import fs from 'node:fs';
const SHOTS = new URL('./shots/', import.meta.url).pathname;
export default async (h) => {
  const { page, log, shot, levelParty, policy, talkTo, goMap, st, exportJSON, fail, G, flagged, gearUp, fightOnce, settle, battlePick } = h;
  const keyed = k => G(k => window.__ML.G.keys.includes(k), k);
  const lvl0 = () => G(() => window.__ML.G.heroes[0].lvl);
  const path = async (...maps) => { for (const m of maps) await goMap(m); };
  // el grupo activo como en la sim: Nico, Vera y después los últimos en unirse
  const partyOrder = () => G(() => { const H = window.__ML.G.heroes, K = Object.keys(HEROES), rank = h => h.id === 'nico' ? -100 : h.id === 'vera' ? -99 : -K.indexOf(h.id);
    window.__ML.G.heroes = [...H].sort((a, b) => rank(a) - rank(b)); return window.__ML.G.heroes.slice(0, 4).map(h => h.id).join('+'); });
  const tactics = async () => { log('grupo', await partyOrder()); await tactics0(); };
  const tactics0 = () => G(() => { const t = { nico:'cabeza', beni:'todas', leandro:'todas', vera:'cuidaos' }; for (const x of window.__ML.G.heroes) x.tac = t[x.id] || 'cabeza'; });
  const check = async (cond, msg) => { if (!await cond) fail(msg); };
  // un combate real en la mazmorra + nivel del jefe (SHORTCUT) + equipo
  const prep = async (lvl, fights = 1) => {
    for (let i = 0; i < fights; i++){ await G(() => healAll()); await fightOnce(); }
    if (await lvl0() < lvl){ await levelParty(lvl); log('SHORTCUT level', lvl, await G(() => window.__ML.G.heroes.map(x => x.id + ':' + x.lvl).join(' '))); }
    await gearUp(); await tactics();
  };
  const arrival = to => G(to => { const w = Object.values(MAPS).flatMap(m => m.warps || []).find(w => w.to === to); return [w.tx, w.ty]; }, to);
  const boss = async (map, npc, flagName, shotName) => {
    for (let k = 0; k < 3 && !(await flagged(flagName)); k++){
      if ((await st()).map !== map){ const [x, y] = await arrival(map); await G(([m, x, y]) => window.__ML.game.scene.getScene('World').loadMap(m, x, y, 'up'), [map, x, y]); await settle(battlePick); log('SHORTCUT teleport a', map); }
      await G(() => healAll()); await tactics(); log('jefe', npc, 'intento', k + 1);
      if (shotName && k === 0){ // captura del combate del jefe a mitad
        const pr = talkTo(npc).catch(e => e);
        await page.waitForFunction(() => window.__ML.game.scene.isActive('Battle') && document.getElementById('pty'), null, { timeout:120000 }).catch(() => {});
        await page.waitForTimeout(2500); await shot(shotName); await pr;
      } else await talkTo(npc);
    }
    await check(flagged(flagName), `no se gana a ${npc} (${flagName})`); log(await exportJSON());
  };
  const snap = async ch => { fs.writeFileSync(SHOTS + `state-${ch}.json`, await G(() => JSON.stringify(window.__ML.G))); log('== fin', ch, await G(() => currentChapter().title)); };
  // test: elige la respuesta buena de cualquier quiz del guion
  const withQuiz = async fn => { const answers = {};
    for (const n of await G(() => Object.values(GUION.npcs).filter(n => n.quiz).flatMap(n => n.quiz.qs.map(([q, , g]) => [q, g])))) answers[n[0]] = n[1];
    policy.pick = s => answers[s.title] ?? null; try { await fn(); } finally { policy.pick = null; } };

  const FROM = process.env.FROM, order = ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9'];
  if (FROM){ const s = fs.readFileSync(SHOTS + `state-${FROM}.json`, 'utf8');
    await G(s => { const g = JSON.parse(s); Object.assign(window.__ML.G, g); window.__ML.game.scene.getScene('World').loadMap(g.map, g.x, g.y, g.dir); }, s); await settle(battlePick);
    log('SHORTCUT: estado cargado de', FROM, await exportJSON()); }
  const run = ch => !FROM || order.indexOf(ch) > order.indexOf(FROM);
  if (!FROM) await snap('ch1');

  // ---------- cap. 2 · Chamberí ----------
  if (run('ch2')){
    await goMap('castellana'); await talkTo('soraya_banco');
    await path('azca', 'chamberi'); await shot('20-ch2-chamberi');
    await goMap('gym_julian'); await shot('21-ch2-estacion');
    await prep(13, 2);
    await boss('gym_julian', 'julian', 'boss:revisor_eterno', '22-ch2-jefe');
    await check(flagged('boss:julian'), 'Julián no cae antes del Revisor');
    await check(keyed('bonometro'), 'no hay Bonometro'); await check(G(() => window.__ML.G.heroes.some(x => x.id === 'soraya')), 'Soraya no se une');
    await snap('ch2');
  }
  // ---------- cap. 3 · Lavapiés ----------
  if (run('ch3')){
    await path('chamberi', 'lavapies'); await shot('30-ch3-lavapies');
    await talkTo('vera_portal'); await talkTo('saul_nave');
    await prep(15, 1);
    for (const r of ['recluta_guitarra', 'recluta_altavoz', 'recluta_trompeta']){ await G(() => healAll()); await talkTo(r); }
    await check(flagged('q:instrumentos_done'), 'los tres instrumentos no abren la Sala');
    await goMap('gym_saul'); await shot('31-ch3-sala');
    for (const b of ['barril_1', 'barril_2', 'barril_3']) await talkTo(b);
    await prep(18, 1);
    await boss('gym_saul', 'boss_vecino_silencio', 'boss:vecino_silencio', '32-ch3-jefe');
    await check(flagged('veh:furgo'), 'no se consigue la Furgo'); await check(G(() => window.__ML.G.heroes.some(x => x.id === 'vera')), 'Vera no se une');
    await goMap('lavapies'); await talkTo('saul_nave'); await check(flagged('qdone:sq_nave'), 'misión de los barriles sin cerrar');
    await snap('ch3');
  }
  // ---------- cap. 4 · la Furgo, Peñafría y las Escuelas ----------
  if (run('ch4')){
    await path('chamberi', 'azca', 'castellana', 'tetuan'); await talkTo('bodeguero'); await check(keyed('ron_legendario'), 'sin Ron Legendario');
    await goMap('carretera'); await shot('40-ch4-carretera');
    await talkTo('lola_carretera'); await check(G(() => window.__ML.G.heroes.some(x => x.id === 'lola')), 'Lola no se une en la carretera');
    await talkTo('mercadillo'); await talkTo('material');
    await goMap('penafria'); await talkTo('patriarca'); await check(flagged('ch4:peaje'), 'el Patriarca no deja pasar');
    await shot('41-ch4-penafria');
    for (const n of ['peña_cocinera', 'peña_obra', 'abuelo_escuela', 'vecino_nuevo', 'charanga', 'leyenda_penafria', 'peña_lista', 'farma_penafria']) await talkTo(n);
    await check(flagged('q:peña_reunida'), 'la lista de la peña no se cierra');
    await path('escuelas'); await shot('42-ch4-escuelas'); await prep(19, 1);
    await goMap('escuelas_sotano'); await prep(21, 1);
    await boss('escuelas_sotano', 'boss_presupuesto', 'boss:presupuesto', '43-ch4-jefe');
    await check(keyed('baldosa_4'), 'sin Baldosa IV');
    await snap('ch4');
  }
  // ---------- cap. 5 · Sol y Palacio (el giro) ----------
  if (run('ch5')){
    if ((await st()).map === 'escuelas_sotano') await path('escuelas', 'penafria');
    await path('carretera', 'tetuan', 'sol'); await shot('50-ch5-sol');
    await talkTo('alba_notaria'); await check(keyed('acta'), 'sin Acta');
    await goMap('palacio'); await shot('51-ch5-palacio'); await prep(23, 1);
    await goMap('gym_octavio'); await boss('gym_octavio', 'ariel', 'boss:ariel');
    await goMap('palacio'); await prep(26, 0);
    await boss('palacio', 'octavio', 'boss:octavio', '52-ch5-jefe');
    await check(flagged('ch5:giro'), 'no salta el giro'); await check(G(() => window.__ML.G.world === 'dia_uno'), 'el mundo no cambia al Día 1');
    await check(G(() => window.__ML.G.heroes.some(x => x.id === 'octavio')), 'Octavio no se une como invitado');
    await snap('ch5');
  }
  // ---------- cap. 6 · Salamanca ----------
  if (run('ch6')){
    await path('sol', 'tetuan', 'carretera', 'gym_elias'); await shot('60-ch6-bazar'); await prep(27, 1);
    await boss('gym_elias', 'elias', 'boss:elias_madre');
    await path('carretera', 'moncloa'); await shot('61-ch6-salamanca');
    await withQuiz(() => talkTo('tio_autoescuela')); await check(flagged('q:test_ok'), 'no se aprueba el teórico');
    await goMap('gym_ariel'); await shot('62-ch6-catacumbas'); await prep(29, 1);
    await boss('gym_ariel', 'boss_general_agenda', 'boss:general_agenda', '63-ch6-jefe');
    await check(keyed('carnet'), 'sin Carnet'); await check(flagged('qdone:q_carnet'), 'misión del carnet sin cerrar');
    await check(G(() => !window.__ML.G.heroes.some(x => x.id === 'octavio')), 'Octavio no se despide');
    await snap('ch6');
  }
  // ---------- cap. 7 · Torrevieja ----------
  if (run('ch7')){
    await path('moncloa', 'carretera', 'torrevieja'); await prep(30, 0);
    await boss('torrevieja', 'tanis', 'beat:tanis');
    await shot('70-ch7-torrevieja');
    await talkTo('fermin_puerto'); await withQuiz(() => talkTo('contable_puerto')); await check(flagged('q:bote_ok'), 'el bote no cuadra');
    await goMap('casino'); await boss('casino', 'rodolfo', 'boss:rodolfo', '71-ch7-casino');
    await path('torrevieja', 'laguna'); await shot('72-ch7-laguna'); await prep(32, 1);
    await goMap('barco'); await prep(34, 1);
    await boss('barco', 'boss_almirante', 'boss:almirante', '73-ch7-jefe');
    await check(keyed('vuelo'), 'sin Vuelo Low-Cost'); await check(G(() => window.__ML.G.heroes.some(x => x.id === 'fermin')), 'Fermín no se une');
    await snap('ch7');
  }
  // ---------- cap. 8 · Bali ----------
  if (run('ch8')){
    await path('laguna', 'torrevieja', 'bali'); await shot('80-ch8-bali');
    await talkTo('mauro_villa'); await talkTo('moto_bali'); await check(flagged('veh:moto'), 'no se alquila la moto');
    await goMap('arrecife'); await shot('81-ch8-arrecife');
    await talkTo('guia_buceo'); await check(flagged('boss:arrecife_done'), 'no se cruza el arrecife');
    await path('bali', 'templo_monos'); await shot('82-ch8-templo'); await prep(36, 1);
    await boss('templo_monos', 'boss_coronel_monzon', 'boss:coronel_monzon', '83-ch8-jefe');
    await check(keyed('baldosa_6'), 'sin Baldosa VI'); await check(G(() => window.__ML.G.heroes.some(x => x.id === 'teo')), 'Teo no se une');
    await snap('ch8');
  }
  // ---------- cap. 9 · Kilómetro Cero, la Torre y el epílogo ----------
  if (run('ch9')){
    await path('bali', 'torrevieja', 'carretera', 'tetuan', 'sol'); await shot('90-ch9-sol');
    await talkTo('anselmo_guardian'); await check(keyed('baldosa_cero'), 'no se forma la Baldosa Cero');
    await goMap('torre'); await shot('91-ch9-torre'); await prep(39, 1);
    await goMap('torre_6'); await check(G(() => window.__ML.G.heroes.some(x => x.id === 'hugo')), 'Hugo no se une en la planta 6');
    await prep(40, 1);
    await goMap('torre_12'); await prep(40, 0);
    await boss('torre_12', 'boss_comandante', 'boss:comandante', '92-ch9-comandante');
    await prep(44, 0);
    await boss('torre_12', 'boss_dia_uno_1', 'boss:dia_uno_2', '93-ch9-dia-uno');
    await check(flagged('fin'), 'no salta el final');
    await check(G(() => window.__ML.G.map === 'verbena'), 'el epílogo no lleva a la verbena');
    await shot('94-epilogo-verbena');
    await talkTo('verbena_lola'); await talkTo('verbena_leandro'); await talkTo('verbena_casero');
    await check(flagged('fin:epilogo'), 'Don Anselmo no cierra el epílogo');
    await shot('95-fin'); await snap('ch9');
  }
};
