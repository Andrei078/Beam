'use strict';
/* Beam server: HTTP API + WebSocket signaling + ephemeral fallback storage.
   All expiry is enforced here; the browser countdown is cosmetic. */
const express = require('express'), http = require('http'), https = require('https');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws'), QRCode = require('qrcode'), archiver = require('archiver');

const E = process.env;
const PORT = +E.PORT || 3000;
const TTL = (+E.SESSION_TTL_SECONDS || 300) * 1000;               // 5 minutes
const MAX_FILE = (+E.MAX_FILE_MB || 2048) * 1048576;
const MAX_SESSION = (+E.MAX_SESSION_MB || 4096) * 1048576;
const MAX_FILES = +E.MAX_FILES || 100;
const TMP = E.TMP_DIR || path.join(os.tmpdir(), 'beam-tmp');
const TRUST = E.TRUST_PROXY === '1';
const PUBLIC = (E.PUBLIC_URL || '').replace(/\/$/, '');
const ICE = [];
if ((E.STUN_URLS ?? 'stun:stun.l.google.com:19302').trim()) ICE.push({ urls: (E.STUN_URLS ?? 'stun:stun.l.google.com:19302').split(',').map(s => s.trim()) });
if (E.TURN_URL) ICE.push({ urls: E.TURN_URL.split(','), username: E.TURN_USERNAME, credential: E.TURN_CREDENTIAL });

fs.rmSync(TMP, { recursive: true, force: true });                 // live (5-minute) transfers: nothing survives a restart
fs.mkdirSync(TMP, { recursive: true, mode: 0o700 });
// "Stored" transfers (up to 7 days, work while the sender is offline): kept on disk until they expire, and survive restarts.
const DATA = E.DATA_DIR ? path.resolve(E.DATA_DIR) : path.join(__dirname, 'data');
const ALLOW_STORED = E.ALLOW_STORED !== '0';
const STORE_MAX_MS = Math.min(7, +E.MAX_STORE_DAYS || 7) * 864e5, STORE_MIN_MS = +E.STORED_MIN_MS || 300000;
const MAX_STORED_TOTAL = (+E.MAX_STORED_MB || 20480) * 1048576;
fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });

const rnd = n => crypto.randomBytes(n).toString('base64url');
const safeEq = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const sessions = new Map(), byToken = new Map(), byCode = new Map();

/* ---------- helpers ---------- */
const ipOf = req => ((TRUST && req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '').replace(/^::ffff:/, '');
const isPriv = ip => /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|198\.1[89]\.|::1$|f[cd]|fe80)/i.test(ip);
let _ad = { t: 0, v: [] };                                         // os.networkInterfaces() is a syscall: cache it for 15 s
const myAddrs = () => { if (Date.now() - _ad.t > 15000) { const a = []; for (const l of Object.values(os.networkInterfaces())) for (const i of l || []) if (!i.internal && i.family === 'IPv4') a.push(i.address); _ad = { t: Date.now(), v: a }; } return _ad.v; };
// "Same network" heuristic: private/loopback addresses, the server's own addresses, or the server's own /24 => 'lan';
// otherwise the public IP (IPv6: its /64) so devices behind one NAT/router match each other.
function netKey(ip) {
  const p3 = x => x.split('.').slice(0, 3).join('.');
  if (isPriv(ip) || (!TRUST && ip.includes('.') && myAddrs().some(a => a === ip || p3(a) === p3(ip)))) return 'lan';
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
}
function deviceType(ua = '') {
  if (/iPhone/.test(ua)) return 'iPhone'; if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android Phone' : 'Android Tablet';
  if (/Windows/.test(ua)) return 'Windows PC'; if (/Macintosh|Mac OS X/.test(ua)) return 'Mac';
  if (/CrOS/.test(ua)) return 'Chromebook'; if (/Linux/.test(ua)) return 'Linux PC'; return 'Device';
}
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);
const safeName = s => clean(s, 200).replace(/[\\/:*?"|]/g, '_').replace(/^\.+/, '_') || 'file';
const send = (ws, o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const buckets = new Map();
const hit = (k, max, win) => { const n = Date.now(); let b = buckets.get(k); if (!b || b.r < n) { b = { c: 0, r: n + win }; buckets.set(k, b); } return ++b.c <= max; };
setInterval(() => { const n = Date.now(); for (const [k, b] of buckets) if (b.r < n) buckets.delete(k); }, 60000).unref();
const pub = f => ({ id: f.id, name: f.name, size: f.size, type: f.type, thumb: f.thumb, ready: f.state === 'ready' });
const cd = n => `attachment; filename="${n.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(n)}`;

function newCode() {
  for (let i = 0; i < 1000; i++) { const c = String(crypto.randomInt(0, 1e6)).padStart(6, '0'); if (!byCode.has(c)) return c; }
  throw new Error('Server busy, try again');
}

/* ---------- session lifecycle ---------- */
function expire(s, reason = 'expired') {
  if (!sessions.delete(s.sid)) return;
  byToken.delete(s.token); byCode.delete(s.code); clearTimeout(s.timer); clearTimeout(s._pt);
  tombs.set(s.token, { reason, at: Date.now() }); tombs.set(s.sid, { reason, at: Date.now() }); codeTombs.set(s.code, { at: Date.now() });
  log(`session ${s.sid.slice(0, 6)} ended (${reason}) — ${s.recips.size} recipient(s)`);
  const msg = { t: 'expired', reason };
  send(s.sender, msg); s.recips.forEach(r => { send(r.ws, msg); try { r.ws && r.ws.close(); } catch {} });
  try { s.sender && s.sender.close(); } catch {}
  fs.rm(s.dir, { recursive: true, force: true }, () => {});
}
setInterval(() => { const n = Date.now(); for (const s of [...sessions.values()]) if (s.expires <= n) expire(s); }, 2000).unref();
const live = t => { const s = byToken.get(String(t).toLowerCase()); return s && s.expires > Date.now() ? s : null; };
// Tombstones let us tell "expired/cancelled" apart from "never existed here" (typo, restart, different server)
const tombs = new Map(), codeTombs = new Map(), log = (...a) => console.log(new Date().toISOString().slice(11, 19), '[beam]', ...a);
setInterval(() => { const old = Date.now() - 15 * 60000; for (const m of [tombs, codeTombs]) for (const [k, v] of m) if ((v.at ?? v) < old) m.delete(k); }, 60000).unref();
const gone = k => tombs.get(String(k).toLowerCase()) || tombs.get(String(k));

function createSession(ws, req, m) {
  if (!hit('mk:' + ipOf(req), 20, 600000)) throw new Error('Too many sessions created. Try again later.');
  const text = typeof m.text === 'string' ? m.text.replace(/\u0000/g, '').slice(0, 20000) : '';
  if (!Array.isArray(m.files)) m.files = [];
  if ((!m.files.length && !text.trim()) || m.files.length > MAX_FILES) throw new Error(`Select 1–${MAX_FILES} files.`);
  const pin = String(m.pin || ''); if (pin && !/^\d{4,8}$/.test(pin)) throw new Error('PIN must be 4–8 digits.');
  const to = []; if (Array.isArray(m.to)) for (const x of m.to.slice(0, 10)) { const v = verifyPairKey(x && x.id, String(m.did || ''), x && x.key); if (v && !to.some(t => t.id === v.p.id)) to.push({ id: v.p.id, did: v.other.did, name: v.other.name }); }   // only my own paired devices
  const stored = !!m.stored; if (stored && !ALLOW_STORED) throw new Error('Storing transfers on the server is disabled here.');
  let duration = TTL; if (stored) { duration = Math.round(Number(m.duration)); if (!Number.isFinite(duration) || duration < STORE_MIN_MS || duration > STORE_MAX_MS) throw new Error('Invalid duration.'); }
  const sid = rnd(12), dir = path.join(stored ? DATA : TMP, sid), files = new Map(); let total = 0;
  m.files.forEach(f => {
    const size = Number(f.size);
    if (!Number.isFinite(size) || size < 0) throw new Error('Invalid file size.');
    if (size > MAX_FILE) throw new Error(`"${safeName(f.name)}" exceeds the ${Math.round(MAX_FILE / 1048576)} MB per-file limit.`);
    total += size;
    const id = 'f' + files.size, type = /^[\w.+-]+\/[\w.+-]+$/.test(f.type || '') ? f.type : '';
    const thumb = typeof f.thumb === 'string' && f.thumb.length < 14000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(f.thumb) ? f.thumb : '';
    files.set(id, { id, name: safeName(f.name), size, type, thumb, state: 'none', path: null });
  });
  if (total > MAX_SESSION) throw new Error('Total size exceeds the session limit.');
  if (stored && storedBytes() + total > MAX_STORED_TOTAL) throw new Error('The server’s storage for long transfers is full. Try again later or send less data.');
  fs.mkdirSync(dir, { mode: 0o700 });
  const s = {
    sid, token: crypto.randomBytes(16).toString('hex'), code: newCode(), skey: rnd(24), expires: Date.now() + duration, dir, files, recips: new Map(), stored, downloads: new Map(), to,
    text, e2e: !!m.e2e, created: Date.now(), maxExp: Date.now() + (stored ? STORE_MAX_MS : 30 * 60000),
    pinSalt: pin ? rnd(8) : '', pinHash: '',
    name: clean(m.name, 40) || deviceType(req.headers['user-agent']), type: deviceType(req.headers['user-agent']),
    desc: clean(m.desc, 120), visible: m.visible !== false, net: netKey(ipOf(req)), did: clean(m.did, 64), sender: ws
  };
  if (pin) s.pinHash = crypto.scryptSync(pin, s.pinSalt, 32).toString('base64url');
  s.noCode = stored && (!pin || s.e2e);               // a 6-digit code is guessable: for week-long transfers it is only allowed together with a PIN (and never with E2E, which needs the link's key)
  s.timer = setTimeout(() => expire(s), Math.min(duration, 2 ** 31 - 1));
  sessions.set(sid, s); byToken.set(s.token, s); if (!s.noCode) byCode.set(s.code, s);
  if (stored) persistNow(s);
  log(`session ${sid.slice(0, 6)} created by ${s.type} @ ${ipOf(req)} (net ${s.net}): ${stored ? 'STORED ' + Math.round(duration / 3600000 * 10) / 10 + ' h' : 'live'}, code ${s.noCode ? '(disabled)' : s.code}, ${files.size} file(s), ${s.visible ? 'visible' : 'private'}, expires in ${Math.round(duration / 1000)}s`);
  ws.ctx = { s, role: 'sender' };
  return s;
}

/* ---------- stored transfers: quota, persistence, statistics ---------- */
const storedBytes = () => { let t = 0; for (const x of sessions.values()) if (x.stored) for (const f of x.files.values()) t += f.size; return t; };
function metaOf(s) { return { sid: s.sid, token: s.token, code: s.code, skey: s.skey, created: s.created, expires: s.expires, maxExp: s.maxExp, name: s.name, type: s.type, desc: s.desc, visible: false, did: s.did, net: s.net,
  text: s.text, e2e: s.e2e, noCode: s.noCode, pinSalt: s.pinSalt, pinHash: s.pinHash, stored: true, to: s.to,
  files: [...s.files.values()].map(f => ({ id: f.id, name: f.name, size: f.size, type: f.type, thumb: f.thumb, state: f.state === 'ready' ? 'ready' : 'none' })),
  downloads: [...s.downloads.values()].map(d => ({ key: d.key, name: d.name, device: d.device, at: d.at, n: d.n, bytes: d.bytes, files: [...d.files] })) }; }
function persistNow(s) { try { const f = path.join(s.dir, 'meta.json'); fs.writeFileSync(f + '.tmp', JSON.stringify(metaOf(s)), { mode: 0o600 }); fs.renameSync(f + '.tmp', f); } catch {} }
function persist(s) { if (!s.stored || s._pt) return; s._pt = setTimeout(() => { s._pt = null; if (sessions.has(s.sid)) persistNow(s); }, 400); }
function loadStored() {
  let n = 0;
  for (const d of fs.readdirSync(DATA)) { const dir = path.join(DATA, d);
    try { const m = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
      if (!m.sid || m.expires <= Date.now()) { fs.rmSync(dir, { recursive: true, force: true }); continue; }
      const files = new Map(); for (const f of m.files) { const p = path.join(dir, f.id); let ok = f.state === 'ready' && fs.existsSync(p); if (!ok) fs.rmSync(p, { force: true }); files.set(f.id, { ...f, state: ok ? 'ready' : 'none', path: ok ? p : null }); }
      const s = { ...m, dir, files, recips: new Map(), sender: null, downloads: new Map((m.downloads || []).map(x => [x.key, { ...x, files: new Set(x.files) }])) };
      s.timer = setTimeout(() => expire(s), Math.min(s.expires - Date.now(), 2 ** 31 - 1)); sessions.set(s.sid, s); byToken.set(s.token, s); if (!s.noCode) byCode.set(s.code, s); n++;
    } catch { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} } }
  if (n) log(`restored ${n} stored transfer(s) from ${DATA}`);
}
// who downloaded: unique people (device id, else connection id) that completed at least one file
function record(s, r, names, bytes, n) {
  const key = r.did || r.rid; let d = s.downloads.get(key); if (!d) { d = { key, name: r.name, device: r.device, at: Date.now(), n: 0, bytes: 0, files: new Set() }; s.downloads.set(key, d); }
  d.at = Date.now(); d.n += n; d.bytes += bytes; names.forEach(x => d.files.add(x)); send(s.sender, { t: 'stats', ...statsOf(s) }); persist(s);
}
const statsOf = s => ({ people: s.downloads.size, files: [...s.downloads.values()].reduce((a, d) => a + d.n, 0), log: [...s.downloads.values()].sort((a, b) => b.at - a.at).slice(0, 50).map(d => ({ name: d.name, device: d.device, at: d.at, n: d.n, bytes: d.bytes, files: [...d.files].slice(0, 20) })) });
function extendSession(s, ms) {
  if (s.expires + ms > s.maxExp) return s.stored ? 'Maximum duration (7 days) reached.' : 'Maximum session length (30 minutes) reached.';
  s.expires += ms; clearTimeout(s.timer); s.timer = setTimeout(() => expire(s), Math.min(s.expires - Date.now(), 2 ** 31 - 1)); persist(s); log(`session ${s.sid.slice(0, 6)} extended by ${Math.round(ms / 60000)} min`);
  const e = { t: 'extended', expires: s.expires, now: Date.now() }; send(s.sender, e); s.recips.forEach(x => send(x.ws, e)); return null;
}
const viewOf = s => ({ sid: s.sid, found: true, token: s.token, stored: !!s.stored, created: s.created, expires: s.expires, maxExp: s.maxExp, now: Date.now(), codeEnabled: !s.noCode, code: s.noCode ? null : s.code, pin: !!s.pinHash, e2e: !!s.e2e,
  files: [...s.files.values()].map(f => ({ id: f.id, name: f.name, size: f.size, state: f.state })), stats: statsOf(s), online: !!s.sender, recipients: s.recips.size, text: !!s.text });
/* ---------- permanently paired devices: identity, pairing keys, presence, "at home" ---------- */
// A device proves who it is with a secret key (never shown to others). Two devices become "paired" by exchanging a code once; each side gets
// its own random pair key (server keeps only hashes). Pairs, names and the home-network fingerprint are saved in DATA_DIR/devices.json.
// IP addresses are never stored: a network is represented by a salted hash, used only to compare "same network" / "at home".
const DEV_FILE = path.join(DATA, 'devices.json'), sha256 = x => crypto.createHash('sha256').update(String(x)).digest('base64url'), DID_RE = /^[0-9a-f]{24}$/, KEY_RE = /^[\w-]{20,64}$/;
let devSalt = rnd(16); const profiles = new Map(), pairsM = new Map(), pairsOf = new Map(), devWS = new Map(), offers = new Map(), offerByCode = new Map();
const nid = ip => sha256(devSalt + netKey(ip)).slice(0, 16);
let _dt = null;
function saveDev() { if (_dt) return; _dt = setTimeout(() => { _dt = null; try { const f = DEV_FILE + '.tmp'; fs.writeFileSync(f, JSON.stringify({ salt: devSalt, profiles: [...profiles].map(([did, p]) => [did, { kh: p.kh, name: p.name, type: p.type, home: p.home || null, at: p.at }]), pairs: [...pairsM.values()] }), { mode: 0o600 }); fs.renameSync(f, DEV_FILE); } catch {} }, 800); }
function loadDev() { try { const d = JSON.parse(fs.readFileSync(DEV_FILE, 'utf8')); devSalt = d.salt || devSalt;
  for (const p of d.pairs || []) { pairsM.set(p.id, p); for (const x of [p.a.did, p.b.did]) (pairsOf.get(x) || pairsOf.set(x, new Set()).get(x)).add(p.id); }
  for (const [did, p] of d.profiles || []) if (pairsOf.has(did) || Date.now() - (p.at || 0) < 90 * 864e5) profiles.set(did, p); } catch {} }
loadDev();
function authDev(did, key, create = true) {
  did = String(did || ''); key = String(key || ''); if (!DID_RE.test(did) || !KEY_RE.test(key)) return null; const kh = sha256(key); let p = profiles.get(did);
  if (!p) { if (!create || profiles.size > 20000) return null; p = { kh, name: '', type: 'Device', home: null, at: Date.now() }; profiles.set(did, p); saveDev(); return p; }
  return safeEq(kh, p.kh) ? p : null;     // first key seen for a device id wins (trust on first use)
}
const sideOf = (p, did) => p.a.did === did ? p.a : p.b.did === did ? p.b : null;
function verifyPairKey(id, did, key) { const p = pairsM.get(String(id || '')); if (!p) return null; const me = sideOf(p, String(did || '')); if (!me || !safeEq(sha256(String(key || '')), me.kh)) return null; return { p, me, other: me === p.a ? p.b : p.a }; }
const isOnline = did => !!(devWS.get(did) && devWS.get(did).size);
function peersFor(did, allowed) {
  const mine = profiles.get(did) || {}, out = [];
  for (const id of pairsOf.get(did) || []) { if (allowed && !allowed.has(id)) continue; const p = pairsM.get(id); if (!p) continue; const other = sideOf(p, did) === p.a ? p.b : p.a, pr = profiles.get(other.did) || {}, on = isOnline(other.did);
    out.push({ id, did: other.did, name: pr.name || other.name, type: pr.type || 'Device', online: on, lastSeen: pr.at || p.at, same: on && !!pr.net && pr.net === mine.net, home: !!pr.home, atHome: on && !!pr.home && pr.net === pr.home }); }
  return out;
}
function pushPeers(did) { const p = profiles.get(did) || {}; for (const w of devWS.get(did) || []) send(w, { t: 'peers', peers: peersFor(did, w.ctx.pairs), me: { home: !!p.home, atHome: !!p.home && p.home === p.net } }); }
function presenceChanged(did) { pushPeers(did); for (const id of pairsOf.get(did) || []) { const p = pairsM.get(id); if (p) pushPeers((sideOf(p, did) === p.a ? p.b : p.a).did); } }
function removePair(id, notify) {
  const p = pairsM.get(id); if (!p) return; pairsM.delete(id);
  for (const x of [p.a.did, p.b.did]) { const st = pairsOf.get(x); if (st) { st.delete(id); if (!st.size) pairsOf.delete(x); } }
  saveDev(); if (notify) for (const x of [p.a.did, p.b.did]) { for (const w of devWS.get(x) || []) { w.ctx.pairs.delete(id); send(w, { t: 'unpaired', id }); } pushPeers(x); }
}
const offerMsg = (s, pairId) => ({ t: 'incoming', token: s.token, pairId, from: s.name, count: s.files.size, size: [...s.files.values()].reduce((a, f) => a + f.size, 0), desc: s.desc, stored: !!s.stored, pin: !!s.pinHash, text: !!s.text, e2e: !!s.e2e, expires: s.expires, now: Date.now() });
function notifyIncoming(s) { for (const t of s.to || []) for (const w of devWS.get(t.did) || []) if (w.ctx.pairs.has(t.id)) send(w, offerMsg(s, t.id)); }
function deliverOffers(did, ws) { for (const s of sessions.values()) { if (s.expires <= Date.now() || !s.to) continue; const t = s.to.find(x => x.did === did); if (t && ws.ctx.pairs.has(t.id) && !s.downloads.has(did) && ![...s.recips.values()].some(r => r.did === did)) send(ws, offerMsg(s, t.id)); } }   // not for offers this device already opened
function hello(ws, req, m) {
  const p = authDev(m.did, m.key); if (!p) return send(ws, { t: 'hello-error', reason: 'identity' });
  const did = String(m.did), set = devWS.get(did) || new Set(); if (set.size >= 6) { try { set.values().next().value.close(); } catch {} }
  p.name = clean(m.name, 40) || p.name; p.type = deviceType(req.headers['user-agent']); p.net = nid(ipOf(req)); p.at = Date.now();
  const allowed = new Set(); for (const x of Array.isArray(m.pairs) ? m.pairs.slice(0, 50) : []) if (verifyPairKey(x && x.id, did, x && x.key)) allowed.add(String(x.id));
  ws.ctx = { role: 'device', did, pairs: allowed }; set.add(ws); devWS.set(did, set); saveDev(); presenceChanged(did); deliverOffers(did, ws);
}
function deviceMsg(ws, m) { const did = ws.ctx.did, p = profiles.get(did); if (!p) return; if (m.t === 'name') { p.name = clean(m.name, 40) || p.name; saveDev(); presenceChanged(did); } else if (m.t === 'ping') p.at = Date.now(); }
function deviceGone(ws) { const did = ws.ctx.did, set = devWS.get(did); if (set) { set.delete(ws); if (!set.size) devWS.delete(did); } const p = profiles.get(did); if (p) { p.at = Date.now(); saveDev(); } presenceChanged(did); }
function pairTrusted(s, m) { const pr = m.pair, did = String(m.did || ''); if (!pr || !s.to) return false; const t = s.to.find(x => x.id === String(pr.id) && x.did === did); if (!t) return false; const v = verifyPairKey(pr.id, did, pr.key); return !!v && v.other.did === s.did; }
setInterval(() => { const n = Date.now(); for (const [k, o] of offers) if (o.exp <= n) { offers.delete(k); offerByCode.delete(o.code); } }, 30000).unref();

loadStored();

function approvedPayload(s, r) { return { t: 'approved', rid: r.rid, key: r.key, files: [...s.files.values()].map(pub), text: s.text, e2e: s.e2e, stored: !!s.stored, senderOnline: !!s.sender, device: s.name, desc: s.desc, expires: s.expires, now: Date.now() }; }

function onMessage(ws, req, m) {
  const c = ws.ctx;
  if (m.t === 'create' && !c) {
    try { const s = createSession(ws, req, m);
      send(ws, { t: 'created', sid: s.sid, token: s.token, code: s.code, codeEnabled: !s.noCode, stored: s.stored, skey: s.skey, expires: s.expires, maxExp: s.maxExp, now: Date.now(), ids: [...s.files.keys()], notified: (s.to || []).map(t => ({ id: t.id, name: t.name, online: isOnline(t.did) })) }); notifyIncoming(s);
    } catch (e) { send(ws, { t: 'error', msg: e.message }); } return;
  }
  if (m.t === 'hello' && !c) return hello(ws, req, m);
  if (m.t === 'resume' && !c) {
    const s = sessions.get(String(m.sid)); if (!s || s.expires <= Date.now() || !safeEq(m.skey, s.skey)) return send(ws, { t: 'expired', reason: s ? 'expired' : (gone(m.sid) ? gone(m.sid).reason : 'lost') });
    s.sender = ws; ws.ctx = { s, role: 'sender' };
    send(ws, { t: 'resumed', expires: s.expires, now: Date.now(), stored: s.stored, stats: statsOf(s), files: [...s.files.values()].map(f => ({ id: f.id, state: f.state })), recips: [...s.recips.values()].map(r => ({ rid: r.rid, name: r.name, device: r.device, did: r.did, status: r.status })) });
    s.files.forEach(f => f.state === 'requested' && send(ws, { t: 'upload', fid: f.id })); return;
  }
  if (m.t === 'join' && !c) {
    if (!hit('jn:' + ipOf(req), 60, 60000)) return send(ws, { t: 'error', msg: 'Too many requests.' });
    const s = live(String(m.token)); if (!s) { const g = gone(m.token); log('join miss:', g ? g.reason : 'unknown token'); return send(ws, { t: 'gone', reason: g ? g.reason : 'unknown' }); }
    const old = m.resume && s.recips.get(String(m.resume.rid));
    if (old && old.key && safeEq(m.resume.key, old.key)) { old.ws = ws; old.status = 'approved'; ws.ctx = { s, role: 'recip', rid: old.rid }; send(ws, approvedPayload(s, old)); send(s.sender, { t: 'status', rid: old.rid, status: 'approved' }); return; }
    const trusted = pairTrusted(s, m);
    const finishJoin = () => {
      if (ws.readyState !== 1 || ws.ctx || !live(String(m.token))) return;
      if (s.stored) for (const [k, x] of s.recips) if (s.recips.size >= 400 && x.status === 'left') s.recips.delete(k);
      if (s.recips.size >= (s.stored ? 500 : 20)) return send(ws, { t: 'error', msg: 'This transfer has too many recipients.' });
          const r = { rid: rnd(9), ws, name: clean(m.name, 40) || 'Device', device: deviceType(req.headers['user-agent']), did: clean(m.did, 64), status: 'pending', key: null };
    s.recips.set(r.rid, r); ws.ctx = { s, role: 'recip', rid: r.rid };
    if (s.stored || trusted) { r.status = 'approved'; r.key = rnd(18); send(ws, approvedPayload(s, r)); send(s.sender, { t: 'joined', rid: r.rid, name: r.name, device: r.device, did: r.did, auto: true }); return; }
    send(ws, { t: 'pending', rid: r.rid, device: s.name, expires: s.expires, now: Date.now() });
    send(s.sender, { t: 'joined', rid: r.rid, name: r.name, device: r.device, did: r.did });
    };
    if (s.pinHash && !trusted) {                               // optional PIN (not for my own paired device): verified server-side with ASYNC scrypt (never blocks other users), 5 tries / 10 min / IP
      const pin = String(m.pin || ''); if (!pin) return send(ws, { t: 'pin-required' });
      if (!hit('pin:' + s.sid + ':' + ipOf(req), 5, 600000)) return send(ws, { t: 'pin-locked' });
      if (ws.joining) return; ws.joining = true;
      crypto.scrypt(pin, s.pinSalt, 32, (err, key) => { ws.joining = false;
        if (err || !safeEq(key.toString('base64url'), s.pinHash)) { log('wrong PIN from', ipOf(req)); return send(ws, { t: 'pin-wrong' }); }
        finishJoin(); });
      return;
    }
    finishJoin(); return;
  }
  if (!c) return;
  if (c.role === 'device') return deviceMsg(ws, m);
  const { s } = c;
  if (s.expires <= Date.now()) return expire(s);
  if (c.role === 'sender') {
    const r = s.recips.get(String(m.rid));
    switch (m.t) {
      case 'approve': if (r && r.status === 'pending') { r.status = 'approved'; r.key = rnd(18); send(r.ws, approvedPayload(s, r)); send(ws, { t: 'status', rid: r.rid, status: 'approved' }); } break;
      case 'deny': if (r) { send(r.ws, { t: 'denied' }); s.recips.delete(r.rid); try { r.ws && r.ws.close(); } catch {} } break;
      case 'kick': if (r) { send(r.ws, { t: 'kicked' }); s.recips.delete(r.rid); try { r.ws && r.ws.close(); } catch {} } break;
      case 'sig': if (r && r.status === 'approved' && m.d && typeof m.d === 'object') send(r.ws, { t: 'sig', d: m.d }); break;
      case 'cancel': expire(s, 'cancelled'); break;
      case 'extend': { const ms = s.stored && m.ms === 86400000 ? 86400000 : 300000, er = extendSession(s, ms); if (er) send(ws, { t: 'error', msg: er }); break; }
    }
  } else {
    const r = s.recips.get(c.rid); if (!r || r.status !== 'approved') return;
    switch (m.t) {
      case 'sig': if (m.d && typeof m.d === 'object') send(s.sender, { t: 'sig', rid: r.rid, d: m.d }); break;
      case 'need': { const f = s.files.get(String(m.fid)); if (!f) break;
        if (f.state === 'ready') send(ws, { t: 'ready', fid: f.id });
        else if (f.state === 'none') { if (!s.sender) send(ws, { t: 'unavailable', fid: f.id }); else { f.state = 'requested'; send(s.sender, { t: 'upload', fid: f.id }); } }
        break; }
      case 'prog': if (m.done && m.fid === 'x' && +m.fdone === +m.ftotal && m.mode !== 'server') record(s, r, [], Math.max(0, +m.bytes || 0), Math.max(1, +m.ftotal || 1));
        send(s.sender, { t: 'prog', rid: r.rid, fid: String(m.fid || '').slice(0, 12), name: clean(m.name, 100), pct: Math.min(100, Math.max(0, +m.pct || 0)), speed: Math.max(0, +m.speed || 0),
        mode: ['direct', 'local', 'relay', 'server', 'connecting'].includes(m.mode) ? m.mode : 'connecting', fdone: +m.fdone || 0, ftotal: +m.ftotal || 0, bytes: Math.max(0, +m.bytes || 0), secs: Math.max(0, +m.secs || 0), done: !!m.done, failed: !!m.failed }); break;
    }
  }
}

/* ---------- HTTP ---------- */
const app = express();
app.disable('x-powered-by'); app.set('trust proxy', TRUST);
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; frame-src blob:; object-src blob:; connect-src 'self' ws: wss:; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()'
  });
  if (TRUST || req.secure) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); hit('api:' + ipOf(req), 600, 60000) ? next() : res.status(429).json({ error: 'rate_limited' }); });

const isLocalHost = h => /^(localhost|127\.|\[::1\])/.test(h || '');
// Connection check used by Settings → "Check connection": shows what the server sees for THIS device (no codes/tokens exposed)
app.get('/api/diag', (req, res) => {
  const ip = ipOf(req), k = netKey(ip), n = Date.now(), all = [...sessions.values()].filter(s => s.expires > n);
  res.json({ now: n, ttl: TTL / 1000, proto: req.protocol, host: req.headers.host, yourIp: ip, yourNetwork: k === 'lan' ? 'local network' : k, activeTransfers: all.length,
    visibleOnYourNetwork: all.filter(s => s.visible && s.net === k).length, hiddenOrElsewhere: all.filter(s => !(s.visible && s.net === k)).length, serverAddresses: isPriv(ip) ? myAddrs() : [] });
});
if (E.BEAM_TEST === '1') app.get('/api/_test/drop', (q, r) => { wss.clients.forEach(w => w.terminate()); r.json({ dropped: true }); });   // test hook only
app.get('/api/health', (q, r) => r.json({ ok: true, sessions: sessions.size, ttl: TTL / 1000, now: Date.now() }));
app.get('/api/config', (req, res) => {
  const lan = [];
  if (isLocalHost(req.hostname)) for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal) lan.push(`${req.protocol}://${a.address}:${PORT}`);
  res.json({ ttl: TTL, maxFile: MAX_FILE, maxSession: MAX_SESSION, maxFiles: MAX_FILES, ice: ICE, lan, publicUrl: PUBLIC, now: Date.now(), stored: { allowed: ALLOW_STORED, min: STORE_MIN_MS, max: STORE_MAX_MS } });
});

app.get('/api/code/:code', (req, res) => {
  const ip = ipOf(req), fk = 'cf:' + ip, b = buckets.get(fk);
  if (b && b.r > Date.now() && b.c >= 10) return res.status(429).json({ error: 'locked' });   // brute-force lockout
  const s = /^\d{6}$/.test(req.params.code) && byCode.get(req.params.code);
  if (!s || s.expires <= Date.now()) { hit(fk, 10, 600000); const was = codeTombs.has(req.params.code) || (s && s.expires <= Date.now());
    log(`code lookup miss from ${ip}:`, was ? 'expired' : 'not found'); return res.status(was ? 410 : 404).json({ error: was ? 'expired' : 'invalid' }); }
  res.json({ token: s.token });
});

app.get('/api/t/:token', (req, res) => {
  const s = live(req.params.token);
  if (!s) { const g = gone(req.params.token) || (byToken.has(String(req.params.token).toLowerCase()) && { reason: 'expired' });
    return g ? res.status(410).json({ error: 'expired', reason: g.reason }) : res.status(404).json({ error: 'unknown' }); }
  res.json({ device: s.name, expires: s.expires, now: Date.now(), pin: !!s.pinHash, e2e: s.e2e, stored: !!s.stored });
});

app.get('/api/nearby', (req, res) => {
  const k = netKey(ipOf(req)), did = String(req.query.did || ''), n = Date.now();
  res.json([...sessions.values()].filter(s => !s.stored && s.visible && s.net === k && s.expires > n && s.did !== did)
    .map(s => ({ token: s.token, name: s.name, type: s.type, desc: s.desc, count: s.files.size, expires: s.expires })));
});

const jsonBody = express.json({ limit: '32kb' });
const owned = (it, res) => { const s = sessions.get(String((it && it.sid) || '')); return s && s.expires > Date.now() && safeEq((it && it.skey) || '', s.skey) ? s : null; };
app.post('/api/my', jsonBody, (req, res) => {       // status of the caller's own transfers (authenticated per item with its secret key)
  if (!hit('my:' + ipOf(req), 120, 60000)) return res.status(429).json({ error: 'rate_limited' });
  const items = Array.isArray(req.body && req.body.items) ? req.body.items.slice(0, 60) : [];
  res.json(items.map(it => { const s = owned(it, res); if (s) return viewOf(s); const g = gone(String((it && it.sid) || '')); return { sid: String((it && it.sid) || '').slice(0, 20), found: false, reason: g ? g.reason : 'unknown' }; }));
});
app.post('/api/my/cancel', jsonBody, (req, res) => { const s = owned(req.body, res); if (!s) return res.status(404).json({ error: 'not_found' }); expire(s, 'cancelled'); res.json({ ok: true }); });   // deletes files immediately
app.post('/api/my/extend', jsonBody, (req, res) => {
  const s = owned(req.body, res); if (!s) return res.status(404).json({ error: 'not_found' }); const ms = +req.body.ms;
  if (!(s.stored ? [3600000, 86400000] : [300000]).includes(ms)) return res.status(400).json({ error: 'bad_duration' });
  const er = extendSession(s, ms); res.json(er ? { ok: false, error: er } : { ok: true, expires: s.expires, now: Date.now() });
});
app.post('/api/pair/start', jsonBody, (req, res) => {                 // device A asks for a pairing code (valid 2 minutes)
  const ip = ipOf(req); if (!hit('ps:' + ip, 10, 600000)) return res.status(429).json({ error: 'rate_limited' });
  const p = authDev(req.body.did, req.body.key); if (!p) return res.status(403).json({ error: 'identity' }); p.name = clean(req.body.name, 40) || p.name;
  let code; do code = String(crypto.randomInt(0, 1e8)).padStart(8, '0'); while (offerByCode.has(code));
  const o = { pid: rnd(12), code, did: String(req.body.did), name: p.name || 'Device', exp: Date.now() + 120000, done: null }; offers.set(o.pid, o); offerByCode.set(code, o); res.json({ pid: o.pid, code, expires: o.exp, now: Date.now() });
});
app.get('/api/pair/offer/:pid', (req, res) => { const o = offers.get(req.params.pid); if (!o || o.exp <= Date.now() || o.done) return res.status(404).json({ error: 'invalid' }); res.json({ name: o.name, expires: o.exp, now: Date.now() }); });
app.post('/api/pair/join', jsonBody, (req, res) => {                  // device B enters the code (or opened the QR link): the pair is created, each side gets its own key
  const ip = ipOf(req); if (!hit('pj:' + ip, 8, 120000)) return res.status(429).json({ error: 'rate_limited' });
  const o = req.body.pid ? offers.get(String(req.body.pid)) : offerByCode.get(String(req.body.code || '').replace(/\D/g, '')); if (!o || o.exp <= Date.now() || o.done) return res.status(404).json({ error: 'invalid' });
  const jp = authDev(req.body.did, req.body.key); if (!jp) return res.status(403).json({ error: 'identity' }); const did = String(req.body.did); if (did === o.did) return res.status(400).json({ error: 'same_device' });
  for (const id of [...(pairsOf.get(o.did) || [])]) { const q = pairsM.get(id); if (q && sideOf(q, did)) removePair(id, true); }
  const id = rnd(12), ka = rnd(24), kb = rnd(24), bname = clean(req.body.name, 40) || jp.name || 'Device'; jp.name = bname;
  const pair = { id, a: { did: o.did, name: o.name, kh: sha256(ka) }, b: { did, name: bname, kh: sha256(kb) }, at: Date.now() }; pairsM.set(id, pair);
  for (const x of [o.did, did]) (pairsOf.get(x) || pairsOf.set(x, new Set()).get(x)).add(id);
  o.done = { pair: { id, key: ka, partner: { did, name: bname } } }; offerByCode.delete(o.code); saveDev(); log(`devices paired: ${o.name} <-> ${bname}`);
  res.json({ ok: true, pair: { id, key: kb, partner: { did: o.did, name: o.name } } });
});
app.post('/api/pair/wait', jsonBody, (req, res) => {                  // device A collects its key once B has joined
  const o = offers.get(String(req.body.pid || '')); if (!o) return res.json({ done: false, expired: true }); if (!authDev(req.body.did, req.body.key, false) || String(req.body.did) !== o.did) return res.status(403).json({ error: 'identity' });
  if (o.done) { offers.delete(o.pid); return res.json({ done: true, pair: o.done.pair }); } if (o.exp <= Date.now()) { offers.delete(o.pid); offerByCode.delete(o.code); return res.json({ done: false, expired: true }); } res.json({ done: false });
});
app.post('/api/pair/unpair', jsonBody, (req, res) => { const v = verifyPairKey(req.body.id, req.body.did, req.body.key); if (!v) return res.status(404).json({ error: 'not_found' }); removePair(v.p.id, true); res.json({ ok: true }); });
app.post('/api/dev/home', jsonBody, (req, res) => {                   // "this network is my home": only a salted hash of it is stored
  if (!hit('dv:' + ipOf(req), 60, 60000)) return res.status(429).json({ error: 'rate_limited' }); const p = authDev(req.body.did, req.body.key); if (!p) return res.status(403).json({ error: 'identity' });
  p.net = nid(ipOf(req)); p.home = req.body.set ? p.net : null; p.at = Date.now(); saveDev(); presenceChanged(String(req.body.did)); res.json({ ok: true, home: !!p.home });
});
app.post('/api/dev/me', jsonBody, (req, res) => { if (!hit('dv:' + ipOf(req), 60, 60000)) return res.status(429).json({ error: 'rate_limited' }); const p = authDev(req.body.did, req.body.key); if (!p) return res.status(403).json({ error: 'identity' }); res.json({ home: !!p.home, atHome: !!p.home && p.home === nid(ipOf(req)), name: p.name }); });
app.get('/api/qr.png', async (req, res) => {
  const u = String(req.query.u || '');
  if (!/^https?:\/\/[^/\s]{1,100}\/(r|pair)\/[A-Za-z0-9_-]{16,40}(#k=[A-Za-z0-9_-]{20,64})?$/.test(u)) return res.sendStatus(400);
  res.type('png').send(await QRCode.toBuffer(u, { width: 512, margin: 2, errorCorrectionLevel: 'M' }));
});

// Sender streams a file to temp storage ONLY when a recipient needs the server fallback. Stored once, shared by all recipients.
app.put('/api/s/:token/up/:fid', (req, res) => {
  const s = live(req.params.token); if (!s) return res.sendStatus(410);
  if (!safeEq(req.headers['x-sender-key'] || '', s.skey)) return res.sendStatus(403);
  const f = s.files.get(req.params.fid); if (!f) return res.sendStatus(404);
  if (s.e2e) return res.sendStatus(400);
  if (f.state === 'ready' || f.state === 'uploading') return res.sendStatus(409);
  f.state = 'uploading';
  const p = path.join(s.dir, f.id), out = fs.createWriteStream(p, { mode: 0o600 }); let n = 0, done = false;
  const fail = () => { if (done) return; done = true; out.destroy(); fs.rm(p, { force: true }, () => {}); f.state = 'none';
    s.recips.forEach(r => send(r.ws, { t: 'unavailable', fid: f.id })); };
  req.on('data', c => { n += c.length; if (n > f.size) { fail(); res.status(413).end(); req.destroy(); } });
  req.on('aborted', fail); out.on('error', fail);
  out.on('finish', () => {
    if (done) return; if (n !== f.size) { fail(); return res.sendStatus(400); }
    done = true; f.state = 'ready'; f.path = p; s.recips.forEach(r => r.status === 'approved' && send(r.ws, { t: 'ready', fid: f.id })); persist(s); res.sendStatus(204);
  });
  req.pipe(out);
});

// End-to-end encrypted relay: the browser encrypts and uploads ciphertext in sequential parts; the server never sees the key.
app.put('/api/s/:token/part/:fid', (req, res) => {
  const s = live(req.params.token); if (!s) return res.sendStatus(410);
  if (!safeEq(req.headers['x-sender-key'] || '', s.skey)) return res.sendStatus(403);
  const f = s.files.get(req.params.fid); if (!f || !s.e2e) return res.sendStatus(404);
  const i = +req.query.i, last = req.query.last === '1', cap = f.size * 1.02 + 2 * 1048576;
  if (!Number.isInteger(i) || i < 0 || f.state === 'ready') return res.sendStatus(409);
  if (i === 0) { if (f.state === 'uploading') return res.sendStatus(409); f.state = 'uploading'; f.nextPart = 0; f.got = 0; f.path = path.join(s.dir, f.id); f.out = fs.createWriteStream(f.path, { mode: 0o600 });
    f.out.on('error', () => abort(f, s)); }
  else if (f.state !== 'uploading' || i !== f.nextPart) return res.sendStatus(409);
  let n = 0; req.on('data', c => { n += c.length; f.got += c.length; if (n > 17 * 1048576 || f.got > cap) { abort(f, s); res.status(413).end(); req.destroy(); } });
  req.on('aborted', () => abort(f, s));
  req.on('end', () => { if (f.state !== 'uploading') return; f.nextPart++;
    if (!last) return res.sendStatus(204);
    f.out.end(() => { f.state = 'ready'; f.out = null; s.recips.forEach(r => r.status === 'approved' && send(r.ws, { t: 'ready', fid: f.id })); persist(s); res.sendStatus(204); }); });
  req.pipe(f.out, { end: false });
});
function abort(f, s) { if (f.state !== 'uploading') return; try { f.out && f.out.destroy(); } catch {} f.out = null; fs.rm(f.path || '', { force: true }, () => {}); f.state = 'none'; s.recips.forEach(r => send(r.ws, { t: 'unavailable', fid: f.id })); }

function authRecipient(req, res) {
  const s = live(req.params.token); if (!s) { res.sendStatus(410); return null; }
  const k = String(req.query.k || ''), r = [...s.recips.values()].find(r => r.status === 'approved' && r.key && safeEq(r.key, k));
  if (!r) { res.sendStatus(403); return null; } return { s, r };
}
app.get('/api/s/:token/f/:fid', (req, res) => {
  const a = authRecipient(req, res); if (!a) return;
  const f = a.s.files.get(req.params.fid); if (!f || f.state !== 'ready') return res.sendStatus(404);
  res.set({ 'Content-Disposition': cd(f.name), 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.on('finish', () => { if (res.statusCode >= 300) return; const cr = String(res.getHeader('Content-Range') || '').match(/-(\d+)\/(\d+)$/);   // count only complete deliveries (a final ranged chunk counts too)
    if (res.statusCode === 200 || (cr && +cr[1] === +cr[2] - 1)) { send(a.s.sender, { t: 'dl', rid: a.r.rid, name: f.name }); record(a.s, a.r, [f.name], f.size, 1); } });
  res.sendFile(f.path, { dotfiles: 'allow' });
});
app.get('/api/s/:token/zip', (req, res) => {
  const a = authRecipient(req, res); if (!a) return;
  if (a.s.e2e) return res.status(409).send('ZIP is not available for end-to-end encrypted transfers');
  const list = String(req.query.ids || '').split(',').map(i => a.s.files.get(i)).filter(f => f && f.state === 'ready');
  if (!list.length) return res.sendStatus(404);
  res.set({ 'Content-Disposition': cd('Beam-files.zip'), 'Content-Type': 'application/zip', 'Cache-Control': 'no-store' });
  const z = archiver('zip', { store: true }), used = new Set(); z.on('error', () => res.destroy()); z.pipe(res);
  list.forEach(f => { let nm = f.name, i = 1; while (used.has(nm)) nm = f.name.replace(/(\.[^.]*)?$/, ` (${i++})$1`); used.add(nm); z.file(f.path, { name: nm }); });
  res.on('finish', () => { send(a.s.sender, { t: 'dl', rid: a.r.rid, name: 'ZIP archive (' + list.length + ' files)' }); record(a.s, a.r, list.map(f => f.name), list.reduce((x, f) => x + f.size, 0), list.length); });
  z.finalize();
});

const ROOT = __dirname, zlib = require('zlib');
// Static files are compressed ONCE (brotli + gzip) and then served from memory: no per-request CPU, tiny transfers, 304 via ETag.
const AC = new Map();
function asset(file, compress) {
  const st = fs.statSync(file); let a = AC.get(file);
  if (!a || a.m !== st.mtimeMs) { const buf = fs.readFileSync(file); a = { m: st.mtimeMs, buf, etag: '"' + crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16) + '"',
    br: compress ? zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length } }) : null, gz: compress ? zlib.gzipSync(buf, { level: 9 }) : null }; AC.set(file, a); }
  return a;
}
function serveAsset(req, res, file, type, cache, compress = true) {
  let a; try { a = asset(file, compress); } catch { return res.sendStatus(404); }
  res.set({ 'Content-Type': type, ETag: a.etag, 'Cache-Control': cache, Vary: 'Accept-Encoding' });
  if (req.headers['if-none-match'] === a.etag) return res.status(304).end();
  const ae = req.headers['accept-encoding'] || ''; let body = a.buf;
  if (compress && /\bbr\b/.test(ae) && a.br.length < body.length) { res.set('Content-Encoding', 'br'); body = a.br; } else if (compress && /\bgzip\b/.test(ae) && a.gz.length < body.length) { res.set('Content-Encoding', 'gzip'); body = a.gz; }
  res.set('Content-Length', body.length); res.end(req.method === 'HEAD' ? undefined : body);
}
const JS = 'text/javascript; charset=utf-8', NOCACHE = 'no-cache';
app.get('/vendor/jsqr.js', (q, r) => serveAsset(q, r, require.resolve('jsqr'), JS, 'public, max-age=604800'));
app.get('/sw.js', (q, r) => { r.set('Service-Worker-Allowed', '/'); serveAsset(q, r, path.join(ROOT, 'sw.js'), JS, NOCACHE); });
app.get('/manifest.webmanifest', (q, r) => serveAsset(q, r, path.join(ROOT, 'manifest.webmanifest'), 'application/manifest+json', 'public, max-age=3600'));
app.get('/dist/:f', (q, r) => /^[\w.-]+\.(js|css)$/.test(q.params.f) ? serveAsset(q, r, path.join(ROOT, 'dist', q.params.f), q.params.f.endsWith('.css') ? 'text/css; charset=utf-8' : JS, 'public, max-age=31536000, immutable') : r.sendStatus(404));   // content-hashed => cache forever
app.get('/icons/:f', (q, r) => /^[\w.-]+\.png$/.test(q.params.f) ? serveAsset(q, r, path.join(ROOT, 'icons', q.params.f), 'image/png', 'public, max-age=604800', false) : r.sendStatus(404));
app.post('/share', (q, r) => r.redirect(303, '/send'));   // normally intercepted by the service worker (Android share target)
app.get(['/', '/send', '/receive', '/transfers', '/devices', '/pair/:pid', '/r/:token'], (q, r) => serveAsset(q, r, path.join(ROOT, 'index.html'), 'text/html; charset=utf-8', NOCACHE));
app.use((q, r) => r.status(404).send('Not found'));

/* ---------- server + WebSocket ---------- */
const tls = E.TLS_CERT && E.TLS_KEY && fs.existsSync(E.TLS_CERT) && fs.existsSync(E.TLS_KEY);
const server = tls ? https.createServer({ cert: fs.readFileSync(E.TLS_CERT), key: fs.readFileSync(E.TLS_KEY) }, app) : http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2 * 1024 * 1024,
  verifyClient: ({ origin, req }) => { if (!origin) return true; try { return new URL(origin).host === req.headers.host; } catch { return false; } } });
wss.on('error', () => {});   // the HTTP server's own 'error' handler reports startup problems (e.g. port in use)
wss.on('connection', (ws, req) => {
  ws.alive = true; ws.on('pong', () => ws.alive = true); let msgs = 0; const rl = setInterval(() => msgs = 0, 1000);
  ws.on('message', d => { if (++msgs > 200) return; let m; try { m = JSON.parse(d); } catch { return; } if (m && typeof m === 'object') try { onMessage(ws, req, m); } catch (e) { console.error(e); } });
  ws.on('close', () => { clearInterval(rl); const c = ws.ctx; if (!c) return;
    if (c.role === 'device') return deviceGone(ws);
    if (c.role === 'sender' && c.s.sender === ws) { c.s.sender = null; c.s.recips.forEach(r => send(r.ws, { t: 'sender-offline' })); }
    if (c.role === 'recip') { const r = c.s.recips.get(c.rid); if (r && r.ws === ws) { r.ws = null; if (r.status === 'pending') c.s.recips.delete(r.rid); else r.status = 'left'; send(c.s.sender, { t: 'left', rid: c.rid }); } } });
});
setInterval(() => wss.clients.forEach(w => { if (!w.alive) return w.terminate(); w.alive = false; w.ping(); }), 30000).unref();

process.on('uncaughtException', e => log('uncaught error (server kept running):', e && e.stack || e));
process.on('unhandledRejection', e => log('unhandled rejection (server kept running):', e && e.stack || e));
server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.error(`\n  ERROR: port ${PORT} is already in use — another Beam (or another program) is running on it.\n  Close that window/process first (sessions live in memory, so two copies would not see each other's codes),\n  or start this one on a different port, e.g.  PORT=3001 npm start   (Windows: set PORT=3001 && npm start)\n`);
  else console.error(e);
  process.exit(1);
});
if (require.main === module) server.listen(PORT, () => {
  const proto = tls ? 'https' : 'http'; if (TTL !== 300000) console.log(`  WARNING: SESSION_TTL_SECONDS is set, sessions last ${TTL / 1000}s (not 5 minutes)`);
  console.log(`\n  Beam running (${tls ? 'HTTPS' : 'HTTP'}) — session TTL ${TTL / 1000}s\n  Local:   ${proto}://localhost:${PORT}`);
  for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal) console.log(`  Network: ${proto}://${a.address}:${PORT}   <- open this on your other devices`);
  if (!tls) console.log('\n  Note: camera scanning / install / save-to-disk need HTTPS on other devices. See README (npm run cert).\n');
});
module.exports = { server, sessions };
