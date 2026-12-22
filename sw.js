/* Golf Vintertræning · service worker. Rører kun golfappens egne caches og aldrig brugerens data. */
const PREFIX='golf-app-';
const V=PREFIX+'v2-0';
const MP='golf-mp-v1';            /* MediaPipe-motor og model, bevaret på tværs af versioner */
const FILES=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png','./analyse.js'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(V).then(c=>Promise.all(FILES.map(f=>fetch(f,{cache:'reload'}).then(r=>{if(!r.ok)throw new Error(f);return c.put(f,r)})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  /* Slet kun gamle caches, der tilhører golfappen. Andre apps på samme domæne røres ikke. */
  const own=k=>k.indexOf(PREFIX)===0||/^golf-v\d/.test(k);
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>own(k)&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',e=>{if(e.data==='skipWaiting')self.skipWaiting()});
const okResp=r=>r&&r.status===200&&(r.type==='basic'||r.type==='default');
self.addEventListener('fetch',e=>{
  const rq=e.request;if(rq.method!=='GET')return;
  const u=new URL(rq.url);
  if(u.origin!==self.location.origin){
    if(u.hostname==='cdn.jsdelivr.net'||u.hostname==='storage.googleapis.com'){
      e.respondWith(caches.open(MP).then(c=>c.match(rq).then(m=>m||fetch(rq).then(r=>{if(r&&(r.status===200||r.type==='opaque'))c.put(rq,r.clone());return r}))));
    }
    return;
  }
  if(!u.pathname.startsWith(new URL('./',self.location).pathname))return;   /* kun golfappens egen mappe */
  e.respondWith(
    fetch(rq).then(r=>{if(okResp(r)){const c=r.clone();caches.open(V).then(x=>x.put(rq,c))}return r})
    .catch(()=>caches.open(V).then(c=>c.match(rq,{ignoreSearch:true})).then(m=>{
      if(m)return m;
      /* Kun sidenavigation falder tilbage til index.html. Manglende scripts og billeder giver en ægte fejl. */
      if(rq.mode==='navigate')return caches.open(V).then(c=>c.match('./index.html'));
      return Response.error();
    }))
  );
});
