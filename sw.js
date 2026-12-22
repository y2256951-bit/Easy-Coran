const C="easy-coran-v2";
const SHELL=["./","index.html","manifest.webmanifest","icon.svg"];

const CACHEABLE_HOSTS=[
  location.host,
  "api.alquran.cloud",
  "everyayah.com",
  "cdn.mp3quran.net",
  "audio.qurancdn.com",
  "api.aladhan.com"
];
const MAX_ENTRIES=400;

self.addEventListener("install",e=>{
  e.waitUntil(
    caches.open(C).then(c=>c.addAll(SHELL).catch(()=>{})).then(()=>self.skipWaiting())
  );
});

self.addEventListener("activate",e=>{
  e.waitUntil(
    caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())
  );
});

async function trimCache(){
  const c=await caches.open(C);
  const keys=await c.keys();
  if(keys.length<=MAX_ENTRIES)return;
  const n=keys.length-MAX_ENTRIES;
  await Promise.all(keys.slice(0,n).map(k=>c.delete(k)));
}

self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  const u=new URL(r.url);
  const allowed=CACHEABLE_HOSTS.some(h=>u.hostname===h||u.hostname.endsWith("."+h));
  if(!allowed)return;

  e.respondWith((async()=>{
    const cache=await caches.open(C);
    const cached=await cache.match(r);
    if(cached)return cached;

    try{
      const res=await fetch(r);
      if(res&&res.ok&&res.type!=="opaque"){
        await cache.put(r,res.clone());
        trimCache().catch(()=>{});
      }
      return res;
    }catch(err){
      return cached||new Response("",{status:504,statusText:"Offline"});
    }
  })());
});
