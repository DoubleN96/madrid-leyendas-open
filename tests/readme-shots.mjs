// node tests/readme-shots.mjs <outDir> [WxH=1280x720] — the screenshots used in README/docs (title, intro, towns, dungeons, bosses, epilogue).
// Needs Playwright (npm install) and CHROME_PATH if you want your own Chromium. Slow on software GL: ~5-8 min.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const SITE = new URL('../site/', import.meta.url).pathname, OUT = path.resolve(process.argv[2] || 'shots-readme');
const [W, H] = (process.argv[3] || '1280x720').split('x').map(Number);
fs.mkdirSync(OUT, { recursive:true });
const TYPES = { js:'text/javascript', mjs:'text/javascript', html:'text/html', ogg:'audio/ogg', json:'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH || undefined, args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport:{ width:W, height:H }, reducedMotion:'reduce' });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|404/.test(m.text()) && errors.push(m.text()));
await page.addInitScript(() => { try { localStorage.setItem('ml.gfx', 'alto'); localStorage.setItem('ml.music', '0'); localStorage.removeItem('madridleyendas.save.v1'); } catch {} });
const shot = async n => { await page.screenshot({ path:path.join(OUT, n + '.png'), timeout:300000 }); console.log('shot', n); };
await page.goto(`http://127.0.0.1:${srv.address().port}/`, { timeout:600000 });
await page.waitForFunction(() => window.__ML && document.querySelector('#menu'), null, { timeout:600000 });
await page.waitForTimeout(4000); await shot('01-title');
await page.keyboard.press('z'); await page.waitForTimeout(1500); await shot('02-intro');
for (let i = 0; i < 14 && await page.evaluate(() => !!document.getElementById('slide')); i++){ await page.keyboard.press('z'); await page.waitForTimeout(150); }
await page.waitForFunction(() => window.__ML.game.scene.getScene('World')?.player, null, { timeout:600000 });
await page.waitForTimeout(6000); await shot('03-home');
await page.evaluate(() => { const G = window.__ML.G; G.heroes = ['nico', 'beni', 'leandro', 'soraya'].map(id => newHero(id, 14)); G.heroes.forEach(healHero); G.flags.campeon = 1; });
const arrival = id => page.evaluate(id => { const m = MAPS[id]; if (m.epilogue) return [m.epilogue.x, m.epilogue.y]; const w = Object.values(MAPS).flatMap(o => o.warps || []).find(w => w.to === id); return [w.tx, w.ty]; }, id);
const go = async (map, name) => { const [x, y] = await arrival(map); await page.evaluate(([m, x, y]) => window.__ML.game.scene.getScene('World').loadMap(m, x, y, 'up'), [map, x, y]); await page.waitForTimeout(6000); await shot(name); };
if (!process.env.BOSSES){ await go('tetuan', '04-tetuan'); await go('cloacas', '05-cloacas'); await go('chamberi', '06-chamberi'); await go('lavapies', '07-lavapies');
await page.evaluate(() => { const G = window.__ML.G; G.heroes = ['nico', 'vera', 'lola', 'soraya'].map(id => newHero(id, 30)); G.heroes.forEach(healHero); });
await go('sol', '08-sol'); await go('palacio', '09-palacio'); await go('torrevieja', '10-torrevieja'); await go('bali', '11-bali'); await go('arrecife', '12-arrecife'); await go('torre_6', '13-torre'); await go('verbena', '14-verbena'); }
const waitMenu = async () => { for (let t = 0; t < 80 && !(await page.evaluate(() => /Atacar/.test(document.getElementById('menu')?.textContent || ''))); t++){ await page.keyboard.press('z'); await page.waitForTimeout(400); } };
const bosses = [['rata_reina', '20-boss-rata-reina'], ['vecino_silencio', '21-boss-vecino'], ['general_agenda', '22-boss-general'], ['almirante', '23-boss-almirante'], ['dia_uno_1', '24-boss-final']];
const only = (process.env.BOSSES || '').split(',').filter(Boolean);
for (const [b, name] of bosses){
  if (only.length && !only.includes(b)) continue;
  await go(b === 'rata_reina' ? 'cloacas' : 'tetuan', 'tmp');
  const id = await page.evaluate(b => Object.keys(STORY.npcs).find(k => STORY.npcs[k].boss === b) || ('boss_' + b), b);
  page.evaluate(id => runBattle(window.__ML.game.scene.getScene('World'), { trainer:STORY.npcs[id], id }), id).catch(e => errors.push(e.message));
  await waitMenu(); await page.waitForTimeout(2500); await shot(name);
  await page.reload({ timeout:600000 }); await page.waitForFunction(() => window.__ML && document.querySelector('#menu'), null, { timeout:600000 });
  await page.keyboard.press('z'); await page.waitForTimeout(500);
  for (let i = 0; i < 14 && await page.evaluate(() => !!document.getElementById('slide')); i++){ await page.keyboard.press('z'); await page.waitForTimeout(150); }
  await page.waitForFunction(() => window.__ML.game.scene.getScene('World')?.player, null, { timeout:600000 });
  await page.evaluate(() => { const G = window.__ML.G; G.heroes = ['nico', 'vera', 'lola', 'soraya'].map(id => newHero(id, 40)); G.heroes.forEach(healHero); G.flags.campeon = 1; });
}
fs.rmSync(path.join(OUT, 'tmp.png'), { force:true });
console.log('errors', errors.length ? errors : 'none');
await browser.close().catch(() => {}); srv.close(); process.exit(0);
