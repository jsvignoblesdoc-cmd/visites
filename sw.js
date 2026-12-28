/* Garde l'app elle-même sur l'iPad : elle s'ouvre sans réseau. Les fiches et les saisies sont ailleurs (IndexedDB, app.js).
   outils/visites_installer.py écrit ici la version et l'empreinte de chaque fichier. À déposer en dernier : tant qu'un fichier ne
   correspond pas, l'iPad garde l'ancienne app entière et réessaie plus tard. */
'use strict';
var VERSION = 'visites-0d3769f0ff0e';
var FICHIERS = {'./': 'sha256-uNBZJq2MQX+Lj9ABNjyKrOmWLvyoPJ0uOREDsTjcYkE=', 'index.html': 'sha256-uNBZJq2MQX+Lj9ABNjyKrOmWLvyoPJ0uOREDsTjcYkE=', 'style.css': 'sha256-QMaWK8N2sC6kxIOl+W68ztlQ777xnGvIJ/y8dam/v4Q=', 'ventes.js': 'sha256-K6p5RrdzM6rryr5x0aRLXd34YOfWD5bKWl/7hsAO9hE=', 'app.js': 'sha256-gFt9+cEmhVrYT1uvI+XXVlkebAEbLxtlXqVfjutxElo=', 'pdf.js': 'sha256-rPYzUVnIEIlUIChlwvS+bND5NVbuXnETUQ9uC/Lgv8w=', 'bon.html': 'sha256-acK/LYprkHXgh+FsbuH6QVosD/oIOtdaqRkfvwEBIew=', 'bon.js': 'sha256-5sO5JT7yQ/Y9TgfmwqYwqh94z1etnnHAoOSCbf21Qsw=', 'logo-bon.jpg': 'sha256-KgXdML7WUQvK6esebiFlk6orc4n8zR12Sun5iixU1zc=', 'logo-menu.png': 'sha256-vpFUMPsRKr627ZeQx+Lzox++tcp56oWlszkpQy+Qwe8=', 'manifest.json': 'sha256-aHeCJA60bfR7k4mVPERpXg68XxuMmkMv43vbUwK1liM=', 'icone-180.png': 'sha256-UiPiExUg5BGWzNzm2YkbaiQu28FAL0dKNtZIZbsYbsw=', 'icone-192.png': 'sha256-oi+LmNA2pExrietTohYV+ZpBIr+UkwaXLfmrbyUhvZQ='};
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
  // Le PDF d'un bon, rangé par bon.js : son adresse finit par le nom du fichier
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
