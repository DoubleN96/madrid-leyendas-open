'use strict';
// =====================================================================
//  GUARDADO: partida local (localStorage) + copia opcional en la nube (endpoint PostgREST tipo Supabase, tabla ml_partidas).
//  La nube viene DESACTIVADA: con CLOUD_URL vacía no se hace ninguna petición de red y el juego no muestra nada de nube.
//  Para activarla, rellena CLOUD_URL y CLOUD_KEY con tu propio backend. Sin login: la «llave» de 10 caracteres identifica
//  la partida (cabecera x-ml-code; la RLS solo deja ver/escribir la fila con esa llave). Local siempre es el respaldo.
//  Se carga también desde node (tests/save-test.mjs): nada de DOM aquí.
// =====================================================================
const SAVE_KEY = 'madridleyendas.save.v1', SAVE_SCHEMA = 3;
const CLOUD_URL = '';   // URL del endpoint REST de tu backend (vacío = sin nube)
const CLOUD_KEY = '';   // clave pública (anon) de tu backend
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin 0/O/1/I

const freshGame = () => ({ map:null, x:0, y:0, dir:'down', heroes:[newHero('nico', 1)], money:60,
  bag:{ bocata:2 }, flags:{ boost_nv40_na:1, boost_nv55_na:1 }, keys:[], counts:{}, world:'normal', seen:{}, defeated:{}, lastHeal:null, steps:0, auto:false, speed:1, v:2, schema:SAVE_SCHEMA, ts:0 });

// partidas anteriores (bichos capturados o la primera versión de héroes): se reconvierten al guion v2
function legacyToV2(s){
  const f = s.flags || {}, old = [...(s.party || []), ...(s.team || []), ...(s.heroes || [])];
  const lv = s.heroes ? Math.max(1, ...s.heroes.map(h => h.lvl)) : Math.round(heroEq(Math.max(1, ...old.map(m => m.lvl || 1))));
  Object.assign(f, { starter:1, 'scene:portal_grieta':1, 'ch0:grieta':1, 'talk:hugo_casa':1, 'boss:okupa':1, 'chend:prologo':1, 'enter:casa':1, 'enter:trastero':1 });
  const ids = ['nico', 'beni', (f['beat:leandro'] || f['boss:rata_reina']) && 'leandro'].filter(Boolean);
  if (ids.includes('leandro')) f['boss:rata_reina'] = 1;
  const g = { ...freshGame(), map:MAPS[s.map]?.zone !== null ? s.map : 'tetuan', x:s.x, y:s.y, dir:s.dir, money:s.money || 0, flags:f, keys:['llave_portal', ...(f['boss:rata_reina'] ? ['baldosa_1'] : [])],
    heroes:ids.map(id => newHero(id, lv)), bag:Object.fromEntries(Object.entries(s.bag || {}).filter(([k, n]) => ITEMS[k] && n > 0)), seen:s.seen || {}, lastHeal:s.lastHeal || null };
  if (s.heroes) for (const h of g.heroes){ const o = s.heroes.find(x => x.id === h.id); if (o) Object.assign(h, o); }
  return g;
}
// Mejora de balance única: todos los héroes del guardado suben a Nv40 (nunca se baja a nadie; equipo, mochila y misiones intactos).
// Las partidas nuevas llevan boost_nv40_na desde freshGame: no se tocan. El flag boost_nv40 también hace que los reclutas futuros entren a Nv40 (party.js · joinHero).
// Segunda subida única, a Nv55 (nivel de la plantilla). Misma regla: nunca baja a nadie; partidas nuevas llevan boost_nv55_na. boost_nv55 hace que los reclutas entren a Nv55.
function boostTo(s, lv, flag){
  const f = s.flags || (s.flags = {}); if (f[flag] || f[flag + '_na']) return s;
  s.heroes = (s.heroes || []).map(h => { if (!HEROES[h.id] || h.lvl >= lv) return h; const n = { ...h, lvl:lv, xp:Math.max(h.xp || 0, xpFor(lv)) }, st = heroStats(n); return { ...n, hp:st.hp, mp:st.mp, st:{} }; });
  f[flag] = 1; return s;
}
const boost40 = s => boostTo(s, 40, 'boost_nv40'), boost55 = s => boostTo(s, 55, 'boost_nv55');
// MIGRACIONES: UPGRADES[n] convierte schema n → n+1. Al cambiar el formato de G: subir SAVE_SCHEMA y añadir el paso (nunca borrar pasos).
const UPGRADES = { 2: s => ({ ...s, schema:3, ts:s.ts || 0 }) };
// devuelve la partida al schema actual, o null si no es una partida o viene de un juego MÁS NUEVO (no se toca)
function migrate(s){
  if (!s || typeof s !== 'object') return null;
  if (s.v !== 2) s = legacyToV2(s);
  let v = s.schema || 2; if (v > SAVE_SCHEMA) return null;
  for (; v < SAVE_SCHEMA; v++) s = UPGRADES[v](s);
  return boost55(boost40(s));
}

const Cloud = {
  env:{ fetch:(...a) => fetch(...a), now:() => Date.now(), store:null, timeout:6000, rnd:n => crypto.getRandomValues(new Uint8Array(n)) },
  status:'sin sincronizar', timer:null,
  get on(){ return !!(this.env.url ?? CLOUD_URL); },   // sin URL: nube inerte, ni una petición
  get store(){ return this.env.store || localStorage; },
  get(k){ try { return this.store.getItem(k); } catch { return null; } },
  set(k, v){ try { v == null ? this.store.removeItem(k) : this.store.setItem(k, v); return true; } catch { return false; } },
  normCode(s){ const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 10 && [...c].every(ch => ALPHA.includes(ch)) ? c : null; },
  pretty(c){ return c ? c.slice(0, 5) + '-' + c.slice(5) : '—'; },
  code(create){ if (!this.on) return null; let c = this.get('ml.cloud.code'); if (!c && create){ c = [...this.env.rnd(10)].map(b => ALPHA[b % 32]).join(''); this.set('ml.cloud.code', c); } return c; },
  useCode(s){ const c = this.normCode(s); if (c){ this.set('ml.cloud.code', c); this.set('ml.cloud.dirty', null); } return c; },
  device(){ let d = this.get('ml.cloud.device'); if (!d){ d = [...this.env.rnd(6)].map(b => ALPHA[b % 32]).join(''); this.set('ml.cloud.device', d); } return d; },
  local(){ try { return migrate(JSON.parse(this.get(SAVE_KEY))); } catch { return null; } },
  async req(method, qs, code, body, prefer){
    if (!this.on) throw new Error('nube desactivada');
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = ctl && setTimeout(() => ctl.abort(), this.env.timeout);
    try {
      const r = await this.env.fetch((this.env.url ?? CLOUD_URL) + qs, { method, signal:ctl?.signal, body:body && JSON.stringify(body),
        headers:{ apikey:CLOUD_KEY, Authorization:'Bearer ' + CLOUD_KEY, 'x-ml-code':code, 'Content-Type':'application/json', ...(prefer && { Prefer:prefer }) } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.status === 204 ? null : await r.json();
    } finally { t && clearTimeout(t); }
  },
  // fila de la nube para esta llave (o null). Lanza si no hay red.
  async pull(code = this.code(false)){
    if (!this.on || !code) return null;
    const rows = await this.req('GET', `?code=eq.${code}&select=state,schema,client_ts,device,updated_at`, code);
    return rows[0] || null;
  },
  // sube la copia LOCAL tal cual. true = la nube quedó con esta versión; false = la nube tenía una más nueva (no se pisa).
  async push(){
    if (!this.on) return true;
    const code = this.code(true), s = this.local(); if (!s) return true;
    try {
      const rows = await this.req('POST', '?on_conflict=code', code, { code, state:s, schema:s.schema, client_ts:s.ts, device:this.device() }, 'resolution=merge-duplicates,return=representation');
      const ok = rows?.[0]?.client_ts === s.ts;
      if (ok) this.set('ml.cloud.dirty', null);
      this.status = ok ? 'nube al día' : 'la nube tiene una partida más reciente';
      return ok;
    } catch (e) { this.set('ml.cloud.dirty', '1'); this.status = 'sin conexión: se subirá luego'; throw e; }
  },
  // cola de subida: marca pendiente (persistente) y sube con debounce; sin red queda pendiente para el siguiente intento
  queue(ms = 5000){ if (!this.on) return; this.set('ml.cloud.dirty', '1'); clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), ms); },
  async flush(){ if (!this.on || !this.get('ml.cloud.dirty')) return 'limpio'; try { return (await this.push()) ? 'subida' : 'conflicto'; } catch { return 'offline'; } },
  // qué hacer al arrancar: 'none' | 'push' | 'pull' (no hay local) | 'ask' (la nube es más reciente) | 'same' | 'too-new'
  decide(local, remote){
    if (!remote) return local ? 'push' : 'none';
    if (remote.schema > SAVE_SCHEMA) return 'too-new';
    if (!local) return 'pull';
    return remote.client_ts > local.ts ? 'ask' : remote.client_ts < local.ts ? 'push' : 'same';
  },
  // instala la partida de la nube como local (la local anterior queda en .bak). Devuelve la partida o null.
  adopt(row){
    const s = migrate(row?.state); if (!s || !s.map || !MAPS[s.map]) return null;
    const prev = this.get(SAVE_KEY); if (prev) this.set(SAVE_KEY + '.bak', prev);
    s.ts = row.client_ts; this.set(SAVE_KEY, JSON.stringify(s)); this.set('ml.cloud.dirty', null); return s;
  },
};
if (typeof window !== 'undefined') addEventListener('online', () => Cloud.flush());
