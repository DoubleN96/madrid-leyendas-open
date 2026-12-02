// node tests/playtest.mjs [url]  — headless playtest driven by real key presses.
// It walks with BFS to each target and talks/battles through the whole story; some long
// grinding stretches are shortcut by levelling the party (marked "SHORTCUT" in the log).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const SITE = new URL('../site/', import.meta.url).pathname, SHOTS = new URL('./shots/', import.meta.url).pathname;
fs.mkdirSync(SHOTS, { recursive:true });
let url = process.argv[2];
if (!url){ const srv = http.createServer((q,r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html')); fs.readFile(f, (e,d) => { if (e){ r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html'}); r.end(d); }); }).listen(0); url = `http://127.0.0.1:${srv.address().port}/`; }
const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport:{ width:960, height:720 } });
if (!process.env.GFX) await page.addInitScript(() => { try { localStorage.setItem('ml.gfx','clasico'); } catch {} });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/fonts\.g|AudioContext encountered/.test(m.text()) && errors.push(m.text()));
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const shot = async n => { await page.screenshot({ path: SHOTS + n + '.png' }); log('shot', n); };
const K = { a:'z', b:'x', up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight', start:'m' };
const tap = async (k, ms=40) => { await page.keyboard.down(K[k]); await page.waitForTimeout(ms); await page.keyboard.up(K[k]); await page.waitForTimeout(30); };
const st = () => page.evaluate(() => { const G = window.__ML.G; const menu = document.getElementById('menu');
  return { map:G?.map, x:G?.x, y:G?.y, dlg:!!(document.getElementById('dlg') || document.getElementById('lvwin') || document.getElementById('vicwin') || document.querySelector('#bmsg .log p.cur')), slide:!!document.getElementById('slide'), battle:!!window.__ML.game.scene.isActive('Battle'), busy: !!window.__ML.game.scene.getScene('World')?.busy,
    menu: menu ? [...menu.querySelectorAll('button')].map(b => b.textContent) : null, dis: menu ? [...menu.querySelectorAll('button')].map(b => b.disabled) : null, title: menu?.querySelector('h4')?.textContent || '', text: document.getElementById('dlg')?.textContent || '' }; });
// resolve UI until idle in world; menuPick(state) returns index or null
async function settle(menuPick, maxMs = 120000, need = 6){
  const t0 = Date.now(); let idle = 0;
  while (Date.now() - t0 < maxMs){
    const s = await st();
    if (process.env.DEBUG){ const sig = JSON.stringify([s.map,s.x,s.y,s.title,s.menu?.length,s.text.slice(0,40),s.busy,s.battle]); if (sig !== globalThis.__sig){ globalThis.__sig = sig; log('dbg', sig); } }
    if (s.menu){ let i = menuPick ? menuPick(s) : 0; if (s.dis[i]) i = s.dis.findIndex(d => !d); const cur = await page.evaluate(() => [...document.querySelectorAll('#menu button')].findIndex(b => b.classList.contains('sel'))); for (let k=0;k<((i ?? 0) - cur + s.menu.length) % s.menu.length;k++) await tap('down', 10); await tap('a'); idle = 0; continue; }
    if (s.dlg || s.slide){ await tap('a', 20); idle = 0; continue; }
    if (s.busy || s.battle){ idle = 0; await page.waitForTimeout(60); continue; }
    if (++idle > need) return s; await page.waitForTimeout(80);
  }
  throw new Error('settle timeout');
}
// battle/menu policy. policy.auto = use the «Auto» command; policy.pick(s) can override any menu
const policy = { auto:false, pick:null };
const battlePick = s => {
  const o = policy.pick?.(s); if (o != null) return o;
  if (s.menu.includes('Atacar')) return policy.auto ? s.menu.findIndex(t => /^Auto/.test(t)) : 0;
  if (/Farmacia/.test(s.title)) return s.menu.findIndex(t => /^Salir/.test(t));
  const back = s.menu.findIndex(t => /^(Salir|Volver|Cerrar|No)$/.test(t.trim()));
  return back >= 0 ? back : 0;
};
// BFS path in page, then press keys step by step
async function walkTo(tx, ty, adjacent = false, onMap = null){
  for (let tries = 0; tries < 200; tries++){
    const s = await settle(battlePick, 300000, 1);
    if (onMap && s.map !== onMap) return true;   // ya ha cruzado el warp: no seguir andando en el mapa nuevo
    if (adjacent ? Math.abs(s.x-tx)+Math.abs(s.y-ty) === 1 : (s.x === tx && s.y === ty)) return true;
    const dir = await page.evaluate(([tx,ty,adj]) => {
      const W = window.__ML.game.scene.getScene('World'), G = window.__ML.G;
      const goal = (x,y) => adj ? Math.abs(x-tx)+Math.abs(y-ty) === 1 : x === tx && y === ty;
      const seen = new Map([[G.x+','+G.y, null]]), q = [[G.x,G.y]];
      while (q.length){ const [x,y] = q.shift(); if (goal(x,y)){ let k = x+','+y, first = null; while (seen.get(k)){ first = seen.get(k); k = first.from; } return first ? first.d : null; }
        for (const [d,dx,dy] of [['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]]){ const nx = x+dx, ny = y+dy, k = nx+','+ny;
          if (seen.has(k) || !W.walkable(nx,ny)) continue; const w = W.warpAt(nx,ny); if (w && !(adj ? false : nx === tx && ny === ty)) continue;
          seen.set(k, { from:x+','+y, d }); q.push([nx,ny]); } }
      return 'nopath'; }, [tx,ty,adjacent]);
    if (dir === 'nopath') return false;
    if (!dir) return true;
    await tap(dir, 90); await page.waitForTimeout(110);
  }
  return false;
}
async function face(tx, ty){ const s = await st(); const d = tx > s.x ? 'right' : tx < s.x ? 'left' : ty > s.y ? 'down' : 'up'; await tap(d, 20); await page.waitForTimeout(60); }
async function talkTo(id){
  const pos = await page.evaluate(id => { const W = window.__ML.game.scene.getScene('World'); const n = W.npcs.find(o => o.id === id); return n ? [n.x,n.y] : null; }, id);
  if (!pos) throw new Error('npc not visible: ' + id);
  if (!await walkTo(pos[0], pos[1], true)) throw new Error('no path to ' + id);
  await face(pos[0], pos[1]); await tap('a'); return settle(battlePick, 300000);
}
async function goMap(to){ // walk to the warp leading to map `to`
  if ((await st()).map === to) return;
  const w = await page.evaluate(to => (window.__ML.game.scene.getScene('World').map.warps||[]).find(w => w.to === to), to);
  if (!w) throw new Error(`no warp to ${to} from ${(await st()).map}`);
  await walkTo(w.x, w.y, false, (await st()).map); await page.waitForTimeout(500); await settle(battlePick);
  const s = await st(); if (s.map !== to) throw new Error(`expected ${to}, at ${s.map}`); log('->', to);
}
const levelParty = lvl => page.evaluate(lvl => { for (const h of window.__ML.G.heroes){ if (h.lvl < lvl){ h.lvl = lvl; h.xp = xpFor(lvl); } healHero(h); } }, lvl);
const exportJSON = () => page.evaluate(() => JSON.stringify({ map:window.__ML.G.map, keys:window.__ML.G.keys, heroes:window.__ML.G.heroes.map(h => `${h.id}:${h.lvl}:${h.hp}`), money:window.__ML.G.money, eq:window.__ML.G.heroes.map(h => Object.values(h.eq).join('+')) }));

await page.goto(url + (url.includes('?') ? '' : '')); await page.waitForTimeout(1500);
await shot('01-title');
await tap('a'); await page.waitForTimeout(300); await shot('02-intro');
await settle(battlePick);
await shot('03-casa');
log('state', await exportJSON());
const exportMod = await import(new URL(process.env.ROUTE || './route.mjs', import.meta.url));
const fail = m => { errors.push(m); log('FAIL', m); };
await exportMod.default({ page, log, shot, levelParty, policy, tap, talkTo, goMap, walkTo, settle, battlePick, st, exportJSON, fail });
log('errors', errors.length ? errors : 'none');
await browser.close(); process.exit(errors.length ? 1 : 0);
