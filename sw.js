const V='duo2-v11';
const CORE=['./','index.html','landing.css','landing.js','app.html','app.css','app.js','domain.js','mod-cine-domain.js','cine.js','icons.js','catalog.js','sim.js','cierre.js','sheets.js','categorias.js','ambiente.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','brands/jumbo.webp','brands/cabify.webp','brands/mercadolibre.webp','brands/rappi.webp','brands/disneyplus.webp','brands/falabella.webp','brands/sodimac.webp','brands/entel.webp','brands/claro.webp','brands/tottus.webp','brands/ahumada.webp','brands/vtr.webp','brands/pedidosya.webp','brands/copec.webp','brands/lider.webp','brands/wom.webp','brands/unimarc.webp','brands/amazon.webp','brands/cornershop.webp','brands/cruzverde.webp','brands/metro.webp','brands/easy.webp'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))));self.clients.claim()});
// red primero (para ver cambios), caché como respaldo offline
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).pathname.startsWith('/api/'))return;
  e.respondWith(fetch(e.request).then(res=>{
    if(res.ok&&new URL(e.request.url).origin===location.origin){const cp=res.clone();caches.open(V).then(c=>c.put(e.request,cp))}return res
  }).catch(()=>caches.match(e.request).then(r=>r||caches.match('app.html'))));
});
