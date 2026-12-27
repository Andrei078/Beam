(() => {
'use strict';
const B = window.Beam, _ = B._, { $, $$, esc, ic, fmtB, fmtT, fmtDur, fmtDate, store, did, devName, devIcon, badge, S, linkFor, addHist, toast, notify, copy, openWS, thumb, fcard, trusted } = B;
const app = () => $('#app');

B.viewSend = function viewSend() {
  const st = { mode: 'files', files: [], text: '', sess: null, ws: null, recips: new Map(), pcs: new Map(), off: 0, tick: 0, ended: false, online: true, auto: false, to: [], notified: [], ext: 0, key: null, keyB64: '', delivered: 0, stored: false, dur: 86400000, durKey: '24h', cust: { n: 2, u: 'd' }, up: [], stats: null, codeEnabled: true };
  const total = () => st.files.reduce((a, f) => a + f.file.size, 0);
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  B.busy = false;

  /* ---------------- step 1: choose what to send ---------------- */
  function pick() {
    // end-to-end encryption needs WebCrypto on BOTH ends, i.e. the link people open must be https:// (or localhost)
    const bu = new URL(B.base()), e2eOK = B.hasCrypto && (bu.protocol === 'https:' || /^(localhost|127\.|\[::1\])$/.test(bu.hostname));
    app().innerHTML = `<div class="page-t"><h1>${_('Send')}</h1><p>${_('Choose what to share. Nothing leaves this device until someone connects.')}</p></div>
    ${local && !S.cfg.lan.length ? `<div class="note" style="margin-bottom:14px">${_('You are on localhost, so other devices cannot reach this link. Open Beam using your computer’s network address instead.')}</div>` : ''}
    ${local && S.cfg.lan.length ? `<div class="note" style="margin-bottom:14px">${_('Links and QR codes will use {a} so other devices on your Wi-Fi can open them.', { a: '<b>' + esc(S.cfg.lan[0]) + '</b>' })}</div>` : ''}
    <div class="seg" role="tablist"><button data-m="files" class="${st.mode === 'files' ? 'on' : ''}">${ic('file')} ${_('Files')}</button><button data-m="text" class="${st.mode === 'text' ? 'on' : ''}">${ic('text')} ${_('Text or link')}</button></div>
    <div id="m-files" ${st.mode === 'files' ? '' : 'hidden'}>
      <div class="drop" id="drop" tabindex="0" role="button">${ic('upload')}<b>${_('Drop files here')}</b><span class="muted">${_('or tap to choose · any type, up to {s} each', { s: fmtB(S.cfg.maxFile) })}</span></div>
      <input type="file" id="fi" multiple hidden><div id="fl" class="flist"></div></div>
    <div id="m-text" ${st.mode === 'text' ? '' : 'hidden'}><textarea id="tx" class="textbox" maxlength="20000" placeholder="${esc(_('Paste text or a link to send to another device…'))}"></textarea><div class="muted sm" id="tc"></div></div>
    <div id="opts" class="card" style="margin-top:12px" hidden>
      <div class="row between wrapf gap" id="sumrow"><div><b id="tot"></b><div class="muted sm" id="cnt"></div></div><button class="btn sm" id="more">${ic('plus')} ${_('Add more')}</button></div>
      <input class="field" id="desc" maxlength="120" placeholder="${esc(_('Optional description (shown to nearby devices)'))}" style="margin-top:14px">
      <div class="row gap wrapf" style="margin-top:10px"><input class="field grow" id="pin" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" placeholder="${esc(_('Optional PIN (4–8 digits)'))}" style="min-width:180px"></div>
      <label class="row gap sm" id="e2erow" style="margin-top:12px;align-items:flex-start"><input type="checkbox" class="chk" id="e2e" ${e2eOK ? '' : 'disabled'}><span><b>${_('End-to-end encryption for the server relay')}</b><br><span class="muted">${e2eOK ? _('The key stays in the link/QR and never reaches the server. Recipients must open the link or scan the QR to use the relay (direct transfers are always encrypted).') : _('Needs HTTPS: recipients must open a secure (https://) link to decrypt. Run Beam with HTTPS (see README).')}</span></span></label>
      ${B.paired.list().length ? `<div id="targets" style="margin-top:16px"><div class="muted sm" style="margin-bottom:6px">${ic('phone')} ${_('Send straight to my devices (optional)')}</div><div class="chips" id="tchips" style="margin-top:0"></div><div class="muted sm" id="tnote" style="margin-top:6px"></div></div>` : ''}
      ${S.cfg.stored && S.cfg.stored.allowed ? `<div id="deliv" style="margin-top:16px"><div class="seg2" role="tablist"><button data-k="live" class="${st.stored ? '' : 'on'}">${ic('zap')} ${_('Direct · 5 min')}</button><button data-k="stored" class="${st.stored ? 'on' : ''}">${ic('clock')} ${_('Saved on server · up to 7 days')}</button></div>
        <div id="storedBox" ${st.stored ? '' : 'hidden'}><div class="chips" id="chips"></div><div class="row gap" id="custom" hidden style="margin-top:8px"><input class="field" id="durn" type="number" min="1" max="168" value="${st.cust.n}" style="max-width:110px"><select id="duru" class="sel"><option value="h" ${st.cust.u === 'h' ? 'selected' : ''}>${_('hours')}</option><option value="d" ${st.cust.u === 'd' ? 'selected' : ''}>${_('days')}</option></select></div><div class="note sm" id="sNote" style="margin-top:10px"></div></div></div>` : ''}
      <div class="row gap wrapf" style="margin-top:14px"><button class="btn pri lg grow" id="go">${st.stored ? _('Upload and create link') : _('Start transfer')}</button></div>
      <p class="muted sm" style="margin:10px 0 0">${_('Sending as {n}', { n: '<b>' + esc(devName()) + '</b>' })} · ${store.get('priv', false) ? _('Privacy mode on') : _('visible to nearby devices')} · <span id="foot">${st.stored ? '' : _('session lasts 5 minutes')}</span></p></div>`;
    $$('.seg button').forEach(b => b.onclick = () => { st.mode = b.dataset.m; pick(); if (st.mode === 'text') $('#tx').value = st.text, $('#tx').focus(); });
    const fi = $('#fi'), drop = $('#drop');
    drop.onclick = () => fi.click(); drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fi.click(); } }; $('#more').onclick = () => fi.click();
    fi.onchange = () => { add([...fi.files]); fi.value = ''; };
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => add([...e.dataTransfer.files]));
    $('#tx').oninput = e => { st.text = e.target.value; draw(); }; $('#pin').oninput = e => e.target.value = e.target.value.replace(/\D/g, '');
    $('#go').onclick = start; draw(); bindDeliv(); bindTargets();
  }
  /* ---------- "send straight to my devices": paired devices are told at once and open the download without approval ---------- */
  function bindTargets() {
    if (!$('#targets')) return; const pre = new URLSearchParams(location.search).get('to'); if (pre && B.paired.find(pre) && !st.to.includes(pre)) st.to.push(pre);
    const drawT = () => { $('#tchips').innerHTML = B.paired.list().map(p => { const pe = B.peerOf(p.id), s = B.peerStatus(pe), nm = p.label || (pe && pe.name) || p.name; return `<button data-p="${p.id}" class="${st.to.includes(p.id) ? 'on' : ''}"><i class="dot ${s.k}"></i> ${esc(nm)} <span class="muted sm" style="color:inherit;opacity:.8">· ${s.t}</span></button>`; }).join('');
      $('#tnote').textContent = st.to.length ? _('They get the files instantly and the download opens by itself — no approval needed. Encryption for the relay is off for these transfers.') : ''; if (st.to.length && $('#e2e')) { $('#e2e').checked = false; $('#e2e').disabled = true; } else if ($('#e2e') && B.hasCrypto) $('#e2e').disabled = false; };
    $('#tchips').onclick = e => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.p; st.to = st.to.includes(id) ? st.to.filter(x => x !== id) : [...st.to, id]; drawT(); };
    st.offPresence && st.offPresence(); st.offPresence = B.presence.on(drawT); B.presence.start(); drawT();
  }
  /* ---------- delivery: direct (5 min, sender stays online) or saved on the server (up to 7 days) ---------- */
  const PRESETS = [['1 h', 3600000], ['6 h', 21600000], ['24 h', 86400000], ['3 d', 259200000], ['7 d', 604800000]];
  const custMs = () => Math.round((+$('#durn').value || 0) * ($('#duru').value === 'h' ? 3600000 : 86400000));
  function bindDeliv() {
    if (!$('#deliv')) return; const lim = S.cfg.stored;
    const chips = $('#chips'); chips.innerHTML = PRESETS.filter(p => p[1] >= lim.min && p[1] <= lim.max).map(p => `<button data-d="${p[1]}" data-key="${p[0]}">${p[0].replace(' h', ' ' + _('h')).replace(' d', ' ' + _('d'))}</button>`).join('') + `<button data-key="custom">${_('Custom')}</button>`;
    const sync = () => { $$('#chips button').forEach(b => b.classList.toggle('on', b.dataset.key === st.durKey)); $('#custom').hidden = st.durKey !== 'custom';
      if (st.durKey === 'custom') { st.cust = { n: +$('#durn').value || 1, u: $('#duru').value }; st.dur = custMs(); } note(); };
    const note = () => { if (!st.stored) return; const ok = st.dur >= lim.min && st.dur <= lim.max, pin = ($('#pin').value || '').length >= 4, e2e = $('#e2e') && $('#e2e').checked;
      $('#sNote').innerHTML = ok ? _('Files are uploaded to the server now and kept until {d}. Anyone with the link can download — even when your device is off — with no approval. They are deleted automatically afterwards, or as soon as you cancel.', { d: '<b>' + fmtDate(Date.now() + st.dur) + '</b>' }) + '<br>' + (e2e ? _('The 6-digit code is off when encryption is on: use the link or QR.') : pin ? _('The 6-digit code works because a PIN is set.') : _('Tip: without a PIN the 6-digit code is turned off (it is guessable); only the link and QR work. Add a PIN to enable the code and protect the download.')) : _('Choose a duration between 1 hour and 7 days.');
      $('#go').disabled = !ok; $('#foot').textContent = ''; };
    $$('#deliv .seg2 button').forEach(b => b.onclick = () => { st.stored = b.dataset.k === 'stored'; $$('#deliv .seg2 button').forEach(x => x.classList.toggle('on', x === b)); $('#storedBox').hidden = !st.stored; $('#go').textContent = st.stored ? _('Upload and create link') : _('Start transfer'); $('#go').disabled = false; $('#foot').textContent = st.stored ? '' : _('session lasts 5 minutes'); if (st.stored) sync(); });
    chips.onclick = e => { const b = e.target.closest('button'); if (!b) return; st.durKey = b.dataset.key; if (b.dataset.d) st.dur = +b.dataset.d; sync(); };
    ['durn', 'duru'].forEach(id => $('#' + id).oninput = sync); $('#pin').addEventListener('input', note); $('#e2e') && $('#e2e').addEventListener('change', note); sync();
  }
  async function add(list) {
    for (const f of list) { if (f.size > S.cfg.maxFile) { toast(_('"{n}" is larger than {s}', { n: f.name, s: fmtB(S.cfg.maxFile) }), 'err'); continue; }
      if (st.files.length >= S.cfg.maxFiles) { toast(_('Max {n} files', { n: S.cfg.maxFiles }), 'err'); break; }
      st.files.push({ file: f, thumb: '' }); draw(); thumb(f).then(t => { const e = st.files.find(x => x.file === f); if (e && t) { e.thumb = t; draw(); } }); }
    if (total() > S.cfg.maxSession) toast(_('Total size exceeds the session limit'), 'err');
  }
  function draw() {
    const fl = $('#fl'); if (!fl) return; const text = st.mode === 'text';
    fl.innerHTML = st.files.map((x, i) => fcard({ name: x.file.name, size: x.file.size, type: x.file.type }, `<button class="icon-btn" data-rm="${i}" aria-label="${esc(_('Remove'))}">${ic('x')}</button>`, x.thumb, i)).join('');
    $$('[data-rm]', fl).forEach(b => b.onclick = () => { st.files.splice(+b.dataset.rm, 1); draw(); });
    const ready = text ? st.text.trim().length > 0 : st.files.length > 0;
    $('#opts').hidden = !ready; $('#sumrow').hidden = text; $('#desc').hidden = text; $('#e2erow').hidden = text;
    $('#tot').textContent = fmtB(total()) + ' ' + _('total'); $('#cnt').textContent = B.n(st.files.length, 'file', 'files'); $('#drop').style.padding = st.files.length ? '22px' : '';
    if (text) $('#tc').textContent = st.text.length + ' / 20000';
  }
  /* Android "Share to Beam" / shared text arrives through the service worker */
  async function intake() {
    if (!/[?&]shared=1/.test(location.search) || !('caches' in window)) return;
    try { const c = await caches.open('beam-share'), got = [];
      for (const k of await c.keys()) { const r = await c.match(k); if (!k.url.includes('/share-file/')) continue; const b = await r.blob(); got.push(new File([b], decodeURIComponent(r.headers.get('x-name') || 'file'), { type: b.type })); }
      const t = await c.match('/share-text'); const txt = t ? await t.text() : '';
      for (const k of await c.keys()) await c.delete(k); history.replaceState({}, '', '/send');
      if (got.length) { await add(got); toast(_('Added {n} shared item(s)', { n: got.length })); } else if (txt) { st.mode = 'text'; st.text = txt; pick(); $('#tx').value = txt; draw(); } } catch (e) { console.warn(e); }
  }

  /* ---------------- step 2: create the session ---------------- */
  async function start() {
    const text = st.mode === 'text', pin = ($('#pin').value || '').trim();
    if (pin && !/^\d{4,8}$/.test(pin)) return toast(_('PIN must be 4–8 digits.'), 'err');
    if (!text && !st.files.length) return; $('#go').disabled = true; $('#go').textContent = _('Creating…'); st.desc = text ? '' : $('#desc').value; st.pin = pin; st.useE2E = !text && B.hasCrypto && $('#e2e') && $('#e2e').checked && !$('#e2erow').hidden && !st.to.length;
    try { if (st.useE2E) { const k = await B.e2e.gen(); st.key = k.key; st.keyB64 = k.b64; } } catch { st.useE2E = false; }
    try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch {}
    st.ws = openWS(onMsg, () => { st.online = true; setConn(); st.ws.send(st.sess ? { t: 'resume', sid: st.sess.sid, skey: st.sess.skey } : { t: 'create', name: devName(), desc: st.desc, visible: !store.get('priv', false), did,
      text: text ? st.text : '', pin, e2e: st.useE2E, stored: st.stored, duration: st.dur, to: st.to.map(id => { const p = B.paired.find(id); return p && { id, key: p.key }; }).filter(Boolean), files: text ? [] : st.files.map(x => ({ name: x.file.name, size: x.file.size, type: x.file.type, thumb: x.thumb })) }); }, () => { st.online = false; setConn(); });
    document.addEventListener('visibilitychange', onVis); B.busy = true;
  }
  const leaveGuard = e => { e.preventDefault(); e.returnValue = ''; };   // closing the tab mid-upload would leave the transfer incomplete
  const setConn = () => { const e = $('#cs'); if (e) e.innerHTML = st.online ? `<span class="badge ok">${_('Connected to server')}</span>` : `<span class="badge err">${_('Reconnecting…')}</span>`; };
  async function wake() { try { if (navigator.wakeLock && !st.wl) { st.wl = await navigator.wakeLock.request('screen'); st.wl.addEventListener('release', () => st.wl = null); } } catch {} }
  function onVis() { if (document.visibilityState === 'visible' && st.sess && !st.ended) { st.ws && st.ws.ensure(); verify(); wake(); } }
  function onMsg(m) {
    switch (m.t) {
      case 'created': st.sess = m; st.off = m.now - Date.now(); st.ids = m.ids; st.span = m.expires - m.now; st.stored = !!m.stored; st.codeEnabled = m.codeEnabled !== false; st.notified = m.notified || [];
        if (st.stored) B.mine.add({ sid: m.sid, token: m.token, skey: m.skey, code: m.code, codeEnabled: st.codeEnabled, stored: true, created: Date.now(), expires: m.expires, maxExp: m.maxExp, kind: st.mode, count: st.mode === 'text' ? 1 : st.files.length, size: st.mode === 'text' ? st.text.length : total(), key: st.keyB64, pin: !!st.pin, e2e: st.useE2E,
          summary: st.mode === 'text' ? '' : st.files[0].file.name + (st.files.length > 1 ? ' +' + (st.files.length - 1) : ''), files: st.mode === 'text' ? [] : st.files.map((x, i) => ({ id: m.ids[i], name: x.file.name, size: x.file.size })) });
        addHist({ dir: 'sent', count: st.mode === 'text' ? 1 : st.files.length, size: st.mode === 'text' ? st.text.length : total(), kind: st.mode }); session(); if (st.stored) startUploads(); break;
      case 'resumed': st.off = m.now - Date.now(); st.sess.expires = m.expires; if (m.stats) { st.stats = m.stats; drawStats(); } m.recips.forEach(r => st.recips.set(r.rid, { ...(st.recips.get(r.rid) || {}), ...r, status: r.status === 'approved' ? 'connected' : r.status })); drawR(); break;
      case 'extended': { const dl = m.expires - st.sess.expires; st.off = m.now - Date.now(); st.sess.expires = m.expires; st.ext++; st.span += dl; if (st.stored) B.mine.update(st.sess.sid, { expires: m.expires }); toast(dl >= 86400000 ? _('Extended by 1 day') : _('Session extended by 5 minutes')); break; }
      case 'stats': st.stats = m; drawStats(); break;
      case 'error': toast(_(m.msg), 'err'); const g = $('#go'); if (g) { g.disabled = false; g.textContent = _('Start transfer'); } break;
      case 'joined': { const r = { ...m, status: m.auto ? 'connected' : 'pending' }; st.recips.set(m.rid, r); if (m.auto) { drawR(); drawStats(); break; } notify(_('Device connecting'), m.name); B.fx.vibrate([150, 80, 150]); B.fx.beep('join');
        if (st.auto || (store.get('auto', false) && trusted.has(m.did))) approve(m.rid, false); drawR(); break; }
      case 'left': { const r = st.recips.get(m.rid); if (r) { r.status = 'left'; drawR(); } break; }
      case 'sig': onSig(m.rid, m.d); break;
      case 'upload': if (!st.stored) upload(m.fid); break;
      case 'dl': notify(_('File downloaded'), (st.recips.get(m.rid)?.name || _('Device')) + ' · ' + m.name); break;
      case 'prog': { const r = st.recips.get(m.rid); if (!r) break; r.prog = m; if (m.failed) r.failed = true;
        if (m.done && m.fdone === m.ftotal) { r.finished = true; r.sum = { bytes: m.bytes, secs: m.secs, files: m.ftotal }; st.delivered++; if (m.mode !== 'server') { notify(_('Download complete'), r.name); B.fx.beep('done'); B.fx.vibrate(120); B.fx.confetti(); } }
        (m.done || m.failed) ? drawR() : drawSoon(); break; }
      case 'expired': end(m.reason === 'cancelled' ? 'cancelled' : m.reason === 'lost' ? 'lost' : 'expired'); break;
    }
  }
  function approve(rid, trust) { const r = st.recips.get(rid); if (!r) return; st.ws.send({ t: 'approve', rid }); r.status = 'connected'; if (trust) trusted.add(r.did, r.name); drawR();
    if (st.mode === 'text') setTimeout(() => { r.finished = true; r.sum = { text: true }; B.fx.beep('done'); B.fx.confetti(); drawR(); }, 400); }

  /* ---------------- peer-to-peer serving ---------------- */
  function pcFor(rid, fresh) {
    if (fresh) { st.pcs.get(rid)?.close(); st.pcs.delete(rid); }
    let pc = st.pcs.get(rid); if (pc) return pc;
    pc = new RTCPeerConnection({ iceServers: S.cfg.ice }); st.pcs.set(rid, pc);
    pc.onicecandidate = e => e.candidate && st.ws.send({ t: 'sig', rid, d: { c: e.candidate } });
    pc.ondatachannel = e => { const dc = e.channel; dc.binaryType = 'arraybuffer'; dc.onmessage = ev => { try { const m = JSON.parse(ev.data); if (m.get) serve(dc, pc, m.get, m.off || 0); } catch {} }; };
    return pc;
  }
  async function onSig(rid, d) {
    if (!window.RTCPeerConnection) return; const pc = pcFor(rid, !!d.o);
    try { if (d.o) { await pc.setRemoteDescription(d.o); await pc.setLocalDescription(await pc.createAnswer()); st.ws.send({ t: 'sig', rid, d: { a: pc.localDescription } }); } else if (d.c) await pc.addIceCandidate(d.c); } catch (e) { console.warn(e); }
  }
  async function serve(dc, pc, fid, off) {
    const tx = d => { try { if (dc.readyState === 'open') { dc.send(d); return true; } } catch {} return false; };   // the channel can close at any moment (e.g. receiver reconnecting)
    const f = st.files[st.ids.indexOf(fid)]?.file; if (!f) return tx(JSON.stringify({ err: fid }));
    const CH = Math.min(262144, (pc.sctp && pc.sctp.maxMessageSize) || 65536), HI = 8 << 20; dc.bufferedAmountLowThreshold = 2 << 20; if (!tx(JSON.stringify({ h: fid, size: f.size }))) return;
    for (let o = off; o < f.size; o += CH) {                      // backpressure: never queue more than ~8 MB
      if (dc.readyState !== 'open') return;
      if (dc.bufferedAmount > HI) await new Promise(r => { const d = () => { dc.removeEventListener('bufferedamountlow', d); dc.removeEventListener('close', d); r(); }; dc.addEventListener('bufferedamountlow', d); dc.addEventListener('close', d); });
      let buf; try { buf = await f.slice(o, Math.min(o + CH, f.size)).arrayBuffer(); } catch { return; }
      if (!tx(buf)) return;
    }
    tx(JSON.stringify({ e: fid }));
  }
  /* ---------------- server relay (only when a direct connection is impossible) ---------------- */
  async function upload(fid) {
    const idx = st.ids.indexOf(fid), f = st.files[idx]?.file; if (!f || !st.sess) return;
    try {
      if (!st.useE2E) { const r = await fetch(`/api/s/${st.sess.token}/up/${fid}`, { method: 'PUT', headers: { 'x-sender-key': st.sess.skey }, body: f }); if (!r.ok && r.status !== 409) throw new Error(r.status); return; }
      let i = 0, parts = [], n = 0;                                // encrypted: [4-byte length][AES-GCM ciphertext] frames, uploaded in sequential parts
      const flush = async last => { const r = await fetch(`/api/s/${st.sess.token}/part/${fid}?i=${i++}&last=${last ? 1 : 0}`, { method: 'PUT', headers: { 'x-sender-key': st.sess.skey }, body: new Blob(parts) }); parts = []; n = 0; if (!r.ok) throw new Error(r.status); };
      for (let o = 0, c = 0; o < f.size || c === 0; o += B.e2e.CH, c++) {
        const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: B.e2e.iv(idx, c) }, st.key, await f.slice(o, o + B.e2e.CH).arrayBuffer())), len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, ct.length);
        parts.push(len, ct); n += 4 + ct.length; if (n >= 4 << 20) await flush(false);
      }
      await flush(true);
    } catch (e) { if (!st.ended) toast(_('Relay upload failed for {n}', { n: f.name }), 'err'); }
  }

  /* ---------------- step 3: session screen ---------------- */
  function session() {
    window.scrollTo(0, 0);                                         // the previous screen may have been scrolled (user pressed Start at the bottom)
    const link = linkFor(st.sess.token, st.keyB64), code = st.sess.code, qr = '/api/qr.png?u=' + encodeURIComponent(link), text = st.mode === 'text';
    app().innerHTML = `<div class="page-t"><h1>${st.stored ? _('Saved on the server') : _('Ready to receive')}</h1><p>${st.stored ? _('Share the link or QR. You can close this page after the upload finishes — the transfer stays valid until {d}.', { d: '<b>' + fmtDate(st.sess.expires) + '</b>' }) : _('Share any one of these with the other device. Keep this tab open.')} <span id="cs"></span></p>${st.notified.length ? `<div class="muted sm" style="margin-top:6px">${ic('phone')} ${st.notified.map(n => `<b>${esc(n.name)}</b> ${n.online ? _('was notified') : _('will be notified when it connects')}`).join(' · ')}</div>` : ''}</div>
    <div id="pend"></div>
    <div class="card"><div class="sess"><img class="qr" src="${qr}" alt="${esc(_('QR code for transfer'))}"><div>
      ${st.codeEnabled ? `<div class="muted sm">${_('6-digit code')}${st.pin ? ' · ' + ic('lock') + ' ' + _('PIN required') : ''}${st.useE2E ? ' · ' + _('end-to-end encrypted relay') : ''}</div><div class="code">${code.split('').map((d, i) => `<span style="--i:${i}">${d}</span>`).join('')}</div>` : `<div class="note sm" style="margin-bottom:10px">${ic('lock')} ${_('The 6-digit code is off for this transfer. Use the link or QR (or set a PIN to enable the code).')}${st.pin ? ' · ' + _('PIN required') : ''}${st.useE2E ? ' · ' + _('end-to-end encrypted relay') : ''}</div>`}
      <div class="row gap wrapf" style="justify-content:inherit">${st.codeEnabled ? `<button class="btn sm" id="cc">${ic('copy')} ${_('Copy code')}</button>` : ''}<button class="btn sm" id="cl">${ic('link')} ${_('Copy link')}</button><a class="btn sm" href="${qr}" download="beam-qr.png">${ic('download')} ${_('Download QR')}</a></div>
      <input class="field" readonly value="${esc(link)}" id="lk" style="margin-top:12px">
      <div class="row between gap wrapf" style="margin-top:18px"><div class="row gap">${B.ring('rg1')}<div><div class="muted sm">${_('Expires in')}</div><button class="btn sm" id="ex" style="margin-top:6px">${ic('plus')} ${st.stored ? _('+1 day') : _('+5 min')}</button></div></div><button class="btn danger" id="cx">${ic('x')} ${_('Cancel transfer')}</button></div>
      ${st.stored ? `<div class="muted sm" style="margin-top:12px">${ic('clock')} ${_('Valid until {d}', { d: '<b>' + fmtDate(st.sess.expires) + '</b>' })}</div>` : `<label class="row gap sm" style="margin-top:12px"><input type="checkbox" class="chk" id="aa"> ${_('Auto-approve devices that join this session')}</label>`}</div></div></div>
    ${st.stored && st.mode !== 'text' ? '<div class="card" id="upl" style="margin-top:16px"></div>' : ''}
    <div class="card" style="margin-top:16px"><div class="row between"><h3 style="margin:0">${st.stored ? _('Downloads') : _('Recipients')}</h3><span class="muted sm">${text ? _('text message') : B.n(st.files.length, 'file', 'files') + ' · ' + fmtB(total())}</span></div><div id="stats"></div><div id="rc"></div></div>
    <p class="muted sm" style="margin-top:14px">${st.stored ? _('Files are kept on the server until the date above, then deleted automatically (or right away if you cancel). You can manage this transfer any time under “My transfers”.') : text ? _('The text is held in server memory only until the session ends.') : _('Direct transfers stream from this page, so keep it open. If a direct connection isn’t possible, files are relayed through a temporary server copy that is deleted when the session ends. The server ends the session at 5:00 even if you close this tab.')}</p>`;
    $('#lk').onfocus = e => e.target.select(); $('#cc') && ($('#cc').onclick = () => copy(code, _('Code copied'))); $('#cl').onclick = () => copy(link, _('Link copied'));
    $('#cx').onclick = () => { if (st.armed) { st.ws.send({ t: 'cancel' }); return; }          // two taps needed: avoids cancelling by accident
      st.armed = true; $('#cx').textContent = _('Tap again to cancel'); setTimeout(() => { st.armed = false; const b = $('#cx'); if (b) b.innerHTML = ic('x') + ' ' + _('Cancel transfer'); }, 3000); };
    $('#ex').onclick = () => st.ws.send({ t: 'extend', ms: st.stored ? 86400000 : 300000 });
    if ($('#aa')) $('#aa').onchange = e => { st.auto = e.target.checked; if (st.auto) st.recips.forEach(r => r.status === 'pending' && approve(r.rid, false)); };
    const T = () => { const left = (st.sess.expires - Date.now() - st.off) / 1000; B.setRing('rg1', left * 1000 / st.span, fmtDur(left)); if (left <= -2) verify(); };
    st.tick = setInterval(T, 1000); T(); st.sync = setInterval(verify, 20000); setConn(); wake(); drawR(); drawStats();
  }
  /* ---------- stored transfers: upload everything now (progress), then the sender may leave ---------- */
  let upT = 0; const upSoon = () => { if (!upT) upT = setTimeout(() => { upT = 0; drawUp(); }, 250); };
  async function startUploads() {
    st.up = st.files.map(() => ({ sent: 0, state: 'wait' })); drawUp(); if (!st.files.length) return; window.addEventListener('beforeunload', leaveGuard);
    for (let i = 0; i < st.files.length && !st.ended; i++) { const f = st.files[i].file; st.up[i].state = 'up'; drawUp();
      for (let k = 0; k < 3 && !st.ended; k++) { try { st.cur = B.uploadStored(st.sess, st.ids[i], i, f, st.useE2E ? st.key : null, n => { st.up[i].sent = n; upSoon(); }); await st.cur.promise; st.up[i].state = 'done'; st.up[i].sent = f.size; break; }
        catch (e) { if (st.ended) return; st.up[i].state = k === 2 ? 'fail' : 'retry'; drawUp(); await new Promise(r => setTimeout(r, 1500 * (k + 1))); } }
      drawUp(); }
    window.removeEventListener('beforeunload', leaveGuard); B.busy = false; if (st.up.every(u => u.state === 'done')) { toast(_('Everything is uploaded — you can close this page.')); B.fx.beep('done'); B.fx.vibrate(120); B.mine.update(st.sess.sid, { uploaded: true }); } drawUp();
  }
  function drawUp() {
    const box = $('#upl'); if (!box) return; const tot = total() || 1, sent = st.up.reduce((a, u) => a + u.sent, 0), done = st.up.length && st.up.every(u => u.state === 'done'), failed = st.up.some(u => u.state === 'fail');
    box.innerHTML = `<div class="row between wrapf gap"><h3 style="margin:0">${done ? ic('check') + ' ' + _('Upload complete') : _('Uploading to the server')}</h3><span class="muted sm">${fmtB(sent)} / ${fmtB(total())}</span></div>
      <div class="bar" style="margin:10px 0"><i style="transform:scaleX(${Math.min(1, sent / tot)})" class="${done ? 'done' : ''}"></i></div>
      ${st.up.map((u, i) => `<div class="urow"><span class="fn">${esc(st.files[i].file.name)}</span><span class="muted sm">${u.state === 'done' ? '✓' : u.state === 'fail' ? '✕' : u.state === 'retry' ? _('retrying…') : u.state === 'wait' ? _('waiting') : Math.round(u.sent / Math.max(1, st.files[i].file.size) * 100) + '%'}</span></div>`).join('')}
      ${!done && !failed ? `<p class="muted sm" style="margin:10px 0 0">${_('Keep this page open until the upload finishes.')}</p>` : ''}${failed ? `<p class="err-t" style="text-align:left">${_('Some files could not be uploaded. Open “My transfers” to continue the upload.')}</p>` : ''}`;
  }
  function drawStats() {
    const box = $('#stats'); if (!box || !st.stored) return; const x = st.stats || { people: 0, files: 0, log: [] }, conn = [...st.recips.values()].filter(r => r.status === 'connected').length;
    box.innerHTML = `<div class="sumcard" style="margin:6px 0 10px"><div><b>${x.people}</b><span>${_('people downloaded')}</span></div><div><b>${x.files}</b><span>${_('file downloads')}</span></div><div><b>${conn}</b><span>${_('connected now')}</span></div></div>
      ${x.log.length ? `<div class="dlog">${x.log.slice(0, 8).map(l => `<div class="hist"><span>${ic('download')} <b>${esc(l.name)}</b> <span class="muted sm">· ${esc(l.device)}</span></span><span class="muted sm">${fmtDate(l.at)}</span></div>`).join('')}</div>` : `<div class="muted sm" style="margin:6px 0">${_('No one has downloaded yet.')}</div>`}`;
  }
  // The server is the only authority on expiry: confirm with it, and re-sync our clock from it.
  async function verify() {
    if (st.ended || st.verifying || !st.sess) return; st.verifying = true;
    try { const r = await fetch('/api/t/' + st.sess.token);
      if (r.ok) { const j = await r.json(); st.off = j.now - Date.now(); st.sess.expires = j.expires; }
      else if (r.status === 410 || r.status === 404) end(r.status === 404 ? 'lost' : ((await r.json().catch(() => ({}))).reason === 'cancelled' ? 'cancelled' : 'expired')); }
    catch {} st.verifying = false;
  }
  let drawT = 0; const drawSoon = () => { if (!drawT) drawT = setTimeout(() => { drawT = 0; drawR(); }, 300); };   // progress updates arrive often: redraw at most ~3x/s
  function drawR() {
    const box = $('#rc'); if (!box) return; const rs = [...st.recips.values()], text = st.mode === 'text';
    const pend = $('#pend');
    if (pend) { pend.innerHTML = rs.filter(r => r.status === 'pending').map(r => `<div class="pendc"><div class="grow"><b>${esc(r.name)}</b> <span class="muted sm">(${esc(r.device)})</span><div class="sm">${_('wants to receive your files')}</div></div><button class="btn pri" data-a="${r.rid}">${_('Approve')}</button><button class="btn sm" data-t="${r.rid}">${_('Approve & trust')}</button><button class="btn danger sm" data-d="${r.rid}">${_('Deny')}</button></div>`).join('');
      $$('[data-a]', pend).forEach(b => b.onclick = () => approve(b.dataset.a, false)); $$('[data-t]', pend).forEach(b => b.onclick = () => approve(b.dataset.t, true));
      $$('[data-d]', pend).forEach(b => b.onclick = () => { st.ws.send({ t: 'deny', rid: b.dataset.d }); st.recips.delete(b.dataset.d); drawR(); }); }
    box.innerHTML = rs.length ? rs.map(r => { const p = r.prog, mode = p?.mode || 'connecting', pct = p ? p.pct : 0;
      const stat = r.status === 'pending' ? `<span class="badge">${_('Waiting for approval')}</span>` : r.status === 'left' ? `<span class="badge err">${_('Disconnected')}</span>` : r.failed ? `<span class="badge err">${_('Failed')}</span>` : r.finished ? `<span class="badge ok">${_('Completed')}</span>` : p && !p.done ? `<span class="badge ok">${_('Downloading')}</span>` : `<span class="badge ok">${_('Connected')}</span>`;
      const sum = r.sum && !r.sum.text ? `<div class="sumcard"><div><b>${B.n(r.sum.files, 'file', 'files')}</b><span>${_('delivered')}</span></div><div><b>${fmtB(r.sum.bytes || 0)}</b><span>${_('size')}</span></div><div><b>${(r.sum.secs || 0).toFixed(1)} s</b><span>${_('time')}</span></div><div><b>${r.sum.secs > 0 ? (r.sum.bytes / r.sum.secs / 1048576).toFixed(1) : '–'} MB/s</b><span>${_('average speed')}</span></div></div>` : r.sum?.text ? `<div class="muted sm" style="margin-top:8px">${_('Text delivered')}</div>` : '';
      return `<div class="rrow"><div class="row between gap wrapf"><div class="row gap">${r.finished ? B.okMark().replace('okmark', 'okmark" style="width:36px;height:36px') : ic(devIcon(r.device), 'lg')}<div><b>${esc(r.name)}</b><div class="muted sm">${esc(r.device)}</div></div></div><div class="row gap wrapf">${stat}${p && !text ? badge(mode) : ''}</div></div>
        ${p && !p.done && !r.finished ? `<div class="bar" style="margin:12px 0 6px"><i style="transform:scaleX(${pct / 100})"></i></div><div class="muted sm">${esc(p.name)} · ${pct.toFixed(0)}% · ${(p.speed / 1048576).toFixed(1)} MB/s · ${p.fdone}/${p.ftotal}</div>` : sum}
        <div class="row gap" style="margin-top:12px">${r.status === 'pending' ? `<button class="btn pri sm" data-a="${r.rid}">${_('Approve')}</button><button class="btn sm" data-t="${r.rid}">${_('Approve & trust')}</button><button class="btn sm danger" data-d="${r.rid}">${_('Deny')}</button>` : r.status !== 'left' ? `<button class="btn sm danger" data-k="${r.rid}">${_('Disconnect')}</button>` : ''}</div></div>`; }).join('')
      : `<div class="radar" aria-hidden="true"><i></i><i></i><i></i><b>${ic('wifi', 'lg')}</b></div><div class="empty" style="margin-top:12px">${st.stored ? _('No one has opened the link yet. Anyone who does will appear here.') : _('Waiting for devices… They’ll appear here the moment they open your link or enter your code.')}</div>`;
    $$('[data-a]', box).forEach(b => b.onclick = () => approve(b.dataset.a, false)); $$('[data-t]', box).forEach(b => b.onclick = () => approve(b.dataset.t, true));
    $$('[data-d]', box).forEach(b => b.onclick = () => { st.ws.send({ t: 'deny', rid: b.dataset.d }); st.recips.delete(b.dataset.d); drawR(); });
    $$('[data-k]', box).forEach(b => b.onclick = () => { st.ws.send({ t: 'kick', rid: b.dataset.k }); st.recips.delete(b.dataset.k); st.pcs.get(b.dataset.k)?.close(); drawR(); });
    if (st.stored) drawStats();
  }
  function cleanup() { try { st.cur && st.cur.abort(); } catch {} st.offPresence && st.offPresence(); window.removeEventListener('beforeunload', leaveGuard); clearInterval(st.tick); clearInterval(st.sync); document.removeEventListener('visibilitychange', onVis); try { st.wl && st.wl.release(); } catch {} st.ws && st.ws.close(); st.pcs.forEach(p => p.close()); B.busy = false; }
  function end(why) {
    if (st.ended) return; st.ended = true; cleanup(); window.scrollTo(0, 0);
    app().innerHTML = `<div class="card center view-in" style="margin-top:60px;padding:48px 24px"><div class="big-ic">${ic(why === 'expired' ? 'clock' : why === 'lost' ? 'alert' : 'x', 'xl')}</div><h2 style="margin:0 0 6px">${why === 'cancelled' ? _('Transfer cancelled') : why === 'lost' ? _('Transfer lost') : _('Transfer expired')}</h2><p class="muted">${why === 'lost' ? _('The server no longer knows this transfer — it was probably restarted. Start a new one.') : _('The code, QR code and link no longer work, and any temporary files were deleted.')}</p>${st.delivered ? `<p>${B.n(st.delivered, 'recipient', 'recipients')} ${_('received everything')} ✓</p>` : ''}<a class="btn pri" href="/send" data-link>${_('Send more')}</a></div>`;
  }
  pick(); intake();
  return cleanup;
};
})();
