'use strict';
// Arte generado en código. Personas 48x48, criaturas 32x32, retratos 56x56.
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const SK = {light:0xf0c8a0, mid:0xe0b08a, tan:0xd9a07a, brown:0x9a6040, dark:0x6e4428, pale:0xf6d8c0};
const CAST = {
  nico:{name:'Nico', skin:SK.mid, hair:'messy', hc:0x3a2a1a, top:0x2f6f8f, tt:'hoodie', pants:0x3a5a8c},
  hugo:{name:'Hugo', skin:SK.light, hair:'slick', hc:0x2a2a2a, top:0x1f2638, tt:'suit', inner:0xf2f2f2, tie:0x8a1c1c, pants:0x1f2638, h:.86, glasses:1},
  beni:{name:'Beni', skin:SK.light, hair:'short', hc:0x6b4a2a, top:0xd0342f, pants:0x3a5a8c, h:1.12, w:1.45, belly:1.4},
  julian:{name:'Julián «El Gorrón»', skin:SK.mid, hair:'patchy', hc:0x6a5a4a, top:0xe6e6e6, tt:'tank', pants:0x6b6b5a, h:.84, belly:1, beard:'stubble'},
  cortina:{name:'Cortina', skin:SK.light, hair:'short', hc:0x6b4a2a, top:0x7a5a3a, pants:0x3a3a3a, w:.75},
  vera:{name:'Vera', skin:SK.tan, hair:'longmessy', hc:0x7a2a8a, top:0xf08a3a, pants:0x2c3e66, phones:1},
  alba:{name:'Alba', skin:SK.mid, hair:'bob', hc:0x2a1a12, top:0xf4f4f4, pants:0x3a5a8c},
  octavio:{name:'Octavio', skin:SK.light, hair:'sides', hc:0x4a3a2a, top:0x2b4c8c, tt:'suit', inner:0xdfe6f0, pants:0xc8b48a, stache:1, frown:1},
  leandro:{name:'Leandro', skin:SK.tan, hair:'short', hc:0x4a3a2a, top:0x3f9a52, tt:'polo', pants:0x6b5a3a, h:.84, w:1.35, belly:1.3, glasses:1},
  saul:{name:'Saúl', skin:SK.light, hair:'short', hc:0x5a3a22, top:0xf0cc3a, pants:0x3a5a8c, belly:.8},
  elias:{name:'Elías', skin:SK.light, hair:'receding', hc:0x4a3a2a, top:0x7a5a3a, pants:0x4a3a2a},
  madre:{name:'La Madre de Elías', skin:SK.light, hair:'bun', hc:0x9a9a9a, top:0x8a5aa8, tt:'cardigan', inner:0xe8e0f0, pants:0x4a4a5a, h:.82, glasses:1},
  cipriano:{name:'Cipriano «el Conferencias»', skin:SK.light, hair:'messy', hc:0xe8c86a, top:0x6b7a4a, pants:0x6b6b5a, hunch:1},
  bruno:{name:'Bruno', skin:SK.light, hair:'short', hc:0x2a1a12, top:0xf0f0f0, tt:'tank', pants:0x3a5a8c, w:1.12},
  tio:{name:'El Tío de la Autoescuela', skin:SK.light, hair:'bald', top:0xd0342f, tt:'vest', pants:0x3a5a8c, h:1.2, w:1.75, belly:1.7},
  tanis:{name:'Tanis', skin:SK.light, hair:'longmessy', hc:0x5a3a22, top:0x262428, tt:'leather', inner:0x9a9a9a, pants:0x3a5a8c, h:.95, w:1.6, beard:'big', chains:1},
  fermin:{name:'Fermín', skin:SK.tan, hair:'buzz', hc:0x2a1a12, top:0x2a9a6a, tt:'tank', pants:0x8a7a5a, w:1.2},
  ann:{name:'Mei', skin:0xf2d6a8, hair:'short', hc:0x111111, top:0x3a2a5a, pants:0x2a2a3a, h:.95},
  rodolfo:{name:'Rodolfo', skin:SK.light, hair:'slick', hc:0x6b4a2a, top:0x4a7ac8, pants:0x3a3a4a, h:1.12, eye:0x2a8aff},
  rufo:{name:'Rufo', skin:SK.light, hair:'short', hc:0x6b4a2a, top:0x2a9a9a, tt:'polo', pants:0x2c3e66, h:.84, chin:1},
  cuco:{name:'Don Cuco «El Cantor»', skin:SK.mid, hair:'quiff', hc:0x1a1214, top:0x1e1e22, pants:0x2c3e66, h:1.1},
  casero:{name:'Don Anselmo, el Casero', skin:SK.light, hair:'bald', top:0x2a2a2a, pants:0x4a4a4a, h:1.1},
};

// ---------------- PÍXELES: utilidades ----------------
const mk = (w,h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hx = c => '#'+(c>>>0).toString(16).padStart(6,'0');
function sh(c,f){ let r=c>>16&255, g=c>>8&255, b=c&255; if (f<1){ r*=f; g*=f; b*=f; } else { const k=f-1; r+=(255-r)*k; g+=(255-g)*k; b+=(255-b)*k; } return `rgb(${r|0},${g|0},${b|0})`; }
const rngOf = h => { let s = (h>>>0)||1; return () => ((s = (s*1664525+1013904223)>>>0) / 4294967296); };
const pk = (rr,a) => a[Math.floor(rr()*a.length)];
function hsh(x,y){ let h = (Math.imul(x,374761393) + Math.imul(y,668265263))>>>0; h = Math.imul(h^(h>>>13),1274126177)>>>0; return h; }
function penOf(g){ return (x,y,w,h,col) => { g.fillStyle = col; g.fillRect(x,y,w,h); }; }
function ellF(g,cx,cy,rx,ry,col){ g.fillStyle = col; for (let y=-ry; y<=ry; y++){ const hw = Math.round(rx*Math.sqrt(Math.max(0,1-(y*y)/((ry+.5)*(ry+.5))))); g.fillRect(Math.round(cx-hw),Math.round(cy+y),hw*2+1,1); } }
function ball(g,cx,cy,rx,ry,c){ ellF(g,cx,cy,rx,ry,sh(c,.7)); ellF(g,cx-.5,cy-1,Math.max(1,rx-1),Math.max(1,ry-1),hx(c)); ellF(g,cx-rx*.4,cy-ry*.45,Math.max(1,Math.round(rx*.3)),Math.max(1,Math.round(ry*.22)),sh(c,1.4)); }
function outline(c,col=[42,22,40]){
  const g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(0,0,w,h), a = d.data, o = new Uint8ClampedArray(a);
  const on = (x,y) => x>=0 && y>=0 && x<w && y<h && a[(y*w+x)*4+3] > 60;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++){ const i=(y*w+x)*4; if (a[i+3]>60) continue; if (on(x-1,y)||on(x+1,y)||on(x,y-1)||on(x,y+1)){ o[i]=col[0]; o[i+1]=col[1]; o[i+2]=col[2]; o[i+3]=255; } }
  g.putImageData(new ImageData(o,w,h),0,0); return c;
}
function ceyes(g,cx,cy,sep,view,col='#201828'){
  if (view===1) return;
  const xs = view===2 ? [cx-sep-2] : [cx-sep, cx+sep];
  for (const x0 of xs){ const x = Math.round(x0)-1; g.fillStyle=col; g.fillRect(x,cy-1,2,3); g.fillStyle='#fff'; g.fillRect(x,cy-1,1,1); }
}

// ---------------- PERSONAS: pelo y extras (compartido sprite/retrato) ----------------
function paintHair(R,X0,Y0,u,view,c){
  const hc = c.hc||0x222222, hcol = hx(hc), hhi = sh(hc,1.5);
  const H = (a,b,w,h,col=hcol) => { const x0=Math.round(a*u), y0=Math.round(b*u); R(X0+x0,Y0+y0,Math.max(1,Math.round((a+w)*u)-x0),Math.max(1,Math.round((b+h)*u)-y0),col); };
  const up = view===1, side = view===2;
  switch (c.hair){
    case 'afro': H(-2,-4,16,8); H(-1,-5,14,1); if (up) H(-2,0,16,10); else if (side) H(8,0,6,8); else { H(-2,3,2,4); H(12,3,2,4); } H(1,-4,4,1,hhi); H(0,-3,2,1,hhi); break;
    case 'bowl': H(-1,-1,14,4); if (up) H(-1,0,14,9); else if (side){ H(-1,2,4,3); H(7,2,6,7); } else { H(-1,2,14,3); H(-1,4,2,4); H(11,4,2,4); } H(2,-1,4,1,hhi); break;
    case 'short': H(0,-1,12,3); if (up) H(0,0,12,7); else if (side) H(7,1,5,5); else { H(-1,0,1,4); H(12,0,1,4); } H(2,-1,3,1,hhi); break;
    case 'slick': H(0,-2,12,4); if (up) H(0,0,12,8); else if (side) H(6,1,6,6); else { H(-1,0,1,4); H(12,0,1,4); } H(1,-2,8,1,hhi); break;
    case 'quiff': H(0,-1,12,3); H(1,-3,6,2); if (up) H(0,0,12,7); else if (side) H(7,1,5,5); else { H(-1,0,1,4); H(12,0,1,4); } H(2,-3,3,1,hhi); break;
    case 'buzz': H(0,0,12,2); if (up) H(0,0,12,6); else if (side) H(7,1,5,4); break;
    case 'sides': if (up) H(0,4,12,5); else if (side) H(8,3,4,5); else { H(-1,3,2,4); H(11,3,2,4); } H(3,0,3,1,sh(c.skin,1.25)); break;
    case 'receding': H(5,0,2,1); if (up) H(0,3,12,6); else if (side) H(8,2,4,6); else { H(-1,2,2,5); H(11,2,2,5); } H(3,0,2,1,sh(c.skin,1.25)); break;
    case 'patchy': H(1,0,3,2); H(7,-1,3,2); H(4,1,2,1); if (up) H(2,4,8,3); break;
    case 'messy': H(0,-1,12,3); H(1,-2,2,1); H(5,-3,2,2); H(9,-2,2,1); if (up) H(0,0,12,7); else if (side) H(7,1,5,5); else { H(-1,0,1,5); H(12,0,1,5); } H(3,-1,3,1,hhi); break;
    case 'long': H(0,-1,12,3); if (up) H(-1,0,14,15); else if (side) H(5,0,8,14); else { H(-1,0,2,15); H(11,0,2,15); } H(2,-1,4,1,hhi); break;
    case 'wavy': H(-1,-1,14,3); if (up) H(-2,0,16,15); else if (side) H(5,0,9,14); else { H(-2,0,3,15); H(11,0,3,15); H(-3,5,1,3); H(14,8,1,3); } H(2,-1,4,1,hhi); break;
    case 'longmessy': H(-1,-1,14,3); H(2,-2,2,1); H(8,-2,2,1); if (up) H(-1,0,14,13); else if (side) H(5,0,8,12); else { H(-1,0,2,12); H(11,0,2,12); } break;
    case 'bob': H(-1,-1,14,3); if (up) H(-1,0,14,11); else if (side) H(5,0,8,11); else { H(-1,0,2,11); H(11,0,2,11); H(1,1,10,1); } H(2,-1,4,1,hhi); break;
    case 'bun': H(0,-1,12,2); H(4,-4,4,3); if (up) H(0,0,12,7); else if (side) H(7,0,5,5); else { H(-1,0,1,4); H(12,0,1,4); } break;
    default: H(3,1,2,1,sh(c.skin,1.3));
  }
}
function paintExtras(R,X0,Y0,u,view,c){
  const H = (a,b,w,h,col) => { const x0=Math.round(a*u), y0=Math.round(b*u); R(X0+x0,Y0+y0,Math.max(1,Math.round((a+w)*u)-x0),Math.max(1,Math.round((b+h)*u)-y0),col); }, hc = hx(c.hc||0x222222), sd = view===2, skin = hx(c.skin);
  if (view===1){ if (c.phones){ H(0,-2,12,1,'#222'); H(-2,3,2,4,'#ff3a6a'); H(12,3,2,4,'#ff3a6a'); } return; }
  if (c.beard==='stubble') sd ? H(-1,7,8,3,'rgba(60,30,20,.28)') : H(1,7,10,3,'rgba(60,30,20,.28)');
  if (c.beard==='big'){ if (sd) H(-1,6,9,7,hc); else { H(-1,6,14,7,hc); H(5,8,2,1,'#5a2a2a'); } }
  if (c.stache) sd ? H(-1,7,4,1,hc) : H(4,7,4,1,hc);
  if (c.chin) sd ? H(-1,10,4,2,skin) : H(4,10,4,3,skin);
  if (c.septum) sd ? H(-1,7,1,1,'#e0e0ea') : H(5,7,2,1,'#e0e0ea');
  if (c.cig){ if (sd){ H(-3,8,3,1,'#f4f4f4'); H(-4,8,1,1,'#ff6a2a'); } else { H(9,8,3,1,'#f4f4f4'); H(12,8,1,1,'#ff6a2a'); } }
  if (c.phones){ H(0,-2,12,1,'#222'); if (sd) H(5,3,3,4,'#ff3a6a'); else { H(-2,3,2,4,'#ff3a6a'); H(12,3,2,4,'#ff3a6a'); } }
}
// ---------------- PERSONAS: sprite 48×48 (jefes 64×64) ----------------
// frames: 0 quieto · 1 respira · 2-5 ciclo de paso · 6 golpe · 7 herido — vistas: 0 abajo, 1 arriba, 2 lado (izquierda)
function paintHuman(g,c,view,frame,k=1){
  const R0 = penOf(g), q = v => Math.round(v*k);
  const R = (x,y,w,h,col) => { const x0=q(x), y0=q(y); R0(x0,y0,Math.max(1,q(x+w)-x0),Math.max(1,q(y+h)-y0),col); };
  const clr = (x,y) => g.clearRect(q(x),q(y),Math.max(1,q(x+1)-q(x)),Math.max(1,q(y+1)-q(y)));
  const w = c.w||1, h = c.h||1, L = Math.max(5,Math.round(7+(h-1)*10)), bw = Math.max(11,Math.min(26,Math.round(15*w))), TB = 10, cx = 24;
  const walk = frame>=2 && frame<=5 ? frame-2 : -1, atk = frame===6, hurt = frame===7;
  const bob = (walk===1||walk===3) ? -1 : 0, breath = frame===1 ? 1 : 0;
  const legTop = 46-L, tT = legTop-TB+bob+breath, Y0 = tT-15+(c.hunch?3:0)-(hurt?1:0);
  const lean = atk ? (view===2?-2:0) : hurt ? (view===2?2:0) : 0, X0 = cx-9+lean;
  const skin = hx(c.skin), sk2 = sh(c.skin,.8), sk3 = sh(c.skin,1.15);
  const topN = c.tt==='none' ? c.skin : c.top, top = hx(topN), top2 = sh(topN,.7), top3 = sh(topN,1.22);
  const pants = hx(c.pants), pants2 = sh(c.pants,.68), pants3 = sh(c.pants,1.2), shoe = '#2a2026', shoe2 = '#4a4048';
  const bare = c.tt==='tank'||c.tt==='none', armCol = bare ? skin : top, armCol2 = bare ? sk2 : top2;
  const hdark = sh(c.hc||0x222222,.6), eye = hx(c.eye||0x1e1620), inner = hx(c.inner||0xffffff);
  const as = walk===0 ? 2 : walk===2 ? -2 : 0, legH = 44-(legTop+bob);
  if (view===2){
    const tw = Math.max(8,Math.round(bw*.68)), tx = cx-(tw>>1)+lean, fo = walk===0 ? -3 : walk===2 ? 3 : 0;
    R(cx-1-fo,legTop+bob,4,legH,pants2); R(cx-2-fo,44,5,2,shoe2);
    R(cx-3+fo,legTop+bob,4,legH,pants); R(cx-3+fo,legTop+bob,1,legH,pants3); R(cx-4+fo,44,5,2,shoe); R(cx-4+fo,44,2,1,'#6a6068');
    if (c.tt==='hoodie') R(tx+tw-3,tT-3,4,5,top2);
    R(tx,tT,tw,TB-breath,top); R(tx+tw-3,tT,3,TB-breath,top2); R(tx,tT,tw,1,top3); R(tx,tT+TB-breath-1,tw,1,top2);
    if (c.belly){ R(tx-3,tT+3,4,TB-3,top); R(tx-3,tT+TB-1,4,1,top2); }
    if (c.tt==='vest'){ R(tx,tT+1,4,TB-2,'#e8ff3a'); R(tx,tT+5,tw,1,'#e0e0e0'); }
    if (c.tt==='suit'||c.tt==='leather'||c.tt==='cardigan') R(tx,tT,2,6,inner);
    if (atk){ R(tx-8,tT+3,9,3,armCol); R(tx-8,tT+5,9,1,armCol2); R(tx-11,tT+2,4,4,skin); }
    else { R(cx-2+as+lean,tT+1,4,9,armCol); R(cx+1+as+lean,tT+1,1,9,armCol2); R(cx-2+as+lean,tT+10,4,2,skin); }
  } else {
    const lw = Math.max(4,(bw>>1)-1), lx = cx-lw-1, rx = cx+1, liftL = walk===2 ? 2 : 0, liftR = walk===0 ? 2 : 0;
    R(lx,legTop+bob,lw,legH-liftL,pants); R(rx,legTop+bob,lw,legH-liftR,pants);
    R(lx,legTop+bob,1,legH-liftL,pants3); R(rx+lw-1,legTop+bob,1,legH-liftR,pants2);
    R(lx-1,44-liftL,lw+1,2,shoe); R(rx,44-liftR,lw+1,2,shoe);
    if (view===0){ R(lx-1,44-liftL,lw+1,1,shoe2); R(rx,44-liftR,lw+1,1,shoe2); }
    const tx = cx-(bw>>1);
    if (c.tt==='hoodie') R(cx-7,tT-2,14,3,top2);
    R(tx,tT,bw,TB-breath,top); R(tx+bw-3,tT,3,TB-breath,top2); R(tx,tT,bw,1,top3); R(tx,tT+TB-breath-1,bw,1,top2);
    if (c.belly){ R(tx-1,tT+4,bw+2,TB-4,top); R(tx+bw-2,tT+4,3,TB-4,top2); R(tx+2,tT+5,3,2,top3); }
    if (view===0){
      if (c.tt==='suit'||c.tt==='leather'||c.tt==='cardigan'){ R(cx-2,tT,5,TB-1,inner); R(cx-3,tT,1,6,top2); R(cx+3,tT,1,6,top2);
        if (c.tie){ R(cx-1,tT+1,3,1,hx(c.tie)); R(cx,tT+2,1,TB-4,hx(c.tie)); }
        if (c.tt==='cardigan') for (let i=0;i<3;i++) R(cx+4,tT+2+i*3,1,1,'#f0e0a0');
        if (c.tt==='leather'){ R(tx,tT,3,2,top3); R(tx+bw-3,tT,3,2,top3); } }
      if (c.tt==='hoodie'){ R(tx+3,tT+6,bw-6,3,top2); R(cx-2,tT+1,1,4,'#dddddd'); R(cx+2,tT+1,1,4,'#dddddd'); }
      if (c.tt==='polo'){ R(cx-3,tT,7,2,top3); R(cx,tT+2,1,3,top2); }
      if (c.tt==='tank'){ R(tx,tT,3,3,skin); R(tx+bw-3,tT,3,3,skin); }
      if (c.tt==='none'){ R(cx-5,tT+3,4,1,sk2); R(cx+2,tT+3,4,1,sk2); R(cx,tT+4,1,5,sk2); R(cx-2,tT+6,5,1,sk2); }
      if (c.tt==='vest'){ R(tx+1,tT+1,4,TB-2,'#e8ff3a'); R(tx+bw-5,tT+1,4,TB-2,'#e8ff3a'); R(tx,tT+6,bw,1,'#e0e0e0'); }
      if (c.chains){ R(cx+2,legTop,4,1,'#c8c8d0'); R(cx+5,legTop+1,1,2,'#c8c8d0'); }
    }
    if (atk && view===0){ R(tx-3,tT+1,3,6,armCol); R(tx+bw,tT+1,3,6,armCol); R(cx-6,tT+TB-3,4,4,skin); R(cx+2,tT+TB-3,4,4,skin); }
    else if (atk){ R(tx-3,tT-4,3,9,armCol); R(tx+bw,tT-4,3,9,armCol); }
    else { R(tx-3,tT+1+as,3,9,armCol); R(tx-3,tT+1+as,1,9,armCol2); R(tx-3,tT+10+as,3,2,skin); R(tx+bw,tT+1-as,3,9,armCol); R(tx+bw+2,tT+1-as,1,9,armCol2); R(tx+bw,tT+10-as,3,2,skin); }
  }
  // cuello y cabeza
  R(cx-3+lean,Y0+15,6,2,sk2);
  R(X0,Y0,18,16,skin);
  for (const [x,y] of [[X0,Y0],[X0+1,Y0],[X0,Y0+1],[X0+17,Y0],[X0+16,Y0],[X0+17,Y0+1],[X0,Y0+15],[X0,Y0+14],[X0+1,Y0+15],[X0+17,Y0+15],[X0+17,Y0+14],[X0+16,Y0+15]]) clr(x,y);
  if (view===0){
    R(X0+15,Y0+3,2,11,sk2); R(X0+3,Y0+14,12,1,sk2); R(X0+3,Y0+2,4,1,sk3); R(X0-1,Y0+7,1,3,skin); R(X0+18,Y0+7,1,3,skin);
    if (c.glasses){ R(X0+3,Y0+6,5,5,'#2a2a2a'); R(X0+10,Y0+6,5,5,'#2a2a2a'); R(X0+8,Y0+7,2,1,'#2a2a2a'); R(X0+4,Y0+7,3,3,'#e4eef4'); R(X0+11,Y0+7,3,3,'#e4eef4'); }
    for (const ex of [X0+4,X0+11]){
      R(ex,Y0+7,3,3,eye); R(ex,Y0+7,1,1,'#ffffff'); if (!c.glasses) R(ex,Y0+6,3,1,'#1a1214');
      if (c.frown){ const l = ex<X0+9; if (l){ R(ex,Y0+3,2,1,hdark); R(ex+2,Y0+4,1,1,hdark); } else { R(ex+1,Y0+3,2,1,hdark); R(ex,Y0+4,1,1,hdark); } }
      else if (c.hair!=='bowl') R(ex,Y0+4,3,1,hdark);
    }
    R(X0+8,Y0+10,2,1,sk2);
    if (atk) R(X0+7,Y0+12,4,2,'#5a1a1a'); else if (hurt) R(X0+7,Y0+12,4,1,'#5a1a1a');
    else { R(X0+7,Y0+12,4,1,'#8a3a3a'); R(X0+6,Y0+11,1,1,'#8a3a3a'); R(X0+11,Y0+11,1,1,'#8a3a3a'); }
    R(X0+2,Y0+11,2,1,'rgba(255,110,110,.45)'); R(X0+14,Y0+11,2,1,'rgba(255,110,110,.45)');
  } else if (view===2){
    R(X0+13,Y0+3,3,11,sk2); R(X0+10,Y0+7,2,3,sk2); R(X0+2,Y0+2,4,1,sk3);
    if (c.glasses){ R(X0+1,Y0+6,5,5,'#2a2a2a'); R(X0+2,Y0+7,3,3,'#e4eef4'); }
    R(X0+3,Y0+7,2,3,eye); R(X0+3,Y0+7,1,1,'#ffffff'); if (c.hair!=='bowl') R(X0+2,Y0+4,3,1,hdark);
    R(X0-1,Y0+9,1,2,skin); R(X0+1,Y0+12,3,1,atk?'#5a1a1a':'#8a3a3a'); R(X0+2,Y0+11,2,1,'rgba(255,110,110,.45)');
  }
  paintExtras(R0,q(X0),q(Y0),1.5*k,view,c);
  paintHair(R0,q(X0),q(Y0),1.5*k,view,c);
}
// ---------------- PERSONAS: retrato 56×56 ----------------
function paintPortrait(c){
  const cv = mk(56,56), g = cv.getContext('2d'), R = penOf(g);
  const X0 = 10, Y0 = 14, cxp = 28;
  const topN = c.tt==='none' ? c.skin : c.top, top = hx(topN), top2 = sh(topN,.72), top3 = sh(topN,1.25), skin = hx(c.skin), sk2 = sh(c.skin,.85);
  const hc = c.hc||0x222222, hdark = sh(hc,.6);
  const sw = Math.round(38*Math.min(c.w||1,1.45)), sx = cxp-(sw>>1);
  if (['long','wavy','longmessy','bob'].includes(c.hair)) R(X0-3,Y0+6,42,40,hx(hc));
  R(sx,47,sw,9,top); R(sx+3,45,sw-6,2,top); R(sx+sw-6,47,6,9,top2); R(sx+3,45,sw-6,1,top3);
  R(cxp-5,42,10,5,sk2);
  if (c.tt==='suit'||c.tt==='leather'||c.tt==='cardigan'){ R(cxp-5,46,10,10,hx(c.inner||0xffffff)); R(cxp-6,46,1,10,top2); R(cxp+5,46,1,10,top2); if (c.tie){ R(cxp-1,47,3,9,hx(c.tie)); R(cxp-2,46,5,2,hx(c.tie)); } }
  if (c.tt==='hoodie'){ R(sx+4,44,sw-8,3,top2); R(cxp-4,47,1,6,'#ddd'); R(cxp+3,47,1,6,'#ddd'); }
  if (c.tt==='polo'){ R(cxp-6,45,12,2,top3); R(cxp-1,47,2,4,top3); }
  if (c.tt==='tank'){ R(sx,47,sw,9,skin); R(cxp-9,47,18,9,top); R(cxp-9,45,3,2,top); R(cxp+6,45,3,2,top); }
  if (c.tt==='none'){ R(cxp-9,51,8,1,sk2); R(cxp+1,51,8,1,sk2); }
  if (c.tt==='vest'){ R(sx+4,46,9,10,'#e8ff3a'); R(sx+sw-13,46,9,10,'#e8ff3a'); R(sx+4,51,sw-8,2,'#d8d8d8'); }
  if (c.tt==='leather') { R(sx,47,6,9,'#141214'); R(sx+sw-6,47,6,9,'#141214'); }
  // cabeza
  R(X0,Y0,36,33,skin);
  for (const [x,y,dx,dy] of [[X0,Y0,1,1],[X0+35,Y0,-1,1],[X0,Y0+32,1,-1],[X0+35,Y0+32,-1,-1]]){ g.clearRect(x,y,1,1); g.clearRect(x+dx,y,1,1); g.clearRect(x,y+dy,1,1); g.clearRect(x+dx*2,y,1,1); g.clearRect(x,y+dy*2,1,1); }
  R(X0+31,Y0+4,4,25,sk2); R(X0+4,Y0+30,28,2,sk2);
  R(X0-3,Y0+13,3,8,skin); R(X0+36,Y0+13,3,8,skin); R(X0-2,Y0+15,1,4,sk2); R(X0+37,Y0+15,1,4,sk2);
  const eye = hx(c.eye||0x4a3020);
  for (const ex of [X0+6,X0+22]){
    if (c.glasses){ R(ex-2,Y0+12,11,10,'#2a2a2a'); R(ex-1,Y0+13,9,8,'#e4eef4'); }
    R(ex,Y0+14,7,6,'#fff'); R(ex+2,Y0+14,4,6,eye); R(ex+3,Y0+15,2,4,'#120c10'); R(ex+3,Y0+15,1,1,'#fff'); R(ex+5,Y0+18,1,1,'#fff'); R(ex,Y0+13,7,1,'#1a1214');
    if (c.frown){ const l = ex<cxp; R(ex,Y0+(l?9:11),3,2,hdark); R(ex+3,Y0+10,1,2,hdark); R(ex+4,Y0+(l?11:9),3,2,hdark); }
    else if (c.hair!=='bowl') R(ex,Y0+10,7,2,hdark);
  }
  if (c.glasses) R(X0+15,Y0+15,6,2,'#2a2a2a');
  R(cxp-1,Y0+20,2,4,sk2); R(cxp+1,Y0+23,1,1,sk2);
  R(cxp-4,Y0+26,8,2,'#8a3a3a'); R(cxp-5,Y0+25,1,1,'#8a3a3a'); R(cxp+4,Y0+25,1,1,'#8a3a3a'); R(cxp-3,Y0+26,6,1,'#c25a5a');
  R(X0+3,Y0+22,5,2,'rgba(255,110,110,.3)'); R(X0+28,Y0+22,5,2,'rgba(255,110,110,.3)');
  paintExtras(R,X0,Y0,3,0,c);
  paintHair(R,X0,Y0,3,0,c);
  return outline(cv);
}

// ---------------- CRIATURAS ORIGINALES (32×32) ----------------
const FOE_PAINT = {
  rat(g,v,f,c){ const R=penOf(g); const tw = f%2?1:-1; R(22,24,6,2,'#f0a8a8'); R(27,22+tw,2,2,'#f0a8a8');
    ball(g,16,22,8,6,c); ball(g,16,14,6,5,c); ellF(g,10,9,3,3,hx(c)); ellF(g,22,9,3,3,hx(c)); ellF(g,10,9,2,2,'#f6b0c0'); ellF(g,22,9,2,2,'#f6b0c0');
    if (v!==1){ R(15,17,3,2,'#f07090'); R(11,16,2,1,'#fff'); R(19,16,2,1,'#fff'); } ceyes(g,16,13,3,v); R(13,27,2,2,'#f0a8a8'); R(18,27,2,2,'#f0a8a8'); },
  blob(g,v,f,c){ const R=penOf(g); ball(g,16,21,10,7,c); R(8,13,16,2,'rgba(140,200,240,.75)'); R(7,15,18,1,'rgba(100,160,220,.8)');
    for (const [x,y] of [[10,22],[20,19],[14,25],[22,24]]) R(x,y,2,2,sh(c,.6)); ceyes(g,16,19,4,v); if (v!==1) { R(14,23,1,1,'#2a1a20'); R(15,24,2,1,'#2a1a20'); R(17,23,1,1,'#2a1a20'); } },
  vape(g,v,f,c){ const R=penOf(g); R(9,5,3,7,'#6a6a74'); R(9,4,3,1,'#8a8a94'); R(20,7,3,5,'#6a6a74'); R(20,6,3,1,'#8a8a94');
    const p = f%2; ellF(g,10,2-p,2,1,'rgba(240,230,255,.85)'); ellF(g,22,4+p,1,1,'rgba(240,230,255,.85)');
    ball(g,11,19,6,5,c); ball(g,21,19,6,5,c); ball(g,16,15,8,6,c); ceyes(g,16,16,3,v); if (v!==1) R(14,20,4,1,'#3a2a4a'); R(12,25,2,3,sh(c,.6)); R(19,25,2,3,sh(c,.6)); },
  bag(g,v,f,c){ const R=penOf(g); ball(g,16,20,9,8,c); R(12,9,3,4,hx(c)); R(17,9,3,4,hx(c)); R(14,11,4,3,'#f0c83a'); ceyes(g,16,18,4,v);
    if (v!==1){ R(11,22,10,3,'#2a1a20'); R(12,22,2,1,'#fff'); R(18,22,2,1,'#fff'); } R(23,15,2,1,sh(c,1.4)); },
  mime(g,v,f,c){ const R=penOf(g); for (let i=0;i<4;i++) R(11,17+i*2,10,2,i%2?'#f4f4f4':'#1a1a20'); R(12,25,3,4,'#1a1a20'); R(17,25,3,4,'#1a1a20');
    ball(g,16,11,6,6,c); R(10,4,12,2,'#1a1a20'); R(14,3,4,1,'#1a1a20'); const hy = f%2?17:19; ellF(g,7,hy,2,2,'#fff'); ellF(g,25,36-hy,2,2,'#fff');
    if (v!==1){ R(v===2?11:13,10,1,3,'#1a1a20'); if (v!==2) R(19,10,1,3,'#1a1a20'); R(15,14,3,1,'#d02a3a'); } },
  lamp(g,v,f,c){ const R=penOf(g); R(15,12,3,16,hx(c)); R(16,12,1,16,sh(c,1.6)); R(12,27,9,2,hx(c)); R(10,3,13,2,hx(c)); R(12,2,9,1,hx(c));
    R(11,5,11,7,f%2?'#ffe9a0':'#ffd870'); R(11,5,11,1,'#fff6c8'); ceyes(g,16,8,2,v,'#3a2a10'); R(9,12,15,1,hx(c)); },
  glitch(g,v,f,c){ const R=penOf(g); const o = [[0,0],[2,-1],[-2,1],[1,0]][f%4]; R(9+o[0],7,14,6,'#ff4fa0'); R(9,13,14,6,'#4fd0ff'); R(9-o[0],19,14,6,'#ffe04f');
    R(9,7,14,1,'#ffb0d8'); for (let i=0;i<4;i++) R(6+((i*7+f*3)%20),5+((i*11)%22),2,1,pick(['#fff','#4fd0ff','#ff4fa0'])); ceyes(g,16,15,3,v); R(13,26,2,3,'#3a3a4a'); R(17,26,2,3,'#3a3a4a'); },
  truck(g,v,f,c){ const R=penOf(g); R(3,10,16,12,hx(c)); R(3,10,16,1,sh(c,1.4)); for (const x of [6,10,14]) ellF(g,x,9,2,2,'#1a1a1a'); R(19,12,10,10,'#e0aa3a'); R(21,13,6,4,'#9ad0f0'); R(19,20,10,2,'#b07a20');
    ellF(g,8,24,3,3,'#1a1a1a'); ellF(g,24,24,3,3,'#1a1a1a'); ellF(g,8,24,1,1,'#888'); ellF(g,24,24,1,1,'#888'); ceyes(g,24,15,1.5,v); },
  squirrel(g,v,f,c){ const R=penOf(g); ball(g,24,13+(f%2),5,9,0xd8925a); ball(g,14,21,6,7,c); ball(g,14,12,6,5,c); R(9,5,2,3,hx(c)); R(17,5,2,3,hx(c));
    ellF(g,10,14,2,2,'#e8a870'); ellF(g,18,14,2,2,'#e8a870'); ball(g,14,22,2,2,0xf2c230); ceyes(g,14,11,3,v); R(12,27,3,2,sh(c,.7)); R(16,27,3,2,sh(c,.7)); },
  imp(g,v,f,c){ const R=penOf(g); ball(g,16,21,6,6,c); ball(g,16,13,7,6,c); R(7,9,3,2,hx(c)); R(6,8,1,1,hx(c)); R(22,9,3,2,hx(c)); R(25,8,1,1,hx(c));
    if (v!==1){ R(11,11,3,3,'#4af0ff'); R(18,11,3,3,'#4af0ff'); R(11,11,1,1,'#fff'); R(18,11,1,1,'#fff'); R(13,16,6,1,'#fff'); } R(15,20,2,3,'#ff4f6e'); R(13,26,2,3,sh(c,.6)); R(17,26,2,3,sh(c,.6)); },
  cloudy(g,v,f,c){ const R=penOf(g); const col = [0x9ad0f0,0xffb04a,0xe8f4ff,0x9ad0f0][f%4]; ball(g,16,17,8,8,col); ball(g,12,8,4,3,0xffffff); ball(g,19,7,5,3,0xffffff);
    ceyes(g,16,17,3,v); if (v!==1) R(15,21,2,1,'#3a5a7a'); for (let i=0;i<3;i++) R(10+i*6,27+((i+f)%2),1,2,'#4ab0f0'); },
  wall(g,v,f,c){ const R=penOf(g); R(5,9,22,17,hx(c)); R(5,9,22,1,sh(c,1.35)); R(25,9,2,17,sh(c,.7)); for (let y=13;y<26;y+=4){ R(5,y,22,1,sh(c,.75)); for (let x=(y%8?8:13); x<27; x+=10) R(x,y-3,1,3,sh(c,.75)); }
    ceyes(g,16,15,4,v); if (v!==1) R(12,21,8,1,'#2a2420'); R(8,26,4,3,sh(c,.6)); R(20,26,4,3,sh(c,.6)); },
  bird(g,v,f,c){ const R=penOf(g); const wy = f%2?-2:0; R(5,15+wy,5,6,'#a8aeb8'); R(22,15+wy,5,6,'#a8aeb8'); ball(g,16,19,7,6,c); ball(g,16,10,5,5,c);
    if (v!==1) R(v===2?10:15,12,3,2,'#f2a516'); ceyes(g,16,9,2.5,v); if (v!==1){ R(12,6,3,1,'#2a2a2a'); R(18,6,3,1,'#2a2a2a'); } R(13,25,1,4,'#f2a516'); R(18,25,1,4,'#f2a516'); },
  crow(g,v,f,c){ const R=penOf(g); const wy = f%2?-1:0; R(5,15+wy,5,7,sh(c,.8)); R(22,15+wy,5,7,sh(c,.8)); ball(g,16,19,7,7,c); ball(g,16,10,5,5,c); ellF(g,16,21,3,3,'#f0f0f0');
    R(8,5,16,2,'#2a2a3a'); R(11,1,10,5,'#2a2a3a'); R(11,4,10,1,'#d02a3a'); if (v!==1) R(v===2?10:15,12,3,2,'#e8c040'); ceyes(g,16,9,2.5,v,'#d02a3a'); R(13,26,1,3,'#e8c040'); R(18,26,1,3,'#e8c040'); },
  jelly(g,v,f,c){ const R=penOf(g); for (let i=0;i<5;i++) R(9+i*3+((i+f)%2),17,1,9+((i+f)%3),'rgba(240,160,224,.8)'); g.globalAlpha=.88; ball(g,16,13,9,6,c); g.globalAlpha=1;
    R(11,9,3,1,'#fff'); ceyes(g,16,14,3,v); if (v!==1) R(15,17,2,1,'#a04a8a'); },
  bear(g,v,f,c){ const R=penOf(g); ball(g,16,21,8,7,c); ellF(g,7,19+(f%2),2,4,hx(c)); ellF(g,25,19-(f%2),2,4,hx(c)); ball(g,16,11,7,6,c); ellF(g,10,5,3,3,hx(c)); ellF(g,22,5,3,3,hx(c)); ellF(g,10,5,1,1,'#ffd8e8'); ellF(g,22,5,1,1,'#ffd8e8');
    if (v!==1){ ellF(g,16,13,3,2,'#fff0f6'); R(15,12,2,1,'#2a1a20'); } ceyes(g,16,10,3,v); R(14,20,4,3,'#ff4f6e'); R(11,27,3,2,sh(c,.7)); R(18,27,3,2,sh(c,.7)); },
  dragon(g,v,f,c){ const R=penOf(g); R(22,21,7,3,hx(c)); R(10,14,12,13,hx(c)); R(20,14,2,13,sh(c,.7)); ball(g,16,10,6,5,c); R(10,2,2,5,'#f0e8d8'); R(20,2,2,5,'#f0e8d8');
    for (let i=0;i<4;i++) R(11+i*3,18,2,2,'#ffd84a'); if (v!==1) R(15,13,2,1,'#e0e0ea'); ceyes(g,16,9,3,v,'#d02a3a'); R(11,27,3,2,sh(c,.6)); R(18,27,3,2,sh(c,.6)); },
  coin(g,v,f,c){ const R=penOf(g); ellF(g,6,18+(f%2),2,2,hx(c)); ellF(g,26,18-(f%2),2,2,hx(c)); ball(g,16,15,10,10,c); ellF(g,16,15,7,7,sh(c,.85)); ellF(g,16,15,6,6,hx(c));
    R(10,8,3,1,'#fff6c0'); ceyes(g,16,14,4,v,'#5a3a00'); if (v!==1) R(14,19,4,1,'#5a3a00'); R(12,25,2,4,sh(c,.7)); R(18,25,2,4,sh(c,.7)); },
  punk(g,v,f,c){ const R=penOf(g); R(11,13,10,12,hx(c)); R(19,13,2,12,sh(c,.7)); ball(g,16,9,6,5,c); R(12,1,2,4,'#ffe04f'); R(15,0,2,5,'#ffe04f'); R(18,1,2,4,'#ffe04f');
    const gy = f%2; R(5,18+gy,9,5,'#5a2a8a'); R(6,19+gy,2,2,'#2a1040'); R(13,17+gy,10,1,'#ffe04f'); ceyes(g,16,9,2.5,v,'#ff2a6a'); if (v!==1) R(14,12,4,1,'#fff'); R(12,25,3,4,sh(c,.6)); R(17,25,3,4,sh(c,.6)); },
  moth(g,v,f,c){ const R=penOf(g); const wy = f%2; ball(g,8,15-wy,7,8,c); ball(g,24,15-wy,7,8,c); ellF(g,8,15-wy,2,2,'#3a8aff'); ellF(g,24,15-wy,2,2,'#3a8aff');
    ball(g,16,17,3,8,0xf4f4f4); ball(g,16,8,4,3,0xf4f4f4); R(13,2,1,4,'#f4f4f4'); R(18,2,1,4,'#f4f4f4'); ceyes(g,16,8,2,v,'#3a8aff'); },
};
function paintPartner(g,v,f,stage){
  const R = penOf(g), st = '#8a9ab0', st2 = '#5f6e86', dk = '#3e4658', lg = [0,0,1,0,-1,0,0,0][f];
  if (v===2){ R(8,22,3,6+lg,dk); R(13,23,2,5-lg,dk); R(19,23,2,5+lg,dk); R(23,22,3,6-lg,dk); }
  else { R(6,21,3,7+lg,dk); R(11,22,3,6-lg,dk); R(18,22,3,6+lg,dk); R(23,21,3,7-lg,dk); }
  R(6,11,20,12,st); R(7,10,18,1,st); R(6,21,20,2,st2); R(24,11,2,12,st2); R(7,11,16,1,'#b8c6d8');
  if (v===0){ R(8,12,16,9,'#f4f8f4'); R(8,12,16,2,'#1d7a45'); for (let x=12;x<24;x+=4) R(x,14,1,7,'#b8ccbc'); for (let y=16;y<21;y+=2) R(8,y,16,1,'#d0dcd2');
    R(11,15,3,3,'#1a1a22'); R(18,15,3,3,'#1a1a22'); R(11,15,1,1,'#fff'); R(18,15,1,1,'#fff'); R(15,19,2,1,'#1d7a45'); }
  else if (v===2){ R(6,12,8,9,'#f4f8f4'); R(6,12,8,2,'#1d7a45'); R(8,15,3,3,'#1a1a22'); R(8,15,1,1,'#fff'); }
  else { R(9,13,14,2,dk); R(9,16,14,2,dk); R(9,19,14,1,dk); }
  if (stage>=1){ for (let i=0;i<5;i++){ R(11+i*2,4+i,2,1,'#3ddc84'); R(19-i*2,4+i,2,1,'#3ddc84'); } }
  if (stage>=2){ const wy = 13+[0,-1,0,1][f%4]; R(0,wy,6,3,'#7fd6ff'); R(26,wy,6,3,'#7fd6ff'); R(1,wy+1,4,1,'#d8f4ff'); R(27,wy+1,4,1,'#d8f4ff'); }
}
// hojas de sprites: 8 frames × 3 vistas (la derecha es la izquierda en espejo)
// frames: 0 quieto · 1 respira · 2-5 paso · 6 golpe · 7 herido (destello)
const SHEETS = {}, NF = 8;
function makeSheet(key,sz,paint){
  if (SHEETS[key]) return SHEETS[key];
  const s = mk(sz*NF,sz*3), sg = s.getContext('2d');
  for (let v=0; v<3; v++) for (let f=0; f<NF; f++){
    const c = mk(sz,sz), g = c.getContext('2d'); paint(g,v,f);
    if (f===7){ g.globalCompositeOperation='source-atop'; g.fillStyle='rgba(255,255,255,.7)'; g.fillRect(0,0,sz,sz); g.globalCompositeOperation='source-over'; }
    outline(c, f===7 ? [190,30,60] : undefined); sg.drawImage(c,f*sz,v*sz);
  }
  s.sz = sz; return SHEETS[key] = s;
}
const SMALL_OFF = [[0,0],[0,1],[0,0],[0,-1],[0,-2],[0,-1]];
const smallOff = (v,f) => f===6 ? (v===2?[-3,0]:v===0?[0,2]:[0,-2]) : f===7 ? (v===2?[2,-1]:[0,-1]) : SMALL_OFF[f];
const humanSheet = (k,big) => makeSheet((big?'H':'h')+k, big?64:48, (g,v,f) => paintHuman(g,CAST[k],v,f,big?4/3:1));
const foeSheet = d => makeSheet('f'+d.shape+d.color, 32, (g,v,f) => { const o = smallOff(v,f); g.translate(o[0],o[1]); FOE_PAINT[d.shape](g,v,f,d.color); });
const partnerSheet = st => makeSheet('p'+st, 32, (g,v,f) => { if (f>=6){ const o = smallOff(v,f); g.translate(o[0],o[1]); } else if (f===1) g.translate(0,1); paintPartner(g,v,f,st); });
const PORTRAITS = {};
const portraitURL = k => PORTRAITS[k] || (PORTRAITS[k] = ((typeof AIART !== 'undefined' && AIART.portrait(k)) || paintPortrait(CAST[k])).toDataURL());
function frameURL(sheet){ const z = sheet.sz, c = mk(z,z); c.getContext('2d').drawImage(sheet,0,0,z,z,0,0,z,z); return c.toDataURL(); }

