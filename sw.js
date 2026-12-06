const V='beam-v3',SHELL=['/','/styles.css','/theme.js','/i18n.js','/core.js','/send.js','/receive.js','/download.js','/app.js','/manifest.webmanifest','/icons/icon.svg','/icons/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='beam-share').map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  // Android "Share to Beam": files arrive as a multipart POST; park them in a cache, then open the Send page.
  if(r.method==='POST'&&u.pathname==='/share'){e.respondWith((async()=>{try{
    const f=await r.formData(),c=await caches.open('beam-share');
    for(const k of await c.keys())await c.delete(k);
    const files=f.getAll('files').filter(x=>x&&x.size!==undefined);let i=0;
    for(const x of files)await c.put('/share-file/'+(i++),new Response(x,{headers:{'x-name':encodeURIComponent(x.name||'file'),'content-type':x.type||'application/octet-stream'}}));
    const txt=[f.get('title'),f.get('text'),f.get('url')].filter(Boolean).join('\n');
    if(txt)await c.put('/share-text',new Response(txt));
    return Response.redirect('/send?shared=1',303);}catch(e){return Response.redirect('/send',303)}})());return}
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname==='/ws')return; // never cache transfers or API
  if(r.mode==='navigate'){e.respondWith(fetch(r).catch(()=>caches.match('/')));return}
  e.respondWith(fetch(r).then(x=>{if(x.ok){const copy=x.clone();e.waitUntil(caches.open(V).then(ca=>ca.put(r,copy)).catch(()=>{}))}return x}).catch(()=>caches.match(r)));  // clone BEFORE the body is consumed
});
