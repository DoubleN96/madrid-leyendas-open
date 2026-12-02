// node tests/hd2d-check.mjs <outDir> [preset=alto] [WxH=960x720]
// HD-2D graphics check driven by real key presses: title → Tetuán → wild battle (attack VFX) → gym 1.
// Fails on console/page errors, overlapping UI panels or text under 10px. Prints HD2D.stats() per scene.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const SITE = new URL('../site/', import.meta.url).pathname;
const OUT = path.resolve(process.argv[2] || 'shots-hd2d'), PRESET = process.argv[3] || 'alto';
const [VWp, VHp] = (process.argv[4] || '960x720').split('x').map(Number), mobile = !!process.env.TOUCH || VWp < VHp, DSF = +process.env.DSF || 1;   // TOUCH=1 fuerza mando táctil (p. ej. móvil en horizontal)
fs.mkdirSync(OUT, { recursive:true });
const TYPES = { js:'text/javascript', mjs:'text/javascript', html:'text/html', ogg:'audio/ogg', json:'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
const url = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH, args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport:{ width:VWp, height:VHp }, hasTouch:mobile, isMobile:mobile, deviceScaleFactor:DSF });
page.setDefaultTimeout(300000);   // capturas a 3x en swiftshader: tardan
const SAVE = { map:'tetuan', x:12, y:6, dir:'down', party:[{ sp:'farolin', lvl:12, xp:1728, moves:['empujon', 'calada', 'collejon'], status:null, hp:40 }], box:[], money:800,
  bag:{ cromo:5, bocata:2 }, flags:{ starter:1, starterId:'farolin', 'beat:hugo1':1, 'talk:leandro_casa':1 }, badges:[], seen:{ ratilla:1, palomo:1, excelin:1, canita:1, vapin:1 }, caught:{ farolin:1, ratilla:1, palomo:1 }, lastHeal:null, steps:0 };
await page.addInitScript(([p, s]) => { try { localStorage.setItem('ml.gfx', p); localStorage.setItem('ml.music', '0'); localStorage.setItem('madridleyendas.save.v1', s); } catch {} }, [PRESET, JSON.stringify(SAVE)]);
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|404/.test(m.text()) && errors.push(m.text()));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const K = { a:'z', b:'x', up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight', start:'m' };
const tap = async (k, ms = 40) => { await page.keyboard.down(K[k]); await page.waitForTimeout(ms); await page.keyboard.up(K[k]); await page.waitForTimeout(60); };
const layout = () => page.evaluate(() => {   // overlapping panels + unreadable text
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden' && !e.hidden; };
  const panels = [...document.querySelectorAll('#ui > .panel, #ui > #menu, #ui > #dlg')].filter(vis), bad = [];
  for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++){ const a = panels[i].getBoundingClientRect(), b = panels[j].getBoundingClientRect();
    if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2 && !(panels[i].id === 'menu' && panels[j].id === 'dlg') && !(panels[i].id === 'dlg' && panels[j].id === 'menu')) bad.push(`overlap ${panels[i].id || panels[i].className} / ${panels[j].id || panels[j].className}`); }
  for (const e of document.querySelectorAll('#ui *')) if (vis(e) && e.childNodes[0]?.nodeType === 3 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 10) bad.push('tiny text: ' + e.textContent.trim().slice(0, 20));
  const W = document.getElementById('wrap').getBoundingClientRect();
  for (const p of panels){ const r = p.getBoundingClientRect(); if (r.left < W.left - 1 || r.right > W.right + 1 || r.top < W.top - 1 || r.bottom > W.bottom + 1) bad.push('off screen: ' + (p.id || p.className)); }
  const ctl = [...document.querySelectorAll('#pad button, #dpad')].filter(vis).map(e => [e.id, e.getBoundingClientRect()]);   // UI tapada por el mando táctil
  for (const p of panels){ const a = p.getBoundingClientRect(); for (const [id, b] of ctl) if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) bad.push(`under pad ${id}: ${p.id || p.className}`); }
  for (const [id, b] of ctl) if (Math.min(b.width, b.height) < 48) bad.push('small touch target: ' + id);
  return bad; });
const issues = [];
const shot = async (n, settle = 2500) => { await page.waitForTimeout(settle); await page.screenshot({ path:path.join(OUT, n + '.png') });
  const st = await page.evaluate(() => window.HD2D?.stats?.() || null), lay = await layout(); issues.push(...lay.map(x => n + ': ' + x));
  log('shot', n, JSON.stringify(st), lay.length ? lay : ''); return st; };
const stats = {};
await page.goto(url, { timeout:300000 }); await page.waitForFunction(() => window.__ML && document.querySelector("#menu"), null, { timeout:120000 });
stats.title = await shot('01-title', 4000);
await tap('a'); await page.waitForFunction(() => window.__ML.game.scene.getScene('World')?.player, null, { timeout:60000 });
stats.world = await shot('02-tetuan', 4000);
for (const d of ['right', 'right', 'right', 'down']) await tap(d, 260);
stats.walk = await shot('03-tetuan-walk', 1500);
// wild battle through the game's own entry point
page.evaluate(() => runBattle(window.__ML.game.scene.getScene('World'), { wild:newMon('ratilla', 11) })).catch(() => {});
await page.waitForTimeout(700); await page.screenshot({ path:path.join(OUT, '04-battle-intro.png') }); log('shot 04-battle-intro');
const until = async (f, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms){ if (await page.evaluate(f)) return true; await tap('a'); await page.waitForTimeout(250); } return false; };
await until(() => /Luchar/.test(document.getElementById('menu')?.textContent || ''));
stats.battle = await shot('05-battle-menu', 1500);
// three different attacks (move 0, 1, 2), a burst of frames for each
for (let mv = 0; mv < 3; mv++){
  await until(() => /Luchar/.test(document.getElementById('menu')?.textContent || ''), 60000);
  await tap('a'); await page.waitForTimeout(300); for (let k = 0; k < mv; k++) await tap('down'); await tap('a');
  await page.waitForFunction(() => /usa /.test(document.getElementById('dlg')?.textContent || ''), null, { timeout:30000 }).catch(() => {});
  await tap('a');
  for (let i = 0; i < 4; i++){ await page.waitForTimeout(250); await page.screenshot({ path:path.join(OUT, `06-attack${mv}-${i}.png`) }); }
  log('shot 06-attack' + mv);
}
// leave the battle: Huir from the command menu (retry), tapping through dialogue
const t0 = Date.now(); while (Date.now() - t0 < 240000 && await page.evaluate(() => !!document.getElementById('bme'))){
  const m = await page.evaluate(() => document.getElementById('menu')?.textContent || '');
  if (/Huir/.test(m)){ for (let k = 0; k < 3; k++) await tap('down'); }
  await tap('a'); await page.waitForTimeout(300); }
for (let k = 0; k < 80 && await page.evaluate(() => !!(document.getElementById('dlg') || document.getElementById('menu') || window.__ML.game.scene.isActive('Battle'))); k++){ await tap('a'); await page.waitForTimeout(250); }
log('battle closed', !(await page.evaluate(() => window.__ML.game.scene.isActive('Battle'))));
await page.evaluate(() => { const w = window.__ML.game.scene.getScene('World'); w.loadMap('gym_julian', 9, 10, 'up'); });   // gym_leandro (9,11) tumbaba el renderizador tras el combate
stats.gym = await shot('07-mazmorra', 4000);
await tap('start'); stats.menu = await shot('08-menu', 1200);
await tap('down'); await tap('down'); await tap('a'); stats.album = await shot('10-album', 1500);
for (let k = 0; k < 2; k++) await tap('right'); await shot('10-album-ratilla', 800); await tap('b'); await tap('b');
await page.evaluate(() => window.__ML.game.scene.getScene('World').loadMap('casa', 10, 6, 'up')); stats.casa = await shot('11-casa', 4000);
await page.evaluate(() => window.__ML.game.scene.getScene('World').loadMap('casa', 16, 4, 'up')); await shot('11-casa-cuarto', 3000);
if (process.env.LANDMARKS) for (const [id, dx] of [['castellana', 6], ['salamanca', 6], ['moncloa', 6], ['azca', 12], ['sol', 0]]){
  await page.evaluate(([id, dx]) => { const m = MAPS[id], W = m.tiles[0].length; let x = Math.min(W - 2, (W >> 1) + dx), y = 1;
    while (y < m.tiles.length - 1 && '#^T~fLBSWCD'.includes(m.tiles[y][x])) y++;
    window.__ML.game.scene.getScene('World').loadMap(id, x, y, 'up'); }, [id, dx]);
  stats[id] = await shot('09-' + id, 4000); }
log('stats', JSON.stringify(stats));
log('errors', errors.length ? errors : 'none'); log('layout', issues.length ? issues : 'ok');
await browser.close(); srv.close(); process.exit(errors.length || issues.length ? 1 : 0);
