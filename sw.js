/* Garde l'app elle-même sur l'iPad : elle s'ouvre sans réseau. Les fiches et les saisies sont ailleurs (IndexedDB, app.js).
   outils/visites_installer.py écrit ici la version et l'empreinte de chaque fichier. À déposer en dernier : tant qu'un fichier ne
   correspond pas, l'iPad garde l'ancienne app entière et réessaie plus tard. */
'use strict';
var VERSION = 'visites-d9e2ec0f963b';
var FICHIERS = {'./': 'sha256-/7NGlmlX7jaQezWl2X7vBTh7noYeeqBMiXnLZXKEiJ4=', 'index.html': 'sha256-/7NGlmlX7jaQezWl2X7vBTh7noYeeqBMiXnLZXKEiJ4=', 'style.css': 'sha256-fgI4yORo112odl+WB7P92cDsm6csvBeXqng9ir9m1mM=', 'app.js': 'sha256-T3xDYojyfshjzb+YoHM8Sfx5OEUPtiaDT7Mx/TlPiaY=', 'manifest.json': 'sha256-aHeCJA60bfR7k4mVPERpXg68XxuMmkMv43vbUwK1liM=', 'icone-180.png': 'sha256-UiPiExUg5BGWzNzm2YkbaiQu28FAL0dKNtZIZbsYbsw=', 'icone-192.png': 'sha256-oi+LmNA2pExrietTohYV+ZpBIr+UkwaXLfmrbyUhvZQ='};
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(Object.keys(FICHIERS).map(function (f) {
      return fetch(new Request(f, {cache: 'reload', redirect: 'error', integrity: FICHIERS[f]})).then(function (r) {
        // La page d'un wifi à valider ne doit jamais prendre la place de l'app
        if (!r.ok || (f === 'app.js' && !/javascript/.test(r.headers.get('Content-Type') || ''))) { throw new Error(f); }
        return c.put(f, r);
      });
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (l) {
    return Promise.all(l.filter(function (k) { return k.indexOf('visites-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || e.request.url.indexOf('acces.bin') >= 0 || e.request.url.indexOf(self.registration.scope) !== 0) { return; }
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(e.request, {ignoreSearch: true}).then(function (r) {
      return r || (e.request.mode === 'navigate' ? c.match('index.html') : null) || fetch(e.request);
    });
  }));
});
