(() => {
'use strict';
const B = window.Beam = window.Beam || {}, _ = B._;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = { // Lucide icon paths
  x: '<path d="M18 6 6 18M6 6l12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>', copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>', upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-2.93 1.41-1.41m11.32-11.32 1.41-1.41M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  wifi: '<path d="M12 20h.01M2 8.82a15 15 0 0 1 20 0M5 12.86a10 10 0 0 1 14 0M8.5 16.43a5 5 0 0 1 7 0"/>', phone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>', qr: '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3M21 21v.01M12 7v3a2 2 0 0 1-2 2H7M3 12h.01M12 3h.01M12 16v.01M16 12h1M21 12v.01M12 21v-1"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>', zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', gear: '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  plus: '<path d="M5 12h14M12 5v14"/>', alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>', camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>', text: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>', image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"/>', external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>', trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', loader: '<path d="M21 12a9 9 0 1 1-6.22-8.56"/>', timer: '<path d="M10 2h4M12 14l3-3M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z"/>'
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const fmtB = b => { if (b < 1024) return b + ' B'; const u = ['KB', 'MB', 'GB', 'TB']; let i = -1; do { b /= 1024; i++; } while (b >= 1024 && i < 3); return b.toFixed(b < 10 ? 2 : 1) + ' ' + u[i]; };
const fmtDur = s => { s = Math.max(0, Math.floor(s)); const d = s / 86400 | 0, h = s % 86400 / 3600 | 0, m = s % 3600 / 60 | 0;      // 5-minute sessions: mm:ss, long ones: 2 d 03 h
  return d ? _('{d} d {h} h', { d, h: String(h).padStart(2, '0') }) : s >= 3600 ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const fmtDate = ts => new Date(ts).toLocaleString(B.lang() === 'ro' ? 'ro-RO' : undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const UA = navigator.userAgent, isIOS = /iP(hone|ad|od)/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), isMobile = /Android|iP(hone|ad|od)/.test(UA) || isIOS;
const guessDevice = () => /iPhone/.test(UA) ? 'iPhone' : isIOS ? 'iPad' : /Android/.test(UA) ? (/Mobile/.test(UA) ? 'Android Phone' : 'Android Tablet') : /Windows/.test(UA) ? 'Windows PC' : /Mac/.test(UA) ? 'MacBook' : /CrOS/.test(UA) ? 'Chromebook' : 'Linux PC';
const did = (() => { let d = store.get('did'); if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); store.set('did', d); } return d; })();
// secret that proves "this is the same device" to the server (never shown to other devices); pairs are the permanent associations with my other devices
const devKey = (() => { let d = store.get('devKey'); if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join(''); store.set('devKey', d); } return d; })();
const paired = { list: () => store.get('paired', []), save: l => store.set('paired', l), find: id => paired.list().find(p => p.id === id),
  add(p) { paired.save([...paired.list().filter(x => x.id !== p.id && x.did !== p.did), { ...p, since: Date.now() }]); }, remove(id) { paired.save(paired.list().filter(p => p.id !== id)); },
  update(id, patch) { paired.save(paired.list().map(p => p.id === id ? { ...p, ...patch } : p)); }, clear() { paired.save([]); } };
const devName = () => store.get('dname', guessDevice() + ' ' + did.slice(0, 3).toUpperCase());
const devIcon = t => /iPhone|Android Phone|iPad|Tablet/.test(t) ? 'phone' : 'monitor';
const modeLabel = m => ({ direct: _('Direct connection'), local: _('Local network'), relay: _('Secure relay (TURN)'), server: _('Secure server connection'), connecting: _('Connecting…') }[m] || m);
const badge = m => `<span class="badge ${m}" title="${esc(m === 'direct' ? _('Peer-to-peer over the internet (WebRTC)') : m === 'local' ? _('Peer-to-peer on your local network (WebRTC)') : m === 'server' ? _('Files pass through the server temporarily') : '')}">${modeLabel(m)}</span>`;
const S = { cfg: { ice: [], lan: [], ttl: 300000, maxFile: 2147483648, maxSession: 4294967296, maxFiles: 100 } };
const base = () => S.cfg.publicUrl || (S.cfg.lan.length && /^(localhost|127\.|\[::1\])/.test(location.hostname) ? S.cfg.lan[0] : location.origin);
const linkFor = (t, key) => `${base()}/r/${t}${key ? '#k=' + key : ''}`;
const addHist = r => { const h = store.get('hist', []); h.unshift({ ...r, at: Date.now() }); store.set('hist', h.slice(0, 20)); };
const motion = () => document.documentElement.dataset.motion || 'full';
const reduced = () => motion() !== 'full';          // gentle/none: no confetti, ripples, spotlight or slide-in reveals

/* ---------- toasts / notifications / clipboard ---------- */
function toast(msg, kind = '') { const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; const tc = $('#toasts'); while (tc.children.length >= 3) tc.firstChild.remove(); tc.append(t); setTimeout(() => t.remove(), 4000); }
function notify(title, body) { toast(title + (body ? ' — ' + body : '')); try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body, icon: '/icons/icon-192.png' }); } catch {} }
async function copy(txt, ok) { try { await navigator.clipboard.writeText(txt); } catch { const i = document.createElement('textarea'); i.value = txt; document.body.append(i); i.select(); try { document.execCommand('copy'); } catch {} i.remove(); } toast(ok || _('Copied')); }

/* ---------- effects: sound, vibration, confetti, ripple, spotlight, reveal ---------- */
let actx, gesture = false;                                       // browsers only allow sound after a user gesture
['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { gesture = true; }, { capture: true, passive: true }));
function beep(kind) {
  if (!store.get('sound', true) || !gesture) return;
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const seq = kind === 'done' ? [[523, 0], [659, .11], [784, .22]] : [[880, 0], [1175, .09]];
    seq.forEach(([f, t]) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
      const n = actx.currentTime + t; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.18, n + .02); g.gain.exponentialRampToValueAtTime(.0001, n + .35); o.start(n); o.stop(n + .4); }); } catch {}
}
const vibrate = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
function confetti() {
  if (reduced()) return; const c = document.createElement('canvas'); c.id = 'confetti'; c.width = innerWidth; c.height = innerHeight; document.body.append(c); const x = c.getContext('2d');
  const cols = ['#3f6bff', '#8a5cf6', '#f472b6', '#38bdf8', '#22c55e', '#f59e0b'], ps = Array.from({ length: 130 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 160, y: innerHeight * .55, vx: (Math.random() - .5) * 16, vy: -Math.random() * 15 - 5, s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[Math.random() * cols.length | 0] }));
  const t0 = performance.now(); (function f(t) { const dt = t - t0; x.clearRect(0, 0, c.width, c.height); ps.forEach(p => { p.vy += .32; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.globalAlpha = Math.max(0, 1 - dt / 2800); x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); x.restore(); });
    dt < 2900 ? requestAnimationFrame(f) : c.remove(); })(t0);
}
document.addEventListener('pointerdown', e => { const b = e.target.closest('.btn'); if (!b || reduced()) return; const r = b.getBoundingClientRect(), s = document.createElement('span'); s.className = 'rp'; s.style.left = e.clientX - r.left + 'px'; s.style.top = e.clientY - r.top + 'px'; b.append(s); setTimeout(() => s.remove(), 650); });
let pm = null; document.addEventListener('pointermove', e => { if (reduced()) return; if (!pm) requestAnimationFrame(() => { const ev = pm; pm = null; const el = ev.target.closest && ev.target.closest('.card,.near,.cta a'); if (!el) return; const r = el.getBoundingClientRect(); el.style.setProperty('--mx', ev.clientX - r.left + 'px'); el.style.setProperty('--my', ev.clientY - r.top + 'px'); el.classList.add('spot'); }); pm = e; }, { passive: true });   // one update per frame
let io; const reveal = root => { const els = $$('.rv', root || document); if (!('IntersectionObserver' in window) || motion() === 'off' || motion() === 'reduced') return els.forEach(e => e.classList.add('in'));
  io = io || new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .12 }); els.forEach(e => io.observe(e)); };
const okMark = () => `<svg class="okmark" viewBox="0 0 56 56"><circle cx="28" cy="28" r="26.5"/><path d="M16 29l8 8 16-17"/></svg>`;
const ring = (id) => `<div class="tring" id="${id}"><svg viewBox="0 0 110 110" width="110" height="110"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f6bff"/><stop offset="1" stop-color="#8a5cf6"/></linearGradient></defs><circle class="bg" cx="55" cy="55" r="48"/><circle class="fg" cx="55" cy="55" r="48" stroke-dasharray="301.6" stroke-dashoffset="0"/></svg><div class="tx">05:00</div></div>`;
const setRing = (id, frac, text) => { const e = $('#' + id); if (!e || e._t === text) return; e._t = text; e.classList.toggle('long', text.length > 5); $('.fg', e).style.strokeDashoffset = String(301.6 * (1 - Math.max(0, Math.min(1, frac)))); $('.tx', e).textContent = text; e.classList.toggle('low', frac < .1); };   // only touches the DOM when the second changes

/* ---------- resource saving: pause decorative loops while busy or idle ---------- */
let _busy = false; Object.defineProperty(B, 'busy', { get: () => _busy, set: v => { _busy = !!v; document.documentElement.toggleAttribute('data-busy', _busy); } });
let lastAct = Date.now(); const root = document.documentElement;
const act = () => { lastAct = Date.now(); if (root.hasAttribute('data-idle')) root.removeAttribute('data-idle'); };
['pointermove', 'keydown', 'touchstart', 'wheel', 'scroll'].forEach(ev => addEventListener(ev, act, { passive: true, capture: true }));
setInterval(() => { if (!document.hidden && Date.now() - lastAct > 45000) root.setAttribute('data-idle', ''); }, 5000);
// the Settings select applies instantly; "auto" re-reads the system preference
B.applyMotion = () => { const mo = store.get('motion', 'auto'), mq = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
  root.dataset.motion = mo === 'auto' ? (mq ? 'reduced' : 'full') : mo; root.dataset.motionSys = mq ? '1' : '0'; };
matchMedia('(prefers-reduced-motion: reduce)').addEventListener && matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', B.applyMotion);

/* ---------- websocket with instant reconnect ---------- */
function openWS(onmsg, onopen, onclose) {
  let ws, closed = false, retry = 0, timer;
  const api = { send: o => ws && ws.readyState === 1 && ws.send(JSON.stringify(o)), get open() { return !!ws && ws.readyState === 1; },
    ensure() { if (!closed && (!ws || ws.readyState > 1)) { clearTimeout(timer); c(); } },
    close() { closed = true; clearTimeout(timer); ws && ws.close(); } };
  function c() { const mine = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    mine.onopen = () => { retry = 0; onopen && onopen(); }; mine.onmessage = e => { try { onmsg(JSON.parse(e.data)); } catch (x) { console.error(x); } };
    mine.onclose = () => { if (closed || ws !== mine) return; onclose && onclose(); timer = setTimeout(c, Math.min(3000, 400 * 2 ** retry++)); }; }
  c(); return api;
}

/* ---------- thumbnails & file cards ---------- */
function videoThumb(file) {
  return new Promise(res => { const v = document.createElement('video'), u = URL.createObjectURL(file); let done = false; const fin = x => { if (done) return; done = true; URL.revokeObjectURL(u); res(x); };
    v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.src = u; setTimeout(() => fin(''), 4000); v.onerror = () => fin(''); v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 1) / 4); };
    v.onseeked = () => { try { const sc = Math.min(1, 96 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.max(1, v.videoWidth * sc | 0); c.height = Math.max(1, v.videoHeight * sc | 0); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); fin(c.toDataURL('image/jpeg', .6)); } catch { fin(''); } }; });
}
let tq = Promise.resolve();                                    // decode one image at a time: selecting 100 photos must not spike memory
async function thumbNow(file) {
  if (/^video\//.test(file.type) && file.size < 2e9) return videoThumb(file);
  if (!/^image\/(png|jpe?g|webp|gif|bmp|avif)/.test(file.type) || file.size > 40e6) return '';
  try { let bm; try { bm = await createImageBitmap(file, { resizeWidth: 96, resizeQuality: 'low' }); } catch { bm = await createImageBitmap(file); }   // decode straight at 96 px where supported
    const sc = Math.min(1, 96 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.max(1, bm.width * sc | 0); c.height = Math.max(1, bm.height * sc | 0);
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close && bm.close(); return c.toDataURL('image/jpeg', .6); } catch { return ''; }
}
const thumb = file => { const p = tq.then(() => thumbNow(file)); tq = p.catch(() => {}); return p; };
const extOf = n => (n.split('.').pop() || '').slice(0, 4).toUpperCase();
const fcard = (f, extra = '', th = f.thumb, i = 0) => `<div class="fc" style="animation-delay:${Math.min(i, 12) * 35}ms"><div class="fth">${th ? `<img src="${th}" alt="">` : esc(extOf(f.name) || 'FILE')}</div><div class="grow"><div class="fn">${esc(f.name)}</div><div class="fm">${fmtB(f.size)} · ${esc(f.type || _('unknown type'))}</div></div>${extra}</div>`;

/* ---------- trusted devices ("my devices") ---------- */
const trusted = {
  list() { const l = store.get('trusted', []).map(x => typeof x === 'string' ? { id: x, name: _('Device') } : x); return l; },
  has(id) { return !!id && trusted.list().some(x => x.id === id); },
  add(id, name) { if (!id || trusted.has(id)) return; store.set('trusted', [...trusted.list(), { id, name: name || _('Device') }]); },
  remove(id) { store.set('trusted', trusted.list().filter(x => x.id !== id)); }, clear() { store.set('trusted', []); }
};

/* ---------- "My transfers": the owner's keys live only in this browser ---------- */
const mine = { list: () => store.get('mine', []), save: l => store.set('mine', l),
  add(e) { const l = mine.list().filter(x => x.sid !== e.sid); l.unshift(e); mine.save(l.slice(0, 60)); },
  update(sid, p) { mine.save(mine.list().map(x => x.sid === sid ? { ...x, ...p } : x)); }, remove(sid) { mine.save(mine.list().filter(x => x.sid !== sid)); },
  active: () => mine.list().filter(x => x.expires > Date.now() && !x.ended) };

/* ---------- end-to-end encryption helpers (WebCrypto: needs HTTPS or localhost) ---------- */
const hasCrypto = !!(window.crypto && crypto.subtle);
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const e2e = {
  async gen() { const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']); return { key: k, b64: b64u(await crypto.subtle.exportKey('raw', k)) }; },
  imp: b64 => crypto.subtle.importKey('raw', unb64u(b64), 'AES-GCM', false, ['decrypt']),
  iv(fileIdx, chunk) { const iv = new Uint8Array(12), v = new DataView(iv.buffer); v.setUint32(0, fileIdx); v.setUint32(8, chunk); return iv; },   // unique per (file, chunk)
  impEnc: b64 => crypto.subtle.importKey('raw', unb64u(b64), 'AES-GCM', false, ['encrypt', 'decrypt']),   // owner re-imports the key to finish an interrupted upload
  CH: 256 * 1024
};


// Upload one file to a STORED transfer, with progress. Plain: one streamed PUT. End-to-end: AES-GCM frames in ~4 MB parts (the server only ever sees ciphertext).
B.uploadStored = (sess, fid, idx, file, key, onProgress) => {
  let xhr, stopped = false; const url = p => `/api/s/${sess.token}/${p}/${fid}`;
  const promise = key ? (async () => {
    let i = 0, parts = [], n = 0, done = 0; const flush = async last => { const r = await fetch(url('part') + `?i=${i++}&last=${last ? 1 : 0}`, { method: 'PUT', headers: { 'x-sender-key': sess.skey }, body: new Blob(parts) }); parts = []; n = 0; if (!r.ok) throw new Error(r.status); onProgress && onProgress(Math.min(done, file.size)); };
    for (let o = 0, c = 0; (o < file.size || c === 0) && !stopped; o += e2e.CH, c++) { const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: e2e.iv(idx, c) }, key, await file.slice(o, o + e2e.CH).arrayBuffer())), len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, ct.length);
      parts.push(len, ct); n += 4 + ct.length; done += Math.min(e2e.CH, file.size - o); if (n >= 4 << 20) await flush(false); }
    if (!stopped) await flush(true); })()
  : new Promise((res, rej) => { xhr = new XMLHttpRequest(); xhr.open('PUT', url('up')); xhr.setRequestHeader('x-sender-key', sess.skey);
      xhr.upload.onprogress = e => onProgress && onProgress(e.loaded); xhr.onload = () => (xhr.status === 204 || xhr.status === 409) ? res() : rej(new Error(String(xhr.status))); xhr.onerror = () => rej(new Error('network')); xhr.onabort = () => rej(new Error('aborted')); xhr.send(file); });
  return { promise, abort() { stopped = true; xhr && xhr.abort(); } };
};

Object.assign(B, { devKey, paired, $, $$, esc, ic, fmtB, fmtT, fmtDur, fmtDate, mine, store, UA, isIOS, isMobile, guessDevice, did, devName, devIcon, modeLabel, badge, S, base, linkFor, addHist, reduced, toast, notify, copy,
  beep, vibrate, confetti, reveal, okMark, ring, setRing, openWS, thumb, fcard, extOf, trusted, hasCrypto, b64u, unb64u, e2e, ICONS: P });
B.fx = { beep, vibrate, confetti, reveal };
})();
