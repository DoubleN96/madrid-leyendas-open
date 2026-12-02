'use strict';
// =====================================================================
//  Arte ilustrado (sprites de personajes y bichos generados con IA a partir de
//  descripciones originales y limpiados con tools/ai2sheet.py — ver CREDITOS.txt).
//  Si existe la hoja en art/, sustituye al sprite pintado en código; si no, se usa el de art.js.
// =====================================================================
const AIART = (() => {
  const HUM = ['cuco', 'farmaceutica', 'runner', 'camarero', 'opositor', 'trader', 'musico', 'dependienta', 'hipster', 'camionero', 'artista', 'turista', 'ujier', 'estudiante', 'pija', 'crupier', 'repartidor', 'skater', 'nico', 'hugo', 'leandro', 'beni', 'abuela', 'abuelo', 'decreto', 'quiosquero', 'revisor', 'vecino', 'casero', 'chaval', 'vecina', 'becario', 'oficinista', 'octavio', 'comandante', 'vera', 'gael', 'mei', 'patriarca', 'mauro', 'teo', 'jun', 'ivo', 'poeta', 'guia', 'soraya', 'fermin', 'julian', 'alba', 'saul', 'ariel', 'bruno', 'cipriano', 'tio', 'elias', 'madre', 'tanis', 'rodolfo', 'rufo', 'lola'];
  const MON = ['almirante', 'ardillacapa', 'ardillon', 'bolsin', 'bugcito', 'camionete', 'canita', 'charcazo', 'charquito', 'climatin', 'coronel_monzon', 'cuervo', 'dia_uno', 'doblete', 'duende', 'escamarron', 'excelator', 'excelin', 'excelor', 'fantasmin', 'farolafantasma', 'farolazo', 'farolin', 'farolon', 'gaviota', 'general_agenda', 'jarrazo', 'ladrillin', 'madronero', 'medusa', 'mimo', 'mimotirano', 'monedin', 'monedon', 'murallon', 'okupa', 'osazo', 'osito', 'palomazo', 'palomo', 'pantallazo', 'polilla', 'polillin', 'presupuesto', 'rata_reina', 'ratalcantarilla', 'ratilla', 'ratonbar', 'toxitarra', 'trailer', 'vapeador', 'vapin', 'vecino_silencio'];
  // hojas cuya fila de perfil mira a la DERECHA (el resto, como art.js, mira a la izquierda): el flip del juego se invierte para ellas
  const RIGHT = new Set(['nico', 'beni', 'leandro', 'octavio', 'abuela']);
  const img = {}, sheets = {};
  const add = (key, src) => { const i = document.createElement('img'); i.hidden = true; i.alt = ''; i.src = src; i.onerror = () => { i.remove(); delete img[key]; }; document.body.appendChild(i); img[key] = i; };
  HUM.forEach(k => add('hum_' + k, `art/hum_${k}.png`)); MON.forEach(k => add('mon_' + k, `art/mon_${k}.png`));
  function sheet(key, F, wscale){
    if (key in sheets) return sheets[key];
    const i = img[key]; if (!i || !i.complete || !i.naturalWidth) return null;
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0);
    c.sz = F; c.wscale = wscale; c.right = RIGHT.has(key.slice(4)); return sheets[key] = c;
  }
  // retrato para diálogos: cabeza y torso del fotograma de frente, ampliado
  const PORT = {};
  function portrait(k){
    if (k in PORT) return PORT[k];
    const s = sheet('hum_' + k, 64, 1); if (!s) return null;
    const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(s, 8, 0, 48, 48, 0, 4, 48, 48); return PORT[k] = c;
  }
  return { hum: k => sheet('hum_' + k, 64, 1), mon: id => sheet('mon_' + id, 96, 1), portrait };
})();
