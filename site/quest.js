'use strict';
// =====================================================================
//  MADRID LEYENDAS · motor de historia guiado por datos (site/guion.js):
//  condiciones, acceso a zonas, escenas, uniones/salidas del grupo,
//  misiones, objetos clave, vehículos, estado del mundo y «Charla».
//  No sabe nada de capítulos concretos: todo sale de GUION.
// =====================================================================
const COUNTERS = [...new Set(JSON.stringify(GUION).match(/count:[a-zñ_]+(?=>=)/g) || [])].map(c => c.slice(6));
function flagCond(f){
  if (f.startsWith('chapterBossBeaten:')){ const ch = chapterOfZone(f.slice(18)); return !!ch && flag(ch.end); }
  const m = f.match(/^count:(.+)>=(\d+)$/); if (m) return (G.counts?.[m[1]] || 0) >= +m[2];
  return flag(f);
}
function cond(c){
  if (c === true || c == null) return true; if (c === false) return false;
  if (c.all) return c.all.every(cond); if (c.any) return c.any.some(cond); if (c.not) return !cond(c.not);
  if (c.keyItem) return (G.keys || []).includes(c.keyItem);
  if (c.flag) return flagCond(c.flag);
  return false;
}
const chapterOfZone = z => GUION.chapters.find(c => c.zones.includes(z));
const zoneOf = mapId => MAPS[mapId]?.zone;
function zoneOpen(mapId){ const z = zoneOf(mapId); if (z === null) return false; if (!z || !GUION.zones[z]) return true; return cond(GUION.zones[z].access); }
function currentChapter(){ let cur = GUION.chapters[0]; for (const c of GUION.chapters) if (cond(c.start)) cur = c; return cur; }
const keyName = k => GUION.keyItems[k]?.name || k;
const shopMult = () => GUION.worldStates?.[G.world || 'normal']?.shopMult || 1;
const priceOf = k => Math.round(ITEMS[k].price * shopMult());
function countDefeat(sp){ for (const c of COUNTERS) if (c === 'vecinos' || (sp || '').includes(c)){ G.counts = G.counts || {}; G.counts[c] = (G.counts[c] || 0) + 1; } }

async function applyAfter(a = {}){
  for (const f of a.setFlags || []) setFlag(f);
  const give = [...(a.giveKeyItems || []), ...(a.keyItems || [])].filter(k => !G.keys.includes(k));
  for (const k of a.removeKeyItems || []) G.keys = G.keys.filter(x => x !== k);
  for (const k of give){ G.keys.push(k); sfx('badge'); await say(`Obtenéis: ${keyName(k)}.`); }
  if (a.worldState){ G.world = a.worldState; toast(a.worldState === 'normal' ? 'Madrid vuelve a ser Madrid' : 'Algo ha cambiado en Madrid…'); }
}
const sceneLine = l => say(l.text, CAST[l.cast] ? l.cast : null, CAST[l.cast]?.name);
// tras cada interacción: escenas, uniones, salidas, misiones y fin de capítulo (hasta que nada cambie)
async function tick(scene){
  for (let guard = 0; guard < 20; guard++){
    let changed = false;
    for (const [id, sc] of Object.entries(GUION.scenes)){
      if (id === 'intro' || id === 'final' || flag('scene:' + id) || !cond(sc.trigger)) continue;
      setFlag('scene:' + id); changed = true;
      for (const l of sc.lines) await sceneLine(l);
      await applyAfter(sc.after);
    }
    for (const id of HERO_ORDER){
      const H = HEROES[id], has = G.heroes.some(h => h.id === id);
      if (!has && H.join !== undefined && H.join !== true && !flag('left:' + id) && cond(H.join)){ await joinHero(id); changed = true; }
      if (has && H.leave && cond(H.leave)){ G.heroes = G.heroes.filter(h => h.id !== id); setFlag('left:' + id); await say(`${H.name} se despide del grupo. «Nos vemos, que esto ya no es cosa mía.»`); changed = true; }
    }
    for (const [id, q] of Object.entries(GUION.quests)){
      if (flag('qdone:' + id) || !flag('talk:' + q.giver) || !q.steps.every(s => cond(s.done))) continue;
      setFlag('qdone:' + id); setFlag('q:' + id.replace(/^s?q_/, '') + '_done'); changed = true;
      sfx('badge'); await say(`Misión cumplida: «${q.title}».`);
      const r = q.reward || {};
      if (r.item && ITEMS[r.item]){ G.bag[r.item] = (G.bag[r.item] || 0) + 1; await say(`Recibís ${ITEMS[r.item].name}.`); }
      if (r.gold){ G.money += r.gold; await say(`Recibís ${r.gold} €.`); }
      await applyAfter({ setFlags:r.flag ? [r.flag] : [], keyItems:[...(r.keyItems || []), ...(r.keyItem ? [r.keyItem] : [])] });
      if (r.join && !G.heroes.some(h => h.id === r.join) && HEROES[r.join]) await joinHero(r.join);
    }
    for (const ch of GUION.chapters) if (ch.end && flag(ch.end) && !flag('chend:' + ch.id)){
      setFlag('chend:' + ch.id); changed = true; Music.jingle('capitulo'); const r = GUION.rituals?.chapterEnd;
      if (r) await say(r.pattern, r.cast, CAST[r.cast]?.name);
    }
    if (GUION.scenes.final && cond(GUION.scenes.final.trigger) && !flag('campeon')){ await ending(scene); return; }
    if (!changed) break;
  }
  scene?.refreshNpcs?.();
}

// ---------------- menús de historia ----------------
// Misiones: «Cómo continuar» (objetivo + ruta + ver en el mapa) y cada misión con pasos hechos/pendientes y dónde se hace cada uno
async function howToContinue(){
  const o = guideRefresh().obj;
  if (!o) return say('No hay objetivo pendiente. Explorad Madrid y hablad con la gente.');
  const l = o.loc, here = l && l.map === G.map, rt = l && MAPS[l.map] && !here ? routeNames(G.map, l.map) : null;
  const lines = [`Ahora toca: ${o.text}.`, o.where ? `Dónde: ${o.where}.` : 'Preguntad por el barrio: alguien sabrá.'];
  if (here) lines.push('Está en esta misma zona: seguid la flecha dorada.'); else if (rt && rt.length > 1) lines.push('Ruta: ' + rt.join(' → ') + '.');
  if (!guideOn()) lines.push('(La flecha está apagada: Menú → Guía.)');
  await say(lines);
  if (l && window.__ML) { const i = await choose(['Ver en el mapa', 'Vale'], { title:'Cómo continuar' }); if (i === 0) await worldMap(window.__ML.game.scene.getScene('World')); }
}
async function questMenu(){
  const qs = Object.entries(GUION.quests).filter(([, q]) => flag('talk:' + q.giver));
  for (;;){
    const i = await choose([{ label:'▶ Cómo continuar' }, ...qs.map(([id, q]) => ({ label:(q.main ? '★ ' : '') + q.title, right:flag('qdone:' + id) ? 'hecha' : `${q.steps.filter(s => cond(s.done)).length}/${q.steps.length}` }))], { title:'Misiones', style:{ minWidth:'60%' } });
    if (i < 0) return;
    if (i === 0){ await howToContinue(); continue; }
    const [id, q] = qs[i - 1], done = flag('qdone:' + id);
    const pend = q.steps.find(s => !cond(s.done));
    await say([q.steps.map(s => { const w = cond(s.done) ? '' : stepWhere(s).how; return `${cond(s.done) ? '✔' : '·'} ${s.text}${w ? ' → ' + w : ''}`; }).join('\n'),
      done ? 'Misión cumplida.' : pend ? `Cómo continuar: ${pend.text}${stepWhere(pend).how ? ' → ' + stepWhere(pend).how : ''}.` : `Hablad con ${npcName(q.giver)} (${placeShort(_npcAt[q.giver]?.map)}) para cerrarla.`]);
  }
}
async function chatMenu(){
  const z = zoneOf(G.map), chat = GUION.partyChat?.[z], done = flagCond('chapterBossBeaten:' + z);
  const lines = activeTeam().map(h => { const c = chat?.[h.id]; const t = c && (done ? c.after : c.before || c.after); return t ? { cast:h.id, text:t } : null; }).filter(Boolean);
  if (!lines.length) return say('Nadie tiene nada que decir aquí. Raro.');
  for (const l of lines) await say(l.text, l.cast, HEROES[l.cast].name);
}
function travelSpots(){
  const seen = new Set();
  return Object.entries(MAPS).filter(([id, m]) => { const z = m.zone, gz = GUION.zones[z]; if (!gz || seen.has(z) || !['town', 'hub'].includes(gz.kind) || !flag('enter:' + z) || !zoneOpen(id)) return false; seen.add(z); return true; })
    .map(([id]) => { const w = Object.values(MAPS).flatMap(m => m.warps || []).find(x => x.to === id); return { id, name:GUION.zones[MAPS[id].zone].name || MAPS[id].name, x:w?.tx ?? MAPS[id].start?.x ?? 1, y:w?.ty ?? MAPS[id].start?.y ?? 1 }; });
}
async function travelMenu(scene){
  const veh = Object.values(GUION.vehicles || {}).filter(v => cond(v.unlock));
  if (!veh.length) return say('Aún no tenéis cómo moveros rápido por Madrid.');
  const spots = travelSpots().filter(s => s.id !== G.map);
  if (!spots.length) return say('No hay otro sitio conocido al que ir.');
  const i = await choose(spots.map(s => ({ label:s.name })), { title:`Viajar · ${veh.map(v => v.name).join(', ')}` });
  if (i < 0) return;
  scene.loadMap(spots[i].id, spots[i].x, spots[i].y, 'down');
}
async function keysMenu(){
  if (!G.keys.length) return say('Aún no tenéis ningún objeto clave.');
  const i = await choose(G.keys.map(k => ({ label:keyName(k) })), { title:'Objetos clave' });
  if (i >= 0) await say(GUION.keyItems[G.keys[i]]?.desc || keyName(G.keys[i]));
}
// el bicho del piso: mascota que no combate (el grupo es de héroes)
async function chooseMascot(){
  const ids = (GUION.heroes.nico?.signature || 'excelin|farolin|canita').split('|').filter(s => SPECIES[s]);
  for (;;){
    const i = await choose(ids.map(s => ({ html:`<img src="${iconURL(s)}" style="width:1.6em;vertical-align:middle;image-rendering:pixelated"> ${esc(SPECIES[s].name)}` })), { title:'El bicho del piso (mascota)', cancel:false });
    await say(SPECIES[ids[i]].dex || '');
    if (await choose(['¡Este!', 'Mejor otro'], { title:`¿${SPECIES[ids[i]].name}?`, cancel:false }) === 0){
      G.flags.starterId = ids[i]; setFlag('starter'); sfx('catch');
      return say(`${SPECIES[ids[i]].name} se queda en el piso como mascota. No pelea, pero anima.`);
    }
  }
}
