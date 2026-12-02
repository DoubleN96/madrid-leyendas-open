// node tests/save-test.mjs [--live] — guardado en la nube: guardar/cargar/conflicto/migración/offline (servidor simulado).
// --live añade la prueba real contra tu backend (requiere CLOUD_URL y CLOUD_KEY rellenos en site/save.js) (dos clientes + RLS con el rol anon). Limpia sus filas al terminar.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import crypto from 'node:crypto';
const dir = new URL('../site/', import.meta.url).pathname, LIVE = process.argv.includes('--live');
const mkctx = () => {
  const ctx = { console, Math, Date, JSON, AbortController, setTimeout, clearTimeout, crypto, document:{ createElement:() => ({ getContext:() => new Proxy({}, { get:() => () => ({ data:[] }) }) }) } };
  vm.createContext(ctx);
  for (const f of ['art.js', 'data.js', 'guion.js', 'story.js', 'maps.js', 'rules.js', 'save.js']) vm.runInContext(fs.readFileSync(dir + f, 'utf8'), ctx, { filename:f });
  return ctx;
};
const mem = () => { const m = new Map(); return { getItem:k => m.has(k) ? m.get(k) : null, setItem:(k, v) => m.set(k, String(v)), removeItem:k => m.delete(k) }; };
// servidor simulado: misma semántica que la tabla (RLS por cabecera x-ml-code, trigger no-rewind, upsert)
const fakeServer = () => {
  const rows = new Map(), srv = { rows, down:false, calls:0, async fetch(url, o){
    srv.calls++; if (srv.down) throw new TypeError('fetch failed');
    const code = o.headers['x-ml-code'], u = new URL(url), res = (st, b) => ({ ok:st < 300, status:st, json:async () => b });
    if (o.method === 'GET'){ const q = u.searchParams.get('code')?.replace('eq.', ''); return res(200, rows.has(q) && q === code ? [rows.get(q)] : []); }
    const b = JSON.parse(o.body); if (b.code !== code) return res(403, {});
    const old = rows.get(b.code); if (!old || b.client_ts >= old.client_ts) rows.set(b.code, b);
    return res(201, [rows.get(b.code)]);
  } }; return srv;
};
const client = (srv, store = mem()) => { const c = mkctx(); c.Cloud = vm.runInContext('Cloud', c); c.Cloud.env.store = store; c.Cloud.env.url = 'http://fake.local/ml_partidas'; c.Cloud.env.fetch = srv.fetch; c.Cloud.env.rnd = n => crypto.randomBytes(n); return c; };
const run = (c, code) => vm.runInContext(code, c);
const game = (c, extra = {}) => { const g = run(c, 'freshGame()'); Object.assign(g, { map:'tetuan', x:3, y:4 }, extra); return g; };
const put = (c, g, ts) => { g.ts = ts; c.Cloud.set('madridleyendas.save.v1', JSON.stringify(g)); c.Cloud.set('ml.cloud.dirty', '1'); };

const srv = fakeServer(), A = client(srv), B = client(srv);
// --- llave: 10 caracteres sin ambiguos, normalización, rechazo de basura
const code = A.Cloud.code(true); assert.match(code, /^[A-HJ-NP-Z2-9]{10}$/); assert.equal(A.Cloud.code(true), code);
assert.equal(A.Cloud.normCode(A.Cloud.pretty(code).toLowerCase()), code); assert.equal(A.Cloud.normCode('abc'), null); assert.equal(A.Cloud.normCode('OOOOOOOOOO'), null);
// --- guardar (A) → cargar desde otro dispositivo (B) con la misma llave
const g = game(A, { money:777, flags:{ 'boss:okupa':1 }, bag:{ bocata:5 } }); put(A, g, 1000);
assert.equal(await A.Cloud.flush(), 'subida'); assert.equal(A.Cloud.get('ml.cloud.dirty'), null); assert.equal(srv.rows.get(code).state.money, 777);
assert.equal(B.Cloud.useCode(code), code); const row = await B.Cloud.pull(); assert.equal(B.Cloud.decide(B.Cloud.local(), row), 'pull');
const got = B.Cloud.adopt(row); assert.equal(got.money, 777); assert.equal(got.bag.bocata, 5); assert.equal(B.Cloud.local().money, 777); assert.equal(got.ts, 1000);
assert.equal(B.Cloud.decide(B.Cloud.local(), await B.Cloud.pull()), 'same');
// --- otra llave no ve la partida
const C = client(srv); C.Cloud.code(true); assert.equal(await C.Cloud.pull(), null);
// --- conflicto: B avanza y sube; A (con cambios locales más viejos) debe preguntar; local más nueva → push
put(B, { ...B.Cloud.local(), money:900 }, 2000); assert.equal(await B.Cloud.flush(), 'subida');
let rem = await A.Cloud.pull(); assert.equal(A.Cloud.decide(A.Cloud.local(), rem), 'ask');
A.Cloud.adopt(rem); const bak = JSON.parse(A.Cloud.get('madridleyendas.save.v1.bak')); assert.equal(bak.money, 777); assert.equal(A.Cloud.local().money, 900);   // la anterior queda de respaldo
put(A, { ...A.Cloud.local(), money:1 }, 3000); assert.equal(A.Cloud.decide(A.Cloud.local(), rem), 'push');
// subida atrasada (cola offline de un dispositivo viejo) NO pisa lo más nuevo
await A.Cloud.flush(); assert.equal(srv.rows.get(code).state.money, 1);
put(B, { ...B.Cloud.local(), money:5 }, 2500); assert.equal(await B.Cloud.flush(), 'conflicto'); assert.equal(srv.rows.get(code).state.money, 1);
// --- nube de un juego más nuevo: no se carga
assert.equal(A.Cloud.decide(A.Cloud.local(), { ...rem, schema:99 }), 'too-new'); assert.equal(A.Cloud.decide(null, null), 'none'); assert.equal(A.Cloud.decide(A.Cloud.local(), null), 'push');
// --- offline: la subida queda en cola y se reintenta
const D = client(srv); D.Cloud.code(true); put(D, game(D), 10); srv.down = true;
assert.equal(await D.Cloud.flush(), 'offline'); assert.equal(D.Cloud.get('ml.cloud.dirty'), '1'); await assert.rejects(D.Cloud.pull()); assert.ok(D.Cloud.local(), 'la copia local sigue');
srv.down = false; assert.equal(await D.Cloud.flush(), 'subida'); assert.equal(D.Cloud.get('ml.cloud.dirty'), null); assert.equal(await D.Cloud.flush(), 'limpio');
// --- migración: partida v1 (bichos), v2 sin schema, schema actual y futura
const V1 = { map:'tetuan', x:1, y:2, dir:'down', money:5, flags:{ 'boss:rata_reina':1 }, party:[{ lvl:12 }], bag:{ bocata:1, cosa_rara:3 } };
const m1 = run(A, `migrate(${JSON.stringify(V1)})`); assert.equal(m1.schema, 3); assert.ok(m1.heroes.length >= 2); assert.deepEqual(Object.keys(m1.bag), ['bocata']);
const v2 = { ...game(A), schema:undefined }; delete v2.schema; delete v2.ts; const m2 = run(A, `migrate(${JSON.stringify(v2)})`); assert.equal(m2.schema, 3); assert.equal(m2.ts, 0); assert.equal(m2.map, 'tetuan'); assert.equal(m2.v, 2);
assert.equal(run(A, `migrate(${JSON.stringify({ ...game(A), schema:99 })})`), null); assert.equal(run(A, 'migrate(null)'), null);
// una partida vieja guardada en local se sube con schema actual y la otra mitad la adopta
A.Cloud.set('madridleyendas.save.v1', JSON.stringify(v2)); assert.equal(A.Cloud.local().schema, 3);
// (los pasos futuros: UPGRADES[n] debe existir para cada schema < SAVE_SCHEMA)
for (let n = 2; n < run(A, 'SAVE_SCHEMA'); n++) assert.equal(typeof run(A, `UPGRADES[${n}]`), 'function');
console.log('SAVE (simulado) OK');

if (LIVE && run(A, 'CLOUD_URL')){
  const URL_ = run(A, 'CLOUD_URL'), KEY = run(A, 'CLOUD_KEY'), rnd = () => run(A, 'ALPHA').split('').sort(() => crypto.randomInt(3) - 1).slice(0, 10).join('');
  const L1 = client({ fetch:(u, o) => fetch(u, o) }), L2 = client({ fetch:(u, o) => fetch(u, o) }), L3 = client({ fetch:(u, o) => fetch(u, o) });
  const mine = L1.Cloud.code(true); const gl = game(L1, { money:4242 }); put(L1, gl, Date.now());
  assert.equal(await L1.Cloud.flush(), 'subida'); console.log('L1 sube con llave', mine, '-> subida');
  L2.Cloud.useCode(mine); const r2 = await L2.Cloud.pull(); assert.equal(r2.state.money, 4242); assert.equal(L2.Cloud.adopt(r2).money, 4242); console.log('L2 (otro dispositivo, otra memoria) carga money=4242 OK');
  put(L2, { ...L2.Cloud.local(), money:5000 }, Date.now() + 1); assert.equal(await L2.Cloud.flush(), 'subida'); assert.equal((await L1.Cloud.pull()).state.money, 5000); console.log('L2 actualiza, L1 lo ve OK');
  assert.equal(await L3.Cloud.pull(L3.Cloud.code(true)), null); console.log('llave ajena propia: no ve nada OK');
  const raw = (method, qs, hdr, body) => fetch(URL_ + qs, { method, headers:{ apikey:KEY, Authorization:'Bearer ' + KEY, 'Content-Type':'application/json', Prefer:'return=representation', ...hdr }, body });
  const j = async r => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
  // RLS: sin cabecera / cabecera ajena: no lista nada y no puede leer la fila por llave
  let r = await raw('GET', '?select=code', {}); assert.deepEqual(await j(r), []); console.log('anon sin llave lista: []');
  r = await raw('GET', '?select=code', { 'x-ml-code':rnd() }); assert.deepEqual(await j(r), []); console.log('anon con llave ajena lista: []');
  r = await raw('GET', `?code=eq.${mine}&select=state`, { 'x-ml-code':rnd() }); assert.deepEqual(await j(r), []); console.log('anon con llave ajena pide MI fila: []');
  // escribir la fila de otro: PATCH afecta 0 filas; POST con code ajeno → 401/403 (RLS)
  r = await raw('PATCH', `?code=eq.${mine}`, { 'x-ml-code':rnd() }, JSON.stringify({ state:{ hack:1 } })); assert.deepEqual(await j(r), []); console.log('PATCH ajeno: 0 filas', r.status);
  r = await raw('POST', '', { 'x-ml-code':rnd() }, JSON.stringify({ code:mine, state:{ hack:1 }, schema:3, client_ts:Date.now() + 99999 })); assert.ok(r.status >= 400, 'POST ajeno ' + r.status); console.log('POST con code de otro: HTTP', r.status);
  r = await raw('DELETE', `?code=eq.${mine}`, { 'x-ml-code':mine }); console.log('DELETE incluso con mi llave: HTTP', r.status); assert.ok(r.status >= 400);
  r = await raw('POST', '', { 'x-ml-code':'abc' }, JSON.stringify({ code:'abc', state:{}, schema:3, client_ts:1 })); assert.ok(r.status >= 400); console.log('llave inválida rechazada: HTTP', r.status);
  assert.equal((await L1.Cloud.pull()).state.money, 5000); console.log('mi partida intacta tras los ataques: money=5000');
  // limpieza (solo desde el servidor, el anon no puede borrar)
  globalThis.__live = [mine, L3.Cloud.code(false)]; console.log('SAVE (live) OK — filas de prueba:', globalThis.__live.join(','));
}
