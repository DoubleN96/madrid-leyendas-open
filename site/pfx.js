// =====================================================================
//  MADRID LEYENDAS · efectos pixelfx en vivo (patch-gg/pixelfx, MIT — ver vendor/pixelfx/LICENSE y CREDITOS.txt)
//  Cada efecto es código (vendor/pixelfx, sin dependencias) recoloreado con la paleta del tipo (TYPE_COLOR).
//  Se pintan todos en UN fotograma del tamaño del escenario (píxel 1:1, posiciones enteras) que se sube a una
//  textura de Phaser; la imagen va a escala 1, así que respeta el pixel snapping y el escalado del juego.
//  vfx.js lo llama (VFX.fx); el ritmo de redibujado y el tope de efectos siguen los preajustes: Alto 100 %, Medio 70 %, Bajo/Clásico 40 %.
// =====================================================================
import { createFrame, clearFrame, createFx, composite } from './vendor/pixelfx/core/index.js';
import * as bluntHit from './vendor/pixelfx/fx/impacts/blunt-hit.js';
import * as flamePillar from './vendor/pixelfx/fx/fire/flame-pillar.js';
import * as splash from './vendor/pixelfx/fx/water/splash.js';
import * as featherBurst from './vendor/pixelfx/fx/holy/feather-burst.js';
import * as dirtExplosion from './vendor/pixelfx/fx/explosions/dirt-explosion.js';
import * as lightningStrike from './vendor/pixelfx/fx/lightning/lightning-strike.js';
import * as acidSplash from './vendor/pixelfx/fx/nature/acid-splash.js';
import * as groundSlam from './vendor/pixelfx/fx/impacts/ground-slam.js';
import * as darkExplosion from './vendor/pixelfx/fx/shadow/dark-explosion.js';
import * as critHit from './vendor/pixelfx/fx/impacts/crit-hit.js';
import * as critNumber from './vendor/pixelfx/fx/ui/crit-number.js';
import * as heal from './vendor/pixelfx/fx/holy/heal.js';
import * as blessing from './vendor/pixelfx/fx/holy/blessing.js';
import * as disintegrate from './vendor/pixelfx/fx/spawn/disintegrate.js';
import * as sleep from './vendor/pixelfx/fx/status/sleep.js';
import * as confused from './vendor/pixelfx/fx/status/confused.js';
import * as poisoned from './vendor/pixelfx/fx/status/poisoned.js';
import * as stunned from './vendor/pixelfx/fx/status/stunned.js';
import * as cursed from './vendor/pixelfx/fx/status/cursed.js';

// clave → [módulo, desde s, hasta s (recorte para no frenar el combate), paleta ('type' = color del tipo), dónde nace, opciones]
// at: feet = pies del objetivo, body = centro, head = encima. actor: el efecto se ciñe a la silueta del bicho.
const FX = {
  CASTIZO:  [bluntHit, 0, .9, 'type', 'body'],             // golpe sordo con polvo
  HUMO:     [flamePillar, .5, 1.7, 'type', 'feet'],        // columna de fuego
  'CAÑA':   [splash, .25, 1.4, 'type', 'feet', { stone:false }],   // salpicón de caña (espuma dorada)
  PAPEL:    [featherBurst, 0, 1.4, 'type', 'body'],        // estallido de folios
  LADRILLO: [dirtExplosion, 0, 1.3, 'type', 'feet'],       // cascotes y polvo de ladrillo
  RED:      [lightningStrike, .6, 1.8, 'type', 'feet'],    // rayo
  'TÓXICO': [acidSplash, .2, 1.5, 'type', 'feet'],         // ácido
  'MÚSCULO':[groundSlam, 0, 1.2, 'type', 'feet'],          // pisotón con onda
  ESPECTRO: [darkExplosion, .5, 1.6, 'type', 'feet'],      // explosión de sombra
  CRIT:     [critHit, 0, .9, null, 'body'],
  CRITNUM:  [critNumber, 0, 1.3, null, 'head'],
  HEAL:     [heal, 0, 1.6, '#5ad070', 'feet', null, 'shape'],
  REVIVE:   [blessing, 0, 1.6, null, 'feet', null, 'shape'],
  DEATH:    [disintegrate, .5, 1.9, '#8f93a6', 'feet', null, 'pixels'],
  ST_SLEEP: [sleep, 0, 1.4, null, 'feet', null, 'shape'],
  ST_CONF:  [confused, 0, 1.4, null, 'feet', null, 'shape'],
  ST_POISON:[poisoned, 0, 1.6, '#9a5ac8', 'feet', null, 'pixels'],   // tiñe el cuerpo: necesita sus píxeles
  ST_PARA:  [stunned, 0, 1.4, null, 'feet', null, 'shape'],
  ST_MUTE:  [cursed, 0, 1.4, '#8f93a6', 'feet', null, 'shape'],
};
// rampa oscuro → color del tipo (55 %) → casi blanco
function ramp(hex, n = 7){
  const c = [0, 2, 4].map(i => parseInt(hex.replace('#', '').slice(i, i + 2), 16)), dk = c.map(v => v * .12 + 8);
  const lerp = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return Array.from({ length:n }, (_, i) => { const t = i / (n - 1), v = t < .55 ? lerp(dk, c, t / .55) : lerp(c, [255, 255, 255], (t - .55) / .45 * .92);
    return '#' + v.map(x => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join(''); });
}
// el «actor» de pixelfx sacado del sprite del juego, a su tamaño en pantalla (vecino más cercano):
// 'pixels' trae sus colores (se desintegra el bicho de verdad), 'shape' solo su tamaño (Zs, estrellas... sobre SU cabeza)
function actorOf(s, kind){
  const w = Math.max(4, Math.round(s?.displayWidth || 24)), h = Math.max(4, Math.round(s?.displayHeight || 38));
  let data = new Uint8Array(w * h), pixels = new Uint32Array(w * h);
  if (kind === 'pixels' && s?.frame?.source?.image){
    const f = s.frame, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently:true }); g.imageSmoothingEnabled = false;
    if (s.flipX){ g.translate(w, 0); g.scale(-1, 1); }
    g.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, w, h);
    pixels = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer.slice(0));   // RGBA little-endian = el formato de pixelfx
    data = data.map((_, i) => (pixels[i] >>> 24) > 40 ? 1 : 0); pixels = pixels.map((p, i) => data[i] ? p | 0xff000000 : 0);
  }
  return { mask:{ w, h, data }, pixels, x:-Math.floor(w / 2), y:-h, w, h, k:2, head:[0, -h], chest:[0, -Math.round(h * .6)], eyes:[] };
}

const kq = () => typeof VFX === 'object' ? VFX.k() : 1;   // Alto 1 · Medio .7 · Bajo/Clásico .4 (vfx.js)
const live = new Map(), hooked = new WeakSet();   // escena → { frame, img, tex, list, acc }
function layer(sc){
  let L = live.get(sc); const W = sc.scale.width, H = sc.scale.height;
  if (L && L.frame.w === W && L.frame.h === H && L.img.active) return L;
  if (L){ L.img.destroy(); L.tex.destroy(); }
  const key = 'pfx_layer_' + (layer.n = (layer.n || 0) + 1), tex = sc.textures.createCanvas(key, W, H);
  const img = sc.add.image(0, 0, key).setOrigin(0).setDepth(56);
  L = { frame:createFrame(W, H), data:new ImageData(W, H), tex, img, list:[], acc:0 };
  live.set(sc, L);
  if (!hooked.has(sc)){ hooked.add(sc); sc.events.on('postupdate', (_, dt) => tick(sc, dt)); sc.events.on('shutdown', () => live.delete(sc)); }
  return L;
}
function tick(sc, dtMs){
  const L = live.get(sc); if (!L || !L.list.length && !L.dirty) return;
  const dt = Math.min(.1, dtMs / 1000) * (typeof speed === 'function' ? speed() : 1);
  for (const e of L.list){ e.fx.update(dt); if (e.fx.t >= e.end) e.fx.stop(); }
  L.list = L.list.filter(e => !e.fx.done());
  L.acc += dt; if (L.acc < 1 / (30 * kq())) return;   // dibujar es lo caro (la simulación, no): Alto 30 fps · Medio 21 · Bajo/Clásico 12 (los pasos de pose de pixelfx)
  L.acc = 0; clearFrame(L.frame);
  for (const e of L.list) e.fx.draw(L.frame);
  composite(L.frame, L.data.data, null);
  L.tex.context.putImageData(L.data, 0, 0); L.tex.refresh(); L.dirty = L.list.length > 0;
}
// play(escena, clave, x, y de los PIES del objetivo, { spr, text, flip }) → duración en s (0 si no hay efecto)
function play(sc, key, x, y, o = {}){
  const d = FX[key]; if (!d || !sc?.textures || !sc.scale) return 0;
  const [mod, a, b, pal, at, opts, actor] = d, s = o.spr, h = s ? s.displayHeight : 38;
  const py = at === 'feet' ? y : at === 'body' ? y - h / 2 : y - h;
  const op = { x:Math.round(x), y:Math.round(py), seed:(Math.random() * 1e6) | 0, flip:!!o.flip, ...(opts || {}) };
  if (pal) op.palette = ramp(pal === 'type' ? TYPE_COLOR[key] : pal);
  if (actor) op.actor = actorOf(s, actor);
  if (o.text) op.text = String(o.text);
  const fx = createFx(mod, op); if (a) fx.update(a);   // arranca ya en el momento bueno del efecto
  const L = layer(sc), max = kq() >= 1 ? 8 : kq() >= .7 ? 5 : 3;   // tope de efectos vivos a la vez por preajuste
  L.list.push({ fx, end:b }); if (L.list.length > max) L.list.splice(0, L.list.length - max); L.dirty = true; L.img.setDepth(o.depth ?? 56);
  return b - a;
}
window.PFX = { play, has:k => !!FX[k], count:sc => live.get(sc)?.list.length || 0, clear:sc => { const L = live.get(sc); if (L){ L.list = []; L.dirty = true; } }, keys:Object.keys(FX) };
