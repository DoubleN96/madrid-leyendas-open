// node tests/vfx-shots.mjs <outDir> [preset] — efectos de combate en píxel (vfx.js + pixelfx de pfx.js) sobre un combate real:
// crítico, hechizos por tipo, muerte en bloques + curación/resurrección + «¡Fallo!»; luego una ronda real en automático
// (pasa por play()) y, en un Pixel 7 emulado (SMOKE=1: solo el primer paso), que el #pad siga recibiendo los toques durante el combate. Sale 1 si hay errores.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const SITE = new URL('../site/', import.meta.url).pathname, OUT = path.resolve(process.argv[2] || 'shots-vfx'), PRESET = process.argv[3] || 'bajo';
fs.mkdirSync(OUT, { recursive:true });
const TYPES = { js:'text/javascript', html:'text/html', ogg:'audio/ogg', json:'application/json', png:'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH, args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
async function open(ctxOpts){
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message)); page.on('crash', () => errors.push('page crash')); page.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|404/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(p => { try { localStorage.setItem('ml.gfx', p); localStorage.setItem('ml.music', '0'); localStorage.removeItem('madridleyendas.save.v1'); } catch {} }, PRESET);
  await page.goto(`http://127.0.0.1:${srv.address().port}/`, { timeout:600000 });
  await page.waitForFunction(() => window.__ML && document.querySelector('#menu'), null, { timeout:600000 });
  await page.keyboard.press('z'); await page.waitForTimeout(500);
  for (let i = 0; i < 12 && await page.evaluate(() => !!document.getElementById('slide')); i++){ await page.keyboard.press('z'); await page.waitForTimeout(150); }
  await page.waitForFunction(() => window.__ML.game.scene.getScene('World')?.player, null, { timeout:600000 });
  await page.evaluate(() => { const G = window.__ML.G; G.heroes = ['nico', 'beni', 'leandro', 'vera'].map(id => newHero(id, 6)); G.heroes.forEach(healHero); window.__ML.game.scene.getScene('World').loadMap('lavapies', 12, 8, 'down'); });
  await page.waitForTimeout(4000);
  page.evaluate(() => { STORY.npcs.__t = { cast:'casero', name:'PRUEBA', trainer:{ party:[['ratalcantarilla', 9], ['ratalcantarilla', 9], ['ratalcantarilla', 9]] } }; return runBattle(window.__ML.game.scene.getScene('World'), { trainer:STORY.npcs.__t, id:'__t' }); }).catch(e => /closed|Target/.test(e.message) || errors.push(e.message));
  for (let i = 0; i < 80 && !(await page.evaluate(() => /Atacar/.test(document.getElementById('menu')?.textContent || ''))); i++){ await page.keyboard.press('z'); await page.waitForTimeout(500); }
  await page.waitForTimeout(1500);
  return page;
}
// espera N ms del reloj de la escena (SwiftShader va muy lento: los ms reales no sirven)
const sceneWait = (page, ms) => page.evaluate(ms => new Promise(r => window.__ML.game.scene.getScene('Battle').time.delayedCall(ms, r)), ms);

const page = await open({ viewport:{ width:960, height:720 } });
const px = () => page.evaluate(() => { const Bs = window.__ML.game.scene.getScene('Battle'); return Bs.children.list.filter(o => o.texture?.key === 'vfx_px' || o.type === 'Rectangle').length + (window.PFX?.count(Bs) || 0); });
const pfxN = () => page.evaluate(() => window.PFX?.count(window.__ML.game.scene.getScene('Battle')) || 0);
const counts = {};
// 1) crítico: parón, destello, chispas y cifra grande amarilla
page.evaluate(() => { const Bs = window.__ML.game.scene.getScene('Battle'), s = Bs.enemies[1]; window.HD2D?.vfx?.(Bs, 'MÚSCULO', { x:s.x, y:s.y - s.displayHeight / 2, spr:s }, 1, true);
  VFX.burst(Bs, s.x, s.y - s.displayHeight / 2, 'MÚSCULO'); VFX.burst(Bs, s.x, s.y - s.displayHeight / 2, 'crit'); VFX.fx(Bs, 'MÚSCULO', s); VFX.fx(Bs, 'CRIT', s); return enemyHurt(Bs, s, 128, 1, true); });
await page.waitForTimeout(250); counts.crit = await px(); counts.pfxCrit = await pfxN(); await page.screenshot({ path:path.join(OUT, 'vfx-1-critico.png') });
// SMOKE=1: solo el crítico (golpe de tipo + crítico + cifra pixelfx) y los errores de consola; para Alto en SwiftShader, que va a ~1 fps
if (process.env.SMOKE){ await sceneWait(page, 300); console.log('smoke', PRESET, counts, 'errors', errors.length ? errors : 'none'); await browser.close().catch(() => {}); srv.close(); process.exit(errors.length || counts.pfxCrit < 2 ? 1 : 0); }
await sceneWait(page, 1200);
// 2) hechizos: un tipo por bicho + subir/bajar
await page.evaluate(() => { const Bs = window.__ML.game.scene.getScene('Battle'), [a, b, c] = Bs.enemies, y = s => s.y - s.displayHeight / 2;
  VFX.burst(Bs, a.x, y(a), 'HUMO'); VFX.burst(Bs, b.x, y(b), 'RED'); VFX.burst(Bs, c.x, y(c), 'PAPEL'); VFX.fx(Bs, 'HUMO', a); VFX.fx(Bs, 'RED', b); VFX.fx(Bs, 'PAPEL', c); VFX.white(Bs, b); dnum(Bs, b.x, b.y - b.displayHeight * .55, 37, 'weak'); });
await page.waitForTimeout(250); counts.types = await px(); await page.screenshot({ path:path.join(OUT, 'vfx-2-hechizos.png') });
await sceneWait(page, 1000);
for (const k of ['CASTIZO', 'CAÑA', 'LADRILLO', 'TÓXICO', 'ESPECTRO', 'up', 'down', 'st_para', 'st_sleep', 'st_conf', 'st_poison', 'st_mute', 'heal', 'revive', 'slash'])
  await page.evaluate(k => { const Bs = window.__ML.game.scene.getScene('Battle'), s = Bs.enemies[0]; VFX.burst(Bs, s.x, s.y - 30, k); }, k);
// todos los efectos pixelfx a la vez (tipos, estados, curación...): ninguno debe lanzar excepciones
counts.pfxAll = await page.evaluate(() => { const Bs = window.__ML.game.scene.getScene('Battle'), s = Bs.enemies[0]; return window.PFX.keys.filter(k => k !== 'DEATH').map(k => VFX.fx(Bs, k, s, { text:'99!' })).filter(d => d > 0).length; });
await page.screenshot({ path:path.join(OUT, 'vfx-2b-todos.png') }); await page.evaluate(() => window.PFX.clear(window.__ML.game.scene.getScene('Battle')));   // SwiftShader no aguanta 18 a la vez durante segundos
await sceneWait(page, 1200);
// 3) muerte en bloques, curación verde, resurrección dorada y «¡Fallo!»
page.evaluate(() => { const Bs = window.__ML.game.scene.getScene('Battle'), [a, b, c] = Bs.enemies; return enemyFaint(Bs, b); });
await page.evaluate(() => { const Bs = window.__ML.game.scene.getScene('Battle'), [a, b, c] = Bs.enemies;
  VFX.burst(Bs, a.x, a.y - 10, 'heal'); VFX.fx(Bs, 'HEAL', a); VFX.fx(Bs, 'REVIVE', c); VFX.fx(Bs, 'ST_SLEEP', c); dnum(Bs, a.x, a.y - a.displayHeight * .55, '+24', 'heal');
  VFX.burst(Bs, c.x, c.y - 10, 'revive'); dnum(Bs, c.x, c.y - c.displayHeight * .9, '+30', 'rev'); dnum(Bs, c.x, c.y - c.displayHeight * .4, '¡Fallo!', 'res'); });
await page.waitForTimeout(350); counts.death = await px(); await page.screenshot({ path:path.join(OUT, 'vfx-3-muerte-cura.png') });
await sceneWait(page, 2300);   // los pixelfx duran hasta 1,6 s + 0,3 s de salida
counts.leftover = await px();
// 4) ronda real en automático (play() con los eventos de verdad) hasta el final del combate
await page.evaluate(() => { const Bs = window.__ML.game.scene.getScene('Battle'); Bs.enemies[1].setAlpha(1); window.__ML.G.auto = true; window.__ML.G.speed = 4; });
await page.keyboard.press('ArrowDown'); for (let i = 0; i < 7; i++){ await page.keyboard.press('ArrowDown'); }
let ended = false;
for (let i = 0; i < 240 && !ended; i++){ await page.keyboard.press('z'); await page.waitForTimeout(500); ended = await page.evaluate(() => !window.__ML.game.scene.isActive('Battle')); }
console.log('combate auto terminado:', ended, '· partículas', counts);
await page.close();

// 5) móvil: Pixel 7 emulado, combate abierto, el centro de cada botón del #pad cae sobre el propio botón
const mob = await open({ ...devices['Pixel 7'] });
const pad = await mob.evaluate(() => { document.body.classList.add('touch'); return [...document.querySelectorAll('#pad button, #dpad')].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { id:b.id || b.dataset.k || b.dataset.x, ok:!!hit && (hit === b || b.contains(hit)) }; }); });
const before = await mob.evaluate(() => document.querySelectorAll('#menu .sel, #menu [aria-selected="true"]').length ? document.querySelector('#menu')?.innerHTML : document.querySelector('#menu')?.innerHTML);
await mob.locator('#dpad').tap({ position:{ x:40, y:70 } }).catch(e => errors.push('tap dpad ' + e.message));   // abajo en la cruceta
await mob.waitForTimeout(400);
const after = await mob.evaluate(() => document.querySelector('#menu')?.innerHTML);
await mob.screenshot({ path:path.join(OUT, 'vfx-4-movil.png') });
console.log('pad:', JSON.stringify(pad), '· el menú cambió con el toque:', before !== after);
const padOk = pad.length > 0 && pad.every(p => p.ok);
console.log('errors', errors.length ? errors : 'none');
await browser.close().catch(() => {}); srv.close();
process.exit(errors.length || !padOk || counts.crit < 2 || counts.leftover || counts.pfxCrit < 2 || counts.pfxAll < (PRESET === 'alto' || PRESET === 'medio' ? 18 : 17) ? 1 : 0);
