const C="easy-coran-v4";
const SHELL=["./","index.html","manifest.webmanifest","icon.svg"];

const CACHEABLE_HOSTS=[
  "api.alquran.cloud",
  "everyayah.com",
  "cdn.mp3quran.net",
  "audio.qurancdn.com",
  "api.aladhan.com"
];
const MAX_ENTRIES=1500; // ⬅️ augmenté pour supporter les sourates complètes

self.addEventListener("install",e=>{
  e.waitUntil(
    caches.open(C)
      .then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>console.warn("SW: échec cache",u)))))
      .then(()=>self.skipWaiting())
  );
});

self.addEventListener("activate",e=>{
  e.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(k=>k!==C).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

async function trimCache(){
  try{
    const c=await caches.open(C);
    const keys=await c.keys();
    if(keys.length<=MAX_ENTRIES)return;
    const n=keys.length-MAX_ENTRIES;
    await Promise.all(keys.slice(0,n).map(k=>c.delete(k)));
  }catch(e){}
}

self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  let u;
  try{u=new URL(r.url)}catch(_){return}
  if(u.protocol!=="http:"&&u.protocol!=="https:")return;

  const isSameOrigin=u.hostname===location.hostname;
  const isCacheable=CACHEABLE_HOSTS.some(h=>u.hostname===h||u.hostname.endsWith("."+h));
  if(!isSameOrigin&&!isCacheable)return;

  e.respondWith((async()=>{
    const cache=await caches.open(C);
    const cached=await cache.match(r);
    const preferCache=!isSameOrigin||r.destination==="audio"||r.destination==="";
    if(preferCache&&cached)return cached;
    try{
      const res=await fetch(r);
      if(res&&res.ok&&res.type!=="opaque"){
        await cache.put(r,res.clone());
        trimCache().catch(()=>{});
      }
      return res;
    }catch(err){
      if(cached)return cached;
      if(r.mode==="navigate"){
        const fb=await cache.match("index.html");
        if(fb)return fb;
      }
      return new Response("",{status:504,statusText:"Offline"});
    }
  })());
});

self.addEventListener("message",e=>{
  if(e.data==="skipWaiting")self.skipWaiting();
});
