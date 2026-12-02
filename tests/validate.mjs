// node tests/validate.mjs — loads the game data modules headless and checks cross-references.
import fs from 'node:fs'; import vm from 'node:vm';
const dir = new URL('../site/', import.meta.url).pathname;
const ctx = { console, Math, document:{ createElement:()=>({ getContext:()=>new Proxy({}, {get:()=>()=>({data:[]})}) }) } };
vm.createContext(ctx);
const load = f => fs.existsSync(dir+f) && vm.runInContext(fs.readFileSync(dir+f,'utf8') + '\n;globalThis.__g = {CAST, FOE_PAINT, ' +
  ({'data.js':'TYPES, CHART, MOVES, SPECIES, ITEMS','story.js':'STORY','maps.js':'MAPS','rules.js':'HEROES, SPELLS','guion.js':'GUION'}[f]||'') + '}', ctx, {filename:f});
const errs = [], E = m => errs.push(m);
for (const f of ['art.js','data.js','guion.js','story.js','maps.js','rules.js']) { try { load(f); } catch (e) { E(`${f}: ${e.message}`); } }
const g = ctx.__g || {};
const has = n => { try { return vm.runInContext(`typeof ${n} !== 'undefined'`, ctx); } catch { return false; } };
const get = n => vm.runInContext(n, ctx);
// Términos de terceros prohibidos: solo sus SHA-256 (tests/banned.sha256), para no escribirlos en el repo.
// Se comprueba cada palabra y cada par de palabras seguidas (con y sin espacio), en minúscula y sin tildes.
import crypto from 'node:crypto';
const BANNED_H = new Set(fs.readFileSync(new URL('./banned.sha256', import.meta.url), 'utf8').split(/\s+/).filter(Boolean));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const BANNED = { test(l){ const w = l.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) || [];
  return w.some((x, i) => BANNED_H.has(sha(x)) || (i && (BANNED_H.has(sha(w[i-1] + ' ' + x)) || BANNED_H.has(sha(w[i-1] + x))))); } };
for (const f of ['data.js','guion.js','story.js','maps.js','game.js','rules.js','party.js','menus.js','album.js','quest.js']) if (fs.existsSync(dir+f)) {
  fs.readFileSync(dir+f,'utf8').split('\n').forEach((l,i) => { if (BANNED.test(l)) E(`${f}:${i+1} banned word: ${l.trim().slice(0,90)}`); });
}
if (has('SPECIES')) {
  const T = get('TYPES'), MV = get('MOVES'), SP = get('SPECIES'), FP = get('FOE_PAINT');
  for (const [id,m] of Object.entries(MV)) if (!T.includes(m.type)) E(`move ${id} bad type ${m.type}`);
  for (const [id,s] of Object.entries(SP)) {
    if (s.shape !== 'partner' && !FP[s.shape]) E(`species ${id} bad shape ${s.shape}`);
    s.types.forEach(t => T.includes(t) || E(`species ${id} bad type ${t}`));
    s.learn.forEach(([l,m]) => MV[m] || E(`species ${id} unknown move ${m}`));
    if (s.learn.filter(([l]) => l <= 5).length < 2) E(`species ${id} needs >=2 moves by lvl 5`);
    if (s.evo && !SP[s.evo.to]) E(`species ${id} evo to unknown ${s.evo.to}`);
  }
}
// héroes, hechizos, jefes, guion y equipo
const todo = [];
if (has('HEROES')) {
  const H = get('HEROES'), SPL = get('SPELLS'), IT = get('ITEMS'), T = get('TYPES'), ST = get('STORY'), GU = get('GUION'), SP = get('SPECIES'), MP = get('MAPS');
  const SLOTS = ['weapon','armor','shield','helmet','acc'];
  for (const [id,h] of Object.entries(H)) {
    if (!get('CAST')[id]) E(`hero ${id} has no CAST look`);
    [...h.spells, ...h.skills].forEach(([l,k]) => SPL[k] || E(`hero ${id} unknown spell ${k}`));
    for (const [sl,k] of Object.entries(h.start||{})) { if (IT[k]?.slot !== sl) E(`hero ${id} start ${sl} ${k} wrong slot`); if (!IT[k]?.who.includes(id)) E(`hero ${id} can't wear start ${k}`); }
  }
  for (const id of Object.keys(GU.heroes)) if (!H[id]) E(`guion hero ${id} has no class in rules.js`);
  for (const [id,s] of Object.entries(SPL)) if (s.elem && !T.includes(s.elem)) E(`spell ${id} bad elem ${s.elem}`);
  for (const [id,b] of Object.entries(GU.bosses)) { (b.party||[]).forEach(([sp]) => SP[sp] || E(`boss ${id} unknown species ${sp}`)); if (!GU.zones[b.zone]) E(`boss ${id} unknown zone ${b.zone}`); if (b.nextPhase && !GU.bosses[b.nextPhase]) E(`boss ${id} bad nextPhase`); }
  for (const [id,it] of Object.entries(IT)) if (it.kind === 'equip') { if (!SLOTS.includes(it.slot)) E(`item ${id} bad slot`); it.who.forEach(w => H[w] || E(`item ${id} unknown hero ${w}`)); }
  for (const [mid,m] of Object.entries(MP)) if (m.zone === undefined || (m.zone !== null && !GU.zones[m.zone])) E(`map ${mid} has no valid zone (${m.zone})`);
  const mapped = new Set(Object.values(MP).map(m => m.zone)), placed = new Set(Object.values(MP).flatMap(m => (m.npcs||[]).map(n => n.id)));
  for (const [id,n] of Object.entries(ST.npcs)) if (!placed.has(id) && n.cast !== '*' && n.zone !== '*') (mapped.has(n.zone) ? E : x => todo.push(x))(`npc ${id} (${n.zone}) not placed`);
  for (const [z,zz] of Object.entries(GU.zones)) if (!mapped.has(z)) todo.push(`zone ${z} (${zz.name || ''}) has no map yet`);
  for (const [id,q] of Object.entries(GU.quests)) if (!ST.npcs[q.giver]) todo.push(`quest ${id}: giver ${q.giver} is not an npc in the guion`);
  const BANNED_UI = /\bcromo|álbum|medalla|captur/i;
  for (const f of ['story.js','game.js','party.js','menus.js','album.js','data.js','quest.js']) fs.readFileSync(dir+f,'utf8').split('\n').forEach((l,i) => { if (BANNED_UI.test(l) && !/^\s*\/\//.test(l)) E(`${f}:${i+1} creature-collector leftover: ${l.trim().slice(0,90)}`); });
  const ph = Object.entries(get('CAST')).filter(([, c]) => c.placeholder).map(([k]) => k), phs = Object.entries(SP).filter(([, c]) => c.placeholder).map(([k]) => k);
  if (process.env.TODO) console.log('TODO for art (placeholder looks):', ph.join(', '), '| species:', phs.join(', '), '\nTODO for level design:\n  ' + todo.join('\n  '));
}
console.log(errs.length ? errs.join('\n') + `\n${errs.length} problems` : 'OK');
process.exit(errs.length ? 1 : 0);
