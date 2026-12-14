/* Integration test for "stored" transfers (valid up to 7 days, work while the sender is offline). Runs real server processes. */
const { spawn } = require('child_process'), WebSocket = require('ws'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const PORT = 3520, H = `http://127.0.0.1:${PORT}`, DATA = path.join(os.tmpdir(), 'beam-stored-test'), sleep = ms => new Promise(r => setTimeout(r, ms));
let child; const ok = m => console.log('  ✓', m);
async function start(env = {}) { child = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { PATH: process.env.PATH, PORT, DATA_DIR: DATA, TMP_DIR: DATA + '-tmp', STORED_MIN_MS: '1000', MAX_STORED_MB: '5', ...env } });
  await new Promise((res, rej) => { child.stdout.on('data', d => /Beam running/.test(d) && res()); child.on('exit', c => rej(new Error('server exited ' + c))); setTimeout(() => rej(new Error('start timeout')), 8000); }); }
const stop = async () => { child.kill('SIGKILL'); await sleep(300); };
const ws = () => new Promise(r => { const w = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); w.q = []; w.waiters = {}; w.on('message', d => { const m = JSON.parse(d); w.waiters[m.t] ? (w.waiters[m.t](m), delete w.waiters[m.t]) : w.q.push(m); });
  w.next = t => new Promise(r => { const i = w.q.findIndex(x => x.t === t); if (i >= 0) return r(w.q.splice(i, 1)[0]); w.waiters[t] = r; }); w.sendj = o => w.send(JSON.stringify(o)); w.on('open', () => r(w)); });
const j = (p, body) => fetch(H + p, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}).then(async r => ({ status: r.status, body: await r.json().catch(() => null) }));
const create = async (o = {}) => { const w = await ws(); w.sendj({ t: 'create', name: 'Owner', stored: true, duration: 3600000, files: [{ name: 'a.txt', size: 11, type: 'text/plain' }], ...o }); const m = await Promise.race([w.next('created'), w.next('error')]); return { w, m }; };
const upload = (m, fid, data) => fetch(`${H}/api/s/${m.token}/up/${fid}`, { method: 'PUT', headers: { 'x-sender-key': m.skey }, body: data });
const join = async (token, o = {}) => { const w = await ws(); w.sendj({ t: 'join', token, name: 'Guest', did: o.did || 'd' + Math.random(), pin: o.pin }); const m = await Promise.race([w.next('approved'), w.next('pending'), w.next('pin-required'), w.next('pin-wrong'), w.next('gone'), w.next('error')]); return { w, m }; };
(async () => {
  fs.rmSync(DATA, { recursive: true, force: true }); await start();
  const body = Buffer.from('hello world');
  // --- creation rules
  let r = await create({ duration: 500 }); assert.strictEqual(r.m.t, 'error'); r = await create({ duration: 8 * 864e5 }); assert.strictEqual(r.m.t, 'error'); ok('duration must be within 1 s..7 days (min lowered for tests); 8 days rejected');
  r = await create({ files: [{ name: 'big', size: 6 * 1048576 }] }); assert.strictEqual(r.m.t, 'error'); ok('server storage quota enforced');
  const A = await create(); assert.strictEqual(A.m.t, 'created'); assert(A.m.stored && A.m.codeEnabled === false); assert.strictEqual((await j('/api/code/' + A.m.code)).status, 404); ok('stored transfer without PIN: 6-digit code is disabled (guessable)');
  assert.strictEqual((await upload(A.m, 'f0', body)).status, 204); ok('sender uploads the file to the server');
  assert.strictEqual((await j('/api/nearby')).body.length, 0); ok('stored transfers are never listed under Nearby');
  A.w.close(); await sleep(300);       // sender goes OFFLINE
  // --- recipients while the sender is offline: no approval needed
  const R1 = await join(A.m.token, { did: 'person1' }); assert.strictEqual(R1.m.t, 'approved'); assert(R1.m.stored && R1.m.files[0].ready && R1.m.senderOnline === false); ok('recipient joins with the sender offline: no approval, file is ready');
  let dl = await fetch(`${H}/api/s/${A.m.token}/f/f0?k=${R1.m.key}`); assert.deepStrictEqual(Buffer.from(await dl.arrayBuffer()), body); ok('download works while the sender is offline (byte-identical)');
  await sleep(300); const R2 = await join(A.m.token, { did: 'person2' }); await (await fetch(`${H}/api/s/${A.m.token}/f/f0?k=${R2.m.key}`)).arrayBuffer(); await (await fetch(`${H}/api/s/${A.m.token}/f/f0?k=${R1.m.key}`)).arrayBuffer(); await sleep(300);
  let my = (await j('/api/my', { items: [{ sid: A.m.sid, skey: A.m.skey }, { sid: A.m.sid, skey: 'wrong' }] })).body;
  assert.strictEqual(my[0].found, true); assert.strictEqual(my[0].stats.people, 2); assert.strictEqual(my[0].stats.files, 3); assert.strictEqual(my[1].found, false); ok('stats: 2 people, 3 file downloads (same person twice counts once as a person); wrong key reveals nothing');
  R1.w.close(); R2.w.close();
  // --- extension
  const e0 = my[0].expires; let ex = await j('/api/my/extend', { sid: A.m.sid, skey: A.m.skey, ms: 86400000 }); assert(ex.body.ok && ex.body.expires - e0 === 86400000); ok('+1 day extension');
  assert.strictEqual((await j('/api/my/extend', { sid: A.m.sid, skey: A.m.skey, ms: 12345 })).status, 400); ok('arbitrary extension values rejected');
  assert.strictEqual((await j('/api/my/extend', { sid: A.m.sid, skey: 'nope', ms: 86400000 })).status, 404); ok('extension needs the owner key');
  // --- PIN makes the code usable
  const P = await create({ pin: '4321' }); assert(P.m.codeEnabled); assert.strictEqual((await j('/api/code/' + P.m.code)).status, 200); ok('stored + PIN: code works');
  assert.strictEqual((await join(P.m.token)).m.t, 'pin-required'); assert.strictEqual((await join(P.m.token, { pin: '0000' })).m.t, 'pin-wrong'); assert.strictEqual((await join(P.m.token, { pin: '4321' })).m.t, 'approved'); ok('PIN enforced for stored transfers');
  // --- live transfers unchanged
  const L = await ws(); L.sendj({ t: 'create', name: 'x', files: [{ name: 'l', size: 1 }] }); const lm = await L.next('created'); assert(!lm.stored && lm.codeEnabled && lm.expires - lm.now <= 300000 + 50); ok('normal live transfers are unchanged (5 minutes, code enabled)');
  // --- persistence across a server restart
  const B2 = await create({ files: [{ name: 'b.txt', size: 5 }, { name: 'c.txt', size: 5 }] }); await upload(B2.m, 'f0', Buffer.from('bbbbb')); B2.w.close(); await sleep(700);   // f1 never uploaded
  await stop(); assert(fs.existsSync(path.join(DATA, A.m.sid, 'meta.json'))); await start();
  assert.strictEqual((await j('/api/t/' + A.m.token)).status, 200); ok('after a SERVER RESTART the transfer is still there');
  const R3 = await join(A.m.token, { did: 'person3' }); assert.strictEqual(R3.m.t, 'approved'); dl = await fetch(`${H}/api/s/${A.m.token}/f/f0?k=${R3.m.key}`); assert.deepStrictEqual(Buffer.from(await dl.arrayBuffer()), body); ok('...and its file is still downloadable');
  await sleep(400); my = (await j('/api/my', { items: [{ sid: A.m.sid, skey: A.m.skey }, { sid: B2.m.sid, skey: B2.m.skey }] })).body; assert.strictEqual(my[0].stats.people, 3); assert(my[0].expires - e0 === 86400000); ok('...with its download statistics (now 3 people) and extended expiry');
  assert.deepStrictEqual(my[1].files.map(f => f.state), ['ready', 'none']); ok('partially uploaded transfer: finished file kept, unfinished one can be re-uploaded');
  const w2 = await ws(); w2.sendj({ t: 'resume', sid: A.m.sid, skey: A.m.skey }); const rs = await w2.next('resumed'); assert(rs.stored && rs.stats.people === 3); ok('owner can reconnect (resume) after the restart and sees the stats'); w2.close();
  assert.strictEqual((await upload(B2.m, 'f1', Buffer.from('ccccc'))).status, 204); ok('missing file uploaded later (after restart)');
  // --- cancel deletes everything at once
  assert(fs.existsSync(path.join(DATA, A.m.sid))); const cx = await j('/api/my/cancel', { sid: A.m.sid, skey: A.m.skey }); assert(cx.body.ok); await sleep(300);
  assert.strictEqual((await j('/api/t/' + A.m.token)).status, 410); assert(!fs.existsSync(path.join(DATA, A.m.sid))); ok('cancel: link dead and files deleted from disk immediately');
  // --- expiry
  const X = await create({ duration: 2000 }); await upload(X.m, 'f0', body); X.w.close(); assert(fs.existsSync(path.join(DATA, X.m.sid))); await sleep(4500); assert.strictEqual((await j('/api/t/' + X.m.token)).status, 410); assert(!fs.existsSync(path.join(DATA, X.m.sid))); ok('server expires the transfer by itself and deletes the files');
  // --- expired data is purged at startup
  const Y = await create({ duration: 2000 }); await upload(Y.m, 'f0', body); Y.w.close(); await stop(); await sleep(2500); await start(); assert(!fs.existsSync(path.join(DATA, Y.m.sid))); ok('transfers that expired while the server was down are purged on start');
  await stop(); fs.rmSync(DATA, { recursive: true, force: true }); fs.rmSync(DATA + '-tmp', { recursive: true, force: true }); console.log('\nSTORED TRANSFERS ALL PASSED'); process.exit(0);
})().catch(async e => { console.error('FAIL', e); try { await stop(); } catch {} process.exit(1); });
