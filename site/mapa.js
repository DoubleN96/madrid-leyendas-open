'use strict';
// =====================================================================
//  MADRID LEYENDAS · MAPA (Menú → Mapa). Ilustración propia dibujada por código (SVG, sin assets de terceros):
//  lámina de atlas sobre fondo de mar, con losa de diorama inclinada (guiño HD-2D). Los nodos salen de MAPS (zonas visitables),
//  las conexiones de los WARPS de maps.js y el estado (descubierto / cerrado / aquí / objetivo) del guion vía guia.js.
//  Viaje rápido a cualquier zona ya visitada y abierta (evita el laberinto AZCA→Chamberí→Castellana→Tetuán→Carretera→Valdecaldera).
// =====================================================================
// posición (0–160 × 0–90), etiqueta corta y dibujo de cada sitio; el dibujo es solo arte, la lógica no depende de él
const MAPN = {
  casa:[44, 11, 'Piso', 'house'], tetuan:[60, 13, 'Tetuán', 'market'], cloacas:[75, 8, 'Cloacas', 'sewer'], trastero:[36, 17, 'Trastero', 'cave'],
  carretera:[20, 21, 'Carretera', 'sign'], moncloa:[31, 32, 'Moncloa', 'uni'], penafria:[11, 37, 'Valdecaldera', 'house'], escuelas:[8, 52, 'Colegio', 'school'],
  castellana:[79, 22, 'Castellana', 'tower'], azca:[68, 29, 'AZCA', 'towers'], chamberi:[50, 31, 'Chamberí', 'house'], palacio:[48, 43, 'Palacio', 'palace'], sol:[66, 42, 'Sol', 'sun'],
  torre:[77, 36, 'Torre', 'clock'], retiro:[83, 47, 'Retiro', 'tree'], salamanca:[96, 36, 'Salamanca', 'house'], faro:[110, 28, 'Faro', 'lighthouse'],
  lavapies:[60, 55, 'Lavapiés', 'house'], usera:[47, 63, 'Usera', 'house'], liga:[34, 47, 'Liga', 'palace'],
  torrevieja:[106, 72, 'Torrevieja', 'palm'], casino:[119, 62, 'Casino', 'casino'], laguna:[96, 83, 'Laguna', 'lake'],
  bali:[142, 74, 'Bali', 'palm'], arrecife:[151, 83, 'Arrecife', 'cave'], templo_monos:[135, 83, 'Templo', 'palace'],
};
const MAPN_IDS = Object.keys(MAPN).filter(id => MAPS[id]);
const ICON = {   // dibujos de ~8 unidades, centrados en (0,0)
  house:'<rect x="-3" y="-1" width="6" height="3.8" fill="#efe0b6" stroke="#4a2e1a" stroke-width=".4"/><path d="M-3.8 -1 L0 -4.2 L3.8 -1Z" fill="#c8503a" stroke="#4a2e1a" stroke-width=".4"/><rect x="-.7" y="1" width="1.4" height="1.8" fill="#5a3a22"/>',
  market:'<rect x="-4" y="-1" width="8" height="3.8" fill="#efe0b6" stroke="#4a2e1a" stroke-width=".4"/><path d="M-4.5 -1 L-3 -3.6 H3 L4.5 -1Z" fill="#e0a020" stroke="#4a2e1a" stroke-width=".4"/><path d="M-3 -3.6 V-1 M-1 -3.6 V-1 M1 -3.6 V-1 M3 -3.6 V-1" stroke="#fff" stroke-width=".5" opacity=".7"/>',
  sewer:'<path d="M-4 2.8 Q-4 -2.8 0 -2.8 Q4 -2.8 4 2.8Z" fill="#5a7a6a" stroke="#22362c" stroke-width=".4"/><ellipse cx="0" cy="1.2" rx="1.7" ry="1.6" fill="#0d1a14"/>',
  cave:'<path d="M-4.2 2.8 L-2 -2.6 L0 -3.4 L2.4 -2.4 L4.2 2.8Z" fill="#7a746a" stroke="#2c2822" stroke-width=".4"/><path d="M-1.6 2.8 Q-1.6 -.6 0 -.6 Q1.6 -.6 1.6 2.8Z" fill="#14100c"/>',
  sign:'<rect x="-.35" y="-3" width=".7" height="6" fill="#6a4a2a"/><path d="M-3.8 -3.2 H2.4 L3.8 -2.2 L2.4 -1.2 H-3.8Z" fill="#3a8a4a" stroke="#14301c" stroke-width=".35"/><path d="M-3 .2 H3.8 V1.4 H-3 L-4 .8Z" fill="#f0c040" stroke="#4a3a10" stroke-width=".35"/>',
  uni:'<rect x="-3.6" y="-.4" width="7.2" height="3.2" fill="#e8d8b0" stroke="#4a2e1a" stroke-width=".4"/><path d="M-4.2 -.4 L0 -3.8 L4.2 -.4Z" fill="#8a3ac0" stroke="#3a1a50" stroke-width=".4"/><path d="M-2 .6 V2.8 M0 .6 V2.8 M2 .6 V2.8" stroke="#4a2e1a" stroke-width=".5"/>',
  school:'<rect x="-3.6" y="-.8" width="7.2" height="3.6" fill="#e4c8a0" stroke="#4a2e1a" stroke-width=".4"/><path d="M-4 -.8 L0 -3.2 L4 -.8Z" fill="#b8784a" stroke="#4a2e1a" stroke-width=".4"/><rect x="-.5" y="-5.6" width=".4" height="2.8" fill="#4a2e1a"/><path d="M-.1 -5.6 H2 L1.2 -4.8 L2 -4 H-.1Z" fill="#e94f37"/>',
  tower:'<rect x="-1.5" y="-6" width="3" height="8.8" fill="#79b0e6" stroke="#1f3a60" stroke-width=".4"/><path d="M-1.5 -6 L0 -8 L1.5 -6Z" fill="#cfe6ff" stroke="#1f3a60" stroke-width=".3"/><path d="M-.6 -4.6 h1.2 M-.6 -2.8 h1.2 M-.6 -1 h1.2 M-.6 .8 h1.2" stroke="#fff" stroke-width=".45"/>',
  towers:'<rect x="-3.4" y="-5" width="2.6" height="7.8" fill="#79b0e6" stroke="#1f3a60" stroke-width=".4"/><rect x=".6" y="-7" width="2.8" height="9.8" fill="#5a96d4" stroke="#1f3a60" stroke-width=".4"/><path d="M-2.5 -3.6 h.9 M-2.5 -1.8 h.9 M-2.5 0 h.9 M1.4 -5.4 h1 M1.4 -3.4 h1 M1.4 -1.4 h1 M1.4 .6 h1" stroke="#fff" stroke-width=".45"/>',
  palace:'<rect x="-4.4" y="-.2" width="8.8" height="3" fill="#f0e4c8" stroke="#4a3a2a" stroke-width=".4"/><path d="M-3.4 -.2 V2.8 M-1.2 -.2 V2.8 M1.2 -.2 V2.8 M3.4 -.2 V2.8" stroke="#b8a888" stroke-width=".5"/><path d="M-4.8 -.2 H4.8 L0 -3 Z" fill="#d8c8a0" stroke="#4a3a2a" stroke-width=".4"/><path d="M-1.8 -3 Q0 -6.4 1.8 -3Z" fill="#e0b030" stroke="#4a3a2a" stroke-width=".3"/>',
  sun:'<circle r="2.4" fill="#f6c445" stroke="#5a3a00" stroke-width=".4"/><path d="M0 -4.4 V-3.2 M0 3.2 V4.4 M-4.4 0 H-3.2 M3.2 0 H4.4 M-3.1 -3.1 L-2.3 -2.3 M2.3 2.3 L3.1 3.1 M3.1 -3.1 L2.3 -2.3 M-2.3 2.3 L-3.1 3.1" stroke="#f6c445" stroke-width=".6" stroke-linecap="round"/>',
  clock:'<rect x="-2" y="-6.4" width="4" height="9.2" fill="#c8a8e8" stroke="#3a2a60" stroke-width=".4"/><circle cy="-3.6" r="1.4" fill="#fff" stroke="#3a2a60" stroke-width=".3"/><path d="M0 -3.6 V-4.5 M0 -3.6 L.7 -3.2" stroke="#3a2a60" stroke-width=".3"/><path d="M-2.4 -6.4 L0 -8.4 L2.4 -6.4Z" fill="#7a4ac0" stroke="#3a2a60" stroke-width=".3"/>',
  tree:'<rect x="-.4" y="0" width=".8" height="3" fill="#6a4a2a"/><circle cx="0" cy="-1.4" r="2.8" fill="#3f8a34" stroke="#1a3a14" stroke-width=".4"/><circle cx="-1.2" cy="-2" r="1.3" fill="#5aa040"/>',
  lighthouse:'<path d="M-1.6 2.8 L-1 -4 H1 L1.6 2.8Z" fill="#f4f0e4" stroke="#4a3a2a" stroke-width=".4"/><path d="M-1.1 -1 H1.2 L1.3 .2 H-1.3Z M-1.3 -3.2 H1.2 L1.1 -2 H-1.2Z" fill="#e94f37"/><rect x="-1.2" y="-5.4" width="2.4" height="1.4" fill="#ffe070" stroke="#4a3a2a" stroke-width=".3"/>',
  palm:'<path d="M0 3 Q.7 -1 -.2 -3.6" stroke="#8a5a2a" stroke-width=".8" fill="none"/><path d="M-.2 -3.6 Q-3 -5 -4.2 -2.8 M-.2 -3.6 Q-2 -6.2 -4 -5 M-.2 -3.6 Q2 -6.4 4 -5 M-.2 -3.6 Q3 -5 4.2 -2.8 M-.2 -3.6 Q0 -6.6 .8 -6.6" stroke="#2f9a4a" stroke-width=".9" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="3.2" rx="3" ry=".8" fill="#e8d48a"/>',
  casino:'<rect x="-3.6" y="-.6" width="7.2" height="3.4" fill="#f4e4b0" stroke="#4a3a1a" stroke-width=".4"/><path d="M-3.6 -.6 Q0 -4.6 3.6 -.6Z" fill="#d83a3a" stroke="#4a1a1a" stroke-width=".4"/><circle cy="-2.4" r=".7" fill="#ffe070"/>',
  lake:'<ellipse rx="4" ry="2.4" fill="#f4a8c4" stroke="#a04a70" stroke-width=".4"/><ellipse cx="-1" cy="-.5" rx="1.6" ry=".8" fill="#fff" opacity=".5"/>',
};
let _nodeOf = {};
function nodeOf(m){   // nodo del mapa que contiene (o está más cerca de) el mapa m
  if (!m) return null; if (MAPN[m] && MAPS[m]) return m; if (m in _nodeOf) return _nodeOf[m];
  const seen = new Set([m]); let q = [m], res = null;
  for (let d = 0; d < 6 && !res; d++){ const nx = []; for (const x of q) for (const w of _adj[x] || []){ if (seen.has(w.to)) continue; seen.add(w.to); if (MAPN[w.to]){ res = w.to; break; } nx.push(w.to); } q = nx; }
  return _nodeOf[m] = res;
}
const MAP_EDGES = (() => { const out = [], seen = new Set(); for (const a of MAPN_IDS) for (const w of _adj[a] || []){ const b = nodeOf(w.to) === w.to ? w.to : null; if (!b || !MAPN[b]) continue; const k = [a, b].sort().join('|'); if (!seen.has(k)){ seen.add(k); out.push([a, b]); } } return out; })();
const rngK = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
const edgePath = (a, b) => { const [x1, y1] = MAPN[a], [x2, y2] = MAPN[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, o = (rngK(a + b) - .5) * .5 * L * .35 + (a === 'torrevieja' && b === 'bali' || b === 'torrevieja' && a === 'bali' ? -L * .25 : 0);
  return `M${x1} ${y1} Q${(x1 + x2) / 2 - dy / L * o} ${(y1 + y2) / 2 + dx / L * o} ${x2} ${y2}`; };

// ---- lámina de atlas (estática; se cachea) ----
let _art = null;
function mapArt(){
  if (_art) return _art;
  const LAND = 'M3 8 C10 3 28 2 44 3 C62 2 88 3 108 4 C118 5 124 10 125 18 C126 26 122 32 126 40 C130 48 128 56 124 62 C128 68 130 74 124 80 C118 86 106 88 94 88 C70 90 40 89 20 88 C8 86 3 80 2 70 C1 56 3 44 2 32 C1 22 2 14 3 8Z';
  const ISLE = 'M130 78 C132 69 142 65 150 67 C157 69 160 77 156 84 C152 90 140 90 134 86 C131 84 129 81 130 78Z';
  const fields = [[6, 56, 9, 6, '#d6c870'], [16, 60, 8, 7, '#b8c878'], [6, 66, 10, 6, '#c9b866'], [18, 70, 9, 6, '#a9bf6e'], [8, 76, 9, 6, '#d2c070'], [20, 80, 8, 5, '#b3c474'], [28, 64, 7, 6, '#c8b868'], [28, 74, 8, 6, '#bcc272']];
  const mount = [[14, 8], [20, 6], [26, 8], [32, 6], [38, 8], [44, 6]].map(([x, y]) => `<path d="M${x - 4} ${y + 4} L${x} ${y - 2} L${x + 4} ${y + 4}Z" fill="#8a9ab0" stroke="#4a566a" stroke-width=".3"/><path d="M${x - 1.2} ${y} L${x} ${y - 2} L${x + 1.2} ${y}Z" fill="#fff"/>`).join('');
  const waves = [...Array(26)].map((_, i) => { const x = 130 + rngK('w' + i) * 28, y = 6 + rngK('v' + i) * 54; return `<path d="M${x} ${y} q1.4 -1.2 2.8 0 q1.4 1.2 2.8 0" fill="none" stroke="#bfe6ff" stroke-width=".35" opacity=".55"/>`; }).join('')
    + [...Array(16)].map((_, i) => { const x = 8 + rngK('a' + i) * 120, y = 89.4; return `<path d="M${x} ${y} q1.4 -1 2.8 0 q1.4 1 2.8 0" fill="none" stroke="#bfe6ff" stroke-width=".35" opacity=".5"/>`; }).join('');
  _art = `<defs>
    <linearGradient id="wm-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a76a8"/><stop offset="1" stop-color="#103a6c"/></linearGradient>
    <radialGradient id="wm-land" cx=".45" cy=".4" r=".75"><stop offset="0" stop-color="#f0e2b4"/><stop offset=".7" stop-color="#d8c58e"/><stop offset="1" stop-color="#bda46a"/></radialGradient>
    <filter id="wm-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .25  0 0 0 0 .18  0 0 0 0 .08  0 0 0 .55 0"/></filter>
    <filter id="wm-soft"><feGaussianBlur stdDeviation="1.1"/></filter>
    <clipPath id="wm-clip"><path d="${LAND}"/></clipPath>
  </defs>
  <rect width="160" height="90" rx="3" fill="url(#wm-sea)"/>${waves}
  <path d="${LAND}" transform="translate(0 3.2)" fill="#5a3f1e" opacity=".85"/><path d="${LAND}" transform="translate(.4 1.6)" fill="#7a5a30"/>
  <path d="${LAND}" fill="url(#wm-land)" stroke="#8a6a3a" stroke-width=".5"/>
  <g clip-path="url(#wm-clip)">
    ${fields.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity=".7" transform="skewX(-12) translate(${y * .21} 0)"/>`).join('')}
    <ellipse cx="27" cy="39" rx="8" ry="5.2" fill="#8fb86a" opacity=".85"/><ellipse cx="62" cy="35" rx="40" ry="28" fill="#fff" opacity=".13"/>
    <path d="M20 24 C30 30 35 44 40 53 C45 62 52 72 58 80" fill="none" stroke="#4a8ab8" stroke-width="2" stroke-linecap="round"/><path d="M20 24 C30 30 35 44 40 53 C45 62 52 72 58 80" fill="none" stroke="#8cc8ec" stroke-width=".8" stroke-linecap="round"/>
    <rect x="76" y="42" width="15" height="11" rx="3.5" fill="#7fb35a" stroke="#4a7a34" stroke-width=".3"/><ellipse cx="84" cy="49" rx="3.4" ry="1.6" fill="#7fc0e8"/>
    <path d="M76 4 C72 18 66 40 62 66" fill="none" stroke="#a89468" stroke-width="2.4" opacity=".6"/><path d="M76 4 C72 18 66 40 62 66" fill="none" stroke="#f4ecd0" stroke-width=".4" stroke-dasharray="1.4 1.4" opacity=".8"/>
    <ellipse cx="62" cy="35" rx="40" ry="28" fill="none" stroke="#a08a60" stroke-width=".5" stroke-dasharray="2 1.4"/>
    ${mount}
    <ellipse cx="97" cy="83" rx="7" ry="3.6" fill="#f2a6c2" opacity=".9"/><ellipse cx="95" cy="82.4" rx="3" ry="1" fill="#fff" opacity=".4"/>
  </g>
  <path d="${ISLE}" transform="translate(0 2)" fill="#5a3f1e" opacity=".8"/><path d="${ISLE}" fill="#9ac86a" stroke="#6a8a3a" stroke-width=".5"/>
  <path d="M134 72 q6 -3 12 0 M133 76 q8 -3 16 0 M135 80 q7 -3 14 0" fill="none" stroke="#6aa03a" stroke-width=".7" opacity=".8"/><path d="M147 69 L150 63 L153 69Z" fill="#7a6a5a" stroke="#4a3a2a" stroke-width=".3"/>
  <text class="wm-reg" x="62" y="5.4">M  A  D  R  I  D</text><text class="wm-reg" x="14" y="86" transform="rotate(-8 14 86)">CASTILLA</text><text class="wm-reg wm-sea" x="140" y="30">Mar Mediterráneo</text><text class="wm-reg wm-sea" x="146" y="62">Bali</text>
  <g transform="translate(16 80)" opacity=".85"><circle r="5.2" fill="#f4ecd0" stroke="#6a4a22" stroke-width=".4"/><path d="M0 -5 L1.4 0 L0 5 L-1.4 0Z" fill="#c8503a"/><path d="M-5 0 L0 1.2 L5 0 L0 -1.2Z" fill="#6a4a22"/><text y="-6.4" style="font-size:2.4px;text-anchor:middle;fill:#5a3a1a;font-weight:700">N</text></g>
  <rect width="160" height="90" rx="3" filter="url(#wm-grain)" opacity=".16" pointer-events="none"/>`;
  return _art;
}

// ---- pantalla ----
const MAP_CSS = `#wmap{background:linear-gradient(180deg,#1a2650,#0c1330)!important;position:absolute;inset:3% 3% 4%;z-index:6;display:flex;flex-direction:column;padding:.7em 1em .8em;gap:.4em}
#wmap .wm-head{display:flex;justify-content:space-between;align-items:baseline;gap:1em}#wmap h4{margin:0;color:var(--brass,#e2bd62);font-size:1.05em}#wmap .wm-key{color:var(--muted);font-size:.72em;white-space:nowrap}
#wmap .wm-body{flex:1;min-height:0;display:flex;gap:.9em}#wmap .wm-art{flex:1;min-width:0;perspective:1200px;display:flex;align-items:center;justify-content:center}
#wmap svg{width:100%;height:100%;transform:rotateX(8deg) scale(1.06);transform-origin:50% 70%;filter:drop-shadow(0 10px 9px rgba(0,0,0,.55));touch-action:manipulation}
#wmap .wm-info{width:31%;min-width:11.5em;display:flex;flex-direction:column;gap:.5em;overflow:auto;padding:.5em .7em;background:rgba(8,14,34,.55);border:2px solid rgba(226,189,98,.4);border-radius:8px}
#wmap .wm-info h5{margin:0;color:var(--gold);font-size:1.1em}#wmap .wm-info p{margin:0;line-height:1.25;font-size:.9em;white-space:pre-line}#wmap .wm-info .st{color:var(--muted)}#wmap .wm-info .ob{color:var(--brass,#e2bd62)}#wmap .wm-info .no{color:#ff9a8a}
#wmap .wm-btn{display:flex;gap:.5em;margin-top:auto}#wmap .wm-btn button{flex:1;font:inherit;color:var(--ink);background:linear-gradient(180deg,#2b3d72,#141f45);border:2px solid var(--brass,#e2bd62);border-radius:7px;padding:.45em .3em;cursor:pointer}#wmap .wm-btn button:disabled{opacity:.4}#wmap .wm-btn button.go{background:linear-gradient(180deg,#e94f37,#9a2a1c)}
@media (max-aspect-ratio:11/10){#wmap .wm-body{flex-direction:column}#wmap .wm-info{width:auto;min-width:0;max-height:38%}}
#wmap .wm-reg{font-size:2.5px;fill:rgba(90,60,26,.5);text-anchor:middle;letter-spacing:.35px;font-family:inherit}#wmap .wm-reg.wm-sea{fill:rgba(220,240,255,.55)}
#wmap .nd{cursor:pointer}#wmap .nd text{font-size:3px;text-anchor:middle;paint-order:stroke;stroke:#2a1a08;stroke-width:.9px;fill:#fff7e0;font-family:inherit;font-weight:700}
#wmap .nd.ghost text{fill:#d8cba8;font-weight:400}#wmap .nd.ghost .ic{opacity:.45;filter:grayscale(1)}#wmap .nd .q{font-size:4.2px;fill:#6a5a3a;stroke:none;text-anchor:middle;font-weight:700}
#wmap .selring{fill:none;stroke:#e94f37;stroke-width:.7;stroke-dasharray:1.6 1;animation:wmspin 3s linear infinite;transform-box:fill-box;transform-origin:center}@keyframes wmspin{to{transform:rotate(360deg)}}
#wmap .here-pin{fill:#e94f37;stroke:#fff;stroke-width:.4;animation:wmbob .7s ease-in-out infinite alternate}#wmap .goal-flag{animation:wmbob .9s ease-in-out infinite alternate}@keyframes wmbob{to{transform:translateY(-1.1px)}}
#wmap .routeline{fill:none;stroke:#ffd75a;stroke-width:1.3;stroke-linecap:round;stroke-dasharray:1.6 1.6;animation:wmdash .9s linear infinite;filter:drop-shadow(0 0 1px #7a5400)}@keyframes wmdash{to{stroke-dashoffset:-3.2}}
@media (prefers-reduced-motion:reduce){#wmap *{animation:none!important}}`;
if (!document.getElementById('wmap-css')){ const s = document.createElement('style'); s.id = 'wmap-css'; s.textContent = MAP_CSS; document.head.appendChild(s); }

function mapState(){
  const hereMap = G.map, here = nodeOf(hereMap), o = guideRefresh().obj, tgt = o?.loc ? nodeOf(o.loc.map) : null;
  const disc = id => !!flag('enter:' + id) || id === here, route_ = [];
  if (o?.loc && MAPS[o.loc.map]){ const r = route(hereMap, o.loc.map) || route(hereMap, o.loc.map, false) || []; let prev = here; if (here) route_.push(here); for (const s of r){ const n = nodeOf(s.map); if (n && n !== prev){ route_.push(n); prev = n; } } }
  const ghost = id => !disc(id) && MAP_EDGES.some(([a, b]) => (a === id && disc(b)) || (b === id && disc(a)));
  const vis = id => disc(id) || ghost(id) || route_.includes(id) || id === tgt;
  return { here, obj:o, tgt, disc, ghost, vis, route:route_ };
}
function canTravel(id, st){
  const kind = GUION.zones[MAPS[id].zone]?.kind;
  if (id === st.here) return 'Ya estáis aquí.';
  if (!st.disc(id)) return 'Aún no habéis estado.';
  if (!zoneOpen(id)) return blockedLines(id).slice(1).join('\n') || 'Cerrado por ahora.';
  if (kind === 'dungeon' || MAPS[id].air) return 'A este sitio se entra a pie: es una mazmorra.';
  return '';
}
function mapSvg(st, sel){
  const edges = MAP_EDGES.filter(([a, b]) => st.vis(a) && st.vis(b)).map(([a, b]) => { const full = st.disc(a) && st.disc(b), air = a === 'bali' || b === 'bali', d = edgePath(a, b);
    return air ? `<path d="${d}" fill="none" stroke="#fff" stroke-width=".5" stroke-dasharray="1.2 1.4" opacity="${full ? .9 : .4}"/>`
      : `<path d="${d}" fill="none" stroke="#5a3a1c" stroke-width="1.5" stroke-linecap="round" opacity="${full ? 1 : .35}"/><path d="${d}" fill="none" stroke="${full ? '#f4e4b4' : '#cdb888'}" stroke-width=".85" stroke-linecap="round" opacity="${full ? 1 : .55}"/><path d="${d}" fill="none" stroke="#b8862a" stroke-width=".28" stroke-dasharray=".9 1" opacity="${full ? .9 : 0}"/>`; }).join('');
  const rt = st.route.length > 1 ? `<path class="routeline" d="${st.route.map((id, i) => i ? `L${MAPN[id][0]} ${MAPN[id][1]}` : `M${MAPN[id][0]} ${MAPN[id][1]}`).join('')}"/>` : '';
  const nodes = MAPN_IDS.filter(id => st.vis(id)).sort((a, b) => MAPN[a][1] - MAPN[b][1]).map(id => { const [x, y, lbl, ic] = MAPN[id], d = st.disc(id), locked = d && !zoneOpen(id) && MAPS[id].zone;
    return `<g class="nd${d ? '' : ' ghost'}" data-id="${id}" transform="translate(${x} ${y})"><ellipse cy="3.2" rx="4.6" ry="1.5" fill="rgba(40,24,6,.35)"/>
      ${d ? `<g class="ic">${ICON[ic]}</g>` : `<circle r="3" fill="#e8dcc0" stroke="#8a7a58" stroke-width=".4" stroke-dasharray="1 .7"/><text class="q" y="1.5">?</text>`}
      ${locked ? '<g transform="translate(3 -3.6)"><rect x="-1.5" y="-.2" width="3" height="2.4" rx=".4" fill="#c8a030" stroke="#3a2a00" stroke-width=".3"/><path d="M-.9 -.2 V-1 Q0 -2.2 .9 -1 V-.2" fill="none" stroke="#3a2a00" stroke-width=".4"/></g>' : ''}
      <text y="7.4">${esc(d ? lbl : '???')}</text>
      ${id === st.here ? '<path class="here-pin" d="M0 -7.6 L-1.8 -10.4 A2.1 2.1 0 1 1 1.8 -10.4Z"/>' : ''}
      ${id === st.tgt ? `<g class="goal-flag" transform="translate(0 -9)"><rect x="-.25" y="-3" width=".5" height="6" fill="#5a3a1a"/><path d="M.25 -3 H4 L3 -1.7 L4 -.4 H.25Z" fill="#ffd75a" stroke="#5a3a00" stroke-width=".3"/></g>` : ''}
      ${id === sel ? '<circle class="selring" r="5.4"/>' : ''}
    </g>`; }).join('');
  return `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa de Madrid">${mapArt()}${edges}${rt}${nodes}</svg>`;
}
function mapInfo(st, sel){
  const m = MAPS[sel], d = st.disc(sel), why = canTravel(sel, st), isT = sel === st.tgt;
  const status = sel === st.here ? 'Aquí estáis ahora.' : !d ? 'Sin descubrir. Hay un camino que lleva hasta allí.' : zoneOpen(sel) ? 'Visitado.' : 'Cerrado por ahora.';
  const o = st.obj;
  return `<h5>${esc(d ? placeFull(sel) : '???')}</h5><p class="st">${esc(status)}</p>`
    + (d && !zoneOpen(sel) ? `<p class="no">${esc(blockedLines(sel).slice(1).join('\n'))}</p>` : '')
    + (isT && o ? `<p class="ob">▶ Objetivo: ${esc(o.text)}${o.where ? '\n→ ' + esc(o.where) : ''}</p>` : o ? `<p class="ob">▶ ${esc(o.text)}${o.where ? '\n→ ' + esc(o.where) : ''}</p>` : '')
    + `<div class="wm-btn"><button class="go" data-a="go"${why ? ' disabled' : ''}>Viajar</button><button data-a="close">Cerrar</button></div>`;
}
async function worldMap(scene){
  const st = mapState(); if (!st.here) return say('Aún no conocéis ningún sitio que marcar en el mapa.');
  let sel = st.here; const box = el('div', 'panel'); box.id = 'wmap';
  box.innerHTML = `<div class="wm-head"><h4>Mapa de Madrid · ${clockLabel()}</h4><span class="wm-key">📍 aquí · ⚑ objetivo · candado: cerrado · ← ↑ ↓ → elegir · A viajar · B cerrar</span></div><div class="wm-body"><div class="wm-art"></div><aside class="wm-info"></aside></div>`;
  box.querySelector('.wm-key').textContent = 'Chincheta: aquí · Bandera: objetivo · A: viajar · B: cerrar';
  UI.appendChild(box);
  const art = box.querySelector('.wm-art'), info = box.querySelector('.wm-info');
  const draw = () => { art.innerHTML = mapSvg(st, sel); info.innerHTML = mapInfo(st, sel); };
  const near = d => { const [cx, cy] = MAPN[sel]; let best = null, bd = 1e9;
    for (const id of MAPN_IDS){ if (id === sel || !st.vis(id)) continue; const [x, y] = MAPN[id], dx = x - cx, dy = y - cy; if ((d === 'left' && dx >= -1) || (d === 'right' && dx <= 1) || (d === 'up' && dy >= -1) || (d === 'down' && dy <= 1)) continue;
      const along = d === 'left' || d === 'right' ? Math.abs(dx) : Math.abs(dy), cross = d === 'left' || d === 'right' ? Math.abs(dy) : Math.abs(dx), dd = along + cross * 1.6; if (dd < bd){ bd = dd; best = id; } } return best; };
  draw();
  const pick = await new Promise(res => {
    const end = v => { Input.stack.splice(Input.stack.indexOf(h), 1); res(v); };
    const go = () => { const why = canTravel(sel, st); if (why){ toast(why.split('\n')[0]); sfx('bump'); } else end(sel); };
    const h = k => { if (k === 'b' || k === 'start') end(null); else if (k === 'a') go(); else { const n = near(k); if (n){ sel = n; sfx('blip'); draw(); } } };
    Input.stack.push(h);
    box.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a, g = e.target.closest('.nd');
      if (a === 'close') return end(null); if (a === 'go') return go();
      if (g){ const id = g.dataset.id; if (id === sel && !canTravel(id, st) && e.detail > 1) return go(); sel = id; sfx('blip'); draw(); } };
  });
  box.remove();
  if (!pick) return;
  let x = 1, y = 1; const w = Object.values(MAPS).flatMap(m => m.warps || []).find(q => q.to === pick); if (w){ x = w.tx; y = w.ty; } else if (MAPS[pick].start){ x = MAPS[pick].start.x; y = MAPS[pick].start.y; }
  await irisClose(300); scene.loadMap(pick, x, y, 'down'); await irisOpen(300);
}
