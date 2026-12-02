// node tests/sfx-test.mjs — todo sfx('x') que usa el código tiene sonido propio en la tabla SFX (R3: ningún evento mudo).
import fs from 'node:fs'; import assert from 'node:assert/strict';
const dir = new URL('../site/', import.meta.url).pathname;
const game = fs.readFileSync(dir + 'game.js', 'utf8'), tab = game.slice(game.indexOf('const SFX = {'), game.indexOf('const sfx = '));
const have = new Set([...tab.matchAll(/(?:^|[\s,{])(\w+):\[\[/g)].map(m => m[1]));
const used = new Set(); for (const f of ['game.js', 'party.js', 'menus.js', 'album.js', 'quest.js', 'hd2d.js']) for (const m of fs.readFileSync(dir + f, 'utf8').matchAll(/\bsfx\('(\w+)'\)/g)) used.add(m[1]);
const missing = [...used].filter(k => !have.has(k)); assert.equal(missing.length, 0, 'sfx sin sonido: ' + missing);
for (const k of ['crit', 'slash', 'miss', 'mag0', 'mag1', 'mag2', 'mag3', 'buff', 'status', 'tick']) assert(have.has(k), k);
console.log('SFX OK', used.size, 'usados /', have.size, 'definidos');
