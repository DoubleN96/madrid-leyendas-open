// MADRID LEYENDAS — reparto (CAST) y montaje del guion v2 (site/guion.js, generado desde docs/guion-v2.json).
// Aquí solo se adapta el guion al motor. Reparto 100 % ficticio.

Object.assign(CAST, {
  soraya:{name:'Soraya', skin:SK.tan, hair:'long', hc:0xf2d27a, top:0xff5a8a, pants:0x2a2a3a, h:.82, w:.9},
  ariel:{name:'Ariel', skin:SK.light, hair:'short', hc:0x2a1a12, top:0x4a5a6a, tt:'suit', inner:0xffffff, tie:0x2a4a8a, pants:0x3a3a4a, glasses:1, frown:1},
  decreto:{name:'Recluta Decreto', skin:SK.light, hair:'slick', hc:0x2a2a2a, top:0x6a6a72, tt:'suit', inner:0xe0e0e0, tie:0x7a3ac0, pants:0x5a5a62},
  comandante:{name:'Comandante Decreto', skin:SK.mid, hair:'buzz', hc:0x3a3a3a, top:0x4a4a52, tt:'suit', inner:0xd0d0d0, tie:0x7a3ac0, pants:0x3a3a42, h:1.15, w:1.3, stache:1, frown:1},
  vecino:{name:'Vecino', skin:SK.light, hair:'receding', hc:0x6a6a6a, top:0x6a8aa8, pants:0x4a4a4a, belly:.6},
  vecina:{name:'Vecina', skin:SK.mid, hair:'bob', hc:0x4a2a1a, top:0xc85a7a, pants:0x3a3a5a},
  abuela:{name:'Abuela', skin:SK.pale, hair:'bun', hc:0xd8d8d8, top:0x5a7a5a, tt:'cardigan', inner:0xf0e8d8, pants:0x4a4a5a, h:.82, glasses:1, hunch:1},
  abuelo:{name:'Abuelo', skin:SK.light, hair:'bald', top:0x8a7a5a, tt:'cardigan', inner:0xe0d8c8, pants:0x5a5a4a, h:.9, hunch:1, stache:1},
  chaval:{name:'Chaval', skin:SK.tan, hair:'messy', hc:0x2a1a12, top:0x3ac85a, tt:'hoodie', pants:0x3a5a8c, h:.8, w:.85},
  turista:{name:'Turista', skin:SK.pale, hair:'short', hc:0xe8a060, top:0xf0e05a, pants:0xe0d0a0, glasses:1, belly:.8, w:1.15},
  opositor:{name:'Opositor', skin:SK.light, hair:'messy', hc:0x5a3a22, top:0x8a8a9a, tt:'cardigan', inner:0xe8e8e8, pants:0x4a4a4a, glasses:1, hunch:1},
  camarero:{name:'Camarero', skin:SK.mid, hair:'slick', hc:0x1a1416, top:0x1e1e22, tt:'vest', inner:0xf4f4f4, pants:0x1e1e22, stache:1},
  ujier:{name:'Ujier', skin:SK.light, hair:'slick', hc:0x6a4428, top:0x1f2638, tt:'suit', inner:0xf2f2f2, tie:0xd4af37, pants:0x1f2638, h:.86},
  farmaceutica:{name:'Farmacéutica', skin:SK.light, hair:'bun', hc:0x6a4a2a, top:0xf8f8f8, pants:0x3a8a6a, glasses:1},
  quiosquero:{name:'Quiosquero', skin:SK.tan, hair:'receding', hc:0x3a3a3a, top:0x3a6a9a, tt:'vest', inner:0xe8e0d0, pants:0x4a4a4a, belly:1},
  revisor:{name:'Revisor del Metro', skin:SK.light, hair:'short', hc:0x3a2a1a, top:0x2a3a6a, tt:'suit', inner:0xe0e0e0, tie:0xc8202a, pants:0x2a3a6a},
  runner:{name:'Runner', skin:SK.brown, hair:'buzz', hc:0x1a1416, top:0xff7a2a, tt:'tank', pants:0x1e1e22, w:.85},
  oficinista:{name:'Oficinista', skin:SK.light, hair:'sides', hc:0x5a4a3a, top:0x3a4a6a, tt:'suit', inner:0xdfe6f0, tie:0x3a6aa8, pants:0x3a4a6a},
  estudiante:{name:'Estudiante', skin:SK.mid, hair:'longmessy', hc:0x3a2a1a, top:0x9a5ac8, tt:'hoodie', pants:0x3a5a8c, phones:1},
  becario:{name:'Becario', skin:SK.light, hair:'quiff', hc:0x8a6a4a, top:0xeaf0ff, pants:0x2a2a3a, glasses:1, h:.9},
  crupier:{name:'Crupier', skin:SK.mid, hair:'slick', hc:0x1a1416, top:0x1e1e22, tt:'vest', inner:0xf4f4f4, tie:0xc8202a, pants:0x1e1e22},
  camionero:{name:'Camionero', skin:SK.light, hair:'buzz', hc:0x4a3a2a, top:0x3a6a3a, tt:'tank', pants:0x4a5a8c, w:1.35, belly:1, beard:'stubble'},
  remedios:{name:'Doña Remedios', skin:SK.light, hair:'long', hc:0x6a3a1a, top:0xf0a0c0, pants:0x4a4a6a},
  hipster:{name:'Hipster', skin:SK.light, hair:'bun', hc:0x6a4428, top:0x8a6a3a, tt:'cardigan', inner:0xe8d8b8, pants:0x2a2a3a, beard:'big', glasses:1},
  musico:{name:'Músico', skin:SK.dark, hair:'longmessy', hc:0x1a1416, top:0x2a2a2a, tt:'leather', inner:0x9a3a3a, pants:0x2a3a5a},
  artista:{name:'Mimo', skin:SK.pale, hair:'short', hc:0x1a1a1a, top:0xf4f4f4, pants:0x1a1a1a},
  skater:{name:'Skater', skin:SK.tan, hair:'messy', hc:0xc89a5a, top:0xd83a3a, tt:'hoodie', pants:0x5a5a5a, w:.85},
  dependienta:{name:'Dependienta', skin:SK.light, hair:'bob', hc:0x2a1a12, top:0x1e1e22, pants:0x1e1e22},
  jardinero:{name:'Jardinero', skin:SK.tan, hair:'short', hc:0x5a4a3a, top:0x3a7a3a, tt:'vest', inner:0xe0e0c0, pants:0x5a4a3a},
  pijo:{name:'Pijo', skin:SK.light, hair:'quiff', hc:0xc8a060, top:0x9ac8f0, tt:'polo', pants:0xe0d0a0},
  pija:{name:'Pija', skin:SK.light, hair:'long', hc:0xd8b060, top:0xf0e0d0, tt:'cardigan', inner:0xffffff, pants:0x2a2a3a, glasses:1},
  repartidor:{name:'Repartidor', skin:SK.brown, hair:'buzz', hc:0x1a1416, top:0x2ac8a8, tt:'hoodie', pants:0x2a2a2a, phones:1},
  trader:{name:'Trader', skin:SK.light, hair:'slick', hc:0x2a2a2a, top:0x2a2a3a, tt:'suit', inner:0xf0f0f0, tie:0x3ac85a, pants:0x2a2a3a, phones:1},
  lola:{name:'Lola', skin:SK.light, hair:'bob', hc:0x5a2a6a, top:0x1e1e22, tt:'hoodie', pants:0x3a3a4a, glasses:1},
  alumno:{name:'Alumno', skin:SK.light, hair:'messy', hc:0x3a2a1a, top:0x7a8a9a, tt:'hoodie', pants:0x3a3a4a, glasses:1, hunch:1},
});

// reparto que el equipo de arte aún no ha dibujado (GUION.todo.newCast / newSpecies): figura provisional
const PLACEHOLDER = id => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hairs = ['short', 'messy', 'bob', 'slick', 'quiff', 'long', 'buzz', 'wavy'], tops = [0x3a6a9a, 0xc8503a, 0x6a9a3a, 0x8a5ac8, 0xd8a040, 0x2a9a9a];
  return { name:id.charAt(0).toUpperCase() + id.slice(1).replace(/_/g, ' '), skin:[SK.light, SK.mid, SK.tan, SK.brown][h % 4], hair:hairs[(h >> 3) % hairs.length],
    hc:[0x2a1a12, 0x6a4428, 0x1a1416, 0xd8b060][(h >> 6) % 4], top:tops[(h >> 9) % tops.length], pants:0x2a2a3a, placeholder:1 }; };
// tiendas de equipo por zona (el guion solo pone consumibles; el equipo es de sistemas)
const ZONE_GEAR = {
  casa:[], tetuan:['paraguas', 'barra_pan', 'calculadora', 'sudadera', 'tapa_cubo', 'gorra', 'manzanilla'],
  chamberi:['palo_selfie', 'microfono', 'chupa', 'carpeta', 'bandeja', 'casco_bici', 'llavero', 'botiquin'],
  lavapies:['llave_inglesa', 'tubo_planos', 'vinilo', 'chaleco', 'abrigo', 'boina', 'gafas_sol', 'horchata', 'cafe'],
  penafria:['senal_stop', 'tabla_planchar', 'casco_obra', 'pulsera'],
  sol:['bate', 'abanico', 'pluma', 'peto_obra', 'capa', 'rosario', 'tupper'],
  salamanca:['amuleto', 'paellera', 'baston_chotis', 'mesa_mezclas', 'portatil'],
  torrevieja:['chaleco_atrezo', 'traje_luces', 'escudo_anti', 'casco_moto', 'reloj'],
  bali:['garrote', 'batuta'],
};
function buildStory(){
  for (const sp of GUION.todo?.newSpecies || []) if (!SPECIES[sp]){ const b = Object.values(GUION.bosses).find(x => x.party?.[0]?.[0] === sp);
    SPECIES[sp] = { ...SPECIES.murallon, name:b ? b.name.replace(/ ·.*/, '') : sp, dex:b?.gimmick || '', placeholder:1 }; }
  const npcs = {}, heroIds = Object.keys(GUION.heroes);
  for (const [id, n0] of Object.entries(GUION.npcs)){
    const n = { ...n0 };
    if (!CAST[n.cast] && n.cast !== '*') CAST[n.cast] = PLACEHOLDER(n.cast);
    if (n.shop) n.shop = [...new Set([...n.shop.filter(k => ITEMS[k]), ...(ZONE_GEAR[n.zone] || [])])];
    if (heroIds.includes(n.cast) && !n.hideIf && n.cast !== 'nico') n.hideIf = 'join:' + n.cast;
    if (n.boss) n.trainer = { ...(n.trainer || {}), boss:n.boss };
    npcs[id] = n;
  }
  // jefes sin personaje que los presente: se crea uno en su zona
  for (const [b, d] of Object.entries(GUION.bosses)){
    if (Object.values(npcs).some(n => n.boss === b) || Object.values(GUION.bosses).some(o => o.nextPhase === b)) continue;
    if (!CAST[b]) CAST[b] = PLACEHOLDER(b);
    let last = b; while (GUION.bosses[last].nextPhase) last = GUION.bosses[last].nextPhase;   // con varias fases, no se aparta hasta la última
    npcs['boss_' + b] = { cast:b, name:d.name.toUpperCase(), zone:d.zone, boss:b, dir:'down', lines:[`*${d.name} os corta el paso*`], trainer:{ boss:b }, gate:{ flag:'boss:' + last } };
  }
  const sc = k => (GUION.scenes[k]?.lines || []).map(l => ({ cast:CAST[l.cast] ? l.cast : undefined, text:l.text }));
  return { title:(GUION.title || 'Madrid Leyendas').toUpperCase(), subtitle:GUION.subtitle || '', intro:sc('intro'), ending:sc('final'), npcs };
}
const STORY = buildStory();
