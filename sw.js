// Only dashboard files are cached. Market feeds and cloud requests always use the network.
const cacheName = "trading-lab-shell-v30";
const shell = ["index.html","exchange-import.js","ledger-import.js","bingx-live.js","performance-home.js","manifest.webmanifest"];
const scope = self.registration.scope;
const urls = shell.map(name => new URL(name,scope).href);
self.addEventListener("install",event => {
 event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(urls)));
});
self.addEventListener("activate",event => {
 event.waitUntil(caches.keys().then(keys => Promise.all(keys
  .filter(key => key.startsWith("trading-lab-shell-") && key!==cacheName)
  .map(key => caches.delete(key)))));
});
self.addEventListener("fetch",event => {
 if(event.request.method!=="GET")return;
 const url = event.request.url===scope?urls[0]:event.request.url;
 if(!urls.includes(url))return;
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName);
  try{
   const response=await fetch(event.request);
   if(response.ok)await cache.put(url,response.clone());
   return response;
  }catch(error){
   const cached=await cache.match(url);
   if(cached)return cached;
   throw error;
  }
 })());
});
