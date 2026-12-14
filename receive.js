(() => {
'use strict';
const B = window.Beam, _ = B._, { $, $$, esc, ic, did, devIcon, toast, isIOS } = B;
const app = () => $('#app');

/* ---------- nearby devices: senders on the same network that haven't enabled Privacy mode ---------- */
B.nearbyWidget = function nearbyWidget(box) {
  let stop = false, timer, last = '';
  const draw = list => {
    const sig = JSON.stringify(list.map(d => [d.token, d.count])); if (sig === last) return; last = sig;
    box.innerHTML = list.length ? list.map((d, i) => `<button class="near" data-t="${esc(d.token)}" style="animation-delay:${i * 70}ms"><div class="ico">${ic(devIcon(d.type), 'lg')}</div><div class="grow"><b>${esc(d.name)}</b> <span class="muted sm">· ${esc(d.type)}</span><div class="muted sm">${d.count ? B.n(d.count, 'file', 'files') : _('text message')}${d.desc ? ' · ' + esc(d.desc) : ''}</div></div><span class="badge ok">${_('Available')}</span></button>`).join('')
      : `<div class="empty"><div class="radar" aria-hidden="true" style="width:72px;height:72px"><i></i><i></i><i></i><b style="width:34px;height:34px">${ic('wifi')}</b></div><div style="margin-top:10px">${_('No nearby senders right now.')}<br>${_('Beam lists senders on the <b>same network</b> that haven’t turned on Privacy mode. Browsers can’t scan a network by themselves, so if you don’t see a device, use a QR code or 6-digit code instead.')}</div></div>`;
  };
  let etag = '', same = 0;
  const poll = async () => {                                       // paused while the tab is hidden; backs off 4s -> 10s while nothing changes; ETag makes unchanged answers tiny
    if (stop || document.hidden) return; clearTimeout(timer);
    try { const r = await fetch('/api/nearby?did=' + did, { headers: etag ? { 'If-None-Match': etag } : {} });
      if (r.status === 304) same++; else { etag = r.headers.get('etag') || ''; draw(r.ok ? await r.json() : []); same = 0; } } catch { draw([]); }
    timer = setTimeout(poll, same > 4 ? 10000 : 4000); };
  const onVis = () => { if (!document.hidden && !stop) { clearTimeout(timer); same = 0; poll(); } };
  document.addEventListener('visibilitychange', onVis);
  box.innerHTML = `<div class="skel"></div>`;
  box.addEventListener('click', e => { const b = e.target.closest('.near'); if (b) B.go('/r/' + b.dataset.t); });
  const stopFn = () => { stop = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); };
  stopFn.refresh = async () => { box.classList.add('rfing'); etag = ''; same = 0; await poll(); box.classList.remove('rfing'); };   // manual / pull-to-refresh
  poll(); return stopFn;
};

B.viewReceive = function viewReceive() {
  let stream, scanning = false, stopNear = () => {}, nearOn = false;
  app().innerHTML = `<div class="page-t"><h1>${_('Receive')}</h1><p>${_('Pick how you’d like to connect to the sender.')}</p></div>
  <div class="card"><div class="tabs" role="tablist"><button data-tab="code" class="on">${ic('hash')} ${_('Code')}</button><button data-tab="qr">${ic('qr')} ${_('Scan QR')}</button><button data-tab="near">${ic('wifi')} ${_('Nearby')}</button></div>
    <div id="p-code"><p class="center muted" style="margin:0">${_('Enter the 6-digit code shown on the sender’s screen.')}</p><div class="cbs" id="cbs">${'<input class="cb" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="one-time-code" aria-label="Digit">'.repeat(6)}</div><div class="err-t" id="cerr"></div></div>
    <div id="p-qr" hidden><video class="vid" id="vid" playsinline muted hidden></video><canvas id="cv" hidden></canvas><div class="center" id="qmsg"><p class="muted">${_('Point your camera at the sender’s QR code.')}</p><button class="btn pri" id="scan">${ic('camera')} ${_('Open camera')}</button></div>
      <div style="margin-top:18px"><div class="muted sm" style="margin-bottom:6px">${_('No camera? Paste the transfer link or code:')}</div><div class="row gap"><input class="field" id="lnk" placeholder="https://…/r/…"><button class="btn" id="lgo">${_('Open')}</button></div></div></div>
    <div id="p-near" hidden><div class="row between" style="margin-bottom:8px"><span class="muted sm">${_('Senders on your network that are ready to share right now.')}</span><button class="icon-btn rf" id="nbrf2" aria-label="${esc(_('Refresh'))}" title="${esc(_('Refresh'))}">${ic('loader')}</button></div><div id="nb" class="flist"></div></div></div>`;
  const tabs = $$('[data-tab]');
  const show = t => { tabs.forEach(b => b.classList.toggle('on', b.dataset.tab === t)); ['code', 'qr', 'near'].forEach(k => $('#p-' + k).hidden = k !== t); if (t !== 'qr') stopCam(); if (t === 'near' && !nearOn) { nearOn = true; stopNear = B.nearbyWidget($('#nb')); } if (t === 'code') $$('.cb')[0].focus(); };
  tabs.forEach(b => b.onclick = () => show(b.dataset.tab));
  const spinRefresh = async btn => { btn.classList.add('spinning'); const t0 = Date.now(); try { await stopNear.refresh(); } catch {} const w = 500 - (Date.now() - t0); if (w > 0) await new Promise(r => setTimeout(r, w)); btn.classList.remove('spinning'); };
  $('#nbrf2').onclick = e => nearOn && spinRefresh(e.currentTarget);
  B.refresher = () => nearOn && stopNear.refresh ? stopNear.refresh() : Promise.resolve();
  const boxes = $$('.cb'), cbs = $('#cbs');
  async function lookup(code) {
    $('#cerr').textContent = ''; cbs.classList.remove('bad');
    try { const r = await fetch('/api/code/' + code); if (r.ok) return B.go('/r/' + (await r.json()).token);
      $('#cerr').textContent = r.status === 429 ? _('Too many wrong attempts. Please wait a few minutes.') : r.status === 410 ? _('That code has expired. Codes last 5 minutes — ask the sender for a new one.') : r.status === 404 ? _('No transfer with that code on this server. Check the digits.') : _('The server returned an error ({s}). Try again.', { s: r.status });
    } catch (e) { console.error('code lookup failed:', e); $('#cerr').textContent = _('Could not reach the Beam server. Check your connection and the address.'); }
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
    let u; try { u = new URL(val); } catch { return false; } const m = u.pathname.match(/^\/r\/([\w-]{16,40})$/); if (!m) return false;
    if (u.host !== location.host) { $('#qmsg').innerHTML = `<p class="err-t">${_('This QR code points to {h}, a different address than this page.', { h: '<b>' + esc(u.host) + '</b>' })}<br><a href="${esc(u.href)}" style="text-decoration:underline">${_('Open that link instead')}</a></p>`; return true; }
    stopCam(); B.go('/r/' + m[1] + u.hash); return true;
  }
  const stopCam = () => { scanning = false; stream && stream.getTracks().forEach(t => t.stop()); stream = null; const v = $('#vid'); if (v) { v.hidden = true; v.srcObject = null; } };
  $('#lgo').onclick = () => { const v = $('#lnk').value.trim(); if (/^\d{6}$/.test(v)) lookup(v); else if (!handleQR(v)) toast(_('That doesn’t look like a Beam link'), 'err'); };
  $('#scan').onclick = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !isSecureContext) return $('#qmsg').innerHTML = `<p class="err-t">${_('Camera access needs HTTPS (or localhost). Use your phone’s built-in camera app to scan the QR, or enter the code / paste the link instead.')}</p>`;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); } catch (e) {
      return $('#qmsg').innerHTML = `<p class="err-t">${e.name === 'NotAllowedError' ? _('Camera permission was denied. Allow it in your browser settings, or use the code / link instead.') : _('No camera available. Use the code or link instead.')}</p>`; }
    const v = $('#vid'); v.srcObject = stream; v.hidden = false; await v.play(); $('#qmsg').innerHTML = `<p class="muted">${_('Scanning…')}</p>`;
    const det = window.BarcodeDetector ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
    if (!det && !window.jsQR) await new Promise((r, j) => { const s = document.createElement('script'); s.src = '/vendor/jsqr.js'; s.onload = r; s.onerror = j; document.head.append(s); }).catch(() => {});
    const cv = $('#cv'), cx = cv.getContext('2d', { willReadFrequently: true }); scanning = true; let last = 0;
    const tick = async () => { if (!scanning) return;
      if (v.readyState >= 2) { let val = ''; try { if (det) val = (await det.detect(v))[0]?.rawValue || ''; else if (window.jsQR) { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const d = cx.getImageData(0, 0, cv.width, cv.height), r = jsQR(d.data, d.width, d.height); val = r ? r.data : ''; } } catch {}
        if (val && Date.now() - last > 1500) { last = Date.now(); if (handleQR(val)) return; toast(_('Not a Beam QR code'), 'err'); } }
      requestAnimationFrame(tick); };
    tick();
  };
  return () => { stopCam(); stopNear(); B.refresher = null; };
};
})();
