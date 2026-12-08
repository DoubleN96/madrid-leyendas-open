'use strict';
// =====================================================================
//  MADRID LEYENDAS · combate de frente del grupo de héroes (hasta 4)
//  contra grupos de 1–5 bichos. Las reglas están en rules.js; aquí solo
//  se piden órdenes y se pintan los eventos que devuelve act().
// =====================================================================
const FEEL = { stop:60, stopHeavy:70, line:650 };   // pausa de impacto y lectura de cada línea (ms)
const activeTeam = () => (G?.heroes || []).slice(0, 4);   // hd2d.js lo usa para los que siguen al líder
function healAll(){ for (const h of G.heroes) healHero(h); }
const ST_TAG = { sleep:'DOR', poison:'VEN', para:'PAR', conf:'CON', mute:'MUD' };
// combate automático: B lo corta, MENÚ cambia la velocidad (x1 → x2 → x4)
const speed = () => G?.auto ? G.speed || 1 : 1;
function autoKey(k){
  if (!G?.auto) return false;
  if (k === 'b'){ G.auto = false; toast('Combate automático: NO'); return true; }
  if (k === 'start'){ G.speed = { 1:2, 2:4, 4:1 }[G.speed || 1]; toast(`Auto · velocidad x${G.speed}`); return true; }
  return false;
}

// ---------------- paneles del grupo ----------------
function partyHud(B){
  let e = $('pty'); if (!e){ e = el('div'); e.id = 'pty'; UI.appendChild(e); }
  const team = B ? B.heroes : activeTeam().map(heroFighter);
  e.innerHTML = team.map((f, i) => { const s = f.max, tags = Object.keys(f.st || {}).map(k => ST_TAG[k]).filter(Boolean).join(' ');
    return `<div class="panel pm" data-i="${i}"><img class="pt" src="${portraitURL(f.id)}" alt=""><div class="nm"><b>${esc(f.name)}</b><small>Nv${f.ref.lvl}</small></div><small class="cl">${esc(HEROES[f.id].cls)}${tags ? ` · <span style="color:#ff9a7a">${tags}</span>` : ''}</small>
      <div class="row"><span>PV</span><div class="bar"><i style="width:${Math.max(0, f.hp) / s.hp * 100}%;background:${f.hp / s.hp > .5 ? '#47d16c' : f.hp / s.hp > .2 ? '#f6c445' : '#e94f37'}"></i></div><em>${Math.max(0, f.hp)}</em></div>
      <div class="row"><span>PM</span><div class="bar mp"><i style="width:${f.mp / Math.max(1, s.mp) * 100}%"></i></div><em>${f.mp}</em></div></div>`; }).join('');
  [...e.children].forEach((p, i) => p.classList.toggle('ko', team[i].hp <= 0));
  return e;
}
function panelFx(i, cls, num, col){
  const p = $('pty')?.children[i]; if (!p) return; p.classList.remove(cls); void p.offsetWidth; p.classList.add(cls);
  if (num != null){ const n = el('span', 'pnum', String(num)); n.style.color = col || '#fff'; p.appendChild(n); setTimeout(() => n.remove(), 1100); }
}
// ---------------- ventana de mensajes (JRPG clásico): fija abajo, 4 líneas, máquina de escribir; a la izquierda, la lista de bichos ----------------
const msgBox = () => { let b = $('bmsg'); if (!b){ b = el('div', 'panel'); b.id = 'bmsg'; b.innerHTML = '<div class="el"></div><div class="log"></div>'; UI.appendChild(b); } return b; };
const clearLog = () => { const l = $('bmsg')?.querySelector('.log'); if (l) l.innerHTML = ''; };
const knownTags = f => Object.entries(G.known?.[f.sp] || {}).map(([e, v]) => `<i class="${v > 0 ? 'wk' : 'rs'}" title="${v > 0 ? 'débil' : 'resiste'} ${e}">${v > 0 ? '▲' : '▼'}${esc(e.slice(0, 3))}</i>`).join('');   // resistencias descubiertas
function foeList(B){   // «Rata A / Rata B / Cañita»: los caídos se tachan
  const e = msgBox().querySelector('.el'); e.classList.toggle('many', B.foes.length > 4); e.innerHTML = B.foes.map((f, i) => `<div class="${f.hp > 0 ? '' : 'dead'}" data-i="${i}"><span>${esc(f.name)}</span>${f.boss ? '<small>jefe</small>' : `<small>${knownTags(f)}Nv${f.lvl}</small>`}</div>`).join('');
}
const letterize = foes => foes.map(f => foes.filter(x => x.name === f.name)).forEach((same, i, all) => { if (same.length > 1) foes[i].name += ' ' + 'ABCDE'[same.indexOf(foes[i])]; });
// ms = Infinity: espera a A (victoria); si no, la línea avanza sola (o antes con A). A durante la escritura la completa.
function bsay(text, ms = FEEL.line){
  return new Promise(res => {
    const log = msgBox().querySelector('.log'), p = el('p', 'cur'); log.appendChild(p); while (log.children.length > 4) log.firstChild.remove();
    const full = fill(text), step = Math.max(4, 15 / speed()); let n = 0, t = 0, typing = true;
    const done = () => { clearTimeout(t); const i = Input.stack.indexOf(h); if (i >= 0) Input.stack.splice(i, 1); p.classList.remove('cur'); res(); };
    const type = () => { p.textContent = full.slice(0, ++n); if (n % 3 === 0 && speed() === 1) sfx('tick'); if (n < full.length) t = setTimeout(type, step); else { typing = false; if (ms !== Infinity) t = setTimeout(done, Math.max(250, ms * .55) / speed()); } };
    const h = k => { if (autoKey(k)) return; if (k !== 'a' && k !== 'b') return; if (typing){ clearTimeout(t); n = full.length; p.textContent = full; typing = false; if (ms !== Infinity) t = setTimeout(done, 350 / speed()); } else done(); };
    Input.stack.push(h); msgBox().onclick = () => h('a'); type();
  });
}
// posición en pantalla (px dentro de #ui) de un punto del escenario del combate
function scr(Bs, x, y){
  const c = document.querySelector('#game canvas:not(#hd2d)') || $('game'), r = c.getBoundingClientRect(), u = UI.getBoundingClientRect(), wv = Bs.cameras.main.worldView;
  return { x:r.left - u.left + (x - wv.x) / wv.width * r.width, y:r.top - u.top + (y - wv.y) / wv.height * r.height, w:r.width, h:r.height };
}
// número de daño/curación grande (≥ 8 % del alto) que bota y se desvanece
function dnum(Bs, x, y, text, kind = ''){
  const p = scr(Bs, x, y), d = el('div', 'dnum ' + kind, esc(String(text))); const big = kind === 'crit' ? .13 : kind === 'res' ? .07 : .095;
  d.style.cssText = `left:${p.x + (Math.random() - .5) * p.w * .03}px;top:${p.y}px;font-size:${Math.round(Math.min(p.h * big, p.w * big * 1.5))}px`; UI.appendChild(d); setTimeout(() => d.remove(), 1100);
}
const SLASH = { nico:'cut', beni:'impact', leandro:'x', vera:'cut' };
function slash(Bs, x, y, kind){   // golpe de arma sobre el enemigo (corte / impacto / cruz)
  sfx('slash'); const p = scr(Bs, x, y), d = el('div', 'slash ' + kind, '<i></i><i></i>'); d.style.cssText = `left:${p.x}px;top:${p.y}px;--s:${Math.round(p.h * .32)}px`; UI.appendChild(d); setTimeout(() => d.remove(), 420);
}
// cursor ▼ sobre el bicho elegido + fila resaltada en la lista
function foeCursor(Bs, B, f){
  $('fcur')?.remove(); msgBox().querySelectorAll('.el div').forEach((r, i) => r.classList.toggle('sel', B.foes[i] === f));
  const s = f && Bs.enemies.find(e => e.mon === f); if (!s) return;
  const p = scr(Bs, s.x, s.y - s.displayHeight * .46), c = el('div', '', '▼'); c.id = 'fcur'; c.style.cssText = `left:${p.x}px;top:${p.y}px;font-size:${Math.round(Math.min(p.h * .07, p.w * .09))}px`; UI.appendChild(c);
}
const ST_ICON = { sleep:'Zzz', poison:'☠', para:'⚡', conf:'✱', mute:'…' };
function foeIcons(Bs, B){
  UI.querySelectorAll('.sticon').forEach(e => e.remove());
  for (const f of B.foes){ const s = f.hp > 0 && Bs.enemies.find(e => e.mon === f), k = s && Object.keys(f.st || {})[0]; if (!k) continue;
    const p = scr(Bs, s.x, s.y - s.displayHeight - 4), d = el('div', 'sticon', ST_ICON[k]); d.style.cssText = `left:${p.x}px;top:${p.y}px;font-size:${Math.round(p.h * .05)}px`; UI.appendChild(d); }
}
// ventana de subida de nivel: stats antes → después y lo que se aprende
// recuento de victoria: EXP por héroe (los caídos no cobran), nivel y lo que falta para el siguiente
function expWindow(B, r){
  return new Promise(res => {
    const up = B.heroes.filter(f => f.hp > 0), share = Math.ceil(r.xp / Math.max(1, up.length));
    const rows = B.heroes.map(f => { const h = f.ref, ko = f.hp <= 0, nx = Math.max(0, xpFor(h.lvl + 1) - h.xp - (ko ? 0 : share));
      return `<div class="${ko ? 'ko' : ''}"><img src="${portraitURL(h.id)}" alt=""><span>${esc(HEROES[h.id].name)}</span><em>Nv ${h.lvl}</em><strong>${ko ? 'K.O.' : '+' + share + ' EXP'}</strong><small>sig. ${nx}</small></div>`; }).join('');
    const w = el('div', 'panel'); w.id = 'vicwin'; w.innerHTML = `<h4>¡Victoria!</h4><div class="g">${rows}</div><p>${r.xp} EXP · ${r.gold} €</p><span class="next">▼</span>`; UI.appendChild(w);
    const done = () => { const i = Input.stack.indexOf(h); if (i >= 0) Input.stack.splice(i, 1); clearTimeout(t); w.remove(); res(); };
    const h = k => { if (k === 'a' || k === 'b') done(); }; Input.stack.push(h); w.onclick = done; const t = G.auto ? setTimeout(done, 1600 / speed()) : 0;
  });
}
function lvlWindow(u, nm, extra){
  return new Promise(res => {
    const rows = ['hp', 'mp', 'str', 'def', 'agi', 'int', 'luck'].map(k => `<div><span>${STAT_NAME[k]}</span><em>${u.from[k]}</em><b>→</b><strong>${u.to[k]}</strong><small>${u.d[k] > 0 ? '+' + u.d[k] : ''}</small></div>`).join('');
    const w = el('div', 'panel'); w.id = 'lvwin'; w.innerHTML = `<h4>¡${esc(nm)} sube al nivel ${u.lvl}!</h4><div class="g">${rows}</div>${extra.map(t => `<p>${esc(t)}</p>`).join('')}<span class="next">▼</span>`; UI.appendChild(w);
    const done = () => { const i = Input.stack.indexOf(h); if (i >= 0) Input.stack.splice(i, 1); clearTimeout(t); w.remove(); res(); };
    const h = k => { if (k === 'a' || k === 'b') done(); }; Input.stack.push(h); w.onclick = done; const t = G.auto ? setTimeout(done, 1600 / speed()) : 0;
  });
}

// ---------------- enemigos en pantalla ----------------
const ENEMY_X = { 1:[192], 2:[138, 246], 3:[104, 192, 280], 4:[66, 148, 236, 318], 5:[52, 122, 192, 262, 332] };
function placeEnemies(B, foes){
  (B.enemies || []).forEach(s => { s.shadow?.destroy(); s.destroy(); });
  const order = foes.slice().sort((a, b) => !!a.boss - !!b.boss), mid = order.findIndex(f => f.boss);
  if (mid >= 0 && order.length > 1){ const [bo] = order.splice(mid, 1); order.splice(order.length >> 1, 0, bo); }
  const xs = ENEMY_X[order.length], shrink = order.length > 3 ? .78 : 1;
  B.enemies = order.map((m, i) => {
    let s, sc;
    const bart = m.cast && typeof AIART !== 'undefined' && AIART.mon('boss_' + m.cast);   // jefe en persona con arte de combate pintado (poses de ataque/daño como los bichos)
    if (bart){ sc = 1.25 * shrink; s = B.add.sprite(xs[i], 206, sheetTex(B, 'mon_boss_' + m.cast, bart, bart.sz), 16).setOrigin(.5, 1).setScale(sc); }
    else if (m.cast){ sc = humScale(m.cast) * 2.1; s = B.add.sprite(xs[i], 212, humanTex(B, m.cast), 0).setOrigin(.5, 1).setScale(sc); s.hum = true; }
    else { const sh = sheetFor(m.sp), big = (sh.sz || 32) > 32; sc = (big ? 1.1 : 3.3) * (SPECIES[m.sp].scale || 1) * shrink; s = B.add.sprite(xs[i], 206, monTex(B, m.sp), 16).setOrigin(.5, 1).setScale(sc); }
    s.shadow = B.add.ellipse(xs[i], s.y, 64 * shrink, 13, 0x000000, .35); s.bx = xs[i]; s.by = s.y; s.mon = m; s.base = sc; s.setAlpha(0);
    B.tweens.add({ targets:s, alpha:1, y:{ from:s.y - 10, to:s.y }, duration:380, delay:i * 80, ease:'Back.out' });
    s.sway = B.tweens.add({ targets:s, angle:{ from:-1.6, to:1.6 }, duration:1300 + i * 170, yoyo:true, repeat:-1, ease:'Sine.inOut', delay:i * 140 }); B.tweens.add({ targets:s.shadow, scaleX:{ from:1, to:.93 }, duration:1300 + i * 170, yoyo:true, repeat:-1, ease:'Sine.inOut', delay:i * 140 });
    if (!s.hum) s.idleT = B.time.addEvent({ delay:420 + i * 37, loop:true, callback:() => { if (s.active && s.mon.hp > 0) s.setFrame(16 + ((s.frame.name + 1 - 16) % 2)); } });
    return s; });
}
// el héroe asoma en primer plano (de espaldas, como en el remake 2.5D) y se lanza al golpe
async function cameo(Bs, B, h){
  const foes = (Bs.enemies || []).filter(s => s.mon.hp > 0); if (!foes.length || !Bs.textures) return;
  const k = B.heroes.indexOf(h), tx = foes.reduce((a, s) => a + s.x, 0) / foes.length, x0 = 70 + k * 80, k2 = speed();
  const s = Bs.add.sprite(x0, 262, humanTex(Bs, h.id), VIEW.up * 8).setOrigin(.5, 1).setScale(humScale(h.id) * 2.8).setAlpha(0).setDepth(50);
  await new Promise(r => Bs.tweens.add({ targets:s, y:236, alpha:1, duration:130 / k2, ease:'Quad.out', onComplete:r }));
  await new Promise(r => Bs.tweens.add({ targets:s, x:x0 + (tx - x0) * .3, y:214, scale:s.scale * 1.12, duration:110 / k2, ease:'Quad.in', onComplete:r }));
  Bs.tweens.add({ targets:s, alpha:0, y:250, duration:260 / k2, delay:60 / k2, onComplete:() => s.destroy() });
}
async function hitStop(B, ms){ B.tweens.timeScale = .02; await wait(ms / speed()); B.tweens.timeScale = speed(); }
async function enemyHurt(B, s, dmg, mult, crit){
  if (!(crit && VFX.fx(B, 'CRITNUM', s, { text:dmg + '!' }))) dnum(B, s.x, s.y - s.displayHeight * .55, dmg, crit ? 'crit' : mult > 1 ? 'weak' : mult < 1 ? 'res' : '');   // crítico: cifra pixelfx
  if (s.hum) s.setTintFill(0xffffff); else { s.setFrame(23); VFX.white(B, s); }
  sfx(crit ? 'crit' : 'hit'); B.cameras.main.shake(crit ? 160 : 110, crit ? .012 : .007); if (crit) B.cameras.main.flash(90, 255, 240, 200);
  await hitStop(B, crit ? FEEL.stopHeavy : FEEL.stop);
  await new Promise(r => B.tweens.add({ targets:s, x:{ from:s.bx - 5, to:s.bx }, duration:45, repeat:2, yoyo:true, onComplete:r })); s.x = s.bx;   // posición base ABSOLUTA: el temblor nunca acumula deriva
  if (s.hum) s.clearTint(); else s.setFrame(16);
}
async function enemyFaint(B, s){
  sfx('faint'); s.idleT?.remove(); s.sway?.stop(); s.setAngle(0); s.clearTint();
  await VFX.death(B, s);   // se rompe en bloques de píxel (vfx.js)
}
async function enemyLunge(B, s){
  if (!s.hum) s.setFrame(22); B.children.bringToTop(s);
  await new Promise(r => B.tweens.add({ targets:s, scale:s.base * 1.18, y:s.by + 14, duration:140, yoyo:true, ease:'Quad.out', onComplete:r }));
  s.setScale(s.base); s.x = s.bx; s.y = s.by; if (!s.hum) s.setFrame(16);
}

// ---------------- órdenes del jugador ----------------
const tgtLabel = (B, f) => { const same = B.foes.filter(x => x.name === f.name); return same.length > 1 ? `${f.name} ${'ABCDE'[same.indexOf(f)]}` : f.name; };
async function pickFoe(B){ const lf = live(B.foes); if (lf.length === 1) return lf[0]; const j = await choose(lf.map(f => ({ label:f.name, right:f.boss ? 'jefe' : `Nv${f.lvl}` })), { title:'¿A quién?', onsel:i => foeCursor(B.Bs, B, lf[i]) }); foeCursor(B.Bs, B, null); return j < 0 ? null : lf[j]; }
async function pickAlly(B, ko){ const j = await choose(B.heroes.map(t => ({ label:t.name, right:`${Math.max(0, t.hp)}/${t.max.hp} PV`, disabled:ko ? t.hp > 0 : t.hp <= 0 })), { title:'¿A quién?' }); return j < 0 ? null : B.heroes[j]; }
async function pickTarget(B, tgt){ return tgt === 'one' ? pickFoe(B) : tgt === 'ally' ? pickAlly(B) : tgt === 'ko' ? (B.heroes.some(h => h.hp <= 0) ? pickAlly(B, true) : (await say('No hay nadie caído.'), null)) : 'all'; }
async function orders(B, f, k){
  for (;;){
    const MENU = ['Atacar', 'Hechizos', 'Habilidades', 'Defender', 'Objeto', 'Huir', { label:'Concentrar', right:'T' + (f.tension || 0) }, { label:'Auto', right:TACTICS[f.ref.tac || 'cabeza'] }];
    const i = await choose(MENU, { title:`${f.name} · ${HEROES[f.id].cls}${f.st.mute ? ' · sin voz' : ''}`, cancel:k > 0, cls:'two' });
    if (i < 0) return 'back';
    if (i === 7){ G.auto = true; toast(`Combate automático · x${G.speed || 1} (B para parar, MENÚ cambia la velocidad)`); return 'auto'; }
    if (i === 6){ if ((f.tension || 0) >= 3){ await say('La tensión ya está al máximo.'); continue; } return { actor:f, kind:'tension' }; }
    if (i === 0){ const t = await pickFoe(B); if (t) return { actor:f, kind:'attack', target:t }; }
    if (i === 1 || i === 2){
      if (f.st.mute && i === 1){ await say(`${f.name} está sin voz: no puede lanzar hechizos.`); continue; }
      const list = i === 1 ? heroSpells(f.ref) : heroSkills(f.ref);
      if (!list.length){ await say(i === 1 ? `${f.name} no sabe hechizos.` : `${f.name} aún no tiene habilidades.`); continue; }
      const j = await choose(list.map(id => { const s = SPELLS[id]; return { html:`${esc(s.name)}${s.elem ? ' ' + chip(s.elem) : ''}`, right:`${s.mp} PM`, disabled:s.mp > f.mp }; }), { title:i === 1 ? 'Hechizos' : 'Habilidades', style:{ minWidth:'58%' } });
      if (j < 0) continue; const id = list[j], t = await pickTarget(B, SPELLS[id].target);
      if (t) return { actor:f, kind:i === 1 ? 'spell' : 'skill', id, target:t };
    }
    if (i === 3) return { actor:f, kind:'defend' };
    if (i === 4){ const its = Object.keys(G.bag).filter(k => G.bag[k] > 0 && ITEMS[k] && ITEMS[k].kind !== 'equip');
      if (!its.length){ await say('No lleváis nada útil en la mochila.'); continue; }
      const j = await choose(its.map(k => ({ label:ITEMS[k].name, right:'×' + G.bag[k] })), { title:'Objetos' }); if (j < 0) continue;
      const t = await pickAlly(B, ITEMS[its[j]].kind === 'revive'); if (t) return { actor:f, kind:'item', item:its[j], target:t }; }
    if (i === 5) return 'flee';
  }
}

// ---------------- pintar eventos ----------------
async function play(Bs, B, evs){
  const spr = f => Bs.enemies.find(s => s.mon === f), hi = f => B.heroes.indexOf(f);
  let curElem = null, curHero = null;
  for (const e of evs){
    if (e.t === 'cast'){ curElem = SPELLS[e.spell]?.elem; if (!(SPELLS[e.spell]?.kind === 'heal')) sfxMag(curElem); } if (e.t === 'act'){ curElem = e.elem; curHero = e.who.side === 'hero' ? e.who.id : null; }
    if (e.t === 'msg'){ await bsay(e.text); continue; }
    if (e.t === 'act' && e.who.side === 'foe'){ await enemyLunge(Bs, spr(e.who)); continue; }
    if (e.t === 'act' || e.t === 'cast'){ if (e.who.side === 'hero'){ panelFx(hi(e.who), 'act'); if (e.t === 'act' && !(Bs.sys.settings.active === false)) await cameo(Bs, B, e.who); } else if (spr(e.who)) await enemyLunge(Bs, spr(e.who)); continue; }
    if (e.t === 'dmg'){
      if (e.who.side === 'foe'){ const s = spr(e.who);
        if (e.elem && e.mult && e.mult !== 1 && e.who.sp){ ((G.known ||= {})[e.who.sp] ||= {})[e.elem] = e.mult > 1 ? 1 : -1; foeList(B); }
        if (!(e.elem || curElem) && curHero) slash(Bs, s.x, s.y - s.displayHeight / 2, e.crit ? 'x' : SLASH[curHero] || 'cut');
        await window.HD2D?.vfx?.(Bs, e.elem || curElem || 'CASTIZO', { x:s.x, y:s.y - s.displayHeight / 2, spr:s }, e.mult || 1, !!e.crit);
        VFX.burst(Bs, s.x, s.y - s.displayHeight / 2, e.elem || curElem || 'slash', (e.mult || 1) > 1 ? 1.5 : 1); if (e.crit) VFX.burst(Bs, s.x, s.y - s.displayHeight / 2, 'crit');
        VFX.fx(Bs, e.elem || curElem || 'CASTIZO', s); if (e.crit) VFX.fx(Bs, 'CRIT', s);   // golpe pixelfx del tipo
        await enemyHurt(Bs, s, e.n, e.mult || 1, e.crit); }
      else { if (!e.poison) window.HD2D?.vfx?.(Bs, e.elem || 'CASTIZO', { x:192, y:236, party:true }, 1, false); VFX.burst(Bs, 192, 236, e.poison ? 'st_poison' : e.elem || 'slash', .7); if (!e.poison) VFX.fx(Bs, e.elem || 'CASTIZO', { x:192, y:256 }); sfx(e.crit ? 'crit' : 'hit'); Bs.cameras.main.shake(150, .012); partyHud(B); panelFx(hi(e.who), 'hit', e.n, '#ff8a70'); await hitStop(Bs, FEEL.stop); }
      continue; }
    if (e.t === 'miss'){ sfx('miss'); if (e.who.side === 'hero') panelFx(hi(e.who), 'act', '¡Fallo!', '#c8d0e0'); else { const s = spr(e.who); if (s) dnum(Bs, s.x, s.y - s.displayHeight * .55, '¡Fallo!', 'res'); } continue; }
    if (e.t === 'stat'){ sfx(e.up ? 'buff' : 'status'); const s = spr(e.who); VFX.burst(Bs, s ? s.x : 96 + hi(e.who) * 64, s ? s.y - 8 : 250, e.up ? 'up' : 'down'); if (!s) panelFx(hi(e.who), e.up ? 'heal' : 'hit'); await wait(200 / speed()); continue; }
    if (e.t === 'heal' || e.t === 'revive' || e.t === 'mpup'){ sfx('heal'); if (e.t !== 'mpup'){ const s = spr(e.who); VFX.fx(Bs, e.t === 'revive' ? 'REVIVE' : 'HEAL', s || { x:96 + hi(e.who) * 64, y:262 }); VFX.burst(Bs, s ? s.x : 96 + hi(e.who) * 64, s ? s.y - 10 : 250, e.t === 'revive' ? 'revive' : 'heal'); }
      if (e.who.side === 'hero'){ partyHud(B); panelFx(hi(e.who), 'heal', '+' + e.n, e.t === 'mpup' ? '#7ac8ff' : e.t === 'revive' ? '#ffd040' : '#7dffa0'); } else dnum(Bs, spr(e.who).x, spr(e.who).y - spr(e.who).displayHeight * .55, '+' + e.n, e.t === 'revive' ? 'rev' : 'heal');
      await wait(250 / speed()); continue; }
    if (e.t === 'ko'){ if (e.who.side === 'foe'){ await enemyFaint(Bs, spr(e.who)); G.defeated[e.who.sp || e.who.boss] = (G.defeated[e.who.sp || e.who.boss] || 0) + 1; countDefeat(e.who.sp); foeList(B); foeIcons(Bs, B); await bsay(`¡${e.who.name} queda fuera de combate!`); }
      else { partyHud(B); sfx('faint'); await bsay(`¡${e.who.name} cae redondo!`); } continue; }
    if (e.t === 'break'){ const s = spr(e.who); if (s){   // bucle r6: la ruptura se ve: golpe de cámara, destello dorado y cartel sobre el enemigo
        Bs.cameras.main.shake(260, .02); Bs.cameras.main.flash(120, 255, 210, 90); s.setTintFill?.(0xffe08a); setTimeout(() => s.clearTint?.(), 140);
        dnum(Bs, s.x, s.y - s.displayHeight - 14, '¡RUPTURA!', 'crit'); sfx('hit'); await wait(380 / speed()); } continue; }
    if (e.t === 'tension'){ sfx('buff'); partyHud(B); panelFx(hi(e.who) < 0 ? 0 : hi(e.who), 'heal', '⚡' + e.n, '#ffd24a'); const pm = $('pty')?.children[hi(e.who)]; if (pm) pm.dataset.tn = e.n; await wait(300 / speed()); continue; }
    if (e.t === 'status'){ sfx('status'); { const s = spr(e.who); { const k = String(e.st).toUpperCase(), head = k === 'SLEEP' || k === 'CONF'; VFX.fx(Bs, 'ST_' + k, s || { x:96 + hi(e.who) * 64, y:262 }); VFX.burst(Bs, s ? s.x : 96 + hi(e.who) * 64, s ? (head ? s.y - s.displayHeight : s.y - s.displayHeight / 2) : 250, 'st_' + String(e.st).toLowerCase()); } } partyHud(B); foeIcons(Bs, B); continue; }
    if (e.t === 'run'){ const s = spr(e.who); if (s){ sfx('bump'); await new Promise(r => Bs.tweens.add({ targets:[s, s.shadow], x:'+=90', alpha:0, duration:380, ease:'Cubic.in', onComplete:r })); foeList(B); } continue; }
    if (e.t === 'summon'){ placeEnemies(Bs, live(B.foes)); G.seen[e.who.sp] = 1; sfx('enc'); await wait(300 / speed()); continue; }
    if (e.t === 'tax'){ G.money = Math.max(0, G.money - e.n); sfx('bump'); continue; }
  }
  partyHud(B); foeIcons(Bs, B);
}

// ---------------- combate ----------------
async function runBattle(world, opts){
  await irisClose(); world.scene.pause(); world.scene.launch('Battle'); $('hud').hidden = true;
  const Bs = world.scene.get('Battle'); await new Promise(r => Bs.events.once('create', r));
  window.HD2D?.setFront?.(true);
  const g0 = Bs.children.list.find(o => o.type === 'Graphics'); if (g0 && !window.HD2D?.enabled){ g0.clear(); g0.fillGradientStyle(0x8ec8f0, 0x8ec8f0, 0xf0d8b0, 0xf0d8b0, 1); g0.fillRect(-640, -480, 1664, 1088); }   // cubre cualquier forma de pantalla (escenario centrado)
  const trainer = opts.trainer, tName = trainer && (trainer.name || CAST[trainer.cast]?.name);
  const bonus = GUION.worldStates?.[G.world]?.encLvlBonus || 0, enc = opts.enc && bonus ? { ...opts.enc, table:opts.enc.table.map(([s, a, b, w]) => [s, a + bonus, b + bonus, w]) } : opts.enc;
  const foes = trainer ? trainerGroup(opts.id, opts.boss) : enc ? wildGroup(enc)
    : [foeFighter(opts.wild.sp, opts.wild.lvl), ...Array.from({ length:(Math.random() * 3) | 0 }, () => foeFighter(opts.wild.sp, Math.max(2, opts.wild.lvl - 1)))];
  letterize(foes);
  const B = makeBattle(activeTeam(), foes, { bag:G.bag, trainer:!!trainer }); B.Bs = Bs; rollOpening(B);
  $('wrap')?.classList.add('btl');   // lienzo con filtro lineal: el arte pintado no se ve a bloques
  foes.forEach(f => { G.seen[f.sp || f.boss] = 1; });
  sfx('enc');
  const villainy = trainer && (/decreto|octavio|comandante/i.test(opts.id) || /DECRETO/i.test(tName || ''));
  Music.play(!trainer ? 'battle' : villainy ? 'villain' : trainer.final || trainer.trainer?.boss ? bossMusic(G.map, trainer) : 'battle', { xf:.5 });
  placeEnemies(Bs, foes); partyHud(B); foeList(B); irisOpen();
  const names = [...new Set(foes.map(f => f.name))];
  await bsay(trainer ? (trainer.trainer?.boss ? `¡${tName} os planta cara!` : `¡${tName} os echa sus bichos encima!`) : foes.length > 1 ? `¡Aparecen ${foes.length} bichos: ${names.join(', ')}!` : `¡Aparece ${names[0]}!`, 900);
  if (B.opening) await bsay(B.opening === 'foe' ? '¡Os sorprenden por la espalda!' : '¡Pilláis a los bichos desprevenidos!', 900);
  if (trainer?.trainer.intro) await say(trainer.trainer.intro, trainer.cast, tName);
  let result = null;
  try {
    while (!result){
      // --- órdenes
      const plans = []; let fled = false;
      const skipH = B.opening === 'foe' && B.round === 0, skipF = B.opening === 'hero' && B.round === 0;   // emboscada: solo actúa un bando en la 1.ª ronda
      const able = skipH ? [] : B.heroes.filter(f => f.hp > 0);
      if (G.auto && Input.held.b){ G.auto = false; toast('Combate automático: NO'); }
      Bs.tweens.timeScale = speed();
      for (let k = 0; k < able.length; k++){
        const f = able[k], pi = B.heroes.indexOf(f), tac = f.ref.tac || 'cabeza';
        if (G.auto && tac !== 'manual'){ plans.push(heroPlan(B, f, tac)); continue; }
        $('pty').children[pi]?.classList.add('on');
        const p = await orders(B, f, k); $('pty').children[pi]?.classList.remove('on');
        if (p === 'auto'){ k--; continue; }
        if (p === 'back'){ plans.pop(); k -= 2; continue; }
        if (p === 'flee'){ fled = true; break; }
        plans.push(p);
      }
      if (fled){
        const ch = fleeChance(B);
        if (!ch){ await bsay('¡No se puede huir de este combate!'); continue; }
        if (Math.random() < ch){ await bsay('¡Salís por patas!'); result = 'run'; break; }
        await bsay('¡No hay manera de escapar!'); plans.length = 0;
      }
      plans.forEach(p => { if (p.kind === 'defend') p.actor.defending = true; });
      if (!skipF) for (const f of live(B.foes)) for (let a = 0; a < f.acts; a++){ const p = foePlan(B, f); if (p) plans.push(p); }
      clearLog();
      for (const p of turnOrder(B, plans)){ await play(Bs, B, act(B, p)); if ((result = outcome(B))) break; }
      if (!result){ await play(Bs, B, endRound(B)); result = outcome(B); }
    }
  } finally { $('pty')?.remove(); UI.querySelectorAll('.sticon,#fcur,.dnum').forEach(e => e.remove()); Bs.tweens.timeScale = 1; }
  window.HD2D?.setFront?.(false);
  (Bs.enemies || []).forEach(s => { s.shadow?.destroy(); s.destroy(); }); Bs.enemies = [];
  const close = () => { window.HD2D?.battleEnd(); world.scene.stop('Battle'); world.scene.resume(); };
  if (result === 'win') await victory(B, trainer);
  else settle(B, false);
  $('bmsg')?.remove(); $('wrap')?.classList.remove('btl');
  if (result === 'lose' && trainer?.trainer.canLose){
    if (trainer.trainer.lose) await say(trainer.trainer.lose, trainer.cast, tName);
    healAll(); close(); hud(); return 'scripted';
  }
  if (result === 'lose'){
    if (trainer?.trainer.lose) await say(trainer.trainer.lose, trainer.cast, tName);
    Music.play('sad'); const lost = Math.floor(G.money / 2); G.money -= lost;
    await say([`Todo el grupo está por los suelos... Perdéis ${lost} €.`, 'Despertáis en la última Farmacia de guardia.']);
    healAll();
    const h = G.lastHeal || { map:Object.keys(MAPS).find(k => MAPS[k].start), ...Object.values(MAPS).find(m => m.start).start, dir:'down' };
    close(); world.loadMap(h.map, h.x, h.y, h.dir);
    return 'lose';
  }
  close();
  if (result !== 'win' || !trainer) Music.play(mapMusic(G.map));
  hud(); autosave();   // tras el combate
  return result;
}
async function victory(B, trainer){
  Music.jingle('victory'); Music.cur = mapMusic(G.map);
  const r = rewards(B); G.money += r.gold; const tell = t => bsay(t, G.auto ? 1400 : Infinity);
  await tell(`¡Victoria! Ganáis ${r.xp} puntos de experiencia y ${r.gold} €.`);
  await expWindow(B, r);
  for (const d of r.drops){ G.bag[d.item] = (G.bag[d.item] || 0) + 1; ((G.drops ||= {})[d.who.sp] ||= []).includes(d.item) || G.drops[d.who.sp].push(d.item); sfx('jitem'); await tell(`¡${d.who.name} suelta ${ITEMS[d.item].name}!`); }
  for (const u of settle(B, true)){
    const nm = HEROES[u.h.id].name; sfx('jlvl'); await wait(120);
    await lvlWindow(u, nm, u.learn.map(k => `${nm} aprende ${SPELLS[k].name}.`));
  }
}
async function joinHero(id, lines){
  if (lines) await say(lines, id, HEROES[id].name.toUpperCase());
  const lv = flag('boost_nv55') ? 55 : flag('boost_nv40') ? 40 : Math.max(1, Math.round(activeTeam().reduce((a, h) => a + h.lvl, 0) / Math.max(1, activeTeam().length)) - 1);   // flag de la subida a Nv40: los reclutas entran a 40
  const h = newHero(id, lv); G.heroes.push(h); setFlag('join:' + id); sfx('badge');
  await say(`¡${HEROES[id].name} (${HEROES[id].cls}) se une al grupo! Nivel ${h.lvl}.${G.heroes.length > 4 ? ' Espera en la reserva (Menú → Grupo).' : ''}`);
}
