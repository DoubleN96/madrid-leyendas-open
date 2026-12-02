'use strict';
// Intro cinemática al arrancar (intro/intro.mp4, 30 s; se fabrica con tools/trailer/build.sh).
// Una vez por sesión. Cualquier tecla o «Saltar» la corta; si el navegador no deja sonar sin un gesto,
// arranca en silencio y el primer toque activa el sonido. Las pruebas automáticas (webdriver) no la ven.
function playIntro(){
  if (!window.ML_INTRO) return Promise.resolve();   // opt-in: set window.ML_INTRO = true and ship intro/intro.mp4 + intro/poster.jpg
  return new Promise(done => {
    let seen = false; try { seen = sessionStorage.getItem('ml.intro') === '1'; sessionStorage.setItem('ml.intro', '1'); } catch {}
    if (seen || navigator.webdriver) return done();
    const box = document.createElement('div');
    box.id = 'intro';
    box.style.cssText = 'position:fixed;inset:0;z-index:100;background:#000;display:flex;align-items:center;justify-content:center;cursor:pointer';
    box.innerHTML = '<video playsinline preload="auto" poster="intro/poster.jpg" style="width:100%;height:100%;object-fit:contain"></video>' +
      '<button type="button" style="position:absolute;right:3%;bottom:4%;font:700 16px \'Pixelify Sans\',monospace;color:#ffe0a0;background:rgba(11,16,32,.7);border:2px solid #e2bd62;border-radius:6px;padding:.4em 1em;cursor:pointer">Saltar ›</button>' +
      '<small hidden style="position:absolute;left:3%;bottom:4%;font:14px \'Pixelify Sans\',monospace;color:#ffe0a0;text-shadow:0 1px 3px #000">Toca para activar el sonido</small>';
    const v = box.querySelector('video'), hint = box.querySelector('small');
    const end = () => { if (!box.isConnected) return; removeEventListener('keydown', key, true); v.pause(); box.remove(); done(); };
    const key = e => { e.preventDefault(); e.stopPropagation(); end(); };
    v.src = 'intro/intro.mp4';
    v.onended = end; v.onerror = end;
    box.querySelector('button').onclick = e => { e.stopPropagation(); end(); };
    box.onclick = () => { if (v.muted){ v.muted = false; hint.hidden = true; } else end(); };
    addEventListener('keydown', key, true);
    document.body.appendChild(box);
    v.play().catch(() => { v.muted = true; hint.hidden = false; return v.play(); }).catch(end);
  });
}
