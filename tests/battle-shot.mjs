// node tests/battle-shot.mjs <outDir> [preset=alto] — combates de 5 bichos y de jefe en persona, con volcado de los sprites enemigos (posición, alpha, cámara).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const SITE = new URL('../site/', import.meta.url).pathname, OUT = path.resolve(process.argv[2] || 'shots-heroes'), PRESET = process.argv[3] || 'alto';
fs.mkdirSync(OUT, { recursive:true });
const TYPES = { js:'text/javascript', mjs:'text/javascript', html:'text/html', ogg:'audio/ogg', json:'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH, args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const [VWp, VHp] = (process.argv[4] || '960x720').split('x').map(Number), mobile = !!process.env.TOUCH || VWp < VHp;   // p. ej. 448x997 con DSF=3 (Pixel 10 Pro XL)
const page = await browser.newPage({ viewport:{ width:VWp, height:VHp }, hasTouch:mobile, isMobile:mobile, deviceScaleFactor:+process.env.DSF || 1, reducedMotion:'reduce' });   // sin animación de despliegue: en swiftshader se queda congelada en el primer fotograma
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|404/.test(m.text()) && errors.push(m.text()));
await page.addInitScript(p => { try { localStorage.setItem('ml.gfx', p); localStorage.setItem('ml.music', '0'); localStorage.removeItem('madridleyendas.save.v1'); } catch {} }, PRESET);
await page.goto(`http://127.0.0.1:${srv.address().port}/`, { timeout:600000 });
await page.waitForFunction(() => window.__ML && document.querySelector('#menu'), null, { timeout:600000 });
await page.keyboard.press('z'); await page.waitForTimeout(500);
for (let i = 0; i < 12 && await page.evaluate(() => !!document.getElementById('slide')); i++){ await page.keyboard.press('z'); await page.waitForTimeout(150); }
await page.waitForFunction(() => window.__ML.game.scene.getScene('World')?.player, null, { timeout:600000 });
await page.evaluate(() => { const G = window.__ML.G; G.heroes = ['nico', 'beni', 'leandro', 'vera'].map(id => newHero(id, 18)); G.heroes.forEach(healHero); window.__ML.game.scene.getScene('World').loadMap('lavapies', 12, 8, 'down'); });
await page.waitForTimeout(3000);
const dump = () => page.evaluate(() => { const B = window.__ML.game.scene.getScene('Battle'), c = B.cameras.main;
  return { cam:[c.zoom, c.scrollX | 0, c.scrollY | 0, c.visible], en:(B.enemies || []).map(s => [s.texture.key, s.x | 0, s.y | 0, +s.alpha.toFixed(2), s.visible, +s.scaleX.toFixed(2), s.depth]) }; });
const waitMenu = async () => { for (let t = 0; t < 60 && !(await page.evaluate(() => /Atacar/.test(document.getElementById('menu')?.textContent || ''))); t++){ await page.keyboard.press('z'); await page.waitForTimeout(400); } };
const settled = () => page.waitForFunction(() => { const B = window.__ML.game.scene.getScene('Battle'); return (B.enemies || []).every(s => s.alpha > .99) && B.cameras.main.zoom < 1.01; }, null, { timeout:180000, polling:500 }).catch(() => console.log('not settled'));   // con swiftshader un fotograma tarda segundos: las entradas tardan en terminar
const fight2 = async (name, js) => { page.evaluate(js).catch(e => errors.push(e.message)); await waitMenu(); await settled();
  await page.screenshot({ path:path.join(OUT, name + '.png'), timeout:300000 }); console.log(name, JSON.stringify(await dump()));
  await page.evaluate(() => { const B = window.__ML.game.scene.getScene('Battle'); (B.enemies || []).forEach(s => { s.mon.hp = 0; }); });
  for (let t = 0; t < 200 && await page.evaluate(() => window.__ML.game.scene.isActive('Battle') || !!document.getElementById('dlg')); t++){ await page.keyboard.press('z'); await page.waitForTimeout(250); } };
await fight2('jefe', () => runBattle(window.__ML.game.scene.getScene('World'), { trainer:STORY.npcs.julian, id:'julian' }));
// grupo de 5 por el flujo normal: un entrenador de prueba con 5 bichos (comprueba que caben las 5 posiciones ENEMY_X)
await fight2('cinco', () => { STORY.npcs.__prueba5 = { cast:'decreto', name:'PRUEBA', trainer:{ party:['ratalcantarilla', 'charquito', 'osazo', 'vapin', 'mimo'].map(s => [s, 20]) } };
  return runBattle(window.__ML.game.scene.getScene('World'), { trainer:STORY.npcs.__prueba5, id:'__prueba5' }); });
console.log('errors', errors.length ? errors : 'none');
await browser.close().catch(() => {}); srv.close(); process.exit(errors.length ? 1 : 0);
