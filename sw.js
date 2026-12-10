const CACHE='dbsword-v2';
const ASSETS=['./','./index.html','./css/style.css','./js/db.js','./js/editor.js','./js/app.js','./manifest.json','./assets/icon.svg','./vendor/sqljs/sql-wasm.js','./vendor/sqljs/sql-wasm.wasm'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>clients.claim()))});
self.addEventListener('fetch',e=>{e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
