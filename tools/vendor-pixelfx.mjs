// node tools/vendor-pixelfx.mjs <checkout de patch-gg/pixelfx> — copia a site/vendor/pixelfx SOLO los efectos que importa
// site/pfx.js, más lo que ellos importan (src/core, _lib.js de su categoría), LICENSE y NOTICE.md. Sin dependencias ni build.
import { readFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs'; import { join, dirname, resolve, relative } from 'node:path';
const PX = resolve(process.argv[2] || '../pixelfx'), SRC = join(PX, 'src'), SITE = new URL('../site/', import.meta.url).pathname, DEST = join(SITE, 'vendor/pixelfx');
const seen = new Set(), walk = f => { if (seen.has(f)) return; seen.add(f);
  for (const m of readFileSync(f, 'utf8').matchAll(/(?:import|export)[^'"]*?from\s*["'](\.[^"']+)["']/g)) walk(resolve(dirname(f), m[1])); };
for (const m of readFileSync(join(SITE, 'pfx.js'), 'utf8').matchAll(/vendor\/pixelfx\/((?:core|fx)\/[^'"]+)/g)) walk(join(SRC, m[1]));
rmSync(DEST, { recursive:true, force:true });
for (const f of seen){ const o = join(DEST, relative(SRC, f)); mkdirSync(dirname(o), { recursive:true }); copyFileSync(f, o); }
for (const f of ['LICENSE', 'NOTICE.md']) copyFileSync(join(PX, f), join(DEST, f));
console.log(seen.size, 'ficheros →', DEST);
