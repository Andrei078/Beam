(() => {
'use strict';
const B = window.Beam, _ = B._, { $, $$, esc, ic, fmtB, store, toast, isIOS, trusted, S } = B;
let teardown = () => {};
const app = $('#app');

/* ---------- router ---------- */
B.go = path => { history.pushState({}, '', path); B.route(); };
B.route = function route() {
  teardown(); teardown = () => {}; B.refresher = null; window.scrollTo(0, 0);
  app.classList.remove('view-in'); void app.offsetWidth; app.classList.add('view-in');
  const p = location.pathname, m = p.match(/^\/r\/([\w-]{16,40})$/);
  const pm = p.match(/^\/pair\/([\w-]{8,40})$/);
  const td = pm ? B.viewPair(pm[1]) : p === '/devices' ? B.viewDevices() : m ? B.viewDownload(m[1]) : p === '/send' ? B.viewSend() : p === '/receive' ? B.viewReceive() : p === '/transfers' ? B.viewTransfers() : viewHome();
  if (typeof td === 'function') teardown = td;
  B.fx.reveal(app); B.updateMineBadge();
  if (location.hash && !m) setTimeout(() => $(location.hash)?.scrollIntoView({ behavior: 'smooth' }), 60);
};
document.addEventListener('click', e => { const a = e.target.closest('a[data-link]'); if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); const u = new URL(a.href); history.pushState({}, '', u.pathname + u.search + u.hash); B.route(); } });
addEventListener('popstate', B.route);

/* ---------- home ---------- */
function viewHome() {
  const hist = store.get('hist', []);
  const feats = [['zap', 'Peer-to-peer first', 'WebRTC sends files directly between devices. Falls back to the server only if a direct path is impossible.'], ['wifi', 'Honest connection status', 'Always shows whether you are on a direct, local-network or server connection.'], ['users', 'Multiple recipients', 'Share the same files to many devices. Each picks what to download.'],
    ['qr', 'QR, code or link', 'Scan with the in-app scanner or the phone camera, type 6 digits, or open a link.'], ['text', 'Text and links', 'Send a note or a link to another device, with one-tap copy and open.'], ['lock', 'PIN and end-to-end relay', 'Add a PIN, and keep even the server relay encrypted with a key that lives only in your link.'],
    ['clock', 'From 5 minutes to 7 days', 'Direct transfers last 5 minutes. Or save them on the server for up to 7 days, see who downloaded and cancel any time.'], ['eye', 'Previews and gallery', 'Preview images, video, audio and PDFs, swipe through them and save to Photos.'], ['download', 'Resume and ZIP', 'Interrupted direct transfers resume where they stopped. Multiple files can be bundled as ZIP.']];
  app.innerHTML = `
  <section class="hero"><h1>${_('Send files.')} <span class="grad">${_('Anywhere.')}</span> ${_('Instantly.')}</h1><p>${_('The fastest and simplest way to transfer files between your devices.')}</p>
    <div class="hero-art" aria-hidden="true"><div class="dv a">${ic('monitor', 'lg')}</div><div class="ln"></div><i class="pk"></i><i class="pk"></i><i class="pk"></i><div class="dv b">${ic('phone', 'lg')}</div></div>
    <div class="cta">
      <a href="/send" data-link class="card"><div class="ico">${ic('upload', 'lg')}</div><h2>${_('Send files')}</h2><p>${_('Choose files and share them instantly.')}</p></a>
      <a href="/receive" data-link class="card"><div class="ico alt">${ic('download', 'lg')}</div><h2>${_('Receive files')}</h2><p>${_('Scan a QR code, enter a code or find a nearby device.')}</p></a>
    </div>${(() => { const n = B.paired.list().length, o = B.presence.peers.filter(x => x.online).length; return `<a href="/devices" data-link class="card mini">${ic('phone')} <span>${n ? _('{n} paired device(s) · {o} online', { n, o }) : _('Pair your own devices for one-tap sending')}</span> ${ic('right')}</a>`; })()}${B.mine.active().length ? `<a href="/transfers" data-link class="card mini">${ic('clock')} <span>${_('You have {n} saved transfer(s) active', { n: B.mine.active().length })}</span> ${ic('right')}</a>` : ''}</section>
  <section class="s rv" style="position:relative"><button class="icon-btn rf abs" id="nbrf" aria-label="${esc(_('Refresh'))}" title="${esc(_('Refresh'))}">${ic('loader')}</button><h2>${_('Nearby devices')}</h2><p class="lead">${_('Senders on your network that are ready to share right now.')}</p><div id="nb" class="flist"></div></section>
  <section class="s" id="how"><h2 class="rv">${_('How it works')}</h2><p class="lead rv">${_('Four steps. No account, no install required.')}</p><div class="grid3 steps" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
    ${[['Pick files', 'Drop any files or text into Beam. Nothing is uploaded yet.'], ['Share a code', 'You get a QR code, a 6-digit code and a link, valid for 5 minutes.'], ['Approve', 'The other device connects and you approve it.'], ['Transfer', 'Files go device-to-device when possible, or via a temporary secure relay.']].map((s, i) => `<div class="card step rv" style="--i:${i}"><h3>${_(s[0])}</h3><p class="muted">${_(s[1])}</p></div>`).join('')}</div></section>
  <section class="s" id="features"><h2 class="rv">${_('Features')}</h2><p class="lead rv">${_('Everything you need, nothing you don’t.')}</p><div class="grid3">
    ${feats.map((f, i) => `<div class="card feat rv" style="--i:${i % 3}">${ic(f[0], 'lg')}<h3>${_(f[1])}</h3><p>${_(f[2])}</p></div>`).join('')}</div></section>
  <section class="s" id="privacy"><h2 class="rv">${_('Privacy & security')}</h2><p class="lead rv">${_('Designed to forget.')}</p><div class="grid2">
    <div class="card feat rv">${ic('lock', 'lg')}<h3>${_('Nothing permanent')}</h3><p>${_('No accounts. Direct transfers leave nothing behind; relay copies are deleted when the session ends. If you choose “Saved on server”, files are kept for the time you pick (max 7 days) and deleted automatically — or the moment you cancel.')}</p></div>
    <div class="card feat rv" style="--i:1">${ic('shield', 'lg')}<h3>${_('You approve every transfer')}</h3><p>${_('Cryptographic random codes, rate-limited guessing, per-recipient access keys and sender approval. Direct transfers are encrypted by WebRTC (DTLS). Use HTTPS in production.')}</p></div></div>
    <p class="muted sm rv" style="margin-top:14px">${_('Beam is a web app: transfers only run while the page is open. Browsers can’t transfer in the background, and a locked iPhone may pause the transfer.')}</p></section>
  ${hist.length ? `<section class="s rv"><h2 style="margin:0">${_('Recent transfers')}</h2><div class="card" style="margin-top:14px;padding:6px 20px">${hist.map(h => `<div class="hist"><span>${ic(h.dir === 'sent' ? 'upload' : 'download')} ${h.dir === 'sent' ? _('Sent') : _('Received')} ${h.kind === 'text' ? _('text message') : B.n(h.count, 'file', 'files') + ' · ' + fmtB(h.size)}${h.peer ? ' · ' + esc(h.peer) : ''}</span><span class="muted">${new Date(h.at).toLocaleString(B.lang() === 'ro' ? 'ro-RO' : undefined)}</span></div>`).join('')}</div></section>` : ''}`;
  const w = B.nearbyWidget($('#nb')); B.refresher = () => w.refresh();
  $('#nbrf').onclick = async e => { const b = e.currentTarget; b.classList.add('spinning'); const t0 = Date.now(); await w.refresh(); const wt = 500 - (Date.now() - t0); if (wt > 0) await new Promise(r => setTimeout(r, wt)); b.classList.remove('spinning'); };
  return () => { w(); B.refresher = null; };
}

/* ---------- chrome: theme, language, settings, install, service worker ---------- */
B.applyStatic = () => { $$('[data-i18n]').forEach(e => e.textContent = _(e.dataset.i18n)); $$('[data-i18n-ph]').forEach(e => e.placeholder = _(e.dataset.i18nPh)); $$('[data-i18n-title]').forEach(e => { e.title = _(e.dataset.i18nTitle); e.setAttribute('aria-label', e.title); });
  $$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.l === B.lang())); document.title = _('Beam — Send files. Anywhere. Instantly.'); };
$$('.lang button').forEach(b => b.onclick = async () => { if (b.dataset.l === B.lang()) return; await B.ensureLang(b.dataset.l); B.setLang(b.dataset.l); B.applyStatic(); if (B.busy) toast(_('Language changed — applies to the next screen')); else B.route(); });
document.body.insertAdjacentHTML('afterbegin', '<div class="orbs" aria-hidden="true"><i></i><i></i><i></i></div>');
const themeBtn = $('#themeBtn'), paintTheme = () => { themeBtn.innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'); };
themeBtn.onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store.set('theme', t); paintTheme(); }; paintTheme();
$('#settingsBtn').innerHTML = ic('gear'); $('#mineBtn .ico').innerHTML = ic('list');
B.updateMineBadge = () => { const n = B.mine.active().length, b = $('#mineBadge'); b.hidden = !n; b.textContent = n; };
const sd = $('#settingsDlg');
const drawMotionHint = () => { const sys = document.documentElement.dataset.motionSys === '1', m = $('#setMotion').value; $('#motionHint').textContent = sys && m === 'auto' ? _('Your system asks for reduced motion, so animations are gentle. Choose “Full” to see every animation.') : m === 'off' ? _('All animations are off.') : m === 'reduced' ? _('Only gentle fades are used.') : _('Every animation is on. They pause automatically while a transfer runs or when you are idle, to save battery.'); };
function drawTrusted() { const l = trusted.list(); $('#trustedList').innerHTML = l.length ? l.map(t => `<div class="trusted"><span>${ic('phone')} ${esc(t.name)}</span><button type="button" class="btn ghost sm danger" data-rt="${esc(t.id)}">${_('Remove')}</button></div>`).join('') : `<div class="muted sm">${_('No trusted devices yet. Use “Approve & trust” when someone connects.')}</div>`;
  $$('[data-rt]').forEach(b => b.onclick = () => { trusted.remove(b.dataset.rt); drawTrusted(); }); }
$('#settingsBtn').onclick = () => { $('#setName').value = B.devName(); $('#setAuto').checked = store.get('auto', false); $('#setPriv').checked = store.get('priv', false); $('#setSound').checked = store.get('sound', true); $('#setMotion').value = store.get('motion', 'auto'); drawMotionHint(); $('#diagOut').hidden = true; drawTrusted(); sd.showModal(); };
const saveSettings = () => { store.set('dname', $('#setName').value.trim().slice(0, 40) || B.guessDevice()); store.set('auto', $('#setAuto').checked); store.set('priv', $('#setPriv').checked); store.set('sound', $('#setSound').checked); B.presence.rename(); store.set('motion', $('#setMotion').value); B.applyMotion(); drawMotionHint(); };
sd.addEventListener('close', saveSettings); ['setName', 'setAuto', 'setPriv', 'setSound', 'setMotion'].forEach(id => { $('#' + id).addEventListener('change', saveSettings); $('#' + id).addEventListener('input', saveSettings); });
$('#diagBtn').onclick = async () => {
  const out = $('#diagOut'); out.hidden = false; out.textContent = _('Checking…'); const L = [];
  try { const d = await (await fetch('/api/diag')).json(); L.push('✓ ' + _('Server reachable') + ' (' + d.proto + ', ' + d.host + ')', '  ' + _('Session length') + ': ' + d.ttl + ' s', '  ' + _('Server sees this device as') + ': ' + d.yourIp + ' → ' + d.yourNetwork, '  ' + _('Active transfers') + ': ' + d.activeTransfers + ' (' + _('visible under Nearby') + ': ' + d.visibleOnYourNetwork + ')'); }
  catch (e) { L.push('✗ ' + _('Server NOT reachable') + ': ' + (e.message || e)); }
  await new Promise(res => { let done = false; const fin = m => { if (!done) { done = true; L.push(m); res(); } }; try { const w = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    w.onopen = () => { fin('✓ ' + _('Live connection (WebSocket) works')); w.close(); }; w.onerror = () => fin('✗ ' + _('Live connection (WebSocket) FAILED — on HTTPS with a self-signed certificate some phones block it')); setTimeout(() => fin('✗ ' + _('WebSocket timed out')), 5000); } catch (e) { fin('✗ WebSocket: ' + e.message); } });
  L.push(window.RTCPeerConnection ? '✓ WebRTC' : '✗ ' + _('WebRTC not available (server relay will be used)'), isSecureContext ? '✓ ' + _('Secure context (HTTPS/localhost): camera, install, save-to-disk, encryption available') : '• ' + _('Not HTTPS: camera scanning, install and end-to-end encryption are unavailable'), '  ' + _('Page address') + ': ' + location.origin);
  out.textContent = L.join('\n');
};
$('#clrTrusted').onclick = () => { trusted.clear(); drawTrusted(); toast(_('Trusted devices cleared')); };
$('#clrHist').onclick = () => { store.set('hist', []); toast(_('History cleared')); if (location.pathname === '/') B.route(); };
let deferred; const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const showInstall = v => { $('#installBtn').hidden = !v; $('#install2').hidden = !v; };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; showInstall(true); });
if (isIOS && !standalone) showInstall(true);
addEventListener('appinstalled', () => { showInstall(false); toast(_('Beam installed')); });
$('#installBtn').onclick = async () => {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; showInstall(false); return; }
  $('#installBody').innerHTML = isIOS ? `<p>${_('In Safari, tap the <b>Share</b> button, then <b>Add to Home Screen</b>.')}</p>` : `<p>${_('Use your browser’s menu → <b>Install app</b> / <b>Add to Home screen</b>.')}</p>`; $('#installDlg').showModal();
};
$('#devLink').addEventListener('click', () => sd.close());
$('#install2').onclick = () => { sd.close(); $('#installBtn').onclick(); };   // narrow screens: the header button is hidden, Settings has the same action
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});

/* ---------- pull-to-refresh (touch): custom animation; refreshes the current screen's data, never interrupts a transfer ---------- */
(() => { const el = document.createElement('div'); el.id = 'ptr'; el.innerHTML = ic('loader'); document.body.append(el); let y0 = 0, d = 0, on = false, busy = false;
  const put = (dy, o, rot) => { el.style.transform = `translateY(${dy}px) rotate(${B.fx && document.documentElement.dataset.motion === 'full' ? rot : 0}deg)`; el.style.opacity = o; };
  addEventListener('touchstart', e => { if (busy || e.touches.length !== 1 || window.scrollY > 0 || !B.refresher || B.busy || document.querySelector('dialog[open],.lb')) { on = false; return; } y0 = e.touches[0].clientY; d = 0; on = true; el.classList.remove('go'); }, { passive: true });
  addEventListener('touchmove', e => { if (!on) return; const dy = e.touches[0].clientY - y0; if (window.scrollY > 0) { on = false; put(-60, 0, 0); return; } if (dy <= 0) { d = 0; put(-60, 0, 0); return; } d = Math.min(dy * .5, 100); put(-60 + d, Math.min(1, d / 40), d * 4); }, { passive: true });
  addEventListener('touchend', async () => { if (!on) return; on = false; el.classList.add('go');
    if (d >= 64 && B.refresher && !busy) { busy = true; el.classList.add('spin'); put(34, 1, 0); const t0 = Date.now(); try { await B.refresher(); } catch {} const w = 650 - (Date.now() - t0); if (w > 0) await new Promise(r => setTimeout(r, w)); el.classList.remove('spin'); put(-60, 0, 0); busy = false; B.fx.vibrate(8); } else put(-60, 0, 0); d = 0; }, { passive: true });
})();

/* ---------- boot ---------- */
fetch('/api/config').then(r => r.json()).then(c => { Object.assign(S.cfg, c); S.ok = true; }).then(() => B.ready).then(() => B.applyStatic()).catch(() => { $('#footNote').textContent = _('Server unreachable'); })
  .finally(() => { const hideSplash = () => { const sp = $('#splash'); if (sp) { sp.classList.add('out'); setTimeout(() => sp.remove(), 500); } }; if (S.ok) { B.route(); B.presence.start(); return hideSplash(); } hideSplash(); app.innerHTML = `<div class="card center" style="margin-top:60px;padding:44px 24px"><div class="big-ic">${ic('alert', 'xl')}</div><h2 style="margin:0 0 6px">${_('Can’t reach the Beam server')}</h2><p class="muted">${_('Beam needs its backend. Run <code>npm start</code> in the project folder and open the printed address (for example <b>http://localhost:3000</b>) — don’t open <code>index.html</code> directly or from another static server.')}</p><button class="btn pri" onclick="location.reload()">${_('Retry')}</button></div>`; });
})();
