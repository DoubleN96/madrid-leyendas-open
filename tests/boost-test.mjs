// node tests/boost-test.mjs — subida única a Nv40 (subida única de nivel): sube a todos, conserva equipo/mochila/misiones, no baja a nadie, idempotente, no toca partidas nuevas.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const dir = new URL('../site/', import.meta.url).pathname, ctx = { console, Math, Date, JSON, document:{ createElement:() => ({ getContext:() => new Proxy({}, { get:() => () => ({ data:[] }) }) }) } };
vm.createContext(ctx); for (const f of ['art.js', 'data.js', 'guion.js', 'story.js', 'maps.js', 'rules.js', 'save.js']) vm.runInContext(fs.readFileSync(dir + f, 'utf8'), ctx, { filename:f });
const J = o => JSON.stringify(o), run = c => JSON.parse(J(vm.runInContext(c, ctx)));
const old = run(`(() => { const g = freshGame(); delete g.flags.boost_nv40_na; delete g.flags.boost_nv55_na; g.flags['boss:okupa'] = 1; g.map = 'tetuan'; g.bag = { bocata:3, cafe:1 }; g.money = 777;
  g.heroes = [newHero('nico', 29), newHero('beni', 32), newHero('vera', 30), newHero('lola', 33), newHero('leandro', 45)]; g.heroes[1].hp = 5; g.heroes[2].xp += 40; return g; })()`);
const before = JSON.parse(J(old)), m = run(`migrate(${J(old)})`);
for (const [i, h] of m.heroes.entries()){ const b = before.heroes[i]; assert.equal(h.lvl, Math.max(55, b.lvl), h.id);
  assert.deepEqual(h.eq, b.eq); assert.ok(h.xp >= run(`xpFor(${h.lvl})`) && h.xp < run(`xpFor(${h.lvl + 1})`), 'xp coherente ' + h.id);
  if (b.lvl < 55){ const s = run(`heroStats(${J(h)})`); assert.equal(h.hp, s.hp); assert.equal(h.mp, s.mp); assert.ok(Object.values(s).every(v => typeof v === 'object' || Number.isFinite(v))); assert.ok(s.hp > run(`heroStats(${J(b)})`).hp); } else assert.deepEqual(h, b); }
assert.deepEqual(m.bag, before.bag); assert.equal(m.money, 777); assert.equal(m.flags['boss:okupa'], 1); assert.equal(m.flags.boost_nv55, 1); assert.equal(m.map, 'tetuan');
assert.deepEqual(run(`migrate(${J(m)})`), m, 'idempotente: segunda carga no cambia nada');
const nueva = run('migrate(freshGame())'); assert.equal(nueva.heroes[0].lvl, 1); assert.ok(!nueva.flags.boost_nv55, 'partida nueva intacta');
console.log('boost Nv40 OK', m.heroes.map(h => h.id + ':' + h.lvl).join(' '), '· Nv hp', m.heroes[0].hp);
