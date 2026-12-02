'use strict';
// =====================================================================
//  R2 · reloj de juego (día/noche ≈ 20 min reales), mapa del mundo y transición de encuentro.
//  El reloj mueve el mood de las zonas de calle (hd2d.js lo lee con ML_BAND); de noche los encuentros cambian (rules.js · NIGHT_FN).
// =====================================================================
const DAY_MS = 20 * 60e3;
const hourNow = () => G?.clock ?? 9;
const bandOf = h => h < 5.5 || h >= 21.5 ? 'night' : h < 8 ? 'morning' : h < 17 ? 'day' : h < 19 ? 'golden' : h < 20.5 ? 'sunset' : 'blue';
const clockLabel = () => { const h = hourNow(); return `${String(h | 0).padStart(2, '0')}:${String(((h % 1) * 60) | 0).padStart(2, '0')}`; };
window.ML_BAND = () => G ? bandOf(hourNow()) : null;
NIGHT_FN = () => !!G && bandOf(hourNow()) === 'night';
let lastBand = null;
function tickClock(dt){   // lo llama World.update con los ms del fotograma
  if (!G) return;
  G.clock = (hourNow() + Math.min(dt, 100) / DAY_MS * 24) % 24;
  const b = bandOf(G.clock);
  if (b !== lastBand){ if (lastBand) window.HD2D?.refreshMood?.(); lastBand = b; }
}
function sleepUntilMorning(){ G.clock = 7; lastBand = null; window.HD2D?.refreshMood?.(); }

// ---------------- transición de encuentro: destello + iris que se cierra y se abre ----------------
const reduced = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
async function irisClose(ms = 420){
  if (reduced) return;
  const d = el('div', 'iris'); d.id = 'iris'; d.style.animationDuration = ms / speedK() + 'ms'; UI.appendChild(d); await wait(ms / speedK());
}
async function irisOpen(ms = 380){
  const d = $('iris'); if (!d) return; d.classList.add('open'); d.style.animationDuration = ms / speedK() + 'ms'; await wait(ms / speedK()); d.remove();
}
const speedK = () => G?.auto ? G.speed || 1 : 1;
// el mapa del mundo vive en mapa.js
