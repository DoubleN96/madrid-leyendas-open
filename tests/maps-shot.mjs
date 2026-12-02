// node tests/maps-shot.mjs <outDir> [preset=medio] [WxH=960x720] map1 map2 … — one browser session, one screenshot per map (player near the map centre)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const SITE = new URL('../site/', import.meta.url).pathname, [OUTa, PRESET = 'medio', WH = '960x720', ...IDS] = process.argv.slice(2), OUT = path.resolve(OUTa);
const [VWp, VHp] = WH.split('x').map(Number); fs.mkdirSync(OUT, { recursive:true });
const TYPES = { js:'text/javascript', mjs:'text/javascript', html:'text/html', json:'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH, args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport:{ width:VWp, height:VHp }, isMobile:VWp < VHp, hasTouch:VWp < VHp, reducedMotion:'reduce' });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|404/.test(m.text()) && errors.push(m.text()));
await page.addInitScript(p => { try { localStorage.setItem('ml.gfx', p); localStorage.setItem('ml.music', '0'); localStorage.removeItem('madridleyendas.save.v1'); } catch {} }, PRESET);
await page.goto(`http://127.0.0.1:${srv.address().port}/`, { timeout:600000 });
await page.waitForFunction(() => window.__ML && document.querySelector('#menu'), null, { timeout:600000 });
await page.keyboard.press('z'); await page.waitForTimeout(500);
for (let i = 0; i < 12 && await page.evaluate(() => !!document.getElementById('slide')); i++){ await page.keyboard.press('z'); await page.waitForTimeout(150); }
await page.waitForFunction(() => window.__ML.game.scene.getScene('World')?.player, null, { timeout:600000 });
for (const id of IDS){
  const ok = await page.evaluate(id => { const m = MAPS[id]; if (!m) return false; const H = m.tiles.length, W = m.tiles[0].length, open = (x, y) => !'#^T~fLBSWCDGPM'.includes(m.tiles[y]?.[x] ?? 'W');
    let best = null; for (let r = 0; r < W + H && !best; r++) for (let y = 0; y < H && !best; y++) for (let x = 0; x < W && !best; x++) if (Math.abs(x - (W >> 1)) + Math.abs(y - (H >> 1)) === r && open(x, y)) best = [x, y];
    window.__ML.game.scene.getScene('World').loadMap(id, ...(best || [W >> 1, H >> 1]), 'up'); return true; }, id);
  if (!ok){ console.log('missing', id); continue; }
  await page.waitForTimeout(4000); await page.screenshot({ path:path.join(OUT, id + '.png'), timeout:300000 }); console.log('shot', id);
}
console.log('errors', errors.length ? errors.slice(0, 5) : 'none');
await browser.close().catch(() => {}); srv.close(); process.exit(errors.length ? 1 : 0);
