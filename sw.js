'use strict';
// Network-first documents/code avoid stale releases. Public static snapshots
// and reference geometry may be reused offline; live database APIs never cached.
const CACHE='fathurrazaq-atlas-v20261225-workspace1';
const SHELL=['/workspace-dashboard.css','/workspace-dashboard.js','/workspace-nav.js','/analisis.html','/data-tps.html','/peta-tps.html','/fokus.html','/validasi.html','/atlas-studio.css','/atlas-studio.js','/atlas-motion.css','/atlas-motion.js','/atlas-analytics.js','/images/fathurrazaq-portrait.webp','/','/ringkasan.html','/hasil-provinsi.html','/tps.html','/pemilu.html','/styles.css','/premium.css','/election-map.css','/political-map.css','/historis.css','/tps.css','/app.js','/dashboard.js','/map-analytics.js','/political-map.js','/atlas-ui.js','/premium.js','/overview.js','/historical-explorer.js','/tps.js','/manifest.webmanifest','/icons/icon-192.png','/icons/icon-512.png','/icons/icon-maskable-512.png','/icons/apple-touch-icon.png','/icons/favicon-64.png','/favicon.ico','/data/history-snapshot-20261224.json','/data/atlas-search.json','/data/geo/sulteng-kabkota.json','/data/hasil-dpr-provinsi-2024.json'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('fathurrazaq-atlas-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')||url.pathname==='/sw.js')return;
 if(!(req.mode==='navigate'||SHELL.includes(url.pathname)||url.pathname.startsWith('/data/geo/')||url.pathname.startsWith('/data/')))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const res=await fetch(req);
   if(res.ok){if(res.type==='basic')await cache.put(req,res.clone());return res;}
   if(res.status<500)return res;
   const saved=await cache.match(req)||await cache.match(url.pathname);return saved||res;
  }catch{
   const saved=await cache.match(req)||await cache.match(url.pathname);
   if(saved)return saved;
   return new Response(req.mode==='navigate'?'Aplikasi belum tersedia offline. Sambungkan internet dan buka halaman kembali.':'Data belum tersedia offline.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
 })());
});




