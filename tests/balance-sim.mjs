// node tests/balance-sim.mjs [seed] — simulación de balance con semilla (bot + invariantes, estilo playtest-lab).
// Usa las MISMAS reglas que el juego (site/rules.js). Para cada jefe: grupo esperado a su nivel, mejor equipo
// de las tiendas ya visitadas y unos cuantos consumibles. Comprueba:
//   · jefe ganable con buenas tácticas al nivel esperado (≥70 %) y casi seguro 3 niveles por encima (≥90 %)
//   · jefe no trivial: 3 niveles por debajo se pierde a menudo o el grupo acaba tocado, y dura ≥3 rondas
//   · combates normales: el modo automático «Con cabeza» los gana (≥95 %) al nivel de la zona
//   · ritmo: combates de grinding por tramo y horas totales razonables; el oro llega para el equipo
// Los tramos salen del guion (GUION.chapters / bosses / heroes.join), así que la sim sigue al guion sin tocarla.
import fs from 'node:fs'; import vm from 'node:vm';
const dir = new URL('../site/', import.meta.url).pathname;
const ctx = { console, Math, document:{ createElement:() => ({ getContext:() => new Proxy({}, { get:() => () => ({ data:[] }) }) }) } };
vm.createContext(ctx);
for (const f of ['art.js', 'data.js', 'guion.js', 'story.js', 'maps.js', 'rules.js']) vm.runInContext(fs.readFileSync(dir + f, 'utf8'), ctx, { filename:f });
const R = vm.runInContext('({ GUION, ZONE_GEAR, bossTune, bossDef, BOSS_TUNE, HEROES, SPELLS, ITEMS, MAPS, STORY, SPECIES, newHero, makeBattle, heroPlan, foePlan, turnOrder, act, endRound, outcome, live, settle, rewards, wildGroup, trainerGroup, heroStats, xpFor, heroEq, foeFighter })', ctx);
let seed = +(process.argv[2] || 20261127);
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
ctx.__rng = mulberry(seed); vm.runInContext('RNG = () => __rng()', ctx);

// ---------- recorrido esperado, sacado del guion ----------
const GU = R.GUION, chIdx = z => GU.chapters.findIndex(c => c.zones.includes(z));
const bossOrder = Object.keys(GU.bosses).sort((a, b) => chIdx(GU.bosses[a].zone) - chIdx(GU.bosses[b].zone) || GU.bosses[a].lvl - GU.bosses[b].lvl);
// banderas que pone un NPC al hablarle (setFlag / setFlagIf) en las zonas ya abiertas
const npcFlags = zs => new Set(Object.values(GU.npcs).filter(n => zs.includes(n.zone)).flatMap(n => [n.setFlag, ...[].concat(n.setFlagIf || []).map(o => o.flag)]).filter(Boolean));
function flagsBefore(k){   // lo que el jugador tiene al llegar al jefe k: jefes anteriores, finales de capítulo, escenas y misiones encadenadas
  const F = new Set(['starter']), K = new Set(), ch = chIdx(GU.bosses[bossOrder[k]].zone), zonesSoFar = GU.chapters.slice(0, ch + 1).flatMap(c => c.zones);
  for (const b of bossOrder.slice(0, k)){ const w = GU.bosses[b].onWin || {}; (w.setFlags || ['boss:' + b]).forEach(f => F.add(f)); (w.keyItems || []).forEach(x => K.add(x)); }
  GU.chapters.slice(0, ch).forEach(c => c.end && F.add(c.end));
  const ok = c => c === true || c == null ? true : c.all ? c.all.every(ok) : c.any ? c.any.some(ok) : c.not ? !ok(c.not) : c.keyItem ? K.has(c.keyItem)
    : c.flag ? F.has(c.flag) || /^(talk|got|q|count|veh):/.test(c.flag) || (c.flag.startsWith('enter:') && zonesSoFar.some(z => c.flag.slice(6).startsWith(z))) || npcFlags(zonesSoFar).has(c.flag) : false;
  for (let g = 0; g < 5; g++) for (const [id, sc] of Object.entries(GU.scenes)) if (id !== 'final' && ok(sc.trigger)) (sc.after?.setFlags || []).forEach(f => F.add(f));
  return { F, ok, zonesSoFar, ch };
}
const SEG = bossOrder.map((boss, k) => {
  const { ok, zonesSoFar, ch } = flagsBefore(k);
  const joined = R_HEROES().filter(id => { const H = R.HEROES[id]; return (H.join === true || ok(H.join)) && !(H.leave && ok(H.leave)); });
  const party = ['nico', ...(joined.includes('vera') ? ['vera'] : []), ...joined.filter(id => id !== 'nico' && id !== 'vera').reverse()].slice(0, 4);
  const chZones = GU.chapters[ch].zones;
  const zone = Object.entries(R.MAPS).filter(([, m]) => chZones.includes(m.zone) && GU.zones[m.zone]?.chapter === ch && m.enc).map(([id]) => id);   // solo los mapas propios del capítulo
  const shops = Object.entries(R.STORY.npcs).filter(([, n]) => n.shop && zonesSoFar.includes(n.zone) && (!n.showIf || ok({ flag:n.showIf }))).map(([id]) => id);
  return { boss, party, zone, shops, ch };
});
function R_HEROES(){ return Object.keys(R.HEROES); }
const GOOD = { nico:'cabeza', beni:'todas', leandro:'todas', vera:'cuidaos', lola:'cabeza' };   // «buenas tácticas»: cada uno en su papel
const AUTO = { nico:'cabeza', beni:'cabeza', leandro:'cabeza', vera:'cabeza' };   // modo automático por defecto


// mejor equipo disponible en las tiendas visitadas hasta el tramo i (y lo que cuesta)
const score = (id, it) => (it.str || 0) * (['leandro', 'vera'].includes(id) ? .6 : 1) + (it.def || 0) + (it.int || 0) * (['leandro', 'vera'].includes(id) ? 1.2 : .3) + (it.agi || 0) * .5 + (it.luck || 0) * .3;
function gearFor(i, id){
  const avail = [...new Set(SEG[i].shops.flatMap(n => R.STORY.npcs[n].shop))].filter(k => R.ITEMS[k].kind === 'equip' && R.ITEMS[k].who.includes(id));
  const eq = { ...R.HEROES[id].start };
  for (const k of avail){ const it = R.ITEMS[k], cur = R.ITEMS[eq[it.slot]]; if (!cur || score(id, it) > score(id, cur)) eq[it.slot] = k; }
  return eq;
}
function party(i, lvl){
  return SEG[i].party.map(id => { const h = R.newHero(id, lvl); h.eq = gearFor(i, id); const s = R.heroStats(h); h.hp = s.hp; h.mp = s.mp; return h; });
}
const bagFor = i => { const a = bossTuneAt(i); return a < 6 ? { bocata:3 } : a < 14 ? { bocata:4, tortilla:2, cafe:1 } : { tortilla:5, cafe:2, tupper:a >= 25 ? 1 : 0 }; };
const bossTuneAt = i => R.bossTune(SEG[i].boss).at;
function fight(heroes, foes, tactics, opts = {}){
  const B = R.makeBattle(heroes, foes, { bag:{ ...opts.bag }, trainer:true });
  const hp0 = B.heroes.reduce((a, f) => a + f.max.hp, 0);
  let res = null;
  while (!res && B.round < 60){
    const plans = R.live(B.heroes).map(f => R.heroPlan(B, f, tactics[f.id]));
    plans.forEach(p => { if (p.kind === 'defend') p.actor.defending = true; });
    for (const f of R.live(B.foes)) for (let a = 0; a < f.acts; a++){ const p = R.foePlan(B, f); if (p) plans.push(p); }
    for (const p of R.turnOrder(B, plans)){ R.act(B, p); if ((res = R.outcome(B))) break; }
    if (!res){ R.endRound(B); res = R.outcome(B); }
  }
  const hpLeft = B.heroes.reduce((a, f) => a + f.hp, 0);
  return { win:res === 'win', rounds:B.round, lost:1 - hpLeft / hp0, B };
}
function rate(n, mk){ let w = 0, r = 0, l = 0; for (let k = 0; k < n; k++){ const o = mk(); w += o.win; r += o.rounds; l += o.lost; } return { win:w / n, rounds:r / n, lost:l / n }; }
const pct = x => (x * 100).toFixed(0).padStart(3) + '%';
const N = +(process.env.N || 300), out = [], fails = [];
const say = s => { out.push(s); console.log(s); };
say(`# Balance — simulación con semilla ${seed} (${N} combates por caso)\n`);
if (process.env.TUNE){   // calibra la fuerza de cada jefe para ~85 % con buenas tácticas a su nivel; imprime BOSS_TUNE para rules.js
  const out = {};
  for (let i = 0; i < SEG.length; i++){ const b = SEG[i].boss, t = R.bossTune(b), h0 = +(process.env.HPX || t.hpx); let lo = .3, hi = 4;
    if (bossTuneAt(i) <= 1) continue;
    for (let it = 0; it < 9; it++){ const k = (lo + hi) / 2; R.BOSS_TUNE[b] = { hpx:h0, strx:+(t.strx * k).toFixed(2), acts:t.acts };
      const w = rate(+(process.env.N || 120), () => fight(party(i, bossTuneAt(i)), R.trainerGroup(null, b), GOOD, { bag:bagFor(i) })).win; if (w > .85) lo = k; else hi = k; }
    out[b] = { hpx:h0, strx:+(t.strx * lo).toFixed(2) }; console.error(b, JSON.stringify(out[b])); }
  console.log('const BOSS_TUNE = ' + JSON.stringify(out).replace(/"(\w+)":/g, '$1:') + ';');
  process.exit(0);
}
say('## Jefes (grupo esperado, mejor equipo de las tiendas ya abiertas)\n');
say('| jefe | nivel | buenas tácticas -3 / = / +3 | auto «Con cabeza» = | rondas | PV perdidos | veredicto |');
say('|---|---|---|---|---|---|---|');
for (let i = 0; i < SEG.length; i++){
  const b = SEG[i].boss, at = R.bossTune(b).at;
  const run = (lvl, tac) => rate(N, () => fight(party(i, lvl), R.trainerGroup(null, b), tac, { bag:bagFor(i) }));
  const lo = run(Math.max(1, at - 3), GOOD), mid = run(at, GOOD), hi = run(at + 3, GOOD), auto = run(at, AUTO);
  const ok = at <= 2 ? mid.win >= .4 : mid.win >= .7 && hi.win >= .9 && (lo.win <= .6 || mid.lost >= .4) && mid.rounds >= 3;
  if (!ok) fails.push(`${b}: ${JSON.stringify({ lo:lo.win, mid:mid.win, hi:hi.win, rounds:mid.rounds, lost:mid.lost })}`);
  say(`| ${b} (${SEG[i].party.join('+')}) | ${at} | ${pct(lo.win)} / ${pct(mid.win)} / ${pct(hi.win)} | ${pct(auto.win)} | ${mid.rounds.toFixed(1)} | ${pct(mid.lost)} | ${ok ? 'OK' : 'REVISAR'} |`);
}
say('\n## Combates normales en modo automático «Con cabeza» (al nivel con el que se llega a la zona)\n');
say('| tramo → jefe | mapa | nivel | gana | PV perdidos | EXP/héroe por combate | oro por combate |');
say('|---|---|---|---|---|---|---|');
const zs = [];
for (let i = 0; i < SEG.length; i++){
  const from = i === 0 ? 1 : bossTuneAt(i - 1), maps = SEG[i].zone, st = { xp:0, gold:0, rate:0, n:0 };
  for (const z of maps){
    const enc = R.MAPS[z].enc; let w = 0, lost = 0, xp = 0, gold = 0;
    for (let k = 0; k < N; k++){ const o = fight(party(i, Math.max(1, from)), R.wildGroup(enc), AUTO, { bag:bagFor(i) }); w += o.win; lost += o.lost; const r = R.rewards(o.B); xp += r.xp / SEG[i].party.length; gold += r.gold; }
    st.xp += xp / N; st.gold += gold / N; st.rate += enc.rate; st.n++;
    if (w / N < .95) fails.push(`wild ${z} @${from}: auto gana ${pct(w / N)}`);
    say(`| → ${SEG[i].boss} | ${z} | ${from} | ${pct(w / N)} | ${pct(lost / N)} | ${(xp / N).toFixed(0)} | ${(gold / N).toFixed(0)} |`);
  }
  zs[i] = st.n ? { xp:st.xp / st.n, gold:st.gold / st.n, rate:st.rate / st.n } : null;
}
say('\n## Ritmo y economía (lo que hay que pelear entre jefe y jefe; tramos sin mapa todavía usan el último mapa con bichos)\n');
say('| tramo | niveles | EXP que falta/héroe | combates de grinding | pasos con encuentros | oro ganado | equipo nuevo | minutos |');
say('|---|---|---|---|---|---|---|---|');
let minutes = 0, prevEq = {}, goldSum = 0, costSum = 0, lastZ = null;
for (let i = 0; i < SEG.length; i++){
  const s = SEG[i], from = i === 0 ? 1 : bossTuneAt(i - 1), to = bossTuneAt(i), z = zs[i] || lastZ, noMap = !zs[i]; if (zs[i]) lastZ = zs[i];
  if (!z || to <= from){ say(`| → ${s.boss} | ${from}→${to} | 0 | 0 | 0 | 0 € | 0 € | 10 |`); minutes += 10; continue; }
  const need = R.xpFor(to) - R.xpFor(from), battles = Math.max(0, Math.ceil(need / z.xp)), steps = Math.round(battles / z.rate), gold = Math.round(battles * z.gold);
  let cost = 0; for (const id of s.party){ const eq = gearFor(i, id); for (const [sl, k] of Object.entries(eq)) if (prevEq[id]?.[sl] !== k && R.HEROES[id].start[sl] !== k) cost += R.ITEMS[k].price; prevEq[id] = eq; }
  const min = 10 + battles * .75 + steps / 60;
  minutes += min; goldSum += gold; costSum += cost;
  if (battles > 45 && !noMap) fails.push(`tramo ${s.boss}: ${battles} combates de grinding`);
  if (goldSum < costSum * .8) fails.push(`tramo ${s.boss}: oro acumulado ${goldSum} < equipo acumulado ${costSum}`);
  say(`| → ${s.boss}${noMap ? ' (sin mapa aún)' : ''} | ${from}→${to} | ${need} | ${battles} | ${steps} | ${gold} € | ${cost} € | ${Math.round(min)} |`);
}
say(`\nDuración estimada de la historia: **${(minutes / 60).toFixed(1)} h** (objetivo 8–16 h para 10 capítulos).`);
if (minutes / 60 < 6 || minutes / 60 > 18) fails.push(`duración ${(minutes / 60).toFixed(1)} h`);
say(fails.length ? `\n**${fails.length} invariantes fallan:**\n- ${fails.join('\n- ')}` : '\n**Todas las invariantes pasan.**');
if (process.env.REPORT) fs.writeFileSync(process.env.REPORT, out.join('\n') + '\n');
process.exit(fails.length ? 1 : 0);
