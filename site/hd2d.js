// =====================================================================
//  MADRID LEYENDAS · capa de render 2.5D (three.js r170, ES module)
//  Solo dibuja: la lógica sigue en Phaser (game.js). Si WebGL2/three
//  fallan, window.HD2D queda sin definir y el motor usa su 2D clásico.
//  Todo el arte 3D (texturas, edificios, hitos) se genera en código.
// =====================================================================
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TILE = 24, PITCH = 38 * Math.PI / 180, DIST = 25, FOV = 24;
const SPR = 0.8, SPR_Y = SPR * 1.12;           // sprites: 48px = 2 tiles en 2D → algo menores en 3D, compensando la inclinación
const FH = 1.15;                               // altura de una planta de fachada
const PRESETS = {
  alto:  { label:'2.5D Alto',  pr:2,   shadow:2048, soft:1, ao:1, dof:1.25, bloom:1.15, msaa:4, fxaa:0, lights:8, grass:20, ppt:32, parts:1 },
  medio: { label:'2.5D Medio', pr:1.5, shadow:1024, soft:0, ao:0, dof:.9, bloom:.9, msaa:0, fxaa:1, lights:6, grass:11, ppt:24, parts:.6 },
  bajo:  { label:'2.5D Bajo',  pr:1,   shadow:0,    soft:0, ao:0, dof:0,   bloom:0,  msaa:0, fxaa:0, lights:2, grass:5,  ppt:24, parts:.35 },
};
const KEYS = ['alto', 'medio', 'bajo', 'clasico'];

// ---------------- utilidades ----------------
const C = h => new T.Color(h);
const css = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
const rngOf = s => { s = (s >>> 0) || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
const hash = (x, y, k = 0) => { let h = (Math.imul(x + 4096, 374761393) + Math.imul(y + 4096, 668265263) + Math.imul(k, 1442695041)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return h; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mixHex = (a, b, t) => C(a).lerp(C(b), t);
function canvas(w, h, paint){ const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; }
function tex(c, { rep = false, smooth = false, srgb = true } = {}){
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.magFilter = smooth ? T.LinearFilter : T.NearestFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4;
  if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
const shade = (hex, f) => { const c = C(hex); c.convertLinearToSRGB(); if (f < 1) c.multiplyScalar(f); else c.lerp(new T.Color(1, 1, 1), f - 1); return '#' + c.getHexString(); };

// ---------------- moods (luz y color por zona) ----------------
// el = elevación del sol (°), az = azimut (° desde el sur, + = este)
const MOODS = {
  morning:{ top:0x5f9fe0, hor:0xf2e4cc, bot:0x8a8070, sun:0xfff0d8, si:2.6, el:44, az:-35, hemi:[0xd0e4ff,0x9a8a6a,1.15], fog:0xdcd8cc, fogR:[38,95], lamps:0, win:0, exp:1.05, env:.55, sat:1.07, gain:[1,1,.99], lift:[0,0,.01], vig:.24, rim:0xfff4e0, parts:['dust','leaves'] },
  day:    { top:0x4d95e0, hor:0xeaf0f0, bot:0x7a8a6a, sun:0xfff6e6, si:2.8, el:52, az:-30, hemi:[0xc8e0ff,0x8a9a6a,1.15], fog:0xd8e4e4, fogR:[40,100], lamps:0, win:0, exp:1.0, env:.55, sat:1.07, gain:[1,1,1], lift:[0,0,0], vig:.22, rim:0xffffff, parts:['leaves','dust','sparkle'] },
  golden: { top:0x4a80c4, hor:0xffcf98, bot:0x7a6050, sun:0xffc890, si:2.9, el:24, az:-55, hemi:[0xaac4e8,0x8a6a4a,1.0], fog:0xe6c8a4, fogR:[36,92], lamps:.5, win:.5, exp:1.05, env:.45, sat:1.1, gain:[1.05,1,.93], lift:[.012,.004,0], vig:.28, rim:0xffd8a0, parts:['dust','leaves'] },
  sunset: { top:0x34448a, hor:0xff8e6c, bot:0x5a3a4a, sun:0xff9a68, si:2.5, el:13, az:-62, hemi:[0x8a90d8,0x6a4a5a,.95], fog:0xd29a90, fogR:[34,88], lamps:1, win:1, exp:1.1, env:.45, sat:1.1, gain:[1.05,.97,.98], lift:[.015,0,.02], vig:.3, rim:0xffb090, parts:['dust','leaves'] },
  blue:   { top:0x18346e, hor:0x7aa0d8, bot:0x2a3040, sun:0xb4c4ff, si:1.3, el:32, az:40, hemi:[0x7090d8,0x30303e,1.05], fog:0x4a6090, fogR:[34,90], lamps:1.3, win:1.5, exp:1.2, env:.5, sat:1.06, gain:[.96,1,1.08], lift:[0,.005,.02], vig:.32, rim:0xa8c8ff, parts:['dust','fireflies'] },
  night:  { top:0x0a1030, hor:0x3a3a6c, bot:0x101018, sun:0x90a4ff, si:.75, el:50, az:30, hemi:[0x5062a8,0x2a2028,.85], fog:0x1e2242, fogR:[32,85], lamps:1.7, win:1.7, exp:1.3, env:.35, sat:1.18, gain:[1,.98,1.05], lift:[.005,0,.02], vig:.38, rim:0xa0b4ff, parts:['steam','dust'] },
  dusk:   { top:0x2e4a8a, hor:0xf0ae7c, bot:0x3a4a3a, sun:0xffb478, si:2.0, el:16, az:-58, hemi:[0x90a8e0,0x4a5a3a,.95], fog:0xc8a890, fogR:[34,88], lamps:1.1, win:1, exp:1.1, env:.45, sat:1.1, gain:[1.03,1,.96], lift:[.01,.008,.02], vig:.32, rim:0xffc890, parts:['fireflies','leaves'] },
  blood:  { top:0x2a2650, hor:0xd8805a, bot:0x40202a, sun:0xffa070, si:2.6, el:16, az:-60, hemi:[0x8a8ac0,0x5a4038,.9], fog:0x8a6060, fogR:[32,86], lamps:1.1, win:.55, exp:1.0, env:.4, sat:1.05, gain:[1.03,.97,.97], lift:[.01,0,.015], vig:.36, rim:0xff9a70, parts:['embers','dust'] },
  interior:{ top:0x30281e, hor:0x30281e, bot:0x120e0a, sun:0xffe4c0, si:1.4, el:62, az:-25, hemi:[0xfff0d8,0x6a5038,1.05], fog:0x0e0a08, fogR:[45,110], lamps:1.3, win:0, exp:1.12, env:.25, sat:1.1, gain:[1.04,1,.94], lift:[.01,.005,0], vig:.42, rim:0xffe0b0, parts:['dust'] },
  gym:    { top:0x14162a, hor:0x14162a, bot:0x08080e, sun:0xdfe4ff, si:1.2, el:64, az:20, hemi:[0xc8d0ff,0x30304a,1.0], fog:0x08080e, fogR:[45,110], lamps:1.6, win:0, exp:1.15, env:.25, sat:1.12, gain:[1,1,1.04], lift:[0,0,.015], vig:.44, rim:0xc8d8ff, parts:['dust','sparkle'] },
  station:{ top:0x101a1a, hor:0x101a1a, bot:0x060a0a, sun:0xc8ffe8, si:.9, el:66, az:10, hemi:[0xb8e0d8,0x2a3030,.7], fog:0x060a0a, fogR:[45,110], lamps:1.5, win:0, exp:.98, env:.2, sat:.98, gain:[.97,1.02,1.02], lift:[0,.01,.012], vig:.48, rim:0xb0ffe0, parts:['dust'] },
  throne: { top:0x0a0c1e, hor:0x0a0c1e, bot:0x05060c, sun:0x9ab0ff, si:1.15, el:64, az:-15, hemi:[0x6a80e0,0x2a1420,.85], fog:0x05060c, fogR:[45,110], lamps:1.35, win:0, exp:1.15, env:.35, sat:1.34, gain:[1.05,.98,1.02], lift:[0,0,.012], vig:.48, rim:0xffb890, parts:['embers'] },
  invoice:{ top:0x5a5a62, hor:0x8a8a90, bot:0x3a3a40, sun:0xd8d8e0, si:1.0, el:60, az:0, hemi:[0xb8b8c8,0x4a4048,.9], fog:0x6a6a72, fogR:[45,110], lamps:1.4, win:0, exp:1.05, env:.35, sat:.85, gain:[1,1,1.03], lift:[.01,.01,.02], vig:.45, rim:0xffd0a0, parts:['dust'] },
  reef:   { top:0x0a3a4a, hor:0x1a6a7a, bot:0x062028, sun:0x9fe8ff, si:1.3, el:70, az:0, hemi:[0x6ad0e0,0x0a2a30,1.0], fog:0x0e4a58, fogR:[20,60], lamps:1.2, win:0, exp:1.1, env:.4, sat:1.15, gain:[.92,1.02,1.06], lift:[0,.02,.03], vig:.45, rim:0x9fe8ff, parts:['dust'] },
  sewer:  { top:0x060c08, hor:0x060c08, bot:0x030604, sun:0x9ad8b0, si:.6, el:66, az:10, hemi:[0x6a9a7a,0x2a2018,.75], fog:0x050a06, fogR:[45,110], lamps:1.6, win:0, exp:1.1, env:.3, sat:1.12, gain:[1.0,1.03,.96], lift:[0,.008,.004], vig:.5, rim:0xffc890, parts:['dust'] },
  arena:  { top:0x0c0a1c, hor:0x0c0a1c, bot:0x050408, sun:0xffe8b8, si:1.1, el:66, az:0, hemi:[0xd8c8ff,0x3a2a1a,.95], fog:0x050408, fogR:[45,120], lamps:1.7, win:0, exp:1.15, env:.25, sat:1.12, gain:[1.04,1,.94], lift:[.01,.005,.02], vig:.46, rim:0xffe0a0, parts:['sparkle'] },
};
// estilo por mapa (capítulos 4–9): color del agua, trigo en vez de hierba, palmeras, guirnaldas, farolillos, burbujas
// regiones fuera de Madrid: fachadas y tejados propios (texturas IA), mar al sur en la costa, campo alrededor en Castilla
const REGION = { bali:'bali', torrevieja:'medi', laguna:'medi', penafria:'castile', carretera:'castile' }, COAST = { bali:1, torrevieja:1 };
// muros pintados (IA, r4) por mapa: assets/tex/walls/<k>.jpg, cuadrados y encadenables en horizontal
const AIW = ['casa', 'trastero', 'escuelas', 'escuelas_sotano', 'gym_leandro', 'gym_soraya', 'gym_alba', 'gym_saul', 'gym_elias', 'gym_ariel', 'gym_julian', 'liga', 'casino', 'barco', 'verbena', 'torre', 'arrecife'], WALL_OF = { torre_6:'torre', torre_12:'torre' };
// atrezo pintado por sala (r4 arte): assets/tex/props/<mapa>_<0..n-1>.png, 256x256 con el objeto apoyado abajo
const PROPS_N = { gym_leandro:4, gym_soraya:4, gym_alba:4, gym_saul:4, gym_elias:4, gym_ariel:4, gym_julian:4, liga:4, casino:4, torre:4, torre_6:4, barco:4 }, PROPS_SET = { torre_6:'torre' };
const regionFac = r => ({ map:aiTex(`region/${r}_facade`), emi:null, ai:1 });
const STYLE = { carretera:{ wheat:1 }, penafria:{ wheat:1 }, laguna:{ water:0xe07aa8, salt:1 }, arrecife:{ water:0x1a8a8a, reef:1 }, barco:{ water:0x1a3430 },
  torrevieja:{ palms:1, water:0x2a7a9a }, bali:{ palms:1, water:0x1a9aa0 }, usera:{ lanterns:1 }, verbena:{ fiesta:1 } };
const ZONE_MOOD = { casa:'interior', tetuan:'golden', castellana:'day', azca:'blue', chamberi:'sunset', lavapies:'golden', sol:'night', retiro:'dusk', salamanca:'morning', moncloa:'day', palacio:'blood', liga:'arena', cloacas:'sewer',
  carretera:'day', penafria:'dusk', escuelas:'interior', escuelas_sotano:'sewer', torrevieja:'morning', casino:'arena', laguna:'day', barco:'blue', bali:'golden', arrecife:'reef', templo_monos:'dusk', torre:'night', torre_6:'night', torre_12:'invoice', verbena:'sunset', faro:'day', usera:'golden' };   // capítulos 4–9
const CLOCKED = new Set(['morning', 'day', 'golden', 'sunset', 'dusk', 'blue', 'night']);   // zonas de calle: las manda el reloj de juego (clock.js)
const moodFor = (id, map) => (CLOCKED.has(ZONE_MOOD[id]) && window.ML_BAND?.() && MOODS[window.ML_BAND()]) || MOODS[ZONE_MOOD[id]] || MOODS[{ gym:'gym', station:'station', palace:'throne', liga:'arena', interior:'interior' }[map.theme]] || MOODS.day;

// ---------------- texturas pintadas en código ----------------
const TEXC = {};
const once = (k, f) => TEXC[k] || (TEXC[k] = f());
const noise = (g, w, h, n, cols, rr, s = 1, x0 = 0, y0 = 0) => { for (let i = 0; i < n; i++){ g.fillStyle = cols[(rr() * cols.length) | 0]; g.fillRect(x0 + ((rr() * w) | 0), y0 + ((rr() * h) | 0), s, s); } };

// fachada: 8 unidades de ancho × 4 plantas (32 px por unidad)
function facadeTex(style){
  return once('fac_' + style, () => {
    const W = 256, H = 128, rr = rngOf(style.length * 77 + 3), lit = [];
    const map = canvas(W, H, (g) => {
      if (style === 'modern'){
        g.fillStyle = '#7a8898'; g.fillRect(0, 0, W, H);
        for (let y = 0; y < H; y += 8){ for (let x = 0; x < W; x += 16){ const on = rr() < .22; lit.push([x + 1, y + 1, 14, 6, on]); g.fillStyle = on ? '#8aa0b8' : (rr() < .5 ? '#2a3e56' : '#34506a'); g.fillRect(x + 1, y + 1, 14, 6); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 1, y + 1, 6, 2); } g.fillStyle = '#d8e0e8'; g.fillRect(0, y, W, 1); }
        g.fillStyle = '#5a6a7a'; g.fillRect(0, H - 32, W, 32); for (let x = 0; x < W; x += 32){ g.fillStyle = '#2a3a48'; g.fillRect(x + 3, H - 28, 26, 26); lit.push([x + 3, H - 28, 26, 26, rr() < .8]); }
        return;
      }
      const palace = style === 'palace';
      g.fillStyle = palace ? '#efe8da' : '#eee5d4'; g.fillRect(0, 0, W, H);
      noise(g, W, H, 1400, palace ? ['#e4dccc', '#f6f0e4'] : ['#e2d8c4', '#f4ecdc', '#dcd0bc'], rr);
      for (let f = 0; f < 4; f++){
        const y0 = H - (f + 1) * 32;
        if (f === 0){
          g.fillStyle = palace ? '#c8c0b0' : '#d2c6b0'; g.fillRect(0, y0, W, 32);
          for (let yy = y0 + 5; yy < y0 + 32; yy += 6){ g.fillStyle = palace ? '#aea694' : '#b8ac96'; g.fillRect(0, yy, W, 1); }
          for (let u = 0; u < 8; u++){
            const x = u * 32;
            if (palace){ g.fillStyle = '#ddd6c6'; g.fillRect(x, y0, 4, 32); g.fillStyle = '#2c3038'; g.fillRect(x + 11, y0 + 9, 12, 18); g.beginPath(); g.arc(x + 17, y0 + 9, 6, Math.PI, 0); g.fill(); lit.push([x + 11, y0 + 5, 12, 22, rr() < .5]); continue; }
            if (u % 2 === 0 || rr() < .3){ g.fillStyle = '#2d3a30'; g.fillRect(x + 3, y0 + 5, 26, 25); g.fillStyle = '#24303a'; g.fillRect(x + 5, y0 + 7, 22, 21); g.fillStyle = 'rgba(200,230,255,.22)'; g.beginPath(); g.moveTo(x + 7, y0 + 27); g.lineTo(x + 17, y0 + 8); g.lineTo(x + 21, y0 + 8); g.lineTo(x + 11, y0 + 27); g.fill(); lit.push([x + 5, y0 + 7, 22, 21, rr() < .75]); }
            else { g.fillStyle = '#c4b8a0'; g.fillRect(x + 6, y0 + 4, 20, 26); g.fillStyle = '#6a4a30'; g.fillRect(x + 9, y0 + 8, 14, 22); g.fillStyle = '#4a3020'; g.fillRect(x + 15, y0 + 8, 1, 22); }
          }
          continue;
        }
        g.fillStyle = palace ? '#ddd4c2' : '#d8cdb8'; g.fillRect(0, y0 + 31, W, 1); g.fillRect(0, y0, W, 2);
        for (let u = 0; u < 8; u++){
          const x = u * 32;
          if (palace){ g.fillStyle = '#e6dece'; g.fillRect(x, y0, 4, 32); g.fillStyle = '#d0c6b2'; g.fillRect(x + 3, y0, 1, 32); }
          g.fillStyle = '#f6f2ea'; g.fillRect(x + 8, y0 + 4, 16, 24);                    // marco
          g.fillStyle = '#d8d0c0'; g.fillRect(x + 6, y0 + 2, 20, 2); g.fillRect(x + 7, y0 + 27, 18, 2); // dintel + alféizar
          g.fillStyle = '#2a3646'; g.fillRect(x + 10, y0 + 6, 12, 20);                    // cristal
          g.fillStyle = '#f6f2ea'; g.fillRect(x + 15, y0 + 6, 2, 20); g.fillRect(x + 10, y0 + 14, 12, 1);
          const sh = palace ? 0 : 3 + ((rr() * 12) | 0), shc = rr() < .6 ? '#4f6e44' : '#7a5232';  // persiana
          for (let yy = 0; yy < sh; yy += 2){ g.fillStyle = yy % 4 ? shc : shade(parseInt(shc.slice(1), 16), 1.25); g.fillRect(x + 10, y0 + 6 + yy, 12, 2); }
          const on = rr() < (palace ? .18 : .42); lit.push([x + 10, y0 + 6 + sh, 12, 20 - sh, on, rr() < .12]);
          g.fillStyle = 'rgba(200,225,255,.25)'; g.fillRect(x + 10, y0 + 6 + sh, 3, 20 - sh);
        }
      }
      g.fillStyle = palace ? '#d8d0c0' : '#cfc3ac'; g.fillRect(0, 0, W, 3);
    });
    const emi = canvas(W, H, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      for (const [x, y, w, h, on, tv] of lit) if (on){ g.fillStyle = tv ? '#7aa8ff' : style === 'modern' ? '#6a88b0' : '#ffc06a'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y, w, 2); } });
    const t = tex(map, { rep:true }), e = tex(emi, { rep:true }); return { map:t, emi:e };
  });
}
function roofTex(kind){
  return once('roof_' + kind, () => tex(canvas(64, 64, (g, W, H) => {
    const rr = rngOf(kind.length * 31);
    if (kind === 'tile'){
      g.fillStyle = '#a4503a'; g.fillRect(0, 0, W, H);
      for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++){
        const x = col * 8 + (row % 2) * 4, y = row * 8, base = ['#b65a3c', '#ac5236', '#c0664a', '#9e4a32'][(rr() * 4) | 0];
        g.fillStyle = base; g.fillRect(x % W, y, 7, 8); g.fillStyle = 'rgba(255,220,180,.25)'; g.fillRect((x + 2) % W, y, 2, 7); g.fillStyle = 'rgba(40,10,0,.35)'; g.fillRect((x + 6) % W, y, 1, 8); g.fillRect(x % W, y + 7, 7, 1);
      }
    } else if (kind === 'slate'){
      g.fillStyle = '#566070'; g.fillRect(0, 0, W, H);
      for (let row = 0; row < 10; row++) for (let col = 0; col < 8; col++){ const x = col * 8 + (row % 2) * 4, y = row * 6.4; g.fillStyle = ['#5e6878', '#525c6c', '#646e80'][(rr() * 3) | 0]; g.fillRect(x % W, y, 7, 6); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x % W, y + 5, 7, 1); }
    } else {
      g.fillStyle = '#8c8a84'; g.fillRect(0, 0, W, H); noise(g, W, H, 500, ['#7e7c76', '#9a9892'], rr, 2);
      g.fillStyle = '#74726c'; g.fillRect(0, 31, W, 2); g.fillRect(31, 0, 2, H);
    }
  }), { rep:true }));
}
// paredes interiores: 2 unidades de ancho × 2.4 de alto (32 px/unidad)
function iwallTex(theme, accent){
  return once('iw_' + theme + accent, () => {
    const W = 64, H = 77, rr = rngOf(theme.length * 13 + accent), A = css(accent), em = [];
    const map = canvas(W, H, (g) => {
      if (theme === 'station'){
        g.fillStyle = '#e8e2d4'; g.fillRect(0, 0, W, H);
        for (let y = 0; y < H; y += 6) for (let x = (y / 6) % 2 * 4; x < W + 8; x += 8){ g.fillStyle = rr() < .1 ? '#d8d0c0' : '#f2ece0'; g.fillRect(x, y, 7, 5); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x, y, 7, 1); }
        g.fillStyle = A; g.fillRect(0, 30, W, 6); g.fillStyle = shade(accent, 1.3); g.fillRect(0, 30, W, 1);
        g.fillStyle = '#2e5a4a'; g.fillRect(0, H - 18, W, 18); for (let x = 0; x < W; x += 8){ g.fillStyle = '#3a6a58'; g.fillRect(x, H - 18, 7, 8); }
        g.fillStyle = '#c8a040'; g.fillRect(0, H - 19, W, 1);
      } else if (theme === 'gym' || theme === 'liga'){
        const base = theme === 'liga' ? '#262044' : '#2a2e46';
        g.fillStyle = base; g.fillRect(0, 0, W, H);
        for (let x = 0; x < W; x += 16){ g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, 0, 1, H); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 15, 0, 1, H); }
        const gold = theme === 'liga' ? '#d4af37' : A;
        g.fillStyle = gold; g.fillRect(0, 26, W, 3); em.push([0, 26, W, 3, gold]);
        if (theme === 'liga'){ for (let x = 6; x < W; x += 32){ g.fillStyle = '#b89030'; g.fillRect(x, 0, 4, H); em.push([x + 1, 0, 2, H, '#7a5a18']); } }
        g.fillStyle = '#14141e'; g.fillRect(0, H - 8, W, 8);
      } else if (theme === 'palace'){
        g.fillStyle = '#8a1e26'; g.fillRect(0, 0, W, H);
        for (let y = 4; y < H - 24; y += 12) for (let x = (y / 12 % 2) * 8; x < W; x += 16){ g.fillStyle = '#a8343a'; g.fillRect(x + 3, y, 2, 6); g.fillRect(x + 1, y + 2, 6, 2); }
        g.fillStyle = '#d4af37'; g.fillRect(0, H - 26, W, 2); g.fillRect(0, 2, W, 2); em.push([0, 2, W, 2, '#6a5010']);
        g.fillStyle = '#eee8dc'; g.fillRect(0, H - 24, W, 24); g.fillStyle = '#d8d0c0'; for (let x = 0; x < W; x += 16) g.fillRect(x, H - 22, 14, 18);
      } else {
        g.fillStyle = '#e6d6b6'; g.fillRect(0, 0, W, H);
        for (let x = 0; x < W; x += 8){ g.fillStyle = '#dac8a2'; g.fillRect(x, 0, 3, H - 26); }
        for (let y = 6; y < H - 28; y += 12) for (let x = 5; x < W; x += 16){ g.fillStyle = '#c8b48c'; g.fillRect(x, y, 2, 2); }
        g.fillStyle = '#8a5a36'; g.fillRect(0, H - 26, W, 26); g.fillStyle = '#7a4c2c'; for (let x = 2; x < W; x += 16) g.fillRect(x, H - 22, 12, 16);
        g.fillStyle = '#a87048'; g.fillRect(0, H - 27, W, 2); g.fillStyle = '#4a2e1a'; g.fillRect(0, H - 4, W, 4);
      }
    });
    const emi = canvas(W, H, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (const [x, y, w, h, c] of em){ g.fillStyle = c; g.fillRect(x, y, w, h); } });
    return { map:tex(map, { rep:true }), emi:tex(emi, { rep:true }), lit:em.length > 0 };
  });
}
const railTex = () => once('rail', () => tex(canvas(32, 16, (g) => {
  g.fillStyle = '#1c2420'; g.fillRect(0, 0, 32, 2); g.fillRect(0, 14, 32, 2);
  for (let x = 1; x < 32; x += 4) g.fillRect(x, 2, 1, 12);
  g.beginPath(); g.strokeStyle = '#1c2420'; for (let x = 3; x < 32; x += 8){ g.moveTo(x + 3, 8); g.arc(x + 1, 8, 2, 0, Math.PI * 2); } g.stroke();
})));
const blobTex = () => once('blob', () => tex(canvas(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(.6, 'rgba(0,0,0,.35)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), { smooth:true }));
const waterNormal = () => once('wn', () => { const N = 128, c = canvas(N, N, (g) => {
  const hgt = (x, y) => Math.sin(x * .19 + y * .07) + Math.sin(x * .05 - y * .23) * .8 + Math.sin((x + y) * .31) * .35 + Math.sin(x * .41 - y * .13) * .2;
  const id = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){ const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1), l = Math.hypot(dx, dy, 2), i = (y * N + x) * 4; id.data[i] = (-dx / l * .5 + .5) * 255; id.data[i + 1] = (-dy / l * .5 + .5) * 255; id.data[i + 2] = (2 / l * .5 + .5) * 255; id.data[i + 3] = 255; }
  g.putImageData(id, 0, 0); }); const t = tex(c, { rep:true, smooth:true, srgb:false }); return t; });
function textTex(text, bg, fg, w = 128, h = 32){
  return tex(canvas(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `bold ${Math.round(h * .62)}px "Pixelify Sans", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 1); g.strokeStyle = fg; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4); }), { smooth:true });
}

// ---------------- suelo: un lienzo para todo el mapa (+ relleno exterior) ----------------
const BLD = '#^DGP%';
function paintGround(grid, theme, accent, ppt, interior){
  const H = grid.length, W = grid[0].length, P = ppt;
  const at = (x, y) => (grid[y] || '')[x];
  const park = theme === 'park', palace = theme === 'palace';
  const out = canvas(W * P, H * P, (g) => {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const baseOf = ch => ch === 'L' || ch === 'B' || ch === 'S' || ch === 'f' || ch === 'M' ? (park ? ',' : '.') : ch === 'T' ? (park || palace ? ',' : 'Tst') : ch;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      const ch = grid[y][x], px = x * P, py = y * P, rr = rngOf(hash(x, y, 7)), q = P / 4;
      const kind = baseOf(ch);
      const grass = (base, n) => { R(px, py, P, P, base); for (let i = 0; i < n; i++){ R(px + rr() * P, py + rr() * P, 1 + (rr() * 2 | 0), 1, rr() < .5 ? '#7fbf56' : '#3e7a2c'); } };
      const pave = () => {
        if (park){ R(px, py, P, P, '#d4bd8a'); noise(g, P, P, P * 3, ['#c4aa76', '#e2cc9a', '#bca06c', '#cdb27e'], rr, 1, px, py); return; }
        if (palace){ R(px, py, P, P, '#dcd2bc'); R(px, py, P, 1, '#bfb49c'); R(px, py, 1, P, '#bfb49c'); R(px + P / 2, py + ((x + y) % 2 ? 0 : P / 2), 1, P / 2, '#c8bea8'); for (let i = 0; i < P; i++) R(px + rr() * P, py + rr() * P, 1, 1, rr() < .5 ? '#d0c6ae' : '#e6dcc8'); return; }
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++){ const v = rr(); R(px + i * q, py + j * q, q, q, v < .1 ? '#b4ac9c' : v < .55 ? '#c2baa8' : '#c8c0ae'); R(px + i * q, py + j * q, q, 1, '#9c9484'); R(px + i * q, py + j * q, 1, q, '#9c9484');
          if (q >= 6){ const d = Math.max(1, q / 8 | 0); for (const [a, b] of [[.3, .3], [.65, .3], [.3, .65], [.65, .65]]) R(px + i * q + a * q, py + j * q + b * q, d, d, '#d8d0c0'); } }
      };
      switch (kind){
        case ',': grass('#5a9a3c', P * .9); break;
        case '"': grass('#3e7c2e', P * .6); break;
        case '*': grass('#5a9a3c', P * .5); for (let i = 0; i < 6; i++) R(px + rr() * (P - 3), py + rr() * (P - 3), 2, 2, ['#f04a6a', '#f6c445', '#ffffff', '#b46af0', '#ff8a3a'][(rr() * 5) | 0]); break;
        case '=': {
          R(px, py, P, P, '#4c4c54'); for (let i = 0; i < P * 2; i++) R(px + rr() * P, py + rr() * P, 1, 1, rr() < .5 ? '#56565e' : '#424248');
          const up = at(x, y - 1) === '=', dn = at(x, y + 1) === '=', lf = at(x - 1, y) === '=', rt = at(x + 1, y) === '=';
          const horiz = (lf || rt) && !(up && dn && !(lf && rt));
          if (!up){ R(px, py, P, 3, '#a8a49a'); R(px, py + 3, P, 1, '#3a3a40'); }
          if (!dn){ R(px, py + P - 3, P, 3, '#a8a49a'); R(px, py + P - 4, P, 1, '#3a3a40'); }
          if (!lf && !horiz){ R(px, py, 3, P, '#a8a49a'); }
          if (!rt && !horiz){ R(px + P - 3, py, 3, P, '#a8a49a'); }
          // línea central discontinua y pasos de cebra
          let a = 0, b = 0; if (horiz){ while (at(x, y - a - 1) === '=') a++; while (at(x, y + b + 1) === '=') b++; } else { while (at(x - a - 1, y) === '=') a++; while (at(x + b + 1, y) === '=') b++; }
          const band = a + b + 1;
          if (band >= 2 && a === Math.floor(band / 2)){ if (horiz){ if (x % 3) R(px + 2, py - 1, P * .6, 2, '#eae4cc'); } else if (y % 3) R(px - 1, py + 2, 2, P * .6, '#eae4cc'); }
          if (horiz && band >= 2 && ((x % 11) === 5)){ for (let k = 2; k < P; k += P / 4) R(px + 2, py + k, P - 4, P / 8, '#e8e4d4'); }
          if (rr() < .03) { g.fillStyle = '#2e2e34'; g.beginPath(); g.arc(px + P / 2, py + P / 2, P * .18, 0, 7); g.fill(); }
          break; }
        case '~': R(px, py, P, P, '#16323c'); break;
        case 'Tst': pave(); R(px + P * .22, py + P * .22, P * .56, P * .56, '#5a4630'); R(px + P * .22, py + P * .22, P * .56, 2, '#8a8478'); break;
        case '_':
          if (theme === 'gym'){ R(px, py, P, P, (x + y) % 2 ? '#3e4258' : shade(accent, .38)); R(px, py, P, 1, 'rgba(255,255,255,.08)'); }
          else if (theme === 'liga'){ R(px, py, P, P, (x + y) % 2 ? '#3a2e5a' : '#2c2248'); R(px, py, P, 1, '#5a4a20'); }
          else if (theme === 'station'){ R(px, py, P, P, '#8e8a82'); for (let i = 0; i < P; i++) R(px + rr() * P, py + rr() * P, 2, 1, rr() < .5 ? '#7e7a72' : '#a09a90'); R(px, py, P, 1, '#77736a'); }
          else if (theme === 'palace'){ R(px, py, P, P, (x + y) % 2 ? '#e8e0d0' : '#30282a'); R(px, py, P, 1, 'rgba(0,0,0,.15)'); }
          else { R(px, py, P, P, '#a8743e'); for (let k = 0; k < P; k += P / 4){ R(px, py + k, P, 1, '#8a5a2e'); R(px + ((k / (P / 4) + y) % 2 ? P / 3 : P * .8), py + k, 1, P / 4, '#8a5a2e'); } }
          break;
        case 'R': {
          const A = theme === 'liga' ? 0x8a1e2a : accent; R(px, py, P, P, css(A));
          const isR = c => c === 'R'; if (!isR(at(x - 1, y))) R(px + 1, py, 2, P, '#d4af37'); if (!isR(at(x + 1, y))) R(px + P - 3, py, 2, P, '#d4af37');
          if (!isR(at(x, y - 1))) R(px, py + 1, P, 2, '#d4af37'); if (!isR(at(x, y + 1))) R(px, py + P - 3, P, 2, '#d4af37');
          for (let i = 0; i < P / 2; i++) R(px + rr() * P, py + rr() * P, 1, 1, shade(A, rr() < .5 ? .85 : 1.15)); break; }
        case 'W': R(px, py, P, P, '#1a1612'); break;
        case 'C': R(px, py, P, P, theme === 'interior' ? '#a8743e' : '#5a5f78'); break;
        case 'D': if (!interior) { R(px, py, P, P, '#2a2622'); break; } R(px, py, P, P, theme === 'interior' ? '#a8743e' : '#8e8a82'); R(px + P * .15, py + P * .2, P * .7, P * .6, '#6a2a24'); R(px + P * .2, py + P * .25, P * .6, P * .5, '#8a3a30'); break;
        case '.': {   // baldosa suelta rodeada de hierba (sitio de un NPC): hierba pisada, no un cuadrado de arena
          const gr = c => c === ',' || c === '"' || c === '*' || c === 'T';
          if ([at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].filter(gr).length >= 3){ grass('#4f8c38', P * .5); noise(g, P * .6, P * .6, P, ['#8a7a4a', '#6a7a3a'], rr, 1, px + P * .2, py + P * .2); break; }
          pave(); break; }
        default:
          if (BLD.includes(ch)){ R(px, py, P, P, '#2a2622'); break; }
          pave();
      }
      if (ch === 'M'){ for (let k = 0; k < 6; k++){ const t = k / 6; R(px + P * .12, py + P * (.08 + t * .84), P * .76, P * .14, `rgb(${70 - t * 60 | 0},${70 - t * 60 | 0},${78 - t * 60 | 0})`); } }
    }
    // oclusión ambiental pintada (contacto con fachadas, muros y árboles)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      const ch = grid[y][x]; if (BLD.includes(ch) || ch === 'W') continue;
      const px = x * P, py = y * P, wall = c => c && (BLD.includes(c) || c === 'W');
      const grad = (x0, y0, x1, y1, a) => { const lg = g.createLinearGradient(x0, y0, x1, y1); lg.addColorStop(0, `rgba(0,0,0,${a})`); lg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = lg; g.fillRect(px, py, P, P); };
      if (wall(at(x, y - 1))) grad(px, py, px, py + P * .5, .42);
      if (wall(at(x - 1, y))) grad(px, py, px + P * .35, py, .3);
      if (wall(at(x + 1, y))) grad(px + P, py, px + P * .65, py, .3);
      if (wall(at(x, y + 1))) grad(px, py + P, px, py + P * .7, .2);
      if (ch === 'T'){ const r = g.createRadialGradient(px + P / 2, py + P * .6, 1, px + P / 2, py + P * .6, P * .7); r.addColorStop(0, 'rgba(0,10,0,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(px - P / 2, py - P / 2, P * 2, P * 2); }
    }
  });
  return tex(out);
}

// ---------------- geometría: acumuladores ----------------
class Kit {           // piezas de color de vértice fusionadas en una malla
  constructor(){ this.parts = []; }
  add(geo, m, color){
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const c = color.isColor ? color : C(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++){ a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); this.parts.push(g); return this;
  }
  box(x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0){ return this.add(GEO.box, M4(x, y + h / 2, z, w, h, d, ry, rx, rz), color); }
  cyl(x, y, z, r, h, color, seg = 'cyl8', r2){ return this.add(GEO[seg], M4(x, y + h / 2, z, r * 2, h, r * 2), color); }
  mesh(mat){ if (!this.parts.length) return null; const m = new T.Mesh(mergeGeometries(this.parts), mat); this.parts.forEach(p => p.dispose()); return m; }
}
const _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3();
const M4 = (x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => new T.Matrix4().compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
const GEO = {
  box: new T.BoxGeometry(1, 1, 1), cyl8: new T.CylinderGeometry(.5, .5, 1, 8), cyl6: new T.CylinderGeometry(.5, .5, 1, 6), cone: new T.CylinderGeometry(.18, .5, 1, 6),
  plane: new T.PlaneGeometry(1, 1).translate(0, .5, 0), sph: new T.IcosahedronGeometry(.5, 1), blob: new T.IcosahedronGeometry(.5, 0), dome: new T.SphereGeometry(.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  vault: new T.CylinderGeometry(.5, .5, 1, 12, 1, true, -Math.PI / 2, Math.PI), torus: new T.TorusGeometry(.5, .06, 4, 14, Math.PI),
};
class Acc {           // superficies con UV (fachadas, tejados, muros)
  constructor(){ this.p = []; this.n = []; this.u = []; this.c = []; }
  tri(a, b, c, ua, ub, uc, col, nrm){ this.p.push(...a, ...b, ...c); this.u.push(...ua, ...ub, ...uc); for (let i = 0; i < 3; i++){ this.c.push(col.r, col.g, col.b); if (nrm) this.n.push(...nrm); } }
  quad(a, b, c, d, ua, ub, uc, ud, col, nrm){ this.tri(a, b, c, ua, ub, uc, col, nrm); this.tri(a, c, d, ua, uc, ud, col, nrm); }
  geo(){ if (!this.p.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    if (this.n.length) g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); else g.computeVertexNormals(); return g; }
}
// cara vertical de muro: origen o, vector a lo largo r (visto desde fuera), alturas y0..y1
const SIDES = [[0, 1, [1, 0, 0], [0, 0, 1]], [0, -1, [-1, 0, 0], [0, 0, -1]], [1, 0, [0, 0, -1], [1, 0, 0]], [-1, 0, [0, 0, 1], [-1, 0, 0]]];
function sideOrigin(x, z, dx, dz){ return dz === 1 ? [x, z + 1] : dz === -1 ? [x + 1, z] : dx === 1 ? [x + 1, z + 1] : [x, z]; }
function wallFace(acc, x, z, dx, dz, r, nrm, y0, y1, col, uScale, vScale){
  const [ox, oz] = sideOrigin(x, z, dx, dz), u0 = (ox * r[0] + oz * r[2]) / uScale, u1 = u0 + 1 / uScale;
  acc.quad([ox, y0, oz], [ox + r[0], y0, oz + r[2]], [ox + r[0], y1, oz + r[2]], [ox, y1, oz], [u0, y0 / vScale], [u1, y0 / vScale], [u1, y1 / vScale], [u0, y1 / vScale], col, nrm);
}

// ---------------- materiales compartidos ----------------
const MAT = {};
function mats(){
  if (MAT.kit) return MAT;
  MAT.kit = new T.MeshStandardMaterial({ vertexColors:true, roughness:.82, metalness:0, flatShading:true });
  weathered(MAT.kit);
  MAT.metal = new T.MeshStandardMaterial({ vertexColors:true, roughness:.35, metalness:.55, flatShading:true });
  MAT.glass = new T.MeshStandardMaterial({ vertexColors:true, roughness:.12, metalness:.6, transparent:true, opacity:.55, depthWrite:false });
  MAT.glow = new T.MeshBasicMaterial({ vertexColors:true, toneMapped:false, fog:false });
  MAT.blob = new T.MeshBasicMaterial({ map:blobTex(), transparent:true, depthWrite:false, opacity:.72, polygonOffset:true, polygonOffsetFactor:-2 });
  const rt = railTex(); MAT.rail = new T.MeshStandardMaterial({ map:rt, alphaTest:.5, side:T.DoubleSide, roughness:.5, metalness:.5 });
  MAT.railDepth = new T.MeshDepthMaterial({ depthPacking:T.RGBADepthPacking, map:rt, alphaTest:.5 });
  MAT.foliage = new T.MeshStandardMaterial({ roughness:.9 });
  MAT.trunk = new T.MeshStandardMaterial({ color:0x6a4a30, roughness:.9, flatShading:true });
  windShader(MAT.foliage, .07, true); seeThrough(MAT.foliage); seeThrough(MAT.trunk);
  return MAT;
}
const U = { time:{ value:0 }, player:{ value:new T.Vector3(-99, 0, -99) } };
// bucle r1: copa con textura de hojas en el shader (ruido de hojas, oscura por dentro y abajo, luz cálida arriba) en vez de bolas planas
const LEAF_FS = `
  float lh(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
  float ln(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(mix(lh(i),lh(i+vec3(1,0,0)),f.x),mix(lh(i+vec3(0,1,0)),lh(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(lh(i+vec3(0,0,1)),lh(i+vec3(1,0,1)),f.x),mix(lh(i+vec3(0,1,1)),lh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// guía/legibilidad: las copas y troncos que quedan DELANTE del grupo y lo tapan se vuelven translúcidos (tramado) alrededor del jugador
const ST = { p:{ value:new T.Vector3(0, 0, 99) }, r:{ value:.46 }, asp:{ value:1.33 }, proj:{ value:null } };
function seeThrough(mat){
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = s => { prev?.(s); ST.proj.value = ST.proj.value || camera.projectionMatrix; Object.assign(s.uniforms, { uSTp:ST.p, uSTr:ST.r, uSTasp:ST.asp, uSTproj:ST.proj });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSTp; uniform float uSTr, uSTasp; uniform mat4 uSTproj;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { vec4 stc = uSTproj * vec4(-vViewPosition, 1.); vec2 d = (stc.xy / stc.w - uSTp.xy - vec2(0., .1)) * vec2(uSTasp, .72);
        float inR = 1. - smoothstep(uSTr * .55, uSTr, length(d));
        if (inR > 0. && vViewPosition.z < uSTp.z + 3.2 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < inR * .88) discard; }`); };
}
function updateSeeThrough(){
  if (!cur || mode !== 'world') { ST.p.value.z = -99; return; }
  camera.updateMatrixWorld(); const pv = U.player.value, a = new T.Vector3(pv.x, pv.y + .9, pv.z), v = a.clone().applyMatrix4(camera.matrixWorldInverse), n = a.project(camera);
  ST.p.value.set(n.x, n.y + .02, -v.z); ST.asp.value = camera.aspect;
}
// bucle r5: materia en fachadas y suelos sin texturas: manchas de desgaste (ruido grande), grano fino y suciedad a ras de suelo,
// en coordenadas de mundo para que no se estire con la escala de cada pieza
function weathered(mat){
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + LEAF_FS).replace('#include <color_fragment>', `#include <color_fragment>
      float st = ln(vWP * .55) * .65 + ln(vWP * 1.3) * .35;          // manchas
      float gr = ln(vWP * 14.);                                       // grano
      diffuseColor.rgb *= mix(.9, 1.07, st) * mix(.95, 1.04, gr);
      diffuseColor.rgb *= mix(.82, 1., smoothstep(.0, .55, vWP.y));   // suciedad pegada al suelo`);
  };
}
// bucle r5: agua con reflejo del cielo según el ángulo (fresnel) y destellos de sol que se mueven, en vez de una lámina oscura
function waterLook(mat){
  mat.onBeforeCompile = s => { s.uniforms.uTime = U.time; s.uniforms.uSky = { value:skyMat ? skyMat.uniforms.top.value : new T.Color(0x5a90d0) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime; uniform vec3 uSky;\n' + LEAF_FS).replace('#include <dithering_fragment>', `#include <dithering_fragment>
      float fr = pow(1. - clamp(dot(normalize(vViewPosition), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)) , 0., 1.), 2.);
      vec3 q = vec3(vWP.x * 3., uTime * .6, vWP.z * 3.);
      float gl = smoothstep(.78, .92, ln(q) * .6 + ln(q * 2.1 + 7.) * .4);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uSky * 1.15, fr * .32) + vec3(1., .95, .8) * gl * .45;`);
  };
}
function windShader(mat, amp, leaves){
  mat.onBeforeCompile = s => { s.uniforms.uTime = U.time;
    if (leaves){
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeafP; varying float vLeafUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLeafP = position * 9.; vLeafUp = normal.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeafP; varying float vLeafUp;\n' + LEAF_FS).replace('#include <color_fragment>', `#include <color_fragment>
        float lv = ln(vLeafP) * .6 + ln(vLeafP * 2.3) * .4;            // racimos de hojas
        float gap = smoothstep(.62, .78, ln(vLeafP * 1.7));            // huecos oscuros entre racimos
        diffuseColor.rgb *= mix(.62, 1.18, lv) * (1. - gap * .45);
        diffuseColor.rgb *= mix(.7, 1.08, smoothstep(-.6, .8, vLeafUp));   // sombra propia abajo
        diffuseColor.rgb += vec3(.05, .045, 0.) * smoothstep(.55, 1., vLeafUp) * lv;   // brillo cálido en lo alto`);
    }
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz; float sw = sin(uTime*1.3 + ip.x*.7 + ip.z*.5) + .4*sin(uTime*2.9 + ip.x*1.9);
      transformed.x += sw * ${amp.toFixed(3)} * (position.y + .5); transformed.z += cos(uTime*1.1 + ip.z) * ${(amp * .5).toFixed(3)} * (position.y + .5);
      #endif`); };
}

// ---------------- construcción de un diorama a partir de las baldosas ----------------
const PAD = { n:14, s:8, e:10 };
const CLEAR = {   // claros en el relleno exterior para los hitos (coords relativas al mapa; x en fracción de W ± tiles)
  azca:[[-13, 13, -11, -2, '.'], [14, 26, -14, -1, '.']], castellana:[[2, 12, -10, -1, '.']], retiro:[[-7, 11, -12, -1, ',']], palacio:[[-10, 10, -14, -2, ',']], moncloa:[[-14, -6, -11, -4, ','], [1, 13, -12, -1, ',']], salamanca:[[-10, -4, -6, -1, '.'], [0, 13, -9, -1, '.']], lavapies:[[6, 12, -6, -1, '.']],
};
function padGrid(map, interior, zone){
  const tiles = map.tiles, H = tiles.length, W = tiles[0].length;
  if (interior) return { grid:tiles, ox:0, oz:0 };
  const park = map.theme === 'park' || map.theme === 'palace', rows = [];
  for (let y = -PAD.n; y < H + PAD.s; y++){
    let row = '';
    for (let x = -PAD.e; x < W + PAD.e; x++){
      if (x >= 0 && y >= 0 && x < W && y < H){ row += tiles[y][x]; continue; }
      const cl = (CLEAR[zone] || []).find(([a, b, c, d]) => x >= W / 2 + a && x < W / 2 + b && y >= c && y < d); if (cl){ row += cl[4]; continue; }
      const ex = clamp(x, 0, W - 1), ey = clamp(y, 0, H - 1), e = tiles[ey][ex], k = Math.max(x < 0 ? -x : x - W + 1, y < 0 ? -y : y - H + 1);
      const corner = (x < 0 || x >= W) && (y < 0 || y >= H), rr = rngOf(hash(x, y, 3));
      if (!corner && e === '=' ) { row += '='; continue; }
      if (!corner && '.,"*'.includes(e) && k <= 2){ row += e === '"' ? ',' : e === '*' ? ',' : e; continue; }
      if (y >= H && COAST[zone]){ row += k <= 1 ? '.' : '~'; continue; }   // costa: playa y mar al sur
      if (zone === 'laguna' && k > 1){ row += rr() < .12 ? '"' : '~'; continue; }   // salinas: laguna rosa con islotes de sal
      if (y >= H){ row += park ? ',' : (e === '=' ? '=' : '.'); continue; }   // al sur solo suelo: nada tapa al jugador
      if (REGION[zone] === 'castile'){ row += rr() < .06 ? 'T' : '"'; continue; }   // meseta: trigal con alguna encina
      if (REGION[zone] === 'bali' && k > 3){ row += rr() < .55 ? 'T' : '"'; continue; }   // selva y arrozales
      if (park){ row += rr() < .72 ? 'T' : ','; continue; }
      row += ((x + 1000) % 9 === 0 || (y + 1000) % 8 === 4) ? '=' : '%';
    }
    rows.push(row);
  }
  return { grid:rows, ox:PAD.e, oz:PAD.n };
}
function components(grid, set){
  const H = grid.length, W = grid[0].length, id = new Int32Array(W * H).fill(-1), comps = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    if (id[y * W + x] >= 0 || !set(grid[y][x])) continue;
    const cells = [], st = [[x, y]], k = comps.length, ch0 = grid[y][x]; id[y * W + x] = k;
    while (st.length){ const [cx, cy] = st.pop(); cells.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const c = grid[ny][nx]; if (id[ny * W + nx] < 0 && set(c) && (c === '%') === (ch0 === '%')){ id[ny * W + nx] = k; st.push([nx, ny]); } } }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [cx, cy] of cells){ x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); z0 = Math.min(z0, cy); z1 = Math.max(z1, cy); }
    comps.push({ cells, x0, x1, z0, z1, pad:ch0 === '%', k });
  }
  return { comps, id, W, H };
}
// ---------------- texturas PBR (Poly Haven, CC0) y atrezo 3D (Kenney, CC0) — ver assets/CREDITS.md ----------------
const TL = new T.TextureLoader();
const IMG = {}, IMG_WAIT = [];   // imágenes pintadas por IA para lienzos compuestos (alfombra); repinta al cargar
const IMG_K = ['carpet', 'border', 'medallion', 'window'], imgsOK = () => IMG_K.every(k => IMG[k]);
for (const k of IMG_K){ const i = new Image(); i.onload = () => { IMG[k] = i; if (imgsOK()) IMG_WAIT.splice(0).forEach(f => f()); }; i.src = `assets/tex/palace/${k}.jpg`; }
const aiTex = (k, rep = 1, ext = 'jpg') => once('ai_' + k, () => { const t = TL.load(`assets/tex/${k.includes('/') ? k : 'palace/' + k}.${ext}`); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
function pbr(name, extra = {}){
  return once('pbr_' + name, () => { const t = k => { const x = TL.load(`assets/tex/${name}/${k}.jpg`); x.wrapS = x.wrapT = T.RepeatWrapping; x.anisotropy = 4; if (k === 'diff') x.colorSpace = T.SRGBColorSpace; return x; };
    return new T.MeshStandardMaterial({ map:t('diff'), normalMap:t('nor'), roughnessMap:t('rough'), roughness:1, ...extra }); });
}
const nrmTex = name => once('nrm_' + name, () => { const x = TL.load(`assets/tex/${name}/nor.jpg`); x.wrapS = x.wrapT = T.RepeatWrapping; return x; });
const PROPS = {}, PROP_DIRS = { f:'furniture-kit', c:'city-kit-commercial', s:'city-kit-suburban', r:'city-kit-roads', n:'nature-kit' };
async function loadProps(){
  const L = new GLTFLoader(), names = new Set(Object.values(DRESS).flat().map(d => d[0]));
  await Promise.all([...names].map(n => new Promise(res => { const [k, f] = n.split(':');
    L.load(`assets/kenney/${PROP_DIRS[k]}/${f}.glb`, g => { g.scene.traverse(o => { o.userData.shared = 1; if (o.isMesh){ o.castShadow = o.receiveShadow = true; } }); PROPS[n] = g.scene; res(); }, undefined, () => res()); })));
  propsOK = true; for (const [id, info] of cache) dressMap(info, id);
}
function prop(root, ox, oz, [name, x, z, ry = 0, s = 1.8, y = 0]){
  const t = PROPS[name]; if (!t) return; const o = t.clone(); o.scale.setScalar(s); o.rotation.y = ry; o.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.position.set(x - ox - c.x, y - b.min.y, z - oz - c.z); root.add(o);
}
// atrezo por mapa: [modelo, x, z (centro en baldosas), giro, escala, altura]
let propsOK = false;
function dressMap(info, mapId){
  if (info.dressed || !propsOK) return; info.dressed = 1;
  const g = new T.Group(); for (const d of dressFor(mapId)) prop(g, info.ox, info.oz, [d[0], d[1] + info.ox, d[2] + info.oz, ...d.slice(3)]);
  // fusiona todo el atrezo en una malla por material: de cientos de llamadas de dibujo a unas pocas
  g.updateMatrixWorld(true); const buckets = new Map();
  g.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
    const key = o.material.uuid + '|' + Object.keys(geo.attributes).sort().join(','); (buckets.get(key) || buckets.set(key, { m:o.material, list:[] }).get(key)).list.push(geo); });
  for (const { m, list } of buckets.values()){ const merged = mergeGeometries(list); list.forEach(x => x.dispose()); if (!merged) continue;
    const mesh = new T.Mesh(merged, m); mesh.castShadow = mesh.receiveShadow = true; info.root.add(mesh); }
}
const P2 = Math.PI / 2, P1 = Math.PI;
const DRESS = {
  casa:[
    ['f:kitchenCabinet', 1.5, 1.45], ['f:kitchenSink', 2.5, 1.45], ['f:kitchenStove', 3.5, 1.45], ['f:kitchenCabinet', 4.5, 1.45], ['f:kitchenFridge', 6.4, 1.3],
    ['f:kitchenCabinetUpper', 1.5, 1.1, 0, 1.8, 1.9], ['f:kitchenCabinetUpper', 4.5, 1.1, 0, 1.8, 1.9], ['f:kitchenMicrowave', 4.5, 1.4, 0, 1.6, .9], ['f:kitchenCoffeeMachine', 1.5, 1.4, 0, 1.6, .9],
    ['f:tableRound', 5.4, 3.6, 0, 1.5], ['f:chair', 4.6, 3.6, P2, 1.6], ['f:chair', 6.3, 3.6, -P2, 1.6], ['f:plantSmall2', 1.3, 4.6, 0, 2],
    ['f:loungeSofa', 11, 1.35, 0, 1.9], ['f:tableCoffee', 11, 3.4, 0, 1.6], ['f:bookcaseOpen', 13.4, 1.3, 0, 1.9], ['f:books', 13.4, 1.35, 0, 1.6, 1.0],
    ['f:pottedPlant', 8.4, 1.4, 0, 2], ['f:lampRoundFloor', 12.4, 1.3, 0, 1.9], ['f:pottedPlant', 13.5, 4.5, 0, 1.8], ['f:cabinetTelevision', 9.2, 4.6, P1, 1.7], ['f:televisionModern', 9.2, 4.6, P1, 1.6, .56],
    ['f:bedSingle', 18.2, 2.6, -P2, 1.25], ['f:desk', 16.5, 3.5, P1, 1.5], ['f:laptop', 16.5, 3.4, P1, 1.2, .7], ['f:chairDesk', 16.5, 4.4, P1, 1.6], ['f:lampRoundTable', 17.1, 3.4, 0, 1.6, .7],
    ['f:rugRound', 16.6, 2.2, 0, 1.6], ['f:pillow', 18.6, 1.6, 0, 1.4, .55], ['f:speakerSmall', 15.4, 1.3, 0, 1.6], ['f:cardboardBoxOpen', 18.5, 4.5, .3, 1.6],
    ['f:coatRackStanding', 1.4, 6.3, 0, 1.8], ['f:plantSmall1', 18.5, 6.3, 0, 2], ['f:bench', 6, 6.25, 0, 1.6], ['f:rugDoormat', 10.5, 10.7, 0, 1.8], ['f:trashcan', 4.4, 6.3, 0, 1.6],
  ],
  tetuan:[
    ['c:detail-parasol-a', 9.5, 3.4, 0, 1.6], ['c:detail-parasol-b', 14.5, 3.4, 0, 1.6], ['f:tableRound', 9.5, 3.4, 0, 1.1], ['f:tableRound', 14.5, 3.4, 0, 1.1],
    ['f:chair', 8.9, 3.4, P2, 1.2], ['f:chair', 10.1, 3.4, -P2, 1.2], ['f:chair', 13.9, 3.4, P2, 1.2], ['f:chair', 15.1, 3.4, -P2, 1.2],
    ['r:dumpster', 27.4, 7.4, 0, 1.4], ['r:construction-cone', 21.3, 3.7, 0, 1.4], ['s:planter', 2.5, 7.5, 0, 1.2], ['s:planter', 11.5, 7.5, 0, 1.2], ['s:planter', 20.5, 7.5, 0, 1.2],
    ['n:plant_bushLarge', 4.5, 10.4, 0, 1.4], ['n:plant_bushDetailed', 25.5, 10.4, 0, 1.4], ['n:flower_redA', 13.5, 13.5, 0, 1.6], ['n:flower_yellowA', 22.5, 15.4, 0, 1.6],
    ['n:rock_smallA', 10.3, 12.6, 0, 1.4], ['n:tree_oak', 1.5, 15.6, 0, 1.4], ['n:tree_detailed', 30.5, 15.6, 0, 1.4], ['r:road-sign-street', 23.5, 7.3, 0, 1.2],
  ],
  // escenografía de combate (R2): primer plano en los bordes y planos medios laterales, el centro queda libre para los bichos
  battle_bd:[['n:tree_oak', 1.6, 6.2, 0, 1.7], ['n:tree_detailed', 24.4, 6.0, 0, 1.7], ['s:planter', 3.6, 9.9, 0, 1.5], ['n:plant_bushLarge', 5.3, 10.3, 0, 1.6], ['n:flower_redA', 6.6, 10.4, 0, 1.8],
    ['r:dumpster', 22.8, 9.7, 0, 1.5], ['r:construction-cone', 20.7, 10.2, 0, 1.5], ['f:trashcan', 24.2, 10.2, 0, 1.6], ['n:rock_smallA', 8.6, 5.3, 0, 1.6], ['r:road-sign-street', 18.2, 5.0, 0, 1.3], ['f:bench', 2.4, 4.6, P2, 1.7]],
  battle_street:[['n:tree_oak', 1.6, 9.2, 0, 1.7], ['n:tree_detailed', 24.4, 9.0, 0, 1.7], ['s:planter', 3.6, 12.9, 0, 1.5], ['n:plant_bushLarge', 5.3, 13.3, 0, 1.6], ['n:flower_yellowA', 6.6, 13.4, 0, 1.8],
    ['r:dumpster', 22.8, 12.7, 0, 1.5], ['r:construction-cone', 20.7, 13.2, 0, 1.5], ['f:trashcan', 24.2, 13.2, 0, 1.6], ['f:bench', 2.4, 8.2, P2, 1.7], ['r:road-sign-street', 18.2, 8.4, 0, 1.3]],
  battle_park:[['n:tree_oak', 1.6, 9.0, 0, 1.9], ['n:tree_detailed', 24.4, 9.0, 0, 1.9], ['n:plant_bushLarge', 3.6, 13.0, 0, 1.8], ['n:flower_redA', 5.2, 13.3, 0, 2], ['n:plant_bushDetailed', 22.4, 13.0, 0, 1.8],
    ['n:flower_yellowA', 20.8, 13.3, 0, 2], ['n:rock_smallA', 7.5, 9.4, 0, 1.8], ['f:bench', 19.5, 8.6, P1, 1.7], ['n:rock_smallA', 23.4, 11.2, 0, 1.6]],
  battle_room:[['f:pottedPlant', 2.4, 8.6, 0, 2], ['f:plantSmall2', 4.0, 9.0, 0, 2], ['f:cardboardBoxOpen', 18.4, 8.9, .3, 1.7], ['f:trashcan', 19.9, 8.7, 0, 1.7],
    ['f:lampRoundFloor', 2.0, 3.0, 0, 1.9], ['f:bookcaseOpen', 19.6, 2.2, 0, 1.9], ['f:rugDoormat', 11, 8.9, 0, 2]],
};
const dressFor = id => DRESS[id] || (id.startsWith('battle_') ? DRESS[battleKind(id.slice(7))] : null) || [];
function battleKind(mapId){ const bm = battleMap(mapId); return bm.floorTheme || bm.tiles === BATTLE_TILES.room ? 'battle_room' : bm.backdrop ? 'battle_bd' : bm.tiles === BATTLE_TILES.park ? 'battle_park' : 'battle_street'; }
// suelos con material PBR por tipo de baldosa (encima del suelo pintado, que conserva alfombras y marcas)
function pbrFloors(at, GW, GH, theme, interior, put, sandy){
  const kinds = interior ? { _:theme === 'interior' ? ['parquet', .5] : ['tiles_marble', theme === 'palace' ? .7 : .5] } : { '.':['sidewalk', .5], ',':['grass', .35], '"':['grass', .35], '*':['grass', .35], '=':['asphalt', .25] };
  const accs = {};
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++){ const c0 = at(x, z), k = sandy && (c0 === '.' || c0 === ',') && sandy(x, z) ? ['sand', .4] : kinds[interior && (c0 === 'B' || c0 === 'S') ? '_' : c0]; if (!k) continue; const a = accs[k[0]] || (accs[k[0]] = [new Acc(), k[1]]), r = a[1];
    a[0].quad([x, .006, z + 1], [x + 1, .006, z + 1], [x + 1, .006, z], [x, .006, z], [x * r, -(z + 1) * r], [(x + 1) * r, -(z + 1) * r], [(x + 1) * r, -z * r], [x * r, -z * r], C(0xffffff), [0, 1, 0]); }
  for (const [name, [acc]] of Object.entries(accs)){
    const tint = name === 'tiles_marble' ? (theme.startsWith?.('bd:') ? BD_TINT[theme.slice(3)] : theme === 'palace' ? 0x9aa0b8 : theme === 'station' ? 0x9aaaa4 : theme === 'sewer' ? 0x56604e : theme === 'liga' ? 0x6a5a7a : 0xc8bcb0) : null;
    const m = tint ? (MAT['fl' + tint] || (MAT['fl' + tint] = pbr(name).clone())) : pbr(name, name === 'grass' ? { color:0xb8d8a0 } : {});
    if (tint){ m.color.set(tint); m.roughness = .45; m.envMapIntensity = 1.4; }
    const g = acc.geo(); if (g){ const mesh = put(new T.Mesh(g, m), false, true); mesh.userData.noAO = 0; }
  }
  if (!interior) for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x += 2)   // línea discontinua entre dos carriles
    if (at(x, z) === '=' && at(x, z + 1) === '=' && at(x, z - 1) !== '='){ const d = new T.Mesh(GEO.box, MAT.paint || (MAT.paint = new T.MeshStandardMaterial({ color:0xeeeee4, roughness:.6 }))); d.scale.set(.9, .01, .08); d.position.set(x + .5, .01, z + 1); put(d, false, true); }
}

// ---------------- atrezo denso de salas: alfombra con cenefa, trono, braseros, cortinas, estatuas, metro ----------------
function carpetTex(at0, GW, GH, theme, accent, extra = new Set()){
  const at = (x, z) => extra.has(x + ',' + z) ? 'R' : at0(x, z);
  const P = 32, base = theme === 'interior' ? ['#7a2a22', '#a8483a', '#d8b070'] : theme === 'station' ? ['#2a3a6a', '#3a5aa0', '#d8c070'] : theme === 'palace' ? ['#1e3a9a', '#2e5ad0', '#e8c060'] : [shade(accent, .55), shade(accent, .8), '#e2bd62'];
  const isR = (x, z) => at(x, z) === 'R';
  if (theme === 'palace'){ const Q = 64, c = canvas(GW * Q, GH * Q, () => {}), t = tex(c, { smooth:true });
    const paint = () => { const g = c.getContext('2d'), pat = g.createPattern(IMG.carpet, 'repeat'), bw = Q * .42, sw = IMG.border.width / 4;
      pat.setTransform(new DOMMatrix().scale(Q * 5 / IMG.carpet.width)); g.fillStyle = pat;
      for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) if (isR(x, z)) g.fillRect(x * Q, z * Q, Q, Q);
      g.fillStyle = 'rgba(14,26,100,.5)'; for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) if (isR(x, z)) g.fillRect(x * Q, z * Q, Q, Q);
      const ax = [...Array(GW).keys()].find(x => at0(x, GH - 1) === 'D');   // pasillo rojo con cenefa sobre el eje: línea que lleva al trono
      if (ax !== undefined){ const z0 = [...Array(GH).keys()].find(z => isR(ax, z)), X0 = ax * Q + Q * .1, Wd = Q * .8;
        g.fillStyle = '#8a1420'; g.fillRect(X0, z0 * Q, Wd, (GH - 1 - z0) * Q); g.fillStyle = 'rgba(255,190,90,.12)'; for (let y = z0 * Q; y < (GH - 1) * Q; y += 10) g.fillRect(X0 + 6, y, Wd - 12, 2);
        g.fillStyle = '#e2bd62'; g.fillRect(X0, z0 * Q, 4, (GH - 1 - z0) * Q); g.fillRect(X0 + Wd - 4, z0 * Q, 4, (GH - 1 - z0) * Q); g.fillStyle = '#c8501e'; g.fillRect(X0 + 6, z0 * Q, 3, (GH - 1 - z0) * Q); g.fillRect(X0 + Wd - 9, z0 * Q, 3, (GH - 1 - z0) * Q); }
      // medallón tejido en el centro del tramo ancho de la alfombra
      let mx = 0, mz = 0, mn = 0, wide = 0; for (let z = 0; z < GH; z++){ let n = 0; for (let x = 0; x < GW; x++) n += isR(x, z); wide = Math.max(wide, n); }
      for (let z = 0; z < GH; z++){ let n = 0, sx = 0; for (let x = 0; x < GW; x++) if (isR(x, z)){ n++; sx += x; } if (n === wide){ mx += sx / n; mz += z; mn++; } }
      if (mn){ const r = Math.min(1.9, wide / 2 - .6) * Q, X = (mx / mn + .5) * Q, Z = (mz / mn + .5) * Q; g.save(); g.beginPath(); g.arc(X, Z, r, 0, 7); g.clip(); g.drawImage(IMG.medallion, X - r * 1.06, Z - r * 1.06, r * 2.12, r * 2.12); g.restore(); }
      for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++){ if (!isR(x, z)) continue;
        for (const [ex, ez, a, along] of [[0, -1, 0, x], [1, 0, Math.PI / 2, z], [0, 1, Math.PI, -x], [-1, 0, -Math.PI / 2, -z]]){ if (isR(x + ex, z + ez)) continue;
          g.save(); g.translate(x * Q + Q / 2, z * Q + Q / 2); g.rotate(a); g.drawImage(IMG.border, (((along % 4) + 4) % 4) * sw, 0, sw, IMG.border.height, -Q / 2, -Q / 2, Q, bw); g.restore(); } }
      t.needsUpdate = true; };
    if (imgsOK()) paint(); else IMG_WAIT.push(paint);
    return t; }
  return tex(canvas(GW * P, GH * P, g => {
    for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++){ if (!isR(x, z)) continue; const px = x * P, pz = z * P;
      g.fillStyle = base[0]; g.fillRect(px, pz, P, P); g.fillStyle = base[1];
      for (let i = 0; i < P; i += 8) for (let j = (i / 8 % 2) * 4; j < P; j += 8){ g.beginPath(); g.moveTo(px + j + 4, pz + i); g.lineTo(px + j + 8, pz + i + 4); g.lineTo(px + j + 4, pz + i + 8); g.lineTo(px + j, pz + i + 4); g.fill(); }
      g.fillStyle = base[2];
      if (!isR(x, z - 1)) g.fillRect(px, pz + 2, P, 3); if (!isR(x, z + 1)) g.fillRect(px, pz + P - 5, P, 3);
      if (!isR(x - 1, z)) g.fillRect(px + 2, pz, 3, P); if (!isR(x + 1, z)) g.fillRect(px + P - 5, pz, 3, P);
      g.fillStyle = 'rgba(0,0,0,.25)'; if (!isR(x, z + 1)) g.fillRect(px, pz + P - 2, P, 2); }
  }), { smooth:true });
}
const FLAMES = [];
const poolTex = () => once('pool', () => tex(canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), { smooth:true }));
const flameTex = () => once('flameT', () => tex(canvas(64, 128, g => {   // llama: lenguas superpuestas, núcleo amarillo, borde naranja
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, w, h, a] of [[32, 112, 26, 92, .55], [20, 108, 14, 64, .45], [44, 106, 14, 70, .45], [32, 116, 16, 54, .9], [32, 118, 9, 30, 1]]){
    const gr = g.createRadialGradient(x, y - h * .3, 1, x, y - h * .3, h * .7); gr.addColorStop(0, `rgba(255,240,180,${a})`); gr.addColorStop(.35, `rgba(255,170,60,${a * .8})`); gr.addColorStop(1, 'rgba(200,60,10,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, y - h); g.bezierCurveTo(x + w * .2, y - h * .6, x + w, y - h * .35, x + w * .55, y - 4); g.quadraticCurveTo(x, y + 6, x - w * .55, y - 4); g.bezierCurveTo(x - w, y - h * .35, x - w * .2, y - h * .6, x, y - h); g.fill(); }
}), { smooth:true }));
const haloMat = () => MAT.halo || (MAT.halo = new T.SpriteMaterial({ map:poolTex(), color:C(0xff8a30).multiplyScalar(.35), blending:T.AdditiveBlending, depthWrite:false, transparent:true, toneMapped:false }));
function halo(root, x, y, z, r){ const h = new T.Sprite(haloMat()); h.position.set(x, y, z); h.scale.set(r, r, 1); h.userData.noAO = 1; root.add(h); }
const flameMat = () => MAT.flame || (MAT.flame = new T.SpriteMaterial({ map:flameTex(), color:C(0xffa050).multiplyScalar(.95), blending:T.AdditiveBlending, depthWrite:false, transparent:true, toneMapped:false }));
function brazier(kit, metal, glow, info, root, x, z, s = 1, k = 1.1){
  metal.cyl(x, 0, z, .07 * s, .75 * s, 0x2a2420).box(x, .02, z, .5 * s, .04, .08, 0x2a2420).box(x, .02, z, .08, .04, .5 * s, 0x2a2420);
  metal.add(GEO.dome, M4(x, .95 * s, z, .55 * s, -.3 * s, .55 * s), 0x2a2018).add(GEO.torus, M4(x, .95 * s, z, .55 * s, .55 * s, .4 * s, 0, -Math.PI / 2), 0x8a6a20).add(GEO.torus, M4(x, .95 * s, z, .55 * s, .55 * s, .4 * s, Math.PI, -Math.PI / 2), 0x8a6a20).cyl(x, .75 * s, z, .2 * s, .08, 0x8a6a20);
  glow.add(GEO.blob, M4(x, .95 * s, z, .26 * s, .06, .26 * s), C(0xff5a18).multiplyScalar(1.1));
  const f = new T.Sprite(flameMat());
  f.position.set(x - info.ox, 1.25 * s, z - info.oz); const fs = s > 1.2 ? s * 1.25 : s; f.position.y = .95 * s + .3 * fs; f.scale.set(.6 * fs, .8 * fs, 1); f.userData = { noAO:1, ph:x * 3.1 + z, s:fs }; root.add(f); FLAMES.push(f); halo(root, f.position.x, f.position.y, f.position.z, 1.6 * fs);
  info.lights.push({ x:x - info.ox, y:1.4 * s, z:z - info.oz, col:0xff9a40, k, lamp:1 }); info.pools.push([x, z, 1.0 + s * .6, C(0xff8a3a).multiplyScalar(.2)]);
}
function curtain(info, root, x, y, z, w, h, col){
  if (col === VELVET){ const g = new T.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * w / 2);
    const m = new T.Mesh(g, MAT.velvet || (MAT.velvet = new T.MeshStandardMaterial({ map:aiTex('curtain'), roughness:.9, side:T.DoubleSide, normalMap:nrmTex('wall_interior'), normalScale:new T.Vector2(.3, .3) })));
    m.position.set(x - info.ox, y, z - info.oz); m.receiveShadow = true; root.add(m); return; }
  const t = once('curt' + col, () => tex(canvas(64, 64, g => { const gr = g.createLinearGradient(0, 0, 64, 0);
    for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, i % 2 ? shade(col, .55) : shade(col, 1.08)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#e2bd62'; g.fillRect(0, 58, 64, 6); for (let i = 0; i < 64; i += 4) g.fillRect(i, 62, 2, 2); }), { smooth:true }));
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map:t, roughness:.85, side:T.DoubleSide }));
  m.position.set(x - info.ox, y, z - info.oz); m.receiveShadow = true; root.add(m);
}
function statue(kit, x, z, col = 0xd8d4c8){
  kit.box(x, 0, z, .5, .5, .5, 0x8a8478).box(x, .5, z, .56, .06, .56, 0xb0aa9c).cyl(x, .56, z, .14, .5, col).box(x, .7, z, .36, .3, .18, col)
     .add(GEO.sph, M4(x, 1.2, z, .2, .22, .2), col).box(x + .2, .78, z, .05, .62, .05, col).add(GEO.cone, M4(x + .2, 1.42, z, .08, .14, .08), col);
}
function dressRoom(info, at, GW, GH, theme, accent, FULL, hOf, open, kit, glow, metal, put, mapId){
  const root = info.root;
  if (mapId === 'arrecife') return;   // bajo el agua: sin tubos fluorescentes ni carteles del metro
  if (mapId === 'cloacas') return sewer(info, at, GW, GH, FULL, hOf, open, kit, glow, metal, put);
  // alfombra estampada con cenefa sobre las baldosas 'R'
  const runner = new Set();   // alfombra corrida desde la puerta hasta el estrado
  if (theme === 'palace' || theme === 'gym' || theme === 'liga'){ const dz = GH - 1, dx = [...Array(GW).keys()].find(x => at(x, dz) === 'D');
    if (dx !== undefined) for (let z = dz - 1; z > 0 && !(z < GH / 2 && at(dx, z) === 'R'); z--) if (open(at(dx, z))) runner.add(dx + ',' + z); }
  if (mapId !== 'templo_monos' && (runner.size || [...Array(GH).keys()].some(z => [...Array(GW).keys()].some(x => at(x, z) === 'R')))){
    const m = new T.Mesh(new T.PlaneGeometry(GW, GH), new T.MeshStandardMaterial({ map:carpetTex(at, GW, GH, theme, mapId === 'casino' ? 0xb01e28 : accent, runner), transparent:true, alphaTest:.5, roughness:.95 }));
    m.rotation.x = -Math.PI / 2; m.position.set(GW / 2, .012, GH / 2); put(m, false, true);
  }
  if (theme === 'interior') return;
  if (theme === 'palace') return throneRoom(info, at, GW, GH, FULL, open, kit, glow, metal, put, mapId);
  const back = []; for (let x = 1; x < GW - 1; x++) if (hOf(x, 0) === FULL && open(at(x, 1))) back.push(x);
  // trono sobre estrado detrás del líder (bloque de alfombra superior)
  const R = []; for (let z = 0; z < GH / 2; z++) for (let x = 0; x < GW; x++) if (at(x, z) === 'R') R.push([x, z]);
  if (R.length && theme !== 'station'){
    const x0 = Math.min(...R.map(r => r[0])), x1 = Math.max(...R.map(r => r[0])) + 1, cx = (x0 + x1) / 2, top = Math.min(...R.map(r => r[1]));
    kit.box(cx, 0, top + .5, x1 - x0 + 1.4, .14, 1.2, 0x6a5a48).box(cx, .14, top + .45, x1 - x0 + .8, .14, .95, 0x8a7a64);
    const gold = 0xd4a838, red = theme === 'palace' ? 0xa01e28 : accent;
    kit.box(cx, .28, top + .3, .9, .45, .7, red).box(cx, .28, top + .02, 1.0, 1.7, .16, gold).box(cx, .73, top + .3, .9, .1, .7, gold)
       .box(cx - .48, .28, top + .3, .12, .7, .7, gold).box(cx + .48, .28, top + .3, .12, .7, .7, gold).box(cx, .5, top + .12, .76, 1.3, .06, red);
    metal.add(GEO.sph, M4(cx, 2.05, top + .02, .3, .3, .2), gold).add(GEO.sph, M4(cx - .45, 1.98, top + .02, .16, .16, .16), gold).add(GEO.sph, M4(cx + .45, 1.98, top + .02, .16, .16, .16), gold);
    brazier(kit, metal, glow, info, root, x0 - .6 + info.ox * 0, top + .7); brazier(kit, metal, glow, info, root, x1 + .6, top + .7);
    info.lights.push({ x:cx - info.ox, y:2.2, z:top + 1.5 - info.oz, col:0xffd890, k:1.4 });
  }
  // braseros y cortinas/estatuas a lo largo del muro del fondo; en el metro, tubos fluorescentes, carteles y máquinas
  for (const x of back){
    const fz = 1, cx = x + .5;
    if (theme === 'station'){
      if (x % 4 === 1){ glow.box(cx, 2.0, fz + .05, 1.6, .06, .06, C(0xd8fff0).multiplyScalar(2.2)); info.lights.push({ x:cx - info.ox, y:1.9, z:fz + .8 - info.oz, col:0xc8ffe8, k:.8, lamp:1 }); }
      if (x % 4 === 3){ const pc = [0xe8a040, 0x40a0e8, 0xe84060, 0x60c060][(x >> 2) % 4]; kit.box(cx, .7, fz + .03, .7, .95, .03, 0x2a2a2a).box(cx, .74, fz + .05, .62, .87, .02, pc); glow.box(cx, .95, fz + .065, .4, .2, .01, C(0xffffff).multiplyScalar(.7)); }
      if (x % 7 === 5){ kit.box(cx, 0, fz + .3, .7, 1.5, .55, 0xb02a2a); glow.box(cx, .6, fz + .58, .5, .7, .02, C(0xfff0c8).multiplyScalar(1.4)); }
      continue;
    }
    if (theme === 'palace' || theme === 'liga'){
      if (x % 3 === 1 && back.includes(x + 1)) curtain(info, root, cx + .5, FULL / 2 + .1, fz + .06, 1.4, FULL - .2, theme === 'palace' ? 0xa01e28 : 0x4a2a8a);
      if (x % 6 === 3) statue(kit, cx, fz + .45);
    }
    if (x % 6 === 0) brazier(kit, metal, glow, info, root, cx, fz + .5, .9);
  }
  if (theme === 'station') for (let k = 0; k < 6; k++){ const x = 2 + ((k * 7) % (GW - 4)) + .3, z = 4 + ((k * 5) % (GH - 6)) + .5;   // charcos que reflejan
    if (!open(at(x | 0, z | 0))) continue; const p = new T.Mesh(new T.CircleGeometry(.4 + (k % 3) * .15, 16), MAT.puddle || (MAT.puddle = new T.MeshStandardMaterial({ color:0x101818, roughness:.02, metalness:.6, transparent:true, opacity:.7, envMapIntensity:2 })));
    p.rotation.x = -Math.PI / 2; p.scale.set(1.4, .8, 1); p.position.set(x, .014, z); put(p, false, true); }
}

// ---------------- sala del trono (tema palace): eje simétrico puerta → alfombra → estrado → trono ----------------
// Las baldosas 'B' se visten según su sitio: junto a la alfombra = brasero alto, en primer plano = estatua sobre plinto, resto = columna estriada.
const MARBLE = 0xcfc3ae, GOLD = 0xd4a838, DARKM = 0x2a2236, VELVET = 0xa01e28;
function column(kit, metal, x, z, h){
  kit.box(x, 0, z, .96, .34, .96, DARKM).box(x, .34, z, .84, .12, .84, 0x3a3048);
  kit.cyl(x, .46, z, .4, .12, MARBLE, 'cyl8'); metal.cyl(x, .58, z, .36, .05, GOLD);
  const sh = h - 1.15; kit.cyl(x, .63, z, .31, sh, MARBLE, 'cyl8');
  for (let k = 0; k < 12; k++){ const a = k / 12 * Math.PI * 2; kit.box(x + Math.cos(a) * .3, .66, z + Math.sin(a) * .3, .07, sh - .06, .07, 0xc8bca8, -a); }   // estrías
  metal.cyl(x, .63 + sh * .33, z, .33, .04, GOLD).cyl(x, .63 + sh, z, .34, .06, GOLD);
  kit.cyl(x, h - .52, z, .38, .14, MARBLE).box(x, h - .38, z, .82, .2, .82, MARBLE).box(x, h - .18, z, .96, .18, .96, 0xd8ccb8);   // capitel
  for (const [dx, dz] of [[-.4, 0], [.4, 0], [0, .4], [0, -.4]]) metal.add(GEO.sph, M4(x + dx, h - .42, z + dz, .2, .2, .2), GOLD);  // volutas
}
const shaftTex = () => once('shaft', () => tex(canvas(32, 64, g => { const l = g.createLinearGradient(0, 64, 0, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,.5)'); l.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = l; g.fillRect(0, 0, 32, 64);
  const h = g.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(.3, 'rgba(0,0,0,0)'); h.addColorStop(.7, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = h; g.fillRect(0, 0, 32, 64); }), { smooth:true }));
function statueSprite(info, root, x, y, z, h, flip, key = 'lion', aspect = .81){   // atrezo pintado (IA) en plano vertical, iluminado y con sombra recortada
  const t = aiTex(key, 0, 'png'), m = new T.Mesh(GEO.plane,
    MAT['spr_' + key] || (MAT['spr_' + key] = new T.MeshStandardMaterial({ map:t, alphaTest:.5, side:T.DoubleSide, roughness:.45, metalness:key === 'lion' ? .35 : 0, emissive:0xffffff, emissiveMap:t, emissiveIntensity:.12 })));
  m.scale.set(h * aspect * (flip ? -1 : 1), h * SPR_Y / SPR, 1); m.position.set(x - info.ox, y, z - info.oz); m.castShadow = true; m.userData.noAO = 1;
  m.customDepthMaterial = MAT['sprD_' + key] || (MAT['sprD_' + key] = new T.MeshDepthMaterial({ depthPacking:T.RGBADepthPacking, map:t, alphaTest:.5 })); root.add(m);
}
function wallTorch(metal, glow, info, root, x, z, nx){
  metal.box(x + nx * .08, 1.9, z, .16, .32, .16, 0x3a2a1a).box(x + nx * .22, 2.18, z, .28, .06, .06, 0x3a2a1a);
  metal.add(GEO.cone, M4(x + nx * .36, 2.3, z, .26, .22, .26, 0, Math.PI), GOLD);
  const f = new T.Sprite(MAT.flame); f.position.set(x + nx * .36 - info.ox, 2.6, z - info.oz); f.scale.set(.42, .62, 1); f.userData = { noAO:1, ph:x * 2.3 + z, s:.7 }; root.add(f); FLAMES.push(f); halo(root, f.position.x, 2.5, f.position.z, 1.3);
  glow.add(GEO.blob, M4(x + nx * .36, 2.42, z, .2, .08, .2), C(0xffa040).multiplyScalar(3));
  info.lights.push({ x:x + nx * .6 - info.ox, y:2.6, z:z - info.oz, col:0xff9040, k:.9, lamp:1 }); info.pools.push([x + nx * .8, z, 1.2, C(0xff8a3a).multiplyScalar(.12)]);
}
function throneRoom(info, at, GW, GH, FULL, open, kit, glow, metal, put, mapId){
  const temple = mapId === 'templo_monos', cal = mapId === 'torre_12', ST = temple ? ['temple/monkey', .67] : ['lion', .81];   // variantes: templo balinés y azotea del calendario
  const root = info.root, dx = [...Array(GW).keys()].find(x => at(x, GH - 1) === 'D') ?? (GW >> 1), cx = dx + .5;
  const isR = (x, z) => at(x, z) === 'R', top = [...Array(GH).keys()].find(z => [...Array(GW).keys()].some(x => isR(x, z))) ?? 1, bz = top;   // bz: fila del fondo
  flameMat();
  // estrado escalonado de mármol con alfombra roja en la huella
  const STEP = [[5.4, 2.45], [4.2, 2.1], [3.0, 1.75]], topY = .45;
  STEP.forEach(([w, d], k) => { const y = k * .15; kit.box(cx, y, bz + d / 2, w, .15, d, k % 2 ? 0xe0d6c4 : 0xece4d4).box(cx, y + .15, bz + d / 2, w - .7, .012, d - .12, VELVET); metal.box(cx, y + .13, bz + d, w + .02, .03, .04, GOLD);
    const rs = new T.Mesh(new T.PlaneGeometry(w, .13), MAT.riser || (MAT.riser = new T.MeshStandardMaterial({ map:aiTex('border'), roughness:.7 }))); rs.geometry.attributes.uv.array.forEach((v, n, A) => { if (!(n % 2)) A[n] = v * w / 1.6; }); rs.position.set(cx - info.ox, y + .07, bz + d + .003 - info.oz); rs.userData.noAO = 1; root.add(rs); });
  info.floorY = (x, z) => Math.abs(x + info.ox - cx) < STEP[2][0] / 2 && z + info.oz > bz && z + info.oz < bz + STEP[2][1] ? topY : 0;
  for (const s of [-1, 1]){ metal.box(cx + s * 2.3, .15, bz + 2.0, .5, .05, .5, GOLD); statueSprite(info, root, cx + s * 2.3, .2, bz + 2.0, 1.05, s > 0, ...ST); }
  if (temple){   // templo: puerta partida (candi bentar) al fondo con el cielo detrás, sin trono ni cortinas
    statueSprite(info, root, cx, 0, bz + .25, 4.3, false, 'temple/gate', 1.08); info.lights.push({ x:cx - info.ox, y:2.4, z:bz + 1.6 - info.oz, col:0xffc890, k:1.1 });
    info.pools.push([cx, bz + 2.4, 2.4, C(0xffa050).multiplyScalar(.25)]); }
  else {
  // abanico dorado (rayos) tras el trono y ventanal encendido
  const wz = bz + .03, tz = bz + .32;
  const wc = canvas(160, 254, () => {}), wt = tex(wc, { smooth:true }), wp = () => { const g = wc.getContext('2d'); if (cal){ calPage(g, 160, 254, '1', 'DICIEMBRE'); wt.needsUpdate = true; return; } g.beginPath(); g.moveTo(0, 254); g.lineTo(0, 80); g.arc(80, 80, 80, Math.PI, 0); g.lineTo(160, 254); g.clip(); g.drawImage(IMG.window, 0, 0, 160, 254); wt.needsUpdate = true; };
  if (imgsOK()) wp(); else IMG_WAIT.push(wp);
  const wm = new T.Mesh(new T.PlaneGeometry(2.4, 3.8), new T.MeshBasicMaterial({ map:wt, transparent:true, alphaTest:.5, toneMapped:false, color:C(0xffffff).multiplyScalar(cal ? 1 : 1.7) })); wm.position.set(cx - info.ox, 2.1, wz - info.oz); wm.userData.noAO = 1; root.add(wm);
  const sh = new Acc(); sh.quad([cx - 1.6, 0, bz + 3.6], [cx + 1.6, 0, bz + 3.6], [cx + 1.1, 3.6, bz + .1], [cx - 1.1, 3.6, bz + .1], [0, 0], [1, 0], [1, 1], [0, 1], C(0xffa860).multiplyScalar(.16), [0, 0, 1]);   // haz de luz del ventanal
  const shm = put(new T.Mesh(sh.geo(), new T.MeshBasicMaterial({ map:shaftTex(), vertexColors:true, transparent:true, blending:T.AdditiveBlending, depthWrite:false, side:T.DoubleSide, toneMapped:false })), false, false); shm.userData.noAO = 1;
  info.pools.push([cx, bz + 2.6, 2.6, C(0xffa050).multiplyScalar(.3)]);
  kit.box(cx, .2, wz + .02, .05, 3.9, .03, 0x2a1a10).box(cx - .6, .2, wz + .02, .04, 3.5, .03, 0x2a1a10).box(cx + .6, .2, wz + .02, .04, 3.5, .03, 0x2a1a10).box(cx, 2.6, wz + .02, 2.4, .05, .03, 0x2a1a10).box(cx, 1.4, wz + .02, 2.4, .04, .03, 0x2a1a10);
  metal.box(cx - 1.26, .2, wz + .04, .16, 3.8, .1, GOLD).box(cx + 1.26, .2, wz + .04, .16, 3.8, .1, GOLD).add(GEO.torus, M4(cx, 3.2, wz + .05, 2.56, 2.4, 1.2), GOLD);
  info.lights.push({ x:cx - info.ox, y:2.6, z:bz + 1.6 - info.oz, col:0xffa860, k:1.3 });
  // trono: respaldo alto tallado, terciopelo, brazos con leones, remates
  const y0 = .45;
  kit.box(cx, y0, tz + .15, 1.2, .5, .9, 0x5a1218).box(cx, y0 + .5, tz + .2, 1.1, .12, .8, VELVET);
  metal.box(cx - .62, y0, tz + .15, .14, .95, .9, GOLD).box(cx + .62, y0, tz + .15, .14, .95, .9, GOLD).box(cx, y0, tz - .22, 1.2, 1.0, .1, GOLD);
  for (const s of [-1, 1]) metal.add(GEO.sph, M4(cx + s * .62, y0 + 1.02, tz + .55, .22, .22, .26), GOLD);
  const tb = new T.Mesh(GEO.plane, MAT.throne || (MAT.throne = new T.MeshStandardMaterial({ map:aiTex('throne', 0, 'png'), alphaTest:.5, side:T.DoubleSide, roughness:.45, metalness:.3, emissive:0xffffff, emissiveMap:aiTex('throne', 0, 'png'), emissiveIntensity:.1 })));
  tb.scale.set(1.75, 2.3 * SPR_Y / SPR, 1); tb.position.set(cx - info.ox, y0 + .2, tz - .16 - info.oz); tb.castShadow = true; tb.userData.noAO = 1; root.add(tb);   // respaldo tallado pintado (IA)
  // muro del fondo: cortinas grandes, estandartes azules con escudo
  const back = FULL - .2;
  for (const s of [-1, 1]){ curtain(info, root, cx + s * 2.4, back / 2 + .2, bz + .07, 2.0, back, VELVET); 
    banner(info, root, cx + s * 4.3, .75, bz + .06, cal); banner(info, root, cx + s * 7.0, .75, bz + .06, cal); }
  metal.box(cx, FULL - .12, bz + .08, GW - 2, .18, .14, GOLD).box(cx, FULL - .62, bz + .2, 6.2, .1, .14, GOLD);
  curtain(info, root, cx, FULL - 1.0, bz + .16, 6.0, .8, VELVET);
  }
  // baldosas B: brasero / estatua / columna
  const nth = {};   // columnas y estatuas se alternan a lo largo de cada fila de baldosas B
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++){ if (at(x, z) !== 'B') continue; const px = x + .5, pz = z + .5;
    if (z === bz){ statueSprite(info, root, px, 0, pz - .1, 1.7, false, 'pot', .72); continue; }
    if (isR(x + 1, z) || isR(x - 1, z) || isR(x, z + 1) || isR(x, z - 1)){ brazier(kit, metal, glow, info, root, px, pz, 1.7, 1.2); continue; }
    if (at(x - 1, z) === 'W' || at(x + 1, z) === 'W'){ statueSprite(info, root, px + (at(x - 1, z) === 'W' ? -.15 : .15), 0, pz, 1.7, false, 'pot', .72); continue; }
    if ((nth[x] = (nth[x] ?? -1) + 1) % 2){ kit.box(px, 0, pz, 1.1, .2, 1.1, DARKM).box(px, .2, pz, .92, 1.1, .92, 0x3a3048).box(px, 1.3, pz, 1.08, .16, 1.08, DARKM);
      metal.box(px, 1.28, pz, 1.1, .04, 1.1, GOLD).box(px, .26, pz, .94, .04, .94, GOLD); kit.box(px, .5, pz + .462, .6, .6, .01, 0x1a2e7a); metal.box(px, .5, pz + .466, .5, .5, .01, 0x2a4aa0).box(px, .78, pz + .47, .3, .03, .01, GOLD).box(px, .62, pz + .47, .3, .03, .01, GOLD);
      statueSprite(info, root, px, 1.46, pz, 2.1, x > cx, ...ST); continue; }
    column(kit, metal, px, pz, FULL);
  }
  // antorchas en los muros laterales
  const xl = [...Array(GW).keys()].find(x => open(at(x, GH >> 1))), xr = GW - 1 - [...Array(GW).keys()].reverse().findIndex(x => open(at(x, GH >> 1)));
  for (let z = bz + 3; z < GH - 2; z += 3){ wallTorch(metal, glow, info, root, xl, z + .5, 1); wallTorch(metal, glow, info, root, xr + 1, z + .5, -1); }
}
function calPage(g, W, H, n, mes){   // hoja de calendario gigante: cabecera roja, mes y número
  g.fillStyle = '#f4f0e6'; g.fillRect(0, 0, W, H); g.fillStyle = '#c8282a'; g.fillRect(0, 0, W, H * .22); g.fillStyle = '#fff'; g.font = `bold ${H * .09 | 0}px sans-serif`; g.textAlign = 'center'; g.fillText(mes, W / 2, H * .15);
  g.fillStyle = '#1a1a1a'; g.font = `bold ${H * .55 | 0}px serif`; g.fillText(n, W / 2, H * .82); g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 10; x < W; x += 20) g.fillRect(x, 2, 6, 10); }
function banner(info, root, x, y, z, cal){   // tapiz azul bordado en oro (IA) con el oso y el madroño; en la azotea, hojas de calendario arrancadas
  if (cal){ const t = once('calB' + x, () => tex(canvas(96, 160, g => calPage(g, 96, 160, ...[['31', 'DICIEMBRE'], ['24', 'NOVIEMBRE'], ['15', 'AGOSTO'], ['6', 'MARZO']][(Math.round(x) % 4 + 4) % 4])), { smooth:true }));
    const m = new T.Mesh(GEO.plane, new T.MeshStandardMaterial({ map:t, side:T.DoubleSide, roughness:.9 })); m.scale.set(1.3, 2.2, 1); m.position.set(x - info.ox, y + .5, z - info.oz); m.rotation.z = (x % 2 ? .06 : -.05); m.userData.noAO = 1; root.add(m); return; }
  const t = aiTex('tapestry', 0, 'png'), m = new T.Mesh(GEO.plane, MAT.tapiz || (MAT.tapiz = new T.MeshStandardMaterial({ map:t, alphaTest:.5, side:T.DoubleSide, roughness:.8, emissive:0xffffff, emissiveMap:t, emissiveIntensity:.08 })));
  m.scale.set(1.5, 3.0, 1); m.position.set(x - info.ox, y, z - info.oz); m.userData.noAO = 1; root.add(m);
}
// cloacas: tuberías por los muros, faroles de gas, rejillas, verdín y el trono de basura de la Rata Reina sobre las baldosas R
function sewer(info, at, GW, GH, FULL, hOf, open, kit, glow, metal, put){
  const root = info.root; flameMat();
  for (let z = 0; z < GH - 1; z++) for (let x = 1; x < GW - 1; x++){
    if (hOf(x, z) !== FULL || !open(at(x, z + 1))) continue; const fz = z + 1, cx = x + .5;
    metal.box(cx, 1.5, fz + .12, 1.0, .12, .12, 0x6a4a30).box(cx, .45, fz + .1, 1.0, .08, .08, 0x4a3a2a);   // tuberías
    if (x % 5 === 2){ metal.box(cx, 1.9, fz + .1, .12, .4, .12, 0x2a2a24); const f = new T.Sprite(MAT.flame); f.position.set(cx - info.ox, 2.15, fz + .35 - info.oz); f.scale.set(.32, .46, 1); f.userData = { noAO:1, ph:x * 2.7, s:.55 }; root.add(f); FLAMES.push(f); halo(root, f.position.x, 2.1, f.position.z, 1.1);
      glow.box(cx, 2.0, fz + .3, .2, .26, .2, C(0xffb060).multiplyScalar(1.6)); info.lights.push({ x:cx - info.ox, y:2.0, z:fz + .7 - info.oz, col:0xffa050, k:.9, lamp:1 }); info.pools.push([cx, fz + 1.2, 1.5, C(0xff9a40).multiplyScalar(.16)]); }
    if (x % 3 === 0) kit.add(GEO.blob, M4(cx, .05, fz + .15, .7, .22, .3, x), [0x2a4a22, 0x34582a, 0x1e3a1a][x % 3]);   // verdín al pie del muro
  }
  for (let z = 1; z < GH - 1; z++) for (let x = 1; x < GW - 1; x++){ const c = at(x, z); if (c !== '_' && c !== '.') continue; const h = hash(x, z, 31);
    if (h % 17 === 0){ metal.box(x + .5, .008, z + .5, .7, .02, .7, 0x1a1a1a); for (let k = 0; k < 5; k++) metal.box(x + .22 + k * .14, .02, z + .5, .04, .02, .62, 0x3a3a34); }   // rejillas
    else if (h % 23 === 0) kit.cyl(x + .5, 0, z + .5, .28, .7, 0x3a4a2a, 'cyl8').cyl(x + .5, .7, z + .5, .3, .05, 0x2a2a24);   // bidón
  }
  const Rt = []; for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) if (at(x, z) === 'R') Rt.push([x, z]);
  if (Rt.length){ const x0 = Math.min(...Rt.map(r => r[0])), x1 = Math.max(...Rt.map(r => r[0])) + 1, z0 = Math.min(...Rt.map(r => r[1])), cx = (x0 + x1) / 2, r = rngOf(77);   // trono de basura
    for (let i = 0; i < 26; i++){ const a = r() * Math.PI, d = .9 + r() * .9; kit.box(cx + Math.cos(a) * d * 1.3, r() * .5, z0 + .5 + Math.sin(a) * d * .35 - .2, .3 + r() * .4, .2 + r() * .35, .3 + r() * .3, [0x5a4a3a, 0x3a4a2a, 0x7a6a4a, 0x2a2a2a, 0x8a3a2a][i % 5], r() * 3); }
    kit.box(cx, 0, z0 + .3, 1.3, .6, .8, 0x4a3a2a).box(cx, .6, z0 + .05, 1.3, 1.4, .25, 0x5a4a32); metal.add(GEO.cone, M4(cx, 2.15, z0 + .05, .3, .3, .3), 0xc8a040);
    glow.box(cx - .4, 1.4, z0 + .2, .12, .12, .02, C(0xff3a2a).multiplyScalar(2)).box(cx + .4, 1.4, z0 + .2, .12, .12, .02, C(0xff3a2a).multiplyScalar(2));   // ojos en la penumbra
    info.lights.push({ x:cx - info.ox, y:1.6, z:z0 + 1.6 - info.oz, col:0x9aff9a, k:.8 }); }
}
// mobiliario 'C' por mapa de los capítulos 4–9
function propC(mapId, kit, metal, glow, cx, cz, rr){
  const id = mapId.replace(/_\d+$/, '');
  if (id === 'escuelas' || id === 'escuelas_sotano'){   // pupitre con silla de madera y tintero; en el sótano, volcado y polvoriento
    const old = id === 'escuelas_sotano', rot = old ? (rr() - .5) * .8 : 0, wood = old ? 0x6a5a48 : 0x8a6038;
    kit.box(cx, .55, cz - .05, .8, .06, .5, wood, rot).box(cx, .58, cz - .05, .74, .02, .44, old ? 0x5a5a50 : 0x3a5a3a, rot);
    metal.box(cx - .34, 0, cz - .25, .04, .55, .04, 0x2a2a2a).box(cx + .34, 0, cz - .25, .04, .55, .04, 0x2a2a2a).box(cx - .34, 0, cz + .15, .04, .55, .04, 0x2a2a2a).box(cx + .34, 0, cz + .15, .04, .55, .04, 0x2a2a2a);
    kit.box(cx, .35, cz + .38, .4, .05, .3, wood).box(cx, .35, cz + .52, .4, .45, .04, wood); if (rr() < .5) kit.box(cx + .2, .61, cz - .1, .18, .03, .24, 0xf0e8d0);
    if (old && rr() < .6) for (let k = 0; k < 4; k++) kit.box(cx + (rr() - .5) * .6, k * .05, cz + .3 + (rr() - .5) * .3, .3, .05, .22, [0xf4f0e0, 0xe8d8b0, 0xd8e8f0][k % 3], rr());   // facturas por el suelo
    return true; }
  if (id === 'casino'){   // mesa de juego de tapete verde con fichas y cartas
    kit.box(cx, 0, cz, .9, .56, .8, 0x3a1a10).box(cx, .54, cz, 1.04, .07, .94, 0x5a2a14).box(cx, .61, cz, .94, .02, .84, 0x1a7a40);
    for (let k = 0; k < 5; k++) kit.cyl(cx - .3 + k * .14, .66, cz + .2, .05, .02 + (k % 3) * .02, [0xc82a2a, 0x2a4ac8, 0xf0f0f0, 0x1a1a1a, 0xd8a838][k], 'cyl8');
    for (let k = 0; k < 3; k++) kit.box(cx + .1 + k * .1, .655, cz - .15, .08, .005, .11, 0xf8f8f0, (k - 1) * .2);
    glow.box(cx, 1.6, cz, .5, .04, .3, C(0xffe0a0).multiplyScalar(1.2)); return true; }
  if (id === 'verbena'){   // mesa de la cena de verbena con mantel blanco, copas y centro de flores; una con la tarta
    kit.box(cx, 0, cz, 1.0, .62, .9, 0xf6f2ea).box(cx, .62, cz, 1.08, .04, .98, 0xffffff);
    if (rr() < .07){ kit.cyl(cx, .66, cz, .3, .2, 0xfff6ec).cyl(cx, .86, cz, .22, .18, 0xfff0e4).cyl(cx, 1.04, cz, .14, .16, 0xffeadc); kit.box(cx, 1.2, cz, .06, .12, .06, 0xd84a6a); }
    else { kit.add(GEO.blob, M4(cx, .76, cz, .28, .2, .28, 1), 0xe85a8a); for (let k = 0; k < 4; k++) metal.cyl(cx + Math.cos(k * 1.57) * .35, .66, cz + Math.sin(k * 1.57) * .32, .03, .14, 0xe8f0ff); }
    return true; }
  if (id === 'barco'){   // cajas y barriles de la bodega
    if (rr() < .5){ kit.cyl(cx, 0, cz, .3, .7, 0x6a4422, 'cyl8'); metal.cyl(cx, .15, cz, .31, .04, 0x3a3a3a).cyl(cx, .5, cz, .31, .04, 0x3a3a3a); }
    else kit.box(cx, 0, cz, .8, .6, .7, 0x8a6a3a, (rr() - .5) * .3).box(cx, .58, cz, .82, .04, .1, 0x5a4022);
    return true; }
  if (id === 'torre'){   // planes cancelados: maletas, billetes y hojas de calendario arrancadas
    kit.box(cx, 0, cz, .7, .45, .3, [0x8a2a2a, 0x2a4a8a, 0x3a3a3a][(rr() * 3) | 0], (rr() - .5) * .5).box(cx, .45, cz, .2, .08, .04, 0x1a1a1a);
    for (let k = 0; k < 6; k++) kit.box(cx + (rr() - .5) * .9, .01 + k * .004, cz + (rr() - .5) * .9, .26, .004, .32, k % 2 ? 0xf4f0e8 : 0xd84040, rr() * 3);
    return true; }
  return false;
}
// adornos de ambiente por mapa: guirnaldas de luces y banderines (verbena), farolillos rojos (Usera), columnas de burbujas (arrecife)
const BUBBLES = [];
function mapExtras(mapId, info, at, GW, GH, kit, glow, metal, root){
  const st = STYLE[mapId]; if (!st) return;
  const open = (x, z) => { const c = at(x, z); return c && !'#^TW'.includes(c); };
  if (st.salt) for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++){ if (at(x, z) !== '"' || hash(x, z, 51) % 3) continue;   // montículos de sal
    kit.add(GEO.cone, M4(x + .5, .35, z + .5, 1.3, .7, 1.3, hash(x, z, 5)), 0xf8f4f4).add(GEO.blob, M4(x + .5, .05, z + .5, 1.2, .1, 1.2), 0xf0e0e4); }
  if (st.fiesta) for (let z = info.oz + 3; z < info.oz + info.H - 2; z += 4){ const y = 2.3; for (let x = info.ox + 1; x < info.ox + info.W - 1; x++){ if (!open(x, z)) continue;   // hilera de bombillas y banderines
    const sag = Math.sin(x * .9) * .12; glow.add(GEO.sph, M4(x + .5, y + sag, z + .5, .08, .08, .08), C([0xfff0b0, 0xffd080, 0xffb0c0][x % 3]).multiplyScalar(2.2));
    kit.add(GEO.cone, M4(x, y - .18 + sag, z + .5, .16, .22, .04, 0, Math.PI), [0xe84a6a, 0xf0c040, 0x4ab0e8, 0x5ac85a][x % 4]); }
    info.lights.push({ x:info.W / 2, y:2.2, z:z + .5 - info.oz, col:0xffd890, k:.8 }); }
  if (st.lanterns){ let n = 0; for (let z = info.oz + 1; z < info.oz + info.H - 1; z++) for (let x = info.ox + 1; x < info.ox + info.W - 1; x += 3){ const c0 = at(x, z); if (n > 40 || !((c0 === '=' && at(x, z - 1) !== '=') || (c0 === '.' && BLD.includes(at(x, z - 1) || '')))) continue; n++;   // farolillos rojos sobre la calzada
    for (const dz of [0, 1.5]){ const zz = z + dz; glow.add(GEO.sph, M4(x + .5, 3.1, zz, .34, .42, .34), C(0xff3a2a).multiplyScalar(1.4)); metal.cyl(x + .5, 3.3, zz, .12, .06, 0xd8a838).cyl(x + .5, 2.85, zz, .1, .05, 0xd8a838); kit.box(x + .5, 2.7, zz, .04, .16, .04, 0xd8a838); }
    metal.box(x + .5, 3.42, z + .75, .02, .02, 3, 0x2a2a2a); if (n % 3 === 0) info.lights.push({ x:x + .5 - info.ox, y:3, z:z + .75 - info.oz, col:0xff6040, k:.7, lamp:1 }); } }
  if (st.reef){   // arrecife: corales de colores sobre las rocas y columnas de burbujas donde se recupera el aire
    for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++){ if (at(x, z) !== '~' || hash(x, z, 41) % 3) continue; const h = hash(x, z, 43);
      kit.add(GEO.blob, M4(x + .5, .3, z + .5, .5 + (h % 4) * .1, .5, .5, h), [0xff7a6a, 0xf0a0d0, 0xffc860, 0x8a5ad8, 0x4ac8b0][h % 5]); }
    for (const [x, y] of (MAPS[mapId]?.air?.bubbles || [])){ const bx = x + info.ox + .5, bz = y + info.oz + .5;
      glow.add(GEO.blob, M4(bx, .05, bz, .7, .08, .7), C(0x9fe8ff).multiplyScalar(1.4)); info.lights.push({ x:bx - info.ox, y:1, z:bz - info.oz, col:0x9fe8ff, k:.8 });
      for (let k = 0; k < 7; k++){ const b = new T.Sprite(MAT.bubble || (MAT.bubble = new T.SpriteMaterial({ map:poolTex(), color:0xcff4ff, transparent:true, opacity:.75, depthWrite:false, blending:T.AdditiveBlending })));
        b.userData = { noAO:1, x0:bx - info.ox, z0:bz - info.oz, ph:k / 7 }; b.scale.setScalar(.18 + (k % 3) * .06); root.add(b); BUBBLES.push(b); } } }
}
// hitos de las regiones (capítulos 4–9). Cada uno es una malla con nombre «lm_<mapa>_<hito>» para poder exportarla a GLB (port a Godot).
const LM_TILES = new Set(['penafria:14,7', 'carretera:8,8', 'carretera:22,5', 'bali:14,8']);
function regionLandmarks(mapId, info, put, root){
  const M = mats(), T0 = (x, z) => [x + info.ox, z + info.oz], out = [];
  const make = (name, fn) => { const k = new Kit(), m = new Kit(), g = new Kit(); fn(k, m, g); for (const [kit, mat] of [[k, M.kit], [m, M.metal], [g, M.glow]]){ const mesh = kit.mesh(mat); if (mesh){ mesh.name = `lm_${mapId}_${name}`; put(mesh, mat !== M.glow, true); if (mat === M.glow) mesh.userData.noAO = 1; } } };
  if (mapId === 'penafria'){
    make('torre_iglesia', (k, m, g) => { const [x, z] = T0(23, -2.5); k.box(x, 0, z, 2.2, 7, 2.2, 0xc8a878).box(x, 7, z, 2.5, .3, 2.5, 0xb89868).box(x, 7.3, z, 1.9, 1.8, 1.9, 0xc8a878);   // torre de piedra con campanario y nido de cigüeña
      for (const s of [-1, 1]) k.box(x + s * .5, 7.6, z + .96, .5, 1.1, .02, 0x2a2018); m.add(GEO.cone, M4(x, 9.6, z, 2.1, 1.4, 2.1, Math.PI / 4), 0x7a4a32).box(x, 10.3, z, .06, .9, .06, 0x2a2a2a).box(x, 10.9, z, .5, .06, .06, 0x2a2a2a);
      k.add(GEO.blob, M4(x, 10.35, z, 1.0, .3, 1.0), 0x6a5032); });
    make('andamio_pena', (k, m) => { const [x0, z] = T0(13, 2.05); for (let i = 0; i <= 5; i++) m.box(x0 + i, 0, z, .06, 3.2, .06, 0x9aa0a8).box(x0 + i, 0, z + .7, .06, 3.2, .06, 0x9aa0a8);   // andamio, tablones y hormigonera
      for (const y of [1.1, 2.2]) { k.box(x0 + 2.5, y, z + .35, 5.1, .06, .8, 0xb08a52); m.box(x0 + 2.5, y + .5, z + .7, 5.1, .04, .04, 0xe8c040); }
      const [mx, mz] = T0(11.6, 2.6); m.add(GEO.sph, M4(mx, .7, mz, .7, .8, .7, 0, 0, .5), 0xe8a020).cyl(mx, 0, mz, .3, .5, 0x3a3a3a); k.box(mx + .4, .2, mz, .1, .5, .1, 0x2a2a2a); });
    make('caldereta', (k, m, g) => { const [x, z] = T0(14.5, 7.5); m.add(GEO.dome, M4(x, .75, z, 1.0, -.6, 1.0), 0x2a2a2a).cyl(x, .72, z, .5, .06, 0x4a4a4a); for (let i = 0; i < 3; i++) m.box(x + Math.cos(i * 2.1) * .4, 0, z + Math.sin(i * 2.1) * .4, .05, .5, .05, 0x2a2a2a);
      g.add(GEO.blob, M4(x, .76, z, .44, .06, .44), C(0xc86a2a).multiplyScalar(1.2)); k.box(x, .05, z, .6, .1, .3, 0x5a3a20, .4).box(x, .05, z, .6, .1, .3, 0x5a3a20, -.4); g.add(GEO.cone, M4(x, .25, z, .3, .3, .3), C(0xff8a30).multiplyScalar(2));
      info.lights.push({ x:x - info.ox, y:.6, z:z - info.oz, col:0xff8a30, k:.8, lamp:1 }); });
  }
  if (mapId === 'carretera'){
    make('coche_averiado', (k, m, g) => { const [x, z] = T0(8.5, 8.5); k.box(x, .2, z, 1.6, .5, .85, 0xc8c0a8).box(x + .1, .7, z, .9, .4, .8, 0xb8b098).box(x - .55, .7, z, .3, .5, .82, 0xc8c0a8, 0, 0, .9);   // ranchera vieja con el capó abierto y triángulo
      m.box(x + .1, .72, z + .41, .8, .3, .02, 0x6a8aa0); for (const [a, b] of [[-.55, .44], [.55, .44], [-.55, -.44], [.55, -.44]]) m.cyl(x + a, 0, z + b, .18, .12, 0x1a1a1a, 'cyl8');
      k.box(x - .62, .72, z, .5, .04, .8, 0xc8c0a8, 0, 0, -1.0); g.add(GEO.blob, M4(x - .6, .7, z, .3, .15, .3), C(0xd8d8d8).multiplyScalar(.6)); k.add(GEO.cone, M4(x - 1.5, .2, z + .6, .3, .4, .05), 0xd82a2a); });
    make('gasolinera', (k, m, g) => { const [x, z] = T0(22.5, 5.6); k.box(x, 2.3, z, 5.4, .25, 2.0, 0xf0f0f0); m.box(x, 2.25, z + 1.0, 5.45, .2, .04, 0xe8402a);   // marquesina y surtidores
      for (const s of [-1, 1]) { m.box(x + s * 2.3, 0, z, .15, 2.3, .15, 0xd8d8d8); k.box(x + s * 1.1, 0, z, .45, 1.0, .35, 0xe8402a).box(x + s * 1.1, .7, z + .18, .3, .2, .02, 0x2a2a2a); }
      g.box(x, 2.2, z, 4.8, .02, 1.6, C(0xfff8e8).multiplyScalar(1.4)); info.lights.push({ x:x - info.ox, y:2, z:z - info.oz, col:0xfff0d8, k:.8 }); });
  }
  if (mapId === 'laguna'){
    make('buque_varado', (k, m) => { const [x, z] = T0(19.5, 2.6); k.box(x, -.2, z, 7.4, 1.5, 3.4, 0x5a6470).box(x, 1.3, z, 7.6, .12, 3.6, 0x4a525c).add(GEO.cone, M4(x + 4.3, .55, z, 2.2, 1.5, 3.4, 0, 0, -Math.PI / 2), 0x5a6470);   // casco gris varado y escorado entre la sal
      k.box(x - 1.6, 1.4, z, 1.6, 1.6, 1.8, 0x7a848e).box(x - 1.6, 3.0, z, 1.0, .6, 1.2, 0x6a747e); m.box(x - 1.6, 3.6, z, .08, 1.4, .08, 0x3a3a3a).cyl(x + 2.4, 1.4, z, .35, .4, 0x4a525c).box(x + 3.0, 1.6, z, 1.2, .14, .14, 0x3a3a3a);
      k.box(x, -.1, z + 1.72, 7.4, .3, .04, 0x8a3a2a); });
  }
  if (mapId === 'bali'){
    make('candi_bentar', () => {}); statueSprite(info, root, 22.5 + info.ox, 0, .3 + info.oz, 4.2, false, 'temple/gate', 1.08);
    make('pelinggih', (k, m) => { const [x, z] = T0(14.5, 8.5); k.box(x, 0, z, .9, .4, .9, 0x8a8478).box(x, .4, z, .7, .9, .7, 0x9a6a4a).box(x, 1.3, z, .8, .12, .8, 0x6a6458);   // santuario con tejado de paja, tela poleng y ofrenda
      k.add(GEO.cone, M4(x, 1.7, z, 1.1, .7, 1.1, Math.PI / 4), 0x9a7a4a); k.box(x, .4, z + .36, .74, .4, .02, 0xe8e8e8).box(x - .1, .4, z + .37, .1, .4, .01, 0x1a1a1a).box(x + .1, .4, z + .37, .1, .4, .01, 0x1a1a1a); k.box(x, 1.36, z + .3, .3, .06, .2, 0xe8c040); });
    make('warung', (k, m, g) => { const [x, z] = T0(27.5, 11.4); for (const [a, b] of [[-1, -.6], [1, -.6], [-1, .6], [1, .6]]) m.box(x + a, 0, z + b, .1, 1.9, .1, 0x6a4a2a);   // puesto con tejado de paja, mostrador y botellas
      k.add(GEO.cone, M4(x, 2.15, z, 3.0, .7, 2.2, Math.PI / 4), 0xa8864a); k.box(x, 0, z + .5, 2.0, .8, .4, 0x8a5a32).box(x, .8, z + .5, 2.1, .06, .5, 0xe8e0c8); for (let i = 0; i < 6; i++) g.box(x - .7 + i * .28, .86, z + .5, .08, .22, .08, C([0xe84a2a, 0x2ab0e8, 0xf0c040][i % 3]).multiplyScalar(.8)); });
    make('motos', (k, m) => { for (const [tx, tz, r] of [[8.4, 11.2, .3], [9.3, 11.3, .2], [24.4, 11.3, -.3], [3.6, 5.3, 1.6]]){ const [x, z] = T0(tx, tz);   // scooters aparcados
      k.box(x, .25, z, .9, .25, .3, [0xe84a6a, 0x2a8ad8, 0xf0f0f0, 0x3a3a3a][(tx | 0) % 4], r).box(x - .25 * Math.cos(r), .45, z + .25 * Math.sin(r), .3, .1, .26, 0x1a1a1a, r); m.cyl(x + .35 * Math.cos(r), 0, z - .35 * Math.sin(r), .14, .28, 0x1a1a1a).cyl(x - .35 * Math.cos(r), 0, z + .35 * Math.sin(r), .14, .28, 0x1a1a1a).box(x + .35 * Math.cos(r), .4, z - .35 * Math.sin(r), .04, .45, .04, 0x8a8a8a, r); } });
  }
  if (mapId === 'usera'){
    make('puerta_oriente', (k, m, g) => { const [x0, z] = T0(8.6, 6.4), x1 = x0 + 6.8, xc = (x0 + x1) / 2;   // arco chino rojo con tejado verde y dorado ante el jardín, de cara a la calle
      for (const x of [x0, x1]) { k.box(x, 0, z, .5, 4.0, .5, 0xc8282a); m.box(x, 0, z, .7, .35, .7, 0x3a3a3a); m.add(GEO.sph, M4(x, 5.0, z, .3, .3, .3), 0xe8c040); }
      k.box(xc, 3.5, z, 7.6, .5, .6, 0xc8282a).box(xc, 2.9, z, 7.0, .18, .4, 0xc8282a).box(xc, 4.0, z, 8.4, .25, 1.2, 0x2a8a5a).add(GEO.cone, M4(xc, 4.5, z, 8.6, .55, 1.0, 0, 0, 0), 0x2a8a5a);
      m.box(xc, 3.55, z + .31, 1.8, .38, .03, 0xe8c040); g.box(xc, 3.6, z + .33, 1.5, .24, .01, C(0xffd060).multiplyScalar(1.2)); });
  }
  if (mapId === 'faro'){
    make('faro_moncloa', (k, m, g) => { const [x, z] = T0(11.6, -1.5); m.box(x, 0, z, .9, 6.5, .9, 0x9aa4b0).box(x - .55, 0, z, .12, 6.5, .5, 0x6a7480).box(x + .55, 0, z, .12, 6.5, .5, 0x6a7480);   // torre metálica con mirador acristalado arriba
      m.cyl(x, 6.4, z, 1.5, .25, 0x8a94a0).cyl(x, 6.65, z, 1.4, .9, 0x2a3a4a).cyl(x, 7.55, z, 1.5, .2, 0x8a94a0); g.cyl(x, 6.75, z, 1.42, .7, C(0x9fd8ff).multiplyScalar(.9)); m.box(x, 7.75, z, .05, 1.0, .05, 0xd8d8d8); g.add(GEO.sph, M4(x, 8.8, z, .18, .18, .18), C(0xff3a2a).multiplyScalar(2)); });
  }
}
// mobiliario urbano por región: Bali (antorcha de bambú, bale-bale), costa (farola alba de paseo, banco encalado), Castilla (farol de hierro sobre poste de madera, poyo de piedra)
function streetLamp(reg, cx, cz, kit, metal, glow, info, root){
  if (!reg) return false;
  if (reg === 'bali'){ kit.cyl(cx, 0, cz, .07, 2.1, 0xc8a860, 'cyl6'); for (let k = 1; k < 4; k++) kit.cyl(cx, k * .55, cz, .085, .05, 0x8a6a3a, 'cyl6');
    kit.add(GEO.cone, M4(cx, 2.1, cz, .3, .25, .3, 0, Math.PI), 0x6a4a2a); flameMat(); const f = new T.Sprite(MAT.flame); f.position.set(cx - info.ox, 2.45, cz - info.oz); f.scale.set(.35, .5, 1); f.userData = { noAO:1, ph:cx * 2.1 + cz, s:.6 }; root.add(f); FLAMES.push(f);
    info.lights.push({ x:cx - info.ox, y:2.3, z:cz - info.oz, col:0xff9a40, k:.8, lamp:1 }); return true; }
  if (reg === 'medi'){ metal.cyl(cx, 0, cz, .1, .3, 0xf4f4f0).cyl(cx, .3, cz, .05, 2.4, 0xf4f4f0).box(cx, 2.65, cz, .7, .05, .05, 0xf4f4f0);
    for (const s of [-1, 1]) glow.add(GEO.sph, M4(cx + s * .35, 2.5, cz, .26, .26, .26), C(0xfff4dc).multiplyScalar(1.8));
    info.lights.push({ x:cx - info.ox, y:2.5, z:cz - info.oz, col:0xfff0d8, k:.9, lamp:1 }); return true; }
  if (reg === 'castile'){ kit.box(cx, 0, cz, .14, 2.3, .14, 0x5a3a22).box(cx + .25, 2.15, cz, .5, .08, .08, 0x5a3a22); metal.box(cx + .45, 1.75, cz, .22, .3, .22, 0x1a1a1a).add(GEO.cone, M4(cx + .45, 2.05, cz, .3, .16, .3, Math.PI / 4), 0x1a1a1a);
    glow.box(cx + .45, 1.78, cz, .16, .22, .16, C(0xffc070).multiplyScalar(2.2)); info.lights.push({ x:cx + .45 - info.ox, y:1.8, z:cz - info.oz, col:0xffb060, k:.9, lamp:1 }); return true; }
  return false;
}
function streetBench(reg, cx, cz, kit, metal){
  if (reg === 'bali'){ kit.box(cx, .35, cz, 1.0, .08, .8, 0x9a7442); for (const [a, b] of [[-.42, -.32], [.42, -.32], [-.42, .32], [.42, .32]]) kit.box(cx + a, 0, cz + b, .08, .35, .08, 0x6a4a2a); kit.box(cx, .43, cz, .9, .02, .7, 0xd8c8a0); return true; }
  if (reg === 'medi'){ kit.box(cx, 0, cz - .05, .95, .4, .4, 0xf4f0e8).box(cx, .4, cz - .22, .95, .3, .08, 0xf4f0e8).box(cx, .4, cz - .05, .9, .03, .36, 0x4a8ac8); return true; }
  if (reg === 'castile'){ kit.box(cx, 0, cz - .05, 1.0, .42, .42, 0xb89a70).box(cx, .42, cz - .05, 1.04, .06, .46, 0xa88a60); return true; }
  return false;
}
const FACADE_TINTS = [0xf2d2a4, 0xe89a72, 0xf4e4c8, 0xd87a5a, 0xf0c27c, 0xc8d4c4, 0xf6d8c4, 0xe8b8a0, 0xd8c8e8];

function buildDiorama(mapId, map, zone, P){
  const M = mats(), root = new T.Group(), interior = map.tiles.some(r => r.includes('W'));
  const { grid, ox, oz } = map.backdrop ? { grid:map.tiles, ox:0, oz:0 } : padGrid(map, interior, zone), GH = grid.length, GW = grid[0].length;
  const at = (x, y) => (grid[y] || '')[x];
  const theme = map.theme, accent = map.accent ?? 0xc8503a, park = theme === 'park' || theme === 'palace';
  const info = { root, pools:[], comps:[], lights:[], vents:[], grassTiles:[], water:[], ox, oz, W:map.tiles[0].length, H:map.tiles.length, interior, dispose:[] };
  const put = (o, shadow = true, recv = true) => { if (!o) return null; o.castShadow = shadow; o.receiveShadow = recv; o.position.x -= ox; o.position.z -= oz; root.add(o); return o; };
  const wx = x => x - ox + .5, wz = z => z - oz + .5;            // centro de la baldosa (coords de rejilla → mundo)
  const kit = new Kit(), glow = new Kit(), metal = new Kit(), glassK = new Kit(), rails = new Acc();
  const rand = rngOf(hash(mapId.length, mapId.charCodeAt(0), 11));

  // suelo
  const shiny = interior && theme !== 'interior';
  const gtex = paintGround(grid, theme, accent, P, interior), ground = new T.Mesh(new T.PlaneGeometry(GW, GH), new T.MeshStandardMaterial({ map:gtex, roughness:shiny ? .28 : .92, metalness:shiny ? .15 : 0, envMapIntensity:shiny ? 1.6 : 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(GW / 2, 0, GH / 2); put(ground, false, true);
  pbrFloors(at, GW, GH, mapId === 'cloacas' ? 'sewer' : map.floorTheme || theme, interior || !!map.floorTheme, put, COAST[zone] ? (x, z) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (at(x + i, z + j) === '~') return true; return false; } : null);
  if (!interior){ const far = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: park ? 0x3a6a2a : 0x4a4a50, roughness:1 })); far.rotation.x = -Math.PI / 2; far.position.set(GW / 2, -.02, GH / 2); put(far, false, true); }

  // ---- edificios (exterior) ----
  if (!interior){
    const style = zone === 'azca' ? 'modern' : 'city', reg = REGION[zone], fac = reg ? regionFac(reg) : facadeTex(style), facP = facadeTex('palace');
    const { comps } = components(grid, c => BLD.includes(c));
    const padAcc = { w:new Acc(), r:new Acc() };
    const themeH = { street:4.6, palace:4.6, park:3.0 }[theme] || 4.2;
    for (const cp of comps){
      const rows = cp.z1 - cp.z0 + 1, rr = rngOf(hash(cp.x0, cp.z0, 5));
      const bottom = cp.z1 >= oz + info.H - 1 && !cp.pad;
      const palaceB = zone === 'palacio' && !cp.pad && rows >= 3;
      const fore = !cp.pad && cp.cells.some(([x, z]) => z > oz && !BLD.includes(at(x, z - 1)) && at(x, z - 1) !== 'T' && at(x, z - 1) !== undefined);
      let Hh = cp.pad ? 4 + rr() * 3.5 : (bottom || fore) && !palaceB ? 2.3 : clamp(1.6 + rows * 1.2, 2.4, palaceB ? 4.8 : themeH);
      if (zone === 'azca' && cp.pad) Hh += 3;
      const tint = palaceB ? C(0xf6f0e6) : reg ? C(0xffffff).lerp(C(FACADE_TINTS[(rr() * FACADE_TINTS.length) | 0]), .12) : C(FACADE_TINTS[(rr() * FACADE_TINTS.length) | 0]);
      const acc = cp.pad ? padAcc : { w:new Acc(), r:new Acc() }, set = new Set(cp.cells.map(([x, z]) => x + ',' + z)), inC = (x, z) => set.has(x + ',' + z);
      const ck = new Kit(), crail = new Acc();
      for (const [x, z] of cp.cells){
        for (const [dx, dz, r, nrm] of SIDES){
          if (inC(x + dx, z + dz)) continue;
          wallFace(acc.w, x, z, dx, dz, r, nrm, 0, Hh, tint, reg ? { medi:9, bali:5, castile:4.5 }[reg] : 8, reg ? FH * 2 : FH * 4);   // ancho que cubre una copia de la fachada IA
          const [sx, sz] = sideOrigin(x, z, dx, dz), cx = sx + r[0] * .5, cz = sz + r[2] * .5, along = r[0] !== 0, nx = nrm[0], nz = nrm[2];
          const wdt = along ? 1.02 : .14, dpt = along ? .14 : 1.02;
          ck.box(cx + nx * .05, Hh - .16, cz + nz * .05, wdt, .16, dpt, tint.clone().multiplyScalar(.86));   // cornisa
          ck.box(cx + nx * .03, 0, cz + nz * .03, along ? 1.0 : .08, .32, along ? .08 : 1.0, 0x8a8274);                                   // zócalo
          if (cp.pad || dz !== 1 || reg === 'bali') continue;
          const ch = at(x, z);
          // balcones con barandilla de forja en plantas altas
          for (let f = 1; f * FH + 1 < Hh; f++){
            if (((x + f + cp.k) % 2) && !palaceB) continue;
            const y = f * FH + .02; ck.box(cx, y - .07, cz + .17, .72, .07, .34, 0xd8d0c0);
            const zf = cz + .34, a = [cx - .36, y, zf], b = [cx + .36, y, zf];
            crail.quad(a, b, [b[0], y + .36, zf], [a[0], y + .36, zf], [0, 0], [2.2, 0], [2.2, 1], [0, 1], C(0xffffff), [0, 0, 1]);
            crail.quad([cx - .36, y, cz], [cx - .36, y, zf], [cx - .36, y + .36, zf], [cx - .36, y + .36, cz], [0, 0], [1, 0], [1, 1], [0, 1], C(0xffffff), [-1, 0, 0]);
            crail.quad([cx + .36, y, zf], [cx + .36, y, cz], [cx + .36, y + .36, cz], [cx + .36, y + .36, zf], [0, 0], [1, 0], [1, 1], [0, 1], C(0xffffff), [1, 0, 0]);
            const fh = hash(x, f, 7);   // jardineras con geranios colgando de la barandilla
            if (fh % 3){ ck.box(cx, y + .26, zf + .05, .62, .12, .1, 0x8a4a2a); for (let q = 0; q < 4; q++) ck.box(cx - .24 + q * .16, y + .36, zf + .05, .12, .1, .12, [0xe8304a, 0xff6a8a, 0xf4f0e6, 0x4a9a3c][(fh >>> q) % 4]);
              if (fh % 5 === 0) ck.box(cx + .2, y + .06, zf + .07, .1, .24, .04, 0x3e8a34); }
          }
          if (palaceB){ ck.box(sx, 0, cz + .06, .22, Hh - .2, .14, 0xf4eee2); }   // pilastras
          // toldos en bajos comerciales
          if (!palaceB && ch === '#' && hash(x, z, 9) % 5 === 0){ const cols = [accent, 0xf4f0e6, 0x2a7a4a, 0xc8302a]; const c1 = cols[hash(x, z, 2) % 4];
            for (let s = 0; s < 5; s++) ck.box(cx - .4 + s * .2 + .1, FH - .12, cz + .25, .2, .05, .5, s % 2 ? 0xf6f2ea : c1, 0, .35); }
          if ('DGP'.includes(ch)) doorAt(x, z, ch);
        }
      }
      // tejado: campo de alturas a dos/cuatro aguas que fusiona baldosas vecinas
      const roofKind = zone === 'azca' || reg === 'medi' ? 'flat' : reg === 'bali' ? 'thatch' : (theme === 'palace' || palaceB) ? 'slate' : 'tile';
      const w = cp.x1 - cp.x0 + 2, h = cp.z1 - cp.z0 + 2, dist = new Float32Array(w * h).fill(1e9), q = [];
      const cornerIn = (cx, cz) => inC(cx - 1, cz - 1) && inC(cx, cz - 1) && inC(cx - 1, cz) && inC(cx, cz);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++){ if (!cornerIn(cp.x0 + i, cp.z0 + j)){ dist[j * w + i] = 0; q.push(i, j); } }
      for (let qi = 0; qi < q.length; qi += 2){ const i = q[qi], j = q[qi + 1], d = dist[j * w + i]; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue; if (dist[nj * w + ni] > d + 1){ dist[nj * w + ni] = d + 1; q.push(ni, nj); } } }
      const slope = roofKind === 'flat' ? 0 : roofKind === 'thatch' ? 1.0 : roofKind === 'slate' ? .55 : .62, cap = roofKind === 'slate' ? 1 : 2;
      const hy = (cx, cz) => Hh + Math.min(dist[(cz - cp.z0) * w + (cx - cp.x0)], cap) * slope;
      const rcol = roofKind === 'tile' ? C(0xffffff).lerp(C(0xffd8c0), rr() * .5) : C(0xffffff);
      for (const [x, z] of cp.cells){
        const A = [x, hy(x, z), z], B = [x + 1, hy(x + 1, z), z], Cc = [x + 1, hy(x + 1, z + 1), z + 1], D = [x, hy(x, z + 1), z + 1];
        const uv = p => [p[0] / 2, -p[2] / 2 - p[1] * .6];
        if ((x + z) % 2) { acc.r.tri(A, D, Cc, uv(A), uv(D), uv(Cc), rcol); acc.r.tri(A, Cc, B, uv(A), uv(Cc), uv(B), rcol); }
        else { acc.r.tri(A, D, B, uv(A), uv(D), uv(B), rcol); acc.r.tri(D, Cc, B, uv(D), uv(Cc), uv(B), rcol); }
        const hh = hash(x, z, 4);
        if (roofKind !== 'flat' && hh % 7 === 0){ const y = hy(x, z) ; ck.box(x + .5, y - .2, z + .5, .26, .8, .26, 0xb8a890); ck.box(x + .5, y + .55, z + .5, .34, .08, .34, 0x6a6258); }
        if (roofKind === 'flat' && hh % 5 === 0) ck.box(x + .5, Hh, z + .5, .6, .35, .5, 0xa8a8a4);
      }
      if (palaceB){ for (let x = cp.x0; x <= cp.x1; x++){ ck.box(x + .5, Hh + .5, cp.z1 + 1 - .12, 1, .1, .12, 0xf4eee2); for (let k = 0; k < 4; k++) ck.cyl(x + .125 + k * .25, Hh + .02, cp.z1 + 1 - .12, .045, .48, 0xeee8da, 'cyl6'); } }
      if (!cp.pad){
        const wm = new T.MeshStandardMaterial({ map:(palaceB ? facP : fac).map, emissiveMap:(palaceB ? facP : fac).emi, emissive:0xffffff, emissiveIntensity:0, vertexColors:true, roughness:.86, transparent:true, normalMap:nrmTex('plaster_warm'), normalScale:new T.Vector2(.45, .45) });
        const rm = new T.MeshStandardMaterial({ map:roofKind === 'thatch' ? aiTex('region/bali_thatch') : roofKind === 'flat' && reg ? null : roofTex(roofKind), color:roofKind === 'flat' && reg ? 0xf2ece0 : 0xffffff, vertexColors:true, roughness:.78, flatShading:true, transparent:true });
        const km = M.kit.clone(); km.transparent = true;
        const rmat = M.rail.clone(); rmat.transparent = true;
        const parts = [put(new T.Mesh(acc.w.geo(), wm)), put(new T.Mesh(acc.r.geo(), rm)), put(ck.mesh(km)), crail.p.length ? put(new T.Mesh(crail.geo(), rmat)) : null].filter(Boolean);
        parts.forEach(p => { if (p.material === rmat) p.customDepthMaterial = M.railDepth; });
        info.comps.push({ x0:cp.x0 - ox, x1:cp.x1 - ox + 1, z0:cp.z0 - oz, z1:cp.z1 - oz + 1, H:Hh, mats:[wm, rm, km, rmat], fade:1, win:fac.ai ? [] : [wm] });
      } else { for (const p of ck.parts) kit.parts.push(p); }
    }
    const padW = padAcc.w.geo(), padR = padAcc.r.geo();
    if (padW){ const wm = new T.MeshStandardMaterial({ map:fac.map, emissiveMap:fac.emi, emissive:0xffffff, emissiveIntensity:0, vertexColors:true, roughness:.86 }); put(new T.Mesh(padW, wm)); info.padWin = fac.ai ? null : wm; }
    if (padR) put(new T.Mesh(padR, new T.MeshStandardMaterial({ map:reg === 'bali' ? aiTex('region/bali_thatch') : roofTex(zone === 'azca' || reg === 'medi' ? 'flat' : 'tile'), vertexColors:true, roughness:.8, flatShading:true })));
  }

  // puertas con marco, escalón y rótulo
  function doorAt(x, z, ch){
    const cx = x + .5, fz = z + 1;
    kit.box(cx, 0, fz + .05, 1.0, 1.55, .1, 0xd8d0c0);                       // marco de piedra
    kit.box(cx, 0, fz + .14, 1.08, .08, .3, 0xa8a090);                       // escalón
    if (ch === 'D'){
      kit.box(cx - .2, .04, fz + .1, .38, 1.34, .06, 0x5a3420); kit.box(cx + .2, .04, fz + .1, .38, 1.34, .06, 0x5a3420);
      for (const s of [-1, 1]) for (const yy of [.25, .8]) kit.box(cx + s * .2, yy, fz + .14, .26, .4, .03, 0x6e4228);
      glow.box(cx, 1.42, fz + .11, .64, .08, .02, C(0xffc878).multiplyScalar(1.6));
      glow.box(cx + .62, 1.2, fz + .1, .1, .14, .08, C(0xffd090).multiplyScalar(3));
    } else if (ch === 'G'){
      const A = C(accent);
      kit.box(cx, .04, fz + .1, .8, 1.38, .05, 0x141826);
      glow.box(cx - .45, 0, fz + .12, .07, 1.55, .07, A.clone().multiplyScalar(3)); glow.box(cx + .45, 0, fz + .12, .07, 1.55, .07, A.clone().multiplyScalar(3));
      glow.box(cx, 1.52, fz + .12, .97, .07, .07, A.clone().multiplyScalar(3));
      const sign = new T.Mesh(new T.PlaneGeometry(1.5, .38), new T.MeshBasicMaterial({ map:textTex('GIMNASIO', css(accent), '#fff8e0'), toneMapped:false }));
      sign.position.set(cx, 1.92, fz + .16); put(sign, false, false); sign.material.color.setScalar(1.6);
      info.lights.push({ x:cx - ox, y:1.2, z:fz + .8 - oz, col:accent, k:.8 });
    } else if (ch === 'P'){
      kit.box(cx, .04, fz + .1, .8, 1.38, .05, 0x2a4a3a); glow.box(cx, .2, fz + .12, .7, 1.0, .02, C(0xc8f0e0).multiplyScalar(1.2));
      const gx = cx + .62, gy = 1.95, gz = fz + .45; metal.box(gx, gy - .02, fz + .2, .05, .05, .5, 0x2a2a2a);
      glow.box(gx, gy - .2, gz, .08, .44, .44, C(0x30ff7a).multiplyScalar(3.2)); glow.box(gx, gy - .06, gz, .08, .16, .16, C(0x30ff7a).multiplyScalar(3.2));
      glow.box(gx, gy - .2 + .14, gz, .085, .16, .44, C(0x30ff7a).multiplyScalar(3.2)); glow.box(gx, gy - .2 - .14 + .14, gz, .085, .44, .16, C(0x30ff7a).multiplyScalar(3.2));
      const sign = new T.Mesh(new T.PlaneGeometry(1.4, .34), new T.MeshBasicMaterial({ map:textTex('FARMACIA', '#1e6a44', '#e8fff0'), toneMapped:false }));
      sign.position.set(cx - .1, 1.78, fz + .16); sign.material.color.setScalar(1.4); put(sign, false, false);
      info.lights.push({ x:gx - ox, y:1.8, z:gz + .3 - oz, col:0x40ff90, k:.6 });
    }
  }

  // ---- interiores: muros recortados hacia la cámara ----
  if (interior){
    const it = theme === 'interior' ? 'interior' : theme, aiw = AIW.includes(WALL_OF[mapId] || mapId) ? WALL_OF[mapId] || mapId : null, tw = aiw ? { map:aiTex('walls/' + aiw), emi:null, lit:false } : theme === 'palace' ? { map:aiTex(mapId === 'templo_monos' ? 'temple/wall' : 'wall'), emi:null, lit:false } : mapId === 'cloacas' ? { map:aiTex('sewer/wall'), emi:null, lit:false } : iwallTex(it, accent), FULL = mapId.startsWith('battle') ? 3.6 : theme === 'palace' ? 4.2 : 2.4, LOW = .42;
    const open = c => c !== undefined && c !== 'W';
    const dead = (x, z) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (open(at(x + i, z + j))) return false; return true; };
    const hOf = (x, z) => { const c = at(x, z); if (c !== 'W') return 0; if (dead(x, z) && z > 0) return .12; const n = at(x, z - 1); return open(n) ? LOW : FULL; };
    const wacc = new Acc(), cap = new Kit(), capCol = { interior:0x3a2a1e, gym:0x14141e, station:0x1e2a28, palace:0x2a1214, liga:0x16122a }[it] || 0x2a2018;
    const tint = C(0xffffff);
    for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++){
      const h = hOf(x, z); if (!h) continue;
      for (const [dx, dz, r, nrm] of SIDES){ const hn = (x + dx < 0 || z + dz < 0 || x + dx >= GW || z + dz >= GH) ? 0 : hOf(x + dx, z + dz); if (hn >= h) continue; wallFace(wacc, x, z, dx, dz, r, nrm, hn, h, tint, theme === 'palace' || mapId === 'cloacas' || aiw ? FULL : 2, FULL); }
      cap.box(x + .5, h, z + .5, 1, .04, 1, h < .2 ? 0x0c0a08 : capCol);
    }
    const wm = new T.MeshStandardMaterial({ map:tw.map, emissiveMap:tw.emi, emissive:0xffffff, emissiveIntensity:tw.lit ? 2.2 : 0, vertexColors:true, roughness:.8, normalMap:nrmTex('wall_interior'), normalScale:new T.Vector2(.7, .7) });
    put(new T.Mesh(wacc.geo(), wm)); for (const p of cap.parts) kit.parts.push(p);
    // luces de techo en rejilla sobre el suelo
    // salas de gimnasio/liga/palacio: pilastras con apliques y estandartes del color del gimnasio en el muro del fondo
    if (theme !== 'interior' && theme !== 'station' && theme !== 'palace'){
      const banner = once('ban' + accent, () => tex(canvas(32, 64, (g) => { const A = css(accent);
        g.fillStyle = A; g.beginPath(); g.moveTo(2, 0); g.lineTo(30, 0); g.lineTo(30, 54); g.lineTo(16, 63); g.lineTo(2, 54); g.fill();
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(2, 0, 4, 56); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(24, 0, 3, 56);
        g.fillStyle = '#e2bd62'; g.fillRect(2, 4, 28, 2); g.fillRect(2, 46, 28, 2);
        g.beginPath(); g.moveTo(16, 14); g.lineTo(25, 25); g.lineTo(16, 38); g.lineTo(7, 25); g.fill();      // rombo del emblema
        g.fillStyle = A; g.beginPath(); g.moveTo(16, 19); g.lineTo(21, 25); g.lineTo(16, 32); g.lineTo(11, 25); g.fill();
        g.fillStyle = '#fff6d8'; g.fillRect(15, 23, 2, 4); }), { smooth:false }));
      const bmat = MAT['ban' + accent] || (MAT['ban' + accent] = new T.MeshStandardMaterial({ map:banner, transparent:true, alphaTest:.5, side:T.DoubleSide, roughness:.9, emissive:C(accent), emissiveIntensity:.18 }));
      for (let z = 0; z < GH - 1; z++) for (let x = 1; x < GW - 1; x++){
        if (hOf(x, z) !== FULL || !open(at(x, z + 1)) || hOf(x, z - 1) === 0 && z > 0) continue;
        const fz = z + 1, cx = x + .5;
        if (x % 3 === 0){
          kit.box(cx, 0, fz + .14, .46, FULL, .26, 0x1e2032).box(cx, 0, fz + .16, .54, .22, .32, 0x14141e).box(cx, FULL - .2, fz + .16, .56, .2, .32, 0x14141e);
          metal.box(cx, FULL - .26, fz + .3, .5, .05, .04, 0xc8a040).box(cx, .24, fz + .3, .5, .05, .04, 0xc8a040);
          metal.box(cx, 1.45, fz + .34, .1, .2, .14, 0xc8a040); glow.add(GEO.cone, M4(cx, 1.6, fz + .38, .16, .22, .16, 0, Math.PI), C(0xffd890).multiplyScalar(3));
          if (x % 6 === 0) info.lights.push({ x:cx - ox, y:1.7, z:fz + .7 - oz, col:0xffc890, k:.55 });
        } else if (x % 3 === 1 && open(at(x + 1, z + 1)) && hOf(x + 1, z) === FULL){
          const b = new T.Mesh(new T.PlaneGeometry(.7, 1.4), bmat); b.position.set(cx + .5, FULL - .95, fz + .04); put(b, true, false); b.userData.noAO = 1;
          metal.box(cx + .5, FULL - .22, fz + .06, .86, .04, .04, 0xc8a040);
        }
      }
    }
    dressRoom(info, at, GW, GH, theme, accent, FULL, hOf, open, kit, glow, metal, put, mapId);
    if (theme !== 'palace') for (let z = 1; z < GH - 1; z += 4) for (let x = 2; x < GW - 1; x += 5) if (open(at(x, z + 1)) && at(x, z + 1) !== 'D') info.lights.push({ x:x + .5, y:2.6, z:z + 1, col: theme === 'gym' ? mixHex(0xffffff, accent, .45).getHex() : theme === 'station' ? 0xc8ffe8 : theme === 'liga' ? 0xffd890 : 0xffd8a8, k:1 });
  }

  // ---- objetos por baldosa ----
  const trees = [], blades = [], flowers = [];
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++){
    const ch = at(x, z), cx = x + .5, cz = z + .5, rr = rngOf(hash(x, z, 1));
    switch (ch){
      case 'T': { const big = park ? 1 : 1.25, s = (.85 + rr() * .4) * big; trees.push([cx + (rr() - .5) * .3, cz + (rr() - .5) * .3, s, rr()]); break; }
      case '"': info.grassTiles.push([x, z]); break;
      case ',': if (rr() < .5) blades.push([cx + (rr() - .5), cz + (rr() - .5), .22 + rr() * .12, 3]); break;
      case '*': for (let i = 0; i < 7; i++) flowers.push([cx + (rr() - .5) * .9, cz + (rr() - .5) * .9, rr()]); break;
      case 'L': {
        if (streetLamp(REGION[zone], cx, cz, kit, metal, glow, info, root)) break;
        const iron = 0x1e2a24; metal.cyl(cx, 0, cz, .17, .28, iron).cyl(cx, .28, cz, .1, .25, iron).cyl(cx, .5, cz, .055, 1.95, iron).cyl(cx, 1.6, cz, .09, .08, 0x8a7a3a).cyl(cx, 2.42, cz, .12, .06, iron);
        metal.add(GEO.cone, M4(cx, 2.95, cz, .5, .22, .5, Math.PI / 4), iron); metal.box(cx, 2.45, cz, .3, .06, .3, iron, Math.PI / 4);
        glow.add(GEO.cone, M4(cx, 2.68, cz, .34, .42, .34, Math.PI / 4, Math.PI), C(0xffd890).multiplyScalar(2.6));
        info.lights.push({ x:cx - ox, y:2.55, z:cz - oz, col:0xffc070, k:1, lamp:1 }); break; }
      case 'B':
        if (theme === 'palace' && interior) break;   // columnas, braseros y estatuas: throneRoom()
        if (interior && PROPS_N[mapId]){   // r4 arte: atrezo pintado (IA) propio de la sala en lugar del pedestal genérico
          const n = hash(x, z, 5) % PROPS_N[mapId]; statueSprite(info, root, cx, 0, cz + .1, 1.9, hash(x, z, 8) % 2 === 0, `props/${PROPS_SET[mapId] || mapId}_${n}`, 1); break; }
        if (interior && theme !== 'interior'){   // pedestal de mármol oscuro con filo de latón, franja del color del gimnasio y adorno
          kit.box(cx, 0, cz, .9, .12, .9, 0x14141e).box(cx, .12, cz, .8, .4, .8, 0x2a2c40).box(cx, .52, cz, .9, .08, .9, 0x1a1a26);
          metal.box(cx, .5, cz, .94, .03, .94, 0xc8a040).box(cx, .11, cz, .92, .02, .92, 0xc8a040);
          glow.box(cx, .3, cz + .405, .6, .05, .01, C(accent).multiplyScalar(2.2)).box(cx + .405, .3, cz, .01, .05, .6, C(accent).multiplyScalar(2.2));
          if ((x + z) % 2) metal.add(GEO.sph, M4(cx, .82, cz, .34, .34, .34), 0xc8a040).cyl(cx, .62, cz, .08, .08, 0x8a6a20);
          else kit.add(GEO.blob, M4(cx, .9, cz, .5, .6, .5, x), 0x3e7a30).cyl(cx, .62, cz, .2, .14, 0x5a3a24);
        }
        else if (LM_TILES.has(mapId + ':' + (x - ox) + ',' + (z - oz))) {}   // la baldosa la viste un hito de la región
        else if (streetBench(REGION[zone], cx, cz, kit, metal)) {}
        else { const wood = 0x9a6438, iron = 0x24242a; kit.box(cx, .38, cz - .05, .9, .05, .34, wood).box(cx, .52, cz - .24, .9, .26, .05, wood); metal.box(cx - .38, 0, cz - .05, .05, .4, .3, iron).box(cx + .38, 0, cz - .05, .05, .4, .3, iron); }
        break;
      case 'S':
        if (interior && theme === 'palace'){ kit.box(cx, 0, cz, .5, .9, .36, 0x4a2418).box(cx, .9, cz + .02, .62, .06, .48, 0x5a2a1a, 0, -.35).box(cx, .95, cz + .04, .5, .02, .38, 0xf0e6cc, 0, -.35); metal.box(cx, .02, cz, .58, .06, .42, GOLD); }
        else if (interior){ metal.box(cx - .3, 0, cz, .04, 1.1, .04, 0x3a3a3a).box(cx + .3, 0, cz, .04, 1.1, .04, 0x3a3a3a); kit.box(cx, .55, cz, .9, .62, .05, 0xf4f0e6).box(cx, .55, cz + .02, .94, .66, .03, 0x4a4a4a); glow.box(cx - .1, .75, cz + .035, .5, .03, .01, C(0x3a6ad8).multiplyScalar(.8)).box(cx, .65, cz + .035, .6, .03, .01, C(0x3a6ad8).multiplyScalar(.8)); }
        else { metal.box(cx, 0, cz, .08, 1.3, .08, 0x3a3a3e); kit.box(cx, 1.0, cz + .05, 1.0, .5, .06, 0x2a4a8a).box(cx, 1.04, cz + .085, .92, .42, .01, 0xe8e4d8); for (let k = 0; k < 3; k++) kit.box(cx - .05, 1.12 + k * .1, cz + .095, .6 - k * .12, .035, .01, 0x2a4a8a); }
        break;
      case 'C': {
        if (mapId === 'trastero'){   // trastero: pilas de cajas de cartón con cinta, alguna maleta y un ventilador viejo
          let y = 0; for (let k = 0, n = 1 + (rr() * 3 | 0); k < n; k++){ const w = .62 + rr() * .3, h = .3 + rr() * .25, d = .55 + rr() * .3, c = [0xb08a5a, 0xc49a62, 0x9a7448][(rr() * 3) | 0];
            kit.box(cx + (rr() - .5) * .15, y, cz + (rr() - .5) * .15, w, h, d, c, (rr() - .5) * .4).box(cx, y + h - .01, cz, .1, .02, d + .01, 0xd8cfa8); y += h; }
          if (rr() < .25) kit.box(cx + .2, y, cz, .5, .32, .14, 0x2a3a6a); break; }
        if (propC(mapId, kit, metal, glow, cx, cz, rr)) break;
        if (interior && PROPS_N[mapId] && mapId !== 'casino'){ const n = hash(x, z, 5) % PROPS_N[mapId]; statueSprite(info, root, cx, 0, cz + .1, 1.9, hash(x, z, 8) % 2 === 0, `props/${PROPS_SET[mapId] || mapId}_${n}`, 1); break; }   // r4 arte
        const wood = theme === 'interior' ? 0x8a5a32 : theme === 'liga' ? 0x3a2a5a : theme === 'palace' ? 0x6a1a20 : 0x4a4e66;
        kit.box(cx, 0, cz, 1.0, .62, .9, wood).box(cx, .62, cz, 1.04, .06, .96, mixHex(wood, 0xffffff, .25));
        if (rr() < .35) kit.box(cx + (rr() - .5) * .4, .68, cz, .22, .14, .18, [0xe8e4d8, 0xc8402a, 0x3a6ad8][(rr() * 3) | 0]);
        break; }
      case 'f': {
        const iron = interior ? 0x8a8a96 : park ? 0xe8e4dc : 0x1e2a24, mk = interior ? metal : park ? kit : metal;
        const fh = park ? .7 : .9;
        mk.box(cx, 0, cz, .08, fh, .08, iron);
        const isF = c => c === 'f' || c === 'M';
        if (isF(at(x + 1, z))){ mk.box(cx + .5, fh * .4, cz, 1, .05, .05, iron).box(cx + .5, fh * .85, cz, 1, .05, .05, iron); if (!park) for (let k = 1; k < 5; k++) mk.box(cx + k * .2, 0, cz, .025, fh * .85, .025, iron); }
        if (isF(at(x, z + 1))){ mk.box(cx, fh * .4, cz + .5, .05, .05, 1, iron).box(cx, fh * .85, cz + .5, .05, .05, 1, iron); }
        if (!park) mk.cyl(cx, fh, cz, .05, .1, 0xc8a040);
        break; }
      case 'M': {   // boca de Metro: rombo rojo con franja azul sobre poste; en la costa, embarcadero con barca
        if (COAST[zone]){ if (at(x - 1, z) === 'M') break;   // un solo barco por embarcadero
          for (let k = 0; k < 4; k++) kit.box(cx + .5, .12, cz + .3 + k * .5, 2.0, .06, .42, 0x8a6a42); metal.cyl(cx - .4, 0, cz + 1.9, .06, .5, 0x4a3a2a).cyl(cx + 1.4, 0, cz + 1.9, .06, .5, 0x4a3a2a);
          const bali = zone === 'bali', hull = bali ? 0xf0f0e8 : 0x2a5aa8, by = .05;   // jukung balinés con balancines o llaut mediterráneo con vela
          kit.box(cx + .5, by, cz + 2.9, 1.0, .3, 2.4, hull).box(cx + .5, by + .3, cz + 2.9, .86, .05, 2.2, bali ? 0xd84a2a : 0xf4f0e6).add(GEO.cone, M4(cx + .5, by + .15, cz + 4.25, .5, .4, .5, 0, Math.PI / 2), hull);
          if (bali){ for (const s of [-1, 1]) kit.box(cx + .5 + s * 1.1, by, cz + 2.9, .12, .1, 2.2, 0x6a4a2a).box(cx + .5 + s * .55, by + .2, cz + 2.4, 1.1, .05, .06, 0x6a4a2a).box(cx + .5 + s * .55, by + .2, cz + 3.4, 1.1, .05, .06, 0x6a4a2a); }
          else { metal.box(cx + .5, by + .3, cz + 2.7, .05, 1.8, .05, 0xd8d0c0); kit.add(GEO.cone, M4(cx + .5, by + 1.25, cz + 2.95, .05, 1.5, .9, Math.PI / 2), 0xf8f4ea); }
          break; }
        const sx = at(x - 1, z) === 'f' ? cx - 1 : cx - .45; metal.box(sx, 0, cz - .3, .07, 2.1, .07, 0x2a2a30);
        kit.box(sx, 2.2, cz - .3, .62, .62, .06, 0xd8282a, 0, 0, Math.PI / 4); glow.box(sx, 2.43, cz - .26, .7, .14, .02, C(0x2a5ad8).multiplyScalar(1.4)); glow.box(sx, 2.2, cz - .26, .5, .5, .01, C(0xff3a2a).multiplyScalar(.9), 0, 0, Math.PI / 4);
        info.lights.push({ x:sx - ox, y:1.6, z:cz - oz, col:0xff6050, k:.5 }); break; }
      case '~': info.water.push([x, z]); break;
      case '=': if (rr() < .02) info.vents.push([cx - ox, cz - oz]); break;
    }
  }
  // agua con bordillo de piedra
  if (info.water.length){
    const wacc = new Acc(), set = new Set(info.water.map(([x, z]) => x + ',' + z));
    for (const [x, z] of info.water){ wacc.quad([x, .04, z + 1], [x + 1, .04, z + 1], [x + 1, .04, z], [x, .04, z], [x / 3, -(z + 1) / 3], [(x + 1) / 3, -(z + 1) / 3], [(x + 1) / 3, -z / 3], [x / 3, -z / 3], C(0xffffff), [0, 1, 0]);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!set.has((x + dx) + ',' + (z + dz))) kit.box(x + .5 + dx * .47, 0, z + .5 + dz * .47, dz ? 1.06 : .14, .16, dx ? 1.06 : .14, mapId === 'cloacas' ? 0x4a4a3e : 0xd8d0bc); }
    const wn = waterNormal(); wn.repeat.set(1, 1);
    const wmat = new T.MeshStandardMaterial({ color:STYLE[mapId]?.water ?? 0x1c5058, roughness:.04, metalness:.25, normalMap:wn, normalScale:new T.Vector2(.9, .9), transparent:true, opacity:.86, envMapIntensity:2.2 });
    if (mapId === 'cloacas'){ wmat.color.set(0x1c3a1a); wmat.opacity = .92; }
    else waterLook(wmat);
    const w = put(new T.Mesh(wacc.geo(), wmat), false, true); w.userData.noAO = 1; info.waterMat = wmat;
  }
  // árboles instanciados (tronco + 3 masas de copa)
  if (trees.length){
    const palm = STYLE[mapId]?.palms, NF = palm ? 7 : 3;
    const NC = palm ? NF : 6;   // bucle r1: 6 masas redondeadas por copa (antes 3 icosaedros planos)
    const tr = new T.InstancedMesh(GEO.cyl6, M.trunk, trees.length), fo = new T.InstancedMesh(palm ? GEO.blob : GEO.sph, M.foliage, trees.length * NC);
    const greens = park ? [0x3f8a34, 0x4e9a3a, 0x357a2e, 0x5aa040, 0x6a9a3a] : [0x4a8a3a, 0x5a9a42, 0x3e7a30];
    trees.forEach(([x, z, s, r], i) => {
      if (palm){ const h = 2.6 * s; tr.setMatrixAt(i, M4(x, h / 2, z, .13 * s, h, .13 * s, 0, 0, (r - .5) * .2));   // palmera: tronco fino y hojas largas caídas en estrella
        for (let k = 0; k < NF; k++){ const a = k / NF * Math.PI * 2 + r * 3; fo.setMatrixAt(i * NF + k, M4(x + Math.cos(a) * .55 * s, h - .1 * s, z + Math.sin(a) * .55 * s, 1.3 * s, .14 * s, .34 * s, -a, 0, -.45));
          fo.setColorAt(i * NF + k, C([0x3e8a34, 0x4e9a3a, 0x5aa040][k % 3])); } return; }
      tr.setMatrixAt(i, M4(x, .7 * s, z, .2 * s, 1.4 * s, .2 * s));
      for (let k = 0; k < NC; k++){ const a = r * 6 + k * 1.26, rad = k ? (.36 + (k % 2) * .12) * s : 0, sz = (k ? .78 + (k % 3) * .1 : 1.3) * s;
        fo.setMatrixAt(i * NC + k, M4(x + Math.cos(a) * rad, (1.7 + (k ? (k % 3 - 1) * .22 : .32)) * s, z + Math.sin(a) * rad * .8, sz, sz * .86, sz, a));
        const c = C(greens[(hash(i, k, 8) % greens.length)]); if (mapId === 'retiro' && hash(i, k, 2) % 5 === 0) c.lerp(C(0xd89a30), .6); fo.setColorAt(i * NC + k, c); }
    });
    put(tr); put(fo);
  }
  // hierba alta mecida por el viento (y apartada por el jugador) + flores
  const per = PRESET().grass;
  for (const [x, z] of info.grassTiles){ const rr = rngOf(hash(x, z, 6)); for (let i = 0; i < per; i++) blades.push([x + rr(), z + rr(), .34 + rr() * .3, 0]); }
  if (blades.length) put(grassMesh(blades, STYLE[mapId]?.wheat ? [0xd8b048, 0xc8a038, 0xe8c860, 0xb89030] : STYLE[mapId]?.salt ? [0xf4eef0, 0xe8d8e0, 0xffffff, 0xf0c8d8] : null), false, true).userData.noAO = 1;
  if (flowers.length){ const fl = new T.InstancedMesh(GEO.blob, MAT.kitFlower || (MAT.kitFlower = new T.MeshStandardMaterial({ roughness:.6, emissive:0x222222 })), flowers.length); const cols = [0xf04a6a, 0xf6c445, 0xffffff, 0xb46af0, 0xff8a3a];
    flowers.forEach(([x, z, r], i) => { fl.setMatrixAt(i, M4(x, .14 + r * .08, z, .14, .1, .14)); fl.setColorAt(i, C(cols[(r * 5) | 0])); }); put(fl, false, true); }

  landmarks(mapId, zone, info, kit, glow, metal, glassK, root, put);
  mapExtras(mapId, info, at, GW, GH, kit, glow, metal, root);
  regionLandmarks(mapId, info, put, root);
  if (info.pools.length){   // charcos de luz cálida bajo braseros y antorchas: un solo plano aditivo por mapa
    const pa = new Acc(); for (const [x, z, r, col] of info.pools) pa.quad([x - r, .03, z + r], [x + r, .03, z + r], [x + r, .03, z - r], [x - r, .03, z - r], [0, 0], [1, 0], [1, 1], [0, 1], C(col), [0, 1, 0]);
    const pm = put(new T.Mesh(pa.geo(), new T.MeshBasicMaterial({ map:poolTex(), vertexColors:true, transparent:true, blending:T.AdditiveBlending, depthWrite:false, toneMapped:false })), false, false); pm.userData.noAO = 1; pm.renderOrder = 2; }

  put(kit.mesh(M.kit)); put(metal.mesh(M.metal)); const g = put(glow.mesh(M.glow), false, false); if (g) g.userData.noAO = 1;
  const gl = put(glassK.mesh(M.glass), false, true); if (gl) gl.userData.noAO = 1;
  dressMap(info, mapId);
  return info;
}

function grassMesh(blades, pal){
  // hoja: triángulo afilado de 5 vértices; normales hacia arriba para iluminarse como el suelo
  const g = new T.BufferGeometry(), w = .06;
  g.setAttribute('position', new T.Float32BufferAttribute([-w, 0, 0, w, 0, 0, w * .6, .5, 0, -w, 0, 0, w * .6, .5, 0, -w * .6, .5, 0, -w * .6, .5, 0, w * .6, .5, 0, 0, 1, 0], 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(new Array(27).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('color', new T.Float32BufferAttribute([.6, .7, .55, .6, .7, .55, .95, 1, .9, .6, .7, .55, .95, 1, .9, .95, 1, .9, .95, 1, .9, .95, 1, .9, 1.25, 1.3, 1.05], 3));
  const mat = MAT.grass || (MAT.grass = (() => { const m = new T.MeshLambertMaterial({ vertexColors:true, side:T.DoubleSide, emissive:0x1a3010 });
    m.onBeforeCompile = s => { s.uniforms.uTime = U.time; s.uniforms.uPlayer = U.player;
      s.vertexShader = 'uniform float uTime; uniform vec3 uPlayer;\n' + s.vertexShader.replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
        vec3 ip = instanceMatrix[3].xyz;
        #else
        vec3 ip = vec3(0.);
        #endif
        float hh = position.y * position.y;
        vec2 wv = vec2(sin(uTime*1.9 + ip.x*1.7 + ip.z*1.1) * .13 + sin(uTime*3.3 + ip.x*4.1) * .04, cos(uTime*1.4 + ip.z*1.3) * .05);
        vec2 d = ip.xz - uPlayer.xz; float pd = length(d); vec2 push = pd < .85 ? normalize(d + 1e-4) * (.85 - pd) * .9 : vec2(0.);
        mvPosition.xz += (wv + push) * hh; mvPosition.y -= length(push) * position.y * .35;
        mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`); };
    return m; })());
  const im = new T.InstancedMesh(g, mat, blades.length), greens = pal || [0x5aa848, 0x4a9a3c, 0x6ab850, 0x3e8a34];
  blades.forEach(([x, z, h, k], i) => { im.setMatrixAt(i, M4(x, 0, z, 1 + (i % 3) * .3, h, 1, (i * 2.399) % 6.28)); im.setColorAt(i, C(greens[i % 4]).multiplyScalar(k === 3 ? 1.15 : 1)); });
  im.frustumCulled = false; return im;
}

// ---------------- hitos de cada zona (modelados en código, originales) ----------------
// modelos interpretativos y originales de hitos madrileños (sin marcas)
function pool(info, root, x, z, w, d){
  const m = new T.Mesh(new T.PlaneGeometry(w, d), info.waterMat || (info.waterMat = new T.MeshStandardMaterial({ color:0x1c5058, roughness:.04, metalness:.25, normalMap:waterNormal(), transparent:true, opacity:.88, envMapIntensity:2.2 })));
  m.rotation.x = -Math.PI / 2; m.position.set(x - info.ox, .06, z - info.oz); m.receiveShadow = true; m.userData.noAO = 1; root.add(m);
}
function cibeles(kit, metal, glow, info, root, x, z){      // fuente monumental: pilón, roca, carro de dos leones y diosa sentada
  const st = 0xe8e2d2, br = 0x6a8a6a;
  kit.cyl(x, 0, z, 3.6, .25, 0xd8d0bc, 'cyl8').cyl(x, .25, z, 3.3, .1, 0xc8c0ac, 'cyl8');
  pool(info, root, x, z, 5.6, 5.6);
  kit.cyl(x, 0, z, 1.3, 1.1, st, 'cyl6').box(x, 1.1, z, 1.6, .5, 2.2, st);                   // roca y carro
  for (const s of [-1, 1]) kit.cyl(x + s * .85, 1.0, z + .5, .32, .1, 0xd8d0bc).add(GEO.torus, M4(x + s * .85, 1.32, z + .2, .55, .55, .9, Math.PI / 2), 0xc8c0a8);
  for (const s of [-.4, .4]){ const lx = x + s, lz = z + 1.6;                                   // leones
    kit.box(lx, 1.1, lz, .34, .4, .8, br).box(lx, 1.4, lz + .38, .38, .42, .34, br).box(lx, 1.1, lz + .55, .3, .3, .12, br); }
  kit.box(x, 1.6, z - .2, .5, .7, .5, br).box(x, 2.3, z - .2, .34, .6, .32, br).add(GEO.sph, M4(x, 3.0, z - .2, .26, .3, .26), br);   // diosa
  metal.cyl(x, 3.15, z - .2, .16, .16, 0xc8a040).box(x + .32, 2.2, z - .1, .06, 1.1, .06, br);
  for (let k = 0; k < 10; k++){ const a = k / 10 * Math.PI * 2; glow.box(x + Math.cos(a) * 2.6, .3, z + Math.sin(a) * 2.6, .1, .7, .1, C(0xc8f0ff).multiplyScalar(.9)); }   // chorros
  info.lights.push({ x:x - info.ox, y:1.5, z:z + 3 - info.oz, col:0xc8e0ff, k:.7 });
}
function alcala(kit, metal, info, x, z){                  // gran puerta de piedra: tres arcos, dos vanos, ático con frontón
  const st = 0xe6dcc6, gr = 0xb8ae98, W = 11, H = 5.2, D = 1.4;
  const piers = [-5.5, -3.6, -1.6, 1.6, 3.6, 5.5];
  for (let i = 0; i < piers.length - 1; i++){ const a = piers[i], b = piers[i + 1], mid = (a + b) / 2, wd = b - a;
    kit.box(x + a + (i ? 0 : .35), 0, z, .7, H, D, st);
    if (i === 2){ kit.box(x + mid, 3.4, z, wd - .1, H - 3.4, D, st); kit.add(GEO.torus, M4(x + mid, 3.3, z + D / 2 + .01, wd - .7, wd - .7, 2), gr); }
    else if (i === 1 || i === 3){ kit.box(x + mid, 2.9, z, wd - .1, H - 2.9, D, st); kit.add(GEO.torus, M4(x + mid, 2.8, z + D / 2 + .01, wd - .6, wd - .6, 2), gr); }
    else kit.box(x + mid, 2.4, z, wd - .1, H - 2.4, D, st); }
  kit.box(x + 5.15, 0, z, .7, H, D, st);
  for (const c of [-4.6, -2.6, 2.6, 4.6]) kit.cyl(x + c, .3, z + D / 2 + .12, .16, H - .6, 0xf0e8d6, 'cyl8');
  kit.box(x, H, z, W + .4, .35, D + .3, gr).box(x, H + .35, z, 4.6, 1.3, D, st).add(GEO.cone, M4(x, H + 1.9, z, 3.4, .55, 1.0, Math.PI / 4, 0, 0), st);
  metal.box(x, H + .5, z + D / 2 + .01, 2.6, .9, .04, 0x9a8a5a);
  for (const s of [-1, 1]) kit.box(x + s * 2.6, H + .35, z, .5, 1.6, .5, st).add(GEO.sph, M4(x + s * 2.6, H + 2.2, z, .5, .5, .5), gr);
}
function debod(kit, glow, info, root, x, z){              // templo antiguo sobre plataforma, dos pórticos y estanque delante
  const st = 0xe0cfa8, dk = 0xb8a47a;
  kit.box(x, 0, z, 7, .4, 4.4, 0xd8ccb0).box(x, .4, z - .6, 3.2, 2.4, 2.4, st).box(x, 2.8, z - .6, 3.5, .3, 2.7, dk).box(x - 1.0, .4, z + .65, .3, 2.0, .3, st).box(x + 1.0, .4, z + .65, .3, 2.0, .3, st);
  kit.box(x, .4, z + .62, 1.4, 1.5, .02, 0x3a2e20);
  for (const dz of [4.2, 7.4]){ for (const s of [-1, 1]) kit.box(x + s * .75, 0, z + dz, .5, 2.4, .6, st); kit.box(x, 2.4, z + dz, 2.3, .4, .7, dk); }
  pool(info, root, x, z + 5.8, 2.4, 1.6);
  glow.box(x, 1.4, z + .64, .6, .9, .01, C(0xffc070).multiplyScalar(1.4));
  info.lights.push({ x:x - info.ox, y:1.2, z:z + 2 - info.oz, col:0xffb060, k:.7 });
}
function stadium(kit, metal, glow, glassK, info, x, z){   // gran estadio: graderío ovalado, torres de acceso en esquina y anillo de cubierta
  const w = 9.5, d = 7, h = 6.5, ring = 0xd8d8d4;
  for (let k = 0; k < 28; k++){ const a = k / 28 * Math.PI * 2, px = x + Math.cos(a) * w / 2, pz = z + Math.sin(a) * d / 2;
    kit.box(px, 0, pz, 1.1, h, 1.1, k % 2 ? 0xc8c4bc : 0xb8b4ac, -a); glow.box(px + Math.cos(a) * .56, h * .55, pz + Math.sin(a) * .56, .5, .12, .5, C(0xfff0d0).multiplyScalar(1.6), -a); }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.cyl(x + sx * w * .42, 0, z + sz * d * .42, .9, h + 1.2, 0xa8a49c, 'cyl8');
  for (const ry of [0, Math.PI]) metal.add(GEO.torus, M4(x, h + .4, z, w + 1, d + 1, 4, ry, Math.PI / 2), ring);
  glassK.box(x, h + .2, z, w * .9, .15, d * .85, 0xc0d8e8);
  for (const sx of [-1, 1]){ metal.box(x + sx * w * .36, h + .4, z - d * .36, .2, 2.6, .2, 0x8a8a8a); glow.box(x + sx * w * .36, h + 3, z - d * .36, .9, .5, .2, C(0xffffff).multiplyScalar(3)); }
  info.lights.push({ x:x - info.ox, y:h + 2, z:z - info.oz + 2, col:0xffffff, k:.6 });
}
function landmarks(mapId, zone, info, kit, glow, metal, glassK, root, put){
  const W = info.W, ox = info.ox, oz = info.oz, cxm = ox + W / 2;
  const win = (k, x, y, z, w, h, d, c) => glow.box(x, y, z, w, h, d, C(c).multiplyScalar(k));
  if (zone === 'castellana') cibeles(kit, metal, glow, info, root, cxm + 7, oz - 5);
  if (zone === 'salamanca') alcala(kit, metal, info, cxm + 6.5, oz - 5);
  if (zone === 'moncloa') debod(kit, glow, info, root, cxm + 7, oz - 10);
  if (zone === 'azca') stadium(kit, metal, glow, glassK, info, cxm + 20, oz - 8);
  switch (zone){
    case 'azca': {   // cuatro rascacielos con remates distintos
      const xs = [-9, -3, 3, 9], hs = [30, 34, 28, 32];
      xs.forEach((f, i) => { const x = cxm + f, z = oz - 5 - (i % 2) * 3, h = hs[i], w = 3.2 + (i % 2) * .6;
        glassK.box(x, 0, z, w, h, w, [0x6a8ab0, 0x8aa0b8, 0x5a7898, 0x9ab0c8][i]);
        kit.box(x, 0, z, w * 1.02, .4, w * 1.02, 0x3a4250);
        for (let y = 2; y < h; y += 1.6) win(1.3, x, y, z + w / 2 + .01, w * .9, .08, .02, 0xd8e8ff);
        if (i === 0){ kit.box(x - w / 2 + .3, h, z, .6, 4, .6, 0xc8c8c8).box(x + w / 2 - .3, h, z, .6, 4, .6, 0xc8c8c8).box(x, h + 3.6, z, w, .5, .6, 0xc8c8c8); }
        if (i === 1){ metal.add(GEO.cone, M4(x, h + 1.5, z, w * .6, 3, w * .6), 0x9aa0a8); win(3, x, h + 3.2, z, .2, .2, .2, 0xff4040); }
        if (i === 2){ kit.box(x, h, z, w * .8, 1.2, w * .8, 0x5a6070); }
        if (i === 3){ win(2, x, h + .1, z, w * .9, .25, w * .9, 0x9ad0ff); }
      }); break; }
    case 'castellana': case 'tetuan': {   // torre de telecomunicaciones a lo lejos + torres del norte en la Castellana
      const x = cxm + (zone === 'tetuan' ? 14 : -10), z = oz - 13;
      kit.cyl(x, 0, z, .9, 26, 0xc8c4bc).cyl(x, 26, z, 2.2, 1.4, 0xd8d4cc).cyl(x, 27.4, z, 1.6, .8, 0xa8a49c).cyl(x, 28.2, z, .2, 6, 0xe8e4dc);
      win(2.4, x, 26.6, z + 2.21, 2.6, .25, .02, 0xffe0a0); win(4, x, 34.2, z, .25, .25, .25, 0xff3030);
      if (zone === 'castellana') [0, 1, 2, 3].forEach(i => glassK.box(cxm - 6 + i * 4, 0, oz - 40, 2.4, 22 + i * 2, 2.4, 0x7a90b0));
      break; }
    case 'retiro': { // Palacio de Cristal con su estanque
      const x = cxm + 2, z = oz - 8;
      kit.box(x, 0, z, 9, .4, 5.5, 0xd8d0bc);
      glassK.box(x, .4, z, 8, 3.2, 4.6, 0xbfe0f0);
      glassK.add(GEO.vault, M4(x, 3.6, z, 8, 2.4, 4.6, 0, 0, Math.PI / 2), 0xc8e8f8);
      glassK.add(GEO.dome, M4(x, 4.6, z, 3.2, 3.6, 3.2), 0xd0f0ff);
      for (let i = -4; i <= 4; i++) metal.box(x + i, .4, z + 2.32, .06, 3.2, .06, 0xe8e8e0);
      metal.box(x, 3.55, z + 2.32, 8, .08, .08, 0xe8e8e0);
      kit.box(x, 0, z + 2.9, 3, .6, 1.4, 0xe8dcc4).box(x, .6, z + 2.6, 2.4, .4, .8, 0xe8dcc4);
      for (let k = 0; k < 6; k++) kit.cyl(x - 3.4 + k * 1.36, .4, z + 2.55, .14, 3.2, 0xeee6d4, 'cyl6');
      const pond = new T.Mesh(new T.CircleGeometry(4.5, 24), info.waterMat || new T.MeshStandardMaterial({ color:0x2a6a84, roughness:.06, normalMap:waterNormal(), transparent:true, opacity:.9 }));
      pond.rotation.x = -Math.PI / 2; pond.scale.set(1.6, .7, 1); pond.position.set(x - ox, .05, z + 5.2 - oz); root.add(pond); pond.receiveShadow = true; pond.userData.noAO = 1;
      info.lights.push({ x:x - ox, y:2, z:z + 3 - oz, col:0xfff0c8, k:.8 });
      for (let k = 0; k < 18; k++){ const a = k / 18 * Math.PI * 2; kit.box(x + Math.cos(a) * 7.3, 0, z + 5.2 + Math.sin(a) * 3.3, .7, .14, .5, 0xd8d0bc, -a); }
      break; }
    case 'palacio': { // cúpula catedralicia y torres al fondo de los jardines
      const x = cxm, z = oz - 9;
      kit.box(x, 0, z, 14, 6, 6, 0xe8e0d0).box(x, 6, z, 14, .4, 6.4, 0xd8d0c0);
      kit.cyl(x, 6.4, z, 3, 3, 0xeee6d6, 'cyl8'); metal.add(GEO.dome, M4(x, 9.4, z, 6.4, 5, 6.4), 0x5a6a7a); kit.cyl(x, 11.6, z, .5, 1.4, 0xeee6d6).add(GEO.cone, M4(x, 13.4, z, .8, 1.2, .8), 0x5a6a7a);
      for (const s of [-1, 1]){ kit.box(x + s * 6, 6, z + 1, 2, 5, 2, 0xeee6d6); metal.add(GEO.cone, M4(x + s * 6, 12, z + 1, 2.2, 2.2, 2.2, Math.PI / 4), 0x5a6a7a); }
      for (let i = -6; i <= 6; i++) win(1.4, x + i, 2.5, z + 3.01, .3, 1, .02, 0xffb060);
      break; }
    case 'sol': {    // reloj en torreta, placa del Kilómetro Cero y neón de bodega en azotea (sin marcas)
      const x = cxm - 6, z = oz + 1.2;
      kit.box(x, 4.6, z, 2.4, 2.6, 2, 0xeee2c8); metal.add(GEO.cone, M4(x, 8, z, 2.6, .9, 2.2, Math.PI / 4), 0x3a4048);
      kit.cyl(x, 7.2, z, .5, .1, 0xeee2c8); glow.add(GEO.cyl8, M4(x, 6.1, z + 1.02, 1.3, .02, 1.3, 0, Math.PI / 2), C(0xfff6e0).multiplyScalar(2.2));
      metal.box(x, 6.1, z + 1.04, .05, .5, .02, 0x202020).box(x + .12, 6.1, z + 1.04, .3, .05, .02, 0x202020);
      const nx = cxm + 7, nz = oz - 1.5;
      metal.box(nx - 2, 4.6, nz, .1, 3.6, .1, 0x2a2a2a).box(nx + 2, 4.6, nz, .1, 3.6, .1, 0x2a2a2a).box(nx, 6.2, nz, 4.2, .1, .1, 0x2a2a2a);
      const neon = (x0, y0, w, h) => glow.box(nx + x0, 4.6 + y0, nz + .1, w, h, .06, C(0xff3a2a).multiplyScalar(3.4));
      neon(-1.1, .4, .5, 1.6); neon(-1.1, 2.0, .24, .6); neon(-.6, 1.1, .5, .08);           // botella
      neon(.9, 1.6, .9, .1); neon(.9, .9, .1, .7); neon(.9, .5, .6, .08); neon(.55, 1.2, .1, .5); neon(1.25, 1.2, .1, .5); // copa
      neon(0, 3.0, 3.8, .1);
      const sign = new T.Mesh(new T.PlaneGeometry(3.4, .7), new T.MeshBasicMaterial({ map:textTex('VINOS', 'rgba(0,0,0,0)', '#ffd040', 160, 32), transparent:true, toneMapped:false }));
      sign.material.color.setScalar(2.4); sign.position.set(nx - ox, 4.6 + 3.5, nz + .12 - oz); root.add(sign);
      info.lights.push({ x:nx - ox, y:6, z:nz + 1.5 - oz, col:0xff5030, k:1.2 });
      // Kilómetro Cero: placa semicircular en el suelo de la plaza
      const kz = oz + 11 + .5, kx = ox + 15.5, plate = new T.Mesh(new T.CircleGeometry(.55, 20, 0, Math.PI), new T.MeshStandardMaterial({ map:textTex('KM 0', '#d8ccb0', '#5a4a2a', 64, 32), roughness:.4, metalness:.3 }));
      plate.rotation.x = -Math.PI / 2; plate.position.set(kx - ox, .015, kz - oz + .25); root.add(plate); plate.receiveShadow = true;
      break; }
    case 'moncloa': { // faro-mirador
      const x = cxm - 10, z = oz - 7.5;
      kit.cyl(x, 0, z, .8, 30, 0x9a9a98).cyl(x, 30, z, 2.6, 1.6, 0x6a7888).cyl(x, 31.6, z, 1.8, .6, 0x8a8a88);
      win(1.8, x, 30.6, z + 2.62, 3.2, .5, .02, 0xd8ecff); win(4, x, 32.4, z, .3, .3, .3, 0xff3030); break; }
    case 'salamanca': case 'lavapies': { // edificio con cúpula en esquina
      const x = cxm + (zone === 'salamanca' ? -7 : 9), z = oz - 3.5;
      kit.cyl(x, 0, z, 2, 7.5, 0xf0e2c8, 'cyl8'); metal.add(GEO.dome, M4(x, 7.5, z, 4.2, 3.6, 4.2), 0x3a4a5a); kit.cyl(x, 9.2, z, .25, 1.4, 0xd4af37);
      for (let k = 0; k < 8; k++){ const a = k / 8 * Math.PI * 2; win(1.2, x + Math.cos(a) * 2.01, 4.5, z + Math.sin(a) * 2.01, .3, .9, .3, 0xffc070); }
      break; }
    case 'gym_julian': case 'chamberi_battle': {  // andén fantasma: bóveda de azulejo y arcos
      const W2 = info.W;
      for (let i = 0; i <= 4; i++){ kit.add(GEO.torus, M4(.5 + i * (W2 - 1) / 4, 2.4, .6, 2.4, 2.4, 2.4), 0xd8d0c0); }
      kit.add(GEO.vault, M4(W2 / 2, 2.4, .5, W2, 1.2, 1.4, 0, 0, Math.PI / 2), 0xece6d8);
      for (let i = 0; i < 4; i++){ const x = 2.5 + i * (W2 - 4) / 3; kit.box(x, 1.0, 1.02, 1.6, .9, .04, 0x2a5a4a); glow.box(x, 1.05, 1.05, 1.4, .76, .01, C([0xe8a040, 0x40a0e8, 0xe84060, 0x60c060][i]).multiplyScalar(.9)); }
      break; }
  }
}

// ---------------- partículas ambientales ----------------
class Particles {
  constructor(n, additive){
    this.n = n; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.s = new Float32Array(n); this.a = new Float32Array(n); this.st = [];
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('color', new T.BufferAttribute(this.c, 3)); g.setAttribute('size', new T.BufferAttribute(this.s, 1)); g.setAttribute('alpha', new T.BufferAttribute(this.a, 1));
    this.mat = new T.ShaderMaterial({ uniforms:{ uScale:{ value:1 } }, transparent:true, depthWrite:false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
      vertexShader:`attribute float size; attribute float alpha; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader:`varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .12, d) * vA; if (a < .01) discard; gl_FragColor = vec4(vC, a);
        #include <colorspace_fragment>
        }`, vertexColors:true });
    this.obj = new T.Points(g, this.mat); this.obj.frustumCulled = false; this.obj.userData.noAO = 1; this.kinds = [];
  }
  reset(kinds, count){ this.kinds = kinds; this.active = Math.min(this.n, count); for (let i = 0; i < this.n; i++){ this.st[i] = null; this.a[i] = 0; } }
}
const PK = {   // tipo: [aditiva, color, tamaño, generar, actualizar]
  dust:     { add:1, col:0xffe8b8, size:.07 },
  leaves:   { add:0, col:0xd89a30, size:.12 },
  fireflies:{ add:1, col:0xd8ff70, size:.16 },
  steam:    { add:0, col:0xe8ecf0, size:1.1 },
  embers:   { add:1, col:0xff7a30, size:.09 },
  sparkle:  { add:1, col:0xffe090, size:.08 },
};
function spawn(kind, cx, cz, rr, vents){
  const o = { k:kind, x:cx + (rr() - .5) * 22, y:.2 + rr() * 4, z:cz + (rr() - .5) * 18, vx:0, vy:0, vz:0, life:0, max:4 + rr() * 6, ph:rr() * 6.28 };
  if (kind === 'leaves'){ o.y = 3 + rr() * 4; o.vy = -.35 - rr() * .3; o.vx = .3 + rr() * .3; o.col = C([0xd89a30, 0xc8602a, 0x9aa040, 0xe8c040][(rr() * 4) | 0]); }
  if (kind === 'fireflies'){ o.y = .3 + rr() * 1.6; o.col = C(0xd8ff70); }
  if (kind === 'steam'){ const v = vents.length ? vents[(rr() * vents.length) | 0] : [cx + (rr() - .5) * 16, cz + (rr() - .5) * 10]; o.x = v[0] + (rr() - .5) * .4; o.z = v[1] + (rr() - .5) * .4; o.y = .05; o.vy = .45 + rr() * .3; o.max = 2.5 + rr() * 1.5; }
  if (kind === 'embers'){ o.y = rr() * 2; o.vy = .3 + rr() * .4; }
  if (kind === 'sparkle' || kind === 'dust'){ o.vy = (rr() - .5) * .08; o.vx = (rr() - .5) * .1; }
  return o;
}

// ---------------- estado global ----------------
let renderer, canvasEl, scene, camera, composer, passes = {}, sun, hemi, fxLight, lampPool = [], parts = [], skyMesh, skyMat, pmrem, envRT;
let presetKey = 'alto', enabled = false, mode = 'world', WS = null, cur = null, curId = null, battle = null, mood = MOODS.day;
const cache = new Map(), sprites = new Map(), sheetTex = new WeakMap();
const camT = new T.Vector3(), camP = new T.Vector3(), clock = new T.Clock();
const perf = { frames:0, ms:0, render:0, last:0 };
const PRESET = () => PRESETS[presetKey] || PRESETS.alto;

function makeSky(){
  skyMat = new T.ShaderMaterial({ side:T.BackSide, depthWrite:false, fog:false,
    uniforms:{ top:{ value:C(0) }, hor:{ value:C(0) }, bot:{ value:C(0) }, sunDir:{ value:new T.Vector3(0, 1, 0) }, sunCol:{ value:C(0) }, uTime:U.time },
    vertexShader:'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader:`uniform vec3 top, hor, bot, sunDir, sunCol; uniform float uTime; varying vec3 vD;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec3 d = normalize(vD); float h = d.y;
        vec3 c = h > 0. ? mix(hor, top, pow(clamp(h, 0., 1.), .55)) : mix(hor, bot, pow(clamp(-h, 0., 1.), .4));
        float s = max(dot(d, normalize(sunDir)), 0.); c += sunCol * (pow(s, 400.) * 6. + pow(s, 12.) * .35);
        if (h > .02){ vec2 uv = d.xz / (h + .15) * 1.6 + vec2(uTime * .01, 0.); float cl = n2(uv) * .6 + n2(uv * 2.3) * .3 + n2(uv * 5.1) * .1; cl = smoothstep(.55, .85, cl) * smoothstep(.02, .25, h);
          c = mix(c, mix(hor, vec3(1.), .55) + sunCol * .15, cl * .6); }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  skyMesh = new T.Mesh(new T.SphereGeometry(500, 24, 12), skyMat); skyMesh.renderOrder = -10; skyMesh.frustumCulled = false; skyMesh.userData.noAO = 1;
  return skyMesh;
}

function setMood(m){
  mood = m;
  skyMat.uniforms.top.value.set(m.top); skyMat.uniforms.hor.value.set(m.hor); skyMat.uniforms.bot.value.set(m.bot); skyMat.uniforms.sunCol.value.set(m.sun);
  const el = m.el * Math.PI / 180, az = m.az * Math.PI / 180;
  sun.userData.dir = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  skyMat.uniforms.sunDir.value.copy(sun.userData.dir);
  sun.color.set(m.sun); sun.intensity = m.si; hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2];
  scene.fog.color.set(m.fog); scene.fog.near = m.fogR[0]; scene.fog.far = m.fogR[1];
  scene.background = C(m.fog);
  renderer.toneMappingExposure = m.exp;
  // entorno IBL a partir del propio cielo
  if (envRT) envRT.dispose();
  const es = new T.Scene(); const sm = skyMesh.clone(); sm.material = skyMat; es.add(sm);
  envRT = pmrem.fromScene(es, 0, .1, 600); scene.environment = envRT.texture; scene.environmentIntensity = m.env;
  if (passes.grade){ const u = passes.grade.uniforms; u.sat.value = m.sat; u.gain.value.set(...m.gain); u.lift.value.set(...m.lift); u.vig.value = m.vig; m.el > 8 ? u.sh.value.set(1.1, .97, .84) : u.sh.value.set(.88, .93, 1.14); }
  RIM.value.set(m.rim);
  if (passes.bloom && mode !== 'battle') passes.bloom.strength = (m.lamps >= 1.3 ? .7 : .5) * PRESET().bloom;   // más halo de noche e interiores
}

// ---------------- post-proceso ----------------
const GradeShader = { uniforms:{ tDiffuse:{ value:null }, sat:{ value:1.1 }, gain:{ value:new T.Vector3(1, 1, 1) }, lift:{ value:new T.Vector3() }, vig:{ value:.3 }, sh:{ value:new T.Vector3(1.1, .97, .84) } },
  vertexShader:'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader:`uniform sampler2D tDiffuse; uniform float sat, vig; uniform vec3 gain, lift, sh; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat); c = c * gain + lift * (1. - c);
      c = mix(c, c * sh, 1. - smoothstep(.04, .42, l));   // bucle r4: las sombras toman el color de la luz del mundo (ámbar de día, azul de noche), nunca gris
      vec2 q = (vUv - .5) * vec2(1., .9); c *= mix(1. - vig, 1., smoothstep(.78, .22, length(q))); gl_FragColor = vec4(c, 1.); }` };
const TiltShader = { uniforms:{ tDiffuse:{ value:null }, dir:{ value:new T.Vector2(1, 0) }, res:{ value:new T.Vector2(1, 1) }, focus:{ value:.45 }, band:{ value:.1 }, amount:{ value:2.4 } },
  vertexShader:GradeShader.vertexShader,
  fragmentShader:`uniform sampler2D tDiffuse; uniform vec2 dir, res; uniform float focus, band, amount; varying vec2 vUv;
    void main(){ float d = vUv.y - focus; float k = smoothstep(band, band + .32, abs(d)) * amount * (d > 0. ? 1. : .75); vec2 st = dir / res * k;
      vec4 s = texture2D(tDiffuse, vUv) * .2270;
      s += (texture2D(tDiffuse, vUv + st * 1.3846) + texture2D(tDiffuse, vUv - st * 1.3846)) * .3162;
      s += (texture2D(tDiffuse, vUv + st * 3.2308) + texture2D(tDiffuse, vUv - st * 3.2308)) * .0703; gl_FragColor = s; }` };

function buildPipeline(){
  const P = PRESET(), w = canvasEl.clientWidth || 640, h = canvasEl.clientHeight || 480;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, P.pr));
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = P.shadow > 0; renderer.shadowMap.type = P.soft ? T.PCFSoftShadowMap : T.PCFShadowMap;
  sun.castShadow = P.shadow > 0; sun.shadow.mapSize.set(P.shadow || 512, P.shadow || 512); if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; }
  // pool de luces puntuales: número fijo por preset (evita recompilar shaders)
  lampPool.forEach(l => scene.remove(l)); lampPool = [];
  for (let i = 0; i < P.lights; i++){ const l = new T.PointLight(0xffc070, 0, 8, 2); scene.add(l); lampPool.push(l); }
  scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); });
  if (composer){ composer.passes.forEach(p => p.dispose?.()); composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); composer = null; }
  passes = {};
  if (P.bloom || P.dof || P.ao || P.fxaa){
    const rt = new T.WebGLRenderTarget(w, h, { type:T.HalfFloatType, samples:P.msaa });
    composer = new EffectComposer(renderer, rt); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    composer.addPass(new RenderPass(scene, camera));
    if (P.ao){ const ao = new GTAOPass(scene, camera, w, h); ao.updateGtaoMaterial({ radius:.7, distanceExponent:1.4, thickness:1.2, scale:1, samples:12 }); ao.updatePdMaterial({ samples:12, radius:6 }); ao.blendIntensity = .85;
      const ov = ao.overrideVisibility.bind(ao); ao.overrideVisibility = () => { ov(); scene.traverse(o => { if (o.userData.noAO) o.visible = false; }); };
      composer.addPass(ao); passes.ao = ao; }
    if (P.bloom){ passes.bloom = new UnrealBloomPass(new T.Vector2(w, h), .5 * P.bloom, .45, .92); composer.addPass(passes.bloom); }
    if (P.dof){ for (const d of [[1, 0], [0, 1]]){ const t = new ShaderPass(TiltShader); t.uniforms.dir.value.set(...d); t.uniforms.amount.value = 1.7 * P.dof; composer.addPass(t); (passes.tilt = passes.tilt || []).push(t); } }
    composer.addPass(new OutputPass());
    passes.grade = new ShaderPass(GradeShader); composer.addPass(passes.grade);
    if (P.fxaa){ passes.fxaa = new ShaderPass(FXAAShader); composer.addPass(passes.fxaa); }
  }
  resize();
  if (mood) setMood(mood);
}
// vista adaptable (game.js VW×VH): en vertical se conserva el encuadre horizontal del 4:3 y crece el vertical
const stageCY = () => typeof VW === 'number' && VW / VH > 1.5 ? 168 : 144;
const SW = () => typeof VW === 'number' ? VW : 384, SH = () => typeof VH === 'number' ? VH : 288;
const fitFov = f => 2 * Math.atan(Math.tan(f * Math.PI / 360) * SH() / 288) * 180 / Math.PI;
// pantalla alta + sala pequeña: en vez de abrir tanto el plano que la sala flota en negro, se acerca hasta que la sala llena el alto
// y la cámara sigue al jugador en horizontal (VIEW.zk < 1 estrecha el ancho visible en camTarget)
function roomFov(f){ const full = fitFov(f); VIEW.zk = 1;
  // bucle r7 (F7): en móvil vertical el ancho 4:3 se conservaba y el mundo quedaba pequeño con mucho cielo/vacío arriba y abajo;
  // ahora se acerca (zk < 1 estrecha el ancho visible y camTarget sigue al jugador en horizontal) hasta llenar la pantalla
  if (mode === 'world' && !cur?.interior && SH() > SW() * 1.15){ const zk = clamp(SW() / SH() * 1.25, .62, 1);
    VIEW.zk = zk; return 2 * Math.atan(Math.tan(full * Math.PI / 360) * zk) * 180 / Math.PI; }
  if (mode !== 'world' || !cur?.interior) return full;
  const need = cur.H * Math.sin(VIEW.pitch) + 2.6 * Math.cos(VIEW.pitch) + 1.2, fit = 2 * Math.atan(need / (2 * VIEW.dist)) * 180 / Math.PI;
  const fov = Math.max(f, Math.min(full, fit)); VIEW.zk = Math.tan(fov * Math.PI / 360) / Math.tan(full * Math.PI / 360); return fov; }
function setFov(f){ camera.fov = roomFov(f); camera.updateProjectionMatrix();
  parts.forEach(p => p.mat.uniforms.uScale.value = (canvasEl.parentElement.clientHeight || 480) * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360))); }
function resize(){
  const host = canvasEl.parentElement, w = host.clientWidth || 640, h = host.clientHeight || 480;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer){ composer.setSize(w, h); const pr = renderer.getPixelRatio();
    (passes.tilt || []).forEach(t => t.uniforms.res.value.set(w * pr, h * pr));
    if (passes.fxaa) passes.fxaa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr)); }
  setFov(mode === 'battle' ? FOV : VIEW.fov);
}

// ---------------- sprites de Phaser → billboards ----------------
const RIM = { value:C(0xffffff) };
function sheetTexture(img){
  let t = sheetTex.get(img); if (t) return t;
  t = new T.CanvasTexture(img); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false;
  // fila de los pies: última fila opaca del primer fotograma
  let feet = 4; try { const sz = img.sz || 48, d = img.getContext('2d').getImageData(0, 0, sz, sz).data; for (let y = sz - 1; y >= 0; y--){ let hit = false; for (let x = 0; x < sz; x++) if (d[(y * sz + x) * 4 + 3] > 60){ hit = true; break; } if (hit){ feet = sz - 1 - y; break; } } } catch {}
  t.userData.feet = feet; sheetTex.set(img, t); return t;
}
function spriteMesh(spr){
  const img = spr.texture ? spr.texture.getSourceImage() : spr, t = sheetTexture(img);
  const geo = new T.PlaneGeometry(1, 1); geo.translate(0, .5, 0);
  const mat = new T.MeshLambertMaterial({ map:t, alphaTest:.5, side:T.DoubleSide, emissive:0xffffff, emissiveMap:t, emissiveIntensity:.32 });
  mat.onBeforeCompile = s => { s.uniforms.uRim = RIM; s.uniforms.uTexel = { value:new T.Vector2(1 / img.width, 1 / img.height) };
    s.fragmentShader = 'uniform vec3 uRim; uniform vec2 uTexel;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimA = texture2D(map, vMapUv + vec2(0., uTexel.y)).a + texture2D(map, vMapUv + vec2(-uTexel.x, uTexel.y)).a * .5;
      totalEmissiveRadiance += uRim * (1. - clamp(rimA, 0., 1.)) * .22;`); };
  const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = false; m.userData.noAO = 1;
  m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking:T.RGBADepthPacking, map:t, alphaTest:.5 });
  const blob = new T.Mesh(new T.PlaneGeometry(1, .55), MAT.blob); blob.rotation.x = -Math.PI / 2; blob.userData.noAO = 1;
  scene.add(m); scene.add(blob);
  return { m, blob, t, img, key:'' };
}
function syncSprites(){
  const list = WS && WS.sys && WS.children ? WS.children.list : [];
  const live = new Set();
  for (const spr of list){
    if (spr.type !== 'Sprite' || !spr.texture || !String(spr.texture.key).startsWith('hum_') || !spr.active) continue;
    live.add(spr);
    let s = sprites.get(spr); if (!s || s.img !== spr.texture.getSourceImage()){ if (s) dropSprite(spr, s); s = spriteMesh(spr); sprites.set(spr, s); }
    const f = spr.frame, iw = s.img.width, ih = s.img.height, key = f.name + '|' + spr.flipX;
    if (key !== s.key){ s.key = key; const uv = s.m.geometry.attributes.uv; let u0 = f.cutX / iw, u1 = (f.cutX + f.cutWidth) / iw; const v1 = 1 - f.cutY / ih, v0 = 1 - (f.cutY + f.cutHeight) / ih;
      if (spr.flipX) [u0, u1] = [u1, u0]; uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); uv.needsUpdate = true;
      s.m.scale.set(f.cutWidth / TILE * SPR * spr.scaleX, f.cutHeight / TILE * SPR_Y * spr.scaleY, 1); }
    const X = spr.x / TILE, Z = (spr.y - 28) / TILE + .5, feet = s.t.userData.feet / TILE * SPR_Y * spr.scaleY;
    const fy = cur?.floorY?.(X, Z) || 0; s.m.position.set(X, fy - feet, Z); s.m.visible = mode === 'world' && spr.visible && spr.alpha > .05;
    s.m.material.opacity = spr.alpha;
    s.blob.position.set(X, fy + .022, Z); s.blob.visible = s.m.visible; s.blob.scale.setScalar(SPR * 1.15);
    if (spr === WS.player) U.player.value.set(X, 0, Z);
  }
  for (const [spr, s] of sprites) if (!live.has(spr)) dropSprite(spr, s);
  syncFollower();
}
// el grupo camina en fila detrás del jugador siguiendo su rastro (solo en 2.5D)
let follow = []; const trail = [];
function setUV(m, img, col, row, flip){ const z = img.sz || 32, iw = img.width, ih = img.height, uv = m.geometry.attributes.uv;
  let u0 = col * z / iw, u1 = (col + 1) * z / iw; const v1 = 1 - row * z / ih, v0 = 1 - (row + 1) * z / ih; if (flip) [u0, u1] = [u1, u0];
  uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); uv.needsUpdate = true; }
function followers(){
  const G = window.__ML?.G; if (!G) return [];
  let team = []; try { team = typeof activeTeam === 'function' ? activeTeam().slice(1) : []; } catch {}
  if (!team.length){ const lead = G.party?.find(m => m.hp > 0); if (lead) team = [{ kind:'mon', sp:lead.sp }]; }
  return team.filter(m => m.hp === undefined || m.hp > 0).slice(0, 3).map(m => {
    try { if (m.kind === 'mon') return { key:'m' + m.sp, sh:sheetFor(m.sp), mon:1, sc:SPECIES[m.sp]?.scale || 1 };
      const sh = (typeof AIART !== 'undefined' && AIART.hum(m.id)) || humanSheet(m.id); return { key:'h' + m.id, sh, mon:0, sc:1 }; } catch { return null; } }).filter(Boolean);
}
function pointBack(p, dist){
  let back = dist, prev = { x:p.x, z:p.z }, q = prev;
  for (let i = trail.length - 1; i >= 0 && back > 0; i--){ const d = Math.hypot(trail[i].x - prev.x, trail[i].z - prev.z); if (d >= back){ const k = back / d; return { x:prev.x + (trail[i].x - prev.x) * k, z:prev.z + (trail[i].z - prev.z) * k }; } back -= d; prev = trail[i]; q = prev; }
  return q;
}
const FAN = [[-1.35, .9], [1.35, .9], [-.7, .15]];   // el último (la criatura) va pegado al líder
function syncFollower(){
  const p = U.player.value, list = mode === 'world' && WS?.player && cur ? followers() : [];
  if (!list.length){ follow.forEach(f => { f.m.visible = f.blob.visible = false; }); trail.length = 0; return; }
  const last = trail[trail.length - 1];
  if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 2.5){ trail.length = 0; trail.push({ x:p.x, z:p.z + list.length + .2 }, { x:p.x, z:p.z }); }   // BUG (4 miembros): la semilla quedaba a 3,2 > 2,5 del líder y el rastro se reiniciaba CADA fotograma: el grupo siempre en columna vertical; ahora acaba en el propio líder
  else if (Math.hypot(p.x - last.x, p.z - last.z) > .05) trail.push({ x:p.x, z:p.z }); if (trail.length > 160) trail.shift();
  while (follow.length > list.length){ dropSprite(null, follow.pop()); }
  const t = U.time.value;
  list.forEach((it, i) => {
    let f = follow[i]; if (!f || f.key !== it.key){ if (f) dropSprite(null, f); f = follow[i] = spriteMesh(it.sh); f.key = it.key; }
    let q = pointBack(p, 1.05 * (i + 1)), ahead = i ? pointBack(p, 1.05 * i) : p, dx = ahead.x - q.x, dz = ahead.z - q.z;
    if (VIEW.fan){ const o = FAN[i] || [0, i], tx = p.x + o[0], tz = p.z + o[1];   // en la sala del trono el grupo avanza en abanico tras el líder
      q = f.px === undefined || Math.hypot(f.px - tx, f.pz - tz) > 2.2 ? { x:tx, z:tz } : { x:lerp(f.px, tx, .12), z:lerp(f.pz, tz, .12) }; dx = 0; dz = (q.z - (f.pz ?? q.z)) * 50; }
    const moving = Math.hypot(q.x - (f.px ?? q.x), q.z - (f.pz ?? q.z)) > .002; f.px = q.x; f.pz = q.z;
    if (Math.abs(dx) > Math.abs(dz) + .05) f.view = [2, (dx > 0) !== !!it.sh.right]; else if (Math.abs(dz) > .05) f.view = [dz > 0 ? 0 : 1, false]; f.view ??= [VIEW.fan ? 1 : 0, false];
    const ai = (it.sh.sz || 32) > 32, fr = moving ? 2 + ((t * 8 + i * 2) | 0) % 4 : (t * 2.4 | 0) % 2;
    setUV(f.m, it.sh, it.mon && ai ? (fr % 2) : fr, f.view[0], f.view[1]);
    const H = it.mon ? (ai ? 1.25 : 1.05) * it.sc : (it.sh.sz || 48) / TILE * SPR_Y * 48 / (it.sh.sz || 48) * (it.sh.wscale || 1), hop = moving && it.mon ? Math.abs(Math.sin(t * 12)) * .08 : 0;
    f.m.scale.set(H, H, 1); const fy = cur?.floorY?.(q.x, q.z) || 0; f.m.position.set(q.x, fy + hop - f.t.userData.feet / (it.sh.sz || 32) * H, q.z); f.m.visible = true;
    f.blob.position.set(q.x, fy + .022, q.z); f.blob.scale.setScalar(Math.min(1.2, H * .7)); f.blob.visible = true;
  });
}
function dropSprite(spr, s){ scene.remove(s.m); scene.remove(s.blob); s.m.geometry.dispose(); s.m.material.dispose(); s.m.customDepthMaterial.dispose(); s.blob.geometry.dispose(); if (spr) sprites.delete(spr); }

// ---------------- mapa actual ----------------
function useMap(id, map){
  if (cur){ scene.remove(cur.root); }
  let info = cache.get(id);
  if (!info){
    const t0 = performance.now();
    info = buildDiorama(id, map, id, PRESET().ppt);
    info.ms = performance.now() - t0;
    cache.set(id, info);
    if (cache.size > 3){ const [old] = cache.keys(); if (old !== id) evict(old); }
  } else { cache.delete(id); cache.set(id, info); }
  info.id = id; cur = info; curId = id; scene.add(info.root); viewFor(id, map);
  setMood(moodFor(id, map));
  setupParticles(mood.parts, info);
  applyWindows();
  snapCamera();
}
function evict(id){ const info = cache.get(id); cache.delete(id); if (!info || info === cur || info === battle?.info) return; disposeTree(info.root); }
function disposeTree(root){ root.traverse(o => { if (o.userData.shared) return; if (o.geometry && !Object.values(GEO).includes(o.geometry)) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (!Object.values(MAT).includes(m)){ for (const k of ['map', 'emissiveMap']) if (m[k] && !Object.values(TEXC).some(v => v === m[k] || v?.map === m[k] || v?.emi === m[k])) m[k].dispose(); m.dispose(); } }); }); }
function applyWindows(){
  const k = mood.win * (mode === 'battle' ? 1.0 : 1.6);
  for (const c of cur?.comps || []) c.win.forEach(m => m.emissiveIntensity = k);
  if (cur?.padWin) cur.padWin.emissiveIntensity = k;
  if (battle?.info){ for (const c of battle.info.comps) c.win.forEach(m => m.emissiveIntensity = k); if (battle.info.padWin) battle.info.padWin.emissiveIntensity = k; }
}
function setupParticles(kinds, info){
  const P = PRESET();
  parts.forEach((p, i) => { const k = kinds[i]; p.reset(k ? [k] : [], k ? Math.round((k === 'steam' ? 26 : k === 'dust' ? 160 : 110) * P.parts) : 0); p.obj.visible = !!k; if (k) p.mat.blending = PK[k].add ? T.AdditiveBlending : T.NormalBlending; p.vents = info.vents; });
}
function updateParticles(dt, cx, cz){
  const t = U.time.value;
  for (const P of parts){
    if (!P.obj.visible) continue; const kind = P.kinds[0], def = PK[kind], rr = Math.random;
    for (let i = 0; i < P.n; i++){
      let o = P.st[i];
      if (i >= P.active){ P.a[i] = 0; continue; }
      if (!o || o.life > o.max || Math.abs(o.x - cx) > 13 || Math.abs(o.z - cz) > 11){ o = P.st[i] = spawn(kind, cx, cz, rr, P.vents || []); o.life = o.k === 'steam' ? rr() * o.max : 0; }
      o.life += dt;
      if (kind === 'leaves'){ o.vx = .35 + Math.sin(t * 1.3 + o.ph) * .5; if (o.y < .03){ o.vy = 0; o.vx = 0; } }
      if (kind === 'fireflies'){ o.vx = Math.sin(t * .7 + o.ph) * .3; o.vz = Math.cos(t * .5 + o.ph * 2) * .3; o.vy = Math.sin(t * 1.1 + o.ph) * .15; }
      if (kind === 'dust' || kind === 'sparkle'){ o.vx = Math.sin(t * .3 + o.ph) * .08; o.vy = Math.cos(t * .23 + o.ph) * .05; }
      o.x += o.vx * dt; o.y = Math.max(.02, o.y + o.vy * dt); o.z += o.vz * dt;
      const f = clamp(o.life / .8, 0, 1) * clamp((o.max - o.life) / 1.2, 0, 1);
      let a = f, size = def.size, col = o.col || C(def.col);
      if (kind === 'dust') a *= .35 + .3 * Math.sin(t * 2 + o.ph);
      if (kind === 'fireflies') a *= Math.max(0, Math.sin(t * 2.6 + o.ph * 3)) ** 2 * 1.4;
      if (kind === 'steam'){ size *= .4 + o.life / o.max; a *= .08; }
      if (kind === 'sparkle') a *= .5 + .5 * Math.sin(t * 5 + o.ph * 4);
      if (kind === 'embers') a *= .7;
      P.p[i * 3] = o.x; P.p[i * 3 + 1] = o.y; P.p[i * 3 + 2] = o.z; P.c[i * 3] = col.r; P.c[i * 3 + 1] = col.g; P.c[i * 3 + 2] = col.b; P.s[i] = size; P.a[i] = a;
    }
    const g = P.obj.geometry; for (const k of ['position', 'color', 'size', 'alpha']) g.attributes[k].needsUpdate = true;
  }
}

// ---------------- cámara ----------------
function camTarget(){
  const p = U.player.value, W = cur.W, H = cur.H, vw = VIEW.vw * SW() / 384 * (VIEW.zk || 1);
  const x = W > vw + 1 ? clamp(p.x, vw / 2, W - vw / 2) : W / 2;
  const k = SH() / 288 * (VIEW.zk || 1), zc = (z0, z1, v) => z0 < z1 ? clamp(v, z0, z1) : (z0 + z1) / 2;   // pantalla alta: márgenes mayores para no ver fuera del mapa
  // bucle r7 (F7): en vertical el mando tapa el 27 % de abajo; se apunta algo por debajo del jugador para que quede en el centro
  // de la parte libre (fracción del alto visible sobre el suelo: ancho visible × aspecto / sen(pitch))
  const pz = p.z + (SH() > SW() * 1.15 ? .135 * VIEW.vw * (VIEW.zk || 1) * SH() / SW() / Math.sin(VIEW.pitch) : 0);
  const z = cur.interior ? (H > 10 ? zc(3.5 * k, H - 4.2 * k, pz - (VIEW.lead || 0)) : H / 2 + .5) : (H > 9 ? zc(3.2 * k, H - 4.2 * k, pz) : H / 2);
  return [x, z];
}
function placeCam(x, z, yaw = 0, pitch = PITCH, dist = DIST, ty = .9){
  camT.set(x, ty, z);
  camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.lookAt(camT);
}
function snapCamera(){ if (!cur) return; const [x, z] = camTarget(); camP.set(x, 0, z); placeCam(x, z, 0, VIEW.pitch, VIEW.dist); }
// encuadre por tipo de mapa (design/art-bible.md): pueblo 42°, interior 45°, metro 52°, parque 32°, sala del trono más cerca
let VIEW = { pitch:PITCH, dist:DIST, fov:FOV, vw:13 };
function viewFor(id, map){
  const th = map?.theme, interior = (map?.tiles || []).some(r => r.includes('W')), d = Math.PI / 180;
  const v = th === 'station' ? { pitch:52, dist:30, fov:28, vw:18 } : th === 'palace' && interior ? { pitch:30, dist:16.5, fov:28, vw:11, lead:2.9, fan:1 } : interior ? { pitch:45, dist:28, fov:28, vw:17 }
    : th === 'park' ? { pitch:34, dist:27, fov:28, vw:17.5 } : { pitch:40, dist:27, fov:28, vw:17.5 };   // bucle r3: plano más cerca (personajes más grandes, como el listón)
  VIEW = { ...v, pitch:v.pitch * d }; setFov(v.fov);
}

// ---------------- luces dinámicas ----------------
let lampT = 0;
function updateLights(dt, cx, cz, list){
  const t = U.time.value; lampT -= dt;
  if (lampT <= 0){ lampT = .25;
    const sorted = list.map(l => [l, (l.x - cx) ** 2 + (l.z - cz) ** 2 * 1.4]).sort((a, b) => a[1] - b[1]);
    lampPool.forEach((L, i) => { const s = sorted[i]; L.userData.src = s ? s[0] : null; if (s){ L.position.set(s[0].x, s[0].y, s[0].z); L.color.set(s[0].col); } });
  }
  for (const L of lampPool){ const s = L.userData.src; if (!s){ L.intensity = 0; continue; }
    const lampK = s.lamp ? mood.lamps : Math.max(.6, mood.lamps);
    const flick = s.lamp ? .9 + .1 * Math.sin(t * 13 + s.x * 7) * Math.sin(t * 7.3 + s.z) : 1;
    L.intensity = 9 * s.k * lampK * flick * (cur?.interior ? .55 : 1); L.distance = cur?.interior ? 9 : 7.5; }
  // sol: la sombra sigue a la cámara
  const d = sun.userData.dir || new T.Vector3(0, 1, 0);
  sun.target.position.set(cx, 0, cz); sun.position.set(cx + d.x * 40, d.y * 40, cz + d.z * 40); sun.target.updateMatrixWorld();
  const sc = sun.shadow.camera, r = mode === 'battle' ? 22 : 17; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 110; sc.updateProjectionMatrix();
}

// ---------------- combate ----------------
const BATTLE_TILES = {
  street:['^^^^^^^^^^^^^^^^^^^^^^^^^^', '^^^^^^^^^^^^^^^^^^^^^^^^^^', '######D########P#######D###', '..L.....S.....L.......L...', '==========================', '==========================', '..........................', '..*..B.....*......B...*...', '..........................', '..........................', '..........................', '..........................', '..........................', '..........................'],
  park:['TTTTTTTTTTTTTTTTTTTTTTTTTT', 'TT,T,TTT,,T,TT,T,,TT,T,TTT', ',,,,L,,,,,,,,,,,,,,,,L,,,,', ',,"""",,,,,,,,,,,,,,""",,,', '..........................', ',,,,,,,,,,,,,,,,,,,,,,,,,,', ',,,,,,,,,,,,,,,,,,,,,,,,,,', ',,,,,,,,,,,,,,,,,,,,,,,,,,', '""",,,,,,,,,,,,,,,,,,,,"""', '"""",,,,,,,,,,,,,,,,,,""""', ',,,,,,,,,,,,,,,,,,,,,,,,,,'],
  room:['WWWWWWWWWWWWWWWWWWWWWW', 'W_S________________S_W', 'W____________________W', 'W____________________W', 'W____________________W', 'W____________________W', 'W____________________W', 'W____________________W', 'W____________________W', 'W____________________W'],
};
function battleMap(mapId){
  const src = MAPS[mapId] || { theme:'street' }, th = src.theme, interior = (src.tiles || []).some(r => r.includes('W'));
  let tiles = interior ? BATTLE_TILES.room : th === 'park' || th === 'palace' ? BATTLE_TILES.park : BATTLE_TILES.street;
  if (mapId === 'retiro') tiles = tiles.map((r, i) => i === 2 ? ',~~~~~~~~~~~~~~~~~~~~~~~~,' : r);
  if (th === 'palace' && !interior) tiles = ['^^^^^^^^^^^^^^^^^^^^^^^^^^', '^^^^^^^^^^^^^^^^^^^^^^^^^^', '^^^^^^^^^^^^^^^^^^^^^^^^^^', '#######D#####G#####D######', ...BATTLE_TILES.park.slice(4)];
  if (th === 'liga') tiles = BATTLE_TILES.room.map((r, i) => i ? r.slice(0, 9) + 'RRRR' + r.slice(13) : r);
  // fondo pintado (arte ilustrado del lugar) detrás de un suelo 3D: art/bd_<lugar>.jpg
  const own = BD_ALIAS[mapId] || mapId, bd = BD_NEW.includes(own) ? own : mapId === 'casa' ? 'casa' : mapId === 'tetuan' ? 'tetuan' : mapId === 'retiro' ? 'retiro' : th === 'gym' ? 'gym' : null;
  if (bd && BD_OK[bd]){ const row = c => c.repeat(26), inner = interior || th === 'gym' || BD_NEW.includes(bd);
    return { theme:th, accent:src.accent, backdrop:bd, floorTheme:inner ? (BD_TINT[bd] && BD_NEW.includes(bd) ? 'bd:' + bd : th === 'gym' ? 'gym' : 'interior') : null,
      tiles:inner ? Array.from({ length:11 }, () => row('_')) : [row('.'), row('.'), '..L......................L', ...Array.from({ length:8 }, () => row('.'))] }; }
  return { theme:th, accent:src.accent, tiles };
}
// fondos propios por mapa (r4 arte): jefes e interiores con su cuadro; torre_6 comparte el de torre
const BD_NEW = ['palacio', 'liga', 'gym_leandro', 'gym_soraya', 'gym_alba', 'gym_saul', 'gym_elias', 'gym_ariel', 'gym_julian', 'casino', 'torre', 'torre_12', 'templo_monos', 'cloacas', 'barco', 'escuelas_sotano', 'arrecife', 'trastero', 'verbena'];
const BD_ALIAS = { gym_octavio:'palacio', torre_6:'torre', escuelas:'escuelas_sotano' }, BD_TINT = {};
const BD_OK = {}; for (const k of ['tetuan', 'casa', 'gym', 'retiro', ...BD_NEW]){ const i = new Image(); i.onload = () => { BD_OK[k] = i;
  try { const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.drawImage(i, 0, i.height * .8, i.width, i.height * .2, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0; for (let j = 0; j < d.length; j += 4){ r += d[j]; gg += d[j + 1]; b += d[j + 2]; }
    const n = d.length / 4, m = Math.max(r, gg, b) / n; BD_TINT[k] = ((Math.min(255, r / n * 2) << 16) | (Math.min(255, gg / n * 2) << 8) | Math.min(255, b / n * 2)) >>> 0; void m; } catch {} }; i.src = `art/bd_${k}.jpg`; }
function addBackdrop(info, bm){
  const img = BD_OK[bm.backdrop]; if (!img || info.bd) return;
  const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
  const w = 17, h = w * img.height / img.width, m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map:t, fog:false, toneMapped:false }));
  m.material.color.setScalar(.92); m.position.set(info.W / 2, h * .2, -.25); m.userData.noAO = 1; info.root.add(m); info.bd = m;
  // bucle r1: neblina en la línea donde el suelo 3D toca el fondo pintado (antes se veía el corte), con el color del pie del cuadro
  const cv = document.createElement('canvas'); cv.width = 1; cv.height = 64; const g = cv.getContext('2d');
  const sm = document.createElement('canvas'); sm.width = 8; sm.height = 8; const sg = sm.getContext('2d'); sg.drawImage(img, 0, img.height * .82, img.width, img.height * .18, 0, 0, 8, 8);
  const px = sg.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < px.length; i += 4){ r += px[i]; gg += px[i + 1]; b += px[i + 2]; } const n = px.length / 4, col = `${r / n | 0},${gg / n | 0},${b / n | 0}`;
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(.45, `rgba(${col},.85)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, 1, 64);
  const ht = new T.CanvasTexture(cv); ht.colorSpace = T.SRGBColorSpace;
  const haze = new T.Mesh(new T.PlaneGeometry(w * 1.4, 1.6), new T.MeshBasicMaterial({ map:ht, transparent:true, depthWrite:false, fog:false, toneMapped:false }));
  haze.position.set(info.W / 2, .55, .35); haze.renderOrder = 2; haze.userData.noAO = 1; m.add(haze); haze.position.set(0, -h * .2 + .55, .6);
}
function battleFlash(){
  try { const w = document.getElementById('wrap'); if (!w || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.getElementById('bflash')?.remove(); const d = document.createElement('div'); d.id = 'bflash';
    d.innerHTML = Array.from({ length:8 }, (_, i) => `<i style="top:${i * 12.5}%;animation-delay:${(i % 4) * 30}ms"></i>`).join('') + '<b></b>';
    w.appendChild(d); setTimeout(() => d.remove(), 1500); } catch {}
}
function battleStart(sceneB, mapId){
  battleFlash();
  if (!enabled) return;
  if (sceneB.lunge && !sceneB.__hdLunge){ const L = sceneB.lunge; sceneB.__hdLunge = 1; sceneB.lunge = function(w){ focus(w === 'me' ? 120 : 268, 160, 1.2, .62); if (battle) battle.squash = { w, t0:performance.now() }; return L.call(this, w); }; }
  const key = 'battle_' + mapId;
  if (!battle || battle.key !== key){
    if (battle && battle.info !== cur) disposeTree(battle.info.root);
    const bm = battleMap(mapId), zone = mapId;
    const info = buildDiorama(key, bm, zone, 24);
    if (bm.backdrop) addBackdrop(info, bm);
    battle = { key, info, mapId, bm };
  }
  battle.info.bd?.scale.setScalar(Math.max(1, SW() / 384 * 1.1, SH() / 288 * .8));   // bucle r7 (F7): en vertical el fondo también llega arriba   // pantalla ancha: el fondo pintado llega a los bordes
  mode = 'battle'; setFov(FOV); battle.t0 = U.time.value; battle.B = sceneB; battle.focus = null; battle.w0 = battle.wl = undefined; if (passes.bloom) passes.bloom.strength = .38 * PRESET().bloom;
  if (cur) cur.root.visible = false;
  scene.add(battle.info.root); battle.info.root.visible = true;
  const prevCur = cur; cur = battle.info; battle.prev = prevCur;
  setMood(moodFor(mapId, MAPS[mapId] || battle.bm));
  applyWindows();
  setupParticles(mood.parts, battle.info);
  if (skyMesh) skyMesh.visible = true;
  // plataformas bajo cada bicho: se colocan proyectando sus pies (Phaser 110/278, 186) al suelo
  const W = battle.info.W, H = battle.info.H, interior = battle.info.interior;
  battle.cx = W / 2; battle.cz = interior ? H - 3.4 : H - 3.2; battle.pitch = (interior ? 18 : 11) * Math.PI / 180; battle.dist = interior ? 12 : 13.5;
  placeCam(battle.cx, battle.cz, 0, battle.pitch, battle.dist, interior ? 1.2 : 2.2); camera.updateMatrixWorld();
  if (!battle.plats){
    battle.plats = ['me', 'foe'].map(() => { const g = new T.Group(); const disc = new T.Mesh(new T.CylinderGeometry(1.35, 1.5, .14, 32), new T.MeshStandardMaterial({ color:0xd8d0c0, roughness:.6 }));
      disc.position.y = .07; disc.receiveShadow = true; disc.castShadow = true; const ring = new T.Mesh(new T.TorusGeometry(1.42, .05, 6, 40), new T.MeshBasicMaterial({ color:0xffffff, toneMapped:false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = .14; g.add(disc, ring); g.userData = { disc, ring }; return g; });
  }
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
  battle.plats.forEach((g, i) => { const sx = i ? 278 : 110; ray.setFromCamera(new T.Vector2((sx - 192) / SW() * 2, (144 - 186) / SH() * 2 - .03 * 288 / SH()), camera); ray.ray.intersectPlane(plane, hit);
    g.position.copy(hit); battle.info.root.add(g);
    const acc = C(MAPS[mapId]?.accent ?? 0xc8503a), th = (MAPS[mapId] || {}).theme;
    g.userData.disc.material.color.set(th === 'park' ? 0x8a7a5a : th === 'gym' || th === 'liga' ? 0x3a3a52 : 0xc8c0b0);
    g.userData.ring.material.color.copy(i ? C(0xff6a50) : C(0x60b0ff)).multiplyScalar(1.8); if (th === 'gym' || th === 'liga') g.userData.disc.material.color.lerp(acc, .3); });
  sprites.forEach(s => { s.m.visible = false; s.blob.visible = false; }); follow.forEach(f => { f.m.visible = f.blob.visible = false; });
  canvasEl.style.opacity = 1;
}
function battleEnd(){
  if (!battle || mode !== 'battle'){ mode = 'world'; return; }
  mode = 'world'; scene.remove(battle.info.root); camera.clearViewOffset(); try { battle.B?.cameras?.main?.setZoom(1).centerOn(192, stageCY()); } catch {} if (passes.bloom) passes.bloom.strength = .55 * PRESET().bloom;
  cur = battle.prev; if (cur){ cur.root.visible = true; setMood(moodFor(curId, MAPS[curId])); applyWindows(); setupParticles(mood.parts, cur); }
  snapCamera();
}
function updateBattle(dt){
  const t = U.time.value - battle.t0, intro = clamp(t / .9, 0, 1), e = 1 - (1 - intro) ** 3;
  const yaw = 0, dist = battle.dist * (1.35 - .35 * e);   // encuadre FIJO: nada de órbita ni respiración (derivaban el fondo a medida que avanzaba el combate)
  placeCam(battle.cx, battle.cz, yaw, battle.pitch + (1 - e) * .12, dist, battle.info.interior ? 1.2 : 2.2);
  battle.plats.forEach((g, i) => { g.userData.ring.material.opacity = 1; g.userData.ring.scale.setScalar(1 + Math.sin(t * 2 + i) * .015); });
  battleCam2D();
  return [battle.cx, battle.cz - 3];
}

// Cámara de combate: se mueve en 2D (zoom/encuadre de la cámara de Phaser) y el 3D la copia con
// setViewOffset, así los sprites siguen pegados a sus plataformas en cualquier plano.
const easeIO = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
let front = false;
function setFront(on){ front = on; if (battle?.plats) battle.plats.forEach(g => g.visible = !on); }
function focus(x, y, z, dur){ if (battle && mode === 'battle') battle.focus = { x, y, z:1 + (z - 1) * groupZoom(), dur, t:0 }; }
// con 4–5 enemigos (x 52..332) un zoom fuerte deja fuera los extremos: se suaviza según el tamaño del grupo
const groupZoom = () => { const n = (battle?.B?.enemies || []).filter(s => s.active && s.visible).length; return n > 3 ? .2 : n === 3 ? .55 : 1; };
function battleCam2D(){   // reloj real: los planos duran lo mismo aunque el render vaya lento
  const B = battle.B, cam = B?.cameras?.main; if (!cam || !B.sys?.isActive?.()) return;
  const now = performance.now() / 1000; battle.w0 ??= now; const t = now - battle.w0, dt = Math.min(.25, now - (battle.wl ?? now)); battle.wl = now;
  const cy0 = stageCY(), tall = typeof VW === 'number' && VH / VW > 1.15, n = (B.enemies || []).filter(o => o.active && o.visible).length;
  const zb = tall ? (n > 3 ? 1.12 : n === 3 ? 1.25 : 1.4) : 1, cyb = tall ? battleCY(zb) : cy0;   // en vertical el grupo se acerca y sube a la franja libre entre las fichas y las órdenes (game.js)
  let z = zb, cx = 192, cy = cyb;
  if (t < 1.6){ const e = easeIO(clamp((t - .25) / 1.35, 0, 1)); z = lerp(zb + (front ? .35 : .6) * groupZoom(), zb, e); cx = lerp(front ? 192 : 268, 192, e); cy = lerp(cyb + 12, cyb, e); }   // entrada: plano del rival
  const f = battle.focus;
  if (f){ f.t += dt; const w = easeIO(clamp(f.t / .16, 0, 1)) * easeIO(clamp((f.dur - f.t) / .4, 0, 1)); if (f.t >= f.dur) battle.focus = null;
    z = lerp(z, f.z, w); cx = lerp(cx, f.x, w); cy = lerp(cy, f.y, w); }
  // respiración de los bichos (los pies quedan fijos: origen abajo)
  const sq = battle.squash, sqt = sq ? (performance.now() - sq.t0) / 1000 : 9;
  for (const [s, ph, w] of [[B.me, 0, 'me'], [B.foe, 1.7, 'foe']]) if (s?.visible && s.texture?.key !== '__DEFAULT'){
    if (s.bkey !== s.texture.key){ s.bkey = s.texture.key; s.base = Math.abs(s.scaleX); }
    const k = sq && sq.w === w && sqt < .45 ? Math.sin(Math.min(1, sqt / .45) * Math.PI) : 0;   // anticipación y estirón del ataque
    s.scaleX = s.base * (1 + .16 * k); s.scaleY = s.base * (1 - .1 * k + .035 * Math.sin(t * 2.6 + ph)); }
  // marco completo: el escenario 384×288 centrado (en pantallas muy anchas, algo bajado: deja sitio a las órdenes debajo de los bichos)
  const FW = SW(), FH = SH(), x0 = 192 - FW / 2, y0 = 144 - FH / 2, w = FW / z, h = FH / z;
  cx = clamp(cx, x0 + w / 2, x0 + FW - w / 2); cy = clamp(cy, cy0 - FH / 2 + h / 2, cy0 + FH / 2 - h / 2);
  cam.setZoom(z); cam.centerOn(cx, cy);
  const sh = cam.shakeEffect, ox = sh?.isRunning ? sh._offsetX || 0 : 0, oy = sh?.isRunning ? sh._offsetY || 0 : 0;
  camera.setViewOffset(FW, FH, cx - w / 2 - ox - x0, cy - h / 2 - oy - y0, w, h);
}

// ---------------- VFX de ataques ----------------
// sprites de partículas: Kenney Particle Pack (CC0) — assets/vfx
const KP = ['star_04', 'star_07', 'spark_04', 'spark_06', 'smoke_04', 'smoke_07', 'light_01', 'magic_03', 'magic_05', 'twirl_02', 'circle_04', 'scorch_02', 'flame_03', 'trace_04', 'fire_01'];
const KPI = {}; KP.forEach(k => { const i = new Image(); i.src = `assets/vfx/${k}.png`; KPI[k] = i; });
// por tipo: estallido principal, secundario, colores, gravedad, aditivo, luz 3D, proyectil
const FX = {
  CASTIZO: { a:'star_04', b:'spark_04', c:[0xf6c445, 0xe94f37, 0xfff2c0], grav:220, add:true, light:0xffd070, proj:'star_07' },
  HUMO:    { a:'smoke_04', b:'smoke_07', c:[0xb0b0bc, 0x6a6a74, 0xe0e0e8], grav:-60, add:false, light:0xb0b0c0, slow:1 },
  CAÑA:    { a:'circle_04', b:'magic_03', c:[0xf6c445, 0xfff6d0, 0xffffff], grav:-140, add:true, light:0xffc040, proj:'light_01' },
  PAPEL:   { a:'trace_04', b:'star_07', c:[0xffffff, 0xe8e4d8, 0xc8d8ff], grav:60, add:false, light:0xe8f0ff, proj:'trace_04' },
  LADRILLO:{ a:'scorch_02', b:'spark_04', c:[0xb4502e, 0x8a3a20, 0xffb080], grav:480, add:false, light:0xff8a50, rock:1 },
  RED:     { a:'spark_06', b:'light_01', c:[0x40f0ff, 0x2a8aff, 0xc0ffff], grav:0, add:true, light:0x40c0ff, proj:'spark_06' },
  TÓXICO:  { a:'smoke_07', b:'magic_05', c:[0x8ae03a, 0xb04ae0, 0x50c030], grav:-90, add:true, light:0x9aff40, slow:1 },
  MÚSCULO: { a:'star_07', b:'flame_03', c:[0xff9a30, 0xffe070, 0xff5020], grav:0, add:true, light:0xffa040 },
  ESPECTRO:{ a:'twirl_02', b:'magic_05', c:[0xa070ff, 0x6040c0, 0xe0c8ff], grav:-70, add:true, light:0x9060ff, proj:'magic_03' },
};
function fxTextures(sc){
  for (const k of KP) if (!sc.textures.exists('kp_' + k) && KPI[k].complete && KPI[k].naturalWidth) sc.textures.addImage('kp_' + k, KPI[k]);
  if (!sc.textures.exists('hd2d_sq')) sc.textures.addCanvas('hd2d_sq', canvas(6, 6, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 6, 6); }));
}
const kp = (sc, k) => sc.textures.exists('kp_' + k) ? 'kp_' + k : 'hd2d_sq';
function burst(sc, x, y, key, d, n, big, sp){
  const em = sc.add.particles(x, y, key, { speed:{ min:sp[0] * big, max:sp[1] * big }, angle:{ min:0, max:360 }, lifespan:{ min:d.slow ? 700 : 380, max:d.slow ? 1200 : 750 },
    scale:{ start:(key === 'hd2d_sq' ? 1.2 : .26) * big, end:(key === 'hd2d_sq' ? .2 : d.slow ? .34 : .04) * big }, alpha:{ start:d.slow ? .32 : 1, end:0 }, tint:d.c, gravityY:d.grav, rotate:{ min:0, max:360 },
    blendMode:d.add ? 'ADD' : 'NORMAL', emitting:false });
  em.setDepth(50); em.explode(n); sc.time.delayedCall(1500, () => em.destroy()); return em;
}
// golpe: (proyectil) → destello + onda + dos estallidos + esquirlas; impacto fuerte con flash de cámara
function vfx(sc, type, side, mult = 1, crit = false){
  let done; const P = new Promise(r => done = r); setTimeout(() => done(), 900);
  try {
    const o = typeof side === 'object' ? side : null, d = FX[type] || FX.CASTIZO, big = mult > 1 ? 1.6 : mult < 1 ? .7 : 1;
    const x = o ? o.x : side === 'me' ? 110 : 278, y = o ? o.y : 186 - 44, ax = o ? (o.party ? x : 192) : side === 'me' ? 278 : 110, ay = o && !o.party ? 300 : y;
    if (!o?.party) focus(x, Math.min(160, y + 10), mult > 1 ? 1.42 : 1.28, mult > 1 ? 1.1 : .85);
    if (!sc?.add?.particles){ done(); return P; }
    fxTextures(sc);
    const hit = () => {
      const spr = o ? o.spr : sc[side]; if (spr?.setTint){ spr.setTint(0xffc8b8); sc.time.delayedCall(110, () => spr.clearTint()); }   // tinte cálido, nunca blanco: el bicho se sigue viendo
      const fl = sc.add.image(x, y - 6, kp(sc, 'light_01')).setDepth(-1).setTint(d.c[2]).setBlendMode('ADD').setScale(.05).setAlpha(.75);
      sc.tweens.add({ targets:fl, scale:.8 * big, alpha:0, duration:340, ease:'Cubic.out', onComplete:() => fl.destroy() });
      const ring = sc.add.image(x, y + 30, kp(sc, 'circle_04')).setDepth(49).setTint(d.c[0]).setScale(.08, .03).setAlpha(.9); if (d.add) ring.setBlendMode('ADD');
      sc.tweens.add({ targets:ring, scaleX:.7 * big, scaleY:.22 * big, alpha:0, duration:520, ease:'Cubic.out', onComplete:() => ring.destroy() });
      burst(sc, x, y, kp(sc, d.a), d, Math.round(13 * big), big, [40, 150]);
      burst(sc, x, y, kp(sc, d.b), d, Math.round(10 * big), big, [90, 230]);
      if (d.rock || type === 'PAPEL') burst(sc, x, y, 'hd2d_sq', d, Math.round(16 * big), big, [120, 260]);
      if (mult > 1 || crit){ sc.cameras.main.flash(140, 255, 245, 220, true); }
      if (enabled && battle && mode === 'battle' && !o){ const g = battle.plats[side === 'me' ? 0 : 1]; fxLight.position.set(g.position.x, 1.4, g.position.z + .6); fxLight.color.set(d.light); fxLight.userData.t = 1 * big; }
      done();
    };
    if (d.proj && !o?.party){   // proyectil desde el atacante
      const p = sc.add.image(ax, ay, kp(sc, d.proj)).setDepth(51).setTint(d.c[0]).setScale(.12).setBlendMode(d.add ? 'ADD' : 'NORMAL');
      const tr = sc.add.particles(0, 0, kp(sc, d.proj), { follow:p, lifespan:260, scale:{ start:.08, end:0 }, alpha:{ start:.7, end:0 }, tint:d.c, blendMode:'ADD', frequency:18 }); tr.setDepth(50);
      sc.tweens.add({ targets:p, x, y, angle:360, duration:260, ease:'Quad.in', onComplete:() => { p.destroy(); tr.stop(); sc.time.delayedCall(300, () => tr.destroy()); hit(); } });
    } else hit();
  } catch (e) { console.warn('HD2D vfx', e); done(); }
  return P;
}
// número de daño que salta sobre el bicho
function damage(sc, side, n, mult = 1, crit = false){
  try { if (!sc?.add?.text) return; const x = (typeof side === 'object' ? side.x : side === 'me' ? 110 : 278) + (Math.random() - .5) * 16, y = typeof side === 'object' ? Math.max(30, side.y) : 108;
    const col = mult > 1 ? '#ffd040' : mult < 1 ? '#c8d0e0' : '#ffffff';
    const t = sc.add.text(x, y, String(n), { fontFamily:'"Pixelify Sans", monospace', fontSize:crit || mult > 1 ? '22px' : '17px', fontStyle:'700', color:col, stroke:'#1a0c08', strokeThickness:4 }).setOrigin(.5).setDepth(60).setScale(.4);
    sc.tweens.add({ targets:t, scale:1, y:y - 14, duration:180, ease:'Back.out' });
    sc.tweens.add({ targets:t, y:y - 30, alpha:0, delay:620, duration:380, onComplete:() => t.destroy() });
  } catch {}
}

// ---------------- bucle ----------------
function frame(){
  if (!enabled) return;
  const dt = Math.min(clock.getDelta(), .1), t0 = performance.now(); U.time.value += dt; renderer.info.reset();
  let cx, cz;
  if (mode === 'battle' && battle){ [cx, cz] = updateBattle(dt); }
  else if (mode === 'showcase' && cur){   // título/intro: travelling lento sobre la plaza de noche
    const t = U.time.value, x = cur.W / 2 + Math.sin(t * .05) * Math.min(6, cur.W / 4), z = cur.H * .55;
    placeCam(x, z, Math.sin(t * .07) * .22, PITCH * .72, DIST * .78, 1.6); cx = x; cz = z - 2;
  }
  else if (cur){
    syncSprites();
    const [tx, tz] = camTarget(), k = 1 - Math.exp(-dt * 7);
    camP.x = lerp(camP.x, tx, k); camP.z = lerp(camP.z, tz, k); placeCam(camP.x, camP.z, 0, VIEW.pitch, VIEW.dist); cx = camP.x; cz = camP.z; updateSeeThrough();
    // edificios que tapan al jugador se desvanecen (tramado)
    const p = U.player.value;
    for (const c of cur.comps){
      const front = c.z0 > p.z - .2 && p.x > c.x0 - 1.6 && p.x < c.x1 + 1.6 && c.z0 - p.z < 1.2 + c.H * .9;
      c.fade = lerp(c.fade, front ? .14 : 1, 1 - Math.exp(-dt * 10));
      // muros casi transparentes; tejado, cornisas y barandillas desaparecen (corte) para ver la calle de detrás
      c.mats.forEach((m, k) => { m.opacity = k ? clamp((c.fade - .14) / .86, 0, 1) : c.fade; m.visible = m.opacity > .03; m.depthWrite = m.opacity > .9; });
    }
  } else return;
  if (cur?.waterMat?.normalMap){ cur.waterMat.normalMap.offset.set(U.time.value * .03, U.time.value * .02); }
  for (const b of BUBBLES){ if (!b.parent) continue; const t = (U.time.value * .35 + b.userData.ph) % 1; b.position.set(b.userData.x0 + Math.sin(t * 9 + b.userData.ph * 6) * .15, .2 + t * 3.2, b.userData.z0); b.scale.setScalar((.14 + b.userData.ph * .12) * (1.2 - t)); }
  for (const f of FLAMES){ if (!f.parent){ continue; } const k = 1 + .14 * Math.sin(U.time.value * 11 + f.userData.ph) * Math.sin(U.time.value * 6.3 + f.userData.ph * 2); f.scale.set(.6 * f.userData.s * (2 - k), .8 * f.userData.s * k, 1); }
  updateLights(dt, cx, cz, cur?.lights || []);
  if (fxLight.userData.t > 0){ fxLight.userData.t -= dt * 2.2; fxLight.intensity = Math.max(0, fxLight.userData.t) * 60; } else fxLight.intensity = 0;
  updateParticles(dt, cx, cz);
  skyMesh.position.copy(camera.position);
  if (passes.tilt){ const v = new T.Vector3(cx, 1, cz).project(camera); const f = mode === 'battle' ? .45 : clamp(v.y * .5 + .5, .35, .6); passes.tilt.forEach(t => { t.uniforms.focus.value = f; t.uniforms.band.value = mode === 'battle' ? .25 : .2; }); }
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  const t1 = performance.now(); perf.frames++; perf.render += t1 - t0; if (perf.last) perf.ms += t1 - perf.last; perf.last = t1;
}

// ---------------- API pública ----------------
function showcase(id){
  if (!enabled || typeof MAPS === 'undefined' || !MAPS[id] || WS) return;
  mode = 'showcase'; document.body.classList.add('showcase'); useMap(id, MAPS[id]); renderer.setAnimationLoop(frame);
}
function endShowcase(){ mode = 'world'; document.body.classList.remove('showcase'); }
function setEnabled(on){
  enabled = on; canvasEl.style.display = on ? 'block' : 'none'; if (!on && mode === 'showcase') endShowcase();
  if (WS?.cameras?.main) WS.cameras.main.setVisible(!on);
  if (!on){ renderer.setAnimationLoop(null); return; }
  renderer.setAnimationLoop(frame);
  const id = window.__ML?.G?.map; if (WS?.map && id && cur?.id !== id) useMap(id, WS.map);
  snapCamera();
}
function applyPreset(key){
  try { localStorage.setItem('ml.gfx', key); } catch {}
  if (key === 'clasico'){ if (mode === 'battle') battleEnd(); setEnabled(false); return; }
  const changed = key !== presetKey; presetKey = key;
  if (changed){ for (const id of [...cache.keys()]) if (cache.get(id) !== cur) evict(id); if (cur){ scene.remove(cur.root); disposeTree(cur.root); cache.delete(curId); cur = null; } }
  buildPipeline();
  if (!enabled) setEnabled(true);
  if (!cur && WS?.map) useMap(window.__ML?.G?.map || curId, WS.map);
}

function init(){
  canvasEl = document.createElement('canvas'); canvasEl.id = 'hd2d';
  Object.assign(canvasEl.style, { position:'absolute', inset:'0', width:'100%', height:'100%', pointerEvents:'none', imageRendering:'auto', zIndex:'0', display:'none', transition:'opacity .16s' });
  renderer = new T.WebGLRenderer({ canvas:canvasEl, antialias:false, powerPreference:'high-performance', stencil:false });
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 no disponible');
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace; renderer.info.autoReset = false;
  scene = new T.Scene(); scene.fog = new T.Fog(0xcccccc, 40, 100);
  camera = new T.PerspectiveCamera(FOV, 4 / 3, .5, 700);
  pmrem = new T.PMREMGenerator(renderer);
  hemi = new T.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
  sun = new T.DirectionalLight(0xffffff, 2); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  fxLight = new T.PointLight(0xffffff, 0, 10, 2); fxLight.userData.t = 0; scene.add(fxLight);
  scene.add(makeSky());
  mats();
  parts = [new Particles(220, true), new Particles(160, false), new Particles(120, true)];   // bucle r5: hasta 3 tipos de vida ambiental por zona parts.forEach(p => { p.obj.visible = false; scene.add(p.obj); });
  const host = document.getElementById('game');
  host.prepend(canvasEl);
  new ResizeObserver(() => { try { resize(); } catch {} }).observe(host);
  let saved = null; try { saved = localStorage.getItem('ml.gfx'); } catch {}
  const coarse = matchMedia('(pointer:coarse)').matches;
  // sin GPU (renderizado por software) el 3D bloquea el hilo principal: por defecto, Clásico 2D
  let soft = false; try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch {}
  window.HD2D_SOFTWARE_GL = soft;
  presetKey = PRESETS[saved] ? saved : coarse ? 'medio' : 'alto';
  enabled = saved ? saved !== 'clasico' : !soft;
  buildPipeline();
  setMood(MOODS.day);
  loadProps();
  if (enabled){ canvasEl.style.display = 'block'; showcase('sol'); }
}

try {
  init();
  window.HD2D = {
    get enabled(){ return enabled; },
    root(){ return cur?.root || null; },
    followSim(pts){ return pts.map(([x, z]) => { U.player.value.set(x, 0, z); syncFollower(); return follow.map(f => [f.px, f.pz]); }); },   // tests/follow-line.mjs: el rastro del líder, determinista
    cam(){ return [...camera.position.toArray(), ...camera.quaternion.toArray()]; },   // tests: el encuadre de combate no debe derivar   // para tests/export-glb.mjs (exportar hitos a GLB para el port a Godot)
    label(){ return enabled ? PRESET().label : 'Clásico 2D'; },
    async settings(choose, say){
      const cur = enabled ? KEYS.indexOf(presetKey) : 3, names = ['2.5D Alto', '2.5D Medio', '2.5D Bajo', 'Clásico 2D'];
      const i = await choose(names.map((n, k) => ({ label:n, right:k === cur ? '●' : '' })), { title:'Gráficos', start:cur });
      if (i < 0 || i === cur) return;
      applyPreset(KEYS[i]);
      if (say) await say(`Gráficos: ${names[i]}.`);
    },
    attachWorld(sc){
      WS = sc; if (mode === 'showcase') endShowcase();
      if (enabled){ sc.cameras.main.setVisible(false); canvasEl.style.display = 'block'; renderer.setAnimationLoop(frame); if (!cur && sc.map) useMap(window.__ML?.G?.map, sc.map); syncSprites(); snapCamera(); }
      sc.events.once('shutdown', () => { if (WS === sc) WS = null; });
    },
    loadMap(id, map, sc){
      WS = sc || WS; if (!enabled) return;
      if (mode === 'battle') battleEnd();
      if (mode === 'showcase') endShowcase();
      canvasEl.style.opacity = 0;
      useMap(id, map);
      if (WS?.player){ syncSprites(); snapCamera(); }
      requestAnimationFrame(() => requestAnimationFrame(() => canvasEl.style.opacity = 1));
    },
    project(X, Z, Y = 0){ const v = new T.Vector3(X, Y, Z).project(camera), r = canvasEl.getBoundingClientRect(); return { x:r.left + (v.x * .5 + .5) * r.width, y:r.top + (.5 - v.y * .5) * r.height, ok:v.z < 1 }; },   // guía: tile → píxeles de pantalla
    refreshMood(){ if (mode === 'world' && cur){ setMood(moodFor(curId, MAPS[curId])); applyWindows(); setupParticles(mood.parts, cur); } },
    battleStart, battleEnd, vfx, damage, setFront, resize(){ try { resize(); } catch {} },
    stats(){ const i = renderer.info; const r = { preset:presetKey, enabled, mode, map:curId, calls:i.render.calls, tris:i.render.triangles, geos:i.memory.geometries, texs:i.memory.textures, progs:i.programs?.length, frameMs:perf.frames ? +(perf.ms / perf.frames).toFixed(1) : 0, renderMs:perf.frames ? +(perf.render / perf.frames).toFixed(1) : 0, buildMs:cur?.ms|0 }; perf.frames = perf.ms = perf.render = 0; return r; },
  };
} catch (e) {
  console.warn('2.5D desactivado, se usa el render clásico:', e);
  try { canvasEl?.remove(); } catch {}
}
