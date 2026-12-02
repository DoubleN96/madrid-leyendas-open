// node tools/guion2js.mjs — docs/guion-v2.json (guion del equipo de lore) → site/guion.js (dato para el navegador/APK).
import fs from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const g = JSON.parse(fs.readFileSync(root + 'docs/guion-v2.json', 'utf8'));
fs.writeFileSync(root + 'site/guion.js', `// GENERADO por tools/guion2js.mjs desde docs/guion-v2.json — no editar a mano.\nconst GUION = ${JSON.stringify(g)};\n`);
console.log('site/guion.js', Object.keys(g.npcs).length, 'npcs,', Object.keys(g.quests).length, 'misiones,', Object.keys(g.bosses).length, 'jefes');
