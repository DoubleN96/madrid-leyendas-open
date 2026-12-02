// node tests/chapter-shots.mjs <outDir> [preset=alto] — capturas HD-2D por capítulo: un pueblo, una mazmorra y el jefe en combate.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const SITE = new URL('../site/', import.meta.url).pathname, OUT = path.resolve(process.argv[2] || 'shots-capitulos'), PRESET = process.argv[3] || 'alto';
fs.mkdirSync(OUT, { recursive:true });
const TYPES = { js:'text/javascript', mjs:'text/javascript', html:'text/html', ogg:'audio/ogg', json:'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH, args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport:{ width:960, height:720 }, reducedMotion:'reduce' });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|404/.test(m.text()) && errors.push(m.text()));
await page.addInitScript(p => { try { localStorage.setItem('ml.gfx', p); localStorage.setItem('ml.music', '0'); localStorage.removeItem('madridleyendas.save.v1'); } catch {} }, PRESET);
const enter = async () => {   // partida nueva limpia (cada capítulo empieza de cero: el combate del jefe se deja a medias)
  await page.goto(`http://127.0.0.1:${srv.address().port}/`, { timeout:600000 });
  await page.waitForFunction(() => window.__ML && document.querySelector('#menu'), null, { timeout:600000 });
  await page.keyboard.press('z'); await page.waitForTimeout(500);
  for (let i = 0; i < 12 && await page.evaluate(() => !!document.getElementById('slide')); i++){ await page.keyboard.press('z'); await page.waitForTimeout(150); }
  await page.waitForFunction(() => window.__ML.game.scene.getScene('World')?.player, null, { timeout:600000 }); };
// capítulo → [pueblo, mazmorra, npc del jefe, héroes, nivel]
const CH = { ch3:['lavapies', 'gym_saul', 'boss_vecino_silencio', ['nico', 'soraya', 'leandro', 'beni'], 17], ch4:['penafria', 'escuelas', 'boss_presupuesto', ['nico', 'vera', 'lola', 'soraya'], 20],
  ch5:['sol', 'palacio', 'octavio', ['nico', 'vera', 'lola', 'soraya'], 24], ch6:['moncloa', 'gym_ariel', 'boss_general_agenda', ['nico', 'vera', 'lola', 'octavio'], 28],
  ch7:['torrevieja', 'laguna', 'boss_almirante', ['nico', 'vera', 'lola', 'soraya'], 32], ch8:['bali', 'arrecife', 'boss_coronel_monzon', ['nico', 'vera', 'lola', 'fermin'], 35],
  ch9:['verbena', 'torre_6', 'boss_dia_uno_1', ['nico', 'vera', 'hugo', 'lola'], 42] };
const only = (process.env.CH || '').split(',').filter(Boolean);
const arrival = id => page.evaluate(id => { const m = MAPS[id]; if (m.epilogue) return [m.epilogue.x, m.epilogue.y]; const w = Object.values(MAPS).flatMap(o => o.warps || []).find(w => w.to === id); return [w.tx, w.ty]; }, id);
const waitMenu = async () => { for (let t = 0; t < 80 && !(await page.evaluate(() => /Atacar/.test(document.getElementById('menu')?.textContent || ''))); t++){ await page.keyboard.press('z'); await page.waitForTimeout(400); } };
for (const [ch, [town, dun, boss, heroes, lvl]] of Object.entries(CH)){
  if (only.length && !only.includes(ch)) continue;
  await enter();
  await page.evaluate(([hs, l]) => { const G = window.__ML.G; G.heroes = hs.map(id => newHero(id, l)); G.heroes.forEach(healHero); G.flags.campeon = 1; }, [heroes, lvl]);
  for (const [k, m] of [['pueblo', town], ['mazmorra', dun]]){
    const [x, y] = await arrival(m);
    await page.evaluate(([m, x, y]) => window.__ML.game.scene.getScene('World').loadMap(m, x, y, 'up'), [m, x, y]);
    await page.waitForTimeout(6000); await page.screenshot({ path:path.join(OUT, `${ch}-${k}-${m}.png`), timeout:300000 }); console.log(ch, k, m);
  }
  page.evaluate(b => runBattle(window.__ML.game.scene.getScene('World'), { trainer:STORY.npcs[b], id:b }), boss).catch(e => errors.push(e.message));
  await waitMenu(); await page.waitForTimeout(2500);
  await page.screenshot({ path:path.join(OUT, `${ch}-jefe-${boss}.png`), timeout:300000 }); console.log(ch, 'jefe', boss);
}
console.log('errors', errors.length ? errors : 'none');
await browser.close().catch(() => {}); srv.close(); process.exit(errors.length ? 1 : 0);
