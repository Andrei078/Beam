(() => {
'use strict';
const B = window.Beam, _ = B._, { $, $$, esc, ic, fmtB, fmtDur, fmtDate, toast, copy, linkFor } = B;
const app = () => $('#app');
const post = (p, body) => fetch(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) }));

/* "My transfers": everything the owner needs to follow and control stored transfers, even days later. Keys never leave this browser. */
B.viewTransfers = function viewTransfers() {
  const data = new Map(), up = {}, off = {}; let timer = 0, tick = 0, armed = '', stopped = false, loaded = false, lastSig = ''; const openQR = new Set(), openLog = new Set();
  B.busy = false;

  async function fetchAll() {
    if (stopped) return; const items = B.mine.list().filter(e => !e.ended).map(e => ({ sid: e.sid, skey: e.skey })); if (!items.length) { loaded = true; return render(); }
    try { const r = await post('/api/my', { items }); if (r.status === 200 && Array.isArray(r.body)) r.body.forEach(v => {
      if (v.found) { data.set(v.sid, v); off[v.sid] = v.now - Date.now(); B.mine.update(v.sid, { expires: v.expires, maxExp: v.maxExp }); }
      else { data.delete(v.sid); B.mine.update(v.sid, { ended: true, endReason: v.reason || 'expired', endedAt: Date.now() }); } }); } catch {}
    const sig = JSON.stringify([B.mine.list().map(e => [e.sid, !!e.ended, e.expires]), [...data.values()].map(v => [v.sid, v.stats.people, v.stats.files, v.recipients, v.online, v.files.map(f => f.state).join('')])]);
    const first = !loaded; loaded = true; if (first || sig !== lastSig) { lastSig = sig; render(); }          // redraw only when something changed: no flicker, no lost clicks
    B.updateMineBadge && B.updateMineBadge();
  }
  const left = e => Math.max(0, (e.expires - Date.now() - (off[e.sid] || 0)) / 1000);
  function card(e) {
    const v = data.get(e.sid), title = e.kind === 'text' ? _('Text message') : esc(e.summary || _('Files')), sub = e.kind === 'text' ? '' : B.n(e.count, 'file', 'files') + ' · ' + fmtB(e.size);
    if (e.ended) return `<div class="card tcard ended"><div class="row between gap wrapf"><div class="grow"><b>${title}</b> <span class="muted sm">${sub}</span><div class="muted sm">${ic('x')} ${e.endReason === 'cancelled' ? _('Cancelled — files deleted from the server.') : _('Expired — files deleted from the server.')}</div></div><button class="btn sm ghost" data-act="rm" data-sid="${e.sid}">${_('Remove from list')}</button></div></div>`;
    const stats = v ? v.stats : { people: 0, files: 0, log: [] }, miss = v ? v.files.filter(f => f.state !== 'ready').length : 0, canExt = v && e.maxExp - e.expires >= 3600000, u = up[e.sid];
    const link = linkFor(e.token, e.key), qr = '/api/qr.png?u=' + encodeURIComponent(link);
    return `<div class="card tcard" data-sid="${e.sid}"><div class="row between gap wrapf"><div class="grow"><b>${title}</b> <span class="muted sm">${sub}</span>
        <div class="row gap wrapf" style="margin-top:6px">${e.pin ? `<span class="badge ok">${ic('lock')} PIN</span>` : ''}${e.e2e ? `<span class="badge ok">${_('E2E relay')}</span>` : ''}${v && v.online ? `<span class="badge ok">${_('You are online')}</span>` : ''}</div></div>
        <div class="center"><div class="muted sm">${_('Time left')}</div><div class="timer" data-left="${e.sid}" style="font-size:22px">${fmtDur(left(e))}</div><div class="muted sm">${_('until {d}', { d: fmtDate(e.expires) })}</div></div></div>
      ${miss && e.kind !== 'text' ? `<div class="note" style="margin-top:12px">${u ? `${_('Uploading')} ${esc(u.name)} · ${Math.round(u.pct * 100)}%<div class="bar" style="margin-top:8px"><i style="transform:scaleX(${u.pct})"></i></div>` : `${_('Upload incomplete: {a} of {b} files are on the server.', { a: v.files.length - miss, b: v.files.length })} <button class="btn sm" data-act="cont" data-sid="${e.sid}" style="margin-left:8px">${ic('upload')} ${_('Continue upload')}</button>`}</div>` : ''}
      <div class="sumcard" style="margin:14px 0 6px"><div><b>${stats.people}</b><span>${_('people downloaded')}</span></div><div><b>${stats.files}</b><span>${_('file downloads')}</span></div><div><b>${v ? v.recipients : 0}</b><span>${_('opened the link')}</span></div></div>
      ${stats.log.length ? `<button class="btn ghost sm" data-act="log" data-sid="${e.sid}">${openLog.has(e.sid) ? _('Hide details') : _('Show who downloaded')}</button>` : ''}
      ${openLog.has(e.sid) ? `<div class="dlog">${stats.log.map(l => `<div class="hist"><span>${ic('download')} <b>${esc(l.name)}</b> <span class="muted sm">· ${esc(l.device)} · ${B.n(l.n, 'file', 'files')} · ${fmtB(l.bytes)}</span></span><span class="muted sm">${fmtDate(l.at)}</span></div>`).join('')}</div>` : ''}
      <div class="row gap wrapf" style="margin-top:14px"><button class="btn sm" data-act="link" data-sid="${e.sid}">${ic('link')} ${_('Copy link')}</button>${e.codeEnabled && e.code ? `<button class="btn sm" data-act="code" data-sid="${e.sid}">${ic('copy')} ${_('Copy code')}</button>` : ''}<button class="btn sm" data-act="qr" data-sid="${e.sid}">${ic('qr')} QR</button>
        <button class="btn sm" data-act="ext" data-sid="${e.sid}" ${canExt ? '' : 'disabled'}>${ic('plus')} ${_('+1 day')}</button><button class="btn sm danger" data-act="cancel" data-sid="${e.sid}" style="margin-left:auto">${armed === e.sid ? _('Tap again to delete now') : ic('trash') + ' ' + _('Cancel and delete now')}</button></div>
      ${openQR.has(e.sid) ? `<div class="center" style="margin-top:12px"><img class="qr" src="${qr}" alt="QR"></div>` : ''}</div>`;
  }
  function render() {
    if (stopped) return; const list = B.mine.list(), act = list.filter(e => !e.ended), ppl = act.reduce((a, e) => a + ((data.get(e.sid) || {}).stats || { people: 0 }).people, 0);
    app().innerHTML = `<div class="page-t"><div class="row between wrapf gap"><div><h1>${_('My transfers')}</h1><p>${_('Transfers saved on the server, with who downloaded them. Cancel any time to delete the files immediately.')}</p></div><button class="icon-btn rf" id="rf" aria-label="${esc(_('Refresh'))}" title="${esc(_('Refresh'))}">${ic('loader')}</button></div></div>
      ${!loaded ? '<div class="skel"></div><div class="skel" style="margin-top:10px"></div>' : list.length ? `${act.length ? `<div class="muted sm" style="margin:0 0 10px">${_('{a} active · {p} downloads by people so far', { a: act.length, p: ppl })}</div>` : ''}<div class="flist" id="tl">${list.map(card).join('')}</div>`
        : `<div class="card center" style="padding:44px 20px"><div class="big-ic">${ic('clock', 'xl')}</div><h3 style="margin:0 0 6px">${_('No saved transfers yet')}</h3><p class="muted" style="max-width:460px;margin:0 auto 16px">${_('Choose “Saved on server” when you send, and it will show up here — with a countdown and the people who downloaded it.')}</p><a class="btn pri" href="/send" data-link>${_('Send files')}</a></div>`}`;
    $('#rf') && ($('#rf').onclick = refresh);
  }
  async function refresh() { const b = $('#rf'); b && b.classList.add('spinning'); const t0 = Date.now(); await fetchAll(); const w = 500 - (Date.now() - t0); if (w > 0) await new Promise(r => setTimeout(r, w)); const c = $('#rf'); c && c.classList.remove('spinning'); }
  B.refresher = refresh;
  const onClick = async ev => {
    const b = ev.target.closest('[data-act]'); if (!b) return; const e = B.mine.list().find(x => x.sid === b.dataset.sid); if (!e) return; const act = b.dataset.act;
    if (act === 'link') copy(linkFor(e.token, e.key), _('Link copied')); else if (act === 'code') copy(e.code, _('Code copied'));
    else if (act === 'qr') { openQR.has(e.sid) ? openQR.delete(e.sid) : openQR.add(e.sid); render(); } else if (act === 'log') { openLog.has(e.sid) ? openLog.delete(e.sid) : openLog.add(e.sid); render(); }
    else if (act === 'rm') { B.mine.remove(e.sid); data.delete(e.sid); render(); B.updateMineBadge && B.updateMineBadge(); }
    else if (act === 'ext') { const r = await post('/api/my/extend', { sid: e.sid, skey: e.skey, ms: 86400000 }); if (r.body.ok) { toast(_('Extended by 1 day')); B.mine.update(e.sid, { expires: r.body.expires }); fetchAll(); } else toast(_(r.body.error || 'Could not extend'), 'err'); }
    else if (act === 'cancel') { if (armed !== e.sid) { armed = e.sid; render(); setTimeout(() => { if (armed === e.sid) { armed = ''; render(); } }, 3000); return; } armed = '';
      const r = await post('/api/my/cancel', { sid: e.sid, skey: e.skey }); B.mine.update(e.sid, { ended: true, endReason: 'cancelled', endedAt: Date.now() }); data.delete(e.sid); toast(r.status === 200 ? _('Transfer cancelled and files deleted') : _('It had already ended')); render(); B.updateMineBadge && B.updateMineBadge(); }
    else if (act === 'cont') { const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.onchange = () => resume(e, [...inp.files]); inp.click(); }
  };
  app().addEventListener('click', onClick);
  const guard = ev => { ev.preventDefault(); ev.returnValue = ''; };
  async function resume(e, files) {                                  // pick the same files again: matched by name + size, then only the missing ones are uploaded
    const v = data.get(e.sid); if (!v) return; const sess = { token: e.token, skey: e.skey }; let key = null; try { if (e.e2e && e.key) key = await B.e2e.impEnc(e.key); } catch { return toast(_('This transfer needs HTTPS to continue (end-to-end encryption).'), 'err'); }
    window.addEventListener('beforeunload', guard); B.busy = true;
    for (const mf of v.files.filter(f => f.state !== 'ready')) { const file = files.find(f => f.name === mf.name && f.size === mf.size); if (!file) { toast(_('“{n}” was not selected', { n: mf.name }), 'err'); continue; }
      up[e.sid] = { name: mf.name, pct: 0 }; render();
      try { await B.uploadStored(sess, mf.id, +mf.id.slice(1), file, key, n => { up[e.sid].pct = Math.min(1, n / Math.max(1, file.size)); const bar = $(`[data-sid="${e.sid}"] .note .bar i`); if (bar) bar.style.transform = `scaleX(${up[e.sid].pct})`; }).promise; } catch { toast(_('Relay upload failed for {n}', { n: mf.name }), 'err'); } }
    delete up[e.sid]; window.removeEventListener('beforeunload', guard); B.busy = false; await fetchAll();
  }
  tick = setInterval(() => { $$('[data-left]').forEach(el => { const e = B.mine.list().find(x => x.sid === el.dataset.left); if (e) { const t = fmtDur(left(e)); if (el.textContent !== t) el.textContent = t; } }); }, 1000);
  timer = setInterval(() => { if (!document.hidden && !B.busy) fetchAll(); }, 10000);
  const onVis = () => { if (!document.hidden) fetchAll(); }; document.addEventListener('visibilitychange', onVis);
  render(); fetchAll();
  return () => { stopped = true; app().removeEventListener('click', onClick); clearInterval(tick); clearInterval(timer); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('beforeunload', guard); B.refresher = null; B.busy = false; };
};
})();
