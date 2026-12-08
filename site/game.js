'use strict';
// =====================================================================
//  MADRID LEYENDAS — motor (Phaser 3 + capa DOM)
//  Datos: data.js (bichos/movimientos), story.js (personajes/diálogos),
//  maps.js (zonas). Arte: art.js (todo generado en código).
// =====================================================================
const TILE = 24, ENC_RATE = 1;
// Vista adaptable: el escenario de diseño mide 384×288 (4:3); la vista lógica VW×VH toma la forma real de #wrap.
// Vertical: 384 de ancho y más alto (más campo hacia arriba/abajo). Horizontal: 288 de alto y más ancho.
let VW = 384, VH = 288;
function fitView(){
  const r = document.getElementById('wrap').getBoundingClientRect(), a = clamp((r.width || 4) / (r.height || 3), .4, 2.6);
  const w = a < 4 / 3 ? 384 : Math.round(288 * a), h = a < 4 / 3 ? Math.round(384 / a) : 288;
  const wrap = document.getElementById('wrap'); wrap.classList.toggle('tall', h > w * 1.15);
  wrap.style.setProperty('--band', Math.max(0, (r.width - r.height * 4 / 3) / 2) + 'px');   // franjas laterales fuera del 4:3 (mandos en horizontal)
  if (w === VW && h === VH) return false; VW = w; VH = h; return true;
}
// centro vertical de la cámara de combate (zoom z). En vertical, las fichas tapan el ~25 % de arriba y las órdenes el ~45 % de abajo:
// el centro de los bichos (y ≈ 153 del escenario) se sube al 39 % del alto, en la franja libre entre ambas.
const battleCY = (z = 1) => VH > VW * 1.15 ? 153 + .105 * VH / z : VW / VH > 1.5 ? 168 : 144;
const SOLID = new Set('#^T~fLBSWC'.split(''));
const DIRV = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] };
const VIEW = { down:0, up:1, left:2, right:2 };
const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));

// ---------------- ESTADO ----------------
let G = null;   // partida
const flag = f => !!G.flags[f];
const setFlag = f => { G.flags[f] = 1; };
// guarda en local (solo si algo cambió: ts = última modificación) y, salvo force, deja la subida a la nube en cola
let lastJson = '';
function save(force){ try { const j = JSON.stringify({ ...G, ts:0 }); if (j !== lastJson || force){ G.ts = Date.now(); lastJson = j; localStorage.setItem(SAVE_KEY, JSON.stringify(G)); if (!force) Cloud.queue(); } return true; } catch { return false; } }
const autosave = () => { if (G && G.map) save(); };
// «Guardar» manual: local + nube ahora. Devuelve el texto para el jugador.
async function saveNow(){
  if (!save(true)) return 'No se ha podido guardar (¿modo privado?).';
  if (!Cloud.on) return 'Partida guardada.';
  Cloud.set('ml.cloud.dirty', '1');
  const r = await Cloud.flush();
  return r === 'subida' ? 'Partida guardada aquí y en la nube.' : r === 'conflicto' ? 'Guardada aquí. La nube tiene una partida MÁS reciente (otro dispositivo): no se ha pisado.' : 'Guardada aquí. Sin conexión: se subirá a la nube en cuanto haya red.';
}
function loadSave(){ const s = Cloud.local(); return s && s.map && MAPS[s.map] ? s : null; }
// ---------------- AUDIO (beeps WebAudio) ----------------
let AC = null;
let NZ = null;   // ruido blanco compartido (golpes, tajos, chispas)
// seq: [f, dur, tipo, vol, f2] · tipo 'noise' = ruido filtrado paso-bajo de f a f2 · f2 = glissando · f=0 es silencio
function beep(seq){ try { AC = AC || new (window.AudioContext||window.webkitAudioContext)(); let t = AC.currentTime;
  if (!NZ){ NZ = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NZ.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  for (const [f,d,type='square',v=.06,f2] of seq){ const g = AC.createGain(); g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(.0001,t+d);
    if (type === 'noise'){ const s = AC.createBufferSource(), lp = AC.createBiquadFilter(); s.buffer = NZ; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f,t); if (f2) lp.frequency.exponentialRampToValueAtTime(f2,t+d); s.connect(lp).connect(g).connect(AC.destination); s.start(t); s.stop(t+d); }
    else { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.max(1,f),t); if (f2) o.frequency.exponentialRampToValueAtTime(f2,t+d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t+d); }
    t += d*.9; } } catch {} }
const SFX = { blip:[[880,.04]], sel:[[660,.05],[990,.06]], tick:[[1400,.012,'square',.012]], back:[[500,.05],[330,.07]],
  hit:[[2200,.09,'noise',.16,260],[170,.1,'sawtooth',.09,60]], crit:[[3200,.18,'noise',.2,200],[320,.2,'sawtooth',.12,70],[1500,.08,'square',.05,3000]],
  slash:[[6000,.11,'noise',.09,1400]], miss:[[900,.14,'noise',.05,3200]],
  mag0:[[500,.28,'sine',.09,1500],[800,.2,'triangle',.05,2200]], mag1:[[2500,.35,'noise',.1,300],[200,.3,'sawtooth',.06,60]], mag2:[[1200,.1,'square',.04,300],[1800,.2,'triangle',.07,500]], mag3:[[300,.3,'triangle',.09,900],[2000,.2,'noise',.05,5000]],
  buff:[[523,.07,'triangle'],[659,.07,'triangle'],[880,.14,'triangle',.07]], status:[[300,.12,'sawtooth',.06,120],[200,.14,'sawtooth',.05,90]], item:[[1000,.05],[1500,.09,'triangle',.07]],
  heal:[[523,.1,'triangle'],[659,.1,'triangle'],[784,.18,'triangle']],
  lvl:[[523,.08],[659,.08],[784,.08],[1046,.2]], badge:[[392,.12],[523,.12],[659,.12],[784,.12],[1046,.35,'triangle',.08]], catch:[[300,.1],[200,.1],[300,.1],[1200,.25,'triangle']],
  jlvl:[[392,.09,'triangle'],[523,.09,'triangle'],[659,.09,'triangle'],[784,.09,'triangle'],[1046,.12,'triangle',.08],[784,.08,'triangle'],[1046,.14,'triangle'],[1318,.4,'triangle',.09]], jitem:[[1318,.06,'triangle'],[1568,.06,'triangle'],[2093,.22,'triangle',.07]],
  faint:[[400,.1,'sawtooth'],[250,.12,'sawtooth'],[120,.25,'sawtooth']], bump:[[90,.05,'square',.04]], enc:[[880,.06],[0.01,.03],[880,.06],[0.01,.03],[880,.12]] };
const sfx = k => SFX[k] && beep(SFX[k]);
const sfxMag = elem => sfx('mag' + ((Math.max(0, TYPES.indexOf(elem)) + 3) % 4));   // un timbre de hechizo por elemento
// ---------------- MÚSICA (Web Audio, bucles sin hueco) ----------------
const Music = { cur:null, src:null, gain:null, bufs:{}, on:true, name:null, t0:0, pos:{},
  ctx(){ AC = AC || new (window.AudioContext||window.webkitAudioContext)(); return AC; },
  async buf(n){ if (!this.bufs[n]) this.bufs[n] = fetch(`music/${n}.ogg`).then(r => r.arrayBuffer()).then(b => this.ctx().decodeAudioData(b)); return this.bufs[n]; },
  // fundido cruzado de potencia constante; el tema sale por donde iba (this.pos) si se vuelve a él (combate -> mapa) y nunca se reinicia si ya suena
  async play(n, { loop = true, xf = 1.6 } = {}){
    if (n === this.cur && loop) return; this.cur = loop ? n : this.cur;
    if (!this.on) return;
    try { const ac = this.ctx(), b = await this.buf(n); if (loop && this.cur !== n) return;
      this.fade(xf); const g = ac.createGain(), src = ac.createBufferSource(); src.buffer = b; src.loop = loop;
      g.gain.setValueAtTime(0, ac.currentTime); g.gain.setValueCurveAtTime(Float32Array.from({ length:24 }, (_, i) => .55 * Math.sin(i / 23 * Math.PI / 2)), ac.currentTime, xf);
      src.connect(g).connect(ac.destination); src.start(0, loop ? (this.pos[n] || 0) % b.duration : 0);
      if (loop){ this.src = src; this.gain = g; this.name = n; this.t0 = ac.currentTime - (this.pos[n] || 0); } else { this.src = null; src.onended = () => { const c = this.cur; this.cur = null; c && this.play(c); }; }
    } catch (e) { console.warn('music', n, e.message); } },
  fade(d = .5){ if (!this.src) return; const ac = this.ctx(), g = this.gain, s = this.src, v = g.gain.value, t = ac.currentTime;
    if (this.name) this.pos[this.name] = t - this.t0;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(v, t); g.gain.setValueCurveAtTime(Float32Array.from({ length:24 }, (_, i) => v * Math.cos(i / 23 * Math.PI / 2)), t, d); s.stop(t + d + .05); this.src = null; this.name = null; },
  jingle(n){ const c = this.cur; this.fade(); this.cur = c; this.play(n, { loop:false }); },
  toggle(){ this.on = !this.on; try { localStorage.setItem('ml.music', this.on ? '1' : '0'); } catch {} const c = this.cur; if (!this.on) this.fade(); else { this.cur = null; c && this.play(c); } },
  prefetch(...ns){ ns.forEach(n => n && this.on && this.buf(n).catch(() => {})); },
};
try { Music.on = localStorage.getItem('ml.music') !== '0'; } catch {}
['pointerdown','keydown'].forEach(ev => addEventListener(ev, () => { if (AC && AC.state === 'suspended') AC.resume(); }, { passive:true }));
// pista por lugar (lista y diseño en docs/MUSICA.md); los mapas vecinos comparten pista para que el cruce no la reinicie
const MUSIC_OF = { casa:'casa', trastero:'casa', escuelas:'casa', cloacas:'dungeon', escuelas_sotano:'dungeon', barco:'dungeon', gym_julian:'fantasma', gym_ariel:'fantasma',
  gym_leandro:'gym', gym_soraya:'gym', gym_alba:'gym', gym_saul:'gym', gym_elias:'gym', casino:'casino', verbena:'verbena', liga:'liga', palacio:'palacio', gym_octavio:'palacio',
  azca:'azca', castellana:'parque', retiro:'parque', moncloa:'parque', faro:'parque', tetuan:'calle', chamberi:'calle', lavapies:'calle', sol:'calle', salamanca:'calle', usera:'calle',
  carretera:'meseta', penafria:'meseta', torrevieja:'costa', laguna:'costa', bali:'bali', templo_monos:'bali', arrecife:'bali', torre:'torre', torre_6:'torre', torre_12:'torre' };
const mapMusic = id => { const m = MAPS[id]; if (!m) return 'calle'; return MUSIC_OF[id] || (m.theme === 'liga' ? 'liga' : m.theme === 'interior' ? 'casa' : m.theme === 'gym' ? 'gym' : 'calle'); };
const bossMusic = (id, trainer) => trainer?.final ? 'champion' : /^(palacio|gym_octavio|torre_12)$/.test(id) ? 'boss_final' : /^torre/.test(id) ? 'boss_torre' : /^gym_/.test(id) ? 'gym' : 'boss';

// ---------------- ENTRADA (teclado + botones táctiles) ----------------
const Input = { held:{}, stack:[], world:null };
function press(k){ const h = Input.stack[Input.stack.length-1]; if (h) h(k); else if (Input.world) Input.world(k); }
const KEYMAP = { ArrowUp:'up', KeyW:'up', ArrowDown:'down', KeyS:'down', ArrowLeft:'left', KeyA:'left', ArrowRight:'right', KeyD:'right',
  KeyZ:'a', Space:'a', Enter:'a', KeyX:'b', Escape:'b', Backspace:'b', KeyM:'start', ShiftLeft:'b' };
addEventListener('keydown', e => { const k = KEYMAP[e.code]; if (!k) return; e.preventDefault(); if (!Input.held[k]) press(k); Input.held[k] = true; });
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) Input.held[k] = false; });
if (matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window) document.body.classList.add('touch');
// botones táctiles: pad.js
// espera una tecla concreta (la UI se apila encima del mundo)
function waitKeys(keys){ return new Promise(res => { const h = k => { if (keys.includes(k)) { Input.stack.splice(Input.stack.indexOf(h),1); res(k); } }; Input.stack.push(h); }); }

// ---------------- UI DOM ----------------
const UI = $('ui');
function el(tag, cls, html){ const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fill = s => String(s).replace(/\{name\}/g, 'Nico');
async function say(lines, cast, name){
  if (!Array.isArray(lines)) lines = [lines];
  const box = el('div','panel'); box.id = 'dlg'; UI.appendChild(box);
  try {
    for (const raw of lines){
      const text = fill(raw);
      box.innerHTML = (cast && CAST[cast] ? `<img src="${portraitURL(cast)}" alt="">` : '') + `<div style="flex:1"><b>${esc(name || '')}</b><p></p></div><span class="next">▼</span>`;
      if (!name) box.querySelector('b').remove();
      const p = box.querySelector('p'); let i = 0, done = false;
      const skip = () => { done = true; };
      box.onclick = () => press('a');
      const typing = (async () => { while (i < text.length && !done){ i += 2; p.textContent = text.slice(0,i); if (i % 6 === 0) sfx('blip'); await wait(16); } p.textContent = text; done = true; })();
      const h = k => { if (k === 'a' || k === 'b'){ if (!done) skip(); else { Input.stack.splice(Input.stack.indexOf(h),1); resolveLine(); } } };
      let resolveLine; const lineDone = new Promise(r => resolveLine = r); Input.stack.push(h);
      await typing; await lineDone;
    }
  } finally { box.remove(); }
}
// menú: items = [{label, right?, disabled?}] o strings. Devuelve índice o -1 (B)
function choose(items, {title, cancel=true, start=0, style, cls, onsel} = {}){
  return new Promise(res => {
    const m = el('div','panel'); m.id = 'menu'; if (cls) m.classList.add(cls); if (style) Object.assign(m.style, style);
    if (title) m.appendChild(el('h4', null, esc(title)));
    const its = items.map(it => typeof it === 'string' ? { label:it } : it);
    let sel = clamp(start, 0, its.length-1);
    const btns = its.map((it,i) => { const b = el('button', null, `<span>${it.html || esc(it.label)}</span>${it.right != null ? `<small>${esc(it.right)}</small>` : ''}`);
      b.disabled = !!it.disabled; b.onpointerenter = () => { sel = i; draw(); }; b.onclick = () => { sel = i; finish(i); }; m.appendChild(b); return b; });
    const draw = () => { btns.forEach((b,i) => { b.classList.toggle('sel', i === sel); if (i === sel) b.scrollIntoView({block:'nearest'}); }); onsel?.(sel); };
    const finish = v => { if (v >= 0 && (!its[v] || its[v].disabled)) return; Input.stack.splice(Input.stack.indexOf(h),1); m.remove(); sfx('sel'); res(v); };   // lista vacía (p. ej. sin objetivos): no hace nada
    const cols = () => { const cs = getComputedStyle(m); return cs.display === 'grid' ? cs.gridTemplateColumns.split(' ').length : 1; };   // columnas reales (2 en vertical, 3 en horizontal…)
    const h = k => { if (k === 'up' || k === 'down' || k === 'left' || k === 'right'){ const n = gridMove(sel, k, cols(), its.length); if (n !== sel){ sel = n; draw(); sfx('blip'); } }
      else if (k === 'a') finish(sel); else if ((k === 'b' || k === 'start') && cancel) finish(-1); };
    Input.stack.push(h); UI.appendChild(m); draw();
  });
}
let toastT = 0;
function toast(t){ let e = $('toast'); if (!e){ e = el('div','panel'); e.id = 'toast'; UI.appendChild(e); } e.textContent = t; e.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => e.style.opacity = 0, 1800); }
function slides(list, hint='A / toca para seguir'){
  return new Promise(async res => {
    const s = el('div'); s.id = 'slide'; UI.appendChild(s);
    for (const sl of list){
      const o = typeof sl === 'string' ? { text:sl } : sl;
      s.innerHTML = (o.cast && CAST[o.cast] ? `<img src="${portraitURL(o.cast)}" alt="">` : '') + (o.title ? `<h2 style="color:var(--gold);margin:0">${esc(o.title)}</h2>` : '') +
        `<p>${esc(fill(o.text||''))}</p><span class="hint">${hint}</span>`;
      s.onclick = () => press('a'); await waitKeys(['a','b']); sfx('blip');
    }
    s.remove(); res();
  });
}

// ---------------- BICHOS (solo enemigos): sprites ----------------
const SP = id => SPECIES[id];
const newMon = (id, lvl) => ({ sp:id, lvl });   // compat: las pruebas lanzan combates con runBattle(w, { wild:newMon(...) })
const chip = t => `<span class="chip" style="background:${TYPE_COLOR[t]||'#ccc'}">${esc(t)}</span>`;
function sheetFor(id){ const s = SP(id), ai = AIART.mon(id); if (ai) return ai; return s.shape === 'partner' ? partnerSheet(s.stage||0) : foeSheet({ shape:s.shape, color:s.color }); }
function sheetTex(scene, key, canvas, sz){
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.addCanvas(key, canvas), cols = canvas.width/sz, rows = canvas.height/sz;
  for (let r=0; r<rows; r++) for (let c=0; c<cols; c++) t.add(r*cols+c, 0, c*sz, r*sz, sz, sz);
  return key;
}
const monTex = (scene, id) => { const s = sheetFor(id); return sheetTex(scene, 'mon_'+id, s, s.sz); };
const humSheet = cast => AIART.hum(cast) || humanSheet(cast);
const humanTex = (scene, cast) => { const s = humSheet(cast); return sheetTex(scene, 'hum_'+cast, s, s.sz); };
const humScale = cast => { const s = humSheet(cast); return 48 / s.sz * (s.wscale || 1); };
function monIcon(id){ const s = sheetFor(id), z = s.sz, c = mk(z,z); c.getContext('2d').drawImage(s, 0, 0, z, z, 0, 0, z, z); return c.toDataURL(); }
const ICONS = {}; const iconURL = id => ICONS[id] || (ICONS[id] = monIcon(id));

// ---------------- TILES (pintados en código) ----------------
const THEME = {
  street:{ wall:0xc0603e, roof:0x7a3a34, floor:0xd8cdb4 }, park:{ wall:0xb87a4a, roof:0x5a6a3a, floor:0xd6c9a0 },
  interior:{ wall:0xe8dcc0, roof:0x6a4a3a, floor:0xb07a48 }, gym:{ wall:0x3a3f5c, roof:0x2a2d44, floor:0x8a8fa8 },
  station:{ wall:0xe8e4d8, roof:0x2a4a8a, floor:0x9a948a }, palace:{ wall:0xe6dcc4, roof:0x5a6478, floor:0xcfc3a6 },
  liga:{ wall:0x2a3150, roof:0x1a1f36, floor:0x5a4a8a } };
function paintTile(g, ch, x, y, map, rr){
  const R = penOf(g), th = THEME[map.theme] || THEME.street, acc = map.accent ?? th.wall, px = x*TILE, py = y*TILE, T = TILE;
  const at = (dx,dy) => (map.tiles[y+dy]||'')[x+dx];
  const pave = () => { R(px,py,T,T,hx(th.floor)); R(px,py,T,1,sh(th.floor,.88)); R(px,py,1,T,sh(th.floor,.88)); R(px+12,py,1,T,sh(th.floor,.93)); R(px,py+12,T,1,sh(th.floor,.93)); if (rr() < .15) R(px+(rr()*20|0),py+(rr()*20|0),2,2,sh(th.floor,.8)); };
  const grass = () => { R(px,py,T,T,'#5fae4a'); for (let i=0;i<5;i++) R(px+(rr()*22|0),py+(rr()*22|0),2,1,'#7cc85e'); };
  const wallFace = col => { R(px,py,T,T,hx(col)); for (let yy=3; yy<T; yy+=6) R(px,py+yy,T,1,sh(col,.85)); };
  switch (ch){
    case ',': grass(); break;
    case '"': R(px,py,T,T,'#3f8f3a'); for (let i=0;i<6;i++){ const bx = px+2+(i%3)*8+(rr()*3|0), by = py+3+(i>2?11:0); R(bx,by+3,2,6,'#2a6a2a'); R(bx+2,by,2,9,'#58b850'); R(bx+4,by+3,2,6,'#2a6a2a'); } break;
    case '=': R(px,py,T,T,'#4a4a52'); if (rr()<.3) R(px+(rr()*20|0),py+(rr()*20|0),3,1,'#5a5a62'); if ((x+y)%4===0 && at(-1,0)==='=' && at(1,0)==='=' && at(0,-1)!=='=') R(px+4,py+11,12,2,'#e8e0c0'); break;
    case '*': grass(); for (let i=0;i<4;i++){ const fx = px+3+(rr()*17|0), fy = py+3+(rr()*17|0); R(fx,fy,3,3,['#f04a6a','#f6c445','#ffffff','#b46af0'][i]); R(fx+1,fy+1,1,1,'#fff6c0'); } break;
    case 'T': (map.theme==='street'||map.theme==='palace') ? pave() : grass(); R(px+10,py+15,4,8,'#6a4428'); ball(g,px+12,py+10,10,9,0x3a8a3a); ball(g,px+9,py+8,5,4,0x5ab04a); break;
    case '~': R(px,py,T,T,'#3a7ac8'); for (let i=0;i<3;i++) R(px+(rr()*16|0),py+4+i*7,6,1,'#7ab4f0'); if (!'~'.includes(at(0,-1)||'~')) R(px,py,T,3,'#d8cdb4'); break;
    case 'f': grass(); for (let i=0;i<4;i++) R(px+2+i*6,py+6,3,14,'#e8e0d0'); R(px,py+9,T,2,'#c8c0b0'); R(px,py+16,T,2,'#c8c0b0'); break;
    case 'L': pave(); R(px+11,py+6,3,17,'#2a2a30'); R(px+7,py+1,11,6,'#2a2a30'); R(px+8,py+2,9,4,'#ffe08a'); R(px+9,py+22,7,2,'#2a2a30'); break;
    case 'B': pave(); R(px+2,py+8,20,4,'#8a5a32'); R(px+2,py+13,20,3,'#8a5a32'); R(px+3,py+16,2,5,'#2a2a30'); R(px+19,py+16,2,5,'#2a2a30'); break;
    case 'S': pave(); R(px+11,py+12,3,11,'#6a4428'); R(px+3,py+3,18,11,'#2a4a8a'); R(px+4,py+4,16,9,'#f4efe4'); R(px+6,py+6,12,1,'#2a4a8a'); R(px+6,py+9,9,1,'#2a4a8a'); break;
    case '#': { const col = acc; wallFace(col); const below = at(0,1); if (below && !'#^DGP'.includes(below)) R(px,py+T-4,T,4,sh(col,.6));
      else if ((x+y*3)%2===0){ R(px+6,py+5,12,12,'#f4efe4'); R(px+7,py+6,10,10,'#6ab0e8'); R(px+7,py+6,10,3,'#a8d8ff'); R(px+12,py+6,1,10,'#f4efe4'); R(px+4,py+17,16,2,'#2a2a30'); } break; }
    case '^': R(px,py,T,T,hx(th.roof)); for (let yy=0; yy<T; yy+=4) R(px+((yy/4)%2?0:6),py+yy,T,1,sh(th.roof,.7)); R(px,py,T,1,sh(th.roof,1.3)); break;
    case 'D': wallFace(acc); R(px+5,py+3,14,21,'#5a3420'); R(px+6,py+4,12,20,'#7a4a2a'); R(px+15,py+13,2,2,'#f6c445'); break;
    case 'G': wallFace(acc); R(px+2,py+2,20,22,'#f6c445'); R(px+4,py+4,16,20,'#1a1f36'); R(px+11,py+5,2,19,'#f6c445'); g.fillStyle = '#e94f37'; g.beginPath(); g.arc(px+12,py+9,4,0,7); g.fill(); break;
    case 'P': wallFace(acc); R(px+3,py+8,18,16,'#bfe8d8'); R(px+3,py+8,18,2,'#2a6a4a'); R(px+12,py+10,1,14,'#2a6a4a'); R(px+7,py,10,8,'#1a1f36'); R(px+10,py+1,4,6,'#3ae07a'); R(px+8,py+3,8,2,'#3ae07a'); break;
    case 'M': pave(); R(px+2,py+8,20,16,'#2a2a30'); for (let i=0;i<4;i++) R(px+3,py+11+i*3,18,1,'#4a4a52'); R(px+6,py,12,8,'#e94f37'); R(px+6,py+3,12,2,'#2a4a8a'); R(px+10,py+1,4,1,'#fff'); break;
    case '_': if (map.theme==='gym'||map.theme==='liga'){ R(px,py,T,T,hx((x+y)%2 ? th.floor : acc)); R(px,py,T,1,'rgba(0,0,0,.15)'); }
      else { R(px,py,T,T,hx(th.floor)); for (let yy=0; yy<T; yy+=6) R(px,py+yy,T,1,sh(th.floor,.8)); R(px+((y%2)?8:16),py,1,T,sh(th.floor,.8)); } break;
    case 'R': R(px,py,T,T,hx(acc)); R(px+2,py,1,T,sh(acc,1.3)); R(px+T-3,py,1,T,sh(acc,1.3)); break;
    case 'W': R(px,py,T,T,hx(th.wall)); R(px,py+T-5,T,5,sh(th.wall,.6)); R(px,py+T-6,T,1,sh(th.wall,1.2)); break;
    case 'C': R(px,py,T,T,hx(th.floor)); R(px+1,py+4,22,16,'#8a5a32'); R(px+1,py+4,22,3,'#b07a48'); R(px+1,py+19,22,2,'#5a3420'); break;
    default: pave();
  }
}
function renderMap(id){
  const map = MAPS[id], w = map.tiles[0].length, h = map.tiles.length, c = mk(w*TILE, h*TILE), g = c.getContext('2d');
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) paintTile(g, map.tiles[y][x], x, y, map, rngOf(hsh(x,y)+id.length));
  return c;
}

// ---------------- NPCs ----------------
const NPC = id => STORY.npcs[id];
function gateOpen(gt){ return !!gt && cond(gt); }
function npcVisible(id){ const n = NPC(id); if (!n) return false;
  if (n.showIf && !flag(n.showIf)) return false; if (n.hideIf && flag(n.hideIf)) return false; if (n.gate && gateOpen(n.gate)) return false; return true; }

async function talk(scene, id){
  const n = NPC(id), nm = n.name || CAST[n.cast]?.name || '';
  G.flags['talk:'+id] = 1;
  const said = () => n.afterIf ? (cond(n.afterIf) && n.after ? n.after : n.lines) : (n.after && flag('got:'+id)) ? n.after : (n.lines || n.after);
  const sfi = [].concat(n.setFlagIf || []).find(o => !flag(o.flag) && cond(o.when));
  if (sfi && (!n.trainer || flag('beat:'+id))){
    await say(sfi.lines || said(), n.cast === '*' ? null : n.cast, nm); setFlag(sfi.flag);
    if (sfi.keyItem) await applyAfter({ keyItems:[sfi.keyItem] });
    if (ITEMS[sfi.item]){ G.bag[sfi.item] = (G.bag[sfi.item]||0) + 1; await say(`Recibes ${ITEMS[sfi.item].name}.`); }
  } else if (n.trainer){
    const phase = n.trainer.boss && GUION.bosses[n.trainer.boss]?.nextPhase;
    if (!flag('beat:'+id)){
      if (n.lines) await say(n.lines, n.cast, nm);
      const res = await runBattle(scene, { trainer:n, id });
      if (res === 'scripted') setFlag('beat:'+id);
      if (res === 'win'){
        setFlag('beat:'+id);
        if (n.trainer.win) await say(n.trainer.win, n.cast, nm);
        if (n.trainer.boss) await bossWon(scene, n, id, n.trainer.boss);
      }
    } else if (phase && !flag('boss:'+phase)) await bossWon(scene, n, id, null, phase);
    else await say(n.after || n.trainer.win || n.lines, n.cast, nm);
  } else if (n.starter && !flag('starter')){
    if (n.lines) await say(n.lines, n.cast, nm);
    await chooseMascot();
  } else if (n.give && !flag('got:'+id)){
    if (n.lines) await say(n.lines, n.cast, nm);
    setFlag('got:'+id); sfx('sel');
    if (n.give.keyItem) await applyAfter({ keyItems:[n.give.keyItem] });
    if (ITEMS[n.give.item]){ G.bag[n.give.item] = (G.bag[n.give.item]||0) + (n.give.qty || 1); await say(`Recibes ${n.give.qty || 1} × ${ITEMS[n.give.item].name}.`); }
  } else {
    const ls = said(); if (ls) await say(ls, n.cast === '*' ? null : n.cast, nm);
  }
  if (n.quiz && !flag(n.quiz.flag) && cond(n.quiz.when ?? true)) await quiz(n, nm);
  if (n.countOnce && !flag('cnt:'+id) && cond(n.countOnce.when ?? true)){ setFlag('cnt:'+id); const c = n.countOnce.c; G.counts = G.counts || {}; G.counts[c] = (G.counts[c]||0) + 1; sfx('sel');
    if (n.countOnce.lines) await say(n.countOnce.lines, n.cast === '*' ? null : n.cast, nm); toast(`${n.countOnce.label || c}: ${G.counts[c]}`); }
  if (n.quest && GUION.quests[n.quest] && !flag('qstart:'+n.quest)){ setFlag('qstart:'+n.quest); sfx('sel'); toast(`Nueva misión: ${GUION.quests[n.quest].title}`); }
  if (n.heal){ healAll(); sfx('heal'); Music.jingle('inn'); setLastHeal(); const r = GUION.rituals?.farmacia || {};
    if (n.save || r.save) save();
    await say([`El grupo está como nuevo.${n.save || r.save ? ' (Partida guardada.)' : ''}`, ...(r.sayXpToNext ? [activeTeam().map(h => `${HEROES[h.id].name}: ${Math.max(0, xpFor(h.lvl + 1) - h.xp)} EXP para el nivel ${h.lvl + 1}`).join(' · ')] : []), ...(r.bye ? [r.bye] : [])], n.cast, nm); }
  if (n.shop) await shop(n.shop);
  if (n.setFlag) setFlag(n.setFlag);
  scene.refreshNpcs?.();
}
// test de preguntas (autoescuela, bote del barco, cartas…): npc.quiz = { flag, qs:[[pregunta, [opciones], buena]], need, win, fail }
async function quiz(n, nm){
  let ok = 0;
  for (const [q, opts, good] of n.quiz.qs){ const i = await choose(opts, { title:q, cancel:false, style:{ minWidth:'70%' } }); if (i === good){ ok++; sfx('sel'); } else sfx('bump'); }
  const need = n.quiz.need ?? n.quiz.qs.length;
  if (ok >= need){ setFlag(n.quiz.flag); sfx('badge'); await say([`${ok}/${n.quiz.qs.length}.`, ...(n.quiz.win || [])], n.cast === '*' ? null : n.cast, nm); }
  else await say([`${ok}/${n.quiz.qs.length}. Necesitáis ${need}.`, ...(n.quiz.fail || ['Otra vez será.'])], n.cast === '*' ? null : n.cast, nm);
}
// jefe vencido: lo que da el guion (banderas, objetos clave) y, si tiene segunda fase, se pelea en el acto
async function bossWon(scene, n, id, b, phase){
  if (b){ const d = GUION.bosses[b]; await applyAfter({ setFlags:d.onWin?.setFlags || ['boss:' + b], keyItems:d.onWin?.keyItems, removeKeyItems:d.onWin?.removeKeyItems }); phase = d.nextPhase; }
  if (!phase) return;
  const d = GUION.bosses[phase]; healAll(); await say(['Respiráis un segundo: el grupo se recupera.', `¡Cuidado! ${d.name}.`]);   // como en la sim: cada fase empieza con el grupo entero
  const res = await runBattle(scene, { trainer:{ ...n, name:d.name, trainer:{ boss:phase } }, id, boss:phase });
  if (res === 'win') await bossWon(scene, n, id, phase);
}
function setLastHeal(){ G.lastHeal = { map:G.map, x:G.x, y:G.y, dir:G.dir }; }
// ---------------- ESCENA: MUNDO ----------------
class World extends Phaser.Scene {
  constructor(){ super('World'); }
  create(){
    if (!G) return;   // Phaser arranca la primera escena sola; esperamos al título
    this.moving = false; this.busy = true;
    this.cameras.main.setRoundPixels(true);
    this.player = this.add.sprite(0, 0, humanTex(this, 'nico'), 0).setOrigin(.5, 1).setScale(humScale('nico'));
    this.loadMap(G.map, G.x, G.y, G.dir);
    Input.world = k => this.onPress(k);
    window.HD2D?.attachWorld(this);
    this.busy = false;
  }
  loadMap(id, x, y, dir){
    G.map = id; G.x = x; G.y = y; G.dir = dir || G.dir; autosave();   // cambio de mapa
    if (MAPS[id].zone) setFlag('enter:' + MAPS[id].zone);
    setFlag('enter:' + id); if (MAPS[id].air) G.air = MAPS[id].air.max;
    const map = this.map = MAPS[id], key = 'map_'+id;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, renderMap(id));
    this.mapImg?.destroy(); this.mapImg = this.add.image(0, 0, key).setOrigin(0).setDepth(-10);
    this.fitCam(); const cam = this.cameras.main;
    this.placePlayer(); cam.startFollow(this.player, true, 1, 1, 0, TILE/2);
    this.refreshNpcs(true);
    window.HD2D?.loadMap(id, map, this);
    Music.play(mapMusic(id)); (MAPS[id].warps || []).forEach(w => Music.prefetch(mapMusic(w.to)));
    hud();
  }
  fitCam(){ const mw = this.map.tiles[0].length*TILE, mh = this.map.tiles.length*TILE;
    this.cameras.main.setBounds(Math.min(0,(mw-VW)/2), Math.min(0,(mh-VH)/2), Math.max(mw,VW), Math.max(mh,VH)); }
  placePlayer(){ this.player.setPosition(G.x*TILE+TILE/2, G.y*TILE+TILE+4).setDepth(G.y); this.face(this.player, G.dir, 0); }
  face(s, dir, f){ s.setFrame(VIEW[dir]*8 + f); s.setFlipX(VIEW[dir] === 2 && (dir === 'right') !== !!s.texture.getSourceImage().right); }
  refreshNpcs(rebuild){
    if (rebuild){ (this.npcs||[]).forEach(n => n.spr.destroy()); this.npcs = []; }
    for (const p of this.map.npcs||[]){
      const vis = npcVisible(p.id); let n = this.npcs.find(o => o.id === p.id);
      if (vis && !n){ const d = NPC(p.id); n = { id:p.id, x:p.x, y:p.y, spr:this.add.sprite(p.x*TILE+TILE/2, p.y*TILE+TILE+4, humanTex(this, d.cast), 0).setOrigin(.5,1).setScale(humScale(d.cast)).setDepth(p.y) }; this.face(n.spr, d.dir||'down', 0); this.npcs.push(n); }
      else if (!vis && n){ this.tweens.add({ targets:n.spr, alpha:0, duration:300, onComplete:() => n.spr.destroy() }); this.npcs = this.npcs.filter(o => o !== n); }
    }
  }
  // mazmorra con aire limitado (arrecife): cada paso gasta aire; las burbujas lo recargan; sin aire, vuelta a la entrada
  breathe(){
    const A = this.map.air;
    if (A.bubbles.some(([x, y]) => x === G.x && y === G.y)){ if (G.air < A.max){ G.air = A.max; sfx('heal'); toast('¡Burbuja! Aire al máximo'); } return; }
    G.air--; if (G.air > 0 && G.air % 10 === 0) toast(`Aire: ${G.air}`);
    if (G.air <= 0) return this.run(async () => { await say('¡Os quedáis sin aire! Subís a la superficie a toda prisa.'); this.loadMap(G.map, A.start[0], A.start[1], 'up'); });
  }
  tileAt(x,y){ return (this.map.tiles[y]||'')[x]; }
  warpAt(x,y){ return (this.map.warps||[]).find(w => w.x === x && w.y === y); }
  npcAt(x,y){ return this.npcs.find(n => n.x === x && n.y === y); }
  walkable(x,y){ const t = this.tileAt(x,y); if (t === undefined || SOLID.has(t)) return false; if (t === 'D' && !this.warpAt(x,y)) return false; return !this.npcAt(x,y); }
  onPress(k){
    if (this.busy) return;
    if (k === 'a') this.interact();
    else if (k === 'start') this.run(() => pauseMenu(this));
  }
  async run(fn){ this.busy = true; try { await fn(); await tick(this); } catch (e) { console.error(e); } finally { this.busy = false; hud(); } }
  interact(){
    const [dx,dy] = DIRV[G.dir], x = G.x+dx, y = G.y+dy, n = this.npcAt(x,y);
    if (n){ const back = { up:'down', down:'up', left:'right', right:'left' }[G.dir]; this.face(n.spr, back, 0); return this.run(() => talk(this, n.id)); }
    const t = this.tileAt(x,y);
    if (t === 'S'){ const s = (this.map.signs||[]).find(o => o.x === x && o.y === y); return this.run(() => say(s ? s.text : 'El cartel está tan pintarrajeado que no se lee.')); }
    if (t === 'D' && !this.warpAt(x,y)) return this.run(() => say('Está cerrado. Por debajo de la puerta huele a cocido.'));
    if (t === 'C'){ const n2 = this.npcAt(x+dx, y+dy); if (n2) return this.run(() => talk(this, n2.id)); }
  }
  update(time, dt){
    if (!G || !this.map) return;
    tickClock(dt); guideTick(this);
    if (this.busy || this.moving || Input.stack.length) { if (!this.moving) this.face(this.player, G.dir, Math.floor(time/600)%2); return; }
    const dir = ['up','down','left','right'].find(d => Input.held[d]);
    if (!dir){ this.face(this.player, G.dir, Math.floor(time/600)%2); return; }
    G.dir = dir; const [dx,dy] = DIRV[dir], nx = G.x+dx, ny = G.y+dy;
    if (!this.walkable(nx,ny)){ this.face(this.player, dir, 0); if (!this.bumped || time-this.bumped > 300){ sfx('bump'); this.bumped = time; } return; }
    this.moving = true; G.x = nx; G.y = ny; G.steps++;
    const dur = Input.held.b ? 95 : 170, f0 = (G.steps%2) ? 2 : 4;
    this.face(this.player, dir, f0); this.time.delayedCall(dur/2, () => this.face(this.player, dir, f0+1));
    this.player.setDepth(ny);
    this.tweens.add({ targets:this.player, x:nx*TILE+TILE/2, y:ny*TILE+TILE+4, duration:dur, onComplete:() => { this.moving = false; this.arrive(); } });
  }
  arrive(){
    const w = this.warpAt(G.x, G.y), t = this.tileAt(G.x, G.y);
    if (w && !zoneOpen(w.to)){ const [dx, dy] = DIRV[G.dir]; return this.run(async () => { await say(blockedLines(w.to)); G.x -= dx; G.y -= dy; this.placePlayer(); }); }
    if (w){ return this.run(async () => { this.cameras.main.fadeOut(160); await wait(170); this.loadMap(w.to, w.tx, w.ty, G.dir); this.cameras.main.fadeIn(160); await wait(160); }); }
    if (this.map.air) this.breathe();
    if (t === 'P') return this.run(async () => { await farmacia(); });
    const enc = this.map.enc;
    if ((t === '"' || enc?.floor && t === '_') && enc && Math.random() < (enc.rate ?? .1) * ENC_RATE * (G.enc ?? 1)) return this.run(() => runBattle(this, { enc }));
  }
}
function hud(){ const h = $('hud'); if (!G || !G.map){ h.hidden = true; return; } h.hidden = false; guideRefresh(); h.innerHTML = `${esc(MAPS[G.map].name)} · ${esc(currentChapter().title)} · ${G.money} €${hudObjective()}`; }

// ---------------- COMBATE ----------------
class Battle extends Phaser.Scene {
  constructor(){ super('Battle'); }
  create(){
    const g = this.add.graphics(), th = MAPS[G.map]?.theme || 'street';
    window.HD2D?.battleStart(this, G.map);
    const sky = { street:[0x8ec8f0,0xf0d8b0], park:[0x9ad8f0,0xc8e8b0], interior:[0xe8d8b8,0xb08a60], gym:[0x2a2f4c,0x5a5f8c], station:[0x3a3a48,0x8a847a], palace:[0xa8c8f0,0xe8dcc4], liga:[0x1a1f36,0x6a4a9a] }[th] || [0x8ec8f0,0xf0d8b0];
    this.cameras.main.centerOn(192, battleCY());   // el escenario (384×288) queda en el centro de cualquier forma de pantalla
    if (!window.HD2D?.enabled){ g.fillGradientStyle(sky[0], sky[0], sky[1], sky[1], 1); g.fillRect(-640, -480, 1664, 670); g.fillStyle(sky[1], 1); g.fillRect(-640, 190, 1664, 600); }
    if (!window.HD2D?.enabled){   // en 2.5D el escenario 3D ya pone el suelo y las sombras
      g.fillStyle(0x000000, .18); g.fillRect(0, 190, VW, 4);
      g.fillStyle(0xffffff, .12); for (let i=-14;i<22;i++) g.fillRect(i*48, 200, 30, 2);
      g.fillStyle(0x000000, .25); g.fillEllipse(110, 186, 120, 22); g.fillEllipse(278, 186, 120, 22);
    }
    this.me = this.add.sprite(110, 186, '__DEFAULT').setOrigin(.5, 1).setVisible(false);
    this.foe = this.add.sprite(278, 186, '__DEFAULT').setOrigin(.5, 1).setVisible(false);
  }
}

// ---------------- INTRO, TÍTULO Y FINAL ----------------
async function ending(world){
  setFlag('campeon'); save(); Music.cur = 'title'; Music.play('ending', { loop:false });
  await slides(STORY.ending || []);
  const s = el('div'); s.id = 'slide'; UI.appendChild(s);
  s.innerHTML = `<h2 style="color:var(--gold);margin:0">SALÓN DE LA FAMA</h2><p>Nico y los suyos · Madrid vuelve a improvisar</p>
    <div style="display:flex;gap:3%;justify-content:center;flex-wrap:wrap">${G.heroes.map(h => `<div style="text-align:center"><img src="${portraitURL(h.id)}" style="width:3.2em;image-rendering:pixelated"><br><small>${esc(HEROES[h.id].name)} Nv${h.lvl}</small></div>`).join('')}</div>
    <p class="hint">Bestiario: ${Object.keys(G.defeated).length}/${Object.keys(SPECIES).length} bichos derrotados · ${G.keys.length} objetos clave</p>
    <p style="font-size:.75em;color:var(--muted)">Madrid Leyendas · proyecto open source (Phaser + three.js) · Arte generado en código · Música original creada con IA (Flow Music).<br>FIN — puedes seguir paseando por Madrid.</p>
    <span class="hint">A / toca para continuar</span>`;
  s.onclick = () => press('a'); await waitKeys(['a','b']); s.remove();
  const ep = Object.entries(MAPS).find(([, m]) => m.epilogue);   // epílogo jugable: la verbena en la Peña
  if (ep && world?.loadMap){ world.loadMap(ep[0], ep[1].epilogue.x, ep[1].epilogue.y, 'up'); await say('Epílogo · «La verbena en la Peña». Valdecaldera, un sábado cualquiera que no es Día 1.'); }
  save();
}
async function title(){
  Music.play('title');
  const s = el('div'); s.id = 'slide'; UI.appendChild(s);
  s.innerHTML = `<img src="${portraitURL('nico')}" alt=""><h1 style="margin:0;color:var(--gold);font-size:2.2em;letter-spacing:.05em;text-shadow:3px 3px 0 #e94f37">${esc(STORY.title || 'MADRID LEYENDAS')}</h1>
    <p style="color:var(--edge);font-weight:700">${esc(STORY.subtitle || '')}</p>
    <div style="display:flex;gap:6%;justify-content:center">${HERO_ORDER.map(id => `<img src="${portraitURL(id)}" style="width:3.6em;height:3.6em;image-rendering:pixelated">`).join('')}</div>
    `;
  await cloudBoot();
  const has = loadSave(), opts = [...(has ? ['Continuar', 'Nueva partida'] : ['Nueva partida']), ...(Cloud.on ? ['Cargar con llave'] : [])];
  const i = await choose(opts, { cancel:false, style:{ right:'50%', transform:'translateX(50%)', bottom:'6%', minWidth:'40%' } });
  s.remove();
  if (Cloud.on && i === opts.length - 1){ const got = await cloudByKey(has); return got ? (G = got, lastJson = JSON.stringify({ ...G, ts:0 }), false) : title(); }
  if (has && i === 0){ G = has; lastJson = JSON.stringify({ ...G, ts:0 }); return false; }
  if (has && !(await choose(['Sí, empezar de cero','No'], { title:(Cloud.on ? '¿Borrar la partida (también la de la nube)?' : '¿Borrar la partida guardada?'), cancel:false }) === 0)) return title();
  G = freshGame(); const startMap = Object.keys(MAPS).find(k => MAPS[k].start); G.map = startMap; Object.assign(G, MAPS[startMap].start); G.dir = 'down';
  return true;
}
const fmtTs = ts => new Date(ts).toLocaleString('es-ES', { dateStyle:'short', timeStyle:'short' });
const sumOf = s => `Nv ${Math.max(...s.heroes.map(h => h.lvl))} · ${MAPS[s.map].name} · ${fmtTs(s.ts)}`;
// al arrancar: compara con la nube (sin red: se juega con la local y la subida queda en cola)
async function cloudBoot(){
  if (!Cloud.on) return;
  let remote; try { remote = await Cloud.pull(); } catch { return; }
  const local = loadSave(), act = Cloud.decide(local, remote);
  if (act === 'push') return Cloud.queue(0);
  if (act === 'too-new') return say('Hay una partida en la nube hecha con una versión MÁS NUEVA del juego. Actualiza la app para cargarla; mientras tanto no se toca.');
  if (act === 'pull') return void Cloud.adopt(remote);
  if (act !== 'ask') return;
  const r = migrate(remote.state); if (!r) return;
  const i = await choose([{ label:'Cargar la de la nube' }, { label:'Quedarme con la de aquí' }], { title:`Hay una partida MÁS reciente en la nube (${sumOf({ ...r, ts:remote.client_ts })}). Aquí: ${sumOf(local)}.`, cancel:false });
  if (i === 0) Cloud.adopt(remote);   // la de aquí queda de respaldo (.bak)
  else Cloud.queue(0);                 // la local gana y sobrescribe la nube
}
// pedir llave y traer su partida; devuelve la partida o null (ya avisado)
async function cloudByKey(hasLocal){
  const k = await askText('Escribe tu llave de partida (10 caracteres)'); if (!k) return null;
  const old = Cloud.get('ml.cloud.code'); if (!Cloud.useCode(k)){ await say('Esa llave no es válida (10 letras y números, sin 0, O, 1 ni I).'); return null; }
  let row; try { row = await Cloud.pull(); } catch { if (old) Cloud.useCode(old); await say('Sin conexión: no puedo buscar esa llave ahora.'); return null; }
  if (!row){ if (old) Cloud.useCode(old); await say('No hay ninguna partida con esa llave.'); return null; }
  if (hasLocal && await choose(['Sí, cargarla', 'No'], { title:`Cargar ${sumOf({ ...migrate(row.state), ts:row.client_ts })} y dejar la de aquí de respaldo`, cancel:false }) !== 0){ if (old) Cloud.useCode(old); return null; }
  const g = Cloud.adopt(row); if (!g) await say('Esa partida es de una versión más nueva del juego: actualiza la app.');
  return g;
}
async function boot(){
  if (typeof playIntro === 'function') await playIntro();
  const isNew = await title();
  if (isNew) await slides(STORY.intro || []);
  game.scene.start('World');
  if (isNew){ await wait(300); toast('Habla con todo el mundo (A). Menú: botón MENÚ / tecla M'); }
}

fitView();
const game = new Phaser.Game({ type:Phaser.AUTO, parent:'game', width:VW, height:VH, pixelArt:true, transparent:true,
  scale:{ mode:Phaser.Scale.FIT, autoCenter:Phaser.Scale.CENTER_BOTH }, scene:[World, Battle], callbacks:{ postBoot:() => {} }, autoFocus:true });
window.addEventListener('load', boot);
setInterval(() => { const w = game.scene.getScene('World'); if (G && w && !w.busy && !w.moving) autosave(); Cloud.flush(); }, 60000);   // cada 60 s si algo cambió; reintenta subidas pendientes
// al girar el móvil (o cambiar la ventana) la vista lógica cambia de forma: se redimensiona Phaser y se recolocan las cámaras
new ResizeObserver(() => { if (!fitView()) return; game.scale.setGameSize(VW, VH);
  const w = game.scene.getScene('World'), b = game.scene.getScene('Battle');
  if (w?.map && w.sys.settings.active) w.fitCam();
  if (b?.sys.settings.active && !window.HD2D?.enabled) b.cameras.main.centerOn(192, battleCY());
  window.HD2D?.resize?.(); }).observe(document.getElementById('wrap'));
window.__ML = { get G(){ return G; }, press, game, save };   // gancho para las pruebas automáticas
