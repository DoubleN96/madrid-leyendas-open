// node tests/party-check.mjs <outDir> [preset=alto] — party JRPG slice: town, party battle (attack, skill, foe hit), victory, dungeon, bestiary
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
const page = await browser.newPage({ viewport:{ width:VWp, height:VHp }, hasTouch:mobile, isMobile:mobile, deviceScaleFactor:DSF, reducedMotion:'reduce' });
page.setDefaultTimeout(300000);   // capturas a 3x en swiftshader: tardan
const SAVE = { map:'tetuan', x:12, y:6, dir:'down', party:[{ sp:'farolin', lvl:12, xp:1728, moves:['empujon', 'calada', 'collejon'], status:null, hp:40 }], box:[], money:800,
  bag:{ cromo:5, bocata:2 }, flags:{ starter:1, starterId:'farolin', 'beat:hugo1':1, 'talk:leandro_casa':1, 'beat:leandro':1 }, badges:[], seen:{ ratilla:1, palomo:1, excelin:1, canita:1, vapin:1 }, caught:{ farolin:1, ratilla:1, palomo:1 }, lastHeal:null, steps:0 };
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
await page.goto(url, { timeout:300000 }); await page.waitForFunction(() => window.__ML && document.querySelector('#menu'), null, { timeout:300000 });
await tap('a'); await page.waitForFunction(() => window.__ML.game.scene.getScene('World')?.player, null, { timeout:120000 });
stats.town = await shot('01-pueblo-tetuan', 4000);
page.evaluate(() => runBattle(window.__ML.game.scene.getScene('World'), { wild:newMon('ratilla', 6) })).catch(e => console.log('battle err', e.message));
const menuHas = re => page.evaluate(r => new RegExp(r).test(document.getElementById('menu')?.textContent || ''), re.source);
const waitMenu = async (re, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms){ if (await menuHas(re)) return true; if (await page.evaluate(() => !!document.getElementById('dlg'))) await tap('a'); await page.waitForTimeout(250); } return false; };
await waitMenu(/Atacar/); stats.battle = await shot('02-combate-grupo', 1500);   // v2: órdenes por héroe, sin menú Luchar/Huir
// Nico: Atacar → first target
await waitMenu(/Atacar/); await shot('03-ordenes', 500); await tap('a'); await page.waitForTimeout(300); if (await menuHas(/Nv/)) await tap('a');
// Beni: Habilidad → first skill (all foes or one)
await waitMenu(/Atacar/); await tap('down'); await tap('a'); await page.waitForTimeout(300); await tap('a'); await page.waitForTimeout(300); if (await menuHas(/Nv/)) await tap('a');
// Leandro: Habilidad → Dividendo
await waitMenu(/Atacar/); await tap('down'); await tap('a'); await page.waitForTimeout(300); await tap('a'); await page.waitForTimeout(300); if (await menuHas(/Nv/)) await tap('a');
// starter: Atacar
await waitMenu(/Atacar/, 5000) && (await tap('a'), await page.waitForTimeout(300), (await menuHas(/Nv/)) && await tap('a'));
for (let i = 0; i < 14; i++){ await page.waitForTimeout(450); await page.screenshot({ path:path.join(OUT, `04-turno-${String(i).padStart(2, '0')}.png`) }); if (await page.evaluate(() => !!document.getElementById('dlg'))) await tap('a'); }
log('shot 04-turno-*');
// finish: keep attacking
const t0 = Date.now(); while (Date.now() - t0 < 240000 && await page.evaluate(() => window.__ML.game.scene.isActive('Battle'))){
  if (await page.evaluate(() => /Victoria/.test(document.getElementById('dlg')?.textContent || ''))) await shot('05-victoria', 300);
  if (await menuHas(/Huir/)) { await tap('a'); continue; }
  await tap('a'); await page.waitForTimeout(250); }
for (let k = 0; k < 40 && await page.evaluate(() => !!(document.getElementById('dlg') || document.getElementById('menu'))); k++){ await tap('a'); await page.waitForTimeout(250); }
log('battle closed', !(await page.evaluate(() => window.__ML.game.scene.isActive('Battle'))), await page.evaluate(() => JSON.stringify((G.heroes || G.team || []).map(m => [m.id || m.sp, m.lvl, m.hp]))));
await page.evaluate(() => window.__ML.game.scene.getScene('World').loadMap('gym_julian', 9, 10, 'up')); stats.dungeon = await shot('06-mazmorra-metro', 4000);
await page.evaluate(() => window.__ML.game.scene.getScene('World').loadMap('gym_octavio', 9, 8, 'up')); stats.throne = await shot('08-salon-trono', 4000);
for (const d of ['left', 'left', 'up', 'up']) await tap(d, 260); await shot('09-grupo-en-fila', 1500);
await page.evaluate(() => window.__ML.game.scene.getScene('World').loadMap('casa', 10, 6, 'up')); stats.casa = await shot('07-piso', 3500);
log('stats', JSON.stringify(stats));
log('errors', errors.length ? errors : 'none'); log('layout', issues.length ? issues : 'ok');
await browser.close(); srv.close(); process.exit(errors.length || issues.length ? 1 : 0);
