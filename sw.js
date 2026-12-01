const V='beam-v2',SHELL=['/','/styles.css','/app.js','/theme.js','/manifest.webmanifest','/icons/icon.svg','/icons/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname==='/ws')return; // never cache transfers or API
  if(r.mode==='navigate'){e.respondWith(fetch(r).catch(()=>caches.match('/')));return}
  e.respondWith(fetch(r).then(x=>{if(x.ok)caches.open(V).then(ca=>ca.put(r,x.clone()));return x}).catch(()=>caches.match(r)));
});
