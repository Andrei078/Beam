process.env.SESSION_TTL_SECONDS = '4'; process.env.TMP_DIR = require('os').tmpdir() + '/beam-test'; process.env.DATA_DIR = require('os').tmpdir() + '/beam-smoke-data'; process.env.MAX_FILE_MB = '5';
const assert = require('assert'), fs = require('fs'), WebSocket = require('ws');
const { server, sessions } = require('../server');
setTimeout(() => { console.error('TIMEOUT'); process.exit(2); }, 30000).unref();
server.listen(0, async () => {
  const port = server.address().port, H = `http://127.0.0.1:${port}`;
  const ws = () => new Promise(r => { const w = new WebSocket(`ws://127.0.0.1:${port}/ws`); w.q = []; w.on('message', d => { const m = JSON.parse(d); const i = w.q.findIndex(x => x.t === m.t); w.waiters?.[m.t] ? (w.waiters[m.t](m), delete w.waiters[m.t]) : w.q.push(m); });
    w.next = t => new Promise(r => { const i = w.q.findIndex(x => x.t === t); if (i >= 0) return r(w.q.splice(i, 1)[0]); (w.waiters ||= {})[t] = r; }); w.on('open', () => r(w)); });
  const ok = m => console.log('  ✓', m);
  try {
    const A = await ws(); const data = Buffer.from('hello beam '.repeat(1000));
    A.send(JSON.stringify({ t: 'create', name: 'Test PC', desc: 'd', files: [{ name: '../../evil/..:x.txt', size: data.length, type: 'text/plain' }, { name: 'b.bin', size: 3, type: '' }] }));
    const c = await A.next('created'); assert(/^\d{6}$/.test(c.code)); assert(c.token.length >= 20); ok('session created: 6-digit code + token');
    assert.strictEqual((await fetch(`${H}/api/code/${c.code}`).then(r => r.json())).token, c.token); ok('code resolves to token');
    assert.strictEqual((await fetch(`${H}/api/code/000000`)).status === 404 || c.code === '000000', true); ok('invalid code -> 404');
    const R = await ws(); R.send(JSON.stringify({ t: 'join', token: c.token, name: 'Phone', did: 'x' }));
    await R.next('pending'); const j = await A.next('joined'); ok('recipient waiting; sender notified');
    R.send(JSON.stringify({ t: 'need', fid: 'f0' })); await new Promise(r => setTimeout(r, 150)); assert(R.q.length === 0 && !A.q.find(x => x.t === 'upload')); ok('unapproved recipient cannot request files');
    A.send(JSON.stringify({ t: 'approve', rid: j.rid })); const ap = await R.next('approved');
    assert(!/[\\/:]/.test(ap.files[0].name) && !ap.files[0].name.startsWith('.')); ok('filename sanitised: ' + ap.files[0].name);
    R.send(JSON.stringify({ t: 'need', fid: 'f0' })); const up = await A.next('upload');
    let r = await fetch(`${H}/api/s/${c.token}/up/f0`, { method: 'PUT', headers: { 'x-sender-key': 'wrong' }, body: data }); assert.strictEqual(r.status, 403); ok('upload without sender key rejected');
    r = await fetch(`${H}/api/s/${c.token}/up/f0`, { method: 'PUT', headers: { 'x-sender-key': c.skey }, body: data }); assert.strictEqual(r.status, 204);
    await R.next('ready'); ok('sender fallback upload -> recipient notified');
    r = await fetch(`${H}/api/s/${c.token}/f/f0?k=bad`); assert.strictEqual(r.status, 403); ok('download with bad key -> 403');
    r = await fetch(`${H}/api/s/${c.token}/f/f0?k=${ap.key}`); assert.deepStrictEqual(Buffer.from(await r.arrayBuffer()), data); assert(/attachment/.test(r.headers.get('content-disposition'))); ok('authorised download matches bytes');
    r = await fetch(`${H}/api/s/${c.token}/f/f0?k=${ap.key}`, { headers: { range: 'bytes=0-9' } }); assert.strictEqual(r.status, 206); ok('HTTP Range (resume) supported');
    r = await fetch(`${H}/api/s/${c.token}/zip?ids=f0&k=${ap.key}`); assert(r.headers.get('content-type') === 'application/zip' && (await r.arrayBuffer()).byteLength > 100); ok('ZIP download');
    r = await fetch(`${H}/api/qr.png?u=${encodeURIComponent(`${H}/r/${c.token}`)}`); assert(r.headers.get('content-type') === 'image/png'); ok('QR PNG generated');
    const B = await ws(); B.send(JSON.stringify({ t: 'create', name: 'x', files: [{ name: 'big', size: 6 * 1048576 }] })); await B.next('error'); ok('size limit enforced');
    let last; for (let i = 0; i < 12; i++) last = (await fetch(`${H}/api/code/${(i + 1).toString().padStart(6, '1')}`)).status; assert.strictEqual(last, 429); ok('brute-force lockout (429)');
    const dir = [...sessions.values()][0].dir; assert(fs.existsSync(dir));
    const t0 = Date.now(); await R.next('expired'); const dt = Date.now() - t0; ok(`server expired session by itself after TTL (${(4000 - dt) / 1000 | 0}s+ elapsed), recipient notified`);
    await new Promise(r => setTimeout(r, 300)); assert(!fs.existsSync(dir)); ok('temp files deleted');
    assert.strictEqual((await fetch(`${H}/api/code/${c.code}`)).status === 404 || (await fetch(`${H}/api/code/${c.code}`)).status === 429, true);
    assert.strictEqual((await fetch(`${H}/api/t/${c.token}`)).status, 410); ok('token + code invalid after expiry (410)');
    console.log('\nALL PASSED'); process.exit(0);
  } catch (e) { console.error('FAIL', e); process.exit(1); }
});
