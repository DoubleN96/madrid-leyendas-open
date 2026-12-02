// Mando táctil tipo consola portátil: cruceta de un solo bloque (se desliza el pulgar), A/B, MENÚ/AUTO y gatillos L/R.
// Multitáctil: cada dedo es su propio puntero, así que mantener la cruceta y pulsar A funciona. Vibración corta al pulsar.
(() => {
  const pad = document.getElementById('pad'), dp = document.getElementById('dpad');
  const buzz = () => { try { navigator.vibrate?.(12); } catch {} };
  const down = k => { if (!Input.held[k]) press(k); Input.held[k] = true; };
  const speedLabel = () => { const b = document.getElementById('bl1'); if (b) b.lastChild.textContent = `x${G?.speed || 1}`; };
  const ACT = {
    auto(){ if (!G) return; G.auto = !G.auto; toast(`Combate automático: ${G.auto ? 'SÍ' : 'NO'}`); },
    speed(){ if (!G) return; G.speed = { 1:2, 2:4, 4:1 }[G.speed || 1]; speedLabel(); toast(`Velocidad del combate auto: x${G.speed}`); },
  };
  for (const b of pad.querySelectorAll('button')){
    const k = b.dataset.k, x = b.dataset.x;
    b.addEventListener('pointerdown', e => { e.preventDefault(); document.body.classList.add('touch'); b.classList.add('on'); buzz(); x ? ACT[x]() : down(k); });
    const off = () => { b.classList.remove('on'); if (k) Input.held[k] = false; };
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, off);
  }
  // cruceta: la dirección sale del ángulo del dedo respecto al centro, con zona muerta
  let cur = null, pid = null;
  const setDir = d => { if (d === cur) return; if (cur) Input.held[cur] = false; cur = d; dp.dataset.dir = d || ''; if (d){ buzz(); down(d); } };
  const dirAt = e => { const r = dp.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    if (Math.hypot(x, y) < r.width * .1) return cur;
    return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up'); };
  dp.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { dp.setPointerCapture(pid); } catch {} setDir(dirAt(e)); });
  dp.addEventListener('pointermove', e => { if (e.pointerId === pid) setDir(dirAt(e)); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) dp.addEventListener(ev, e => { if (e.pointerId === pid){ pid = null; setDir(null); } });
  // sin tocar 2,5 s el mando casi desaparece (no tapa la acción); al tocar vuelve
  let idleT = 0; const wake = () => { pad.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (!Object.values(Input.held).some(Boolean)) pad.classList.add('idle'); else wake(); }, 2500); };
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); wake();
  // nada de menús contextuales, selección ni zoom; si la app pierde el foco, se sueltan todas las teclas
  addEventListener('contextmenu', e => e.preventDefault());
  const release = () => { for (const k in Input.held) Input.held[k] = false; setDir(null); pad.querySelectorAll('.on').forEach(b => b.classList.remove('on')); };
  addEventListener('blur', release);
  // pantalla siempre encendida y pantalla completa (en el APK lo hace la parte nativa)
  let lock = null;
  const awake = () => { if (document.visibilityState === 'visible' && !lock) navigator.wakeLock?.request('screen').then(l => { lock = l; l.onrelease = () => lock = null; }).catch(() => {}); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); else awake(); });
  addEventListener('pointerdown', () => { awake(); speedLabel();
    if (document.body.classList.contains('touch') && !window.Capacitor?.isNativePlatform?.() && !document.fullscreenElement)
      document.documentElement.requestFullscreen?.({ navigationUI:'hide' }).catch(() => {}); }, { passive:true });
})();
