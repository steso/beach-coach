/* Offline copy of Beach Coach. Online, the network always wins, so an update
   shows on the next load. Offline or on a very slow signal, the last copy opens. */
const PREFIX='beach-coach-',CACHE=PREFIX+'v1';
const SCOPE=self.registration.scope;
const NETWORK_WAIT=3000;
const FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];

self.addEventListener('install',event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache=>cache.add(new Request(SCOPE,{cache:'reload'}))));
});
self.addEventListener('activate',event=>{
  // github.io is shared with other projects: only remove caches that belong to this app.
  event.waitUntil(caches.keys()
    .then(names=>Promise.all(names.filter(n=>n.startsWith(PREFIX)&&n!==CACHE).map(n=>caches.delete(n))))
    .then(()=>self.clients.claim()));
});

async function networkFirst(event,key){
  const cache=await caches.open(CACHE);
  const network=fetch(event.request.url,{cache:'no-cache'}).then(async response=>{
    if(response.ok)await cache.put(key,response.clone());
    return response;
  });
  event.waitUntil(network.catch(()=>{}));
  const cached=await cache.match(key);
  if(!cached)return network;
  const timeout=new Promise(resolve=>setTimeout(resolve,NETWORK_WAIT,cached));
  return Promise.race([network.then(r=>r.ok?r:cached,()=>cached),timeout]);
}
async function cacheFirst(request){
  const cache=await caches.open(CACHE);
  const cached=await cache.match(request);
  if(cached)return cached;
  const response=await fetch(request);
  if(response.ok||response.type==='opaque')await cache.put(request,response.clone());
  return response;
}

self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(FONT_HOSTS.includes(url.hostname)){event.respondWith(cacheFirst(request));return;}
  if(!request.url.startsWith(SCOPE))return;
  url.search=url.hash=''; // the refresh button adds ?reload=…; keep a single copy
  const page=url.href===SCOPE||url.href===SCOPE+'index.html';
  event.respondWith(networkFirst(event,page?SCOPE:url.href));
});
