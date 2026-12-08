// node tests/rules-test.mjs — reglas de combate estilo JRPG clásico (R1): emboscada, botín, crítico enemigo, metálico, IA.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const dir = new URL('../site/', import.meta.url).pathname;
const ctx = { console, Math, document:{ createElement:() => ({ getContext:() => new Proxy({}, { get:() => () => ({ data:[] }) }) }) } };
vm.createContext(ctx);
for (const f of ['art.js', 'data.js', 'guion.js', 'story.js', 'maps.js', 'rules.js']) vm.runInContext(fs.readFileSync(dir + f, 'utf8'), ctx, { filename:f });
let s = 12345; ctx.__r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; vm.runInContext('RNG = () => __r()', ctx);
const run = c => vm.runInContext(c, ctx);
const team = () => run(`[newHero('nico', 10), newHero('beni', 10)]`);
// emboscada ≈ 8,3 % ± 2 en 2000 combates
ctx.team = team();
const op = run(`(() => { let n = 0, f = 0, h = 0; for (let i = 0; i < 2000; i++){ const B = makeBattle(team, [foeFighter('canita', 5)]); const o = rollOpening(B); if (o){ n++; o === 'foe' ? f++ : h++; } } return { n, f, h }; })()`);
assert(op.n / 2000 > .063 && op.n / 2000 < .103, 'emboscada fuera de 8,3 % ± 2: ' + op.n / 20 + ' %'); assert(op.f > 0 && op.h > 0);
// ≥ 25 especies con botín
const withDrops = run(`Object.keys(SPECIES).filter(sp => dropsOf(sp).length === 2 && ITEMS[dropsOf(sp)[0]] && ITEMS[dropsOf(sp)[1]]).length`); assert(withDrops >= 25, 'drops: ' + withDrops);
// botín real en muchos combates, y el dorado suelta siempre
const d = run(`(() => { let n = 0; for (let i = 0; i < 4000; i++){ const B = makeBattle(team, [foeFighter('canita', 5), foeFighter('canita', 5)]); B.foes.forEach(f => f.hp = 0); n += rewards(B).drops.length; } return n; })()`); assert(d > 100 && d < 1000, 'drops/8000: ' + d);
assert.equal(run(`(() => { const f = foeFighter('canita', 5); f.metal = true; f.hp = 0; return rollDrops({ foes:[f] }).length })()`), 1);
// crítico enemigo ≈ 1/64
const c = run(`(() => { const a = foeFighter('canita', 20), t = heroFighter(team[0]); let n = 0; for (let i = 0; i < 20000; i++) if (physical(a, t).crit) n++; return n / 20000; })()`); assert(c > .008 && c < .025, 'crit enemigo ' + c);
// metálico: huye y no da XP si escapa; pelmazo se queda mirando; mp se gasta
const m = run(`(() => { const B = makeBattle(team, [foeFighter('canita', 5)]); const f = B.foes[0]; f.metal = true; const ev = act(B, { actor:f, kind:'flee' }); return { hp:f.hp, run:ev.some(e => e.t === "run"), out:outcome(B), xp:rewards(B).xp }; })()`);
assert.equal(JSON.stringify(m), JSON.stringify({ hp:0, run:true, out:"win", xp:0 }));
assert(run(`(() => { const B = makeBattle(team, [foeFighter('canita', 5)]); const f = B.foes[0]; f.ai = 'pelmazo'; let n = 0; for (let i = 0; i < 400; i++) if (foePlan(B, f).kind === 'idle') n++; return n; })()`) > 30);
const mp = run(`(() => { const B = makeBattle(team, [foeFighter('canita', 20)]); const f = B.foes[0], k = f.moves.find(k => MOVES[k].power), m0 = f.mp; act(B, { actor:f, kind:'move', move:k, target:B.heroes[0] }); return m0 - f.mp; })()`); assert(mp > 0);
// subida de nivel devuelve antes/después
const u = run(`(() => { const B = makeBattle(team, [foeFighter('canita', 5)]); B.foes[0].xp = 99999; B.foes[0].hp = 0; return settle(B, true)[0]; })()`); assert(u.from && u.to && u.to.hp > u.from.hp);
// R2: tensión (JRPG clásico) sube el siguiente golpe y se vacía; Sermón silencia y caduca; el bruto remata al más flojo
const t = run(`(() => { const B = makeBattle(team, [foeFighter('canita', 5)]); const a = B.heroes[0]; act(B, { actor:a, kind:'tension' }); act(B, { actor:a, kind:'tension' }); const lv = a.tension; act(B, { actor:a, kind:'attack', target:B.foes[0] }); return { lv, after:a.tension || 0, mul:tmulOf({ tension:2 }) }; })()`);
assert.equal(JSON.stringify(t), JSON.stringify({ lv:2, after:0, mul:2.4 }));
const mu = run(`(() => { const B = makeBattle(team, [foeFighter('canita', 5)]); const h = B.heroes[0]; inflict(B, h, 'mute', []); const ev = act(B, { actor:h, kind:'spell', id:Object.keys(SPELLS).find(k => SPELLS[k].mp), target:B.foes[0] }); const had = !!h.st.mute; for (let i = 0; i < 3; i++) endRound(B); return { had, msg:ev.some(e => /no le sale/.test(e.text || '')), gone:!h.st.mute }; })()`);
assert(mu.had && mu.msg && mu.gone, JSON.stringify(mu));
// R2: de noche cada zona suma un bicho nocturno que de día no sale
const nt = run(`(() => { const enc = { table:[['ratilla', 2, 3, 45], ['bolsin', 3, 4, 20]] }; const d = nightTable(enc).length; NIGHT_FN = () => true; const n = nightTable(enc); NIGHT_FN = () => false; return { d, n:n.length, sp:NIGHT_SP.includes(n[2][0]) }; })()`);
assert.equal(JSON.stringify(nt), JSON.stringify({ d:2, n:3, sp:true }));
// menú de órdenes en 2 columnas (Atacar Hechizos / Habilidades Defender / Objeto Huir / Concentrar Auto): ↓ baja en la misma columna
const gm = (sel, ks, c = 2, n = 8) => ks.reduce((s, k) => run(`gridMove(${s}, '${k}', ${c}, ${n})`), sel);
assert.equal(gm(0, ['down']), 2, 'Atacar + ↓ → Habilidades'); assert.equal(gm(1, ['down']), 3, 'Hechizos + ↓ → Defender');
assert.equal(gm(0, ['right']), 1); assert.equal(gm(1, ['right']), 0, '→ no salta de fila'); assert.equal(gm(2, ['left']), 3);
assert.equal(gm(6, ['down']), 0); assert.equal(gm(0, ['up']), 6); assert.equal(gm(1, ['up']), 7);
assert.equal(gm(1, ['up'], 2, 7), 5, 'última fila incompleta'); assert.equal(gm(6, ['right'], 2, 7), 6);
assert.equal(gm(2, ['down'], 3, 8), 5); assert.equal(gm(7, ['down'], 3, 8), 1);
assert.equal(gm(2, ['down', 'down'], 1, 4), 0); assert.equal(gm(2, ['left'], 1, 4), 2);
console.log('RULES OK');
