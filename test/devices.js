/* Integration test: permanently paired devices (pairing keys, presence, "at home", send-to-my-device with auto approval, persistence). Real server processes. */
const { spawn } = require('child_process'), WebSocket = require('ws'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const PORT = 3530, H = `http://127.0.0.1:${PORT}`, DATA = path.join(os.tmpdir(), 'beam-devices-test'), sleep = ms => new Promise(r => setTimeout(r, ms)); let child; const ok = m => console.log('  ✓', m);
async function start(extra = {}) { child = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { PATH: process.env.PATH, PORT, DATA_DIR: DATA, TMP_DIR: DATA + '-tmp', ...extra } });
  await new Promise((res, rej) => { child.stdout.on('data', d => /Beam running/.test(d) && res()); child.on('exit', c => rej(new Error('server exited ' + c))); setTimeout(() => rej(new Error('start timeout')), 8000); }); }
const stop = async () => { child.kill('SIGKILL'); await sleep(300); };
const ident = () => ({ did: crypto.randomBytes(12).toString('hex'), key: crypto.randomBytes(18).toString('base64url') });
const j = (p, body) => fetch(H + p, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}).then(async r => ({ status: r.status, body: await r.json().catch(() => null) }));
const ws = (ip) => new Promise(r => { const w = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, ip ? { headers: { 'x-forwarded-for': ip } } : {}); w.q = []; w.waiters = {}; w.on('message', d => { const m = JSON.parse(d); w.q.push(m); (w.waiters[m.t] || []).splice(0).forEach(f => f(m)); });
  w.next = (t, ms = 3000) => new Promise((res, rej) => { const i = w.q.findIndex(x => x.t === t); if (i >= 0) return res(w.q.splice(i, 1)[0]); (w.waiters[t] = w.waiters[t] || []).push(m => { const k = w.q.indexOf(m); if (k >= 0) w.q.splice(k, 1); res(m); }); setTimeout(() => rej(new Error('timeout waiting for ' + t)), ms); });
  w.sendj = o => w.send(JSON.stringify(o)); w.on('open', () => r(w)); });
async function pairUp(A, B, an, bn) { const s = (await j('/api/pair/start', { ...A, name: an })).body; const jn = await j('/api/pair/join', { ...B, name: bn, code: s.code }); const wt = await j('/api/pair/wait', { ...A, pid: s.pid }); return { s, jn, wt, pa: wt.body.pair, pb: jn.body.pair }; }
const device = async (I, name, pairs, ip) => { const w = await ws(ip); w.sendj({ t: 'hello', ...I, name, pairs }); return w; };
(async () => {
  fs.rmSync(DATA, { recursive: true, force: true }); await start();
  const A = ident(), B = ident(), C = ident();
  assert.strictEqual((await j('/api/pair/start', { did: 'x', key: 'short', name: 'n' })).status, 403); ok('weak/invalid device identity rejected');
  const P = await pairUp(A, B, "Andrei's laptop", "Andrei's S25"); assert(P.jn.body.ok && P.wt.body.done); assert(P.pa.id === P.pb.id && P.pa.key !== P.pb.key); assert.strictEqual(P.pa.partner.name, "Andrei's S25"); assert.strictEqual(P.pb.partner.name, "Andrei's laptop"); ok('pair with a one-time code: each side gets its own key and sees the other\'s device name');
  assert.strictEqual((await j('/api/pair/join', { ...C, name: 'c', code: P.s.code })).status, 404); ok('a pairing code works only once');
  const s2 = (await j('/api/pair/start', { ...A, name: 'x' })).body; assert.strictEqual((await j('/api/pair/join', { ...A, name: 'x', code: s2.code })).status, 400); ok('a device cannot pair with itself');
  // presence
  const wa = await device(A, "Andrei's laptop", [{ id: P.pa.id, key: P.pa.key }]); let pe = await wa.next('peers'); assert.strictEqual(pe.peers[0].online, false); ok('laptop sees its paired phone as OFFLINE');
  const wb = await device(B, "Andrei's S25", [{ id: P.pb.id, key: P.pb.key }]); await wb.next('peers'); pe = await wa.next('peers'); assert(pe.peers[0].online && pe.peers[0].name === "Andrei's S25" && pe.peers[0].same === true); ok('phone connects: laptop is told at once — name "Andrei\'s S25", online, same network');
  const bad = await ws(); bad.sendj({ t: 'hello', did: B.did, key: 'x'.repeat(24), name: 'evil', pairs: [] }); assert.strictEqual((await bad.next('hello-error')).reason, 'identity'); ok('someone claiming the phone\'s id with another key is rejected (identity is key-bound)');
  const bad2 = await device(C, 'Stranger', [{ id: P.pa.id, key: P.pa.key }]); const sp = await bad2.next('peers'); assert.strictEqual(sp.peers.length, 0); ok('a stranger presenting the pair id/key (not his) learns nothing'); bad2.close();
  // home network
  assert.deepStrictEqual((await j('/api/dev/me', B)).body.home, false); let hm = await j('/api/dev/home', { ...B, set: true }); assert(hm.body.home); pe = await wa.next('peers'); assert(pe.peers[0].home && pe.peers[0].atHome); assert((await j('/api/dev/me', B)).body.atHome); ok('phone marks this network as HOME: laptop sees the phone "at home"');
  assert.strictEqual((await j('/api/dev/home', { did: B.did, key: 'y'.repeat(24), set: true })).status, 403); ok('only the device itself can change its home network');
  await sleep(1100); assert(!JSON.stringify(fs.readFileSync(path.join(DATA, 'devices.json'), 'utf8')).includes('127.0.0.1')); ok('no IP address is ever written to disk (only a salted network hash)');
  // send to my device: live session, auto-approved, PIN skipped
  const S = await ws(); S.sendj({ t: 'create', name: "Andrei's laptop", did: A.did, pin: '4321', to: [{ id: P.pa.id, key: P.pa.key }], files: [{ name: 'a.txt', size: 3, type: 'text/plain' }] }); const cr = await S.next('created'); assert(cr.notified[0].online);
  const inc = await wb.next('incoming'); assert.strictEqual(inc.token, cr.token); assert.strictEqual(inc.pairId, P.pa.id); assert.strictEqual(inc.from, "Andrei's laptop"); assert(inc.pin && inc.count === 1); ok('phone gets an "incoming" offer instantly (who, how many files, token)');
  const R = await ws(); R.sendj({ t: 'join', token: cr.token, did: B.did, name: "Andrei's S25", pair: { id: P.pb.id, key: P.pb.key } }); const ap = await Promise.race([R.next('approved'), R.next('pending')]); assert.strictEqual(ap.t, 'approved'); const jd = await S.next('joined'); assert(jd.auto); ok('paired phone is approved WITHOUT any tap and without the PIN; sender is told it joined automatically');
  const R2 = await ws(); R2.sendj({ t: 'join', token: cr.token, did: B.did, name: 'Impostor', pair: { id: P.pb.id, key: 'z'.repeat(24) } }); assert.strictEqual((await Promise.race([R2.next('approved'), R2.next('pending'), R2.next('pin-required')])).t, 'pin-required'); ok('a forged pair key gets no shortcut (PIN still required)');
  const R3 = await ws(); R3.sendj({ t: 'join', token: cr.token, did: C.did, name: 'Other', pair: { id: P.pb.id, key: P.pb.key } }); assert.strictEqual((await Promise.race([R3.next('approved'), R3.next('pending'), R3.next('pin-required')])).t, 'pin-required'); ok('the pair key only works for the device it belongs to');
  const S2 = await ws(); S2.sendj({ t: 'create', name: 'x', did: A.did, to: [{ id: P.pa.id, key: 'q'.repeat(24) }], files: [{ name: 'b', size: 1 }] }); await S2.next('created'); await sleep(300); assert(!wb.q.some(m => m.t === 'incoming')); ok('offers can only be sent to devices you are really paired with');
  // offline replay (stored)
  wb.close(); await sleep(300); pe = await wa.next('peers'); assert.strictEqual(pe.peers[0].online, false); ok('phone leaves: laptop sees it offline again');
  const S3 = await ws(); S3.sendj({ t: 'create', name: "Andrei's laptop", did: A.did, stored: true, duration: 3600000, to: [{ id: P.pa.id, key: P.pa.key }], files: [{ name: 'later.txt', size: 2 }] }); const c3 = await S3.next('created'); assert(!c3.notified[0].online);
  const wb2 = await device(B, "Andrei's S25", [{ id: P.pb.id, key: P.pb.key }]); const rep = await wb2.next('incoming'); assert.strictEqual(rep.token, c3.token); assert(rep.stored); ok('phone was offline: when it comes back it receives the pending offer');
  // persistence across restart
  await sleep(1100); await stop(); await start(); const wa2 = await device(A, "Andrei's laptop", [{ id: P.pa.id, key: P.pa.key }]); pe = await wa2.next('peers'); assert.strictEqual(pe.peers.length, 1); assert.strictEqual(pe.peers[0].name, "Andrei's S25"); ok('after a SERVER RESTART the pairing and device names are still there');
  const bad3 = await ws(); bad3.sendj({ t: 'hello', did: A.did, key: 'w'.repeat(24), name: 'evil', pairs: [] }); assert.strictEqual((await bad3.next('hello-error')).reason, 'identity'); ok('...and device identities are still bound to their keys');
  const wb3 = await device(B, "Andrei's S25", [{ id: P.pb.id, key: P.pb.key }]); await wb3.next('peers'); await wa2.next('peers'); const rest = await wb3.next('incoming'); assert(rest.stored); ok('...and the stored offer survived too');
  // unpair
  assert.strictEqual((await j('/api/pair/unpair', { id: P.pa.id, did: A.did, key: 'bad'.repeat(8) })).status, 404); const up = await j('/api/pair/unpair', { id: P.pa.id, did: A.did, key: P.pa.key }); assert(up.body.ok); assert.strictEqual((await wb3.next('unpaired')).id, P.pa.id); ok('either side can unpair (with its key); the partner is told immediately');
  pe = await wa2.next('peers'); assert.strictEqual(pe.peers.length, 0); ok('...and the device list is empty on both sides');
  // ---- different networks (simulated public IPs behind a proxy): "same network", "at home", "away"
  await stop(); await start({ TRUST_PROXY: '1' });
  const hj = (p, body, ip) => fetch(H + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) }).then(r => r.json());
  const X = ident(), Y = ident(); const sx = await hj('/api/pair/start', { ...X, name: 'Laptop' }, '1.1.1.1'); const jy = await hj('/api/pair/join', { ...Y, name: "Andrei's S25", code: sx.code }, '8.8.8.8'); const wx = await hj('/api/pair/wait', { ...X, pid: sx.pid }, '1.1.1.1');
  const wX = await device(X, 'Laptop', [{ id: wx.pair.id, key: wx.pair.key }], '1.1.1.1'); await wX.next('peers'); const wY = await device(Y, "Andrei's S25", [{ id: jy.pair.id, key: jy.pair.key }], '8.8.8.8'); await wY.next('peers'); pe = await wX.next('peers');
  assert(pe.peers[0].online && pe.peers[0].same === false && pe.peers[0].atHome === false); ok('different public IPs: phone is online but NOT on the laptop\'s network and not at home');
  await hj('/api/dev/home', { ...Y, set: true }, '8.8.8.8'); pe = await wX.next('peers'); assert(pe.peers[0].atHome === true && pe.peers[0].same === false); ok('phone marks 8.8.8.8 as home: laptop (elsewhere) sees the phone "At home"');
  wY.close(); await wX.next('peers'); const wY2 = await device(Y, "Andrei's S25", [{ id: jy.pair.id, key: jy.pair.key }], '9.9.9.9'); await wY2.next('peers'); pe = await wX.next('peers'); assert(pe.peers[0].online && pe.peers[0].atHome === false); ok('phone reconnects from another network (9.9.9.9): online but no longer "at home"');
  wY2.close(); await wX.next('peers'); const wY3 = await device(Y, "Andrei's S25", [{ id: jy.pair.id, key: jy.pair.key }], '8.8.8.8'); await wY3.next('peers'); pe = await wX.next('peers'); assert(pe.peers[0].atHome === true); ok('back on the home network: "At home" again');
  const wX2 = await device(X, 'Laptop', [{ id: wx.pair.id, key: wx.pair.key }], '8.8.8.8'); const pe2 = await wX2.next('peers'); assert(pe2.peers[0].same === true); ok('laptop also joins that network: "On your network"'); await sleep(1100);
  const saved = fs.readFileSync(path.join(DATA, 'devices.json'), 'utf8'); assert(!/8\.8\.8\.8|9\.9\.9\.9|1\.1\.1\.1/.test(saved)); ok('none of those IP addresses were written to disk');
  // brute force on pairing codes
  const s3 = (await j('/api/pair/start', { ...A, name: 'x' })).body; let last; for (let i = 0; i < 10; i++) last = (await j('/api/pair/join', { ...C, name: 'c', code: '1' + String(i).padStart(7, '0') })).status; assert.strictEqual(last, 429); ok('guessing pairing codes is rate limited');
  await stop(); fs.rmSync(DATA, { recursive: true, force: true }); fs.rmSync(DATA + '-tmp', { recursive: true, force: true }); console.log('\nDEVICES ALL PASSED'); process.exit(0);
})().catch(async e => { console.error('FAIL', e); try { await stop(); } catch {} process.exit(1); });
