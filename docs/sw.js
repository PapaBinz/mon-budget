const C='mon-budget-10';
const F=['./','./index.html','./style.css','./chart.js','./store.js','./aide.js','./app.js','./papabinz.jpg','./figtree.woff2','./manifest.webmanifest','./manifest-en.webmanifest','./icon-pb-180.png','./icon-pb-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('mon-budget-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,k)));}return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
