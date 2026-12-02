'use strict';
// =====================================================================
//  BESTIARIO — ficha ilustrada de los bichos (vistos / derrotados),
//  hábitat, altura y peso, debilidades, estadísticas base, texto de ficha y su grito.
//  Usa los globales de game.js (G, SPECIES, MAPS, Input, UI, el, esc, chip, sfx, beep, sheetFor).
// =====================================================================
const ALBUM_COLS = 5;
function albumFacts(id){
  const s = SPECIES[id], b = s.base, tot = b.hp + b.atk + b.def + b.spd;
  const h = (s.scale || 1) * (.25 + tot / 520), w = h ** 3 * (9 + b.def / 5);
  const zones = Object.entries(MAPS).filter(([, m]) => (m.enc?.table || []).some(r => r[0] === id)).map(([, m]) => m.name.split(' · ')[0]);
  return { h:h.toFixed(1).replace('.', ','), w:(w < 10 ? w.toFixed(1) : Math.round(w)).toString().replace('.', ','), zones:[...new Set(zones)], tot };
}
function albumArt(id, px){
  const sh = sheetFor(id), z = sh.sz, c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(sh, 0, 2 * z, z, z, 0, 0, px, px); return c;
}
function albumCry(id){ let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const f = 260 + h % 420; beep([[f, .07, 'square', .05], [f * 1.5, .05, 'square', .04], [f * (1.2 + (h >> 8) % 5 / 10), .16, 'sawtooth', .04]]); }
function albumScreen(){
  return new Promise(res => {
    const ids = Object.keys(SPECIES), got = s => G.defeated[s], seen = ids.filter(s => G.seen[s] || got(s)).length, caught = ids.filter(got).length;
    const box = el('div', 'panel'); box.id = 'album'; UI.appendChild(box);
    box.innerHTML = `<header><h3>BESTIARIO</h3><div class="prog"><span>Vistos ${seen} · Derrotados ${caught}/${ids.length}</span><div class="bar"><i style="width:${caught / ids.length * 100}%"></i></div><b>${Math.round(caught / ids.length * 100)}%</b></div></header>
      <div class="grid">${ids.map((s, i) => `<button data-i="${i}" class="${got(s) ? 'got' : G.seen[s] ? 'seen' : 'no'}"><small>${String(i + 1).padStart(3, '0')}</small><img src="${iconURL(s)}" alt=""></button>`).join('')}</div>
      <section class="ficha"></section>
      <footer><span></span><span>A: grito · B: salir</span></footer>`;
    const grid = box.querySelector('.grid'), card = box.querySelector(".ficha"), btns = [...grid.children];
    let sel = 0;
    const draw = () => {
      btns.forEach((b, i) => b.classList.toggle('sel', i === sel)); btns[sel].scrollIntoView({ block:'nearest' });
      const id = ids[sel], s = SPECIES[id], known = G.seen[id] || got(id), beaten = got(id), f = albumFacts(id), weak = Object.keys(CHART).filter(e => s.types.reduce((a, t) => a * ((CHART[e] || {})[t] ?? 1), 1) > 1);
      card.innerHTML = `<div class="stage"><i class="glow" style="--c:${TYPE_COLOR[s.types[0]] || '#e2bd62'}"></i></div>
        <h4><small>Nº ${String(sel + 1).padStart(3, '0')}</small> ${known ? esc(s.name) : '?????'}</h4>
        <div>${known ? s.types.map(chip).join('') : ''}</div>
        <dl><dt>Altura</dt><dd>${known ? f.h + ' m' : '—'}</dd><dt>Peso</dt><dd>${known ? f.w + ' kg' : '—'}</dd><dt>Hábitat</dt><dd>${known ? esc(f.zones.join(', ') || 'Nadie sabe dónde vive') : '—'}</dd><dt>Débil a</dt><dd>${beaten ? (weak.map(chip).join('') || 'nada') : '—'}</dd></dl>
        <p>${beaten ? esc(s.dex || '') + ` (Derrotados: ${beaten})` + (G.drops?.[id]?.length ? ` Suelta: ${G.drops[id].map(k => ITEMS[k].name).join(' / ')}.` : '') : known ? 'Visto, pero aún no lo habéis derrotado.' : 'Todavía no lo habéis visto.'}</p>
        ${beaten ? `<div class="stats">${[['PS', s.base.hp], ['ATQ', s.base.atk], ['DEF', s.base.def], ['VEL', s.base.spd]].map(([k, v]) => `<span>${k}</span><div class="bar"><i style="width:${Math.min(100, v / 1.3)}%"></i></div><em>${v}</em>`).join('')}</div>` : ''}`;
      const art = albumArt(id, 192); art.className = 'art' + (known ? '' : ' shadow'); card.querySelector('.stage').appendChild(art);
    };
    const close = v => { Input.stack.splice(Input.stack.indexOf(h), 1); box.remove(); res(v); };
    const h = k => {
      const n = ids.length;
      if (k === 'right') sel = (sel + 1) % n; else if (k === 'left') sel = (sel + n - 1) % n;
      else if (k === 'down') sel = Math.min(n - 1, sel + ALBUM_COLS); else if (k === 'up') sel = Math.max(0, sel - ALBUM_COLS);
      else if (k === 'a'){ const id = ids[sel]; if (G.seen[id] || got(id)){ albumCry(id); const a = card.querySelector('.art'); a.classList.remove('cry'); void a.offsetWidth; a.classList.add('cry'); } return; }
      else if (k === 'b' || k === 'start') return close(null);
      sfx('blip'); draw();
    };
    btns.forEach((b, i) => b.onclick = () => { if (sel === i) h('a'); else { sel = i; sfx('blip'); draw(); } });
    Input.stack.push(h); draw();
  });
}
