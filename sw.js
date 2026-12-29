/* Garde l'app elle-même sur l'iPad : elle s'ouvre sans réseau. Les fiches et les saisies sont ailleurs (IndexedDB, app.js).
   outils/visites_installer.py écrit ici la version et l'empreinte de chaque fichier. À déposer en dernier : tant qu'un fichier ne
   correspond pas, l'iPad garde l'ancienne app entière et réessaie plus tard.
   iOS 12 laisse souvent la nouvelle version de ce fichier en attente jusqu'au redémarrage de l'iPad (bogue WebKit 199110, corrigé dans
   iOS 16 seulement). app.js installe donc aussi les nouvelles versions lui-même (majApp) et note laquelle servir dans le cache « choix ». */
'use strict';
var VERSION = 'visites-e14f01b1cfe3';
var FICHIERS = {'./': 'sha256-nhhiOuGZ+Ubpvlk01LEyTliVskTbDVOOUDCzbNOtSBk=', 'index.html': 'sha256-nhhiOuGZ+Ubpvlk01LEyTliVskTbDVOOUDCzbNOtSBk=', 'style.css': 'sha256-iRkEb10/yfeM9ckhPlVbt4rNjD7UHq22+qlmM6u8frI=', 'ventes.js': 'sha256-nDa4BS5rU5QxrXCJUtFuxXb6ZPVUaLsJH06NUeP76hA=', 'app.js': 'sha256-J2rRMzkWpaQRfgM7SuqfMHogfuhdlUTvHgTWvW74hGw=', 'catalogue.js': 'sha256-UFpGCoj4r5pdKxnCq0NP3WqYzTrUSyUF/j9Wf4jgkzg=', 'catalogue.css': 'sha256-xY6DPgcapMEgNID9mO9xUj1zxM6UdXIWaLwGoRmw358=', 'catalogue-2027.json': 'sha256-C1gixrD3xtGmWfkOYY0ZveLUBQCJtQfe3dz1CtxDfB8=', 'pdf.js': 'sha256-trg6i6rVcICgkWV7PJQQihii2batLMBZDvZxjQifBDg=', 'bon.html': 'sha256-zpnNbnZueE/0CqD3tBwvjT5zeI3vWBaGWJMlHGiJutY=', 'bon.js': 'sha256-FU3A6iAceHhY5d60WvvtobdbDXZWVN86usPmNBVi4sY=', 'logo-menu.png': 'sha256-vpFUMPsRKr627ZeQx+Lzox++tcp56oWlszkpQy+Qwe8=', 'manifest.json': 'sha256-aHeCJA60bfR7k4mVPERpXg68XxuMmkMv43vbUwK1liM=', 'icone-180.png': 'sha256-UiPiExUg5BGWzNzm2YkbaiQu28FAL0dKNtZIZbsYbsw=', 'icone-192.png': 'sha256-oi+LmNA2pExrietTohYV+ZpBIr+UkwaXLfmrbyUhvZQ='};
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
