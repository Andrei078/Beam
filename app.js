(() => {
'use strict';
/* ================= utilities ================= */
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
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  plus: '<path d="M5 12h14M12 5v14"/>', alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>', camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>'
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const fmtB = b => { if (b < 1024) return b + ' B'; const u = ['KB', 'MB', 'GB', 'TB']; let i = -1; do { b /= 1024; i++; } while (b >= 1024 && i < 3); return b.toFixed(b < 10 ? 2 : 1) + ' ' + u[i]; };
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const UA = navigator.userAgent, isIOS = /iP(hone|ad|od)/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), isMobile = /Android|iP(hone|ad|od)/.test(UA) || isIOS;
const guessDevice = () => /iPhone/.test(UA) ? 'iPhone' : isIOS ? 'iPad' : /Android/.test(UA) ? (/Mobile/.test(UA) ? 'Android Phone' : 'Android Tablet') : /Windows/.test(UA) ? 'Windows PC' : /Mac/.test(UA) ? 'MacBook' : /CrOS/.test(UA) ? 'Chromebook' : 'Linux PC';
const devName = () => store.get('dname', guessDevice() + ' ' + did.slice(0, 3).toUpperCase());
const did = (() => { let d = store.get('did'); if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); store.set('did', d); } return d; })();
const devIcon = t => /iPhone|Android Phone|iPad|Tablet/.test(t) ? 'phone' : 'monitor';
const MODES = { direct: 'Direct connection', local: 'Local network', relay: 'Secure relay (TURN)', server: 'Secure server connection', connecting: 'Connecting…' };
const badge = m => `<span class="badge ${m}" title="${m === 'direct' ? 'Peer-to-peer over the internet (WebRTC)' : m === 'local' ? 'Peer-to-peer on your local network (WebRTC)' : m === 'server' ? 'Files pass through the server temporarily' : ''}">${MODES[m] || m}</span>`;
function toast(msg, kind = '') { const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; const tc = $('#toasts'); while (tc.children.length >= 3) tc.firstChild.remove(); tc.append(t); setTimeout(() => t.remove(), 4000); }
function notify(title, body) { toast(title + (body ? ' — ' + body : '')); try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body, icon: '/icons/icon-192.png' }); } catch {} }
const copy = async (txt, ok = 'Copied') => { try { await navigator.clipboard.writeText(txt); } catch { const i = document.createElement('input'); i.value = txt; document.body.append(i); i.select(); document.execCommand('copy'); i.remove(); } toast(ok); };
const S = { cfg: { ice: [], lan: [], ttl: 300000 } };
const base = () => S.cfg.publicUrl || (S.cfg.lan.length && /^(localhost|127\.|\[::1\])/.test(location.hostname) ? S.cfg.lan[0] : location.origin);
const linkFor = t => `${base()}/r/${t}`;
const addHist = r => { const h = store.get('hist', []); h.unshift({ ...r, at: Date.now() }); store.set('hist', h.slice(0, 20)); };
function openWS(onmsg, onopen, onclose) {
  let ws, closed = false, retry = 0;
  const api = { send: o => ws && ws.readyState === 1 && ws.send(JSON.stringify(o)), close() { closed = true; ws && ws.close(); } };
  (function c() { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => { retry = 0; onopen && onopen(); }; ws.onmessage = e => { try { onmsg(JSON.parse(e.data)); } catch (x) { console.error(x); } };
    ws.onclose = () => { if (!closed) { onclose && onclose(); setTimeout(c, Math.min(5000, 500 * 2 ** retry++)); } }; })();
  return api;
}
function videoThumb(file) {
  return new Promise(res => { const v = document.createElement('video'), u = URL.createObjectURL(file); let done = false;
    const fin = x => { if (done) return; done = true; URL.revokeObjectURL(u); res(x); };
    v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.src = u; setTimeout(() => fin(''), 4000);
    v.onerror = () => fin(''); v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 1) / 4); };
    v.onseeked = () => { try { const sc = Math.min(1, 96 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.max(1, v.videoWidth * sc | 0); c.height = Math.max(1, v.videoHeight * sc | 0);
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); fin(c.toDataURL('image/jpeg', .6)); } catch { fin(''); } }; });
}
async function thumb(file) {
  if (/^video\//.test(file.type) && file.size < 2e9) return videoThumb(file);
  if (!/^image\/(png|jpe?g|webp|gif|bmp|avif)/.test(file.type) || file.size > 40e6) return '';
  try { const bm = await createImageBitmap(file), sc = Math.min(1, 96 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
    c.width = Math.max(1, bm.width * sc | 0); c.height = Math.max(1, bm.height * sc | 0); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close && bm.close(); return c.toDataURL('image/jpeg', .6); } catch { return ''; }
}
const extOf = n => (n.split('.').pop() || '').slice(0, 4).toUpperCase();
const fcard = (f, extra = '', th = f.thumb) => `<div class="fc"><div class="fth">${th ? `<img src="${th}" alt="">` : esc(extOf(f.name) || 'FILE')}</div><div class="grow"><div class="fn">${esc(f.name)}</div><div class="fm">${fmtB(f.size)} · ${esc(f.type || 'unknown type')}</div></div>${extra}</div>`;

/* ================= router ================= */
let teardown = () => {};
const app = $('#app');
function go(path) { history.pushState({}, '', path); route(); }
function route() {
  teardown(); teardown = () => {}; window.scrollTo(0, 0);
  const p = location.pathname, m = p.match(/^\/r\/([\w-]{16,40})$/);
  const td = m ? viewDownload(m[1]) : p === '/send' ? viewSend() : p === '/receive' ? viewReceive() : viewHome();
  if (typeof td === 'function') teardown = td;
  if (location.hash) setTimeout(() => $(location.hash)?.scrollIntoView({ behavior: 'smooth' }), 50);
}
document.addEventListener('click', e => { const a = e.target.closest('a[data-link]'); if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); const u = new URL(a.href); history.pushState({}, '', u.pathname + u.hash); route(); } });
addEventListener('popstate', route);

/* ================= nearby devices ================= */
function nearbyWidget(box) {
  let stop = false, timer;
  const draw = list => {
    box.innerHTML = list.length ? list.map(d => `<button class="near" data-t="${esc(d.token)}"><div class="ico">${ic(devIcon(d.type), 'lg')}</div><div class="grow"><b>${esc(d.name)}</b> <span class="muted sm">· ${esc(d.type)}</span><div class="muted sm">${d.count} file${d.count > 1 ? 's' : ''}${d.desc ? ' · ' + esc(d.desc) : ''}</div></div><span class="badge ok">Available</span></button>`).join('')
      : `<div class="empty">No nearby senders right now.<br>Beam lists senders on the <b>same network</b> that haven't turned on Privacy mode. Browsers can't scan a network by themselves, so if you don't see a device, use a QR code or 6-digit code instead.</div>`;
  };
  const poll = async () => { if (stop) return; try { const r = await fetch('/api/nearby?did=' + did); draw(r.ok ? await r.json() : []); } catch { draw([]); } timer = setTimeout(poll, 3000); };
  box.addEventListener('click', e => { const b = e.target.closest('.near'); if (b) go('/r/' + b.dataset.t); });
  poll(); return () => { stop = true; clearTimeout(timer); };
}

/* ================= home ================= */
function viewHome() {
  const hist = store.get('hist', []);
  app.innerHTML = `
  <section class="hero"><h1>Send files. <span class="grad">Anywhere.</span> Instantly.</h1><p>The fastest and simplest way to transfer files between your devices.</p>
    <div class="cta">
      <a href="/send" data-link class="card"><div class="ico">${ic('upload', 'lg')}</div><h2>Send files</h2><p>Choose files and share them instantly.</p></a>
      <a href="/receive" data-link class="card"><div class="ico alt">${ic('download', 'lg')}</div><h2>Receive files</h2><p>Scan a QR code, enter a code or find a nearby device.</p></a>
    </div></section>
  <section class="s"><h2>Nearby devices</h2><p class="lead">Senders on your network that are ready to share right now.</p><div id="nb" class="flist"></div></section>
  <section class="s" id="how"><h2>How it works</h2><p class="lead">Four steps. No account, no install required.</p><div class="grid3 steps" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
    <div class="card step"><h3>Pick files</h3><p class="muted">Drop any files into Beam. Nothing is uploaded yet.</p></div>
    <div class="card step"><h3>Share a code</h3><p class="muted">You get a QR code, a 6-digit code and a link, valid for 5 minutes.</p></div>
    <div class="card step"><h3>Approve</h3><p class="muted">The other device connects and you approve it.</p></div>
    <div class="card step"><h3>Transfer</h3><p class="muted">Files go device-to-device when possible, or via a temporary secure relay.</p></div></div></section>
  <section class="s" id="features"><h2>Features</h2><p class="lead">Everything you need, nothing you don't.</p><div class="grid3">
    ${[['zap', 'Peer-to-peer first', 'WebRTC sends files directly between devices. Falls back to the server only if a direct path is impossible.'], ['wifi', 'Honest connection status', 'Always shows whether you are on a direct, local-network or server connection.'], ['users', 'Multiple recipients', 'Share the same files to many devices. Each picks what to download.'], ['qr', 'QR, code or link', 'Scan with the in-app scanner or the phone camera, type 6 digits, or open a link.'], ['clock', '5-minute sessions', 'The server ends every session after exactly 5 minutes, even if you close the tab.'], ['download', 'ZIP and large files', 'Single files stream straight to disk where the browser allows it.']].map(f => `<div class="card feat">${ic(f[0], 'lg')}<h3>${f[1]}</h3><p>${f[2]}</p></div>`).join('')}</div></section>
  <section class="s" id="privacy"><h2>Privacy & security</h2><p class="lead">Designed to forget.</p><div class="grid2">
    <div class="card feat">${ic('lock', 'lg')}<h3>Nothing permanent</h3><p>No accounts. Relay files (only when needed) are stored once, in private temp storage, and deleted when the session ends or after 5 minutes.</p></div>
    <div class="card feat">${ic('shield', 'lg')}<h3>You approve every transfer</h3><p>Cryptographic random codes, rate-limited guessing, per-recipient access keys and sender approval. Direct transfers are encrypted by WebRTC (DTLS). Use HTTPS in production.</p></div></div>
    <p class="muted sm" style="margin-top:14px">Beam is a web app: transfers only run while the page is open. Browsers can't transfer in the background, and a locked iPhone may pause the transfer.</p></section>
  ${hist.length ? `<section class="s"><div class="row between"><h2 style="margin:0">Recent transfers</h2></div><div class="card" style="margin-top:14px;padding:6px 20px">${hist.map(h => `<div class="hist"><span>${ic(h.dir === 'sent' ? 'upload' : 'download')} ${h.dir === 'sent' ? 'Sent' : 'Received'} ${h.count} file${h.count > 1 ? 's' : ''} · ${fmtB(h.size)}${h.peer ? ' · ' + esc(h.peer) : ''}</span><span class="muted">${new Date(h.at).toLocaleString()}</span></div>`).join('')}</div></section>` : ''}`;
  return nearbyWidget($('#nb'));
}

/* ================= send ================= */
function viewSend() {
  const st = { files: [], sess: null, ws: null, recips: new Map(), pcs: new Map(), off: 0, tick: 0, ended: false };
  const total = () => st.files.reduce((a, f) => a + f.file.size, 0);
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  function pick() {
    app.innerHTML = `<div class="page-t"><h1>Send files</h1><p>Choose what to share. Files stay on this device until someone connects.</p></div>
    ${local && !S.cfg.lan.length ? `<div class="note" style="margin-bottom:14px">You're on <b>localhost</b>, so other devices can't reach this link. Open Beam using your computer's network address instead.</div>` : ''}
    ${local && S.cfg.lan.length ? `<div class="note" style="margin-bottom:14px">Links and QR codes will use <b>${esc(S.cfg.lan[0])}</b> so other devices on your Wi-Fi can open them.</div>` : ''}
    <div class="drop" id="drop" tabindex="0" role="button">${ic('upload')}<b>Drop files here</b><span class="muted">or tap to choose · any type, up to ${fmtB(S.cfg.maxFile)} each</span></div>
    <input type="file" id="fi" multiple hidden>
    <div id="fl" class="flist"></div>
    <div id="opts" hidden class="card" style="margin-top:8px"><div class="row between wrapf gap"><div><b id="tot"></b><div class="muted sm" id="cnt"></div></div><button class="btn sm" id="more">${ic('plus')} Add more</button></div>
      <input class="field" id="desc" maxlength="120" placeholder="Optional description (shown to nearby devices)" style="margin-top:14px">
      <div class="row gap wrapf" style="margin-top:14px"><button class="btn pri lg grow" id="go">Start transfer</button></div>
      <p class="muted sm" style="margin:10px 0 0">Sending as <b>${esc(devName())}</b> · ${store.get('priv', false) ? 'Privacy mode on' : 'visible to nearby devices'} · session lasts 5 minutes</p></div>`;
    const fi = $('#fi'), drop = $('#drop');
    drop.onclick = () => fi.click(); drop.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && fi.click(); $('#more').onclick = () => fi.click();
    fi.onchange = () => { add([...fi.files]); fi.value = ''; };
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => add([...e.dataTransfer.files].filter(f => f.type || f.size % 4096 || f.size)));
    $('#go').onclick = start; draw();
  }
  async function add(list) {
    for (const f of list) { if (f.size > S.cfg.maxFile) { toast(`"${f.name}" is larger than ${fmtB(S.cfg.maxFile)}`, 'err'); continue; }
      if (st.files.length >= S.cfg.maxFiles) { toast(`Max ${S.cfg.maxFiles} files`, 'err'); break; }
      st.files.push({ file: f, thumb: '' }); draw(); thumb(f).then(t => { const e = st.files.find(x => x.file === f); if (e && t) { e.thumb = t; draw(); } }); }
    if (total() > S.cfg.maxSession) toast('Total size exceeds the session limit', 'err');
  }
  function draw() {
    const fl = $('#fl'); if (!fl) return;
    fl.innerHTML = st.files.map((x, i) => fcard({ name: x.file.name, size: x.file.size, type: x.file.type }, `<button class="icon-btn" data-rm="${i}" aria-label="Remove">${ic('x')}</button>`, x.thumb)).join('');
    $$('[data-rm]', fl).forEach(b => b.onclick = () => { st.files.splice(+b.dataset.rm, 1); draw(); });
    $('#opts').hidden = !st.files.length; $('#tot').textContent = fmtB(total()) + ' total'; $('#cnt').textContent = st.files.length + ' file' + (st.files.length > 1 ? 's' : '');
    $('#drop').style.padding = st.files.length ? '22px' : '';
  }
  function start() {
    if (!st.files.length) return; $('#go').disabled = true; $('#go').textContent = 'Creating…'; st.desc = $('#desc').value;
    try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch {}
    st.starting = true;
    st.ws = openWS(onMsg, () => st.ws.send(st.sess ? { t: 'resume', sid: st.sess.sid, skey: st.sess.skey } : { t: 'create', name: devName(), desc: st.desc, visible: !store.get('priv', false), did,
      files: st.files.map(x => ({ name: x.file.name, size: x.file.size, type: x.file.type, thumb: x.thumb })) }));
  }
  function onMsg(m) {
    switch (m.t) {
      case 'created': st.sess = m; st.off = m.now - Date.now(); st.ids = m.ids; addHist({ dir: 'sent', count: st.files.length, size: total() }); session(); break;
      case 'resumed': st.off = m.now - Date.now(); st.sess.expires = m.expires; m.recips.forEach(r => st.recips.set(r.rid, { ...(st.recips.get(r.rid) || {}), ...r, status: r.status === 'approved' ? 'connected' : r.status })); drawR(); break;
      case 'error': toast(m.msg, 'err'); $('#go').disabled = false; $('#go').textContent = 'Start transfer'; break;
      case 'joined': { const r = { ...m, status: 'pending' }; st.recips.set(m.rid, r); notify('Device connecting', m.name);
        if (store.get('auto', false) && (store.get('trusted', [])).includes(m.did)) approve(m.rid, false); drawR(); break; }
      case 'status': break;
      case 'left': { const r = st.recips.get(m.rid); if (r) { r.status = 'left'; drawR(); } break; }
      case 'sig': onSig(m.rid, m.d); break;
      case 'upload': upload(m.fid); break;
      case 'dl': notify('File downloaded', (st.recips.get(m.rid)?.name || 'Device') + ' · ' + m.name); break;
      case 'prog': { const r = st.recips.get(m.rid); if (!r) break; r.prog = m; if (m.done && m.fdone === m.ftotal) { r.finished = true; if (m.mode !== 'server') notify('Download complete', r.name); } if (m.failed) r.failed = true; drawR(); break; }
      case 'expired': end(m.reason === 'cancelled' ? 'cancelled' : m.reason === 'lost' ? 'lost' : 'expired'); break;
    }
  }
  function approve(rid, trust) { const r = st.recips.get(rid); if (!r) return; st.ws.send({ t: 'approve', rid }); r.status = 'connected';
    if (trust && r.did) { const t = store.get('trusted', []); if (!t.includes(r.did)) store.set('trusted', [...t, r.did]); } drawR(); }
  /* P2P serving */
  function pcFor(rid, fresh) {
    if (fresh) { st.pcs.get(rid)?.close(); st.pcs.delete(rid); }
    let pc = st.pcs.get(rid); if (pc) return pc;
    pc = new RTCPeerConnection({ iceServers: S.cfg.ice }); st.pcs.set(rid, pc);
    pc.onicecandidate = e => e.candidate && st.ws.send({ t: 'sig', rid, d: { c: e.candidate } });
    pc.ondatachannel = e => { const dc = e.channel; dc.binaryType = 'arraybuffer'; dc.onmessage = ev => { try { const m = JSON.parse(ev.data); if (m.get) serve(dc, m.get, m.off || 0); } catch {} }; };
    return pc;
  }
  async function onSig(rid, d) {
    if (!window.RTCPeerConnection) return; const pc = pcFor(rid, !!d.o);
    try { if (d.o) { await pc.setRemoteDescription(d.o); await pc.setLocalDescription(await pc.createAnswer()); st.ws.send({ t: 'sig', rid, d: { a: pc.localDescription } }); } else if (d.c) await pc.addIceCandidate(d.c); } catch (e) { console.warn(e); }
  }
  async function serve(dc, fid, off) {
    const f = st.files[st.ids.indexOf(fid)]?.file; if (!f) return dc.send(JSON.stringify({ err: fid }));
    const CH = 65536; dc.bufferedAmountLowThreshold = 1 << 20; dc.send(JSON.stringify({ h: fid, size: f.size }));
    for (let o = off; o < f.size; o += CH) {                      // backpressure: never queue more than ~4 MB
      if (dc.readyState !== 'open') return;
      if (dc.bufferedAmount > 4 << 20) await new Promise(r => { const d = () => { dc.removeEventListener('bufferedamountlow', d); dc.removeEventListener('close', d); r(); }; dc.addEventListener('bufferedamountlow', d); dc.addEventListener('close', d); });
      if (dc.readyState !== 'open') return; dc.send(await f.slice(o, Math.min(o + CH, f.size)).arrayBuffer());
    }
    if (dc.readyState === 'open') dc.send(JSON.stringify({ e: fid }));
  }
  /* server fallback: stream the file once to temp storage (File body is streamed, not buffered) */
  async function upload(fid) {
    const f = st.files[st.ids.indexOf(fid)]?.file; if (!f || !st.sess) return;
    try { const r = await fetch(`/api/s/${st.sess.token}/up/${fid}`, { method: 'PUT', headers: { 'x-sender-key': st.sess.skey }, body: f }); if (!r.ok && r.status !== 409) throw new Error(r.status); }
    catch (e) { if (!st.ended) toast('Relay upload failed for ' + f.name, 'err'); }
  }
  function session() {
    const link = linkFor(st.sess.token), code = st.sess.code, qr = '/api/qr.png?u=' + encodeURIComponent(link);
    app.innerHTML = `<div class="page-t"><h1>Ready to receive</h1><p>Share any one of these with the other device. Keep this tab open.</p></div>
    <div class="card"><div class="sess"><img class="qr" src="${qr}" alt="QR code for transfer"><div>
      <div class="muted sm">6-digit code</div><div class="code">${code.split('').map(d => `<span>${d}</span>`).join('')}</div>
      <div class="row gap wrapf" style="justify-content:inherit"><button class="btn sm" id="cc">${ic('copy')} Copy code</button><button class="btn sm" id="cl">${ic('link')} Copy link</button><a class="btn sm" href="${qr}" download="beam-qr.png">${ic('download')} Download QR</a></div>
      <input class="field" readonly value="${esc(link)}" id="lk" style="margin-top:12px">
      <div class="row between" style="margin-top:18px"><div><div class="muted sm">Expires in</div><div class="timer" id="cd">05:00</div></div><button class="btn danger" id="cx">${ic('x')} Cancel transfer</button></div>
      <div class="bar" style="margin-top:8px"><i id="cb" style="width:100%"></i></div></div></div></div>
    <div class="card" style="margin-top:16px"><div class="row between"><h3 style="margin:0">Recipients</h3><span class="muted sm">${st.files.length} file${st.files.length > 1 ? 's' : ''} · ${fmtB(total())}</span></div><div id="rc"></div></div>
    <p class="muted sm" style="margin-top:14px">Direct transfers stream from this page, so keep it open. If a direct connection isn't possible, files are relayed through a temporary server copy that is deleted when the session ends. The server ends the session at 5:00 even if you close this tab.</p>`;
    $('#lk').onfocus = e => e.target.select(); $('#cc').onclick = () => copy(code, 'Code copied'); $('#cl').onclick = () => copy(link, 'Link copied'); $('#cx').onclick = () => { st.ws.send({ t: 'cancel' }); };
    const T = () => { const left = (st.sess.expires - Date.now() - st.off) / 1000, e = $('#cd'); if (!e) return; e.textContent = fmtT(left); e.classList.toggle('low', left < 30); $('#cb').style.width = Math.max(0, left * 1000 / S.cfg.ttl * 100) + '%'; if (left <= -2) verify(); };
    st.tick = setInterval(T, 250); T(); drawR();
    st.sync = setInterval(verify, 20000);
  }
  // The server is the only authority on expiry: confirm with it, and re-sync our clock from it.
  async function verify() {
    if (st.ended || st.verifying || !st.sess) return; st.verifying = true;
    try { const r = await fetch('/api/t/' + st.sess.token);
      if (r.ok) { const j = await r.json(); st.off = j.now - Date.now(); st.sess.expires = j.expires; }
      else if (r.status === 410 || r.status === 404) end(r.status === 404 ? 'lost' : ((await r.json().catch(() => ({}))).reason === 'cancelled' ? 'cancelled' : 'expired')); }
    catch {} st.verifying = false;
  }
  function drawR() {
    const box = $('#rc'); if (!box) return; const rs = [...st.recips.values()];
    box.innerHTML = rs.length ? rs.map(r => { const p = r.prog, mode = p?.mode || 'connecting', pct = p ? p.pct : 0;
      const stat = r.status === 'pending' ? '<span class="badge">Waiting for approval</span>' : r.status === 'left' ? '<span class="badge err">Disconnected</span>' : r.failed ? '<span class="badge err">Failed</span>' : r.finished ? '<span class="badge ok">Completed</span>' : p && !p.done ? '<span class="badge ok">Downloading</span>' : '<span class="badge ok">Connected</span>';
      return `<div class="rrow"><div class="row between gap wrapf"><div class="row gap">${ic(devIcon(r.device), 'lg')}<div><b>${esc(r.name)}</b><div class="muted sm">${esc(r.device)}</div></div></div><div class="row gap wrapf">${stat}${p ? badge(mode) : ''}</div></div>
        ${p && !p.done && !r.finished ? `<div class="bar" style="margin:12px 0 6px"><i style="width:${pct}%"></i></div><div class="muted sm">${esc(p.name)} · ${pct.toFixed(0)}% · ${(p.speed / 1048576).toFixed(1)} MB/s · ${p.fdone}/${p.ftotal} files</div>` : r.finished ? `<div class="muted sm" style="margin-top:8px">${p.ftotal} file${p.ftotal > 1 ? 's' : ''} delivered</div>` : ''}
        <div class="row gap" style="margin-top:12px">${r.status === 'pending' ? `<button class="btn pri sm" data-a="${r.rid}">Approve</button><button class="btn sm" data-t="${r.rid}">Approve & trust</button><button class="btn sm danger" data-d="${r.rid}">Deny</button>` : r.status !== 'left' ? `<button class="btn sm danger" data-k="${r.rid}">Disconnect</button>` : ''}</div></div>`; }).join('')
      : `<div class="empty" style="margin-top:12px">Waiting for devices… They'll appear here the moment they open your link or enter your code.</div>`;
    $$('[data-a]', box).forEach(b => b.onclick = () => approve(b.dataset.a, false)); $$('[data-t]', box).forEach(b => b.onclick = () => approve(b.dataset.t, true));
    $$('[data-d]', box).forEach(b => b.onclick = () => { st.ws.send({ t: 'deny', rid: b.dataset.d }); st.recips.delete(b.dataset.d); drawR(); });
    $$('[data-k]', box).forEach(b => b.onclick = () => { st.ws.send({ t: 'kick', rid: b.dataset.k }); st.recips.delete(b.dataset.k); st.pcs.get(b.dataset.k)?.close(); drawR(); });
  }
  function end(why) {
    if (st.ended) return; st.ended = true; clearInterval(st.tick); clearInterval(st.sync); st.ws && st.ws.close(); st.pcs.forEach(p => p.close());
    app.innerHTML = `<div class="card center" style="margin-top:60px;padding:48px 24px"><div class="big-ic">${ic(why === 'expired' ? 'clock' : why === 'lost' ? 'alert' : 'x', 'xl')}</div><h2 style="margin:0 0 6px">${why === 'cancelled' ? 'Transfer cancelled' : why === 'lost' ? 'Transfer lost' : 'Transfer expired'}</h2><p class="muted">${why === 'lost' ? 'The server no longer knows this transfer — it was probably restarted. Start a new one.' : 'The code, QR code and link no longer work, and any temporary files were deleted.'}</p><a class="btn pri" href="/send" data-link>Send more files</a></div>`;
  }
  pick();
  return () => { clearInterval(st.tick); clearInterval(st.sync); st.ws && st.ws.close(); st.pcs.forEach(p => p.close()); };
}

/* ================= receive ================= */
function viewReceive() {
  let stream, scanning = false, stopNear = () => {};
  app.innerHTML = `<div class="page-t"><h1>Receive files</h1><p>Pick how you'd like to connect to the sender.</p></div>
  <div class="card"><div class="tabs" role="tablist"><button data-tab="code" class="on">${ic('hash')} Code</button><button data-tab="qr">${ic('qr')} Scan QR</button><button data-tab="near">${ic('wifi')} Nearby</button></div>
    <div id="p-code"><p class="center muted" style="margin:0">Enter the 6-digit code shown on the sender's screen.</p><div class="cbs" id="cbs">${'<input class="cb" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="one-time-code" aria-label="Digit">'.repeat(6)}</div><div class="err-t" id="cerr"></div></div>
    <div id="p-qr" hidden><video class="vid" id="vid" playsinline muted hidden></video><canvas id="cv" hidden></canvas><div class="center" id="qmsg"><p class="muted">Point your camera at the sender's QR code.</p><button class="btn pri" id="scan">${ic('camera')} Open camera</button></div>
      <div style="margin-top:18px"><div class="muted sm" style="margin-bottom:6px">No camera? Paste the transfer link:</div><div class="row gap"><input class="field" id="lnk" placeholder="https://…/r/…"><button class="btn" id="lgo">Open</button></div></div></div>
    <div id="p-near" hidden><div id="nb" class="flist"></div></div></div>`;
  const tabs = $$('[data-tab]'); const show = t => { tabs.forEach(b => b.classList.toggle('on', b.dataset.tab === t)); ['code', 'qr', 'near'].forEach(k => $('#p-' + k).hidden = k !== t); if (t !== 'qr') stopCam(); if (t === 'near' && !stopNear.on) { stopNear = nearbyWidget($('#nb')); stopNear.on = 1; } if (t === 'code') $$('.cb')[0].focus(); };
  tabs.forEach(b => b.onclick = () => show(b.dataset.tab));
  const boxes = $$('.cb'), cbs = $('#cbs');
  async function lookup(code) {
    $('#cerr').textContent = ''; cbs.classList.remove('bad');
    try { const r = await fetch('/api/code/' + code); if (r.ok) return go('/r/' + (await r.json()).token);
      $('#cerr').textContent = r.status === 429 ? 'Too many wrong attempts. Please wait a few minutes.' : r.status === 410 ? 'That code has expired. Codes last 5 minutes — ask the sender for a new one.' : r.status === 404 ? 'No transfer with that code on this server. Check the digits.' : 'The server returned an error (' + r.status + '). Try again.';
    } catch (e) { console.error('code lookup failed:', e); $('#cerr').textContent = 'Could not reach the Beam server. Check your connection and the address.'; }
    cbs.classList.add('bad'); setTimeout(() => { boxes.forEach(b => b.value = ''); boxes[0].focus(); }, 400);
  }
  const check = () => { const c = boxes.map(b => b.value).join(''); if (c.length === 6) lookup(c); };
  boxes.forEach((b, i) => {
    b.oninput = () => { b.value = b.value.replace(/\D/g, '').slice(-1); if (b.value && i < 5) boxes[i + 1].focus(); check(); };
    b.onkeydown = e => { if (e.key === 'Backspace' && !b.value && i > 0) { boxes[i - 1].focus(); boxes[i - 1].value = ''; } else if (e.key === 'ArrowLeft' && i > 0) boxes[i - 1].focus(); else if (e.key === 'ArrowRight' && i < 5) boxes[i + 1].focus(); };
    b.onpaste = e => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!t) return; e.preventDefault(); t.split('').forEach((d, j) => boxes[j].value = d); boxes[Math.min(t.length, 5)].focus(); check(); };
  });
  boxes[0].focus();
  function handleQR(val) {
    let u; try { u = new URL(val); } catch { return false; } const m = u.pathname.match(/^\/r\/([\w-]{16,40})$/);
    if (!m) return false;
    if (u.host !== location.host) { $('#qmsg').innerHTML = `<p class="err-t">This QR code points to <b>${esc(u.host)}</b>, a different address than this page.<br>Open <a href="${esc(u.href)}" style="text-decoration:underline">that link</a> instead.</p>`; return true; }
    stopCam(); go('/r/' + m[1]); return true;
  }
  const stopCam = () => { scanning = false; stream && stream.getTracks().forEach(t => t.stop()); stream = null; const v = $('#vid'); if (v) { v.hidden = true; v.srcObject = null; } };
  $('#lgo').onclick = () => { const v = $('#lnk').value.trim(); if (/^\d{6}$/.test(v)) lookup(v); else if (!handleQR(v)) toast('That doesn’t look like a Beam link', 'err'); };
  $('#scan').onclick = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !isSecureContext) return $('#qmsg').innerHTML = `<p class="err-t">Camera access needs HTTPS (or localhost). Use your phone's built-in camera app to scan the QR, or enter the code / paste the link instead.</p>`;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); } catch (e) {
      return $('#qmsg').innerHTML = `<p class="err-t">${e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow it in your browser settings, or use the code / link instead.' : 'No camera available. Use the code or link instead.'}</p>`; }
    const v = $('#vid'); v.srcObject = stream; v.hidden = false; await v.play(); $('#qmsg').innerHTML = '<p class="muted">Scanning…</p>';
    const det = window.BarcodeDetector ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
    if (!det && !window.jsQR) await new Promise((r, j) => { const s = document.createElement('script'); s.src = '/vendor/jsqr.js'; s.onload = r; s.onerror = j; document.head.append(s); }).catch(() => {});
    const cv = $('#cv'), cx = cv.getContext('2d', { willReadFrequently: true }); scanning = true; let last = 0;
    const tick = async () => { if (!scanning) return;
      if (v.readyState >= 2) { let val = ''; try { if (det) val = (await det.detect(v))[0]?.rawValue || ''; else if (window.jsQR) { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const d = cx.getImageData(0, 0, cv.width, cv.height), r = jsQR(d.data, d.width, d.height); val = r ? r.data : ''; } } catch {}
        if (val && Date.now() - last > 1500) { last = Date.now(); if (handleQR(val)) return; toast('Not a Beam QR code', 'err'); } }
      requestAnimationFrame(tick); };
    tick();
  };
  return () => { stopCam(); stopNear(); };
}

/* ================= download (recipient) ================= */
const statusView = (icon, title, text, retry) => { app.innerHTML = `<div class="card center" style="margin-top:60px;padding:48px 24px"><div class="big-ic">${ic(icon, 'xl')}</div><h2 style="margin:0 0 6px">${title}</h2><p class="muted" style="max-width:520px;margin:0 auto 18px">${text}</p><div class="row gap wrapf" style="justify-content:center">${retry ? '<button class="btn pri" id="retry">Try again</button>' : ''}<a class="btn ${retry ? '' : 'pri'}" href="/receive" data-link>Enter a code</a><a class="btn" href="/" data-link>Home</a></div></div>`; $('#retry') && ($('#retry').onclick = () => route()); };
const expiredView = reason => reason === 'cancelled' ? statusView('x', 'The sender cancelled this transfer', 'Ask them to start a new one.')
  : statusView('clock', 'This transfer has expired', 'Transfers last 5 minutes and then disappear. Ask the sender to create a new one.');
const notFoundView = () => statusView('alert', 'Transfer not found', 'This link or code doesn’t match an active transfer on <b>this server</b>. Check that you’re using the same address as the sender, that the link wasn’t cut off when pasted, and that the Beam server wasn’t restarted (restarting ends all transfers).');
function viewDownload(token) {
  const st = { ws: null, files: [], sel: new Set(), key: null, rid: null, exp: 0, off: 0, pc: null, dc: null, p2p: 'idle', waits: new Map(), busy: false, ended: false, peer: '' };
  const BLOB_MAX = (isMobile ? 150 : 400) * 1048576;
  const saved = (() => { try { return JSON.parse(sessionStorage.getItem('rj:' + token)); } catch { return null; } })();
  const mode = () => st.p2p === 'open' ? st.mode || 'direct' : st.p2p === 'failed' ? 'server' : 'connecting';
  app.innerHTML = `<div class="card center" style="margin-top:60px;padding:40px">Connecting…</div>`;
  fetch('/api/t/' + token).then(async r => {
    if (r.ok) { const info = await r.json(); st.exp = info.expires; st.off = info.now - Date.now(); st.peer = info.device; return connect(); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 410) return expiredView(j.reason); if (r.status === 404) return notFoundView();
    statusView('alert', 'The server had a problem', 'It returned error ' + r.status + '. Try again in a moment.', true);
  }).catch(e => { console.error(e); statusView('alert', 'Can’t reach the Beam server', 'Check your connection and that the address matches the sender’s. (' + esc(e.message || e) + ')', true); });
  function connect() {
    st.ws = openWS(onMsg, () => st.ws.send({ t: 'join', token, name: devName(), did, resume: saved }), () => {});
    st.tick = setInterval(() => { const e = $('#cd'); if (e) e.textContent = fmtT((st.exp - Date.now() - st.off) / 1000); }, 500);
  }
  function onMsg(m) {
    switch (m.t) {
      case 'gone': case 'expired': end(false, m.t === 'gone' && m.reason === 'unknown' ? 'unknown' : m.reason); break;
      case 'pending': st.exp = m.expires; st.off = m.now - Date.now(); st.peer = m.device;
        app.innerHTML = `<div class="card center" style="margin-top:60px;padding:44px 24px"><div class="big-ic">${ic('lock', 'xl')}</div><h2 style="margin:0 0 6px">Waiting for approval</h2><p class="muted">Ask <b>${esc(m.device)}</b> to approve this device. Session ends in <b id="cd">${fmtT((st.exp - Date.now() - st.off) / 1000)}</b>.</p></div>`; break;
      case 'approved': st.key = m.key; st.rid = m.rid; st.files = m.files; st.peer = m.device; st.desc = m.desc; st.exp = m.expires; st.off = m.now - Date.now();
        try { sessionStorage.setItem('rj:' + token, JSON.stringify({ rid: m.rid, key: m.key })); } catch {}
        if (!st.sel.size) st.files.forEach(f => st.sel.add(f.id)); if (!$('#fl')) page(); if (st.p2p !== 'open' && !st.busy) startP2P(); break;
      case 'denied': app.innerHTML = `<div class="card center" style="margin-top:60px;padding:44px 24px"><div class="big-ic">${ic('x', 'xl')}</div><h2 style="margin:0 0 6px">Request declined</h2><p class="muted">The sender didn't approve this device.</p><a class="btn pri" href="/receive" data-link>Back</a></div>`; st.ws.close(); break;
      case 'kicked': toast('The sender disconnected this device', 'err'); end(true); break;
      case 'sig': (async () => { try { if (m.d.a) await st.pc.setRemoteDescription(m.d.a); else if (m.d.c) await st.pc.addIceCandidate(m.d.c); } catch {} })(); break;
      case 'ready': { const w = st.waits.get(m.fid); if (w) { st.waits.delete(m.fid); w.res(); } break; }
      case 'unavailable': { const w = st.waits.get(m.fid); if (w) { st.waits.delete(m.fid); w.rej(new Error('The sender is offline and this file isn’t available through the server.')); } break; }
      case 'sender-offline': toast('Sender went offline. Direct transfers can’t continue.', 'err'); break;
      case 'error': toast(m.msg, 'err'); break;
    }
  }
  function end(kicked, reason) { if (st.ended) return; st.ended = true; clearInterval(st.tick); st.ws && st.ws.close(); st.pc && st.pc.close(); if (kicked) app.innerHTML = `<div class="card center" style="margin-top:60px;padding:44px 24px"><h2>Disconnected</h2><a class="btn pri" href="/receive" data-link>Back</a></div>`; else if (reason === 'unknown') notFoundView(); else expiredView(reason); }
  /* --- WebRTC --- */
  async function pathType(pc) {
    try { const stats = await pc.getStats(); let pair; stats.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = stats.get(r.selectedCandidatePairId); });
      if (!pair) stats.forEach(r => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; });
      if (!pair) return 'direct'; const l = stats.get(pair.localCandidateId)?.candidateType, r = stats.get(pair.remoteCandidateId)?.candidateType;
      if (l === 'relay' || r === 'relay') return 'relay'; return l === 'host' && r === 'host' ? 'local' : 'direct'; } catch { return 'direct'; }
  }
  async function startP2P() {
    st.pc && st.pc.close(); if (!window.RTCPeerConnection) { st.p2p = 'failed'; return head(); }
    st.p2p = 'connecting'; head();
    const pc = st.pc = new RTCPeerConnection({ iceServers: S.cfg.ice }), dc = st.dc = pc.createDataChannel('f'); dc.binaryType = 'arraybuffer';
    pc.onicecandidate = e => e.candidate && st.ws.send({ t: 'sig', d: { c: e.candidate } });
    dc.onopen = async () => { st.p2p = 'open'; st.mode = await pathType(pc); head(); };
    dc.onclose = () => { if (st.p2p === 'open') { st.p2p = 'failed'; head(); } };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && st.p2p !== 'open') { st.p2p = 'failed'; head(); } };
    await pc.setLocalDescription(await pc.createOffer()); st.ws.send({ t: 'sig', d: { o: pc.localDescription } });
    setTimeout(() => { if (st.p2p === 'connecting') { st.p2p = 'failed'; head(); } }, 8000);   // can't connect directly -> server fallback
  }
  /* --- UI --- */
  const selSize = () => st.files.filter(f => st.sel.has(f.id)).reduce((a, f) => a + f.size, 0);
  function page() {
    const tot = st.files.reduce((a, f) => a + f.size, 0);
    app.innerHTML = `<div class="page-t"><div class="row between wrapf gap"><div><h1>${esc(st.peer)} <span class="muted" style="font-weight:500">is sharing</span></h1><p>${st.files.length} file${st.files.length > 1 ? 's' : ''} · ${fmtB(tot)}${st.desc ? ' · ' + esc(st.desc) : ''}</p></div><div class="center"><div class="muted sm">Expires in</div><div class="timer" id="cd" style="font-size:28px">${fmtT((st.exp - Date.now() - st.off) / 1000)}</div></div></div></div>
    <div class="row between wrapf gap" style="margin-bottom:8px"><span id="conn"></span><label class="row gap sm"><input type="checkbox" class="chk" id="all" checked> Select all</label></div>
    <div id="fl" class="flist">${st.files.map(f => fcard(f, `<button class="icon-btn" data-one="${f.id}" aria-label="Download ${esc(f.name)}" title="Download this file">${ic('download')}</button><input type="checkbox" class="chk" data-s="${f.id}" checked aria-label="Select">`)).join('')}</div>
    <div class="card" style="position:sticky;bottom:12px"><div class="row between wrapf gap"><div><b id="ssz"></b><div class="muted sm" id="scn"></div></div><div class="row gap wrapf">
      <label class="row gap sm" id="zipw" hidden><input type="checkbox" class="chk" id="zip"> ZIP (via server)</label><button class="btn pri" id="dl">${ic('download')} Download selected</button></div></div>
      <div id="prog" hidden style="margin-top:14px"><div class="bar"><i id="pb"></i></div><div class="muted sm" id="pt" style="margin-top:6px"></div></div></div>
    <p class="muted sm" style="margin-top:12px">Direct transfers are encrypted peer-to-peer. Multiple files download one at a time; choose ZIP for one bundle (it uses the server relay). Large files on phones may use the server relay automatically.</p>`;
    $('#all').onchange = e => { st.sel = new Set(e.target.checked ? st.files.map(f => f.id) : []); $$('[data-s]').forEach(c => c.checked = e.target.checked); sync(); };
    $$('[data-s]').forEach(c => c.onchange = () => { c.checked ? st.sel.add(c.dataset.s) : st.sel.delete(c.dataset.s); $('#all').checked = st.sel.size === st.files.length; sync(); });
    $$('[data-one]').forEach(b => b.onclick = () => run([b.dataset.one]));
    $('#dl').onclick = () => run([...st.sel]); head(); sync();
  }
  const head = () => { const e = $('#conn'); if (e) e.innerHTML = badge(mode()) + (st.p2p === 'failed' ? ' <span class="muted sm">Direct connection wasn’t possible; using the secure server relay.</span>' : ''); };
  function sync() { if (!$('#ssz')) return; $('#ssz').textContent = fmtB(selSize()) + ' selected'; $('#scn').textContent = st.sel.size + ' of ' + st.files.length + ' files'; $('#dl').disabled = !st.sel.size || st.busy; $('#zipw').hidden = st.sel.size < 2; }
  /* --- download engine --- */
  const need = fid => new Promise((res, rej) => { st.waits.set(fid, { res, rej }); st.ws.send({ t: 'need', fid }); setTimeout(() => { if (st.waits.has(fid)) { st.waits.delete(fid); rej(new Error('Timed out waiting for the sender')); } }, 120000); });
  const trigger = url => { const a = document.createElement('a'); a.href = url; a.download = ''; document.body.append(a); a.click(); a.remove(); };
  const saveBlob = (b, n) => { const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  function p2pGet(f, direct, onBytes) {
    return new Promise(async (res, rej) => {
      const dc = st.dc; let w = null, chunks = [], got = 0, q = Promise.resolve();
      if (direct && window.showSaveFilePicker) { try { w = await (await showSaveFilePicker({ suggestedName: f.name })).createWritable(); } catch (e) { if (e.name === 'AbortError') return rej(e); } }
      const fail = e => { dc.onmessage = null; dc.removeEventListener('close', onClose); rej(e); }, onClose = () => fail(new Error('Connection lost'));
      dc.addEventListener('close', onClose);
      dc.onmessage = ev => {
        if (typeof ev.data === 'string') { const m = JSON.parse(ev.data);
          if (m.err) fail(new Error('File unavailable'));
          else if (m.e) q.then(async () => { if (got !== f.size) throw new Error('Incomplete'); if (w) await w.close(); else saveBlob(new Blob(chunks, { type: f.type || 'application/octet-stream' }), f.name); dc.onmessage = null; dc.removeEventListener('close', onClose); res(); }).catch(fail); }
        else { const b = ev.data; got += b.byteLength; onBytes(b.byteLength); if (w) q = q.then(() => w.write(b)); else chunks.push(b); }
      };
      dc.send(JSON.stringify({ get: f.id, off: 0 }));
    });
  }
  async function run(ids) {
    if (st.busy || !ids.length) return; st.busy = true; sync();
    const list = st.files.filter(f => ids.includes(f.id)), total = list.reduce((a, f) => a + f.size, 0); let done = 0, fdone = 0, cur = '', speed = 0, lastB = 0, lastT = performance.now(), lastRep = 0, failed = false;
    const useZip = list.length > 1 && ($('#zip')?.checked || st.p2p !== 'open');
    $('#prog').hidden = false;
    const paint = () => { const now = performance.now(); if (now - lastT > 400) { speed = .6 * speed + .4 * ((done - lastB) / ((now - lastT) / 1000)); lastB = done; lastT = now; }
      const pct = total ? Math.min(100, done / total * 100) : 100, eta = speed > 1 ? (total - done) / speed : 0;
      $('#pb').style.width = pct + '%'; $('#pt').textContent = `${cur ? cur + ' · ' : ''}${pct.toFixed(0)}% · ${fmtB(done)} / ${fmtB(total)} · ${(speed / 1048576).toFixed(1)} MB/s${eta ? ' · ~' + fmtT(eta) + ' left' : ''} · ${fdone}/${list.length} files`;
      if (now - lastRep > 500) { lastRep = now; st.ws.send({ t: 'prog', fid: 'x', name: cur, pct, speed, mode: mode(), fdone, ftotal: list.length, done: false }); } };
    const iv = setInterval(paint, 250);
    try {
      if (useZip) {                                                   // ZIP is built on the server from its single shared copy of each file
        cur = 'Preparing ZIP on server…'; for (const f of list) await need(f.id);
        cur = 'ZIP handed to your browser’s download manager'; trigger(`/api/s/${token}/zip?ids=${list.map(f => f.id).join(',')}&k=${encodeURIComponent(st.key)}`); done = total; fdone = list.length;
      } else for (const f of list) {
        cur = f.name; let ok = false;
        if (st.p2p === 'open' && st.dc.readyState === 'open' && (list.length === 1 && window.showSaveFilePicker || f.size <= BLOB_MAX)) {
          const before = done; try { await p2pGet(f, list.length === 1, n => done += n); ok = true; } catch (e) { if (e.name === 'AbortError') throw e; done = before; toast('Direct transfer interrupted — switching to server relay', 'err'); st.p2p = 'failed'; head(); } }
        if (!ok) { cur = f.name + ' (preparing via server…)'; await need(f.id); trigger(`/api/s/${token}/f/${f.id}?k=${encodeURIComponent(st.key)}`); done += f.size; await new Promise(r => setTimeout(r, 600)); }
        fdone++; paint();
      }
      paint(); clearInterval(iv); cur = 'Done'; $('#pt').textContent = `Complete · ${list.length} file${list.length > 1 ? 's' : ''} · ${fmtB(total)}`; $('#pb').style.width = '100%';
      st.ws.send({ t: 'prog', fid: 'x', name: 'Done', pct: 100, speed: 0, mode: mode(), fdone: list.length, ftotal: list.length, done: true });
      addHist({ dir: 'received', count: list.length, size: total, peer: st.peer }); toast('Transfer complete');
    } catch (e) { failed = true; clearInterval(iv); $('#pt').textContent = e.name === 'AbortError' ? 'Cancelled' : 'Failed: ' + e.message; if (e.name !== 'AbortError') st.ws.send({ t: 'prog', fid: 'x', name: cur, pct: 0, speed: 0, mode: mode(), fdone, ftotal: list.length, done: false, failed: true }); }
    st.busy = false; sync();
  }
  return () => { st.ended = true; clearInterval(st.tick); st.ws && st.ws.close(); st.pc && st.pc.close(); };
}

/* ================= chrome: theme, settings, install, sw ================= */
const themeBtn = $('#themeBtn'), paintTheme = () => { themeBtn.innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'); };
themeBtn.onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store.set('theme', t); paintTheme(); }; paintTheme();
$('#settingsBtn').innerHTML = ic('gear');
const sd = $('#settingsDlg');
$('#settingsBtn').onclick = () => { $('#setName').value = devName(); $('#setAuto').checked = store.get('auto', false); $('#setPriv').checked = store.get('priv', false); sd.showModal(); };
const saveSettings = () => { store.set('dname', $('#setName').value.trim().slice(0, 40) || guessDevice()); store.set('auto', $('#setAuto').checked); store.set('priv', $('#setPriv').checked); };
sd.addEventListener('close', saveSettings); ['setName', 'setAuto', 'setPriv'].forEach(id => { $('#' + id).addEventListener('change', saveSettings); $('#' + id).addEventListener('input', saveSettings); });
$('#diagBtn').onclick = async () => {
  const out = $('#diagOut'); out.hidden = false; out.textContent = 'Checking…'; const L = [];
  try { const d = await (await fetch('/api/diag')).json(); L.push('✓ Server reachable (' + d.proto + ', ' + d.host + ')', '  Session length: ' + d.ttl + ' s', '  Server sees this device as: ' + d.yourIp + ' → ' + d.yourNetwork,
      '  Active transfers: ' + d.activeTransfers + ' (visible to this device under Nearby: ' + d.visibleOnYourNetwork + ')'); }
  catch (e) { L.push('✗ Server NOT reachable: ' + (e.message || e)); }
  await new Promise(res => { let done = false; const fin = m => { if (!done) { done = true; L.push(m); res(); } }; try { const w = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    w.onopen = () => { fin('✓ Live connection (WebSocket) works'); w.close(); }; w.onerror = () => fin('✗ Live connection (WebSocket) FAILED — on HTTPS with a self-signed certificate some phones block it'); setTimeout(() => fin('✗ WebSocket timed out'), 5000); } catch (e) { fin('✗ WebSocket error: ' + e.message); } });
  L.push(window.RTCPeerConnection ? '✓ WebRTC available' : '✗ WebRTC not available (server relay will be used)', isSecureContext ? '✓ Secure context (HTTPS/localhost): camera, install, save-to-disk available' : '• Not HTTPS: camera scanning and install are unavailable', '  Page address: ' + location.origin);
  out.textContent = L.join('\n');
};
$('#clrTrusted').onclick = () => { store.set('trusted', []); toast('Trusted devices cleared'); };
$('#clrHist').onclick = () => { store.set('hist', []); toast('History cleared'); if (location.pathname === '/') route(); };
let deferred; const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
if (isIOS && !standalone) $('#installBtn').hidden = false;
addEventListener('appinstalled', () => { $('#installBtn').hidden = true; toast('Beam installed'); });
$('#installBtn').onclick = async () => {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; $('#installBtn').hidden = true; return; }
  $('#installBody').innerHTML = isIOS ? '<p>In Safari, tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</p>' : '<p>Use your browser’s menu → <b>Install app</b> / <b>Add to Home screen</b>.</p>'; $('#installDlg').showModal();
};
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});
fetch('/api/config').then(r => r.json()).then(c => { S.cfg = c; }).then(() => { S.ok = true; }).catch(() => { $('#footNote').textContent = 'Server unreachable'; })
  .finally(() => { if (S.ok) return route(); app.innerHTML = `<div class="card center" style="margin-top:60px;padding:44px 24px"><div class="big-ic">${ic('alert', 'xl')}</div><h2 style="margin:0 0 6px">Can’t reach the Beam server</h2><p class="muted">Beam needs its backend. Run <code>npm start</code> in the project folder and open the printed address (for example <b>http://localhost:3000</b>) — don’t open <code>index.html</code> directly or from another static server.</p><button class="btn pri" onclick="location.reload()">Retry</button></div>`; });
})();
