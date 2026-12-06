const C='caliz-v1',F=['./','index.html','style.css','script.js','shell.js','manifest.json','icon.svg','firebase-config.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F))));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.location.origin))return;
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
