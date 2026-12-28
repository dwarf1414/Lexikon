const CACHE='aos-lexikon-v1.1-update1';
const FILES=['index.html','app.js','style.css','manifest.webmanifest','icon-192.png','icon-512.png'];
const url=p=>new URL(p,self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(FILES.map(f=>new Request(url(f),{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('aos-lexikon-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;if(r.mode==='navigate'){e.respondWith((async()=>{const c=await caches.open(CACHE);const cached=await c.match(url('index.html'));if(cached)return cached;try{let res=await fetch(r);if(res.ok)return res}catch{}return Response.error()})());return}if(FILES.some(f=>u.pathname===new URL(url(f)).pathname))e.respondWith((async()=>{const c=await caches.open(CACHE);return (await c.match(url(u.pathname.split('/').pop())))||fetch(r)})())});

self.addEventListener('message',e=>{if(e.data?.type==='LEXIKON_ACTIVATE')e.waitUntil(self.skipWaiting())});
