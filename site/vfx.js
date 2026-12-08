'use strict';
// =====================================================================
//  MADRID LEYENDAS · efectos de combate en píxel
//  Partículas cuadradas de Phaser con la paleta de cada tipo (TYPE_COLOR), destello blanco, «¡Fallo!»,
//  subir/bajar, curación verde, resurrección dorada y muerte en bloques de píxel. Funciona igual en Clásico
//  (sin three.js); en Bajo/Clásico salen menos partículas. Encima, los efectos pixelfx de pfx.js (VFX.fx). Las coordenadas son las del escenario 384×288.
// =====================================================================
const VFX = (() => {
  const UP = -90, DOWN = 90, RIGHT = 0;
  // n partículas, colores, vida (s), velocidad [min, max], dirección (°), apertura (±°), gravedad [x, y], tamaño [min, max] px (×1,5 en el
  // escenario de 384×288), radio, giro
  const P = {
    slash:    { n:10, c:['f8f8f8', 'f8d048', 'c8b89a'], life:.3, v:[70, 130], spread:180, s:[2, 4] },
    CASTIZO:  { n:10, c:['f8f8f8', 'c8b89a', '8a7a5a'], life:.35, v:[60, 110], spread:180, s:[2, 5] },                         // polvo
    HUMO:     { n:14, c:['f8d048', 'e0623a', 'a8321a', '5a5a6a'], life:.7, v:[20, 50], spread:70, g:[0, -60], s:[2, 5], r:10 },   // brasas
    'CAÑA':   { n:14, c:['f8f8f8', 'f8e8a0', 'e8b830'], life:.6, v:[60, 100], spread:50, g:[0, 260], s:[2, 4], r:4 },            // espuma
    PAPEL:    { n:12, c:['f8f8f8', 'a8d0f0', '5aa0d8'], life:.9, v:[10, 30], dir:DOWN, spread:60, g:[0, 40], s:[3, 5], r:22, spin:1 },   // folios
    LADRILLO: { n:10, c:['d8784a', 'b0563a', '6a2a1a'], life:.55, v:[30, 70], spread:110, g:[0, 320], s:[3, 6], r:8, spin:1 },      // cascotes
    RED:      { n:16, c:['f8f8f8', '8af0e8', '3ac8c0'], life:.22, v:[120, 200], dir:RIGHT, spread:180, s:[2, 4] },                 // chispas eléctricas
    'TÓXICO': { n:10, c:['d0a0f0', '9a5ac8', '5a2a8a'], life:.8, v:[10, 25], spread:40, g:[0, -40], s:[2, 5], r:14 },             // burbujas
    'MÚSCULO':{ n:16, c:['f8f8f8', 'f89090', 'd84a5a'], life:.3, v:[130, 140], spread:180, s:[3, 4] },                              // anillo de impacto
    ESPECTRO: { n:12, c:['c8b8f8', '8a7ac8', '5a4a8a'], life:.9, v:[8, 20], spread:30, g:[0, -50], s:[2, 4], r:18 },               // fuegos fatuos
    crit:     { n:24, c:['f8f8f8', 'f8d048', 'e94f37'], life:.45, v:[110, 190], spread:180, s:[2, 5] },
    heal:     { n:12, c:['e0f8c0', '88e060', '3aa040'], life:.9, v:[15, 35], spread:15, g:[0, -30], s:[2, 4], r:16 },
    revive:   { n:16, c:['f8f8f8', 'f8e8a0', 'f8d048'], life:1, v:[20, 45], spread:15, g:[0, -40], s:[2, 4], r:18 },
    up:       { n:8, c:['f8f8f8', 'f8d048'], life:.7, v:[25, 40], spread:5, s:[2, 4], r:16 },
    down:     { n:8, c:['8f93a6', '5a4a8a'], life:.7, v:[25, 40], dir:DOWN, spread:5, s:[2, 4], r:16 },
    st_poison:{ n:10, c:['d0a0f0', '9a5ac8'], life:.8, v:[10, 25], spread:40, g:[0, -40], s:[2, 5], r:12 },
    st_para:  { n:12, c:['f8f8f8', 'f8d048'], life:.25, v:[90, 150], dir:RIGHT, spread:180, s:[2, 3] },
    st_conf:  { n:8, c:['f8d048', 'f8f8f8'], life:.8, v:[20, 30], spread:180, s:[2, 4], r:14 },
    st_sleep: { n:6, c:['a8d0f0', 'f8f8f8'], life:1, v:[8, 14], spread:30, s:[3, 4], r:6 },
    st_mute:  { n:6, c:['8f93a6', 'f8f8f8'], life:.6, v:[10, 20], spread:30, s:[2, 3], r:8 },
    death:    { n:22, c:['f8e8a0', '8f93a6', '5a4a8a', '2a2a3a'], life:.8, v:[10, 40], spread:60, g:[0, -50], s:[2, 4], r:26 },
  };
  const hex = h => parseInt(h.replace('#', ''), 16);
  // Alto 1 · Medio .7 · Bajo/Clásico .4 (móviles sin GPU: la mitad larga del presupuesto se la come el diorama)
  const k = () => { let g = 'alto'; try { g = localStorage.getItem('ml.gfx') || g; } catch {} return !window.HD2D?.enabled || g === 'bajo' || g === 'clasico' ? .4 : g === 'medio' ? .7 : 1; };
  const tex = sc => { if (!sc.textures.exists('vfx_px')){ const g = sc.make.graphics({ add:false }); g.fillStyle(0xffffff).fillRect(0, 0, 1, 1); g.generateTexture('vfx_px', 1, 1); g.destroy(); } return 'vfx_px'; };

  // estallido de píxeles del preajuste key (o golpe genérico); se destruye solo
  function burst(sc, x, y, key, mul = 1){
    if (!sc?.add?.particles) return;
    const c = P[key] || P.slash, dir = c.dir ?? UP, n = Math.max(3, Math.round(c.n * mul * k())), life = c.life * 1000;
    const tint = c.c.map(hex); if (TYPE_COLOR[key]) tint.push(hex(TYPE_COLOR[key]));
    const cfg = {
      speed:{ min:c.v[0], max:c.v[1] }, angle:{ min:dir - c.spread, max:dir + c.spread }, lifespan:{ min:life * .7, max:life },
      gravityX:c.g?.[0] || 0, gravityY:c.g?.[1] || 0, scale:{ min:c.s[0] * 1.5, max:c.s[1] * 1.5 }, alpha:{ start:1, end:0, ease:'Quad.in' }, tint,
      rotate:c.spin ? { min:0, max:360 } : 0, emitting:false,
    };
    if (c.r) cfg.emitZone = { type:'random', source:new Phaser.Geom.Circle(0, 0, c.r) };
    const em = sc.add.particles(Math.round(x), Math.round(y), tex(sc), cfg);
    em.setDepth(55); em.explode(n); sc.time.delayedCall(life + 200, () => em.destroy());
  }
  // destello blanco del golpe (todo el sprite a blanco un instante)
  function white(sc, s, ms = 70){ if (!s?.setTintFill) return; s.setTintFill(0xffffff); sc.time.delayedCall(ms, () => s.active && s.clearTint()); }
  // efecto pixelfx (pfx.js, MIT) sobre el sprite s (o un punto {x, y} = pies): golpe por tipo, crítico, estados, curación...
  // En Bajo/Clásico se salta la cifra de crítico (el resto se dibuja a 24 fps). Devuelve su duración en s (0 si no hay).
  function fx(sc, key, s, o = {}){
    if (!window.PFX?.has(key) || key === 'CRITNUM' && k() < .5) return 0;
    try { return PFX.play(sc, key, s.x, s.y, { ...o, spr:s.frame ? s : o.spr }); } catch (e) { console.warn('pfx', key, e); return 0; }
  }
  // muerte: el bicho se desintegra en motas de luz de sus propios colores (pixelfx); sin pixelfx, se rompe en bloques
  function death(sc, s){
    if (fx(sc, 'DEATH', s)){ burst(sc, s.x, s.y - s.displayHeight / 2, 'death', .5); s.setAlpha(0); if (s.shadow) sc.tweens.add({ targets:s.shadow, alpha:0, duration:300 });
      return new Promise(r => sc.time.delayedCall(800, r)); }
    return blocks(sc, s);
  }
  // muerte clásica: el sprite se rompe en bloques de su propio color que suben y se apagan, con polvo
  function blocks(sc, s){
    burst(sc, s.x, s.y - s.displayHeight / 2, 'death');
    const cols = k() < .5 ? 6 : 9, rows = cols, bw = s.displayWidth / cols, bh = s.displayHeight / rows, fw = s.frame.width / cols, fh = s.frame.height / rows, blocks = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++){
      const px = sc.textures.getPixel(s.frame.x + Math.floor((i + .5) * fw), s.frame.y + Math.floor((j + .5) * fh), s.texture.key, s.frame.name);
      if (!px || px.alpha < 40) continue;
      const b = sc.add.rectangle(s.x - s.displayWidth / 2 + (i + .5) * bw, s.y - s.displayHeight + (j + .5) * bh, Math.ceil(bw), Math.ceil(bh), px.color).setDepth(s.depth + 1);
      blocks.push(b);
      sc.tweens.add({ targets:b, x:b.x + (i - cols / 2) * 3 + (Math.random() - .5) * 10, y:b.y - 18 - Math.random() * 22, alpha:0, scale:.4, angle:(Math.random() - .5) * 90,
        delay:(rows - j) * 28 + Math.random() * 40, duration:380, ease:'Quad.out', onComplete:() => b.destroy() });
    }
    s.setAlpha(0); if (s.shadow) sc.tweens.add({ targets:s.shadow, alpha:0, duration:300 });
    return new Promise(r => sc.time.delayedCall(rows * 28 + 440, r));
  }
  return { P, burst, white, death, fx, k };
})();
