'use strict';
// =====================================================================
//  MADRID LEYENDAS · guía del jugador. TODO sale de GUION (zones.access, keyItems, npcs.give,
//  quests.steps, bosses, chapters): ni un solo capítulo escrito a mano.
//    · de dónde sale cada objeto/condición y a dónde ir (itemSource / flagSource / missing)
//    · objetivo activo (HUD), ruta por warps y flecha/brillo hacia el destino
//    · mensaje de puerta bloqueada («os falta X → Y, Z»)
//  Mismo contrato que debe replicar la versión Unreal (lógica pura sobre el guion).
// =====================================================================
const SMALL = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'en', 'a', 'al', 'con']);
const nice = s => String(s || '').toLowerCase().split(' ').map((w, i) => i && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const npcName = id => nice(GUION.npcs[id]?.name || id);
const placeShort = m => String(GUION.zones[MAPS[m]?.zone]?.name || MAPS[m]?.name || m).split(/ [·→] /)[0];
const placeFull = m => GUION.zones[MAPS[m]?.zone]?.name || MAPS[m]?.name || m;

// ---- índices del mundo (mapas, NPC, warps) ----
const _npcAt = {}, _adj = {};
for (const [mid, m] of Object.entries(MAPS)){
  for (const p of m.npcs || []) _npcAt[p.id] = _npcAt[p.id] || { map:mid, x:p.x, y:p.y, npc:p.id };
  _adj[mid] = (m.warps || []).filter(w => MAPS[w.to]).map(w => ({ to:w.to, x:w.x, y:w.y, tx:w.tx, ty:w.ty }));
}
const zoneMap = z => Object.keys(MAPS).find(id => MAPS[id].zone === z && !['gym', 'interior'].includes(MAPS[id].theme)) || Object.keys(MAPS).find(id => MAPS[id].zone === z);
// camino más corto entre mapas por los warps (solo por zonas abiertas, salvo el destino); devuelve [{map, via}] sin el origen
function route(from, to, openOnly = true){
  if (from === to) return [];
  const prev = { [from]: null }, q = [from];
  while (q.length){
    const m = q.shift();
    for (const w of _adj[m] || []){
      if (w.to in prev || (openOnly && w.to !== to && !zoneOpen(w.to))) continue;
      prev[w.to] = { m, w }; if (w.to === to){ const out = []; for (let k = to; prev[k]; k = prev[k].m) out.unshift({ map:k, via:prev[k].w }); return out; }
      q.push(w.to);
    }
  }
  return null;
}
const distTo = (from, to) => { const r = route(from, to) || route(from, to, false); return r ? r.length : 99; };

// ---- de dónde sale cada cosa ----
const _loc = (id, what, text) => ({ what, loc:_npcAt[id] || null, who:id, text });
function bossLoc(b){
  const id = Object.keys(GUION.npcs).find(i => GUION.npcs[i].trainer?.boss === b);
  if (id && _npcAt[id]) return _npcAt[id];
  const z = GUION.bosses[b]?.zone; return z ? { map:zoneMap(z) } : null;
}
const locText = l => !l ? '' : l.npc ? `${npcName(l.npc)}, ${placeShort(l.map)}` : placeShort(l.map);
function stepOwner(f){ for (const q of Object.values(GUION.quests)) for (const s of q.steps) if (s.done?.flag === f || s.done?.keyItem === f) return { q, s }; return null; }
function itemSource(k){
  const cands = [];
  for (const [id, n] of Object.entries(GUION.npcs)){ const g = n.give; if (g && (g.keyItem === k || g.keyItems?.includes(k)) && _npcAt[id]) cands.push({ loc:_npcAt[id], how:'a' }); }
  if (!cands.length) for (const [id, q] of Object.entries(GUION.quests)){ const r = q.reward || {}; if (r.keyItem === k || r.keyItems?.includes(k)) cands.push({ loc:_npcAt[q.giver] || null, how:`completa «${q.title}»` }); }
  if (!cands.length) for (const [b, bo] of Object.entries(GUION.bosses)) if (bo.onWin?.keyItems?.includes(k)) cands.push({ loc:bossLoc(b), how:`derrota a ${bo.name}` });
  cands.sort((a, b) => (a.loc ? distTo(G.map, a.loc.map) : 99) - (b.loc ? distTo(G.map, b.loc.map) : 99));
  return cands[0] || null;
}
function flagSource(f){
  let m = f.match(/^(boss|talk|beat|enter):(.+)$/);
  if (m){
    const [, t, x] = m;
    if (t === 'boss') return { what:`Derrotar a ${GUION.bosses[x]?.name || x}`, loc:bossLoc(x) };
    if (t === 'talk') return { what:`Hablar con ${npcName(x)}`, loc:_npcAt[x] };
    if (t === 'beat') return { what:`Derrotar a ${npcName(x)}`, loc:_npcAt[x] };
    const mp = MAPS[x] ? x : zoneMap(x); return { what:`Llegar a ${placeShort(mp)}`, loc:mp ? { map:mp } : null };
  }
  if ((m = f.match(/^count:(.+)>=(\d+)$/))){ const o = stepOwner(f); return { what:o ? o.s.text : `Reunir ${m[2]} ${m[1]}`, loc:o ? _npcAt[o.q.giver] : null }; }
  for (const q of Object.values(GUION.quests)) if (q.reward?.flag === f) return { what:`Completar «${q.title}»`, loc:_npcAt[q.giver] };
  for (const [b, bo] of Object.entries(GUION.bosses)) if (bo.onWin?.setFlags?.includes(f)) return { what:`Derrotar a ${bo.name}`, loc:bossLoc(b) };
  for (const [id, n] of Object.entries(GUION.npcs)) if (n.setFlag === f) return { what:`Hablar con ${npcName(id)}`, loc:_npcAt[id] };
  const o = stepOwner(f); if (o) return { what:o.s.text, loc:_npcAt[o.q.giver] };
  return { what:null, loc:null };
}
// lo que falta de una condición del guion: [{ what, loc }] (all → todo lo que falte; any → la alternativa más cercana)
function missing(c){
  if (c === true || c == null || cond(c)) return [];
  if (c.all) return c.all.flatMap(missing);
  if (c.any){ const alts = c.any.map(missing).filter(a => a.length); alts.sort((a, b) => Math.min(...a.map(x => x.loc ? distTo(G.map, x.loc.map) : 99)) - Math.min(...b.map(x => x.loc ? distTo(G.map, x.loc.map) : 99))); return alts[0] || []; }
  if (c.keyItem){ const s = itemSource(c.keyItem); return [{ what:keyName(c.keyItem), loc:s?.loc || null, how:s?.how === 'a' ? '' : s?.how || '' }]; }
  if (c.flag){ const s = flagSource(c.flag); return s.what ? [{ what:s.what, loc:s.loc }] : []; }
  return [];
}
const fmtMissing = list => list.map(x => `${x.what}${x.loc || x.how ? ' → ' + (x.how ? x.how + (x.loc ? ' · ' : '') : '') + locText(x.loc) : ''}`).join('\n');

// puerta cerrada: qué falta y dónde conseguirlo (+ lo que pedirán al llegar, si el guion lo dice)
function blockedLines(mapId){
  const z = zoneOf(mapId), name = placeShort(mapId);
  if (z === null || !GUION.zones[z]) return ['Está cerrado. Por debajo de la puerta huele a cocido.'];
  const need = missing(GUION.zones[z].access), have = new Set(need.map(n => n.what));
  const extra = [];   // misiones principales cuyo dador vive allí y piden objetos clave: «allí os pedirán…»
  for (const [qid, q] of Object.entries(GUION.quests)){
    if (!q.main || flag('qdone:' + qid)) continue;
    if (zoneOf(_npcAt[q.giver]?.map) !== z) continue;
    for (const s of q.steps) if (s.done?.keyItem && !cond(s.done) && !have.has(keyName(s.done.keyItem))) extra.push(...missing(s.done));
  }
  const L = [`Todavía no podéis pasar a ${name}.`];
  if (need.length) L.push('Os falta:\n' + fmtMissing(need));
  else L.push('Aún no es el momento. Seguid el objetivo de la misión (Menú → Misiones → Cómo continuar).');
  if (extra.length) L.push('Y allí os pedirán:\n' + fmtMissing(extra));
  return L;
}

// ---- objetivo activo ----
const guideOn = () => G?.guide !== false;
function stepAtom(s){ return s.done; }
function stepWhere(s){ const m = missing(stepAtom(s))[0]; return m ? { loc:m.loc, how:locText(m.loc) + (m.how ? ` (${m.how})` : '') } : { loc:null, how:'' }; }
function activeQuests(){   // misiones principales por orden de guion, la actual primero
  const ch = GUION.chapters.indexOf(currentChapter());
  return Object.entries(GUION.quests).filter(([id, q]) => q.main && !flag('qdone:' + id) && (q.chapter ?? 0) <= ch);
}
// → { text, where, loc:{map,x?,y?}, quest } | null.  Si el sitio del objetivo está cerrado, el objetivo pasa a ser lo que falta para abrirlo.
function objective(){
  if (!G) return null;
  const aq = activeQuests(); if (!aq.length) return null;
  const [id, q] = aq[0];
  let text, loc, how = '';
  if (!flag('talk:' + q.giver)){ text = `Habla con ${npcName(q.giver)}`; loc = _npcAt[q.giver]; }
  else { const st = q.steps.find(s => !cond(s.done)); if (!st) return { text:`Habla con ${npcName(q.giver)}`, where:locText(_npcAt[q.giver]), loc:_npcAt[q.giver], quest:id };
    text = st.text; const w = stepWhere(st); loc = w.loc; }
  for (let i = 0; i < 4 && loc && MAPS[loc.map] && !zoneOpen(loc.map) && MAPS[loc.map].zone; i++){   // destino cerrado → ir a por lo que falta
    const m = missing(GUION.zones[MAPS[loc.map].zone]?.access)[0]; if (!m || !m.loc) break;
    text = `Consigue ${m.what}`; loc = m.loc;
  }
  return { text, where:locText(loc), loc, quest:id };
}
// siguiente pasito físico hacia el objetivo desde el mapa actual: { x, y, npc?, exit? } en tiles del mapa actual
function nextHop(obj = objective()){
  const l = obj?.loc; if (!l || !MAPS[l.map]) return null;
  if (l.map === G.map) return l.x != null ? { x:l.x, y:l.y, npc:l.npc, label:obj.text } : null;
  const r = route(G.map, l.map) || route(G.map, l.map, false); if (!r?.length) return null;
  return { x:r[0].via.x, y:r[0].via.y, exit:r[0].map, label:`Hacia ${placeShort(r[0].map)}` };
}
const routeNames = (from, to) => { const r = route(from, to) || route(from, to, false) || []; const out = [placeShort(from)]; for (const s of r){ const n = placeShort(s.map); if (n !== out[out.length - 1]) out.push(n); } return out; };

// ---- HUD de objetivo (texto) + marcador (anillo en el destino / flecha en el borde) ----
let GOAL = { obj:null, hop:null };
function guideRefresh(){ try { GOAL.obj = objective(); GOAL.hop = guideOn() ? nextHop(GOAL.obj) : null; } catch (e) { console.error('guía', e); GOAL = { obj:null, hop:null }; } return GOAL; }
function hudObjective(){ const o = GOAL.obj; return o ? `<span class="obj">▶ ${esc(o.text)}${o.where ? ' → ' + esc(o.where) : ''}</span>` : ''; }
function projectTile(scene, tx, ty, y = 0){   // → { x, y, ok } en píxeles de cliente
  if (window.HD2D?.enabled && window.HD2D.project) return window.HD2D.project(tx + .5, ty + .5, y);
  const cam = scene.cameras.main, wv = cam.worldView, r = scene.game.canvas.getBoundingClientRect(), wy = ty * TILE + TILE / 2 - y * TILE;
  return { x:r.left + (tx * TILE + TILE / 2 - wv.x) / wv.width * r.width, y:r.top + (wy - wv.y) / wv.height * r.height, ok:true };
}
let goalEl = null;
function guideTick(scene){
  const hop = GOAL.hop;
  if (!hop || scene.busy || !G || document.getElementById('menu') || document.getElementById('wmap')){ if (goalEl) goalEl.style.display = 'none'; return; }
  if (!goalEl){ goalEl = el('div'); goalEl.id = 'goal'; goalEl.innerHTML = '<i class="ring"></i><b class="pin">▼</b><b class="arr">➤</b><small></small>'; UI.appendChild(goalEl); goalEl.style.pointerEvents = 'none'; }
  const ur = UI.getBoundingClientRect(), g = projectTile(scene, hop.x, hop.y, 0), h = projectTile(scene, hop.x, hop.y, 1.5), t2 = projectTile(scene, hop.x + 1, hop.y, 0);
  const px = Math.max(10, Math.abs(t2.x - g.x)), m = 26, cx = ur.left + ur.width / 2, cy = ur.top + ur.height / 2;
  const inside = g.ok && g.x > ur.left + m && g.x < ur.right - m && g.y > ur.top + m && g.y < ur.bottom - m;
  goalEl.style.display = 'block'; goalEl.classList.toggle('edge', !inside); goalEl.classList.toggle('exit', !!hop.exit);
  const s = goalEl.querySelector('small'); s.textContent = hop.label || '';
  if (inside){
    goalEl.style.left = g.x - ur.left + 'px'; goalEl.style.top = g.y - ur.top + 'px'; goalEl.style.setProperty('--px', px + 'px'); goalEl.style.setProperty('--ph', Math.max(8, g.y - h.y) + 'px');
  } else {   // flecha pegada al borde, apuntando al destino
    const dx = (g.ok ? g.x : cx - (g.x - cx)) - cx, dy = (g.ok ? g.y : cy - (g.y - cy)) - cy, k = Math.min((ur.width / 2 - m) / Math.max(1, Math.abs(dx)), (ur.height / 2 - m) / Math.max(1, Math.abs(dy)));
    goalEl.style.left = cx + dx * k - ur.left + 'px'; goalEl.style.top = cy + dy * k - ur.top + 'px'; goalEl.style.setProperty('--rot', Math.atan2(dy, dx) + 'rad'); goalEl.style.setProperty('--px', px + 'px');
  }
}
