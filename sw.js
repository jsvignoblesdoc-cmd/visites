/* Garde l'app elle-même sur l'iPad : elle s'ouvre sans réseau. Les fiches et les saisies sont ailleurs (IndexedDB, app.js).
   outils/visites_installer.py écrit ici la version et l'empreinte de chaque fichier. À déposer en dernier : tant qu'un fichier ne
   correspond pas, l'iPad garde l'ancienne app entière et réessaie plus tard.
   iOS 12 laisse souvent la nouvelle version de ce fichier en attente jusqu'au redémarrage de l'iPad (bogue WebKit 199110, corrigé dans
   iOS 16 seulement). app.js installe donc aussi les nouvelles versions lui-même (majApp) et note laquelle servir dans le cache « choix ». */
'use strict';
var VERSION = 'visites-93b954d41266';
var FICHIERS = {'./': 'sha256-+ZHQd20SlE1ycWuIWurBmXCsBSpucFCUGFbQI4znzC0=', 'index.html': 'sha256-+ZHQd20SlE1ycWuIWurBmXCsBSpucFCUGFbQI4znzC0=', 'style.css': 'sha256-DS65Xwp0f8zCH1IXpjEnYHXtGg8eDY4+tD4Z3N4xrYE=', 'ventes.js': 'sha256-K6p5RrdzM6rryr5x0aRLXd34YOfWD5bKWl/7hsAO9hE=', 'app.js': 'sha256-dH7mrBw8/IW0oSA8v5akptYFCwUB3hrIkKeVsJms75s=', 'catalogue.js': 'sha256-+gYycE3w6FDtz+Nlz7uxZrX6Nsq2oaQhpDunocYoBn0=', 'catalogue.css': 'sha256-DIcovA7NeUXreLIhcnyetxP4kNC8pue2EAGEgUv6jjc=', 'catalogue-2027.json': 'sha256-SF4AZqebqBVA06mb+vOi5fuVkunSZ8pZY7LdESohV7g=', 'pdf.js': 'sha256-rPYzUVnIEIlUIChlwvS+bND5NVbuXnETUQ9uC/Lgv8w=', 'bon.html': 'sha256-acK/LYprkHXgh+FsbuH6QVosD/oIOtdaqRkfvwEBIew=', 'bon.js': 'sha256-5sO5JT7yQ/Y9TgfmwqYwqh94z1etnnHAoOSCbf21Qsw=', 'logo-bon.jpg': 'sha256-KgXdML7WUQvK6esebiFlk6orc4n8zR12Sun5iixU1zc=', 'logo-menu.png': 'sha256-vpFUMPsRKr627ZeQx+Lzox++tcp56oWlszkpQy+Qwe8=', 'manifest.json': 'sha256-aHeCJA60bfR7k4mVPERpXg68XxuMmkMv43vbUwK1liM=', 'icone-180.png': 'sha256-UiPiExUg5BGWzNzm2YkbaiQu28FAL0dKNtZIZbsYbsw=', 'icone-192.png': 'sha256-oi+LmNA2pExrietTohYV+ZpBIr+UkwaXLfmrbyUhvZQ='};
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
  }).then(function () { return caches.delete('choix'); }).then(function () { return self.clients.claim(); }));
});
function servie() {
  return caches.open('choix').then(function (c) { return c.match('version'); }).then(function (r) { return r ? r.text() : VERSION; }).then(function (v) {
    return caches.has(v).then(function (la) { return caches.open(la ? v : VERSION); });
  });
}
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || e.request.url.indexOf('acces.bin') >= 0 || e.request.url.indexOf(self.registration.scope) !== 0 || e.request.url.indexOf('?neuf=') > 0) { return; }
  // Le PDF d'un bon, rangé par bon.js : son adresse finit par le nom du fichier
  if (e.request.url.indexOf(self.registration.scope + 'pdf/') === 0) {
    e.respondWith(caches.open('bons').then(function (c) { return c.match(e.request.url); }).then(function (r) { return r || new Response('PDF introuvable : rouvrez-le depuis l\'app Visites.', {status: 404, headers: {'Content-Type': 'text/plain; charset=utf-8'}}); }));
    return;
  }
  // Les visuels du catalogue, rangés à part par app.js : une nouvelle version de l'app ne les retélécharge pas
  if (e.request.url.indexOf(self.registration.scope + 'catalogue/') === 0) {
    e.respondWith(caches.open('visuels').then(function (c) { return c.match(e.request.url); }).then(function (r) { return r || fetch(e.request); }));
    return;
  }
  e.respondWith(servie().then(function (c) {
    return c.match(e.request, {ignoreSearch: true}).then(function (r) {
      return r || (e.request.mode === 'navigate' ? c.match('index.html') : null) || fetch(e.request);
    });
  }));
});
