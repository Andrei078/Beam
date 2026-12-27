(() => {
'use strict';
const B = window.Beam, _ = B._, { $, $$, esc, ic, store, toast, fmtDate, fmtB, did, devName, devIcon } = B;
const app = () => $('#app');
const post = (p, body) => fetch(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) }));
const idn = () => ({ did, key: B.devKey });

/* ================= presence: who of my paired devices is online, where, and what they send me ================= */
const subs = new Set(); let ws = null;
const P = B.presence = { peers: [], me: { home: false, atHome: false }, error: '', connected: false };
P.on = fn => { subs.add(fn); return () => subs.delete(fn); };
const emit = () => subs.forEach(f => { try { f(); } catch {} });
P.start = () => { if (ws || !B.paired.list().length) return;                 // no pairs -> no connection at all (saves resources)
  ws = B.openWS(onMsg, () => { P.connected = true; P.error = ''; ws.send({ t: 'hello', did, key: B.devKey, name: devName(), pairs: B.paired.list().map(p => ({ id: p.id, key: p.key })) }); }, () => { P.connected = false; emit(); }); };
P.stop = () => { if (ws) ws.close(); ws = null; P.peers = []; P.connected = false; emit(); };
P.restart = () => { P.stop(); P.start(); };
P.rename = () => ws && ws.send({ t: 'name', name: devName() });
P.refresh = () => { ws ? ws.ensure() : P.start(); return new Promise(r => setTimeout(r, 400)); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && ws) ws.ensure(); });
function onMsg(m) {
  if (m.t === 'peers') { P.peers = m.peers; P.me = m.me || P.me; emit(); }
  else if (m.t === 'incoming') onIncoming(m);
  else if (m.t === 'unpaired') { B.paired.remove(m.id); P.peers = P.peers.filter(p => p.id !== m.id); toast(_('A device was unpaired')); if (!B.paired.list().length) P.stop(); else emit(); }
  else if (m.t === 'hello-error') { P.error = 'identity'; emit(); }
}
/* A paired device sends me something: open the download page straight away (or show a banner / system notification) */
function onIncoming(m) {
  let seen = []; try { seen = JSON.parse(sessionStorage.getItem('seenOffers') || '[]'); } catch {} if (seen.includes(m.token)) return; seen.push(m.token);
  try { sessionStorage.setItem('seenOffers', JSON.stringify(seen.slice(-30))); sessionStorage.setItem('offer:' + m.token, m.pairId); } catch {}
  if (location.pathname === '/r/' + m.token) return;
  const what = m.count ? B.n(m.count, 'file', 'files') + ' · ' + fmtB(m.size) : _('a message'), title = _('{n} is sending you {w}', { n: m.from, w: what }), open = () => B.go('/r/' + m.token);
  B.fx.beep('join'); B.fx.vibrate([120, 60, 120]);
  if (document.hidden) { try { if ('Notification' in window && Notification.permission === 'granted') { const n = new Notification(title, { body: _('Tap to open the download page'), icon: '/icons/icon-192.png', tag: m.token }); n.onclick = () => { window.focus(); open(); n.close(); }; } } catch {} banner(m, title, open); return; }
  if (store.get('autoOpen', true) && !B.busy) { toast(title); return open(); }
  banner(m, title, open);
}
function banner(m, title, open) {
  $('#offer') && $('#offer').remove(); const el = document.createElement('div'); el.id = 'offer'; el.className = 'offer';
  el.innerHTML = `<div class="grow"><b>${esc(title)}</b>${m.desc ? `<div class="muted sm">${esc(m.desc)}</div>` : ''}</div><button class="btn pri sm" id="ofo">${_('Open')}</button><button class="icon-btn" id="ofx" aria-label="${esc(_('Close'))}">${ic('x')}</button>`; document.body.append(el);
  $('#ofo').onclick = () => { el.remove(); open(); }; $('#ofx').onclick = () => el.remove(); setTimeout(() => el.remove(), Math.max(15000, Math.min(120000, m.expires - m.now)));
}

/* ================= status wording ================= */
const peerOf = id => P.peers.find(p => p.id === id);
const status = p => !p ? { k: 'off', t: P.connected || !B.paired.list().length ? _('Not connected yet') : _('Connecting…') }
  : p.atHome ? { k: 'ok', t: _('At home'), i: 'home' } : p.online && p.same ? { k: 'ok', t: _('On your network'), i: 'wifi' } : p.online ? { k: 'on', t: _('Online · another network'), i: 'wifi' } : { k: 'off', t: _('Offline · last seen {t}', { t: fmtDate(p.lastSeen) }) };
B.peerStatus = status; B.peerOf = peerOf;

/* ================= "My devices" ================= */
B.viewDevices = function viewDevices() {
  let pairing = null, armed = '', stopped = false, net = '', suggest = '';
  const timers = [];
  async function loadMe() { try { const [d, m] = await Promise.all([fetch('/api/diag').then(r => r.json()), post('/api/dev/me', idn())]); net = d.yourNetwork + ' (' + d.yourIp + ')'; P.me = { home: m.body.home, atHome: m.body.atHome }; } catch {} drawMe(); }
  function drawMe() {                                              // the name field is drawn ONCE (re-drawing it would wipe what the user is typing); only the status part refreshes
    const box = $('#me'); if (!box) return;
    if (!$('#dname')) {
      box.innerHTML = `<div class="muted sm">${_('This device')}</div><div class="row gap wrapf" style="margin-top:6px"><input class="field grow" id="dname" maxlength="40" value="${esc(devName())}" style="min-width:200px"><button class="btn" id="dsave">${_('Save name')}</button></div><div id="msug"></div><div id="mestat"></div>`;
      $('#dsave').onclick = () => { const v = $('#dname').value.trim().slice(0, 40); if (!v) return; store.set('dname', v); P.rename(); toast(_('Name saved')); };
    }
    $('#msug').innerHTML = suggest ? `<div class="muted sm" style="margin-top:6px">${_('Suggestion from your phone:')} <button class="btn ghost sm" id="dsug">${esc(suggest)}</button></div>` : '';
    $('#dsug') && ($('#dsug').onclick = () => { store.set('dname', suggest); $('#dname').value = suggest; suggest = ''; P.rename(); drawMe(); });
    $('#mestat').innerHTML = `<div class="row gap wrapf" style="margin-top:14px;align-items:center"><span class="badge ${P.me.atHome ? 'ok' : 'on'}">${ic(P.me.atHome ? 'home' : 'wifi')} ${P.me.atHome ? _('You are at home') : P.me.home ? _('Not on your home network') : _('Home network not set')}</span>
        <span class="muted sm">${net ? _('Network: {n}', { n: esc(net) }) : ''}</span><button class="btn sm" id="dhome" style="margin-left:auto">${P.me.atHome ? _('Forget home network') : _('Set this network as Home')}</button></div>
      <p class="muted sm" style="margin:8px 0 0">${_('Home is recognised by the network (IP) this device uses. Only a scrambled fingerprint is stored on the server, never the address itself. Your other devices see “At home” when this one is on its home network.')}</p>`;
    $('#dhome').onclick = async () => { const set = !P.me.atHome; const r = await post('/api/dev/home', { ...idn(), set }); if (r.status === 200) { toast(set ? _('Home network saved') : _('Home network removed')); await loadMe(); P.refresh(); } else toast(_('Could not reach the server'), 'err'); };
  }
  let lastSig = '';
  function drawPeers() {
    const box = $('#plist'); if (!box) return; const l = B.paired.list();
    const sig = JSON.stringify([l, P.peers, P.error, armed, P.connected]); if (sig === lastSig) return; lastSig = sig;          // redraw only on real changes (no flicker, no lost clicks)
    box.innerHTML = P.error ? `<div class="note">${_('This device’s identity could not be verified (it was claimed by another browser).')} <button class="btn sm" id="reset" style="margin-left:8px">${_('Reset identity')}</button></div>` : '';
    box.innerHTML += l.length ? l.map(p => { const pe = peerOf(p.id), st = status(pe), name = p.label || (pe && pe.name) || p.name;
      return `<div class="card pcard" data-id="${p.id}"><div class="row gap wrapf" style="align-items:center"><div class="pico">${ic(devIcon(pe ? pe.type : p.name), 'lg')}<i class="dot ${st.k}"></i></div><div class="grow"><b class="pname">${esc(name)}</b>${p.label && pe ? ` <span class="muted sm">(${esc(pe.name)})</span>` : ''}<div class="muted sm"><span class="chip ${st.k}">${st.i ? ic(st.i) : ''} ${st.t}</span></div></div>
        <div class="row gap wrapf"><a class="btn pri sm" href="/send?to=${p.id}" data-link>${ic('upload')} ${_('Send files')}</a><button class="btn sm" data-act="ren" data-id="${p.id}">${_('Rename')}</button><button class="btn sm danger" data-act="unp" data-id="${p.id}">${armed === p.id ? _('Tap again to unpair') : _('Unpair')}</button></div></div></div>`; }).join('')
      : `<div class="empty">${_('No paired devices yet. Pair your phone and laptop once — after that they find each other automatically and can send files with one tap, no approval needed.')}</div>`;
    $('#reset') && ($('#reset').onclick = () => { B.paired.clear(); store.set('did', null); store.set('devKey', null); location.reload(); });
  }
  const render = () => {
    app().innerHTML = `<div class="page-t"><h1>${_('My devices')}</h1><p>${_('Pair your own devices once. They recognise each other by name, show whether they are at home, and send files to each other with one tap — no approval, no code.')}</p></div>
      <div class="card" id="me"></div>
      <div class="row between wrapf gap" style="margin:22px 0 10px"><h2 style="margin:0;font-size:20px">${_('Paired devices')}</h2><span class="muted sm" id="conn">${P.connected ? '<span class="badge ok">' + _('Connected') + '</span>' : B.paired.list().length ? '<span class="badge">' + _('Connecting…') + '</span>' : ''}</span></div>
      <div id="plist" class="flist"></div>
      <div class="card" style="margin-top:18px"><h3 style="margin:0 0 4px">${_('Pair a new device')}</h3><p class="muted sm" style="margin:0 0 14px">${_('Open Beam on the other device, then either show a code here or type the code it shows.')}</p>
        <div class="row gap wrapf"><button class="btn pri" id="pstart">${ic('qr')} ${_('Show a pairing code')}</button><div class="row gap grow" style="min-width:240px"><input class="field grow" id="pcode" inputmode="numeric" maxlength="9" autocomplete="off" placeholder="${esc(_('Code from the other device (8 digits)'))}"><button class="btn" id="pjoin">${_('Pair')}</button></div></div>
        <div id="pbox" style="margin-top:14px"></div></div>
      <div class="card" style="margin-top:18px"><h3 style="margin:0 0 10px">${_('Receiving')}</h3><label class="row-sw"><span><b>${_('Open transfers from my devices automatically')}</b><small>${_('When a paired device sends you something, this page opens straight on the download. Otherwise you get a banner.')}</small></span><input type="checkbox" class="sw" id="aopen"></label>
        <div class="row gap wrapf" style="margin-top:12px"><button class="btn sm" id="notif">${ic('shield')} ${_('Allow notifications')}</button><span class="muted sm" id="nstate"></span></div></div>`;
    $('#aopen').checked = store.get('autoOpen', true); $('#aopen').onchange = e => store.set('autoOpen', e.target.checked);
    const ns = () => { $('#nstate').textContent = !('Notification' in window) ? _('Not supported on this browser') : Notification.permission === 'granted' ? _('Notifications are on') : Notification.permission === 'denied' ? _('Blocked in browser settings') : ''; }; ns();
    $('#notif').onclick = async () => { try { await Notification.requestPermission(); } catch {} ns(); };
    $('#pstart').onclick = startPair; $('#pjoin').onclick = joinCode; $('#pcode').onkeydown = e => { if (e.key === 'Enter') joinCode(); }; $('#pcode').oninput = e => { const v = e.target.value.replace(/\D/g, '').slice(0, 8); e.target.value = v.length > 4 ? v.slice(0, 4) + ' ' + v.slice(4) : v; };
    drawMe(); drawPeers();
  };
  const onClick = ev => { const b = ev.target.closest('[data-act]'); if (!b) return; const id = b.dataset.id, p = B.paired.find(id); if (!p) return;
    if (b.dataset.act === 'unp') { if (armed !== id) { armed = id; drawPeers(); timers.push(setTimeout(() => { if (armed === id) { armed = ''; drawPeers(); } }, 3000)); return; } armed = ''; post('/api/pair/unpair', { id, ...idn(), key: p.key }).finally(() => { B.paired.remove(id); P.peers = P.peers.filter(x => x.id !== id); toast(_('Device unpaired')); if (!B.paired.list().length) P.stop(); else P.restart(); drawPeers(); }); }
    else if (b.dataset.act === 'ren') { const row = b.closest('.pcard'), nm = $('.pname', row), inp = document.createElement('input'); inp.className = 'field'; inp.value = nm.textContent; inp.maxLength = 40; nm.replaceWith(inp); inp.focus(); inp.select();
      const done = () => { const v = inp.value.trim().slice(0, 40); B.paired.update(id, { label: v || '' }); drawPeers(); }; inp.onblur = done; inp.onkeydown = e => { if (e.key === 'Enter') inp.blur(); }; } };
  app().addEventListener('click', onClick);
  function pairedOk(pair) { B.paired.add({ id: pair.id, key: pair.key, did: pair.partner.did, name: pair.partner.name }); P.restart(); try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch {} }
  async function startPair() {
    stopPoll(); const r = await post('/api/pair/start', { ...idn(), name: devName() }); if (r.status !== 200) return toast(r.status === 429 ? _('Too many attempts. Wait a few minutes.') : _('Could not start pairing'), 'err');
    pairing = { ...r.body, off: r.body.now - Date.now() }; const link = `${B.base()}/pair/${pairing.pid}`;
    $('#pbox').innerHTML = `<div class="sess" style="align-items:center"><img class="qr" src="/api/qr.png?u=${encodeURIComponent(link)}" alt="QR"><div><div class="muted sm">${_('On the other device: Beam → My devices → type this code, or scan the QR.')}</div><div class="paircode">${pairing.code.slice(0, 4)} ${pairing.code.slice(4)}</div><div class="muted sm"><span id="pleft"></span> · ${_('waiting for the other device…')}</div><button class="btn sm ghost" id="pcancel" style="margin-top:8px">${_('Cancel')}</button></div></div>`;
    $('#pcancel').onclick = () => { stopPoll(); $('#pbox').innerHTML = ''; };
    const tick = () => { const left = Math.max(0, Math.round((pairing.expires - Date.now() - pairing.off) / 1000)); const e = $('#pleft'); if (e) e.textContent = B.fmtT(left); if (!left) { stopPoll(); $('#pbox') && ($('#pbox').innerHTML = `<div class="muted sm">${_('The code expired.')}</div>`); } };
    pairing.t1 = setInterval(tick, 1000); tick();
    pairing.t2 = setInterval(async () => { const w = await post('/api/pair/wait', { ...idn(), pid: pairing.pid }); if (w.body && w.body.done) { const pr = w.body.pair; stopPoll(); pairedOk(pr); $('#pbox') && ($('#pbox').innerHTML = ''); toast(_('Paired with {n}', { n: pr.partner.name })); drawPeers(); } }, 1500);
  }
  function stopPoll() { if (pairing) { clearInterval(pairing.t1); clearInterval(pairing.t2); pairing = null; } }
  async function joinCode() {
    const code = $('#pcode').value.replace(/\D/g, ''); if (code.length !== 8) return toast(_('Enter the 8-digit code'), 'err');
    const r = await post('/api/pair/join', { ...idn(), name: devName(), code });
    if (r.status === 200 && r.body.ok) { pairedOk(r.body.pair); toast(_('Paired with {n}', { n: r.body.pair.partner.name })); $('#pcode').value = ''; drawPeers(); }
    else toast(r.status === 429 ? _('Too many attempts. Wait a few minutes.') : r.status === 404 ? _('Invalid or expired code') : r.status === 400 ? _('That is this same device') : _('Could not pair'), 'err');
  }
  const off = P.on(() => { drawPeers(); const c = $('#conn'); if (c) c.innerHTML = P.connected ? '<span class="badge ok">' + _('Connected') + '</span>' : B.paired.list().length ? '<span class="badge">' + _('Connecting…') + '</span>' : ''; if ($('#dhome')) drawMe(); });
  B.refresher = async () => { await P.refresh(); await loadMe(); };
  try { if (navigator.userAgentData && !store.get('dname')) navigator.userAgentData.getHighEntropyValues(['model']).then(v => { if (v.model && !stopped) { suggest = 'Android ' + v.model; drawMe(); } }).catch(() => {}); } catch {}
  P.start(); render(); loadMe();
  return () => { stopped = true; stopPoll(); off(); app().removeEventListener('click', onClick); timers.forEach(clearTimeout); B.refresher = null; };
};

/* ================= opened from a QR code: pair this device with the one that showed it ================= */
B.viewPair = function viewPair(pid) {
  app().innerHTML = `<div class="skel" style="height:140px;margin-top:40px"></div>`; let gone = false;
  fetch('/api/pair/offer/' + pid).then(async r => {
    if (gone) return; if (!r.ok) return B.statusView('clock', _('This pairing code has expired'), _('Open “My devices” on the other device and show a new code.'));
    const o = await r.json();
    app().innerHTML = `<div class="card center view-in" style="margin:50px auto 0;max-width:460px;padding:36px 24px"><div class="big-ic">${ic('phone', 'xl')}</div><h2 style="margin:0 0 6px">${_('Pair devices?')}</h2><p class="muted">${_('Pair this device ({a}) permanently with {b}?', { a: '<b>' + esc(devName()) + '</b>', b: '<b>' + esc(o.name) + '</b>' })}</p><div class="row gap" style="justify-content:center"><button class="btn pri" id="pgo">${_('Pair')}</button><a class="btn" href="/" data-link>${_('Cancel')}</a></div></div>`;
    $('#pgo').onclick = async () => { const j = await post('/api/pair/join', { ...idn(), name: devName(), pid }); if (j.status === 200 && j.body.ok) { const pr = j.body.pair; B.paired.add({ id: pr.id, key: pr.key, did: pr.partner.did, name: pr.partner.name }); P.restart(); toast(_('Paired with {n}', { n: pr.partner.name })); B.go('/devices'); } else toast(j.status === 400 ? _('That is this same device') : _('Invalid or expired code'), 'err'); };
  }).catch(() => B.statusView('alert', _('Can’t reach the Beam server'), ''));
  return () => { gone = true; };
};
})();
