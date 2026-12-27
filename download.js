(() => {
'use strict';
const B = window.Beam, _ = B._, { $, $$, esc, ic, fmtB, fmtT, fmtDur, fmtDate, store, did, devName, badge, S, addHist, toast, copy, openWS, fcard } = B;
const app = () => $('#app');

/* ---------- honest status screens ---------- */
const statusView = (icon, title, text, retry) => { app().innerHTML = `<div class="card center view-in" style="margin-top:60px;padding:48px 24px"><div class="big-ic">${ic(icon, 'xl')}</div><h2 style="margin:0 0 6px">${title}</h2><p class="muted" style="max-width:520px;margin:0 auto 18px">${text}</p><div class="row gap wrapf" style="justify-content:center">${retry ? `<button class="btn pri" id="retry">${_('Try again')}</button>` : ''}<a class="btn ${retry ? '' : 'pri'}" href="/receive" data-link>${_('Enter a code')}</a><a class="btn" href="/" data-link>${_('Home')}</a></div></div>`; $('#retry') && ($('#retry').onclick = () => B.route()); };
const expiredView = reason => reason === 'cancelled' ? statusView('x', _('The sender cancelled this transfer'), _('Ask them to start a new one.'))
  : statusView('clock', _('This transfer has expired'), _('Transfers last 5 minutes and then disappear. Ask the sender to create a new one.'));
const notFoundView = () => statusView('alert', _('Transfer not found'), _('This link or code doesn’t match an active transfer on <b>this server</b>. Check that you’re using the same address as the sender, that the link wasn’t cut off when pasted, and that the Beam server wasn’t restarted (restarting ends all transfers).'));
B.statusView = statusView;

B.viewDownload = function viewDownload(token) {
  const st = { ws: null, files: [], sel: new Set(), key: null, rid: null, exp: 0, off: 0, pc: null, dc: null, p2p: 'idle', stored: false, waits: new Map(), busy: false, ended: false, peer: '', text: '', e2e: false, ck: null, blobs: new Map(), pin: '', mode: 'direct' };
  const BLOB_MAX = (B.isMobile ? 150 : 400) * 1048576, PREVIEW_MAX = 50 * 1048576;
  const saved = (() => { try { return JSON.parse(sessionStorage.getItem('rj:' + token)); } catch { return null; } })();
  const mode = () => st.p2p === 'stored' ? 'server' : st.p2p === 'open' ? st.mode || 'direct' : st.p2p === 'failed' ? 'server' : 'connecting';
  const canShare = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
  B.busy = false;
  app().innerHTML = `<div class="page-t"><div class="skel" style="height:44px;width:60%"></div></div><div class="skel"></div><div class="skel" style="margin-top:10px"></div>`;

  /* ---------- 1. is the transfer alive? ---------- */
  fetch('/api/t/' + token).then(async r => {
    if (r.ok) { const info = await r.json(); st.exp = info.expires; st.off = info.now - Date.now(); st.peer = info.device; st.e2e = !!info.e2e; st.stored = !!info.stored;
      const m = location.hash.match(/#k=([A-Za-z0-9_-]{20,64})/); if (m && st.e2e && B.hasCrypto) { try { st.ck = await B.e2e.imp(m[1]); } catch {} }
      return info.pin && !saved ? pinView() : connect(); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 410) return expiredView(j.reason); if (r.status === 404) return notFoundView();
    statusView('alert', _('The server had a problem'), _('It returned error {s}. Try again in a moment.', { s: r.status }), true);
  }).catch(e => { console.error(e); statusView('alert', _('Can’t reach the Beam server'), _('Check your connection and that the address matches the sender’s.') + ' (' + esc(e.message || e) + ')', true); });

  function pinView(err) {
    app().innerHTML = `<div class="card center view-in" style="margin:60px auto 0;max-width:420px;padding:36px 24px"><div class="big-ic">${ic('lock', 'xl')}</div><h2 style="margin:0 0 6px">${_('Enter PIN')}</h2><p class="muted">${_('{d} protects this transfer with a PIN.', { d: '<b>' + esc(st.peer) + '</b>' })}</p>
      <input id="pinin" class="field pin" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" autofocus><div class="err-t" id="pe">${err || ''}</div><button class="btn pri block" id="pgo">${_('Continue')}</button></div>`;
    const go = () => { const v = $('#pinin').value.replace(/\D/g, ''); if (v.length < 4) { $('#pe').textContent = _('PIN must be 4–8 digits.'); return; } st.pin = v; $('#pgo').disabled = true; st.ws ? sendJoin() : connect(); };
    $('#pgo').onclick = go; $('#pinin').onkeydown = e => { if (e.key === 'Enter') go(); }; $('#pinin').focus();
  }
  const sendJoin = () => { let pid = null; try { pid = sessionStorage.getItem('offer:' + token); } catch {} const pr = pid && B.paired.find(pid); st.ws.send({ t: 'join', token, name: devName(), did, resume: saved, pin: st.pin, pair: pr ? { id: pr.id, key: pr.key } : undefined }); };
  function connect() {
    st.ws = openWS(onMsg, sendJoin, () => {});
    st.tick = setInterval(() => { const e = $('#cd'); const t = fmtDur((st.exp - Date.now() - st.off) / 1000); if (e && e.textContent !== t) e.textContent = t; }, 1000);
    document.addEventListener('visibilitychange', onVis);
  }
  function onVis() { if (document.visibilityState === 'visible' && !st.ended) st.ws && st.ws.ensure(); }
  function onMsg(m) {
    switch (m.t) {
      case 'gone': case 'expired': end(false, m.t === 'gone' && m.reason === 'unknown' ? 'unknown' : m.reason); break;
      case 'pin-wrong': pinView(_('Wrong PIN. Try again.')); break;
      case 'pin-locked': statusView('lock', _('Too many PIN attempts'), _('Wait a few minutes, or ask the sender for a new transfer.')); st.ws.close(); break;
      case 'pending': st.exp = m.expires; st.off = m.now - Date.now(); st.peer = m.device; B.busy = true;
        app().innerHTML = `<div class="card center view-in" style="margin-top:60px;padding:44px 24px"><div class="radar" aria-hidden="true"><i></i><i></i><i></i><b>${ic('lock', 'lg')}</b></div><h2 style="margin:14px 0 6px">${_('Waiting for approval')}</h2><p class="muted">${_('Ask {d} to tap Approve. The session ends in {t}.', { d: '<b>' + esc(m.device) + '</b>', t: '<b id="cd">' + fmtDur((st.exp - Date.now() - st.off) / 1000) + '</b>' })}</p></div>`; break;
      case 'approved': st.key = m.key; st.rid = m.rid; st.files = m.files; st.peer = m.device; st.desc = m.desc; st.text = m.text || ''; st.e2e = !!m.e2e; st.stored = !!m.stored; if (st.stored) st.p2p = 'stored'; st.exp = m.expires; st.off = m.now - Date.now();
        try { sessionStorage.setItem('rj:' + token, JSON.stringify({ rid: m.rid, key: m.key })); } catch {}
        if (!st.sel.size) st.files.forEach(f => (!st.stored || f.ready) && st.sel.add(f.id));
        if (!$('#fl') && !$('#txt')) { page(); if (st.text) { addHist({ dir: 'received', count: 1, size: st.text.length, peer: st.peer, kind: 'text' }); B.fx.beep('done'); } }
        if (st.files.length && !st.stored && st.p2p !== 'open' && !st.busy) startP2P(); break;
      case 'extended': st.exp = m.expires; st.off = m.now - Date.now(); toast(_('Session extended by 5 minutes')); break;
      case 'denied': statusView('x', _('Request declined'), _('The sender didn’t approve this device.')); st.ws.close(); break;
      case 'kicked': toast(_('The sender disconnected this device'), 'err'); end(true); break;
      case 'sig': (async () => { try { if (m.d.a) await st.pc.setRemoteDescription(m.d.a); else if (m.d.c) await st.pc.addIceCandidate(m.d.c); } catch {} })(); break;
      case 'ready': { const w = st.waits.get(m.fid); if (w) { st.waits.delete(m.fid); w.res(); } const rf = st.files.find(x => x.id === m.fid); if (rf && st.stored && !rf.ready) { rf.ready = true; st.sel.add(rf.id); refreshRow(rf); sync(); } break; }
      case 'unavailable': { const w = st.waits.get(m.fid); if (w) { st.waits.delete(m.fid); w.rej(new Error(_('The sender is offline and this file isn’t available through the server.'))); } break; }
      case 'sender-offline': toast(_('Sender went offline. Direct transfers can’t continue.'), 'err'); break;
      case 'error': toast(_(m.msg), 'err'); break;
    }
  }
  function end(kicked, reason) { if (st.ended) return; st.ended = true; clearInterval(st.tick); B.busy = false; st.ws && st.ws.close(); st.pc && st.pc.close();
    if (kicked) statusView('x', _('Disconnected'), _('The sender removed this device.')); else if (reason === 'unknown') notFoundView(); else expiredView(reason); }

  /* ---------- 2. WebRTC (smart transfer: direct first, server relay as fallback) ---------- */
  async function pathType(pc) {
    try { const stats = await pc.getStats(); let pair; stats.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = stats.get(r.selectedCandidatePairId); });
      if (!pair) stats.forEach(r => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; });
      if (!pair) return 'direct'; const l = stats.get(pair.localCandidateId)?.candidateType, r = stats.get(pair.remoteCandidateId)?.candidateType;
      if (l === 'relay' || r === 'relay') return 'relay'; return l === 'host' && r === 'host' ? 'local' : 'direct'; } catch { return 'direct'; }
  }
  function startP2P() {
    return new Promise(async resolve => {
      st.pc && st.pc.close(); let settled = false; const fin = ok => { if (!settled) { settled = true; resolve(ok); } };
      if (!window.RTCPeerConnection) { st.p2p = 'failed'; head(); return fin(false); }
      st.p2p = 'connecting'; head();
      const pc = st.pc = new RTCPeerConnection({ iceServers: S.cfg.ice }), dc = st.dc = pc.createDataChannel('f'); dc.binaryType = 'arraybuffer';
      pc.onicecandidate = e => e.candidate && st.ws.send({ t: 'sig', d: { c: e.candidate } });
      dc.onopen = async () => { st.p2p = 'open'; st.mode = await pathType(pc); head(); fin(true); };
      dc.onclose = () => { if (st.dc === dc && st.p2p === 'open') { st.p2p = 'failed'; head(); } fin(false); };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && st.p2p !== 'open') { st.p2p = 'failed'; head(); fin(false); } };
      try { await pc.setLocalDescription(await pc.createOffer()); st.ws.send({ t: 'sig', d: { o: pc.localDescription } }); } catch { st.p2p = 'failed'; head(); return fin(false); }
      setTimeout(() => { if (st.p2p === 'connecting' && st.pc === pc) { st.p2p = 'failed'; head(); fin(false); } }, 10000);   // can't connect directly -> server relay
    });
  }
  if (store.get('beamTest')) window.__beamDropP2P = () => st.dc && st.dc.close();   // test hook (only when localStorage.beamTest is set)

  /* ---------- 3. UI ---------- */
  const selSize = () => st.files.filter(f => st.sel.has(f.id)).reduce((a, f) => a + f.size, 0);
  const previewable = f => (!st.stored || f.ready) && f.size <= PREVIEW_MAX && (/^(image|video|audio)\//.test(f.type) || f.type === 'application/pdf');
  const urlIn = t => { const m = (t || '').match(/https?:\/\/[^\s<>"']+/); if (!m) return ''; try { const u = new URL(m[0]); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
  const rowBtns0 = f => `${previewable(f) ? `<button class="icon-btn" data-pv="${f.id}" aria-label="${esc(_('Preview'))}" title="${esc(_('Preview'))}">${ic('eye')}</button>` : ''}${canShare && /^(image|video)\//.test(f.type) && f.size <= BLOB_MAX ? `<button class="icon-btn" data-sh="${f.id}" aria-label="${esc(_('Save to Photos'))}" title="${esc(_('Save to Photos'))}">${ic(st.blobs.has(f.id) ? 'share' : 'image')}</button>` : ''}<button class="icon-btn" data-one="${f.id}" aria-label="${esc(_('Download'))}" title="${esc(_('Download this file'))}">${ic('download')}</button><input type="checkbox" class="chk" data-s="${f.id}" ${st.sel.has(f.id) ? 'checked' : ''} aria-label="${esc(_('Select'))}">`;
  const rowBtns = f => st.stored && !f.ready ? `<span class="badge" title="${esc(_('The sender is still uploading this file'))}">${ic('loader', 'spin')} ${_('Uploading…')}</span>` : rowBtns0(f);
  function page() {
    window.scrollTo(0, 0);
    const tot = st.files.reduce((a, f) => a + f.size, 0), link = urlIn(st.text);
    app().innerHTML = `<div class="page-t"><div class="row between wrapf gap"><div><h1>${esc(st.peer)} <span class="muted" style="font-weight:500">${_('is sharing')}</span></h1><p>${st.files.length ? B.n(st.files.length, 'file', 'files') + ' · ' + fmtB(tot) : _('text message')}${st.desc ? ' · ' + esc(st.desc) : ''}</p></div><div class="center"><div class="muted sm">${_('Expires in')}</div><div class="timer" id="cd" style="font-size:28px">${fmtDur((st.exp - Date.now() - st.off) / 1000)}</div>${st.stored ? `<div class="muted sm">${_('until {d}', { d: fmtDate(st.exp) })}</div>` : ''}</div></div></div>
    ${st.text ? `<div class="card view-in" id="txt"><div class="row between gap wrapf"><b>${ic('text')} ${_('Message')}</b><div class="row gap"><button class="btn sm" id="tcp">${ic('copy')} ${_('Copy')}</button>${link ? `<a class="btn pri sm" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${ic('external')} ${_('Open link')}</a>` : ''}</div></div><div class="txtcard">${esc(st.text)}</div>${link ? `<div class="muted sm">${_('Only open links from people you trust.')}</div>` : ''}</div>` : ''}
    ${st.files.length ? `<div class="row between wrapf gap" style="margin:6px 0 8px"><span id="conn"></span><label class="row gap sm"><input type="checkbox" class="chk" id="all" checked> ${_('Select all')}</label></div>
    <div id="fl" class="flist">${st.files.map((f, i) => fcard(f, rowBtns(f), f.thumb, i).replace('class="fc"', `class="fc" data-row="${f.id}"`)).join('')}</div>
    <div class="card" style="position:sticky;bottom:12px"><div class="row between wrapf gap"><div><b id="ssz"></b><div class="muted sm" id="scn"></div></div><div class="row gap wrapf">
      <label class="row gap sm" id="zipw" hidden><input type="checkbox" class="chk" id="zip"> ${_('ZIP (via server)')}</label><button class="btn pri" id="dl">${ic('download')} ${_('Download selected')}</button></div></div>
      <div id="prog" hidden style="margin-top:14px"><div class="bar"><i id="pb"></i></div><div class="muted sm" id="pt" style="margin-top:6px"></div></div></div>
    <p class="muted sm" style="margin-top:12px">${_('Direct transfers are encrypted peer-to-peer. Multiple files download one at a time; choose ZIP for one bundle (it uses the server relay). Large files on phones may use the server relay automatically.')}</p>` : ''}`;
    if (st.text) $('#tcp').onclick = () => copy(st.text, _('Text copied'));
    if (!st.files.length) return;
    $('#all').onchange = e => { st.sel = new Set(e.target.checked ? st.files.map(f => f.id) : []); $$('[data-s]').forEach(c => c.checked = e.target.checked); sync(); };
    bindRows(); $('#dl').onclick = () => run([...st.sel]); head(); sync();
  }
  function bindRows(root) {
    $$('[data-s]', root).forEach(c => c.onchange = () => { c.checked ? st.sel.add(c.dataset.s) : st.sel.delete(c.dataset.s); $('#all').checked = st.sel.size === st.files.length; sync(); });
    $$('[data-one]', root).forEach(b => b.onclick = () => run([b.dataset.one])); $$('[data-pv]', root).forEach(b => b.onclick = () => openLB(b.dataset.pv)); $$('[data-sh]', root).forEach(b => b.onclick = () => shareFile(b.dataset.sh, b));
  }
  const refreshRow = f => { const row = $(`[data-row="${f.id}"]`); if (!row) return; const sp = $(':scope > .icon-btn, :scope > .chk', row); $$(':scope > .icon-btn, :scope > .chk', row).forEach(x => x.remove()); row.insertAdjacentHTML('beforeend', rowBtns(f)); bindRows(row); };
  const head = () => { const e = $('#conn'); if (e) e.innerHTML = badge(mode()) + (st.e2e ? ` <span class="badge ok" title="${esc(_('The relay stores only encrypted data; the key is in the link.'))}">${ic('lock')} ${_('E2E relay')}</span>` : '') + (st.stored ? ` <span class="muted sm">${_('Saved on the server by the sender — available even when their device is off.')}</span>` : st.p2p === 'failed' ? ` <span class="muted sm">${_('Direct connection wasn’t possible; using the secure server relay.')}</span>` : '') + (st.e2e && !st.ck && (st.p2p === 'failed' || st.stored) ? `<div class="note" style="margin-top:8px">${B.hasCrypto ? _('This transfer uses end-to-end encryption for the relay. Open the sender’s link or scan their QR code (it contains the key) to download.') : _('This transfer’s relay is end-to-end encrypted, but this page isn’t secure (HTTPS), so your browser can’t decrypt. Open the sender’s https:// link, or use a direct connection.')}</div>` : ''); };
  function sync() { if (!$('#ssz')) return; $('#ssz').textContent = fmtB(selSize()) + ' ' + _('selected'); $('#scn').textContent = _('{a} of {b} files', { a: st.sel.size, b: st.files.length }); $('#dl').disabled = !st.sel.size || st.busy; $('#zipw').hidden = st.sel.size < 2 || st.e2e; }

  /* ---------- 4. download engine ---------- */
  const need = fid => new Promise((res, rej) => { st.waits.set(fid, { res, rej }); st.ws.send({ t: 'need', fid }); setTimeout(() => { if (st.waits.has(fid)) { st.waits.delete(fid); rej(new Error(_('Timed out waiting for the sender'))); } }, 120000); });
  const trigger = url => { const a = document.createElement('a'); a.href = url; a.download = ''; document.body.append(a); a.click(); a.remove(); };
  const saveBlob = (b, n) => { const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  const cacheBlob = (f, b) => { if (b.size <= 200 * 1048576) { st.blobs.set(f.id, b); refreshRow(f); } };
  const relayUrl = f => `/api/s/${token}/f/${f.id}?k=${encodeURIComponent(st.key)}`;
  const idxOf = f => +f.id.slice(1);
  function p2pAttempt(f, onBytes, SS) {
    return new Promise((resolve, reject) => {
      const dc = st.dc; if (!dc || dc.readyState !== 'open') return reject(new Error('Connection lost'));
      let done = false; const cleanup = () => { dc.onmessage = null; dc.removeEventListener('close', onClose); }, fail = e => { if (done) return; done = true; cleanup(); reject(e); }, onClose = () => fail(new Error('Connection lost'));
      dc.addEventListener('close', onClose);
      dc.onmessage = ev => {
        if (typeof ev.data === 'string') { let m; try { m = JSON.parse(ev.data); } catch { return; }
          if (m.err) fail(new Error('File unavailable'));
          else if (m.e) SS.q.then(() => { if (SS.got !== f.size) throw new Error('Incomplete'); if (done) return; done = true; cleanup(); resolve(); }).catch(fail); }
        else { const b = ev.data, pos = SS.got; SS.got += b.byteLength; onBytes(b.byteLength); if (SS.w) SS.q = SS.q.then(() => SS.w.write({ type: 'write', position: pos, data: b })); else SS.chunks.push(b); }
      };
      dc.send(JSON.stringify({ get: f.id, off: SS.got }));     // off > 0 = resume after an interruption
    });
  }
  async function p2pGet(f, direct, onBytes) {
    const SS = { got: 0, chunks: [], w: null, q: Promise.resolve() };
    if (direct && window.showSaveFilePicker) { try { SS.w = await (await showSaveFilePicker({ suggestedName: f.name })).createWritable(); } catch (e) { if (e.name === 'AbortError') throw e; } }
    for (let attempt = 0; ; attempt++) {
      try { await p2pAttempt(f, onBytes, SS); break; }
      catch (e) { if (e.name === 'AbortError' || e.message !== 'Connection lost' || attempt >= 2) throw e;
        await SS.q.catch(() => {}); if (!await startP2P()) throw e; window.__beamResumed = (window.__beamResumed || 0) + 1; toast(_('Connection restored — resuming at {p}%', { p: Math.round(SS.got / f.size * 100) })); } }
    await SS.q; if (SS.w) { await SS.w.close(); return null; }
    return new Blob(SS.chunks, { type: f.type || 'application/octet-stream' });
  }
  async function relayBlob(f, onBytes) {
    await need(f.id); const r = await fetch(relayUrl(f)); if (!r.ok) throw new Error(_('Download failed ({s})', { s: r.status }));
    const rd = r.body.getReader(), out = []; let buf = new Uint8Array(0), c = 0;
    for (;;) { const { done, value } = await rd.read(); if (value) {
        if (!st.e2e) { out.push(value); onBytes && onBytes(value.length); } else {
          const nb = new Uint8Array(buf.length + value.length); nb.set(buf); nb.set(value, buf.length); buf = nb;
          while (buf.length >= 4) { const len = new DataView(buf.buffer, buf.byteOffset).getUint32(0); if (buf.length < 4 + len) break;
            const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: B.e2e.iv(idxOf(f), c++) }, st.ck, buf.slice(4, 4 + len)); out.push(new Uint8Array(pt)); onBytes && onBytes(pt.byteLength); buf = buf.slice(4 + len); } } }
      if (done) break; }
    return new Blob(out, { type: f.type || 'application/octet-stream' });
  }
  async function downloadFile(f, single, R) {
    const p2pOK = st.p2p === 'open' && st.dc && st.dc.readyState === 'open' && ((single && window.showSaveFilePicker) || f.size <= BLOB_MAX);
    if (p2pOK) { let mine = 0; try { const blob = await p2pGet(f, single, n => { R.done += n; mine += n; }); if (blob) { saveBlob(blob, f.name); cacheBlob(f, blob); } return; }
      catch (e) { if (e.name === 'AbortError') throw e; R.done -= mine; toast(_('Direct transfer interrupted — switching to server relay'), 'err'); st.p2p = 'failed'; head(); } }
    if (st.e2e) { if (!st.ck) throw new Error(B.hasCrypto ? _('This transfer is end-to-end encrypted. Open the sender’s link or scan their QR code to download via the relay.') : _('This transfer’s relay is end-to-end encrypted, but this page isn’t secure (HTTPS), so your browser can’t decrypt. Open the sender’s https:// link, or use a direct connection.'));
      if (f.size > BLOB_MAX) throw new Error(_('This file is too large for the encrypted relay on this device.'));
      R.cur = f.name + ' (' + _('decrypting') + ')'; const blob = await relayBlob(f, n => R.done += n); saveBlob(blob, f.name); cacheBlob(f, blob); return; }
    R.cur = f.name + ' (' + _('preparing via server…') + ')'; await need(f.id); trigger(relayUrl(f)); R.done += f.size; await new Promise(r => setTimeout(r, 600));
  }
  async function getBlob(f) {                                   // for previews / "Save to Photos": fetch into memory without saving
    if (st.blobs.has(f.id)) return st.blobs.get(f.id);
    if (st.busy) throw new Error(_('Please wait for the current download to finish.')); st.busy = true; sync();
    try { let blob; if (st.p2p === 'open' && st.dc.readyState === 'open') blob = await p2pGet(f, false, () => {}); else { if (st.e2e && !st.ck) throw new Error(_('This transfer is end-to-end encrypted. Open the sender’s link or scan their QR code to download via the relay.')); blob = await relayBlob(f, () => {}); }
      st.blobs.set(f.id, blob); refreshRow(f); return blob; } finally { st.busy = false; sync(); }
  }
  async function run(ids) {
    if (st.busy || !ids.length) return; st.busy = true; sync(); B.busy = true;
    const list = st.files.filter(f => ids.includes(f.id)), total = list.reduce((a, f) => a + f.size, 0), R = { done: 0, cur: '' }; let fdone = 0, speed = 0, lastB = 0, lastT = performance.now(), lastRep = 0; const t0 = performance.now();
    const useZip = list.length > 1 && !st.e2e && ($('#zip')?.checked || st.p2p !== 'open');
    $('#prog').hidden = false;
    const paint = () => { const now = performance.now(); if (now - lastT > 400) { speed = .6 * speed + .4 * ((R.done - lastB) / ((now - lastT) / 1000)); lastB = R.done; lastT = now; }
      const pct = total ? Math.min(100, R.done / total * 100) : 100, eta = speed > 1 ? (total - R.done) / speed : 0;
      $('#pb').style.transform = `scaleX(${pct / 100})`; $('#pb').dataset.p = pct.toFixed(1); $('#pt').textContent = `${R.cur ? R.cur + ' · ' : ''}${pct.toFixed(0)}% · ${fmtB(R.done)} / ${fmtB(total)} · ${(speed / 1048576).toFixed(1)} MB/s${eta ? ' · ' + _('~{t} left', { t: fmtT(eta) }) : ''} · ${fdone}/${list.length}`;
      if (now - lastRep > 700) { lastRep = now; st.ws.send({ t: 'prog', fid: 'x', name: R.cur, pct, speed, mode: mode(), fdone, ftotal: list.length, done: false }); } };
    const iv = setInterval(paint, 250);
    try {
      if (useZip) { R.cur = _('Preparing ZIP on server…'); for (const f of list) await need(f.id); R.cur = _('ZIP handed to your browser’s download manager'); trigger(`/api/s/${token}/zip?ids=${list.map(f => f.id).join(',')}&k=${encodeURIComponent(st.key)}`); R.done = total; fdone = list.length; }
      else for (const f of list) { R.cur = f.name; await downloadFile(f, list.length === 1, R); fdone++; paint(); }
      paint(); clearInterval(iv); const secs = (performance.now() - t0) / 1000;
      $('#pb').style.transform = 'scaleX(1)'; $('#pb').dataset.p = '100'; $('#pb').classList.add('done'); $('#pt').innerHTML = `<div class="center view-in">${B.okMark()}<div style="font-weight:700;margin-top:6px">${_('Transfer complete')}</div><div class="sumcard"><div><b>${B.n(list.length, 'file', 'files')}</b><span>${_('received')}</span></div><div><b>${fmtB(total)}</b><span>${_('size')}</span></div><div><b>${secs.toFixed(1)} s</b><span>${_('time')}</span></div><div><b>${(total / Math.max(secs, .1) / 1048576).toFixed(1)} MB/s</b><span>${_('average speed')}</span></div></div></div>`;
      st.ws.send({ t: 'prog', fid: 'x', name: 'Done', pct: 100, speed: 0, mode: mode(), fdone: list.length, ftotal: list.length, bytes: total, secs, done: true });
      addHist({ dir: 'received', count: list.length, size: total, peer: st.peer }); B.fx.beep('done'); B.fx.vibrate(120); B.fx.confetti();
    } catch (e) { clearInterval(iv); console.warn(e); $('#pt').textContent = e.name === 'AbortError' ? _('Cancelled') : _('Failed:') + ' ' + e.message; if (e.name !== 'AbortError') { toast(e.message, 'err'); st.ws.send({ t: 'prog', fid: 'x', name: R.cur, pct: 0, speed: 0, mode: mode(), fdone, ftotal: list.length, done: false, failed: true }); } }
    st.busy = false; B.busy = false; sync();
  }

  /* ---------- 5. preview gallery (images, video, audio, PDF) ---------- */
  function openLB(fid) {
    const list = st.files.filter(previewable); let i = list.findIndex(f => f.id === fid), url = '', closed = false; const el = document.createElement('div'); el.className = 'lb'; document.body.append(el);
    const close = () => { closed = true; el.remove(); url && URL.revokeObjectURL(url); document.removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') nav(1); else if (e.key === 'ArrowLeft') nav(-1); };
    const nav = d => { if (list.length < 2) return; i = (i + d + list.length) % list.length; render(); };
    async function render() {
      const f = list[i]; url && URL.revokeObjectURL(url); url = '';
      el.innerHTML = `<button class="x" aria-label="${esc(_('Close'))}">${ic('x')}</button>${list.length > 1 ? `<button class="nv p" aria-label="${esc(_('Previous'))}">${ic('left')}</button><button class="nv n" aria-label="${esc(_('Next'))}">${ic('right')}</button>` : ''}<div class="stage"><div class="radar" style="width:72px;height:72px"><i></i><i></i><i></i><b style="width:34px;height:34px">${ic('loader', 'spin')}</b></div></div><div class="cap">${esc(f.name)} · ${i + 1}/${list.length}</div>`;
      $('.x', el).onclick = close; $('.nv.p', el) && ($('.nv.p', el).onclick = () => nav(-1)); $('.nv.n', el) && ($('.nv.n', el).onclick = () => nav(1));
      let h; try { const blob = await getBlob(f); if (closed || list[i] !== f) return; url = URL.createObjectURL(blob); const t = f.type;
        h = /^image\//.test(t) ? `<img src="${url}" alt="${esc(f.name)}">` : /^video\//.test(t) ? `<video src="${url}" controls autoplay playsinline></video>` : /^audio\//.test(t) ? `<audio src="${url}" controls autoplay></audio>` : `<iframe src="${url}" title="${esc(f.name)}"></iframe>`; }
      catch (e) { if (closed) return; h = `<div class="card center" style="max-width:360px">${esc(e.message)}</div>`; }
      if (closed || list[i] !== f) return; const stg = $('.stage', el); stg.innerHTML = h; const im = $('img', stg); if (im) im.onerror = () => stg.innerHTML = `<div class="card center">${_('This format can’t be previewed in your browser.')}</div>`;
    }
    let x0 = null; el.addEventListener('touchstart', e => x0 = e.touches[0].clientX, { passive: true }); el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) nav(dx < 0 ? 1 : -1); });
    el.addEventListener('click', e => { if (e.target === el) close(); }); document.addEventListener('keydown', key); render();
  }
  /* ---------- 6. "Save to Photos" (iOS/Android share sheet) ---------- */
  async function shareFile(fid, btn) {
    const f = st.files.find(x => x.id === fid); if (!f) return;
    if (!st.blobs.has(f.id)) { btn.disabled = true; try { await getBlob(f); toast(_('Ready — tap the share button again to save')); } catch (e) { toast(e.message, 'err'); btn.disabled = false; } return; }   // 2 taps: the share sheet needs a fresh tap
    const file = new File([st.blobs.get(f.id)], f.name, { type: f.type || 'application/octet-stream' });
    try { if (!navigator.canShare({ files: [file] })) return toast(_('Sharing this file type isn’t supported on this device'), 'err'); await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'err'); }
  }
  return () => { st.ended = true; B.busy = false; clearInterval(st.tick); document.removeEventListener('visibilitychange', onVis); st.ws && st.ws.close(); st.pc && st.pc.close(); $$('.lb').forEach(x => x.remove()); };
};
})();
