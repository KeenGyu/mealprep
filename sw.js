const P='mealprep-',C=P+'v22',F=['./','style.css','serif.woff2','serif-ext.woff2','sans.woff2','sans-ext.woff2','athlete.webp','prices.js','core.js','need.js','fit.js','app.js','fitui.js','manifest.webmanifest','fitwise-192.png','fitwise-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>caches.keys()).then(k=>{if(k.some(x=>x.startsWith(P)&&+x.slice(P.length+1)<21))return self.skipWaiting()})));
// Versions before 21 cannot ask, so they update by themselves. Newer ones show a Refresh button that sends this message.
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith(P)&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// Some hosts redirect /index.html to /, and a redirected copy cannot open the app, so both use the saved ./ page.
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const q=e.request.mode==='navigate'&&/\/(index\.html)?$/.test(new URL(e.request.url).pathname)?'./':e.request;e.respondWith(caches.open(C).then(c=>c.match(q,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
