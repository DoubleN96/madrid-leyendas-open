// node tests/music-check.mjs — comprueba la cadena de pistas: todas las de MUSIC_OF/bossMusic existen, el cruce no reinicia la misma pista y retoma posición.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const SITE = new URL('../site/', import.meta.url).pathname;
const TYPES = { js:'text/javascript', html:'text/html', ogg:'audio/ogg', json:'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH, args:['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport:{ width:640, height:480 } }); const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'warning' && /music/.test(m.text()) && errors.push(m.text()));
await page.addInitScript(() => { try { localStorage.setItem('ml.gfx', 'bajo'); localStorage.setItem('ml.music', '1'); } catch {} });
await page.goto(`http://127.0.0.1:${srv.address().port}/`, { timeout:300000 }); await page.waitForFunction(() => window.__ML && typeof Music !== 'undefined', null, { timeout:300000 });
const r = await page.evaluate(async () => {
  const names = new Set(Object.keys(MAPS).map(mapMusic)); ['boss_final', 'boss_torre', 'gym', 'boss', 'champion', 'villain', 'battle', 'victory', 'sad', 'inn', 'capitulo', 'ending', 'title'].forEach(n => names.add(n));
  const bad = []; for (const n of names){ const ok = await fetch(`music/${n}.ogg`).then(x => x.ok && x.headers.get('content-type')); if (!ok) bad.push(n); }
  await Music.play('calle'); const a = Music.src; await new Promise(r => setTimeout(r, 1500)); await Music.play('calle'); const same = Music.src === a;   // no reinicia
  await Music.play('parque'); await new Promise(r => setTimeout(r, 300)); const crossed = Music.name === 'parque' && Music.pos.calle > 1;   // guarda por dónde iba
  return { tracks:[...names].length, bad, same, crossed, ctx:Music.ctx().state };
});
console.log(JSON.stringify(r), errors.length ? errors : 'sin errores'); await browser.close(); srv.close(); process.exit(r.bad.length || !r.same || !r.crossed || errors.length ? 1 : 0);
