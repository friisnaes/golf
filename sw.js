const V='golf-v1-12';
const MP='golf-mp-v1';
const FILES=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png','./analyse.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==MP).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.origin!==self.location.origin){
    if(u.hostname==='cdn.jsdelivr.net'||u.hostname==='storage.googleapis.com'){
      e.respondWith(caches.open(MP).then(c=>c.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r&&r.status===200)c.put(e.request,r.clone());return r}))));
    }
    return;
  }
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(m=>m||caches.match('./index.html'))));
});
