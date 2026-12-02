'use strict';
// =====================================================================
//  MADRID LEYENDAS · menús fuera de combate: grupo, equipo, hechizos,
//  mochila, tiendas, Farmacia de guardia (pensión + curas) y llaves.
// =====================================================================
const heroName = h => HEROES[h.id].name;
const heroRow = h => ({ html:`<img src="${portraitURL(h.id)}" style="width:1.5em;vertical-align:middle;image-rendering:pixelated"> ${esc(heroName(h))} <small>Nv${h.lvl} · ${esc(HEROES[h.id].cls)}</small>`, right:h.hp > 0 ? `${h.hp}/${heroStats(h).hp} PV` : 'K.O.' });
const canWear = (h, k) => ITEMS[k]?.kind === 'equip' && ITEMS[k].who.includes(h.id);
const BONUS = ['str', 'def', 'agi', 'int', 'luck'];
function eqDelta(h, k){   // diferencia de stats si se pone k en su hueco
  const it = ITEMS[k], cur = ITEMS[h.eq[it.slot]] || {};
  return BONUS.map(s => [s, (it[s] || 0) - (cur[s] || 0)]).filter(([, d]) => d).map(([s, d]) => `${STAT_NAME[s]} ${d > 0 ? '+' : ''}${d}`).join(' ') || '=';
}
function equip(h, k){ const slot = ITEMS[k].slot, old = h.eq[slot]; if (old) G.bag[old] = (G.bag[old] || 0) + 1; h.eq[slot] = k; G.bag[k]--; if (!G.bag[k]) delete G.bag[k];
  const s = heroStats(h); h.hp = Math.min(h.hp, s.hp); h.mp = Math.min(h.mp, s.mp); }
function unequip(h, slot){ const old = h.eq[slot]; if (!old) return; G.bag[old] = (G.bag[old] || 0) + 1; delete h.eq[slot]; }

// ---------------- panel de ficha (estado y equipo) ----------------
function sheetPanel(h){
  let p = $('eqp'); if (!p){ p = el('div', 'panel'); p.id = 'eqp'; UI.appendChild(p); }
  const s = heroStats(h), nx = xpFor(h.lvl + 1) - h.xp;
  p.innerHTML = `<header><img src="${portraitURL(h.id)}" alt=""><div><b>${esc(heroName(h))}</b><small>${esc(HEROES[h.id].cls)} · Nv ${h.lvl}</small><small>Próximo nivel: ${Math.max(0, nx)} EXP</small></div></header>
    <div class="st">${[['PV', `${h.hp}/${s.hp}`], ['PM', `${h.mp}/${s.mp}`], ...BONUS.map(k => [STAT_NAME[k], s[k]])].map(([k, v]) => `<span>${k}</span><em>${v}</em>`).join('')}</div>
    <ul>${SLOTS.map(sl => `<li><span>${SLOT_NAME[sl]}</span><em>${esc(ITEMS[h.eq[sl]]?.name || '—')}</em></li>`).join('')}</ul>`;
  return p;
}
const closeSheet = () => $('eqp')?.remove();
async function pickHero(title, filter){ const hs = G.heroes; const i = await choose(hs.map(h => ({ ...heroRow(h), disabled:filter ? !filter(h) : false })), { title }); return i < 0 ? null : hs[i]; }

async function equipMenu(){
  for (;;){
    const h = await pickHero('Equipo · ¿quién?'); if (!h) return;
    try {
      for (;;){
        sheetPanel(h);
        const i = await choose(SLOTS.map(sl => ({ label:SLOT_NAME[sl], right:ITEMS[h.eq[sl]]?.name || '—' })), { title:`Equipo de ${heroName(h)}`, style:{ minWidth:'44%' } });
        if (i < 0) break;
        const sl = SLOTS[i], opts = Object.keys(G.bag).filter(k => G.bag[k] > 0 && canWear(h, k) && ITEMS[k].slot === sl);
        const j = await choose([...opts.map(k => ({ label:ITEMS[k].name, right:eqDelta(h, k) })), { label:'Quitar', disabled:!h.eq[sl] }],
          { title:opts.length ? SLOT_NAME[sl] : `${SLOT_NAME[sl]} · nada que ponerse`, style:{ minWidth:'44%' } });
        if (j < 0) continue;
        if (j === opts.length) unequip(h, sl); else { equip(h, opts[j]); sfx('sel'); }
      }
    } finally { closeSheet(); }
  }
}
async function statusMenu(){
  for (;;){
    const h = await pickHero(G.heroes.length > 4 ? 'Grupo (los 4 primeros luchan)' : 'Grupo'); if (!h) return;
    if (G.heroes.length > 1){ const k = await choose(['Ver ficha', 'Poner primero', 'Poner último'], { title:heroName(h) }); if (k < 0) continue;
      if (k > 0){ G.heroes = G.heroes.filter(x => x !== h); k === 1 ? G.heroes.unshift(h) : G.heroes.push(h); continue; } }
    sheetPanel(h);
    const sp = [...heroSpells(h), ...heroSkills(h)].map(k => SPELLS[k].name);
    try { await say([`${heroName(h)} · ${HEROES[h.id].cls}. ${Object.keys(h.st || {}).length ? 'Estado: ' + Object.keys(h.st).map(k => STATUS_NAME[k]).join(', ') + '.' : ''}`, sp.length ? `Sabe: ${sp.join(', ')}.` : 'Todavía no sabe ningún hechizo ni habilidad.']); }
    finally { closeSheet(); }
  }
}
// hechizos de curar fuera de combate: se resuelven con las mismas reglas que en combate
async function fieldSpells(){
  for (;;){
    const h = await pickHero('Hechizos · ¿quién lanza?', x => x.hp > 0); if (!h) return;
    const list = [...heroSpells(h), ...heroSkills(h)].filter(k => ['heal', 'revive', 'cure'].includes(SPELLS[k].kind));
    if (!list.length){ await say(`${heroName(h)} no sabe nada que sirva fuera de combate.`); continue; }
    const j = await choose(list.map(k => ({ label:SPELLS[k].name, right:`${SPELLS[k].mp} PM`, disabled:SPELLS[k].mp > h.mp })), { title:'Hechizos' }); if (j < 0) continue;
    const s = SPELLS[list[j]], B = makeBattle(G.heroes, []), me = B.heroes[G.heroes.indexOf(h)];
    let t = 'all'; if (s.target !== 'allies'){ const k = await choose(B.heroes.map(f => ({ label:f.name, right:`${f.hp}/${f.max.hp} PV` })), { title:'¿A quién?' }); if (k < 0) continue; t = B.heroes[k]; }
    const ev = cast(B, me, list[j], t, []); settle(B, false); sfx('heal');
    await say(ev.filter(e => e.t === 'msg' || e.t === 'heal').map(e => e.t === 'heal' ? `${e.who.name} recupera ${e.n} PV.` : e.text));
  }
}
async function bagMenu(){
  for (;;){
    const keys = Object.keys(G.bag).filter(k => G.bag[k] > 0 && ITEMS[k]);
    if (!keys.length){ await say('La mochila está vacía. Solo hay migas de bocata.'); return; }
    const i = await choose(keys.map(k => ({ label:ITEMS[k].name, right:(ITEMS[k].kind === 'equip' ? SLOT_NAME[ITEMS[k].slot] + ' · ' : '') + '×' + G.bag[k] })), { title:'Mochila' });
    if (i < 0) return;
    const k = keys[i], it = ITEMS[k];
    if (it.kind === 'equip'){
      const who = G.heroes.filter(h => canWear(h, k));
      if (!who.length){ await say(`${it.desc} Nadie del grupo puede llevarlo.`); continue; }
      const j = await choose([...who.map(h => ({ label:heroName(h), right:eqDelta(h, k) })), { label:'Nada' }], { title:`${it.name} · ¿equipar a…?` });
      if (j >= 0 && j < who.length){ equip(who[j], k); sfx('sel'); toast(`${heroName(who[j])} se pone ${it.name}`); }
      continue;
    }
    const B = makeBattle(G.heroes, [], { bag:G.bag }), j = await choose(B.heroes.map(f => ({ label:f.name, right:f.hp > 0 ? `${f.hp}/${f.max.hp} PV` : 'K.O.' })), { title:`${it.name} · ¿a quién?` });
    if (j < 0) continue;
    const ev = useItem(B, B.heroes[j], k, B.heroes[j], []); settle(B, false); sfx('heal');
    await say(ev.filter(e => e.t === 'msg' || e.t === 'heal').map(e => e.t === 'heal' ? `${e.who.name} recupera ${e.n} PV.` : e.text));
  }
}

// ---------------- tiendas ----------------
async function shop(list){
  for (;;){
    const m = await choose(['Comprar', 'Vender', 'Salir'], { title:`Tienda · Tenéis ${G.money} €` });
    if (m < 0 || m === 2) return;
    if (m === 0) for (;;){
      const i = await choose(list.map(k => ({ label:ITEMS[k].name, right:`${priceOf(k)} €`, disabled:priceOf(k) > G.money })).concat([{ label:'Volver' }]), { title:`Comprar · Tenéis ${G.money} €`, style:{ minWidth:'52%' } });
      if (i < 0 || i === list.length) break;
      const k = list[i], it = ITEMS[k];
      if (it.kind !== 'equip'){ G.money -= priceOf(k); G.bag[k] = (G.bag[k] || 0) + 1; sfx('sel'); toast(`+1 ${it.name}`); continue; }
      const who = G.heroes.filter(h => canWear(h, k));
      const j = await choose([...G.heroes.map(h => ({ label:heroName(h), right:canWear(h, k) ? eqDelta(h, k) : 'no puede', disabled:!canWear(h, k) })), { label:'Comprar sin equipar' }, { label:'No' }],
        { title:`${it.name} (${priceOf(k)} €) · ${it.desc}`, style:{ minWidth:'52%' } });
      if (j < 0 || j === G.heroes.length + 1) continue;
      G.money -= priceOf(k); G.bag[k] = (G.bag[k] || 0) + 1; sfx('sel');
      if (j < G.heroes.length && who.includes(G.heroes[j])){ equip(G.heroes[j], k); toast(`${heroName(G.heroes[j])} se pone ${it.name}`); } else toast(`+1 ${it.name}`);
    }
    if (m === 1) for (;;){
      const keys = Object.keys(G.bag).filter(k => G.bag[k] > 0 && ITEMS[k]?.price);
      if (!keys.length){ await say('No tenéis nada que vender.'); break; }
      const i = await choose(keys.map(k => ({ label:`${ITEMS[k].name} ×${G.bag[k]}`, right:`${ITEMS[k].price >> 1} €` })), { title:`Vender · Tenéis ${G.money} €` });
      if (i < 0) break;
      const k = keys[i]; G.bag[k]--; G.money += ITEMS[k].price >> 1; sfx('sel');
    }
  }
}
// Farmacia de guardia: pensión (descansar + guardar) y farmacia (resucitar, curar estados, guardar)
const innPrice = () => G.heroes.reduce((a, h) => a + 3 + h.lvl, 0);
async function farmacia(){
  setLastHeal();
  await say('Farmacia de guardia y pensión. «Pase, pase, que esto lo arreglamos con un par de tiritas.»');
  for (;;){
    const ko = G.heroes.filter(h => h.hp <= 0), sick = G.heroes.filter(h => h.hp > 0 && Object.keys(h.st || {}).length);
    const i = await choose([{ label:'Pensión: descansar', right:`${innPrice()} €`, disabled:innPrice() > G.money }, { label:'Resucitar a alguien', right:ko.length ? `${ko[0].lvl * 10} €` : '—', disabled:!ko.length },
      { label:'Curar veneno y parálisis', right:'15 €', disabled:!sick.length || G.money < 15 }, 'Guardar la partida', 'Comprar', 'Salir'], { title:`Farmacia · Tenéis ${G.money} €` });
    if (i < 0 || i === 5) return;
    if (i === 0){ G.money -= innPrice(); healAll(); sleepUntilMorning(); sfx('heal'); await say(['Dormís como troncos. El grupo está como nuevo.', await saveNow()]); }
    if (i === 1){ const h = await pickHero('¿A quién?', x => x.hp <= 0); if (h && G.money >= h.lvl * 10){ G.money -= h.lvl * 10; h.hp = heroStats(h).hp; h.st = {}; sfx('heal'); await say(`¡${heroName(h)} vuelve a estar en pie!`); } else if (h) await say('No os llega el dinero.'); }
    if (i === 2){ G.money -= 15; for (const h of G.heroes) h.st = {}; sfx('heal'); await say('Todos curados.'); }
    if (i === 3) await say(await saveNow());
    if (i === 4) await shop(['bocata', 'tortilla', 'manzanilla', 'botiquin']);
  }
}

// ---------------- combate automático y tácticas ----------------
const ENC_LBL = { 1:'Normales', .5:'Pocos', .2:'Muy pocos' }, DIFF_LBL = { facil:'Fácil', normal:'Normal', dificil:'Difícil' };
async function battleSettings(){
  for (;;){
    const i = await choose([{ label:'Combate automático', right:G.auto ? 'Sí' : 'No' }, { label:'Velocidad del auto', right:`x${G.speed || 1}` }, { label:'Encuentros', right:ENC_LBL[G.enc ?? 1] }, { label:'Dificultad', right:DIFF_LBL[G.diff || 'normal'] }, ...G.heroes.map(h => ({ label:`Táctica de ${heroName(h)}`, right:TACTICS[h.tac || 'cabeza'] }))], { title:'Combate' });
    if (i < 0) return;
    if (i === 0) G.auto = !G.auto;
    if (i === 1) G.speed = { 1:2, 2:4, 4:1 }[G.speed || 1];
    if (i === 2) G.enc = { 1:.5, .5:.2, .2:1 }[G.enc ?? 1];   // FF Resonance: «demasiados encuentros» → control del jugador
    if (i === 3) G.diff = { facil:'normal', normal:'dificil', dificil:'facil' }[G.diff || 'normal'];
    if (i >= 4){ const h = G.heroes[i - 4], ks = Object.keys(TACTICS), j = await choose(ks.map(k => ({ label:TACTICS[k], right:k === (h.tac || 'cabeza') ? '●' : '' })), { title:`Táctica de ${heroName(h)}`, start:ks.indexOf(h.tac || 'cabeza') }); if (j >= 0) h.tac = ks[j]; }
  }
}
// ---------------- nube: llave de partida ----------------
// campo de texto sencillo (lo único del juego que necesita teclado); devuelve el texto o null
function askText(title){
  return new Promise(res => {
    const d = el('div', 'panel'); d.id = 'askkey'; Object.assign(d.style, { position:'absolute', left:'8%', right:'8%', top:'30%', padding:'3%', display:'flex', flexDirection:'column', gap:'.6em', zIndex:50 });
    d.innerHTML = `<b>${esc(title)}</b><input maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" style="font:inherit;padding:.4em;text-transform:uppercase"><div style="display:flex;gap:.6em"><button>OK</button><button>Cancelar</button></div>`;
    UI.appendChild(d); const inp = d.querySelector('input'), [ok, no] = d.querySelectorAll('button'); inp.focus();
    const h = () => {}; Input.stack.push(h);   // mientras escribes, el mundo no recibe teclas
    const end = v => { Input.stack.splice(Input.stack.indexOf(h), 1); d.remove(); res(v); };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(inp.value); if (e.key === 'Escape') end(null); });
    ok.onclick = () => end(inp.value); no.onclick = () => end(null);
  });
}
async function cloudMenu(scene){
  for (;;){
    const code = Cloud.code(true);
    const i = await choose([{ label:'Guardar ahora en la nube' }, { label:'Cargar la partida de la nube' }, { label:'Usar otra llave' }, { label:'Volver' }], { title:`Tu llave: ${Cloud.pretty(code)} · ${Cloud.status}` });
    if (i < 0 || i === 3) return;
    if (i === 0) await say(await saveNow());
    if (i === 1){
      let row; try { row = await Cloud.pull(); } catch { await say('Sin conexión.'); continue; }
      if (!row){ await say('Aún no hay nada en la nube con tu llave: guarda primero.'); continue; }
      if (await choose(['Sí, cargarla', 'No'], { title:`Cargar ${sumOf({ ...migrate(row.state), ts:row.client_ts })} (la de aquí queda de respaldo)`, cancel:false }) !== 0) continue;
      if (Cloud.adopt(row)){ await say('Cargada. Reiniciando el juego...'); location.reload(); await new Promise(() => {}); }
      await say('Esa partida es de una versión más nueva del juego: actualiza la app.');
    }
    if (i === 2){
      await say(['Escribe la llave de otro dispositivo para traerte su partida.', 'Ojo: quien tenga tu llave puede leer y cambiar tu partida. No la compartas.']);
      const k = await askText('Llave de partida'); if (!k) continue;
      const old = Cloud.code(false); if (!Cloud.useCode(k)){ await say('Esa llave no es válida.'); continue; }
      let row; try { row = await Cloud.pull(); } catch { Cloud.useCode(old); await say('Sin conexión.'); continue; }
      if (!row){ Cloud.useCode(old); await say('No hay ninguna partida con esa llave.'); continue; }
      if (Cloud.adopt(row)){ await say('Cargada. Reiniciando el juego...'); location.reload(); await new Promise(() => {}); }
      Cloud.useCode(old); await say('Esa partida es de una versión más nueva del juego: actualiza la app.');
    }
  }
}
// ---------------- menú de pausa ----------------
// fichas del grupo a la izquierda mientras el menú está abierto (retrato, nivel, barras PV/PM, EXP al siguiente nivel, estados)
function partyPanel(){
  let p = $('pty'); if (!p){ p = el('div', 'panel'); p.id = 'pty'; UI.appendChild(p); }
  const bar = (v, m, c) => `<i class="bar"><b style="width:${Math.max(0, Math.min(100, 100 * v / Math.max(1, m)))}%;background:${c}"></b></i>`;
  p.innerHTML = G.heroes.slice(0, 4).map(h => { const s = heroStats(h), st = Object.keys(h.st || {}).map(k => STATUS_NAME[k]).join(' ');
    return `<div class="pc${h.hp > 0 ? '' : ' ko'}"><img src="${portraitURL(h.id)}" alt=""><div><b>${esc(heroName(h))}</b> <small>Nv ${h.lvl}${st ? ' · ' + esc(st) : ''}</small>
      <span>PV ${h.hp}/${s.hp}</span>${bar(h.hp, s.hp, '#5fd16a')}<span>PM ${h.mp}/${s.mp}</span>${bar(h.mp, s.mp, '#5aa8ff')}<small>Sig. nivel: ${Math.max(0, xpFor(h.lvl + 1) - h.xp)} EXP</small></div></div>`; }).join('');
}
async function pauseMenu(scene){
  const items = () => ['Grupo', 'Equipo', 'Hechizos', 'Mochila', 'Misiones', 'Objetos clave', 'Charla', 'Viajar', 'Mapa', 'Bestiario', { label:'Combate', right:G.auto ? `auto x${G.speed || 1}` : 'manual' },
    'Guardar', ...(Cloud.on ? [{ label:'Nube', right:Cloud.pretty(Cloud.code(false)) }] : []), { label:'Gráficos', right:window.HD2D ? window.HD2D.label() : 'Clásico' }, { label:'Música', right:Music.on ? 'Sí' : 'No' }, { label:'Guía (flecha al objetivo)', right:guideOn() ? 'Sí' : 'No' }, 'Cerrar'];
  const acts = [statusMenu, equipMenu, fieldSpells, bagMenu, questMenu, keysMenu, chatMenu, () => travelMenu(scene), () => worldMap(scene), albumScreen, battleSettings,
    async () => say(await saveNow()), ...(Cloud.on ? [() => cloudMenu(scene)] : []),
    () => window.HD2D ? window.HD2D.settings(choose, say) : say('Modo clásico 2D.'), () => Music.toggle(), () => { G.guide = !guideOn(); guideRefresh(); hud(); }];
  for (;;){
    partyPanel();
    const i = await choose(items(), { title:'Menú' });
    $('pty')?.remove();
    if (i < 0 || i === acts.length) return;   // «Cerrar» es la última entrada
    await acts[i]();
    if ((i === 7 || i === 8) && G.map !== scene.map?.id) return;
  }
}
