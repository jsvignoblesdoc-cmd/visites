/* Garde l'app elle-même sur l'iPad : elle s'ouvre sans réseau. Les fiches et les saisies sont ailleurs (IndexedDB, app.js).
   outils/visites_installer.py écrit ici la version et l'empreinte de chaque fichier. À déposer en dernier : tant qu'un fichier ne
   correspond pas, l'iPad garde l'ancienne app entière et réessaie plus tard. */
'use strict';
var VERSION = 'visites-afeb6f7b5910';
var FICHIERS = {'./': 'sha256-l342Gos+xX9uKerKu4i1/js9b+2j9xoion7PwVqmYlA=', 'index.html': 'sha256-l342Gos+xX9uKerKu4i1/js9b+2j9xoion7PwVqmYlA=', 'style.css': 'sha256-vOHzobAI8fOIkN9dOZ7EhiaQqUkObzujx6lgz359viU=', 'ventes.js': 'sha256-PpNoCFYo9u5XZhBbx6OtDF/skdTgIhtPkVWAfqtlYew=', 'app.js': 'sha256-84OnqKsWCsadTk+2m6fe4Yz54DmUYvnhfwl3D6+JPfg=', 'bon.html': 'sha256-NxJaZ+qG2pTOAuItokAlN/hE92RCaAk798642Xi97+8=', 'bon.js': 'sha256-GoqS+yinNpj26Uym9enG3ZJHzfOs8skmJac5wEqpIdQ=', 'logo-bon.jpg': 'sha256-KgXdML7WUQvK6esebiFlk6orc4n8zR12Sun5iixU1zc=', 'manifest.json': 'sha256-aHeCJA60bfR7k4mVPERpXg68XxuMmkMv43vbUwK1liM=', 'icone-180.png': 'sha256-UiPiExUg5BGWzNzm2YkbaiQu28FAL0dKNtZIZbsYbsw=', 'icone-192.png': 'sha256-oi+LmNA2pExrietTohYV+ZpBIr+UkwaXLfmrbyUhvZQ='};
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(Object.keys(FICHIERS).map(function (f) {
      return fetch(new Request(f, {cache: 'reload', redirect: 'error', integrity: FICHIERS[f]})).then(function (r) {
        // La page d'un wifi à valider ne doit jamais prendre la place de l'app
        if (!r.ok || (/\.js$/.test(f) && !/javascript/.test(r.headers.get('Content-Type') || ''))) { throw new Error(f); }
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
  // Le PDF d'un bon, fabriqué par bon.js : son adresse finit par le nom du fichier
  if (e.request.url.indexOf(self.registration.scope + 'pdf/') === 0) {
    e.respondWith(caches.open('bons').then(function (c) { return c.match(e.request.url); }).then(function (r) { return r || new Response('PDF introuvable : rouvrez-le depuis l\'app Visites.', {status: 404, headers: {'Content-Type': 'text/plain; charset=utf-8'}}); }));
    return;
  }
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(e.request, {ignoreSearch: true}).then(function (r) {
      return r || (e.request.mode === 'navigate' ? c.match('index.html') : null) || fetch(e.request);
    });
  }));
});
