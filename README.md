# Beam — ephemeral, peer-to-peer-first file sharing

## Launch (Beam is a Node.js app: the backend is `server.js`)
Install **Node.js 18+ (LTS)** from https://nodejs.org once, then:

| System | How |
|---|---|
| Windows | double-click **start.bat** |
| macOS | double-click **start.command** (first time: right-click → Open) |
| Linux | `./start.sh` |
| Any | `npm install` then `npm start`, then open http://localhost:3000 |
| Docker | `docker build -t beam . && docker run -p 3000:3000 beam` |

Dependencies are already bundled in `node_modules`. The site must be opened through the running server — it can't be hosted on static hosts (GitHub Pages, Netlify static, etc.) or opened as a file. To put it on the internet, run it on any Node/Docker host (VPS, Fly.io, Railway, Render) behind HTTPS and set `TRUST_PROXY=1`.


No accounts. By default a transfer is direct and dies after exactly 5 minutes (server-enforced). Optionally you can **save a transfer on the server for up to 7 days** (see below).

## Run
```bash
npm install
npm start          # http://localhost:3000 — also prints your LAN address
```
Node 18+.

## Test on two devices (same Wi-Fi)
1. `npm run cert`, then `TLS_CERT=certs/cert.pem TLS_KEY=certs/key.pem npm start`
2. Open the printed `https://192.168.x.x:3000` on PC and phone; accept the certificate warning once on each.
   HTTPS matters: in-app **camera scanning**, **PWA install**, the service worker and save-to-disk streaming need a secure context. Without HTTPS, code/link/WebRTC transfers still work and you can scan the QR with the phone's own camera app.
3. PC: *Send files* → choose files → *Start transfer*. Phone: *Receive* → scan QR / type code / tap the device under *Nearby*.
4. PC: approve the phone. Phone: *Download selected*. The badge shows **Local network** (host↔host ICE pair), **Direct connection** (STUN-reflexive), **Secure relay (TURN)** or **Secure server connection** (fallback).
5. Test fallback: set `STUN_URLS=` (empty) and use different networks, or block UDP.

## Environment variables
| Var | Default | Meaning |
|---|---|---|
| `PORT` | 3000 | listen port |
| `SESSION_TTL_SECONDS` | 300 | session lifetime (keep 300 for the 5-minute spec) |
| `MAX_FILE_MB` / `MAX_SESSION_MB` / `MAX_FILES` | 2048 / 4096 / 100 | limits |
| `TMP_DIR` | OS tmp/beam-tmp | fallback storage (wiped at start) |
| `TLS_CERT`, `TLS_KEY` | – | enable HTTPS directly |
| `TRUST_PROXY` | 0 | set 1 behind nginx/Caddy (uses X-Forwarded-For, HSTS) |
| `PUBLIC_URL` | – | force the origin encoded in QR/links |
| `STUN_URLS` | Google STUN | comma list; empty = LAN-only, no third party |
| `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | – | optional TURN for strict NATs |

## What's included (v2)
- **Romanian + English UI** (auto-detected from the browser, switch with RO/EN in the header; remembered).
- **Text & link sharing** (Send → *Text or link*): the recipient gets a copy button and, for links, an "Open link" button (`noopener`).
- **PIN** (optional, 4–8 digits): verified server-side (scrypt), 5 tries / 10 min / IP; file names stay hidden until the PIN is right.
- **End-to-end encrypted relay** (optional): AES-GCM in the browser, 256 KB frames, key only in the `#fragment` of the link/QR (never sent to the server). Needs **HTTPS or localhost for both ends** (WebCrypto), so the option is disabled when the shared link would be plain `http://192.168…`. Recipients who join by code/Nearby (no key) can still use direct transfers; the relay tells them to open the link. ZIP is not available for encrypted transfers.
- **Approval bar** pinned at the top (works on phones), vibration + sound, *tap twice to cancel*, "auto-approve this session", automatic reconnect when the tab returns, screen wake-lock while sending (HTTPS only).
- **+5 minutes** button (server-enforced, max 5 extensions = 30 min total). The default stays exactly 5:00.
- **Resume**: if a direct transfer is cut, the receiver reconnects and continues from the received byte (up to 2 attempts), otherwise falls back to the relay.
- **Preview gallery** for images, video, audio and PDFs (≤ 50 MB, fetched on demand), swipe/arrow/Esc; **Save to Photos** via the system share sheet (iOS/Android; two taps the first time).
- **Android "Share to Beam"**: once the PWA is installed from an **HTTPS** origin, Beam appears in Android's Share menu (files, text, links). iOS Safari has no share-target API.
- **My devices**: "Approve & trust" lists devices in Settings (removable); with *Auto Accept* on they skip the prompt.
- **Completion summary** (files, size, time, average speed), sound/vibration, confetti; animated background, radar, countdown ring, ripple/spotlight effects. All motion is disabled for `prefers-reduced-motion`.

### HTTPS is needed for
camera scanning, PWA install & share target, end-to-end encryption, screen wake-lock and stream-to-disk. Use `npm run cert` (self-signed) on a LAN, or any real certificate in production.

### Honest limits
Larger DataChannel chunks (up to 256 KB) are used; parallel channels were not added (they share one SCTP association, so they rarely help). PDF/video preview depends on the browser's built-in viewer. E2E relay downloads are held in memory (≈150 MB mobile / 400 MB desktop). Transfers still need the page open; nothing was verified on physical iOS/Android hardware (see Tests).

## Saved transfers (up to 7 days) and "My transfers"
In *Send* choose **Saved on server · up to 7 days** and pick 1 h / 6 h / 24 h / 3 d / 7 d or a custom duration (never more than 7 days; the server enforces it).
- Files are uploaded to the server right away (with a progress card). When the upload is done you can **close the page**: recipients can download any time until the expiry, **even when your device is off**, with **no approval** (the sender is usually offline).
- **Who downloaded**: the server counts unique people (device) that completed at least one file, plus total file downloads, and keeps a log (who, device, when, how much). It is shown live on the send screen and in **My transfers**.
- **My transfers** (list icon in the header, `/transfers`): countdown, "N people downloaded", details, copy link / code, QR, **+1 day** (up to 7 days in total), and **Cancel and delete now** (two taps) which removes the files from the server disk immediately. If an upload was interrupted you can **Continue upload** by choosing the same files again. The owner keys live only in this browser's storage.
- **Security choices**: access is by the 128-bit link/QR (like WeTransfer). The 6-digit code is guessable, so for week-long transfers it is **disabled unless you set a PIN**, and always disabled with end-to-end encryption (needs the link's key). Stored transfers are never listed under *Nearby*. Optional PIN (scrypt, rate-limited) and optional end-to-end encryption (HTTPS) work as before — with E2E the server only holds ciphertext.
- **Persistence**: transfer data lives in `DATA_DIR` (default `./data`), survives server restarts, and expired data is purged at start-up and by the 2-second sweeper. Mount it as a volume in Docker (`-v beam-data:/app/data`).
- Operators can limit it with `ALLOW_STORED=0`, `MAX_STORE_DAYS` (≤ 7), `MAX_STORED_MB` (total disk quota, default 20 GB) — see the table below.
- Not private by default: unless you enable E2E, files sit unencrypted on the server disk until they expire — the UI says so before you start.

### New env vars
| Var | Default | Meaning |
|---|---|---|
| `DATA_DIR` | `./data` | where stored transfers live (keep it on persistent storage) |
| `ALLOW_STORED` | 1 | set 0 to disable saved transfers entirely |
| `MAX_STORE_DAYS` | 7 | longest allowed duration (cannot exceed 7) |
| `MAX_STORED_MB` | 20480 | total disk quota for saved transfers |
| `STORED_MIN_MS` | 300000 | shortest allowed duration (testing) |

## Paired devices ("My devices")
Pair your own phone / laptop once (**My devices**, `/devices`): one shows an 8-digit code + QR (valid 2 minutes, single use), the other types it or scans it.
- **Names**: each device is shown by its own name (e.g. "Andrei's S25" — set it under My devices; on Android Chrome the model is suggested). You can add a personal label per paired device.
- **Presence**: paired devices see each other live — *At home*, *On your network*, *Online · another network*, or *Offline · last seen …* (a lightweight WebSocket is opened only if you have at least one pair).
- **Home by network (IP)**: press *Set this network as Home* on a device. The server compares networks using a **salted hash** of the IP — no IP address is ever written to disk or shown to other devices. A partner is "At home" when it is online from its home network.
- **One-tap sending**: on *Send*, pick the paired device(s). They are notified instantly; if the page is open it **jumps straight to the download** (or shows a banner / system notification, depending on *Open automatically*), with **no approval and no PIN** because the device proved itself with its pair key. If it is offline the offer waits and is delivered when it connects (also for 7-day saved transfers).
- **Security**: identity = a secret device key (first claim wins); each pairing gives each side its own random key (the server keeps only hashes) and either side can unpair at any time; pairing codes are rate-limited; an offer only works for the device that owns the key. Use HTTPS on untrusted networks, because keys travel in requests. Server data: `DATA_DIR/devices.json`.
- Not included: push notifications when the browser is completely closed (needs a push service + HTTPS).

## Look & feel additions
- **Launch / refresh animation**: a branded splash (logo pulse + ring) shows while the app starts or the page is refreshed, then fades out. On touch screens there is **custom pull-to-refresh** (home, receive, my transfers: refreshes nearby devices / transfers; disabled during a transfer) and a spinning refresh button on desktop. Follows the Animations setting.
- **Custom scrollbar**: slim, rounded, brand-gradient thumb that follows light/dark (Chromium/Safari); thin themed bar in Firefox.
- The header now fits phones from 320 px up (Install moves into Settings on very narrow screens).

## Performance & resources (v3)
Measured on the same machine, headless Chromium, previous version vs this one:

| | before | after |
|---|---|---|
| First visit, bytes / requests | 145.5 KB / 10 | **38 KB / 5** (Brotli, one bundle) |
| Repeat visit, network requests | 9 | **1** (hashed files cached for a year) |
| Romanian texts | always sent (25 KB) | only for Romanian users |
| Home page, animations on (main thread, 6 s) | 548 ms | **7 ms** (0 style/layout recalcs, was ~370) |
| Home page left idle > 45 s (10 s) | 324 ms | **5 ms** (decorative animation pauses) |
| Sender waiting screen (main thread, 6 s) | 222 ms | **15 ms** |
| 120 MB direct transfer | ~14 MB/s | **~20 MB/s** |
| ...CPU of receiver / sender page during it | 1.5–2.0 s | **0.5–0.6 s** |
| 12 photos × 12 MP (thumbnails) | 5.2 s, +566 MB RAM | **4.1 s, +94 MB RAM** |

What was done: one minified, content-hashed bundle served pre-compressed (Brotli/gzip) from memory with ETag/304 and `immutable` caching; Romanian dictionary loaded on demand; progress bars and hero animation use `transform` only (no per-frame layout); countdown updates once per second; Nearby polling pauses in hidden tabs, backs off and uses ETag; thumbnails are decoded one at a time at 96 px; background animation pauses during transfers and when idle; PIN checks use async scrypt; network-interface lookups cached; no `backdrop-filter`/blur anywhere.

### Animations
Settings → **Animations**: *Automatic* (follows the system; Windows "Animation effects: off", macOS "Reduce motion", battery saver and Save-Data all select the gentle mode), *Full*, *Gentle (fades only)*, *Off*. If animations look missing on a laptop, the system is asking for reduced motion — pick **Full**.

### Building
Sources (`core.js`, `send.js`, `styles.css`, `index.src.html`, …) are bundled by `npm run build` (needs `npm install` for the dev tools terser/csso) into `dist/`, `index.html` and `sw.js`. The zip already contains the built output, so you only need to rebuild after editing sources.

## Architecture
- **Server (`server.js`)**: Express + `ws`. In-memory sessions (single instance; multi-instance needs Redis + sticky WebSockets). A `setTimeout` per session plus a 2 s sweeper expire sessions, notify clients, close sockets and delete temp files even if the sender closed the tab.
- **Codes/links**: 6-digit code from `crypto.randomInt`, unique among live sessions; link = 128-bit random token (`/r/<token>`); QR encodes the link. 10 wrong codes / 10 min / IP → 429.
- **Approval**: recipients wait; file names and sizes are sent only after sender approval (or Auto Accept for trusted device IDs). Each approved recipient gets its own secret download key.
- **Smart transfer**: after approval the recipient opens a WebRTC DataChannel (signaling over WebSocket). 64 KB chunks with `bufferedAmount` backpressure; written straight to disk (File System Access API) or to a Blob. If the channel isn't open within 8 s, drops, or the file is too big to buffer on that device, the file goes via **server fallback**: the sender streams it once to temp storage, all recipients share that one copy, HTTP Range supported, multi-file ZIP via `archiver`.
- **Connection badge** comes from `getStats()` on the selected ICE pair; it never claims more than it measured.
- **Nearby devices**: browsers can't scan networks, so senders register with the server, which lists non-private sessions to clients on the same "network key" (same public IP, or private LAN when the server itself is on your LAN). A heuristic; VPN/CGNAT/guest Wi-Fi can break it, and the UI says so.
- **Security**: CSP + hardening headers, rate limits, size/count limits, sanitized names (stored under random IDs), constant-time key checks, same-origin WebSocket check, downloads forced as attachment/octet-stream, temp dir mode 0700.
- **PWA**: manifest, maskable icons, service worker (app shell only; `/api` and `/ws` never cached), install button (iOS shows Add-to-Home-Screen steps).

## Limitations (honest)
- Transfers only run while the page is open. No background transfers; iOS may suspend locked/background tabs.
- Stream-to-disk needs desktop Chromium. Elsewhere P2P files buffer in memory, so above ~150 MB (mobile) / ~400 MB (desktop) Beam uses the server relay.
- A broken P2P file restarts (via relay). Relay downloads are browser-resumable (Range).
- Several files over P2P download one by one; Safari may block repeated downloads, so tick *ZIP* (uses relay).
- Previews: image thumbnails only; no video/PDF previews.
- Default STUN is Google's; set `STUN_URLS=` to avoid third parties.

## Tests
`npm test` runs three real-server suites (core + stored transfers + paired devices, 60+ checks). The older note: real-server integration test (sessions, approval gate, sanitization, fallback upload/download, Range, ZIP, auth, limits, lockout, server-side expiry + deletion).

## Troubleshooting
- **Page appears without styling / "Can't reach the Beam server"**: the app must be served by `npm start` (it uses root paths like `/styles.css` and a WebSocket backend). Don't double-click `index.html` and don't serve this folder with another static server. Open `http://localhost:3000`.
- **Old version after updating**: hard-refresh once, or unregister the service worker (DevTools → Application).

## Tested in a real browser
The project was verified with headless Chromium: two pages doing a real WebRTC transfer (byte-identical files, badge "Local network"), server fallback with WebRTC disabled, ZIP download, deny/kick/approve-and-trust, Privacy mode, Nearby listing, cancel/expiry pages, themes, manifest and service worker. Not verifiable in that environment: real phones, camera scanning, cross-network NAT traversal and iOS/Safari behavior — please test those on your devices.

### "It says expired but it isn't" — what the messages now mean
Beam reports the real reason; the server terminal also logs every event (`[beam] session … created / ended (expired|cancelled)`, `code lookup miss: expired|not found`, `join miss: …`).
- **"Transfer expired"** — the 5 minutes really ended on the server (or "cancelled" if the sender cancelled).
- **"Transfer not found" / "No transfer with that code on this server"** — the link/code doesn't exist *on the server you're connected to*: typo or a link cut off by a chat app, the **server was restarted** (restarts end all transfers), or sender and receiver opened **different servers/addresses** (e.g. `localhost` vs another host, or two copies running). Sessions live in one server's memory, so run exactly **one** instance (no serverless/multi-instance hosting).
- **"Can't reach the Beam server"** — network problem, not expiry.
- Sender's clock is never trusted: the page confirms with the server before showing "expired" and re-syncs its clock every 20 s. Check `http://<address>/api/health` to see the server's session count and TTL.
- Links now use 32-character lowercase hex tokens (no `-`/`_` that chat apps reformat) and are case-insensitive.
- **Run only one copy.** If you start Beam twice you'll get a "port already in use" error. Close the old window first: two copies don't share sessions, so a code created on one is "not found" on the other.

### Nearby / code not working between two devices?
Open **Settings (slider icon) → Check connection** on *both* devices. It reports whether the server is reachable, whether live connections (WebSocket) work, what address the server sees for that device, and how many transfers are visible under Nearby. Both devices must show the **same server address** and `→ local network` (or the same public IP). Typical causes: phone on mobile data instead of the PC's Wi-Fi, a Wi-Fi "guest/AP isolation" mode, a VPN, or opening different addresses/copies of Beam. Nearby is a convenience; a code or QR always works as long as both devices reach the same server.

## Tests
`npm test` runs the backend integration test. The UI was verified with a real headless Chromium (two or more browser profiles per scenario): WebRTC and relay transfers, resume after a cut connection, E2E (including inspecting the stored file for ciphertext), PIN lockout, text/link, share target (service-worker POST), previews/Save-to-Photos (stubbed share sheet), trusted devices, reconnect, extend cap, RO/EN, reduced motion. Camera scanning, real phones and iOS Safari are **not** covered.
