// Ruta del guion v2: título → nueva partida → prólogo (mascota, se une Beni, Hugo, grieta del portal, trastero, Okupa)
// → capítulo 1 (Tetuán: tienda y equipo, misión de Leandro, farmacia, combates manuales y automáticos, subida de nivel,
// Cloacas del Canal, Rata Reina, se une Leandro, Don Anselmo cobra, fin de capítulo).
// SHORTCUT = atajo de prueba marcado en el log: solo si el grinding real no llega al nivel esperado en el tiempo dado.
export default async (h) => {
  const { page, log, shot, levelParty, policy, tap, talkTo, goMap, walkTo, settle, st, exportJSON, fail } = h;
  const G = (f, a) => page.evaluate(f, a);
  const flagged = f => G(f => !!window.__ML.G.flags[f], f);
  const lvl0 = () => G(() => window.__ML.G.heroes[0].lvl);
  // --- combates en el suelo de la mazmorra: el primero a mano (captura), el resto en automático x4
  const W = 'window.__ML.game.scene.getScene("World")';
  const floor = () => G(() => { const m = MAPS[window.__ML.G.map], out = [], c = m.enc?.floor ? '_' : '"'; m.tiles.forEach((r, y) => [...r].forEach((ch, x) => ch === c && out.push([x, y]))); return out; });
  const fightOnce = async (shotName) => {
    const tiles = await floor(), [gx, gy] = tiles[(Math.random() * tiles.length) | 0];
    await walkTo(gx, gy);
    for (let k = 0; k < 120; k++){
      if (await G(() => window.__ML.game.scene.isActive('Battle'))) break;
      const s = await st(); const d = await G(([x, y]) => { const w = window.__ML.game.scene.getScene('World'), c = w.map.enc?.floor ? '_' : '"';
        return [['right', 1, 0], ['left', -1, 0], ['down', 0, 1], ['up', 0, -1]].sort(() => Math.random() - .5).find(([, dx, dy]) => w.tileAt(x + dx, y + dy) === c && w.walkable(x + dx, y + dy) && !w.warpAt(x + dx, y + dy))?.[0]; }, [s.x, s.y]);
      if (!d) break; await tap(d, 90); await page.waitForTimeout(150);
    }
    if (shotName){ await page.waitForFunction(() => document.getElementById('pty'), null, { timeout:60000 }); await page.waitForTimeout(1200); await shot(shotName); }
    await settle(h.battlePick, 300000);
  };
  // equipo: compra lo mejor de las tiendas ya visitadas (como la sim); si falta dinero, SHORTCUT de dinero
  const gearUp = async () => log('equipo', await G(() => {
    const G0 = window.__ML.G, out = []; let topped = 0;
    const score = (id, it) => (it.str || 0) * (['leandro', 'vera'].includes(id) ? .6 : 1) + (it.def || 0) + (it.int || 0) * (['leandro', 'vera'].includes(id) ? 1.2 : .3) + (it.agi || 0) * .5 + (it.luck || 0) * .3;
    const keys = [...new Set(Object.values(STORY.npcs).filter(n => n.shop && G0.flags['enter:' + n.zone] && (!n.showIf || G0.flags[n.showIf])).flatMap(n => n.shop))];
    for (const h of G0.heroes) for (const k of keys){ const it = ITEMS[k]; if (it.kind !== 'equip' || !it.who.includes(h.id)) continue;
      const cur = ITEMS[h.eq[it.slot]]; if (cur && score(h.id, cur) >= score(h.id, it)) continue;
      if (keys.some(o => ITEMS[o].kind === 'equip' && ITEMS[o].slot === it.slot && ITEMS[o].who.includes(h.id) && score(h.id, ITEMS[o]) > score(h.id, it))) continue;   // solo lo mejor de cada hueco
      const cost = priceOf(k); if (G0.money < cost){ topped += cost - G0.money; G0.money = cost; }
      G0.money -= cost; h.eq[it.slot] = k; out.push(h.id + ':' + k); }
    for (const [k, n] of [['tortilla', 5], ['cafe', 2], ['tupper', 1], ['horchata', 3]]) if (keys.includes(k)) while ((G0.bag[k] || 0) < n){ const c = priceOf(k); if (G0.money < c){ topped += c - G0.money; G0.money = c; } G0.money -= c; G0.bag[k] = (G0.bag[k] || 0) + 1; }
    for (const h of G0.heroes) healHero(h);
    return out.join(' ') + (topped ? ` (SHORTCUT dinero +${topped} €)` : '');
  }));
  const grind = async (target, minutes) => {
    const t0 = Date.now(); let n = 0;
    while (Date.now() - t0 < minutes * 60000 && await lvl0() < target){ await G(() => healAll()); await fightOnce(); n++; }
    log('grinding real:', n, 'combates →', await G(() => window.__ML.G.heroes.map(x => x.id + ':' + x.lvl).join(' ')), '(SHORTCUT heal entre combates)');
    if (await lvl0() < target){ await levelParty(target); log('SHORTCUT level', target); }
  };
  if (process.env.FROM) return (await import('./route-capitulos.mjs')).default({ ...h, G, flagged, grind, gearUp, fightOnce });
  // --- piso
  await talkTo('leandro_casa'); log('mascota', await G(() => window.__ML.G.flags.starterId));
  if (await G(() => window.__ML.G.heroes.length) !== 2) fail('Beni no se une al elegir la mascota');
  await talkTo('hugo_casa'); log(await exportJSON());
  await talkTo('anselmo'); if (!await flagged('ch0:grieta')) fail('no salta la escena de la grieta');
  // la puerta de la calle sigue cerrada sin la Llave del Portal
  await goMap('trastero'); await shot('04-trastero');
  await fightOnce('05-combate-manual');
  if (await lvl0() < 2) log('aún nivel 1 tras el primer combate');
  policy.auto = true; await G(() => { window.__ML.G.speed = 4; });
  await fightOnce('06-combate-auto');
  await grind(5, 5);
  if (!await G(() => Object.keys(window.__ML.G.defeated).length)) fail('el Bestiario no registra derrotados');
  await G(() => healAll());
  await talkTo('boss_okupa'); await shot('07-tras-okupa');
  if (!await G(() => window.__ML.G.keys.includes('llave_portal'))) fail('no se consigue la Llave del Portal');
  // --- capítulo 1
  await goMap('casa'); await goMap('tetuan'); await shot('08-tetuan');
  let bought = 0;
  policy.pick = s => {
    if (/^Tienda/.test(s.title)) return bought ? 2 : 0;
    if (/^Comprar/.test(s.title)){ if (bought) return s.menu.length - 1; return s.menu.findIndex(t => /Tapa de cubo/.test(t)); }
    if (/Tapa de cubo/.test(s.title)){ bought = 1; return 0; }
    return null; };
  await talkTo('quiosco_tetuan'); policy.pick = null;
  if (await G(() => window.__ML.G.heroes[0].eq.shield) !== 'tapa_cubo') fail('la compra no equipa la Tapa de cubo'); else log('equipada tapa_cubo');
  // menú de equipo (captura)
  await tap('start');
  const pickMenu = async re => { await page.waitForFunction(r => [...document.querySelectorAll('#menu button')].some(x => new RegExp(r).test(x.textContent)), re.source, { timeout:10000 });
    const [i, cur] = await G(r => { const b = [...document.querySelectorAll('#menu button')]; return [b.findIndex(x => new RegExp(r).test(x.textContent)), b.findIndex(x => x.classList.contains('sel'))]; }, re.source);
    for (let k = 0; k < i - cur; k++) await tap('down', 10); await tap('a'); await page.waitForTimeout(300); };
  await pickMenu(/^Equipo/); await pickMenu(/Nico/); await page.waitForTimeout(500);
  if (!await G(() => !!document.getElementById('eqp'))) fail('no aparece la ficha de equipo'); await shot('09-equipo');
  for (let k = 0; k < 4; k++) await tap('b', 30); await settle(h.battlePick);
  await talkTo('leandro_lonja'); await talkTo('farma_tetuan');
  if (!await G(() => window.__ML.G.lastHeal?.map === 'tetuan')) fail('la farmacia no guarda el punto de regreso');
  await grind(8, 6);
  await goMap('cloacas'); await shot('10-cloacas');
  await grind(9, 3); await gearUp();
  for (let attempt = 0; attempt < 3 && !(await flagged('boss:rata_reina')); attempt++){
    await G(() => { const t = { nico:'cabeza', beni:'todas' }; for (const x of window.__ML.G.heroes) x.tac = t[x.id] || 'cabeza'; healAll(); }); log('heal before boss (attempt', attempt, ')');
    if ((await st()).map !== 'cloacas') await goMap('cloacas');
    await talkTo('boss_rata_reina');
  }
  await shot('11-tras-rata-reina'); log(await exportJSON());
  if (!await flagged('boss:rata_reina')) fail('no se gana a la Rata Reina');
  if (!await G(() => window.__ML.G.heroes.some(x => x.id === 'leandro'))) fail('Leandro no se une tras la Rata Reina');
  await goMap('tetuan'); await talkTo('casero_calle');
  if (!await flagged('ch1:casero_pagado')) fail('Don Anselmo no da por pagado el alquiler');
  if (!await flagged('qdone:q_mercado')) fail('la misión del Mercado no se completa');
  log('capítulo:', await G(() => currentChapter().title), await exportJSON());
  await (await import('./route-capitulos.mjs')).default({ ...h, G, flagged, grind, gearUp, fightOnce });
};
