/* App « Visites » de l'iPad mini (iOS 12.5.7), 27/12/2026.
   Écrite pour Safari 12 : pas de « ?. », « ?? », replaceAll, ni rien d'arrivé après 2018 (outils/verifier_ipad.js le contrôle).
   Les fiches viennent de l'app Ventes (core/visites.py) et restent sur l'iPad. Chaque saisie est gardée ici d'abord, puis envoyée
   dès qu'il y a du réseau ; elle n'est oubliée que quand l'app Ventes dit l'avoir reçue.
   L'iPad montre, il ne décide pas : rayons, avis et remplaçantes arrivent tout faits de l'app Ventes.

   La commande d'un client marche aussi dans l'app Ventes, sur téléphone et sur ordinateur (30/12/2026, demandé par la maison : « la meme
   chose sur mobile ou site que sur l'ipad pour la partie commande clients uniquement ») : mêmes écrans, mêmes calculs, même PDF. HOTE
   (frontend/commande/monter.js) dit alors où dessiner, où garder les brouillons et à qui donner les saisies ; sur l'iPad il n'y en a pas. */
(function () {
'use strict';
function visites(HOTE) {
// Jamais dans le cadre d'un autre site (GitHub Pages ne permet pas de l'interdire autrement)
if (!HOTE && window.top !== window.self) { return null; }
// Tout ce qui est dessiné l'est dans DOC
var DOC = HOTE ? HOTE.racine : document;

var API = 'https://api.github.com/repos/', FORMAT = 1;
var VERSION = 'visites-379fb8b79ab1';    // écrit par outils/visites_installer.py, comme dans sw.js
var ETATS = {ok: 'OK', chg: 'À changer', rup: 'Rupture', rentrer: 'À rentrer'};
var SUIVANT = {ok: 'chg', chg: 'rup', rup: 'rentrer', rentrer: 'ok'};
var AVIS = {tourne: 'tourne bien', surveiller: 'à surveiller', progres: 'en progrès', faible: 'ne tourne pas', tot: 'trop tôt pour juger',
  perdue: 'plus achetée', neutre: 'rupture'};
var TYPES = {note: 'Note', appel: 'Appel', visite: 'Visite', relance: 'Relance'};
var SIGNES = {'🔴': 'Rouge', '🟡': 'Blanc', '🌸': 'Rosé', '🔵': 'Pétillant', '⚪': ''};
var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
var MOISL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
var JOURS = ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
// Jours avant l'anniversaire d'une promotion à partir desquels elle est annoncée
var AVANCE = 14;
// Les écrans de l'app Ventes (ventes.js), à côté des visites
var Vt = HOTE ? HOTE.ventes : window.Ventes;

// j : jour de visite montré (0 = aujourd'hui) ; cmd : commandes en cours de saisie, par client ; mails : dernière adresse d'envoi
var S = {paq: null, ops: [], tour: [], cle: null, etag: '', vue: 'jour', j: 0, cid: null, onglet: 'essentiel', q: '', qt: '', coul: '', rep: '',
  ray: '', f: '', pli: '', tout: false, prio: false, sansjour: false, ranger: false, cmd: {}, mails: '', pannes: [], hui: '',
  mode: 'visites', laisse: {}, etagv: '', ventes: '', visite: null, reseau: '', dernier: '', ecart: 0, depuis: 0, mesure: false, garde: false, feuille: null, brouillon: {}};
var parId = {}, memo = {};

// ── Petits outils ──
function $(s) { return DOC.querySelector(s); }
function tous(s) { return Array.prototype.slice.call(DOC.querySelectorAll(s)); }
function actif() { return HOTE ? HOTE.actif() : document.activeElement; }
function e(t) {
  return String(t === null || t === undefined ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
}
function cle(r) { return String(r || '').trim().toUpperCase().replace(/^0+(?=.)/, ''); }
function sans(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function trouve(q, t) { t = sans(t); return sans(q).split(/\s+/).every(function (m) { return t.indexOf(m) >= 0; }); }
// « 2026-12-28 10:02:00 » en date : les vieux Safari lisent parfois ce texte en heure universelle
function date(s) { return new Date(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13), +s.slice(14, 16), +s.slice(17, 19)); }
function hm(s) { return s.slice(11, 16).replace(':', '\u00a0h\u00a0'); }
function deux(n) { return (n < 10 ? '0' : '') + n; }
// L'heure juste : celle de l'iPad, corrigée de son écart avec Internet, et jamais avant le dernier échange (batterie vidée)
function instant() { return Math.max(Date.now() + S.ecart, S.depuis); }
function jour(d) { d = d || new Date(instant()); return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()); }
function heure(d) { d = d || new Date(instant()); return jour(d) + ' ' + deux(d.getHours()) + ':' + deux(d.getMinutes()) + ':' + deux(d.getSeconds()); }
function dans(n) { var d = new Date(instant()); d.setDate(d.getDate() + n); return jour(d); }
function dmy(s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : ''; }
function jourDit(s) { return s ? (JOURS[date(s + ' 12:00:00').getDay()] || 'dimanche') + ' ' + dmy(s) : ''; }
function moisDit(m) { return m ? MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4) : 'jamais'; }
function court(t) { return t.replace(/janvier/g, 'janv.').replace(/février/g, 'févr.').replace(/avril/g, 'avr.').replace(/juillet/g, 'juil.').replace(/septembre/g, 'sept.').replace(/octobre/g, 'oct.').replace(/novembre/g, 'nov.').replace(/décembre/g, 'déc.').replace(' à ', '–'); }
function joursDepuis(s) { return Math.round((new Date(jour() + 'T12:00:00') - new Date(s.slice(0, 10) + 'T12:00:00')) / 864e5); }
function nombre(v, d) {
  var s = Math.abs(v).toFixed(d || 0).split('.');
  return (v < 0 ? '−' : '') + s[0].replace(/\B(?=(\d{3})+$)/g, '\u00a0') + (s[1] ? ',' + s[1] : '');
}
function euros(v, d) { return nombre(v, d) + '\u00a0€'; }
function pl(n, un, des) { return nombre(n) + ' ' + (n < 2 ? un : des); }
function numero() {
  var a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
}
function point(gamme) {
  var c = S.paq && S.paq.teintes[gamme];
  return '<i class="pt"' + (c ? ' style="--c:' + e(c) + '"' : '') + ' role="img" aria-label="' + e(gamme || 'couleur à choisir') + '"></i>';
}
// Une phrase de l'app Ventes : ses signes de couleur deviennent des points
function phrase(t) {
  var h = e(t);
  Object.keys(SIGNES).forEach(function (s) { h = h.split(s).join(point(SIGNES[s])); });
  return h.replace(/\s+(<i class="pt")/g, '$1');
}
function brut(t) { Object.keys(SIGNES).forEach(function (s) { t = t.split(s).join(''); }); return t.replace(/ +/g, ' ').trim(); }

// ── Ce que l'iPad garde (IndexedDB ; les saisies sont aussi en double dans localStorage) ──
var base = null;
function ouvrir() {
  if (base) { return Promise.resolve(base); }
  return new Promise(function (ok, non) {
    var r = indexedDB.open('visites', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('v'); };
    r.onsuccess = function () { base = r.result; base.onclose = function () { base = null; }; ok(base); };
    r.onerror = function () { non(r.error); };
  });
}
function lire(k) {
  if (HOTE) { return Promise.resolve(HOTE.lire(k)); }
  return ouvrir().then(function (b) {
    return new Promise(function (ok, non) {
      var r = b.transaction('v').objectStore('v').get(k);
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { non(r.error); };
    });
  });
}
function garder(k, v) {
  if (HOTE) { HOTE.garder(k, v); return Promise.resolve(); }
  return ouvrir().then(function (b) {
    return new Promise(function (ok, non) {
      var t = b.transaction('v', 'readwrite');
      t.objectStore('v').put(v, k);
      t.oncomplete = function () { ok(); };
      t.onerror = t.onabort = function () { non(t.error); };
    });
  });
}
function garderOps() {
  memo = {};
  var deuxieme = false;
  if (HOTE) { return garder('ops', S.ops); }
  try { localStorage.setItem('ops', JSON.stringify(S.ops)); deuxieme = true; } catch (x) { deuxieme = false; }
  return garder('ops', S.ops).catch(function () {
    if (!deuxieme) { toast('Saisie non gardée : la mémoire de l\'iPad est pleine.'); }
  });
}
function garderReste() {
  return garder('reste', {tour: S.tour, visite: S.visite, rep: S.rep, dernier: S.dernier, ecart: S.ecart, depuis: S.depuis, brouillon: S.brouillon, cmd: S.cmd, mails: S.mails}).catch(function () {});
}

// ── Chiffrement : rien ne sort de l'iPad en clair ──
function octets(t) { return new TextEncoder().encode(t); }
// Le code ouvre acces.bin, posé à côté de l'app : l'adresse de la boîte aux lettres et son jeton, chiffrés
function cleDuCode(code) {
  var c = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return crypto.subtle.importKey('raw', octets(c), {name: 'PBKDF2'}, false, ['deriveBits']).then(function (k) {
    return crypto.subtle.deriveBits({name: 'PBKDF2', salt: octets('visites-vdoc-1'), iterations: 200000, hash: 'SHA-256'}, k, 256);
  }).then(function (b) { return new Uint8Array(b); });
}
function acces(aesBrut) {
  return delai(fetch('acces.bin?' + numero(), {cache: 'no-store', redirect: 'error'})).then(function (r) {
    if (r.status === 404) { throw new Error('vide'); }
    if (r.status !== 200) { throw new Error('relais'); }
    return r.arrayBuffer();
  }).then(function (b) { return dechiffrer(b, aesBrut).catch(function () { throw new Error('refuse'); }); })
    .then(function (a) { return {aes: aesBrut, depot: a.depot, jeton: a.jeton, boite: a.boite}; });
}
function aes(usage, brute) { return crypto.subtle.importKey('raw', brute || S.cle.aes, {name: 'AES-GCM'}, false, [usage]); }
function chiffrer(objet) {
  var iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  return aes('encrypt').then(function (k) { return crypto.subtle.encrypt({name: 'AES-GCM', iv: iv}, k, octets(JSON.stringify(objet))); })
    .then(function (b) {
      var s = new Uint8Array(12 + b.byteLength);
      s.set(iv);
      s.set(new Uint8Array(b), 12);
      return s;
    });
}
function dechiffrer(tampon, brute) {
  var a = new Uint8Array(tampon);
  return aes('decrypt', brute).then(function (k) { return crypto.subtle.decrypt({name: 'AES-GCM', iv: a.slice(0, 12)}, k, a.slice(12)); })
    .then(function (b) { return JSON.parse(new TextDecoder().decode(b)); });
}

// ── Échanges avec la boîte aux lettres : un dépôt GitHub privé (core/visites_relais.py dit ce qu'il contient) ──
function delai(p) {
  return Promise.race([p, new Promise(function (_, non) { setTimeout(function () { non(new Error('lent')); }, 45000); })]);
}
function appel(chemin, corps, etag) {
  var h = {'Authorization': 'Bearer ' + S.cle.jeton, 'Accept': 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28'};
  if (!corps && etag) { h['If-None-Match'] = etag; }
  if (corps) { h['Content-Type'] = 'application/json'; }
  return delai(fetch(API + S.cle.depot + '/contents/' + chemin, {method: corps ? 'PUT' : 'GET', headers: h, body: corps ? JSON.stringify(corps) : undefined,
    cache: 'no-store', credentials: 'omit', redirect: 'error'})).then(function (r) {
    // Le wifi d'un magasin peut répondre à la place de GitHub tant que ses conditions ne sont pas acceptées
    if (!r.headers.get('X-GitHub-Request-Id')) { throw new Error('portail'); }
    if (r.status === 401) { throw new Error('refuse'); }
    if ((corps ? [200, 201] : [200, 304, 404]).indexOf(r.status) < 0) { throw new Error('relais'); }
    return r;
  });
}
// Jeton changé dans l'app Ventes, même code : le nouveau est déjà dans acces.bin, rien à taper
function insister(f) {
  return f().catch(function (x) {
    if (x.message !== 'refuse') { throw x; }
    var avant = S.cle;
    return acces(avant.aes).then(function (k) {
      if (k.jeton === avant.jeton) { throw x; }
      S.cle = k;
      return garder('cle', k).then(f);
    });
  });
}
// L'heure du serveur fait foi : les saisies pas encore parties sont redatées de la différence
function mesurer() {
  if (S.mesure) { return Promise.resolve(); }
  return delai(fetch('index.html?' + numero(), {method: 'HEAD', cache: 'no-store', redirect: 'error'})).then(function (r) { regler(Date.parse(r.headers.get('Date'))); }).catch(function () {});
}
function regler(juste) {
  if (!juste) { return; }
  var d = juste - Date.now(), saut;
  if (Math.abs(d) < 5000) { d = 0; }
  saut = d - S.ecart;
  S.ecart = d;
  S.depuis = juste;
  S.mesure = true;
  if (Math.abs(saut) < 60000) { return; }
  S.ops.forEach(function (o) { if (!o.parti && !o.refus) { o.u = Math.min(o.u + saut, S.depuis); o.t = heure(new Date(o.u)); if (o.debut) { o.debut = heure(new Date(date(o.debut).getTime() + saut)); } } });
  if (S.visite) { S.visite.u = Math.min(S.visite.u + saut, S.depuis); S.visite.t = heure(new Date(S.visite.u)); }
  garderOps();
}
var enCours = null, minuteur = null;
function synchroniser() {
  if (enCours) { return enCours; }
  if (!S.cle || navigator.onLine === false) { S.reseau = 'hors'; etatReseau(); return Promise.resolve(false); }
  S.reseau = 'cours';
  etatReseau();
  enCours = mesurer().then(function () { return insister(envoyer); }).then(function () { return null; }, function (x) {
    // La boîte ne prend rien : on vient quand même chercher les fiches
    if (x.message === 'relais') { return x; }
    throw x;
  }).then(function (panne) { return insister(recevoir).then(function () { if (panne) { throw panne; } }); }).then(function () {
    S.reseau = 'ok';
    S.dernier = heure();
    majApp();
    visuels();
    return garderReste().then(function () { return true; });
  }).catch(function (x) {
    // En HTTPS, un wifi pas encore validé coupe l'échange sans rien dire : connecté, mais l'appel échoue
    S.reseau = /^(refuse|relais|format|cle)$/.test(x.message) ? x.message :
      x.message === 'portail' || (x instanceof TypeError && navigator.onLine !== false) ? 'portail' : 'hors';
    return false;
  }).then(function (r) { enCours = null; etatReseau(); return r; });
  return enCours;
}
// La nouvelle version de l'app, installée par la page elle-même : sous iOS 12, le service worker peut rester sur l'ancienne pendant des jours.
// Tout est téléchargé et vérifié à part ; sw.js ne sert la nouvelle version qu'une fois complète
var maj = {vue: 0, prete: '', cours: false};
function neuf(f, o) {
  return fetch(f + '?neuf=' + instant(), Object.assign({cache: 'no-store', redirect: 'error'}, o)).then(function (r) { if (!r.ok) { throw new Error(f); } return r; });
}
function majApp() {
  if (maj.cours || maj.prete || !window.caches || instant() - maj.vue < 3e5) { return; }
  maj.cours = true;
  neuf('sw.js').then(function (r) { return r.text(); }).then(function (t) {
    var v = /VERSION = '(visites-[0-9a-f]{12})'/.exec(t), re = /'([^']+)': '(sha256-[^']+)'/g, l = [], m;
    maj.vue = instant();
    if (!v || v[1] === VERSION) { return null; }
    while ((m = re.exec(t))) { l.push([m[1], m[2]]); }
    if (l.length < 5) { return null; }
    return caches.open(v[1]).then(function (c) {
      return Promise.all(l.map(function (x) {
        return neuf(x[0], {integrity: x[1]}).then(function (r) {
          return r.arrayBuffer().then(function (b) { return c.put(x[0], new Response(b, {headers: {'Content-Type': r.headers.get('Content-Type') || ''}})); });
        });
      }));
    }).then(function () { return caches.open('choix'); }).then(function (c) { return c.put('version', new Response(v[1])); }).then(function () {
      maj.prete = v[1];
      if ($('.nav')) { rendre(true); }
      return caches.keys();
    }).then(function (k) { return Promise.all(k.filter(function (x) { return x.indexOf('visites-') === 0 && x !== VERSION && x !== v[1]; }).map(function (x) { return caches.delete(x); })); });
  }).catch(function () { maj.vue = instant() - 24e4; }).then(function () { maj.cours = false; });
}
// Le catalogue à montrer aux clients : ses textes sont dans l'app, ses images arrivent une fois pour toutes avec du réseau (9 Mo)
var vis = {n: 0, sur: 0, cours: false, fini: false}, cat27 = null;
function catalogue() { return cat27 ? Promise.resolve(cat27) : fetch('catalogue-2027.json').then(function (r) { if (!r.ok) { throw new Error('catalogue'); } return r.json(); }).then(function (d) { cat27 = d; return d; }); }
function visuels() {
  if (vis.cours || vis.fini || !window.caches) { return; }
  vis.cours = true;
  Promise.all([catalogue(), caches.open('visuels')]).then(function (r) {
    var l = Catalogue.images(r[0]), c = r[1];
    return c.keys().then(function (k) {
      var la = {}, manque;
      k.forEach(function (q) { la[q.url.split('/catalogue/')[1]] = 1; });
      manque = l.filter(function (f) { return !la[f]; });
      Object.assign(vis, {sur: l.length, n: l.length - manque.length});
      function suite() {
        var f = manque.shift();
        if (!f) { return Promise.resolve(); }
        return fetch('catalogue/' + f, {redirect: 'error'}).then(function (x) {
          if (!x.ok || !/^image\//.test(x.headers.get('Content-Type') || '')) { throw new Error(f); }
          return c.put('catalogue/' + f, x);
        }).then(function () { vis.n++; return suite(); });
      }
      return Promise.all([suite(), suite(), suite()]).then(function () {
        vis.fini = true;
        return Promise.all(Object.keys(la).filter(function (f) { return l.indexOf(f) < 0; }).map(function (f) { return c.delete('catalogue/' + f); }));
      });
    });
  }).catch(function () {}).then(function () { vis.cours = false; });
}
function ouvrirCatalogue() {
  var ou = $('#catalogue'), avant = document.activeElement;
  catalogue().then(function (d) {
    if (ou.firstChild) { return; }
    Catalogue.monter(ou, {donnees: d, base: 'catalogue/', fermer: function () { ou.innerHTML = ''; if (avant && avant.focus && document.body.contains(avant)) { avant.focus(); } }});
    $('#catalogue .c27-corps').focus();
  }).catch(function () { toast('Le catalogue n\'est pas encore sur l\'iPad : rouvrez-le avec du réseau.'); });
}
function envoyer() {
  // Envoyée depuis deux jours sans être reprise : renvoyée, au cas où (l'app Ventes ne reprend jamais deux fois la même)
  var lot = S.ops.filter(function (o) { return !o.refus && (!o.parti || instant() - o.parti > 1728e5); });
  if (!lot.length) { return Promise.resolve(); }
  return chiffrer({format: FORMAT, ops: lot}).then(function (b) {
    var t = '';
    for (var i = 0; i < b.length; i += 8192) { t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); }
    return appel('r/' + numero() + '.bin', {message: 'iPad', branch: 'saisies-' + S.cle.boite, content: btoa(t)});
  }).then(function () {
    lot.forEach(function (o) { o.parti = instant(); });
    return garderOps();
  });
}
// Un fichier de la boîte, déchiffré, s'il a changé depuis l'étiquette : {p: son contenu, etag} ; null sinon
function chercher(nom_, etag) {
  return appel(nom_ + '?ref=fiches-' + S.cle.boite, null, etag).then(function (r) {
    if (r.status !== 200) { return null; }
    var tag = r.headers.get('ETag') || '';
    return r.text().then(function (t) {
      return Promise.resolve().then(function () {
        var b = atob(t), a = new Uint8Array(b.length);
        for (var i = 0; i < b.length; i++) { a[i] = b.charCodeAt(i); }
        return dechiffrer(a);
      }).catch(function () { throw new Error('cle'); });
    }).then(function (p) { return {p: p, etag: tag}; });
  });
}
function recevoir() {
  return chercher('paquet.txt', S.etag).then(function (r) {
    if (!r) { return null; }
    if (r.p.format !== FORMAT) { throw new Error('format'); }
    // Gardé d'abord, montré ensuite : une coupure ici laisse l'ancien paquet entier
    return garder('paquet', r).then(function () { S.etag = r.etag; poser(r.p); return garderOps(); }).then(function () { rendre(true); });
  }).then(recevoirVentes);
}
// Les ventes viennent après les fiches ; si elles manquent (app Ventes plus ancienne) ou ne se lisent pas, les visites marchent quand même
function recevoirVentes() {
  return chercher('ventes.txt', S.etagv).then(function (r) {
    if (!r) { return null; }
    if (r.p.format !== 1) { S.ventes = 'format'; return null; }
    return garder('ventes', r).then(function () { S.ventes = ''; S.etagv = r.etag; Vt.poser(r.p); if (S.mode === 'ventes' || S.onglet === 'ventes') { rendre(true); } });
  }, function (x) { if (x.message !== 'cle') { throw x; } });
}
function poser(p) {
  S.paq = p;
  parId = {};
  p.clients.forEach(function (c) { parId[c.id] = c; });
  S.ops = S.ops.filter(function (o) { return p.recues[o.id] !== 'ok'; });
  S.ops.forEach(function (o) { if (p.recues[o.id]) { o.refus = p.recues[o.id]; } });
  memo = {};
  // Les bons que l'app Ventes n'a pas pu envoyer ces derniers jours : à dire, sinon personne ne le saurait
  S.pannes = [];
  p.clients.forEach(function (c) { (c.bons || []).forEach(function (b) { if (/^(echec|doute)$/.test(b.etat) && joursDepuis(b.le) < 8) { S.pannes.push([c, b]); } }); });
}
// Dans l'app Ventes, un bon est enregistré tout de suite ; un bon supprimé attend le temps de « Annuler »
function bientot(k) {
  clearTimeout(minuteur);
  if (!HOTE) { minuteur = setTimeout(synchroniser, 9000); } else if (k === 'oterbon') { minuteur = setTimeout(deposer, 7500); } else { deposer(); }
}
// Pas de réponse au bout de 15 secondes : on redemande. L'app Ventes ne reprend pas deux fois la même saisie
var depots = 0;
function deposer() {
  var l = S.ops.filter(function (o) { return !o.refus; });
  clearTimeout(minuteur);
  if (!l.length || !HOTE.la()) { return; }
  if (++depots > 5) { toast('Pas encore enregistré : vérifiez votre connexion, puis rechargez la page. Rien n\'est perdu.'); depots = 0; return; }
  l.forEach(function (o) { o.parti = instant(); });
  garderOps();
  HOTE.envoyer(l);
  minuteur = setTimeout(deposer, 15000);
}

// ── Les saisies ──
function saisir(cid, k, champs) {
  var o = {id: numero(), t: heure(), u: instant(), n: S.ops.reduce(function (m, a) { return Math.max(m, a.n + 1); }, Date.now()), c: cid, code: parId[cid].code, k: k};
  Object.keys(champs || {}).forEach(function (x) { o[x] = champs[x]; });
  if (k === 'etat' || k === 'jours') {       // plusieurs touchers sur la même chose : seul le dernier compte
    S.ops = S.ops.filter(function (a) { return a.parti || a.refus || a.k !== k || a.c !== cid || cle(a.ref) !== cle(o.ref); });
  }
  S.ops.push(o);
  suivre(o);
  garderOps();
  bientot(k);
  return o;
}
// Le journal de la visite en cours, pour son compte rendu : il reste entier même quand l'app Ventes a déjà repris les saisies
function suivre(o) {
  if (!S.visite || S.visite.c !== o.c || /^(note|relance|visite|jours|place)$/.test(o.k)) { return; }
  S.visite.faits = S.visite.faits.filter(function (a) { return o.k !== 'etat' || a.k !== 'etat' || cle(a.ref) !== cle(o.ref); });
  S.visite.faits.push({id: o.id, k: o.k, ref: o.ref, etat: o.etat, par: o.par, name: o.name, role: o.role, num: o.k === 'commande' ? numBon(o) : o.num || '', apres: o.apres, bon: o.bon});
  garderReste();
}
function annuler(id) {
  var o = S.ops.filter(function (x) { return x.id === id; })[0];
  if (!o || o.parti || enCours) { toast('Déjà envoyé : corrigez la saisie à la main.'); return; }
  S.ops = S.ops.filter(function (x) { return x.id !== id; });
  if (S.visite) { S.visite.faits = S.visite.faits.filter(function (a) { return a.id !== id; }); }
  if (o.prec) { S.ops.push(o.prec); suivre(o.prec); }
  if (o.k === 'commande' || o.k === 'modifbon') { remettre(o); S.onglet = 'commande'; }
  garderOps();
  garderReste();
  rendre();
}

// La fiche d'un client : le paquet, plus ses saisies pas encore reprises par l'app Ventes
function fiche(cid) {
  if (memo[cid]) { return memo[cid]; }
  var c = parId[cid];
  var f = {c: c, contacts: c.contacts.slice(), notes: c.notes.slice(), jours: (c.jours || []).slice(), bons: (c.bons || []).slice(), rayon: c.rayon.map(function (x) {
    return {ref: x[0], ray: x[1], etat: x[2], par: x[3], note: x[4], auto: !!x[5]};
  })};
  function ou(ref) { for (var i = 0; i < f.rayon.length; i++) { if (cle(f.rayon[i].ref) === cle(ref)) { return i; } } return -1; }
  // Une cuvée arrêtée ajoutée au rayon y entre « À changer », comme dans l'app Ventes (core/remplacer.mettre_en_rayon)
  function neuve(ref) {
    var x = {ref: ref, ray: cuvee(ref)[1], etat: cuvee(ref)[7] === 'a' ? 'chg' : 'ok', par: '', note: '', auto: false};
    if (x.etat === 'chg') { x.par = (remplacantes(f, x) || [])[0] || ''; }
    return x;
  }
  S.ops.filter(function (o) { return o.c === cid && !o.refus; }).sort(function (a, b) { return a.n - b.n; }).forEach(function (o) {
    var i = o.ref ? ou(o.ref) : -1;
    if (o.k === 'etat' && i >= 0) {
      f.rayon[i] = {ref: f.rayon[i].ref, ray: f.rayon[i].ray, etat: o.etat, par: o.etat === 'chg' ? o.par || '' : '', note: f.rayon[i].note, auto: false};
    } else if (o.k === 'ajout' && i < 0) { f.rayon.push(neuve(o.ref)); }
    else if (o.k === 'retrait' && i >= 0) { f.rayon.splice(i, 1); }
    else if (o.k === 'echange' && i >= 0) {
      var x = neuve(o.par), la = ou(o.par);
      if (la >= 0) { f.rayon.splice(i, 1); } else { f.rayon.splice(i, 1, x); }
    } else if (o.k === 'note') { f.notes.unshift({id: null, le: o.t.slice(0, 10), type: o.type, txt: o.txt, suivi: o.suivi || '', fait: 0, par: 'iPad', op: o}); }
    else if (o.k === 'visite') { f.notes.unshift({id: null, le: o.debut.slice(0, 10), type: 'visite', txt: o.txt || 'Visite faite.', suivi: o.suivi || '', fait: 0, par: 'iPad', de: o.debut, a: o.debut.slice(0, 10) === o.t.slice(0, 10) ? o.t : '', op: o}); }
    else if (o.k === 'jours') { f.jours = o.jours.slice(); }
    else if (o.k === 'commande') {
      f.bons.unshift({id: o.id, num: numBon(o), le: o.t, avant: o.avant, apres: o.apres, etat: o.mails.length ? 'local' : 'main', lignes: o.lignes, pieds: o.pieds, mails: o.mails, rem: o.rem, rep: o.rep, liv: o.liv || '',
        dit: !o.mails.length ? 'Envoi avec Gmail' : o.parti ? 'Transmis, l\'app Ventes va l\'envoyer à ' + o.mails.join(', ') : 'Partira dès qu\'il y aura du réseau, à ' + o.mails.join(', ')});
    } else if (o.k === 'modifbon') {
      // Comme commandes.modifier() : un bon que l'app Ventes allait envoyer part toujours tout seul, dans sa nouvelle version
      f.bons = f.bons.map(function (b) {
        return b.id !== o.bon ? b : Object.assign({}, b, {avant: o.avant, apres: o.apres, lignes: o.lignes, pieds: o.pieds, rem: o.rem, liv: o.liv || '', modif: o.t},
          /^(local|a_envoyer|echec)$/.test(b.etat) ? {} : {etat: 'main', dit: 'Modifié le ' + dmy(o.t).slice(0, 5) + ' à ' + hm(o.t) + ' : à envoyer avec Gmail'});
      });
    } else if (o.k === 'oterbon') { f.bons = f.bons.filter(function (b) { return b.id !== o.bon; });
    } else if (o.k === 'place' && i >= 0) {
      var y = f.rayon.splice(i, 1)[0], d = o.devant ? ou(o.devant) : -1;
      if (d < 0 && o.derriere) { d = ou(o.derriere) + 1 || -1; }
      if (d < 0) { d = f.rayon.length; }
      f.rayon.splice(d, 0, y);
    } else if (o.k === 'relance') {
      f.notes = f.notes.map(function (n) { return n.id === o.note ? Object.assign({}, n, {fait: 1}) : n; });
    } else if (o.k === 'contact') {
      var ct = {id: o.contact || null, role: o.role, name: o.name, phone: o.phone, email: o.email, notes: o.notes};
      if (o.contact) { f.contacts = f.contacts.map(function (n) { return n.id === o.contact ? ct : n; }); } else { f.contacts.push(ct); }
    }
  });
  memo[cid] = f;
  return f;
}
function cuvee(ref) {
  var t = S.paq.cuvees;
  if (t[ref]) { return t[ref]; }
  if (!S.paq.alias) {
    S.paq.alias = {};
    Object.keys(t).forEach(function (r) { S.paq.alias[cle(r)] = r; });
  }
  return t[S.paq.alias[cle(ref)]] || ['Réf. ' + ref, 'rouge', '', '', '', '', 0, '', '', 0];
}
function nom(ref) { var v = cuvee(ref); return e(v[0]) + point(v[2]); }
function prix(c, ref) {
  var g = S.paq.grilles[c.grille], p = g && g.prix[cle(ref)];
  if (!p) { return null; }
  var i = new Date(instant()).getFullYear() - S.paq.jour_an;
  return {an: p[i > 0 ? 1 : 0], plus: i > 0 ? null : p[1]};
}
// Ce qui se vend par mois ici, dans sa couleur : les deux seuils viennent de l'app Ventes (analyse_articles.ROT_BAS, ROT_HAUT)
function teinte(q) { var s = S.paq.seuils; return !s || q == null ? '' : q <= s[0] ? ' r-bas' : q >= s[1] ? ' r-haut' : ' r-moy'; }
function rotation(q, dit) { return '<span class="rot' + teinte(q) + '">' + (q == null ? '' : nombre(q, q < 10 && q % 1 ? 1 : 0) + '<small>' + dit + '</small>') + '</span>'; }
// À côté : ce qu'elle a vendu ici en tout sur les 12 derniers mois finis (« b12 », fait par l'app Ventes)
function surUnAn(c, ref) { return (c.b12 || {})[cle(ref)] || 0; }
function colonneAn(c, ref) { var n = surUnAn(c, ref); return '<span class="rot an">' + (n ? nombre(n) + '<small>en 12 mois</small>' : '') + '</span>'; }
function rotationDite(q, dit) { return q != null ? '<b class="' + teinte(q).trim() + '">' + nombre(q, q < 10 && q % 1 ? 1 : 0) + dit + '</b>' : ''; }
function cleRotation(f) {
  var s = S.paq.seuils;
  return !s || !f.rayon.some(function (x) { return f.c.rot[cle(x.ref)]; }) ? '' : '<p class="petit cle">Ventes par mois, moyenne des 12 derniers mois : <b class="r-bas">' + s[0] + ' ou moins</b> · <b class="r-moy">' + (s[0] + 1) + ' à ' + (s[1] - 1) + '</b> · <b class="r-haut">' + s[1] + ' ou plus</b></p>';
}
// Par quoi remplacer : la liste faite par l'app Ventes pour cette cuvée, moins ce qui est entré en rayon depuis.
// null : cuvée ajoutée hors ligne, sa liste viendra au prochain échange. « toutes » (29/12/2026) : la même couleur seulement, la même
// appellation, puis les autres, puis les autres contenances, du prix le plus proche au plus éloigné (core/remplacer._tri_toutes).
function libres(f, x) {
  var pris = {};
  f.c.chez.forEach(function (r) { pris[r] = 1; });
  f.rayon.forEach(function (r) { pris[cle(r.ref)] = 1; if (r.par && r.ref !== x.ref) { pris[cle(r.par)] = 1; } });
  return function (r) { var v = cuvee(r); return !v[7] && v[6] && !pris[cle(r)]; };
}
var TEINTES = {'Rouge': 'les rouges', 'Rosé': 'les rosés', 'Blanc': 'les blancs', 'Pétillant': 'les pétillants'};
function remplacantes(f, x, toutes) {
  var c = f.c, i = c.rempl.i[cle(x.ref)], libre = libres(f, x);
  if (!toutes) { return i === undefined ? null : c.rempl.l[i].filter(libre); }
  var g = teinteVin(x.ref);
  return Object.keys(S.paq.cuvees).filter(function (r) { return libre(r) && (!g || teinteVin(r) === g); }).sort(function (a, b) {
    return place(a, x.ref) - place(b, x.ref) || loin(c, a, x.ref) - loin(c, b, x.ref) || S.paq.cuvees[a][6] - S.paq.cuvees[b][6];
  });
}
// Sa couleur, vide si elle n'est pas choisie ou « Autre »
function teinteVin(ref) { var g = cuvee(ref)[2]; return g === 'Autre' ? '' : g || ''; }
// La clé de son appellation ; données d'avant le 29/12/2026 : son nom, sauf « AOP » tout court, qui n'en dit pas assez
function appellation(ref) { var v = cuvee(ref); return v[11] !== undefined ? v[11] : / /.test(v[3] || '') ? v[3] : ''; }
function place(ref, autre) { var a = appellation(autre); return cuvee(ref)[10] !== cuvee(autre)[10] ? 2 : a && appellation(ref) === a ? 0 : 1; }
function loin(c, ref, autre) { var a = vaut(c, ref), b = vaut(c, autre); return a && b ? Math.round(Math.abs(a - b) * 100) : 1e9; }
// Faut-il la remplacer, et par quoi : le verdict de l'app Ventes (compte_rendu.verdicts), ou la remplaçante déjà choisie dans « Rayon »
function conseil(f, x) {
  if (!x) { return null; }
  var v = cuvee(x.ref), d = ((f.c.cr || {}).verdict || {})[cle(x.ref)] || [], l;
  if (x.etat === 'chg' && x.par) { return {t: 'À remplacer par', l: [x.par]}; }
  if (v[7] || x.etat === 'chg' || d[0] === 'sortir') {
    l = d.slice(1).filter(libres(f, x));
    // « sortir » sans remplaçante : l'app Ventes n'en a pas trouvé à un prix voisin
    if (!l.length && !(d[0] === 'sortir' && d.length === 1)) { l = (remplacantes(f, x) || []).slice(0, 2); }
    return {t: v[7] === 'r' ? 'En attendant' : l.length ? 'À remplacer par' : 'À remplacer', l: l, rien: l.length ? '' : 'rien à un prix voisin'};
  }
  return d[0] === 'garder' ? {t: 'Vend peu mais rapporte : à garder', l: []} : d[0] === 'manque' ? {t: 'A été en rupture : trop tôt pour la remplacer', l: []} : null;
}
function conseilDit(k) { return k.t + (k.l.length ? ' ' + k.l.map(nom).join(' ou ') : '') + (k.rien ? ', ' + k.rien : ''); }
function avisDit(c, ref) { var a = c.avis[cle(ref)]; return a && AVIS[a] ? '<span class="avis ' + e(a) + '">' + AVIS[a] + '</span>' : ''; }
// Son prix chez ce client, sinon celui de la maison ; et l'écart avec la cuvée à remplacer
function vaut(c, ref) { var p = prix(c, ref); return (p && p.an) || cuvee(ref)[9] || 0; }
function compare(c, ref, autre) {
  var a = vaut(c, ref), b = vaut(c, autre), d = a - b;
  if (!a) { return ''; }
  return euros(a, 2) + ' HT' + (!b ? '' : Math.abs(d) < 0.005 ? ' (même prix)' : ' (' + (d > 0 ? '+' : '') + euros(d, 2) + ')') + (prix(c, ref) ? '' : ', pas dans son tarif');
}

// ── Commande : brouillon par client, calcul, texte ──
// Tout est en centimes. La même règle que core/commandes.py (calcul), qui refait ces totaux avant d'envoyer le bon : ne pas changer l'un sans l'autre
function colis(ref) { var v = cuvee(ref); return (v[10] || (v[1] === 'cubi' ? 'cubi' : 'btl')) === 'btl' ? 6 : 1; }
function estBib(ref) { var v = cuvee(ref); return (v[10] || v[1]) === 'cubi'; }
function gratuites(q, n, offre) {
  if (!offre) { return 0; }
  var x = offre[0], y = offre[1];
  if (n === 1 || n % (x + y) === 0) { return Math.floor(q / (x + y)) * y; }
  return Math.floor(Math.floor(q / n) / (x + y)) * y * n;
}
function calculer(b) {
  var t = {lignes: [], pieds: [], avant: 0, net: 0, apres: 0};
  b.lignes.forEach(function (l) {
    var g = gratuites(l.q, l.colis, l.offre), x = {grat: g, brut: l.q * Math.max(l.pu, l.tarif || 0), net: Math.floor(((l.q - g) * l.pu * (1000 - l.pct) + 500) / 1000)};
    t.lignes.push(x);
    t.avant += x.brut;
    t.net += x.net;
  });
  t.apres = t.net;
  b.pieds.forEach(function (p) {
    var m = Math.floor((p.i.reduce(function (s, i) { return s + t.lignes[i].net; }, 0) * p.pct + 5000) / 10000);
    t.pieds.push(m);
    t.apres -= m;
  });
  return t;
}
// Le tarif du client, en centimes, 0 s'il n'y est pas
function tarifDe(cid, ref) { var p = prix(parId[cid], ref); return p && p.an ? Math.round(p.an * 100) : 0; }
// Sur une ligne, pu : le prix facturé ; tarif : son prix habituel. Plus haut que pu, il en fait un prix promo (29/12/2026)
function brouillonDe(cid) {
  var d = S.cmd[cid] || {l: [], pied: false, rem: ''};
  d.l.forEach(function (l) { if (l.tarif === undefined) { l.tarif = tarifDe(cid, l.ref) || l.pu; } });
  return d;
}
// Le bon en cours de modification dans ce panier : {id, num, le, rep}. S'il a été supprimé entre-temps, le panier est une commande neuve
function modifie(cid) {
  var m = brouillonDe(cid).bon;
  return m && fiche(cid).bons.some(function (b) { return b.id === m.id; }) ? m : null;
}
function lignesDe(cid) { return brouillonDe(cid).l.filter(function (l) { return l.q > 0; }); }
function ligneDe(cid, ref, creer) {
  var d = brouillonDe(cid), l = d.l.filter(function (x) { return cle(x.ref) === cle(ref); })[0], z = d.tout || {};
  if (!l && creer) {
    l = {ref: ref, q: 0, pu: tarifDe(cid, ref), tarif: tarifDe(cid, ref), pct: z.pct || 0, offre: z.offre || null};
    d.l.push(l);
    S.cmd[cid] = d;
  }
  return l;
}
function garderCmd(cid) {
  var d = S.cmd[cid];
  if (d) { d.l = d.l.filter(function (l) { return l.q > 0; }); if (!d.l.length && !d.rem && !modifie(cid)) { delete S.cmd[cid]; } }
  garderReste();
}
// Le panier tel que le bon a été relu, à ses prix et ses offres. o.bon : la saisie modifie ce bon-là. Un bon de cette année pris avant
// la case « Prix promo » dit seulement son prix : plus bas que le tarif du client, il devient un prix promo
function remettre(o) {
  var an = (o.le || o.t).slice(0, 4) === jour().slice(0, 4);
  S.cmd[o.c] = {l: o.lignes.map(function (x) { return {ref: x.ref, q: x.q, pu: x.pu, tarif: x.tarif || (an && tarifDe(o.c, x.ref)) || x.pu, pct: x.pct, offre: x.offre, box: !!x.box, vu: x}; }), pied: o.pieds.length > 0, rem: o.rem || '', liv: o.liv};
  if (o.bon) { S.cmd[o.c].bon = {id: o.bon, num: o.num, le: o.le, rep: o.rep || ''}; }
}
// La livraison souhaitée : demain, sauf autre choix ; une date passée ne vaut plus rien. « » : aucune date
// Un bon qu'on modifie garde la sienne
function livraisonDe(d) { return d.bon ? d.liv || '' : d.liv === undefined || (d.liv && d.liv < jour()) ? dans(1) : d.liv; }
// Le pied de facture de l'accord de l'année (celle du bon qu'on modifie), sur les cuvées qu'il concerne : proposé, jamais appliqué tout seul
function piedsDe(c, lignes) {
  var m = modifie(c.id), an = +(m ? m.le : jour()).slice(0, 4), out = [];
  c.accords.filter(function (a) { return a.an === an; }).forEach(function (a) {
    (a.pied || []).forEach(function (p) {
      var la = p[0] === 'Global' ? null : (S.paq.portees || {})[p[0]] || [], i = [];
      lignes.forEach(function (l, k) { if (!la || la.indexOf(cle(l.ref)) >= 0) { i.push(k); } });
      if (i.length) { out.push({dit: 'Pied de facture' + (la ? ' ' + p[0] : ''), pct: p[1], i: i}); }
    });
  });
  return out;
}
// Le bon tel qu'il partira : les cuvées dans l'ordre du rayon, puis les autres
function bonDe(cid) {
  var f = fiche(cid), d = brouillonDe(cid), m = modifie(cid), ordre = {}, l;
  f.rayon.forEach(function (x, i) { ordre[cle(x.ref)] = i; });
  function ligne(x, nom, coul, colis, bib) {
    var y = {ref: x.ref, nom: nom, coul: coul, q: x.q, colis: colis, bib: bib, pu: x.pu, pct: x.pct, offre: x.offre, box: !!x.box};
    if (S.paq.promo && x.tarif > x.pu) { y.tarif = x.tarif; }
    return y;
  }
  l = lignesDe(cid).map(function (x, i) { return [ordre[cle(x.ref)] === undefined ? 1000 + i : ordre[cle(x.ref)], x]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (z) {
    var x = z[1], v = cuvee(x.ref), a = x.vu;
    // Partie du catalogue depuis : le bon garde ce qu'il disait d'elle
    if (a && v[0] === 'Réf. ' + x.ref) { return ligne(x, a.nom, a.coul, a.colis, a.bib); }
    return ligne(x, v[0], v[2], colis(x.ref), estBib(x.ref));
  });
  return {lignes: l, pieds: d.pied ? piedsDe(f.c, l) : [], rem: d.rem || '', rep: m ? m.rep : S.rep || f.c.rep || '', liv: livraisonDe(d)};
}
function numBon(o) { return 'BC-' + o.t.slice(2, 4) + o.t.slice(5, 7) + o.t.slice(8, 10) + '-' + o.id.slice(0, 4).toUpperCase(); }
function montant(c) { return euros(c / 100, 2); }
function pourcent(v) { return nombre(v, v % 1 ? (v * 10 % 1 ? 2 : 1) : 0) + '\u00a0%'; }
function remiseDite(l) { return [l.offre ? l.offre[0] + '+' + l.offre[1] : '', l.pct ? '−' + pourcent(l.pct / 10) : ''].filter(Boolean).join(' et '); }
// Le prix promo d'une ligne : [« Prix promo 6,90 € », « au lieu de 8,20 € »], [] sans promo. Même texte que promo() dans core/commandes.py
function promo(l) { return l.tarif > l.pu ? ['Prix promo ' + montant(l.pu), 'au lieu de ' + montant(l.tarif)] : []; }
function offreDite(l) { return promo(l).slice(0, 1).concat(remiseDite(l) || []).join(' et '); }
function qteDite(l, g) {
  var q = l.q, n = l.colis, t = n === 1 ? (l.bib ? q + ' BIB' : pl(q, 'unité', 'unités')) : q % n ? pl(q, 'bouteille', 'bouteilles') : pl(q / n, 'carton', 'cartons') + ' (' + q + ' bt)';
  return t + (g ? ', dont ' + pl(g, 'gratuite', 'gratuites') : '');
}
// « INTERMARCHE DU PORT » → « Intermarché Du Port », pour l'objet du mail et le nom du PDF. Même règle que nom_client() dans core/commandes.py
function nomClair(b) {
  var m = b.c.nom.normalize('NFC').replace(/\u2019/g, '\'');
  if (m === m.toUpperCase()) { m = m.toLowerCase().replace(/(^|[^0-9a-zà-öø-ÿœ])([a-zà-öø-ÿœ])/g, function (x, a, l) { return a + l.toUpperCase(); }); }
  return m.replace(/\bintermarch[eé](?![a-zà-ÿ])/gi, 'Intermarché').trim();
}
// L'objet du mail : « Commande <client> 29/12/2026 » (demandé le 29/12/2026) ; la date du bon, ou de sa modification. Même
// règle que objet() dans core/commandes.py
function objet(b) { return 'Commande ' + nomClair(b) + ' ' + dmy(b.modif || b.le); }
// « Commande <magasin> JJ-MM-AAAA.pdf » : même règle que nom_fichier() dans core/commandes.py
function nomPdf(b) { return 'Commande ' + nomClair(b).replace(/[^0-9A-Za-zÀ-ÖØ-öø-ÿŒœ&.,()+'-]+/g, ' ').trim() + ' ' + dmy(b.modif || b.le).replace(/\//g, '-') + '.pdf'; }
// Écrit sur un bon modifié, pour que l'ancienne version ne soit pas préparée. Même texte que modif_dit() dans core/commandes.py
function modifDit(b) { return b.modif ? ['Modifié le ' + dmy(b.modif) + ' à ' + hm(b.modif), 'Remplace toute version précédente'] : []; }
// La page qui fabrique le PDF (bon.js) reçoit le bon tout calculé, derrière le « # » : rien ne passe par un serveur
// Ce que pdf.js écrit sur le bon
function pourPdf(b) {
  return {f: nomPdf(b), n: b.num, j: dmy(b.le), x: modifDit(b), r: b.rep || '', c: b.c.nom, v: b.c.ville || '', k: b.c.code || '', t: totaux(b), m: b.rem || '', i: jourDit(b.liv), q: colisage(b), l: b.lignes.map(function (l, i) {
    var x = calculer(b).lignes[i];
    return [l.ref, l.nom, l.coul || '', qteDite(l, x.grat).replace(', dont', '\ndont'), montant(Math.max(l.pu, l.tarif || 0)), [promo(l).length ? 'Promo' : '', remiseDite(l)].filter(Boolean).join(' et '), '', montant(x.net), l.box ? 1 : 0, Vt.ean(cle(l.ref)), promo(l)];
  })};
}
// À livrer : cartons et cubis toujours, comptés à part ; le reste s'il y en a. Même règle que colisage() dans core/commandes.py
function colisage(b) {
  var n = {c: 0, k: 0, b: 0, u: 0};
  b.lignes.forEach(function (l) {
    if (l.bib) { n.k += l.q; } else if (l.colis === 1) { n.u += l.q; } else { n.c += Math.floor(l.q / l.colis); n.b += l.q % l.colis; }
  });
  return [['Cartons', n.c], ['Cubis (BIB)', n.k]].concat(n.b ? [['Bouteilles en plus', n.b]] : [], n.u ? [['Unités', n.u]] : []);
}
// Les lignes de total, du bon à l'écran comme du PDF. Sans remise, un seul total suffit
function totaux(b) {
  var t = calculer(b), l = [];
  if (t.avant !== t.apres) {
    l.push(['Total HT avant remise', montant(t.avant)]);
    if (t.net !== t.avant) { l.push(['Remises sur les produits', montant(t.net - t.avant)]); }
    b.pieds.forEach(function (p, i) { l.push([p.dit + ' (' + pourcent(p.pct / 100) + ')', montant(-t.pieds[i])]); });
  }
  return l.concat([[l.length ? 'Total HT après remise' : 'Total HT', montant(t.apres)]]);
}
// Le bon entier tient dans l'adresse, après le « # », en lettres et chiffres seulement : Safari en refait le PDF (« Joindre le PDF »)
function lienPdf(b) {
  return 'bon.html#' + btoa(unescape(encodeURIComponent(JSON.stringify(pourPdf(b))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// Le message du bon : la commande écrite, rien d'autre. Le lien vers le PDF, long de plusieurs lignes de lettres et de chiffres, en a été
// retiré à sa demande (30/12/2026). iOS 12 ne donne à Gmail que du texte : ni fichier, ni objet, et « googlegmail: » y est refusée
function texteMail(b) {
  var t = calculer(b), txt = ['Bonjour,', '', 'Bon de commande ' + b.num + ' du ' + dmy(b.le), b.c.nom + (b.c.ville ? ' (' + b.c.ville + ')' : '') + (b.c.code ? ', code client ' + b.c.code : '')];
  if (b.modif) { txt.push(modifDit(b).join('. ') + '.'); }
  if (b.liv) { txt.push('Livraison souhaitée : ' + jourDit(b.liv)); }
  txt.push('');
  b.lignes.forEach(function (l, i) { txt.push(l.ref + ' ' + l.nom + (l.coul ? ' (' + l.coul + ')' : '') + ' : ' + qteDite(l, t.lignes[i].grat) + (promo(l).length ? ', ' + promo(l).join(' ').replace('Prix', 'prix') : '') + (remiseDite(l) ? (l.offre ? ', offre ' : ', remise ') + remiseDite(l) : '') + (l.box ? ', À LIVRER EN BOX' : '')); });
  txt.push('');
  colisage(b).concat(totaux(b)).forEach(function (x) { txt.push(x[0] + ' : ' + x[1]); });
  if (b.rem) { txt.push('', 'Remarque : ' + b.rem); }
  txt.push('', b.rep || 'Vignobles D\'Oc');
  return txt.join('\n').replace(/[\u00a0\u202f]/g, ' ').replace(/\u2212/g, '-');
}
// Un appareil récent (iOS 15 et plus, Android) partage un fichier : le PDF part alors en pièce jointe, d'ici. Un ordinateur le télécharge
var FICHIERS = (function () { try { return !!navigator.canShare && navigator.canShare({files: [new File(['a'], 'a.pdf', {type: 'application/pdf'})]}); } catch (x) { return false; } })();
var PARTAGE = FICHIERS && (!HOTE || window.matchMedia('(pointer: coarse)').matches);
// La feuille de partage ne s'ouvre que pendant le toucher : le PDF est donc fabriqué dès que le bon s'affiche
var pret = null;
function preparerPdf(b) {
  var c = lienPdf(b), nom = nomPdf(b);
  if (!(FICHIERS || HOTE) || (pret && pret.c === c)) { return; }
  if (pret && pret.u) { URL.revokeObjectURL(pret.u); }
  pret = null;
  window.BonPdf.faire(pourPdf(b)).then(function (blob) {
    pret = {c: c, nom: nom, u: HOTE ? URL.createObjectURL(blob) : '', quoi: FICHIERS ? {title: objet(b), files: [new File([blob], nom, {type: 'application/pdf'})]} : null};
    pdfPret();
  }).catch(function () {});
}
// Le bon est peut-être déjà affiché quand son PDF arrive
function pdfPret() {
  if (!pret) { return; }
  if ($('#partager')) { $('#partager').disabled = false; }
  if ($('#telecharger')) { $('#telecharger').href = pret.u; $('#telecharger').download = pret.nom; }
}
// Ordinateur : un message Gmail déjà écrit, avec son objet ; il reste à y glisser le PDF. Le même texte que message() dans core/commandes.py
function lienGmail(b) {
  var t = ['Bonjour,', '', 'Veuillez trouver ci-joint le bon de commande ' + b.num + ' du ' + dmy(b.le) + '.', '', 'Magasin : ' + b.c.nom + (b.c.ville ? ' (' + b.c.ville + ')' : '')];
  if (b.rep) { t.push('Représentant : ' + b.rep); }
  if (b.modif) { t.push(modifDit(b).join('. ') + '.'); }
  if (b.liv) { t.push('Livraison souhaitée : ' + jourDit(b.liv)); }
  t.push('Total HT après remise : ' + montant(b.apres).replace(/[\u00a0\u202f]/g, ' '));
  if (b.rem) { t.push('', 'Remarque : ' + b.rem); }
  return 'https://mail.google.com/mail/?view=cm&fs=1' + (S.mails ? '&to=' + encodeURIComponent(S.mails) : '') + '&su=' + encodeURIComponent(objet(b)) + '&body=' + encodeURIComponent(t.concat(['', 'Vignobles D\'Oc']).join('\n'));
}
function lu(t) { var x = parseFloat(String(t).replace(/\s/g, '').replace(',', '.')); return isNaN(x) ? -1 : x; }

// ── Qui aller voir ──
// Une commande prise en magasin est forcément une visite : le jour d'un bon sans visite notée en est une. Même règle que faites() dans core/visites.py
function visitesDe(f) {
  var la = {}, l = f.notes.filter(function (n) { return n.type === 'visite'; });
  l.forEach(function (n) { la[n.le.slice(0, 10)] = {}; });
  f.bons.slice().reverse().forEach(function (b) {
    var j = b.le.slice(0, 10), t = 'Bon de commande ' + b.num + ' : ' + montant(b.apres) + ' HT';
    if (!la[j]) { la[j] = {type: 'visite', le: j, de: b.le.length > 10 ? b.le : '', txt: t, suivi: ''}; l.push(la[j]); } else if (la[j].txt) { la[j].txt += '\n' + t; }
  });
  return l;
}
function derniereVisite(f) { return visitesDe(f).map(function (n) { return n.le.slice(0, 10); }).sort().pop() || ''; }
function vu(c) { return derniereVisite(fiche(c.id)) === jour(); }
// « Vu » ne se dit pas dans la liste d'un autre jour : il y reste à voir
function vuIci(c) { return vu(c) && !(S.vue === 'jour' && !S.q && jourVu() !== hui()); }
function priorite(c) {
  var f = fiche(c.id), r = [], n = 0, j, v = derniereVisite(f), ecart = c.ca - c.ca_p;
  f.notes.forEach(function (x) {
    if (!x.suivi || x.fait) { return; }
    j = joursDepuis(x.suivi);
    if (j >= 0) { r.push([100 + Math.min(j, 60), 'relance prévue le ' + dmy(x.suivi)]); } else if (j >= -7) { r.push([70, 'relance le ' + dmy(x.suivi)]); }
  });
  if (c.sit === 'En baisse') { r.push([20 + Math.min(45, -ecart / 150), 'en baisse de ' + euros(-ecart)]); }
  if (c.sit === 'Perdu') { r.push([20 + Math.min(40, -ecart / 150), 'plus de commande depuis ' + moisDit(c.der)]); }
  if (c.voir.some(function (x) { return x[0] === 'u'; })) { r.push([25, brut(c.voir.filter(function (x) { return x[0] === 'u'; })[0][1])]); }
  if (v && joursDepuis(v) >= 45) { r.push([Math.min(40, joursDepuis(v) / 3), 'pas vu depuis ' + joursDepuis(v) + ' jours']); }
  if (v && joursDepuis(v) < 10) { n = -60; }
  r.sort(function (a, b) { return b[0] - a[0]; });
  r.forEach(function (x, i) { n += i ? x[0] / 3 : x[0]; });
  return {c: c, n: n, dit: r.length ? r[0][1] : ''};
}
function mesClients() { return S.paq.clients.filter(function (c) { return c.nom.trim().toUpperCase() !== 'DIVERS' && (!S.rep || c.rep === S.rep); }); }
// La ville, sauf si le nom du client la dit déjà
function ville(c) { return c.ville && sans(c.nom).indexOf(sans(c.ville).replace(/^saint /, 'st ')) < 0 && sans(c.nom).indexOf(sans(c.ville)) < 0 ? c.ville : ''; }
// Le jour montré : celui qu'on a touché, sinon aujourd'hui (le dimanche, on prépare lundi)
function hui() { return new Date(instant()).getDay() || 1; }
function jourVu() { return S.j || hui(); }
function dateDe(j) {
  var d = new Date(instant());
  d.setDate(d.getDate() + (j - d.getDay() + 7) % 7);
  return JOURS[j].charAt(0).toUpperCase() + JOURS[j].slice(1) + ' ' + (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + MOISL[d.getMonth()];
}
function enMots(l) { return l.map(function (j) { return JOURS[j]; }).join(', ').replace(/, ([^,]+)$/, ' et $1'); }
// Ajouté à la main à la liste du jour ; il en sort tout seul le lendemain de sa visite
function ajoute(cid) {
  return S.tour.some(function (x) { var v = derniereVisite(fiche(cid)); return x.id === cid && x.le && !(v >= x.le && v < jour()); });
}
function duJour(j) {
  var la = {}, l = mesClients().filter(function (c) { return fiche(c.id).jours.indexOf(j) >= 0; });
  l.sort(function (a, b) { return a.ville.localeCompare(b.ville, 'fr') || a.nom.localeCompare(b.nom, 'fr'); });
  l.forEach(function (c) { la[c.id] = 1; });
  return {l: l, plus: j !== hui() ? [] : S.paq.clients.filter(function (c) { return !la[c.id] && (ajoute(c.id) || ((!S.rep || c.rep === S.rep) && vu(c))); })};
}
// Ses promotions de l'an dernier dont l'anniversaire tombe dans les deux semaines, ou est en cours
function anticiper(c) { return (c.promos || []).filter(function (p) { return p.an2 >= jour() && p.an1 <= dans(AVANCE); }); }
function promoHtml(p) {
  var j = -joursDepuis(p.an1), quand = p.du === p.au ? 'le ' + dmy(p.du) : 'du ' + dmy(p.du).slice(0, 5) + ' au ' + dmy(p.au);
  var gros = / cartons$/.test(p.dit);
  return '<div class="pt-l"><div><b>' + (S.paq.cuvees[p.ref] ? nom(p.ref) : e(p.nom)) + '</b><p>' + e(gros ? p.dit + ' ' + p.prix : /^en /.test(p.prix) ? p.prix : p.dit + ', ' + p.prix) +
    '<br>' + e((gros ? '' : pl(p.bt, 'bouteille', 'bouteilles') + ' ') + quand) + '</p></div><em class="att">' + (j <= 0 ? 'en ce moment' : j === 1 ? 'demain' : 'dans ' + j + ' jours') + '</em></div>';
}
function promosDites(n) { return pl(n, 'promo', 'promos') + ' de l\'an dernier à anticiper'; }
function promosDuJour() {
  var d = duJour(jourVu());
  return d.l.concat(d.plus).map(function (c) { return [c, anticiper(c)]; }).filter(function (x) { return x[1].length; });
}
function promosHtml() {
  return promosDuJour().map(function (x) {
    return '<div class="pour"><h3>' + e(x[0].nom) + '</h3><button class="bt fin" data-a="client" data-v="' + x[0].id + '">Ouvrir</button></div>' + x[1].map(promoHtml).join('');
  }).join('');
}

// ── Écrans ──
function evolution(c) {
  if (c.ca_p <= 0) { return c.ca > 0 ? '<span class="pos">nouveau</span>' : '—'; }
  var p = Math.round((c.ca / c.ca_p - 1) * 100) || 0;
  return '<span class="' + (p >= 10 ? 'pos' : p <= -10 ? 'neg' : '') + '">' + (p > 0 ? '+' : '') + nombre(p) + '\u00a0%</span>';
}
function ligne(c, detail) {
  var fait = vuIci(c), p = anticiper(c).length;
  return '<button class="cl' + (c.id === S.cid ? ' on' : '') + (fait ? ' fait' : '') + '"' + (c.id === S.cid ? ' aria-current="true"' : '') + ' data-a="client" data-v="' + c.id + '">' +
    '<span><b>' + e(c.nom) + '</b><small>' + (e(detail) || '\u00a0') + '</small>' + (p && !fait ? '<small class="att">' + pl(p, 'promo', 'promos') + ' à anticiper</small>' : '') + '</span><em>' + (fait ? '<span class="pos">Vu</span>' : evolution(c)) + '</em></button>';
}
// Deux apps en une : les visites, et les écrans de l'app Ventes
// Le menu de l'app en ligne (core/nav.py), en parties depuis le 29/12/2026 : mêmes noms, même ordre, sans ce qui ne se fait que là-bas
// (Catalogue clients, Stock entrepôt, Commande stock, Administration). Les tarifs, rangés là-bas dans « Catalogue cuvées », ont ici leur entrée. Déplié à côté des écrans de ventes, étroit à côté des visites et quand l'iPad est debout.
var ICONES = {
  commande: '<path d="M6 3.8h12v16.6l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5zM9 8.4h6M9 12.2h6"/>',
  visites: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.2"/><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4M8.5 15l2.3 2.2 4.4-4.2"/>',
  montrer: '<path d="M7 3.8h2.6v4.4c0 1.5 1.7 2 1.7 4.4V19a1.2 1.2 0 0 1-1.2 1.2H6.5A1.2 1.2 0 0 1 5.3 19v-6.4c0-2.4 1.7-2.9 1.7-4.4zM5.3 13.5h6M14.8 8.5h5.4M14.8 12.5h5.4M14.8 16.5h3.6"/>',
  accueil: '<path d="M4 11.2 12 4.8l8 6.4M6 9.8V19h4.2v-5h3.6v5H18V9.8"/>',
  clients: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 18.5c.2-3 2.4-4.6 5.5-4.6s5.3 1.6 5.5 4.6zM15.3 5.7a3 3 0 0 1 0 5.6M17 14.3c2.1.6 3.4 2 3.5 4.2"/>',
  perf: '<path d="M5 20v-3.5M10 20v-6M15 20v-4.5M20 20v-8M4 11.5l5.2-5.2 4.3 4.2L20 4"/>',
  cuvees: '<path d="M7.8 4h8.4l.6 4.7a4.8 4.8 0 0 1-9.6 0zM7.4 8.5h9.2M12 13.5V20M8.5 20h7"/>',
  tendance: '<path d="M3.5 17 9.5 11l4 4L20.5 7.5M15.5 7h5.2v5.2"/>',
  produits: '<path d="M12 7.2C10 5.7 7 5.2 3.5 5.5v12.2c3.5-.3 6.5.2 8.5 1.7 2-1.5 5-2 8.5-1.7V5.5C17 5.2 14 5.7 12 7.2zM12 7.2v12.2"/>',
  accords: '<path d="M3 7.2 7.5 5.5 12 7.3l4.5-1.8L21 7.2V14l-2 1M3 7.2V14l2.3 1.2 5.2 4.3c.9.7 2 .7 2.8-.1l5-5a1.5 1.5 0 0 0 0-2.1L13.5 8 9.7 11.4c1.3 1.6 3 1.3 4.3-.1"/>',
  tarifs: '<path d="M4 5.2V11l8.9 8.9a1.5 1.5 0 0 0 2.1 0l5-5a1.5 1.5 0 0 0 0-2.1L11.1 4H5.2A1.2 1.2 0 0 0 4 5.2z"/><circle cx="8.3" cy="8.3" r="1.1"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
};
// [clé, nom, nom court quand le menu est étroit]
var MENU = [['Dashboard et analyse', [['accueil', 'Accueil', 'Accueil'], ['perf', 'Performances', 'Perf.'], ['tendance', 'Analyse tendance', 'Tendance']]],
  ['Commercial', [['clients', 'Clients', 'Clients'], ['commande', 'Commande client', 'Commande'], ['visites', 'Visites clients', 'Visites'], ['accords', 'Accords et objectifs', 'Accords'], ['produits', 'Catalogue cuvées', 'Catalogue'],
    ['tarifs', 'Tarifs par enseigne', 'Tarifs'], ['montrer', 'Catalogue 2027', 'Vins 2027']]],
  ['Stock et bouteilles', [['cuvees', 'Ventes de bouteilles', 'Bouteilles']]]];
var etroit = window.matchMedia('(max-width: 900px)');
function icone(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[k] + '</svg>'; }
function replie() { return S.mode !== 'ventes' || etroit.matches; }
function menu() {
  var ici = S.mode !== 'ventes' ? S.mode : S.cid ? 'clients' : Vt.V.k ? 'produits' : Vt.V.e, large = S.menu && replie();
  var perdus = S.paq.clients.filter(function (c) { return c.sit === 'Perdu'; }).length;
  var cours = commencees().length;
  var rfa = (S.paq.faire || []).map(function (x) { return /^RFA \d+ à confirmer pour (\d+)/.exec(x[2]); }).filter(Boolean)[0];
  function compte(n, dit, c) { return '<em class="' + c + '" aria-label="' + dit + '">' + n + '</em>'; }
  return '<nav class="nav' + (large ? ' large' : replie() ? ' mince' : '') + '" aria-label="Menu"><button class="nav-m" data-a="menu" aria-expanded="' + !!large + '">' + icone('menu') + '<span>Menu</span></button>' +
    '<div class="nav-l"><img src="logo-menu.png" alt="" width="42" height="42"><p><b>Vignobles D\'Oc</b><small>Suivi des ventes</small></p></div><div class="nav-d defile">' +
    MENU.map(function (g) {
      return '<h2>' + g[0] + '</h2>' + g[1].map(function (x) {
        var n = x[0] === 'clients' && perdus ? compte(perdus, pl(perdus, 'client perdu', 'clients perdus'), '') : x[0] === 'accords' && rfa ? compte(rfa[1], rfa[1] + ' RFA à confirmer', 'or') :
          x[0] === 'commande' && cours ? compte(cours, pl(cours, 'commande en cours', 'commandes en cours'), 'or') : x[0] === 'visites' && S.visite ? compte('en cours', 'visite en cours', 'cours') : '';
        return '<button data-a="' + (/^(visites|commande)$/.test(x[0]) ? 'mode' : x[0] === 'montrer' ? 'montrer' : 'v-ecran') + '" data-v="' + x[0] + '"' + (x[0] === ici ? ' class="on" aria-current="page"' : '') + '>' + icone(x[0]) + '<span class="n">' + x[1] + '</span><span class="c">' + x[2] + '</span>' + n + '</button>';
      }).join('');
    }).join('') + '</div>' + (maj.prete ? '<button class="maj" data-a="maj"><b>Nouvelle version</b><span> · toucher pour l\'installer</span></button>' : '') + (S.mode === 'ventes' ? '<button class="etat" data-a="envois" id="etat"></button>' : '') + '</nav>' + (large ? '<button class="voile" data-a="menu" aria-label="Fermer le menu"></button>' : '');
}
// Avant de changer d'écran : la fiche laissée dans « Visites » ou « Commande client » se retrouve en y revenant
function quitter() {
  var p = Vt.V.pile[0], m = p ? p.mode : S.mode;
  if (m !== 'ventes') { S.laisse[m] = p ? [p.cid, p.onglet] : [S.cid, S.onglet]; }
  Object.assign(Vt.V, {pile: [], k: ''});
  Object.assign(S, {menu: false, cid: null, ranger: false});
}
function empiler() {
  var b = $('#corps');
  Vt.V.pile.push({mode: S.mode, cid: S.cid, onglet: S.onglet, k: Vt.V.k, o: Vt.V.o, n: Vt.V.n, y: b ? b.scrollTop : 0});
}
function depiler() {
  var x = Vt.V.pile.pop();
  Object.assign(S, {mode: x.mode, cid: x.cid, onglet: x.onglet, ranger: false});
  Object.assign(Vt.V, {k: x.k, o: x.o, n: x.n, sel: null});
  rendre();
  if ($('#corps')) { $('#corps').scrollTop = x.y; }
}
function volet() {
  return '<div class="tete"><button class="rep" data-a="reps"><small>Clients de</small><b>' + e(S.rep || 'Toute l\'équipe') + '</b><i aria-hidden="true">▾</i></button>' +
    '<input id="q" type="search" aria-label="Chercher un client" placeholder="Chercher un client" autocomplete="off" autocorrect="off" value="' + e(S.q) + '">' +
    (S.mode === 'commande' ? '</div><div class="defile" id="liste">' + listeHtml() + '</div><button class="etat" data-a="envois" id="etat"></button>' :
    '<div class="onglets" role="tablist" aria-label="Clients à montrer">' + [['jour', 'Par jour'], ['tous', 'Tous']].map(function (x) {
      return onglet('vue', x[0], x[1], S.vue === x[0], 'liste');
    }).join('') + '</div></div><div class="defile" id="liste" role="tabpanel" aria-labelledby="o-' + S.vue + '">' + listeHtml() + '</div><button class="etat" data-a="envois" id="etat"></button>');
}
// Un onglet : touché, ou choisi avec les flèches d'un clavier
function onglet(a, v, t, ici, zone) {
  return '<button role="tab" id="o-' + v + '" aria-controls="' + zone + '" aria-selected="' + ici + '" tabindex="' + (ici ? 0 : -1) + '" data-a="' + a + '" data-v="' + v + '" class="' + (ici ? 'on' : '') + '">' + t + '</button>';
}
function choix(a, v, t, ici) { return '<button data-a="' + a + '" data-v="' + e(v) + '" aria-pressed="' + !!ici + '" class="' + (ici ? 'on' : '') + '">' + e(t) + '</button>'; }
// « Commande client » (30/12/2026, demandé par la maison : la même entrée que dans l'app Ventes). Les commandes commencées et pas encore
// enregistrées, les clients du jour, puis tous ; debout, la liste occupe l'écran : les derniers bons y sont aussi
function commencees() { return S.paq.clients.filter(function (c) { return lignesDe(c.id).length; }); }
function listeCommande(parNom, dit) {
  var d = duJour(hui()), l = commencees(), h = '';
  function bloc(titre, x, un) { return x.length ? '<div class="sous"><h2>' + titre + '</h2></div>' + x.map(un).join('') : ''; }
  h += bloc('Commandes en cours', l, function (c) { return ligne(c, pl(lignesDe(c.id).length, 'produit', 'produits') + ', ' + montant(calculer(bonDe(c.id)).apres) + ' HT'); });
  if (etroit.matches) { h += bloc('Derniers bons', derniersBons(4), leBonDe); }
  return h + bloc(dateDe(hui()), d.l.concat(d.plus), function (c) { return ligne(c, ville(c)); }) + bloc('Tous les clients', mesClients().sort(parNom), function (c) { return ligne(c, dit(c)); });
}
function derniersBons(n) {
  var l = [];
  mesClients().forEach(function (c) { fiche(c.id).bons.forEach(function (b) { l.push([c, b]); }); });
  return l.sort(function (a, b) { return a[1].le < b[1].le ? 1 : a[1].le > b[1].le ? -1 : 0; }).slice(0, n);
}
function leBonDe(x) {
  return '<button class="cl" data-a="lebon" data-v="' + e(x[1].id) + '"><span><b>' + e(x[0].nom) + '</b><small>' + dmy(x[1].le) + ' · ' + e(x[1].num) + '</small></span><em>' + montant(x[1].apres) + '</em></button>';
}
function listeHtml() {
  var l, h, j, d, n, p, x, parNom = function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); };
  function dit(c) { return [ville(c), fiche(c.id).jours.length ? enMots(fiche(c.id).jours) : 'aucun jour'].filter(Boolean).join(' · '); }
  if (S.q) {                // la recherche porte sur tous les clients, quels que soient le jour et le représentant
    l = S.paq.clients.filter(function (c) { return trouve(S.q, c.nom + ' ' + c.ville + ' ' + c.code); }).sort(parNom);
    return '<div class="sous"><span role="status">' + pl(l.length, 'client trouvé', 'clients trouvés') + '</span></div>' + l.map(function (c) { return ligne(c, [dit(c), c.rep !== S.rep ? c.rep : ''].filter(Boolean).join(' · ')); }).join('');
  }
  if (S.mode === 'commande') { return listeCommande(parNom, dit); }
  if (S.vue === 'tous') {
    l = mesClients().sort(parNom);
    x = l.filter(function (c) { return !fiche(c.id).jours.length; });
    return '<div class="puces serre">' + choix('sansjour', '', 'Tous · ' + l.length, !S.sansjour) + choix('sansjour', '1', 'Sans jour · ' + x.length, S.sansjour) + '</div>' +
      (S.sansjour ? x : l).map(function (c) { return ligne(c, dit(c)); }).join('');
  }
  j = jourVu();
  d = duJour(j);
  n = d.l.concat(d.plus).filter(vuIci).length;
  p = promosDuJour().length;
  h = '<div class="semaine" role="group" aria-label="Jour de visite">' + [1, 2, 3, 4, 5, 6].map(function (k) {
    return '<button data-a="jour" data-v="' + k + '" aria-pressed="' + (k === j) + '" aria-label="' + JOURS[k] + (k === hui() ? ', aujourd\'hui' : '') + '" class="' + (k === j ? 'on' : '') + (k === hui() ? ' hui' : '') + '">' + JOURS[k].slice(0, 3) + '</button>';
  }).join('') + '</div><div class="sous"><h2>' + dateDe(j) + '</h2><small>' + pl(d.l.length + d.plus.length, 'client', 'clients') + (n ? ', ' + pl(n, 'vu', 'vus') : '') + '</small></div>';
  if (p) { h += '<button class="alarme" data-a="promos"><b>' + pl(p, 'client a', 'clients ont') + ' des promos à anticiper</b><small>Faites l\'an dernier, dans moins de 2 semaines. Voir</small></button>'; }
  h += d.l.map(function (c) { return ligne(c, [ville(c), priorite(c).dit].filter(Boolean).join(' · ') || c.sit); }).join('');
  if (d.plus.length) { h += '<div class="sous"><h2>En plus aujourd\'hui</h2></div>' + d.plus.map(function (c) { return ligne(c, dit(c)); }).join(''); }
  if (!d.l.length && !d.plus.length) {
    h += '<p class="aide">Aucun client rangé au ' + JOURS[j] + (S.rep ? ' pour ' + e(S.rep) : '') + '. Ouvrez un client et touchez « Jour de visite », ou réglez-les tous d\'un coup dans l\'app Ventes : Visites clients, « Jours de visite ».</p>';
  }
  l = mesClients().filter(function (c) { return d.l.indexOf(c) < 0 && d.plus.indexOf(c) < 0; }).map(priorite).filter(function (y) { return y.n > 15; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 15);
  if (l.length) {
    h += '<button class="plus" data-a="prio" aria-expanded="' + !!S.prio + '">' + (S.prio ? 'Masquer les autres clients à voir' : 'Autres clients à voir en priorité · ' + l.length) + '</button>' +
      (S.prio ? l.map(function (y) { return ligne(y.c, [y.dit, ville(y.c)].filter(Boolean).join(' · ')); }).join('') : '');
  }
  return h;
}
function etatReseau() {
  var b = $('#etat'), n = 0, a = 0, r = 0, m = S.pannes.length, t, c, h, j;
  if (!b) { return; }
  S.ops.forEach(function (o) { if (o.refus) { r++; } else if (o.parti) { a++; } else { n++; } });
  j = joursDepuis(S.paq.fait);
  t = {cours: 'Synchronisation…', portail: 'Pas d\'Internet : wifi à valider ?', refuse: 'Code refusé', relais: 'Boîte aux lettres en panne',
    format: 'App à mettre à jour', cle: 'Fiches illisibles'}[S.reseau] || (n ? pl(n, 'saisie à envoyer', 'saisies à envoyer') : a ? pl(a, 'saisie envoyée', 'saisies envoyées') + ', pas encore ' + (a < 2 ? 'reprise' : 'reprises') :
    S.reseau === 'ok' && !S.garde ? 'Pas encore prête sans réseau' : S.reseau === 'ok' && j < 2 ? 'Tout est à jour' : j > 1 ? 'Fiches du ' + dmy(S.paq.fait) : 'Hors ligne, tout est gardé');
  c = r || m || /^(portail|refuse|relais|format|cle)$/.test(S.reseau) ? 'non' : n || a || j > 1 || !S.garde ? 'att' : S.reseau === 'ok' ? 'bon' : '';
  h = '<i class="' + c + '"></i><span>' + t + (r ? ' · ' + pl(r, 'refusée', 'refusées') : '') + (m ? ' · ' + pl(m, 'bon pas parti', 'bons pas partis') : '') + '</span>';
  if (b.innerHTML !== h) { b.innerHTML = h; }
  // Lu à voix haute seulement quand il y a quelque chose à faire
  h = c === 'non' ? b.textContent : '';
  if ($('#annonce').textContent !== h) { $('#annonce').textContent = h; }
}

function ficheHtml() {
  if (S.mode === 'commande') { return commandeDe(); }
  if (!S.cid || !parId[S.cid]) {
    var p = promosHtml();
    return p ? '<div class="defile"><div class="corps"><div class="alerte"><h2>À anticiper, ' + dateDe(jourVu()).toLowerCase() + '</h2>' + p + '</div></div></div>' :
      '<div class="vide"><h1>Choisissez un client</h1>Sa fiche s\'ouvre ici, même sans réseau.</div>';
  }
  var f = fiche(S.cid), c = f.c, v = S.visite && S.visite.c === c.id, n = lignesDe(c.id).length;
  var h = '<div class="ft"><button class="retour" data-a="retour" aria-label="Retour à la liste">‹</button><div><h1>' + e(c.nom) + '</h1><p>' +
    e([ville(c), c.type, c.sit].filter(Boolean).join(' · ')) + '</p><button class="jv" data-a="jours">' + (f.jours.length ? 'Visite : ' + enMots(f.jours) : 'Jour de visite à choisir') + ' ▾</button></div>' +
    (S.onglet === 'commande' ? '' : '<button class="bt fin" data-a="onglet" data-v="commande">Commander</button>') + (v ? '' : '<button class="bt fort" data-a="debut">Démarrer la visite</button>') + '</div>';
  h += '<div class="menu" role="tablist" aria-label="Fiche du client">' + [['essentiel', 'L\'essentiel'], ['rayon', 'Rayon'], ['commande', 'Commande' + (n ? ' <span class="nbre">' + n + '</span>' : '')],
    ['ventes', 'Ventes'], ['histo', 'Historique'], ['infos', 'Infos']].map(function (x) { return onglet('onglet', x[0], x[1], S.onglet === x[0], 'corps'); }).join('') +
    '</div><div class="defile" id="corps" role="tabpanel" aria-labelledby="o-' + S.onglet + '"><div class="corps">' + ONGLETS[S.onglet](f, c) + '</div></div>';
  // Une seule barre en bas : celle de la commande sur son onglet, celle de la visite ailleurs
  if (S.onglet === 'commande') { return h + '<div class="visite" id="total">' + totalHtml(c.id) + '</div>'; }
  if (v) {
    h += '<div class="visite"><span><b>Visite en cours</b><small>depuis ' + e((S.visite.t.slice(0, 10) === jour() ? '' : 'le ' + dmy(S.visite.t).slice(0, 5) + ' à ') + hm(S.visite.t)) + '</small></span>' +
      '<button class="bt fort" data-a="fin">Terminer la visite</button></div>';
  }
  return h;
}
function commandeDe() {
  var l, c = parId[S.cid];
  if (!c) {
    l = derniersBons(15);
    return l.length ? '<div class="defile" id="corps"><div class="corps"><h2>Derniers bons de commande</h2>' + l.map(leBonDe).join('') + '</div></div>' :
      '<div class="vide"><h1>Choisissez un client</h1>Sa commande s\'ouvre ici, même sans réseau.</div>';
  }
  return '<div class="ft"><button class="retour" data-a="retour" aria-label="Retour à la liste">‹</button><div><h1>' + e(c.nom) + '</h1><p>' + e([ville(c), c.type, c.sit].filter(Boolean).join(' · ')) + '</p></div>' +
    '<button class="bt fin" data-a="safiche">Sa fiche</button></div>' + commandeHtml();
}
function totalHtml(cid) {
  var b = bonDe(cid), t = calculer(b), m = modifie(cid);
  if (m && !b.lignes.length) { return '<span><b>Bon ' + e(m.num) + ' sans produit</b><small>Remettez un produit, ou annulez la modification</small></span><button class="bt fort" disabled>Relire et enregistrer</button>'; }
  if (!b.lignes.length) { return '<span><b>Bon de commande</b><small>Touchez + à droite d\'un produit pour commencer</small></span><button class="bt fort" disabled>Relire et envoyer</button>'; }
  return '<span><b>' + montant(t.apres) + ' HT</b><small>' + pl(b.lignes.length, 'produit', 'produits') + (t.apres !== t.avant ? ', au lieu de ' + montant(t.avant) : '') + '</small></span><button class="bt fort" data-a="relire">Relire et ' + (m ? 'enregistrer' : 'envoyer') + '</button>';
}
function puce(n, t, d, m, bouton) {
  return '<div class="pt-l">' + (n ? '<i class="' + n + '" role="img" aria-label="' + {u: 'urgent', w: 'à surveiller', g: 'bon signe'}[n] + '"></i>' : '') + '<div><b>' + t + '</b>' + (d ? '<p>' + d + '</p>' : '') + '</div>' +
    (m ? '<em class="' + (m < 0 ? 'neg' : 'pos') + '">' + (m > 0 ? '+' : '') + euros(m) + '</em>' : '') + (bouton || '') + '</div>';
}
// Une rubrique repliée : son titre et l'essentiel en une ligne, le détail au toucher (une seule ouverte à la fois)
function pli(id, titre, court_, dedans) {
  var o = S.pli === id;
  return '<section class="pli"><h2><button data-a="plier" data-v="' + id + '" aria-expanded="' + o + '"><span>' + titre + '<small>' + court_ + '</small></span><i aria-hidden="true">' + (o ? '−' : '+') + '</i></button></h2>' + (o ? '<div>' + dedans() + '</div>' : '') + '</section>';
}
function filtreRayon(f) {
  var r = Object.keys(S.paq.rayons).filter(function (k) { return f.rayon.some(function (x) { return x.ray === k; }); });
  if (S.ray && r.indexOf(S.ray) < 0) { S.ray = ''; }
  return r.length < 2 ? '' : '<div class="puces serre">' + choix('ray', '', 'Tout', !S.ray) + r.map(function (k) { return choix('ray', k, S.paq.rayons[k], S.ray === k); }).join('') + '</div>';
}
function parRayon(f, une) {
  return Object.keys(S.paq.rayons).filter(function (r) { return !S.ray || r === S.ray; }).map(function (r) {
    var l = f.rayon.filter(function (x) { return x.ray === r; });
    return l.length ? '<h2>' + e(S.paq.rayons[r]) + '<small>' + pl(l.length, 'cuvée', 'cuvées') + '</small></h2><div class="lot">' + l.map(function (x, i) { return une(x, i, l.length); }).join('') + '</div>' : '';
  }).join('');
}
function noteHtml(n) {
  var min = n.de && n.a ? Math.round((date(n.a) - date(n.de)) / 6e4) : 0;
  return '<div class="note"><small>' + (TYPES[n.type] || 'Note') + ' · ' + dmy(n.le) + (n.de ? ' à ' + hm(n.de) : '') + (min ? ', ' + (min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + deux(min % 60)) : '') + (n.par && n.type !== 'visite' ? ' · ' + e(n.par) : '') +
    (n.op ? ' · <span class="att">' + (n.op.parti ? 'envoyée, pas encore reprise' : 'à envoyer') + '</span>' : '') + '</small><p>' + e(n.txt) + '</p>' +
    (n.suivi ? '<small class="' + (n.fait ? '' : 'att') + '">' + (n.fait ? 'Relance faite' : 'À relancer le ' + dmy(n.suivi)) + '</small>' : '') + '</div>';
}
function bonLigne(b) {
  var h = '<button class="note bon" data-a="bon" data-v="' + e(b.id) + '"><small>Commande · ' + dmy(b.le) + ' · ' + e(b.num) + '</small><b>' + montant(b.apres) + ' HT</b><small class="' + ({envoye: 'pos', echec: 'neg', doute: 'neg'}[b.etat] || 'att') + '">' + e(b.dit) + '</small></button>';
  return S.paq.oter ? '<div class="tire' + (tire === b.id ? ' ouverte' : '') + '" data-bon="' + e(b.id) + '"><button class="sup" data-a="oterbon" data-v="' + e(b.id) + '" aria-label="Supprimer le bon ' + e(b.num) + '">Supprimer</button>' + h + '</div>' : h;
}
var ONGLETS = {
  essentiel: function (f, c) {
    var h = '', p = anticiper(c), rel = f.notes.filter(function (n) { return n.suivi && !n.fait; }), av = derniereVisite(f), l = c.voir, n = 3;
    if (p.length) { h += '<div class="alerte"><h2>' + promosDites(p.length) + '</h2>' + p.map(promoHtml).join('') + '</div>'; }
    h += '<div class="chiffres"><div><small>CA ' + e(court(S.paq.periode)) + '</small><b>' + euros(c.ca) + '</b> <span>' + evolution(c) + '</span></div>' +
      '<div><small>Dernière commande</small><b>' + (f.bons.length ? dmy(f.bons[0].le) : moisDit(c.der)) + '</b></div><div><small>Dernière visite</small><b>' + (av ? dmy(av) : 'aucune') + '</b></div></div>';
    if (rel.length) {
      h += '<h2>À relancer</h2>' + rel.map(function (x) {
        return puce(x.suivi < jour() ? 'u' : 'w', dmy(x.suivi), e(x.txt), 0, x.id ? '<button class="bt fin" data-a="relance" data-v="' + x.id + '">C\'est fait</button>' : '');
      }).join('');
    }
    h += '<h2>À retenir</h2>' + ((S.tout ? l : l.slice(0, n)).map(function (x) { return puce(x[0], phrase(x[1]), phrase(x[2])); }).join('') || '<p class="rien">Rien de particulier chez ce client.</p>');
    if (l.length > n) { h += '<button class="plus" data-a="tout" aria-expanded="' + !!S.tout + '">' + (S.tout ? 'Voir moins' : l.length - n > 1 ? 'Voir les ' + (l.length - n) + ' autres points' : 'Voir un autre point') + '</button>'; }
    return h;
  },
  rayon: function (f, c) {
    if (!f.rayon.length) { return '<div class="barre"><button class="bt fin large" data-a="ajouter">Ajouter une cuvée</button></div><p class="rien">Aucune cuvée notée en rayon chez ce client.</p>'; }
    if (S.ranger) {
      return '<div class="barre"><p>Glissez une cuvée par ses trois traits, ou touchez les flèches.</p><button class="bt fort" data-a="ranger">Terminé</button></div>' + filtreRayon(f) + parRayon(f, function (x, i, n) {
        var t = e(cuvee(x.ref)[0]) + ', place ' + (i + 1) + ' sur ' + n;
        return '<div class="rl range" data-ref="' + e(x.ref) + '"><span class="place">' + (i + 1) + '</span><span class="nom">' + nom(x.ref) + '</span>' +
          '<button class="fl" data-a="monter" data-v="' + e(x.ref) + '" aria-label="Monter ' + t + '"' + (i ? '' : ' disabled') + '>▲</button><button class="fl" data-a="descendre" data-v="' + e(x.ref) + '" aria-label="Descendre ' + t + '"' + (i < n - 1 ? '' : ' disabled') + '>▼</button>' +
          '<span class="poignee" aria-hidden="true"><i></i><i></i><i></i></span></div>';
      });
    }
    return '<div class="barre deux"><button class="bt fin" data-a="ajouter">Ajouter une cuvée</button><button class="bt fin" data-a="ranger">Changer l\'ordre</button></div>' + filtreRayon(f) + cleRotation(f) + parRayon(f, function (x) {
      var p = prix(c, x.ref), q = c.rot[cle(x.ref)], s = [];
      if (x.etat === 'chg' && x.par) { s.push('par ' + nom(x.par)); }
      if (p && p.an) { s.push(euros(p.an, 2)); }
      if (avisDit(c, x.ref)) { s.push(avisDit(c, x.ref)); }
      if (x.note) { s.push(e(x.note)); }
      return '<div class="rl"><button class="nom" data-a="cuvee" data-v="' + e(x.ref) + '">' + nom(x.ref) + '<small>' + (s.join(' · ') || '\u00a0') + '</small></button>' +
        rotation(q, 'par mois') + colonneAn(c, x.ref) +
        '<button class="pil ' + x.etat + (x.auto ? ' auto' : '') + '" data-a="etat" data-v="' + e(x.ref) + '" aria-label="' + e(cuvee(x.ref)[0] + ' : ' + (x.auto && x.etat === 'ok' ? 'à vérifier' : ETATS[x.etat]) + ', toucher pour changer') + '">' + (x.auto && x.etat === 'ok' ? 'À vérifier' : ETATS[x.etat]) + '</button></div>';
    });
  },
  commande: function (f, c) {
    var la = {}, h = '', l = lignesDe(c.id), autres, p = piedsDe(c, bonDe(c.id).lignes), d = brouillonDe(c.id), m = modifie(c.id);
    f.rayon.forEach(function (x) { la[cle(x.ref)] = 1; });
    autres = l.filter(function (x) { return !la[cle(x.ref)]; });
    if (m) {
      h += '<div class="alerte"><div class="pt-l"><div><b>Vous modifiez le bon ' + e(m.num) + ' du ' + dmy(m.le) + '</b><p>Il garde son numéro et sa date. Rien ne change tant qu\'il n\'est pas enregistré.</p></div><button class="bt fin" data-a="laisser">Annuler</button></div></div>';
    } else if (!l.length && f.bons.length) { h += bonLigne(f.bons[0]); }
    h += '<div class="barre"><button class="bt fin large" data-a="chercher">Ajouter une cuvée qui n\'est pas en rayon</button></div>';
    if (autres.length) { h += '<h2>Pas en rayon<small>' + pl(autres.length, 'cuvée', 'cuvées') + '</small></h2>' + autres.map(function (x) { return ligneCmd(c, x.ref); }).join(''); }
    if (l.length) { h += offreLigne(c.id); }
    if (l.length && p.length) {
      h += '<div class="ct"><div><b>' + e(p.map(function (x) { return x.dit + ' : ' + pourcent(x.pct / 100); }).join(', ')) + '</b><small>Prévu dans son accord ' + (m ? m.le : jour()).slice(0, 4) + '</small></div><button class="bt fin" data-a="pied" aria-pressed="' + !!d.pied + '">' + (d.pied ? 'Retirer' : 'Appliquer') + '</button></div>';
    }
    return h + filtreRayon(f) + cleRotation(f) + (f.rayon.length ? parRayon(f, function (x) { return ligneCmd(c, x.ref, x); }) : '<p class="rien">Aucune cuvée notée en rayon chez ce client.</p>');
  },
  ventes: function (f, c) { return Vt.client(c.id); },
  histo: function (f) {
    var l = (S.f === 'visite' ? visitesDe(f) : f.notes).map(function (n) { return [n.type === 'visite' ? 'visite' : 'note', n.de || n.le, noteHtml(n)]; }).concat(f.bons.map(function (b) { return ['commande', b.le, bonLigne(b)]; }));
    l = l.filter(function (x) { return !S.f || x[0] === S.f; }).map(function (x, i) { return [x, i]; }).sort(function (a, b) { return a[0][1] < b[0][1] ? 1 : a[0][1] > b[0][1] ? -1 : a[1] - b[1]; });
    return '<div class="barre"><button class="bt fin large" data-a="note">Écrire une note</button></div><div class="puces serre">' + [['', 'Tout'], ['visite', 'Visites'], ['commande', 'Commandes'], ['note', 'Notes']].map(function (x) { return choix('filtre', x[0], x[1], S.f === x[0]); }).join('') + '</div>' +
      (l.map(function (x) { return x[0][2]; }).join('') || '<p class="rien">' + ({visite: 'Aucune visite enregistrée.', commande: 'Aucun bon de commande.', note: 'Aucune note.'}[S.f] || 'Rien d\'enregistré chez ce client pour l\'instant.') + '</p>');
  },
  infos: function (f, c) {
    var cr = c.cr, g = S.paq.grilles[c.grille], h;
    h = pli('chiffres', 'Chiffres', euros(c.ca) + ', ' + evolution(c), function () {
      return '<div class="chiffres"><div><small>CA ' + e(court(S.paq.periode)) + '</small><b>' + euros(c.ca) + '</b></div><div><small>' + (c.ca_p ? euros(c.ca_p) + ' en ' + (S.paq.an - 1) : 'Évolution') + '</small><b>' + evolution(c) + '</b></div>' +
        '<div><small>Bouteilles</small><b>' + nombre(c.bt) + '</b></div><div><small>' + (c.cours !== null ? 'Mois en cours' : 'Dernière commande') + '</small><b>' + (c.cours !== null ? euros(c.cours) : moisDit(c.der)) + '</b></div></div>' +
        (cr && cr.titre ? '<h3>' + phrase(cr.titre) + '</h3>' + cr.pourquoi.concat(cr.compense).map(function (x) { return puce('', phrase(x[0]), phrase(x[1]), x[2]); }).join('') : '');
    });
    if (cr && cr.changer.length) {
      h += pli('gamme', 'À changer dans sa gamme', pl(cr.changer.length, 'conseil', 'conseils'), function () {
        return cr.changer.map(function (x) {
          var i = x[3] && f.rayon.some(function (r) { return cle(r.ref) === cle(x[3]); });
          return puce('', phrase(x[1]), phrase(x[2]), 0, i ? '<button class="bt fin" data-a="cuvee" data-v="' + e(x[3]) + '">Ouvrir</button>' : '');
        }).join('');
      });
    }
    h += pli('accords', 'Accords', c.accords.length ? c.accords.map(function (a) { return a.an; }).join(' et ') : 'aucun', function () {
      return c.accords.map(function (a) {
        return '<h3>Accord ' + a.an + (a.cout ? ', coût ' + e(a.cout) : '') + '</h3>' + a.lignes.map(function (x) { return puce('', e(x[0]), e([x[1], x[2]].filter(Boolean).join(' ; '))); }).join('');
      }).join('') || '<p class="rien">Aucun accord cette année.</p>';
    });
    h += pli('tarif', 'Tarif', e(c.grille_nom || 'aucun'), function () {
      if (!g) { return '<p class="rien">' + (c.grille_nom ? 'Le tarif « ' + e(c.grille_nom) + ' » n\'est pas encore déposé dans l\'app Ventes.' : 'Aucun tarif choisi pour ce client dans l\'app Ventes.') + '</p>'; }
      return '<div class="barre"><input id="qt" type="search" aria-label="Chercher une cuvée" placeholder="Chercher une cuvée" autocomplete="off" autocorrect="off" value="' + e(S.qt) + '"></div><div class="puces">' +
        Object.keys(S.paq.rayons).map(function (r) { return choix('coul', r, S.paq.rayons[r], S.coul === r); }).join('') + '</div><div id="prix">' + prixHtml(f, c, g) + '</div>';
    });
    return h + pli('contacts', 'Contacts', f.contacts.length ? e(f.contacts.map(function (n) { return n.name || n.role; }).slice(0, 2).join(', ')) + (f.contacts.length > 2 ? '…' : '') : 'aucun', function () {
      return f.contacts.map(function (n, i) {
        return '<div class="ct"><div><b>' + e(n.name || n.role) + '</b><small>' + e([n.name ? n.role : '', n.phone, n.email].filter(Boolean).join(' · ')) + (n.notes ? '\n' + e(n.notes) : '') + '</small></div>' +
          (n.email ? '<a class="bt fin" href="mailto:' + e(n.email) + '">Écrire</a>' : '') + (n.id ? '<button class="bt fin" data-a="contact" data-v="' + i + '">Modifier</button>' : '') + '</div>';
      }).join('') + '<div class="barre"><button class="bt fin large" data-a="contact" data-v="-1">Ajouter un contact</button></div>';
    });
  }
};
// L'offre de la commande, en une ligne : dans le panier et à la relecture
function offreLigne(cid) {
  var l = lignesDe(cid), a = l.filter(offreDite), meme = l.every(function (x) { return offreDite(x) === offreDite(l[0]); });
  return '<div class="ct"><div><b>Offre sur la commande</b><small>' + (!a.length ? 'Remise en %, 5+1 ou 4+2' : meme ? '<span class="pos">' + offreDite(l[0]) + '</span> sur ' + (l.length > 1 ? 'les ' + l.length + ' produits' : 'le produit') :
    'Selon les produits : ' + pl(a.length, 'produit', 'produits') + ' en offre sur ' + l.length) + '</small></div><button class="bt fin" data-a="offres">' + (a.length ? 'Modifier' : 'Ajouter une offre') + '</button></div>';
}
function ligneCmd(c, ref, x) {
  var v = cuvee(ref), l = ligneDe(c.id, ref), q = l ? l.q : 0, n = colis(ref), pu = l ? l.pu : tarifDe(c.id, ref), s = [], r = e(ref), t = e(v[0]);
  var m = c.rot[cle(ref)], k = conseil(fiche(c.id), x);
  s.push(l && promo(l).length ? '<span class="pos">' + promo(l)[0] + '</span> ' + promo(l)[1] : pu ? montant(pu) : '<span class="att">prix à saisir</span>');
  if (avisDit(c, ref)) { s.push(avisDit(c, ref)); }
  if (l && remiseDite(l)) { s.push('<span class="pos">' + remiseDite(l) + '</span>'); }
  if (l && q && l.box) { s.push('<b>en BOX</b>'); }
  if (x && x.etat !== 'ok') { s.push('<span class="att">' + {chg: 'à changer', rup: 'rupture en rayon', rentrer: 'à rentrer'}[x.etat] + '</span>'); }
  if (v[8]) { s.push('<span class="neg">' + e(v[8]) + '</span>'); }
  return '<div class="rl' + (q ? ' pris' : '') + '"><button class="nom" data-a="ligne" data-v="' + r + '">' + nom(ref) + '<small>' + s.join(' · ') + '</small>' + (k ? '<small class="cons' + (k.l.length || k.rien ? ' att' : '') + '">' + conseilDit(k) + '</small>' : '') + '</button>' +
    rotation(m, (estBib(ref) ? 'BIB' : 'bt') + '/mois') + '<div class="pas">' +
    '<button data-a="moins" data-v="' + r + '" aria-label="Moins : ' + t + '"' + (q ? '' : ' disabled') + '>−</button><b>' + (q % n ? q : q / n) + '<small>' + (n === 1 ? (estBib(ref) ? 'BIB' : q > 1 ? 'unités' : 'unité') : q % n ? 'bouteilles' : q / n > 1 ? 'cartons' : 'carton') + '</small></b>' +
    '<button data-a="plus" data-v="' + r + '" aria-label="Plus : ' + t + '"' + (v[7] === 'a' && !q ? ' disabled' : '') + '>+</button></div></div>';
}
function prixHtml(f, c, g) {
  var la = {}, l = Object.keys(S.paq.cuvees).filter(function (r) {
    var v = S.paq.cuvees[r];
    return g.prix[cle(r)] && (!S.coul || v[1] === S.coul) && (!S.qt || trouve(S.qt, v[0] + ' ' + v[3] + ' ' + v[4] + ' ' + r));
  });
  f.rayon.forEach(function (x) { la[cle(x.ref)] = 1; });
  l.sort(function (a, b) { return S.paq.cuvees[a][0].localeCompare(S.paq.cuvees[b][0], 'fr'); });
  return '<h2 role="status">' + e(g.nom) + '<small>' + pl(l.length, 'cuvée', 'cuvées') + ', prix HT</small></h2>' + (l.map(function (r) {
    var v = S.paq.cuvees[r], p = prix(c, r);
    return '<div class="ct"><div><b>' + nom(r) + '</b><small>' + e([v[4], v[3]].filter(Boolean).join(' · ')) + (la[cle(r)] ? ' · <span class="pos">en rayon</span>' : '') + (v[8] ? ' · <span class="neg">' + e(v[8]) + '</span>' : '') + '</small></div>' +
      '<div class="prix" style="flex:none">' + (p.an ? euros(p.an, 2) : '—') + (p.plus && p.plus !== p.an ? '<small>' + euros(p.plus, 2) + ' en ' + (S.paq.jour_an + 1) + '</small>' : '') + '</div></div>';
  }).join('') || '<p class="rien">Aucune cuvée trouvée.</p>');
}

// La commande d'un client et ses bons. Dans l'app Ventes, c'est tout l'écran : le client se choisit au-dessus (pages/07_Commande_client.py)
function commandeHtml() {
  if (!S.cid || !parId[S.cid]) { return ''; }
  var f = fiche(S.cid), n = lignesDe(S.cid).length, refus = HOTE ? S.ops.filter(function (o) { return o.refus && o.c === S.cid; }) : [], bons = S.onglet === 'histo';
  return '<div class="menu" role="tablist" aria-label="Commandes de ce client">' + onglet('onglet', 'commande', 'Commande' + (n ? ' <span class="nbre">' + n + '</span>' : ''), !bons, 'corps') + onglet('onglet', 'histo', 'Bons' + (f.bons.length ? ' <span class="nbre">' + f.bons.length + '</span>' : ''), bons, 'corps') + '</div>' +
    (HOTE ? '<div class="corps" id="corps"' : '<div class="defile" id="corps"') + ' role="tabpanel" aria-labelledby="o-' + (bons ? 'histo' : 'commande') + '">' + (HOTE ? '' : '<div class="corps">') + refus.map(function (o) {
      return '<div class="alerte refus"><div class="pt-l"><div><b>Pas enregistré : ' + e(o.refus) + '</b><p>' + e(decrire(o)) + '</p></div>' + (o.k === 'oterbon' ? '' : '<button class="bt fin" data-a="reprendre" data-v="' + o.id + '">Reprendre</button>') + '<button class="bt fin" data-a="vu" data-v="' + o.id + '">Effacer</button></div></div>';
    }).join('') + (bons ? f.bons.map(bonLigne).join('') || '<p class="rien">Aucun bon de commande chez ce client.</p>' : ONGLETS.commande(f, f.c)) + (HOTE ? '' : '</div>') + '</div>' +
    (bons ? '' : '<div class="visite" id="total">' + totalHtml(S.cid) + '</div>');
}
function rendre(garde) {
  var app = $('#app'), a = $('#liste'), b = $('#corps'), ya = a ? a.scrollTop : 0, yb = b ? b.scrollTop : 0, sous = actif(), ou = $('#feuille .fond') ? null : repere(sous);
  // Des fiches arrivent pendant une recherche : on ne remplace pas le champ sous le doigt
  // … ni la liste pendant qu'on y déplace une cuvée
  if (glisse || tirant || (garde === true && sous && /^(q|qt|vq.*)$/.test(sous.id))) { etatReseau(); return; }
  if (HOTE) {
    app.innerHTML = commandeHtml();
    if (ou) { revenir(ou); }
    ecouterLignes();
    if (garde === 'haut') { HOTE.haut(); }
    return;
  }
  if (!S.cle || !S.paq) { app.className = ''; app.innerHTML = accueil(); return; }
  if (S.cid && !parId[S.cid]) { S.cid = null; }
  app.className = (S.mode === 'ventes' ? 'ventes fiche' + (S.cid || Vt.V.k ? ' dessus' : '') : S.cid ? 'fiche' : '') + (S.menu && replie() ? ' ecarte' : '');
  app.innerHTML = menu() + (S.mode === 'ventes' ? '' : '<section class="gauche" aria-label="Clients">' + volet() + '</section>') + '<main class="droite">' + (S.mode === 'ventes' && !S.cid ? Vt.ecran() : ficheHtml()) + '</main>';
  if (ou) { revenir(ou); }
  if ($('#liste')) { $('#liste').scrollTop = ya; }
  if ($('#corps') && garde !== 'haut') { $('#corps').scrollTop = yb; }
  if (S.ranger) { ecouterPoignees(); }
  ecouterLignes();
  etatReseau();
}
// L'écran est redessiné à chaque geste : on retrouve le bouton où l'on était
function repere(x) { return x && x.getAttribute && x.getAttribute('data-a') ? [x.getAttribute('data-a'), x.getAttribute('data-v')] : null; }
function revenir(ou, zone) {
  var l = tous((zone || '#app') + ' [data-a="' + ou[0] + '"]');
  for (var i = 0; i < l.length; i++) { if (l[i].getAttribute('data-v') === ou[1]) { l[i].focus({preventScroll: !!HOTE}); return; } }
}
function accueil() {
  // Sous iOS, Safari et l'app de l'écran d'accueil n'ont pas la même mémoire : installer d'abord, entrer le code ensuite
  if (!S.cle && navigator.standalone === false && !S.ici) {
    return '<main class="accueil"><h1>Installer Visites</h1><p>1. Touchez le bouton Partager de Safari (un carré avec une flèche vers le haut).</p><p>2. Choisissez « Sur l\'écran d\'accueil », puis « Ajouter ».</p>' +
      '<p>3. Ouvrez Visites depuis l\'écran d\'accueil, encore avec du réseau : le code d\'installation vous y sera demandé.</p><button class="bt fin large" data-a="ici">Continuer dans Safari</button></main>';
  }
  if (!S.cle) {
    return '<main class="accueil"><h1>Visites</h1><p id="aide">Entrez le code d\'installation donné par l\'app Ventes. Il n\'est demandé qu\'une fois, avec du réseau.</p>' +
      '<input id="code" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" aria-label="Code d\'installation" aria-describedby="aide">' +
      '<button class="bt fort large" data-a="installer">Installer mes clients</button><p class="erreur" id="err" role="alert"></p></main>';
  }
  return '<main class="accueil"><h1>Visites</h1><p>Les fiches de vos clients ne sont pas encore arrivées. Il faut du réseau la première fois.</p>' +
    '<button class="bt fort large" data-a="sync">Réessayer</button><button class="bt fin large" data-a="oublier">Changer de code</button></main>';
}

function pasDe(ref, n) {
  var x = fiche(S.cid).rayon.filter(function (r) { return cle(r.ref) === cle(ref); })[0];
  deplacer(ref, fiche(S.cid).rayon.filter(function (r) { return r.ray === x.ray; }).indexOf(x) + n);
}

// ── Supprimer un bon : sa ligne glissée vers la gauche découvre « Supprimer » ──
var tire = null, tirant = false, LARGE = 124;      // tire : le bon dont la ligne est ouverte ; tirant : un doigt la déplace
function ecouterLignes() {
  tous('.tire').forEach(function (r) {
    var d = r.lastChild, x0 = 0, y0 = 0, base = 0, x = 0, sens = 'haut', vu = [];      // vu : les dernières positions du doigt, [heure, x]
    r.addEventListener('touchstart', function (ev) {
      sens = ev.touches.length > 1 ? 'haut' : '';
      x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; x = 0; vu = [[Date.now(), 0]];
      base = r.classList.contains('ouverte') ? -LARGE : 0;
    }, {passive: true});
    r.addEventListener('touchmove', function (ev) {
      var y = ev.touches[0].clientY - y0;
      x = ev.touches[0].clientX - x0;
      vu = vu.slice(-4).concat([[Date.now(), x]]);
      // Les premiers millimètres disent si le doigt fait défiler la liste ou tire la ligne
      if (!sens && Math.max(Math.abs(x), Math.abs(y)) > 7) {
        sens = Math.abs(x) > Math.abs(y) ? 'cote' : 'haut';
        if (sens === 'cote') { tirant = true; r.classList.add('va'); }
      }
      if (sens !== 'cote') { return; }
      ev.preventDefault();
      d.style.transform = 'translateX(' + Math.max(-LARGE - 24, Math.min(0, base + x)) + 'px)';
    }, {passive: false});
    function lacher(ev) {
      if (sens !== 'cote') { return; }
      // Un geste vif décide par son sens, un geste lent par la distance
      var v = (x - vu[0][1]) / Math.max(1, Date.now() - vu[0][0]), ouvre = ev.type === 'touchend' && (Math.abs(v) > 0.25 ? v < 0 : base + x < -LARGE / 2);
      sens = 'haut';
      tirant = false;
      r.classList.remove('va');
      d.style.transform = '';
      r.classList.toggle('ouverte', ouvre);
      tire = ouvre ? r.getAttribute('data-bon') : null;
    }
    r.addEventListener('touchend', lacher);
    r.addEventListener('touchcancel', lacher);
  });
}
function fermerLigne() {
  var r = $('.tire.ouverte');
  tire = null;
  if (r) { r.classList.remove('ouverte'); }
}
// Toucher ailleurs referme la ligne ouverte
DOC.addEventListener('touchstart', function (ev) { var r = tire && $('.tire.ouverte'); if (tire && !(r && r.contains(ev.target))) { fermerLigne(); } }, {passive: true});

// ── Déplacer une cuvée : un doigt sur les trois traits, elle suit ; un trait montre où elle ira ──
// Safari 12 n'a ni Pointer Events ni « touch-action: none » : événements tactiles, avec preventDefault pour que la liste ne défile pas
var glisse = null;
function ecouterPoignees() {
  Array.prototype.forEach.call(document.querySelectorAll('.poignee'), function (p) {
    p.addEventListener('touchstart', function (ev) {
      if (ev.touches.length > 1 || glisse) { return; }
      ev.preventDefault();
      saisirCuvee(p.parentNode, ev.touches[0].clientY);
    }, {passive: false});
    p.addEventListener('touchmove', function (ev) { if (glisse) { ev.preventDefault(); glisse.y = ev.touches[0].clientY; suivreDoigt(); } }, {passive: false});
    p.addEventListener('touchend', function (ev) { ev.preventDefault(); poserCuvee(true); }, {passive: false});
    p.addEventListener('touchcancel', function () { poserCuvee(false); });
    p.addEventListener('mousedown', function (ev) { if (ev.button === 0) { ev.preventDefault(); saisirCuvee(p.parentNode, ev.clientY); } });
  });
}
if (!HOTE) {
  document.addEventListener('mousemove', function (ev) { if (glisse) { glisse.y = ev.clientY; suivreDoigt(); } });
  document.addEventListener('mouseup', function () { poserCuvee(true); });
}
function saisirCuvee(r, y) {
  var l = Array.prototype.slice.call(r.parentNode.children), i = l.indexOf(r);
  glisse = {r: r, zone: r.parentNode, l: l, i: i, vers: i, y: y, y0: y, boite: $('#corps'), s0: $('#corps').scrollTop, t: 0};
  r.classList.add('tenue');
  requestAnimationFrame(defiler);
}
function suivreDoigt() {
  var g = glisse, p = g.y - g.zone.getBoundingClientRect().top, vers = g.l.length - 1, k, x;
  g.r.style.transform = 'translateY(' + (g.y - g.y0 + g.boite.scrollTop - g.s0) + 'px)';
  // Sa place : devant la première autre cuvée dont le milieu est sous le doigt
  for (k = 0, x = 0; k < g.l.length; k++) {
    if (k === g.i) { continue; }
    if (p < g.l[k].offsetTop + g.l[k].offsetHeight / 2) { vers = x; break; }
    x++;
  }
  g.vers = vers;
  x = g.l.filter(function (r) { return r !== g.r; });
  g.l.forEach(function (r) { r.classList.remove('devant', 'derriere'); });
  if (vers !== g.i) { if (vers < x.length) { x[vers].classList.add('devant'); } else { x[x.length - 1].classList.add('derriere'); } }
}
// Doigt près du bord : la liste avance, plus vite quand il s'en approche
function defiler(t) {
  var g = glisse, b, bord = 80, v = 0;
  if (!g) { return; }
  b = g.boite.getBoundingClientRect();
  if (g.y < b.top + bord) { v = g.y - b.top - bord; } else if (g.y > b.bottom - bord) { v = g.y - b.bottom + bord; }
  if (v && g.t) {
    g.boite.scrollTop += Math.max(-160, Math.min(160, v)) * Math.min(50, t - g.t) / 130;
    suivreDoigt();
  }
  g.t = t;
  requestAnimationFrame(defiler);
}
function poserCuvee(garde) {
  var g = glisse;
  if (!g) { return; }
  glisse = null;
  g.r.classList.remove('tenue');
  g.r.style.transform = '';
  g.l.forEach(function (r) { r.classList.remove('devant', 'derriere'); });
  if (garde && g.vers !== g.i) { deplacer(g.r.getAttribute('data-ref'), g.vers); } else { rendre(); }
}
function deplacer(ref, vers) {
  var f = fiche(S.cid), x = f.rayon.filter(function (r) { return cle(r.ref) === cle(ref); })[0], l, d = S.ops[S.ops.length - 1];
  if (!x) { return; }
  l = f.rayon.filter(function (r) { return r.ray === x.ray && r !== x; });
  vers = Math.max(0, Math.min(l.length, vers));
  // La même cuvée déplacée plusieurs fois de suite : une seule saisie
  if (d && d.k === 'place' && d.c === S.cid && cle(d.ref) === cle(ref) && !d.parti && !d.refus && !enCours) { S.ops.pop(); }
  saisir(S.cid, 'place', {ref: ref, devant: l[vers] ? l[vers].ref : '', derriere: vers ? l[vers - 1].ref : ''});
  rendre();
  $('#annonce').textContent = cuvee(ref)[0] + ', place ' + (vers + 1) + ' sur ' + (l.length + 1);
}

// ── Feuilles (fenêtres) ──
// Safari 12 n'a ni <dialog> ni « inert » : la fenêtre est nommée, prend le focus, cache le reste, et le rend en se fermant
var venuDe = null;
// Dans l'app Ventes, une fenêtre ou un bon passe devant toute la page : à dire à l'hôte avant d'y poser le doigt
function couche() { if (HOTE) { HOTE.couche(!!($('#feuille').firstChild || $('#apercu').firstChild)); } }
function feuille(titre, dedans, genre) {
  var d = $('#feuille .defile'), memeType = d && feuille.t === (S.feuille || {}).type, y = memeType ? d.scrollTop : 0;
  var neuve = !$('#feuille .fond'), ou = neuve ? null : repere(actif());
  if (neuve) { venuDe = repere(actif()); }
  $('#feuille').innerHTML = '<div class="fond' + (neuve ? ' entre' : '') + '" data-a="fermer-fond"><div class="pan' + (genre ? ' ' + genre : '') + '" role="dialog" aria-modal="true" aria-labelledby="titre"><header><h2 id="titre" tabindex="-1">' + titre + '</h2>' +
    '<button data-a="fermer" aria-label="Fermer">×</button></header><div class="defile"><div class="dedans">' + dedans + '</div></div></div></div>';
  $('#app').setAttribute('aria-hidden', 'true');
  feuille.t = (S.feuille || {}).type;
  couche();
  if (y) { $('#feuille .defile').scrollTop = y; }
  if (neuve) { $('#titre').focus(); } else if (ou) { revenir(ou, '#feuille'); }
  if (!$('#feuille').contains(actif())) { $('#titre').focus(); }
}
function fermer() {
  if (ouvrirApercu.avant) { fermerApercu(); }
  var a = actif();
  if (a && a.blur) { a.blur(); }
  $('#feuille').innerHTML = '';
  couche();
  $('#app').removeAttribute('aria-hidden');
  S.feuille = null;
  if (venuDe) { revenir(venuDe); }
  venuDe = null;
  if (!HOTE) { window.scrollTo(0, 0); }        // le clavier d'iOS 12 laisse parfois la page décalée
}
function feuilleCuvee() {
  var f = fiche(S.cid), ref = S.feuille.ref, x = f.rayon.filter(function (r) { return cle(r.ref) === cle(ref); })[0];
  if (!x) { fermer(); return; }
  var v = cuvee(x.ref), q = f.c.rot[cle(x.ref)], l = remplacantes(f, x, S.feuille.toutes);
  var h = '<p style="color:var(--texte-2)">' + [e(v[4]), e(v[3]), vaut(f.c, x.ref) ? euros(vaut(f.c, x.ref), 2) + ' HT' : '', rotationDite(q, ' par mois ici'), surUnAn(f.c, x.ref) ? nombre(surUnAn(f.c, x.ref)) + ' en 12 mois' : '',
    AVIS[f.c.avis[cle(x.ref)]] || ''].filter(Boolean).join(' · ') + '</p>' + (v[8] ? '<p class="neg">' + e(v[8]) + '</p>' : '') +
    '<h3>État en rayon</h3><div class="etats">' + Object.keys(ETATS).map(function (k) {
      return '<button class="pil ' + k + (x.etat === k ? ' on' : '') + '" data-a="mettre" data-v="' + k + '" aria-pressed="' + (x.etat === k) + '">' + ETATS[k] + '</button>';
    }).join('') + '</div>';
  if (x.etat === 'chg' && x.par) {
    h += '<h3>Remplaçante choisie</h3><div class="ct"><div><b>' + nom(x.par) + '</b><small>' + e(compare(f.c, x.par, x.ref)) + '</small></div><button class="bt fort" data-a="echange" data-v="' + e(x.par) + '">Échange fait</button></div>';
  }
  var tout = S.feuille.toutes, g = teinteVin(x.ref), groupe = -1;
  h += creationHtml(f, x) + '<h3>Remplacer par' + (tout ? g ? ' : ' + (TEINTES[g] || g) + ', du prix le plus proche au plus éloigné' : ' (couleur pas choisie : toutes les cuvées)' : '') + '</h3>' + ((l || []).slice(0, tout ? 999 : 8).filter(function (r) { return cle(r) !== cle(x.par); }).map(function (r) {
    var w = cuvee(r), n = tout ? place(r, x.ref) : -1, t = '';
    if (n !== groupe) { t = '<p class="petit cle">' + (!n ? 'Même appellation' + (/ /.test(v[3]) ? ' : ' + e(v[3]) : '') : (groupe < 0 && appellation(x.ref) ? 'Rien d\'autre dans son appellation. ' : '') + (n === 1 ? 'Autres appellations' : 'Autre contenance')) + '</p>'; groupe = n; }
    return t + '<div class="ct"><div><b>' + nom(r) + '</b><small>' + e([w[4], w[3], compare(f.c, r, x.ref)].filter(Boolean).join(' · ')) + '</small></div>' +
      '<button class="bt fin" data-a="par" data-v="' + e(r) + '" aria-label="Choisir ' + e(w[0]) + '">Choisir</button></div>';
  }).join('') || '<p class="rien">' + (l ? 'L\'app Ventes n\'a pas d\'autre cuvée à proposer.' : 'Cuvée ajoutée sans réseau : les plus proches arriveront au prochain échange.') + '</p>');
  h += '<div class="duo"><button class="bt fin" data-a="toutes">' + (S.feuille.toutes ? 'Les plus proches' : 'Voir toutes les cuvées') + '</button><button class="bt fin neg" data-a="retirer">Retirer du rayon</button></div>';
  feuille(nom(x.ref), h);
}
function ajoutListe(q) {
  var f = fiche(S.cid), la = {};
  f.rayon.forEach(function (x) { la[cle(x.ref)] = 1; });
  // Cuvée faite pour un autre client : seulement si l'on tape son nom à elle ou son code (ruptures.RESERVEES)
  function seule(r) { var m = (S.paq.reservees || {})[cle(r)]; return m && f.c.chez.indexOf(cle(r)) < 0 && !la[cle(r)] ? m : ''; }
  return Object.keys(S.paq.cuvees).filter(function (r) {
    var v = S.paq.cuvees[r], m = seule(r);
    if (m && sans(q).indexOf(m) < 0 && cle(q) !== cle(r)) { return false; }
    // Arrêtée chez nous : jamais dans une commande ; en rayon si l'on tape son nom, quand elle est encore dans le magasin
    return (v[7] !== 'a' || (q && !S.feuille.pour)) && (S.feuille.pour || !la[cle(r)]) && (!q || trouve(q, v[0] + ' ' + v[3] + ' ' + v[4] + ' ' + r));
  }).sort(function (a, b) { return (S.paq.cuvees[a][6] || 999) - (S.paq.cuvees[b][6] || 999); }).slice(0, 40).map(function (r) {
    var v = S.paq.cuvees[r];
    return '<div class="ct"><div><b>' + nom(r) + '</b><small>' + e([seule(r) ? 'Réservée à un autre client' : '', v[4], v[3], v[8]].filter(Boolean).join(' · ')) + (S.feuille.pour && lignesDe(S.cid).some(function (x) { return cle(x.ref) === cle(r); }) ? ' · <span class="pos">dans la commande</span>' : '') + '</small></div><button class="bt fin" data-a="' + (S.feuille.pour ? 'ligne' : 'ajout') + '" data-v="' + e(r) + '">' + (S.feuille.pour ? 'Commander' : 'Ajouter') + '</button></div>';
  }).join('') || '<p class="rien">Aucune cuvée trouvée.</p>';
}
function feuilleAjout() {
  feuille(S.feuille.pour ? 'Ajouter à la commande' : 'Ajouter une cuvée', '<input id="qa" type="search" aria-label="Chercher une cuvée" placeholder="Nom, domaine ou code" autocomplete="off" autocorrect="off" value="' + e(S.feuille.q) + '"><div id="la">' + ajoutListe(S.feuille.q) + '</div>' +
    (S.feuille.pour ? '' : '<p class="petit">Une cuvée arrêtée chez nous, encore dans ce magasin ? Tapez son nom : elle s\'ajoute « À changer », avec une remplaçante.</p>'));
}
// Le texte pour la création produit, au prix de son tarif (core/cuvees.textes_du_client) ; « À changer » : celui de la remplaçante
function creation(f, x) {
  var par = x.etat === 'chg' && x.par, ref = par || x.ref, t = cuvee(x.ref)[7] === 'a' && !par ? '' : Vt.texte(cle(ref));
  if (!t) { return null; }
  var g = S.paq.grilles[f.c.grille], p = g && g.prix[cle(ref)], an = g ? g.ans[g.ans.length - 1] : 0, v = p && p[an - S.paq.jour_an];
  return {t: t + (v ? ' ' + euros(v, 2).replace(/[\u00a0\u202f]/g, ' ') + ' HT' : ''), par: par, dit: v ? 'Prix du tarif ' + g.nom + ' ' + an + '.' :
    (g ? 'Pas dans son tarif ' + g.nom + ' ' + an : 'Ce client n\'a pas de tarif') + ' : complétez le prix après « P.A: ».'};
}
function creationHtml(f, x) {
  var c = creation(f, x);
  return c ? '<h3>' + (c.par ? 'Création produit de la remplaçante' : 'Texte pour la création produit') + '</h3><p class="txt-c lisible cadre">' + e(c.t) + '</p>' +
    '<button class="bt fort large" data-a="copier-texte">Copier le texte</button><p class="petit">' + e(c.dit) + '</p>' : '';
}
function choixDate() {
  return '<label for="suivi">Me le rappeler le (facultatif)</label><input id="suivi" type="date" min="' + jour() + '" value="' + e((S.feuille || {}).suivi) + '"><div class="puces">' +
    [['7', 'Dans 1 semaine'], ['14', '2 semaines'], ['30', '1 mois']].map(function (x) { return '<button data-a="dans" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
}
function feuilleNote() {
  feuille('Note · ' + e(parId[S.cid].nom), '<div class="puces" style="margin-top:0">' + Object.keys(TYPES).map(function (k) { return choix('type', k, TYPES[k], S.feuille.type === k); }).join('') + '</div><label for="txt">Texte</label><textarea id="txt">' + e(S.brouillon[S.cid] || '') + '</textarea>' + choixDate() +
    '<div class="duo"><button class="bt fin" data-a="fermer">Fermer</button><button class="bt fort" data-a="noter">Enregistrer</button></div>');
}
// Ce qui a été fait au rayon pendant la visite, écrit tout seul dans le compte rendu
function resume() {
  function n(r) { return cuvee(r)[0]; }
  var otes = S.visite.faits.map(function (o) { return o.k === 'oterbon' ? o.bon : ''; }), pris = {}, der = {};
  S.visite.faits.forEach(function (o) { if (o.k === 'commande') { pris[o.id] = 1; } if (o.k === 'modifbon') { der[o.bon] = o; } });
  return S.visite.faits.filter(function (o) { return otes.indexOf(o.k === 'modifbon' ? o.bon : o.id) < 0; }).map(function (o) {
    if (o.k === 'etat' && o.etat === 'chg') { return 'À changer : ' + n(o.ref) + (o.par ? ', par ' + n(o.par) : ''); }
    if (o.k === 'etat' && o.etat !== 'ok') { return ETATS[o.etat] + ' : ' + n(o.ref); }
    if (o.k === 'ajout') { return 'Entrée en rayon : ' + n(o.ref); }
    if (o.k === 'retrait') { return 'Sortie du rayon : ' + n(o.ref); }
    if (o.k === 'echange') { return 'Échange fait : ' + n(o.ref) + ' remplacée par ' + n(o.par); }
    if (o.k === 'contact') { return 'Contact : ' + (o.name || o.role); }
    if (o.k === 'commande') { return 'Bon de commande ' + o.num + ' : ' + montant((der[o.id] || o).apres) + ' HT'; }
    if (o.k === 'modifbon' && !pris[o.bon] && der[o.bon] === o) { return 'Bon de commande ' + o.num + ' modifié : ' + montant(o.apres) + ' HT'; }
    return '';
  }).filter(Boolean).join('\n');
}
function feuilleFin() {
  var r = resume(), b = bonDe(S.cid), n = b.lignes.length, m = modifie(S.cid);
  feuille('Fin de visite · ' + e(parId[S.cid].nom), (n ? '<div class="alerte"><div class="pt-l"><div><b>' + (m ? 'Bon ' + e(m.num) + ' : modification pas encore enregistrée' : 'Commande de ' + montant(calculer(b).apres) + ' HT pas encore envoyée') + '</b><p>' + pl(n, 'produit', 'produits') + '</p></div><button class="bt fort" data-a="relire">Relire et ' + (m ? 'enregistrer' : 'envoyer') + '</button></div></div>' : '') +
    '<label for="txt"' + (n ? '' : ' style="margin-top:0"') + '>Ce qui s\'est dit (facultatif)</label><textarea id="txt" placeholder="Demandes, prochaine action">' + e(S.brouillon[S.cid] || '') + '</textarea>' +
    (r ? '<h3>Ajouté au compte rendu</h3><p style="white-space:pre-wrap;color:var(--texte-2)">' + e(r) + '</p>' : '') + choixDate() +
    '<div class="duo"><button class="bt fin" data-a="abandon">Ne pas garder cette visite</button><button class="bt fort" data-a="cloturer">Enregistrer la visite</button></div>');
}
function feuilleContact(i) {
  var n = i >= 0 ? fiche(S.cid).contacts[i] : {role: '', name: '', phone: '', email: '', notes: ''};
  S.feuille = {type: 'contact', id: n.id || null, role: n.role, av: n};
  feuille(i >= 0 ? 'Modifier le contact' : 'Nouveau contact', '<h3 style="margin-top:0">Statut</h3><div class="puces" style="margin-top:0">' + S.paq.roles.map(function (r) { return choix('role', r, r, n.role === r); }).join('') + '</div><label for="c-name">Nom</label><input id="c-name" autocomplete="off" value="' + e(n.name) + '"><label for="c-phone">Téléphone</label><input id="c-phone" type="tel" autocomplete="off" value="' + e(n.phone) + '">' +
    '<label for="c-email">Mail</label><input id="c-email" type="email" autocomplete="off" autocapitalize="none" value="' + e(n.email) + '"><label for="c-notes">Notes</label><textarea id="c-notes" style="min-height:80px">' + e(n.notes) + '</textarea>' +
    '<p class="erreur" id="err" role="alert"></p><div class="duo"><button class="bt fin" data-a="fermer">Fermer</button><button class="bt fort" data-a="contacter">Enregistrer</button></div>');
}
function decrire(o) {
  var n = o.ref ? cuvee(o.ref)[0] : '';
  return {note: (TYPES[o.type] || 'Note') + ' : ' + (o.txt || '') + (o.suivi ? '\nÀ relancer le ' + dmy(o.suivi) : ''), relance: 'Relance faite', contact: 'Contact : ' + [o.role, o.name, o.phone, o.email, o.notes].filter(Boolean).join(' · '),
    etat: n + ' : ' + ETATS[o.etat] + (o.par ? ', par ' + cuvee(o.par)[0] : ''), ajout: 'Ajout : ' + n, retrait: 'Retrait : ' + n, echange: 'Échange : ' + n + ' par ' + (o.par ? cuvee(o.par)[0] : ''),
    oterbon: 'Bon de commande supprimé : ' + o.num + ', ' + montant(o.apres || 0) + ' HT', place: 'Changée de place : ' + n, jours: 'Jour de visite : ' + (enMots(o.jours || []) || 'aucun'), visite: 'Visite du ' + dmy(o.debut) + (o.txt ? ' : ' + o.txt : '') + (o.suivi ? '\nÀ relancer le ' + dmy(o.suivi) : ''),
    modifbon: 'Bon de commande modifié : ' + o.num + ', ' + montant(o.apres || 0) + ' HT, ' + pl((o.lignes || []).length, 'produit', 'produits'),
    commande: 'Bon de commande ' + numBon(o) + ' : ' + montant(o.apres) + ' HT, ' + pl((o.lignes || []).length, 'produit', 'produits') + ((o.mails || []).length ? ', pour ' + o.mails.join(', ') : ', à envoyer avec Gmail')}[o.k];
}
function feuilleEnvois() {
  var att = S.ops.filter(function (o) { return o.parti && !o.refus; }).length, tard = S.ops.some(function (o) { return o.parti && !o.refus && instant() - o.parti > 6e5; });
  var dit = {ok: att ? 'L\'app Ventes n\'a pas encore repris ' + pl(att, 'saisie envoyée', 'saisies envoyées') + '.' + (tard ? ' Elle s\'endort quand personne ne s\'en sert : ouvrez-la une fois, sur le téléphone par exemple.' : ' C\'est l\'affaire d\'une minute.') : 'Tout est synchronisé.',
    cours: 'Synchronisation en cours…', portail: 'L\'iPad est connecté, mais Internet ne répond pas. Le wifi d\'un magasin demande souvent une validation : ouvrez Safari, acceptez ses conditions, puis revenez ici. Tout est gardé en attendant.',
    refuse: 'Le code de cet iPad n\'ouvre plus la boîte aux lettres : il a été changé, ou son jeton a expiré. Entrez le nouveau code ; vos saisies restent ici et partiront avec lui.',
    relais: 'GitHub, qui garde la boîte aux lettres, répond mais refuse l\'échange. Un nouvel essai part tout seul. Tout est gardé sur l\'iPad.',
    format: 'L\'app Ventes a changé de version. Touchez « Nouvelle version » dès qu\'elle s\'affiche dans le menu ; sinon, éteignez puis rallumez l\'iPad et rouvrez Visites avec du réseau. Tout est gardé.',
    cle: 'Les fiches reçues ne se lisent pas : elles sont arrivées abîmées, un nouvel essai suit. Tout est gardé.'}[S.reseau] || 'Pas de réseau. Tout est gardé sur l\'iPad et partira tout seul dès qu\'il y en aura.';
  feuille('Synchronisation', '<p>' + dit + '</p>' + (S.reseau === 'refuse' ? '<label for="code">Nouveau code d\'installation</label><input id="code" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false">' +
      '<p class="erreur" id="err" role="alert"></p><button class="bt fort large" style="margin-top:10px" data-a="recoder">Changer de code</button>' : '') +
    '<p style="color:var(--texte-2);margin-top:8px">Fiches du ' + dmy(S.paq.fait) + ' à ' + hm(S.paq.fait) + (S.dernier ? ', dernier échange le ' + dmy(S.dernier) + ' à ' + hm(S.dernier) : '') + '.</p>' +
    (S.garde ? '' : '<p class="att" style="margin-top:8px">L\'app n\'est pas encore gardée sur l\'iPad : laissez-la ouverte avec du réseau, sinon elle ne s\'ouvrira pas hors ligne.</p>') +
    (vis.sur && !vis.fini ? '<p class="petit">Catalogue 2027 : ' + vis.n + ' visuels gardés sur ' + vis.sur + '. Laissez l\'app ouverte avec du réseau.</p>' : vis.fini ? '<p class="petit">Catalogue 2027 : tous les visuels sont gardés, il s\'ouvre sans réseau.</p>' : '') +
    '<p class="petit">App version ' + VERSION.slice(8) + (maj.prete ? '. Une nouvelle version est prête.' : S.reseau === 'ok' && maj.vue ? ', la dernière.' : '.') + '</p>' + (maj.prete ? '<button class="bt fort large" data-a="maj">Installer la nouvelle version</button>' : '') +
    (S.paq.manque.length ? '<p class="neg" style="margin-top:8px">Fiches absentes, leur calcul a échoué dans l\'app Ventes : ' + e(S.paq.manque.map(function (x) { return x[1]; }).join(', ')) + '.</p>' : '') +
    (S.reseau === 'refuse' ? '' : '<button class="bt fort large" style="margin-top:14px" data-a="sync">Synchroniser maintenant</button>') +
    (S.pannes.length ? '<h3>Bons de commande pas partis</h3>' + S.pannes.map(function (x) { return '<div class="ct"><div><b>' + e(x[0].nom) + ', ' + montant(x[1].apres) + ' HT</b><small class="neg">' + e(x[1].dit) + '</small></div></div>'; }).join('') + '<p class="petit">Dans l\'app Ventes, Visites clients : « Bons de commande » permet de les renvoyer.</p>' : '') +
    (S.ops.length ? '<h3>Pas encore reprises par l\'app Ventes</h3>' : '') + S.ops.slice().sort(function (a, b) { return (b.refus ? 1 : 0) - (a.refus ? 1 : 0) || b.n - a.n; }).map(function (o) {
      return '<div class="ct"><div><b>' + e(parId[o.c] ? parId[o.c].nom : 'Client n° ' + o.c) + '</b><small class="lisible">' + e(decrire(o)) + '</small><small>' + (o.refus ? '<span class="neg">Refusée : ' + e(o.refus) + '</span>' : o.parti ? 'Envoyée, en attente de l\'app Ventes' : '<span class="att">À envoyer</span>') + '</small></div>' +
        (o.refus ? (/^(commande|modifbon)$/.test(o.k) ? '<button class="bt fin" data-a="reprendre" data-v="' + o.id + '">Reprendre</button>' : '<button class="bt fin" data-a="renvoyer" data-v="' + o.id + '">Renvoyer</button>') + '<button class="bt fin" data-a="vu" data-v="' + o.id + '">Effacer</button>' : '') + '</div>';
    }).join(''));
}

// ── Bon de commande ──
// Le bon, présenté comme le PDF. modif : toucher une ligne la corrige
function papier(b, t, modif) {
  var c = b.c;
  return '<div class="papier"><div class="pa-t"><b>Bon de commande</b><small>' + (b.num ? 'N° ' + e(b.num) + ' · ' : '') + dmy(b.le) + (b.rep ? ' · ' + e(b.rep) : '') + '</small>' + (b.modif ? '<small>' + modifDit(b)[0] + '</small>' : '') + '</div>' +
    '<div class="pa-m"><b>' + e(c.nom) + '</b><small>' + e([c.ville, c.code ? 'code client ' + c.code : ''].filter(Boolean).join(' · ')) + '</small><small id="pa-liv">' + livDite(b.liv) + '</small></div>' + b.lignes.map(function (l, i) {
      var x = t.lignes[i], r = remiseDite(l) || (promo(l).length ? 'Promo' : ''), q = modif ? 'button' : 'div';
      return '<' + q + ' class="pa-l"' + (modif ? ' data-a="ligne" data-v="' + e(l.ref) + '"' : '') + '><span><b>' + e(l.nom) + '</b><small>Code ' + e(l.ref) + (Vt.ean(cle(l.ref)) ? ' · ' + Vt.ean(cle(l.ref)) : '') + (l.coul ? ' · ' + e(l.coul) : '') + '</small><small>' + (promo(l).length ? '<b class="promo">' + promo(l)[0] + '</b> ' + promo(l)[1] : l.pu ? montant(l.pu) : '<em class="faux">prix à saisir</em>') + ' · ' + qteDite(l, x.grat) + '</small>' + (l.box ? '<b class="box">LIVRER EN BOX</b>' : '') + '</span>' +
        '<span class="pa-p"><b>' + montant(x.net) + '</b>' + (r ? '<small><s>' + montant(x.brut) + '</s></small><small>' + r + '</small>' : '') + '</span></' + q + '>';
    }).join('') +
    '<dl>' + colisage(b).map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + totaux(b).map(function (x, i, l) { var g = i === l.length - 1 ? ' class="fort"' : ''; return '<dt' + g + '>' + e(x[0]) + '</dt><dd' + g + '>' + x[1] + '</dd>'; }).join('') + '</dl>' + (b.rem && !modif ? '<p><b>Remarque</b><br>' + e(b.rem) + '</p>' : '') + '</div>';
}
function copier(texte) {
  var t = document.createElement('textarea'), ok = false;
  t.value = texte;
  t.setAttribute('readonly', '');
  t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  // Devant la page, une fenêtre ouverte garde le doigt et le clavier pour elle : le champ caché s'y met
  var ou = HOTE ? $('#apercu').parentNode : document.body;
  ou.appendChild(t);
  t.select();
  t.setSelectionRange(0, t.value.length);
  try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
  ou.removeChild(t);
  return ok;
}
// Ouvre la feuille de partage sur le message du bon. L'objet du mail est copié : Gmail ne laisse pas le remplir
function partagerMessage(b) {
  copier(objet(b));
  if (!navigator.share) { location.href = 'mailto:?subject=' + encodeURIComponent(objet(b)) + '&body=' + encodeURIComponent(texteMail(b)); return; }
  navigator.share({text: texteMail(b)}).catch(function (x) { if (!x || x.name !== 'AbortError') { toast('L\'iPad refuse le partage. Fermez Visites, rouvrez-la et réessayez.'); } });
}
function leBon(id) {
  var b = fiche(S.cid).bons.filter(function (x) { return x.id === id; })[0];
  return b && Object.assign({}, b, {c: fiche(S.cid).c});
}
// Le même bon, au centime et à la ligne près : rien à enregistrer
function pareil(a, b) {
  function dit(x) { return JSON.stringify([x.lignes.map(function (l) { return [String(l.ref), l.q, l.pu, l.tarif || 0, l.pct, l.offre || null, !!l.box]; }).sort(), calculer(x).apres, x.rem || '', x.liv || '']); }
  return dit(a) === dit(b);
}
function livDite(s) { return s ? 'Livraison souhaitée : <b>' + jourDit(s) + '</b>' : 'Pas de date de livraison'; }
function feuilleRelire() {
  var b = bonDe(S.cid), t = calculer(b), x = S.feuille, m = modifie(S.cid);
  if (!b.lignes.length) { retour(); return; }
  b.c = fiche(S.cid).c;
  b.le = m ? m.le : jour();
  if (m) { b.num = m.num; }
  if (x.mails === undefined) { x.mails = S.mails; }
  feuille(m ? 'Relire le bon modifié' : 'Relire le bon', offreLigne(S.cid) + papier(b, t, true) + '<p class="petit">Touchez un produit pour changer sa quantité, son prix ou son offre.</p><label for="liv">Livraison souhaitée</label><input id="liv" type="date"' + (m ? '' : ' min="' + jour() + '"') + ' value="' + e(b.liv) + '"><label for="rem">Remarque sur le bon (facultatif)</label><textarea id="rem" style="min-height:70px" placeholder="Livraison, horaires, référence du magasin">' + e(b.rem) + '</textarea>' +
    '<label for="mails">Destinataire (facultatif, gardé pour la prochaine fois)</label><input id="mails" type="email" multiple autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="commandes@exemple.fr" value="' + e(x.mails) + '" aria-describedby="err">' +
    '<p class="erreur" id="err" role="alert"></p><button class="bt fort large" data-a="commander" data-v="pdf">Enregistrer et voir le PDF</button><p class="petit">Le bon est enregistré, puis son PDF s\'affiche' + (PARTAGE ? ' : « Partager » le joint à un nouveau mail' : '') + '.</p>' +
    '<div class="duo"><button class="bt fin" data-a="fermer">' + (x.retour ? 'Retour' : 'Continuer la saisie') + '</button><button class="bt fin" data-a="commander" data-v="main">Enregistrer sans envoyer</button></div>', 'large');
}
function feuilleBon() {
  var b = leBon(S.feuille.id);
  if (!b) { retour(); return; }
  preparerPdf(b);
  feuille('Bon ' + e(b.num), '<p class="' + ({envoye: 'pos', echec: 'neg', doute: 'neg'}[b.etat] || 'att') + '" style="margin-bottom:12px">' + e(b.dit) + '</p>' +
    '<button class="bt fort large" id="ouvrir-pdf" data-a="apercu">Voir le PDF et ' + (HOTE && !PARTAGE ? 'l\'envoyer' : 'le partager') + '</button>' +
    (S.paq.modif ? '<button class="bt fin large" style="margin-top:10px" data-a="modifier" data-v="' + e(b.id) + '">Modifier ce bon</button>' : '') +
    (FICHIERS || HOTE ? '' : '<div class="duo"><button class="bt fin" id="message" data-a="message">Envoyer en texte avec Gmail</button><button class="bt fin" id="joindre" data-a="joindre">Joindre le PDF</button></div>') + papier(b, calculer(b)) +
    ({echec: 1, doute: 1}[b.etat] ? '<p class="petit">Dans l\'app Ventes, Visites clients : « Bons de commande » permet de le renvoyer.</p>' : '') +
    '<button class="bt fin large" style="margin-top:16px" data-a="fermer">Fermer</button>' +
    (S.paq.oter ? '<button class="plus efface" data-a="oterbon" data-v="' + e(b.id) + '">Supprimer ce bon</button>' : ''), 'large');
}
// Le bon tel qu'il s'imprimera, sur tout l'écran. « Partager » joint le PDF à un nouveau mail (demandé le 29/12/2026) dès qu'un appareil sait
// donner un fichier : iOS 15 et plus, Android. L'iPad mini s'arrête à iOS 12, qui ne donne que du texte : le passage par l'app « Raccourcis »
// a été essayé le 30/12/2026 et retiré, Gmail recevait 100 lignes de lettres et de chiffres. Voir feuilleJoindre
function ouvrirApercu(b) {
  var ou = $('#apercu'), d = pourPdf(b);
  ouvrirApercu.avant = [document.title, repere(actif())];
  ouvrirApercu.nom = objet(b);
  function tele(genre, dit) { return '<a class="' + genre + '" id="telecharger">' + dit + '</a>'; }
  ou.innerHTML = '<header><button class="bt fin" data-a="fin-apercu">‹ Retour</button><h1 id="ap-t" tabindex="-1">' + e(d.f.replace(/\.pdf$/, '')) + '</h1>' +
    (PARTAGE ? '<button class="bt fort" id="partager" data-a="partager" disabled>Partager</button>' : HOTE ? tele('bt fort', 'Télécharger') : '<button class="bt fort" data-a="imprimer">Imprimer</button>') + '</header>' +
    '<div class="ap-corps">' + (HOTE ? '<div class="ap-aide">' + (PARTAGE ? '<p>Choisissez Gmail : le PDF est joint.</p>' + tele('lien', 'Télécharger') : '<p>Téléchargez le PDF, puis glissez-le dans le message.</p><a class="lien" href="' + e(lienGmail(b)) + '" target="_blank" rel="noopener">Écrire avec Gmail</a>') + '</div>' :
      PARTAGE ? '' : '<div class="ap-aide"><p>Pour l\'envoyer avec Gmail, PDF joint :</p><button data-a="apercu-joindre">Comment faire</button></div>') +
    window.BonPdf.feuillets(d).map(function (x) { return '<div class="ap-page">' + x + '</div>'; }).join('') + '</div>';
  pdfPret();
  couche();
  // Le nom du document imprimé, donc celui du PDF
  if (!HOTE) { document.title = d.f.replace(/\.pdf$/, ''); }
  $('#app').setAttribute('aria-hidden', 'true');
  $('#feuille').setAttribute('aria-hidden', 'true');
  $('#apercu h1').focus();
}
function fermerApercu() {
  var a = ouvrirApercu.avant;
  $('#apercu').innerHTML = '';
  couche();
  $('#feuille').removeAttribute('aria-hidden');
  if (!S.feuille) { $('#app').removeAttribute('aria-hidden'); }
  if (a) { if (!HOTE) { document.title = a[0]; } if (a[1]) { revenir(a[1], S.feuille ? '#feuille' : undefined); } }
  ouvrirApercu.avant = null;
}
// Comment joindre le PDF depuis l'iPad mini. Le plus court passe par le téléphone : le bon y est dans l'app Ventes, « Commande client », dès la
// synchronisation, et le téléphone sait donner un fichier. Sur l'iPad, seul Safari a un bouton Partager qui joint un vrai fichier, et rien ne
// l'ouvre d'ici : son adresse est copiée, il reste à la coller
function feuilleJoindre() {
  var b = leBon(S.feuille.id), x = S.feuille;
  if (!b) { fermer(); return; }
  feuille('Joindre le PDF', '<h3>Avec votre téléphone, le plus court</h3><ol class="etapes"><li>Ouvrez l\'app Ventes, menu <b>Commande client</b>, et touchez ce bon. Il y est dès que l\'iPad a eu du réseau.</li><li>Touchez <b>Voir le PDF et le partager</b>, puis <b>Partager</b> et <b>Gmail</b> : le PDF est joint.</li></ol>' +
    '<h3>Sur cet iPad, avec Safari</h3><p class="petit">Pas avec Chrome : sur cet iPad, il ne sait pas joindre le PDF.</p><ol class="etapes"><li>' + (x.copie ? '<b class="pos">L\'adresse du PDF est copiée.</b> Ouvrez' : 'Copiez l\'adresse avec le bouton ci-dessous, puis ouvrez') + ' <b>Safari</b>.</li><li>Gardez le doigt sur la barre d\'adresse, puis touchez <b>Coller et ouvrir</b>.</li><li>Touchez <b>Ouvrir le PDF</b>, puis <b>Partager</b> (le carré avec une flèche, en haut à droite) et <b>Gmail</b>. Pour l\'objet, collez : il est copié à son tour.</li></ol>' +
    (x.copie === false ? '<p class="att">L\'iPad n\'a pas voulu copier : touchez l\'adresse, puis « Tout sélectionner » et « Copier ».</p><textarea rows="3" readonly aria-label="Adresse du PDF">' + e(new URL(lienPdf(b), location.href).href) + '</textarea>' : '') +
    '<div class="duo"><button class="bt fin" data-a="copier-pdf">' + (x.copie ? 'Copier encore' : 'Copier l\'adresse') + '</button><button class="bt fort" data-a="fermer">Retour au bon</button></div>');
}
// Une ligne de la commande : chaque changement est gardé tout de suite
var PCTS = [0, 5, 10, 15, 20], OFFRES = ['', '5+1', '4+2', '10+1'];
function feuilleLigne() {
  var x = S.feuille, l = ligneDe(S.cid, x.ref, true), n = colis(x.ref), v = cuvee(x.ref), la = tarifDe(S.cid, x.ref), an = prix(parId[S.cid], x.ref), libre = !la || l.tarif !== la, o = l.offre ? l.offre.join('+') : '', un = n === 1 ? 'l\'unité' : 'la bouteille';
  if (x.autre === undefined) { x.autre = OFFRES.indexOf(o) < 0; }
  function pas(id, val, t) {
    return '<div class="pas grand"><button data-a="bouger" data-v="' + id + '-" aria-label="Moins, ' + t + '">−</button><input id="' + id + '" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="' + t + '" value="' + val + '"><button data-a="bouger" data-v="' + id + '+" aria-label="Plus, ' + t + '">+</button><span>' + t + '</span></div>';
  }
  function prixHt(id, t, val, aide) {
    return '<div><label for="' + id + '">' + t + '</label><input id="' + id + '" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" value="' + (val ? nombre(val / 100, 2) : '') + '" aria-describedby="' + id + 'd"><p class="petit" id="' + id + 'd">' + aide + '</p></div>';
  }
  feuille(nom(x.ref), '<p class="petit" style="margin-top:0">' + e(['code ' + x.ref, v[4], v[3]].filter(Boolean).join(' · ')) + '</p>' + (v[8] ? '<p class="neg">' + e(v[8]) + '</p>' : '') + tourneDit(x.ref) +
    '<h3>Quantité livrée, gratuites comprises</h3>' + (n === 1 ? pas('l-c', l.q, estBib(x.ref) ? 'BIB' : 'unités') : '<div class="cote">' + pas('l-c', Math.floor(l.q / n), 'cartons de ' + n) + pas('l-b', l.q % n, 'bouteilles en plus') + '</div>') +
    '<div class="cote">' + (libre ? prixHt('l-p', 'Prix HT ' + un, l.tarif, la ? 'Son tarif : ' + montant(la) : '<span class="att">Pas dans son tarif' + (an && an.plus ? ' ' + S.hui.slice(0, 4) + ' ; en ' + (+S.hui.slice(0, 4) + 1) + ' : ' + euros(an.plus, 2) : v[9] ? ', souvent vendu ' + euros(v[9], 2) : '') + '</span>') : '') +
    prixHt('l-m', 'Prix promo HT ' + un, l.pu !== l.tarif ? l.pu : 0, libre ? 'Vide s\'il n\'y a pas de promo.' : 'Son tarif : ' + montant(la) + '. Laissez vide s\'il n\'y a pas de promo.') + (libre ? '</div><div class="cote">' : '') +
    '<div><label for="l-r">Remise en %</label><input id="l-r" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="' + (l.pct ? nombre(l.pct / 10, l.pct % 10 ? 1 : 0) : '') + '"></div></div>' +
    '<div class="puces serre">' + PCTS.map(function (k) { return choix('pct', k, k ? k + ' %' : 'Sans remise', l.pct === k * 10); }).join('') + '</div>' +
    '<h3>Ou une gratuité, à la place de la remise ou du prix promo</h3><div class="puces serre">' + OFFRES.map(function (k) { return choix('offre', k, k || 'Aucune', !x.autre && k === o); }).join('') + choix('offre', 'autre', 'Autre', x.autre) + '</div>' +
    (x.autre ? '<div class="cote"><div><label for="l-x">Payées</label><input id="l-x" type="text" inputmode="numeric" autocomplete="off" value="' + (l.offre ? l.offre[0] : '') + '"></div><div><label for="l-y">Offertes</label><input id="l-y" type="text" inputmode="numeric" autocomplete="off" value="' + (l.offre ? l.offre[1] : '') + '"></div></div>' : '') +
    '<div class="bilan" id="l-dit" role="status">' + ligneDite(l) + '</div><button class="plus" data-a="partout"' + (l.pct || l.offre ? '' : ' hidden') + '>Mettre cette remise sur toute la commande</button>' +
    '<button class="coche" data-a="box" role="checkbox" aria-checked="' + !!l.box + '"><i></i><span><b>À livrer en BOX</b><small>Écrit en gras sur le bon, pour la préparation</small></span></button>' +
    '<div class="duo"><button class="bt fin neg" data-a="oter">Retirer du bon</button><button class="bt fort" data-a="fermer">Terminé</button></div>');
}
// L'offre de toute la commande : posée sur chaque produit, qui garde ensuite sa propre remise si on la change
function feuilleOffres() {
  var x = S.feuille, l = lignesDe(S.cid), un = l[0], pct, o;
  if (!un) { retour(); return; }
  un = l.filter(function (y) { return !promo(y).length; })[0] || un;
  pct = l.every(function (y) { return promo(y).length || y.pct === un.pct; }) ? un.pct : null;
  o = l.every(function (y) { return promo(y).length || String(y.offre || '') === String(un.offre || ''); }) ? (un.offre ? un.offre.join('+') : '') : null;
  if (x.autre === undefined) { x.autre = o !== null && OFFRES.indexOf(o) < 0; }
  feuille('Offre sur la commande', '<p class="petit" style="margin-top:0">Pour ' + (l.length > 1 ? 'les ' + l.length + ' produits' : 'le produit') + ' du bon et ceux que vous ajouterez. Pour un seul produit, touchez-le dans la commande.' + (l.some(function (y) { return promo(y).length; }) ? ' Un prix promo reste comme il est.' : '') + '</p>' +
    '<h3>Remise</h3><div class="puces serre">' + PCTS.map(function (k) { return choix('t-pct', k, k ? k + ' %' : 'Sans remise', pct === k * 10); }).join('') + '</div>' +
    '<label for="t-r">Autre remise en %</label><input id="t-r" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="' + (pct && PCTS.indexOf(pct / 10) < 0 ? nombre(pct / 10, pct % 10 ? 1 : 0) : '') + '">' +
    '<h3>Ou une gratuité, à la place de la remise</h3><div class="puces serre">' + OFFRES.map(function (k) { return choix('t-offre', k, k || 'Aucune', !x.autre && k === o); }).join('') + choix('t-offre', 'autre', 'Autre', x.autre) + '</div>' +
    (x.autre ? '<div class="cote"><div><label for="t-x">Payées</label><input id="t-x" type="text" inputmode="numeric" autocomplete="off" value="' + (o ? un.offre[0] : '') + '"></div><div><label for="t-y">Offertes</label><input id="t-y" type="text" inputmode="numeric" autocomplete="off" value="' + (o ? un.offre[1] : '') + '"></div></div>' : '') +
    '<div class="bilan" id="t-dit" role="status">' + offresDites() + '</div><div class="duo"><button class="bt fin neg" data-a="t-oter">Retirer l\'offre</button><button class="bt fort" data-a="fermer">Terminé</button></div>');
}
function offresDites() {
  var b = bonDe(S.cid), t = calculer(b), g = 0, petits = [], sans = b.lignes.filter(function (l) { return !promo(l).length; }), varie = sans.some(function (l) { return remiseDite(l) !== remiseDite(sans[0]); });
  b.lignes.forEach(function (l, i) { g += t.lignes[i].grat; if (l.offre && !t.lignes[i].grat) { petits.push(l.nom); } });
  return '<b>' + montant(t.apres) + ' HT</b>' + (t.apres !== t.avant ? ' au lieu de ' + montant(t.avant) : '') + (g ? '<br>dont ' + pl(g, 'gratuite', 'gratuites') : '') +
    (varie ? '<br>L\'offre change selon les produits : un choix ici la remplace partout.' : '') +
    (petits.length ? '<br><span class="att">Quantité trop petite pour une gratuité : ' + e(petits.join(', ')) + '.</span>' : '');
}
// Une remise en %, une gratuité ou un prix promo, un seul à la fois (28 et 29/12/2026) : poser l'un retire les autres. n : « pct »,
// « offre » ou « promo » (v en centimes, 0 : retour au tarif)
function unSeul(l, n, v) {
  if (n === 'promo') { l.pu = v || l.tarif; if (promo(l).length) { l.pct = 0; l.offre = null; } return; }
  l[n] = v;
  if (v && promo(l).length) { l.pu = l.tarif; }
  if (v && n === 'pct') { l.offre = null; }
  if (v && n === 'offre') { l.pct = 0; }
}
// Pendant la frappe, la fenêtre n'est pas refaite : les boutons et les champs suivent ici, sauf ceux où il tape. id : le champ touché
function montrerSeul(id, l) {
  function pose(a, v) { tous('#feuille [data-a="' + p + a + '"]').forEach(function (b) { var ici = b.getAttribute('data-v') === String(v); b.className = ici ? 'on' : ''; b.setAttribute('aria-pressed', ici); }); }
  var c = id.slice(0, 2), p = c === 't-' ? c : '';
  pose('pct', l.pct / 10);
  if ((id === 'l-m' || id === 'l-p') && promo(l).length) {
    pose('offre', '');
    ['l-r', 'l-x', 'l-y'].forEach(function (i) { if ($('#' + i)) { $('#' + i).value = ''; } });
    return;
  }
  if (id !== 'l-m' && c === 'l-' && l.pu === l.tarif) { $('#l-m').value = ''; }
  if (l.offre) { $('#' + c + 'r').value = ''; } else if (l.pct && id === c + 'r') {
    pose('offre', '');
    if ($('#' + c + 'x')) { $('#' + c + 'x').value = ''; $('#' + c + 'y').value = ''; }
  }
}
function poserPartout(n, v) {
  var d = brouillonDe(S.cid);
  d.tout = d.tout || {pct: 0, offre: null};
  unSeul(d.tout, n, v);
  lignesDe(S.cid).forEach(function (l) { if (!promo(l).length) { unSeul(l, n, v); } });
  garderReste();
}
function lireOffres(id, v) {
  var y = lu(v), a;
  if (id === 't-r') { poserPartout('pct', y > 0 && y <= 100 ? Math.round(y * 10) : 0); }
  else { a = [parseInt(val('t-x'), 10) || 0, parseInt(val('t-y'), 10) || 0]; poserPartout('offre', a[0] > 0 && a[1] > 0 && a[0] < 100 && a[1] < 100 ? a : null); }
  montrerSeul(id, brouillonDe(S.cid).tout);
  $('#t-dit').innerHTML = offresDites();
}
// Dans la fenêtre d'un produit : ce qu'il vend ici, et par quoi le remplacer
function tourneDit(ref) {
  var f = fiche(S.cid), x = f.rayon.filter(function (r) { return cle(r.ref) === cle(ref); })[0], m = f.c.rot[cle(ref)], k = conseil(f, x);
  var s = [rotationDite(m, (estBib(ref) ? ' BIB' : ' bt') + ' par mois ici'), surUnAn(f.c, ref) ? nombre(surUnAn(f.c, ref)) + ' en 12 mois' : '', avisDit(f.c, ref)].filter(Boolean).join(' · ');
  return (s ? '<p>' + s + '</p>' : '') + (!k ? '' : k.l.length ? '<h3>' + k.t + '</h3>' + k.l.map(function (r) {
    var w = cuvee(r);
    return '<div class="ct"><div><b>' + nom(r) + '</b><small>' + e([w[4], w[3], compare(f.c, r, ref)].filter(Boolean).join(' · ')) + '</small></div><button class="bt fin" data-a="plutot" data-v="' + e(r) + '" aria-label="Commander ' + e(w[0]) + ' à la place">Commander à la place</button></div>';
  }).join('') : '<p class="petit' + (k.rien ? ' att' : '') + '">' + conseilDit(k) + '</p>');
}
function ligneDite(l) {
  var n = colis(l.ref), g = gratuites(l.q, n, l.offre), t = calculer({lignes: [{q: l.q, pu: l.pu, tarif: S.paq.promo ? l.tarif : 0, pct: l.pct, offre: l.offre, colis: n}], pieds: []});
  if (!l.q) { return 'Choisissez une quantité.'; }
  if (!l.pu) { return '<span class="att">Saisissez le prix HT.</span>'; }
  return '<b>' + montant(t.apres) + ' HT</b>' + (t.apres !== t.avant ? ' au lieu de ' + montant(t.avant) : '') + (g ? '<br>' + pl(l.q, 'livrée', 'livrées') + ' : ' + pl(l.q - g, 'payée', 'payées') + ' et ' + pl(g, 'gratuite', 'gratuites') : '') +
    (promo(l).length ? '<br>' + promo(l).join(' ') : !l.tarif ? '<br><span class="att">Remplissez aussi « Prix HT » : le bon dira « au lieu de ».</span>' : l.pu > l.tarif ? '<br><span class="att">Plus haut que son tarif : le bon n\'en parlera pas comme d\'une promo.</span>' : '') +
    (l.offre && !g ? '<br><span class="att">Quantité trop petite pour une gratuité ' + l.offre.join('+') + '.</span>' : '');
}
// Un champ de la ligne vient de changer
function lireLigne(id, v) {
  var x = S.feuille, l = ligneDe(S.cid, x.ref, true), n = colis(x.ref), y = lu(v), a;
  if (id === 'l-c' || id === 'l-b') { l.q = Math.min(99999, (parseInt(val('l-c'), 10) || 0) * n + (n > 1 ? parseInt(val('l-b'), 10) || 0 : 0)); }
  if (id === 'l-p' || id === 'l-m') {
    a = [lu(($('#l-p') || {}).value || ''), lu($('#l-m').value)].map(function (k) { return k > 0 && k < 100000 ? Math.round(k * 100) : 0; });
    if ($('#l-p')) { l.tarif = a[0]; }
    unSeul(l, 'promo', a[1]);
  }
  if (id === 'l-r') { unSeul(l, 'pct', y > 0 && y <= 100 ? Math.round(y * 10) : 0); }
  if (id === 'l-x' || id === 'l-y') { a = [parseInt(val('l-x'), 10) || 0, parseInt(val('l-y'), 10) || 0]; unSeul(l, 'offre', a[0] > 0 && a[1] > 0 && a[0] < 100 && a[1] < 100 ? a : null); }
  if (/^l-[rxypm]$/.test(id)) { montrerSeul(id, l); }
  $('#l-dit').innerHTML = ligneDite(l);
  $('[data-a="partout"]').hidden = !(l.pct || l.offre);
  garderReste();
}
// 1 carton et 8 bouteilles deviennent 2 cartons et 2 bouteilles
function accorder() {
  var l = ligneDe(S.cid, S.feuille.ref, true), n = colis(l.ref);
  $('#l-c').value = Math.floor(l.q / n);
  if (n > 1) { $('#l-b').value = l.q % n; }
}
function feuilleJours() {
  var x = S.feuille, c = parId[S.cid], la = duJour(hui()), ici = la.l.concat(la.plus).indexOf(c) >= 0;
  feuille('Jour de visite', '<p>' + e(c.nom) + ' apparaîtra tout seul dans la liste de ces jours-là.</p><div class="puces">' + [1, 2, 3, 4, 5, 6].map(function (j) { return choix('unjour', j, JOURS[j], x.jours.indexOf(j) >= 0); }).join('') + '</div>' +
    (ici && !ajoute(c.id) ? '' : '<button class="plus" data-a="tour">' + (ajoute(c.id) ? 'Retirer de la liste d\'aujourd\'hui' : 'L\'ajouter seulement à la liste d\'aujourd\'hui') + '</button>') +
    '<div class="duo"><button class="bt fin" data-a="fermer">Fermer</button><button class="bt fort" data-a="poserjours">Enregistrer</button></div>');
}
function feuillePromos() { feuille('À anticiper, ' + dateDe(jourVu()).toLowerCase(), '<p class="petit" style="margin-top:0">Promotions faites l\'an dernier, dont la date anniversaire tombe dans moins de 2 semaines.</p>' + promosHtml()); }
var FEUILLES = {ajout: feuilleAjout, fin: feuilleFin, relire: feuilleRelire, ligne: feuilleLigne, offres: feuilleOffres, bon: feuilleBon, joindre: feuilleJoindre, cuvee: feuilleCuvee, jours: feuilleJours, promos: feuillePromos, envois: feuilleEnvois, note: feuilleNote};
Object.assign(FEUILLES, Vt.feuilles);
// Une fenêtre ouverte depuis une autre y ramène en se fermant
function ouvre(x) { if (S.feuille) { x.retour = S.feuille; } S.feuille = x; FEUILLES[x.type](); }
function retour() {
  var x = S.feuille, r = x && x.retour;
  if (x && x.type === 'ligne') { garderCmd(S.cid); }
  if (r) { S.feuille = r; FEUILLES[r.type](); rendre(); } else { fermer(); rendre(); }
}
function toast(t, id) {
  var b = $('#toast');
  clearTimeout(toast.m);
  if (HOTE && S.ops.some(function (o) { return o.id === id && o.parti; })) { id = ''; }      // déjà enregistré : le bon se modifie ou se supprime
  b.innerHTML = '<span>' + e(t) + '</span>' + (id ? '<button data-a="annuler" data-v="' + id + '">Annuler</button>' : '');
  b.className = 'on';
  toast.m = setTimeout(function () { if (!b.contains(actif())) { b.className = ''; } }, id ? 7000 : 4000);
}
function val(id) { var x = $('#' + id); return x ? x.value.trim() : ''; }

// ── Gestes ──
function changerEtat(ref, etat, par) {
  var avant = S.ops.filter(function (o) { return !o.parti && !o.refus && o.k === 'etat' && o.c === S.cid && cle(o.ref) === cle(ref); })[0];
  var o = saisir(S.cid, 'etat', {ref: ref, etat: etat, par: par || ''});
  if (avant) { delete avant.prec; o.prec = avant; }
  garderOps();
  toast(cuvee(ref)[0] + ' : ' + (par ? 'à changer par ' + cuvee(par)[0] : ETATS[etat]), o.id);
}
var ACTIONS = {
  vue: function (v) { S.vue = v; S.q = ''; rendre(); $('#liste').scrollTop = 0; },
  jour: function (v) { S.j = +v === hui() ? 0 : +v; rendre(); $('#liste').scrollTop = 0; },
  sansjour: function (v) { S.sansjour = !!v; rendre(); },
  prio: function () { S.prio = !S.prio; rendre(); },
  promos: function () { S.feuille = {type: 'promos'}; feuillePromos(); },
  mode: function (v) {
    var la = S.mode !== v || !etroit.matches, x;   // debout, toucher « Visites » depuis une fiche ramène à la liste
    if (S.mode !== v) { S.q = ''; }
    quitter();
    S.mode = v;
    x = S.laisse[v];
    S.onglet = v === 'commande' ? 'commande' : 'essentiel';
    // « Commande client » ne revient chez un client que si sa commande est commencée : sinon, on vient en choisir un autre
    if (la && x && x[0] && (v !== 'commande' || lignesDe(x[0]).length)) { Object.assign(S, {cid: x[0], onglet: x[1]}); }
    rendre('haut');
  },
  menu: function () { S.menu = !S.menu; rendre(); },
  maj: function () { location.reload(); },
  montrer: function () { if (S.menu) { S.menu = false; rendre(); } ouvrirCatalogue(); },
  client: function (v) {
    if (S.feuille) { venuDe = null; fermer(); }
    if (!parId[v]) { toast('Ce client n\'a pas de fiche sur l\'iPad.'); return; }
    if (S.mode === 'ventes') { empiler(); } else { Vt.V.pile = []; }
    Object.assign(S, {cid: +v, onglet: S.mode === 'commande' ? 'commande' : 'essentiel', qt: '', coul: '', ray: '', f: '', pli: '', tout: false, ranger: false});
    rendre('haut');
  },
  safiche: function () { S.laisse.visites = [S.cid, 'essentiel']; quitter(); Object.assign(S, {mode: 'visites', cid: S.laisse.visites[0], onglet: 'essentiel', q: ''}); rendre('haut'); },
  lebon: function (v) {
    var x = derniersBons(15).filter(function (y) { return y[1].id === v; })[0];
    if (!x) { return; }
    Object.assign(S, {cid: x[0].id, onglet: 'histo'});
    rendre('haut');
    ACTIONS.bon(v);
  },
  retour: function () {
    if (Vt.V.pile.length) { depiler(); return; }
    Vt.V.k = '';
    S.cid = null;
    S.ranger = false;
    rendre();
  },
  onglet: function (v) { S.onglet = v; S.ranger = false; rendre('haut'); },
  tout: function () { S.tout = !S.tout; rendre(); },
  plier: function (v) { S.pli = S.pli === v ? '' : v; rendre(); },
  ray: function (v) { S.ray = v; rendre(); },
  filtre: function (v) { S.f = v; rendre(); },
  jours: function () { S.feuille = {type: 'jours', jours: fiche(S.cid).jours.slice()}; feuilleJours(); },
  unjour: function (v, b) {
    var l = S.feuille.jours, i = l.indexOf(+v);
    if (i < 0) { l.push(+v); l.sort(); } else { l.splice(i, 1); }
    b.className = i < 0 ? 'on' : '';
    b.setAttribute('aria-pressed', i < 0);
  },
  poserjours: function () {
    var l = S.feuille.jours;
    if (l.join() !== fiche(S.cid).jours.join()) { saisir(S.cid, 'jours', {jours: l}); toast(l.length ? 'Visite : ' + enMots(l) + '.' : 'Plus de jour de visite.'); }
    fermer();
    rendre();
  },
  tour: function () {
    var la = ajoute(S.cid);
    S.tour = S.tour.filter(function (x) { return x.id !== S.cid && parId[x.id] && ajoute(x.id); });
    if (!la) { S.tour.push({id: S.cid, le: jour()}); }
    garderReste();
    fermer();
    rendre();
    toast(la ? 'Retiré de la liste d\'aujourd\'hui.' : 'Ajouté à la liste d\'aujourd\'hui.');
  },
  // Changer l'ordre du rayon
  ranger: function () { S.ranger = !S.ranger; rendre(); },
  monter: function (v) { pasDe(v, -1); },
  descendre: function (v) { pasDe(v, 1); },
  // Commande
  chercher: function () { S.feuille = {type: 'ajout', pour: 'commande'}; feuilleAjout(); },
  ligne: function (v) {
    var l = ligneDe(S.cid, v, true);
    if (S.feuille && S.feuille.pour && !l.q) { l.q = colis(v); garderReste(); }
    ouvre({type: 'ligne', ref: v});
  },
  plus: function (v) {
    var l = ligneDe(S.cid, v, true);
    l.q += colis(v);
    garderCmd(S.cid);
    rendre();
    if (!l.pu) { ouvre({type: 'ligne', ref: v}); $('#l-p').focus(); }
  },
  moins: function (v) { var l = ligneDe(S.cid, v, true); l.q = Math.max(0, l.q - colis(v)); garderCmd(S.cid); rendre(); },
  bouger: function (v) {
    var i = $('#' + v.slice(0, 3));
    i.value = Math.max(0, (parseInt(i.value, 10) || 0) + (v.slice(3) === '+' ? 1 : -1));
    lireLigne(i.id, i.value);
    accorder();
  },
  box: function (v, b) { var l = ligneDe(S.cid, S.feuille.ref, true); l.box = !l.box; b.setAttribute('aria-checked', l.box); garderReste(); },
  pct: function (v) { var l = ligneDe(S.cid, S.feuille.ref, true); unSeul(l, 'pct', v * 10); S.feuille.autre = S.feuille.autre && !l.pct; garderReste(); feuilleLigne(); },
  offre: function (v) {
    S.feuille.autre = v === 'autre';
    if (v !== 'autre') { unSeul(ligneDe(S.cid, S.feuille.ref, true), 'offre', v ? v.split('+').map(Number) : null); }
    garderReste();
    feuilleLigne();
  },
  offres: function () { ouvre({type: 'offres'}); },
  't-pct': function (v) { poserPartout('pct', v * 10); S.feuille.autre = S.feuille.autre && !+v; feuilleOffres(); },
  't-offre': function (v) {
    S.feuille.autre = v === 'autre';
    if (v !== 'autre') { poserPartout('offre', v ? v.split('+').map(Number) : null); }
    feuilleOffres();
  },
  't-oter': function () { poserPartout('pct', 0); poserPartout('offre', null); delete brouillonDe(S.cid).tout; garderReste(); retour(); },
  partout: function () {
    var l = ligneDe(S.cid, S.feuille.ref, true), t = lignesDe(S.cid);
    poserPartout('pct', l.pct);
    poserPartout('offre', l.offre);
    t = t.filter(function (y) { return !promo(y).length; });
    toast(remiseDite(l) + ' sur ' + pl(t.length, 'produit', 'produits') + '.');
  },
  // Même quantité, de l'autre cuvée ; le rayon ne change pas, il se règle dans « Rayon »
  plutot: function (v) {
    var a = ligneDe(S.cid, S.feuille.ref, true), b = ligneDe(S.cid, v, true);
    if (!b.q) { b.q = a.q || colis(v); }
    a.q = 0;
    S.feuille = {type: 'ligne', ref: v, retour: S.feuille.retour};
    garderReste();
    feuilleLigne();
    $('#feuille .defile').scrollTop = 0;
    $('#titre').focus();
  },
  oter: function () { ligneDe(S.cid, S.feuille.ref, true).q = 0; retour(); },
  pied: function () { var d = brouillonDe(S.cid); d.pied = !d.pied; S.cmd[S.cid] = d; garderReste(); rendre(); },
  relire: function () { ouvre({type: 'relire'}); },
  // Sa ligne est ouverte sur « Supprimer » : la toucher la referme
  bon: function (v) { if (tire) { fermerLigne(); return; } S.feuille = {type: 'bon', id: v}; feuilleBon(); },
  message: function () { partagerMessage(leBon(S.feuille.id)); },
  apercu: function () { ouvrirApercu(leBon(S.feuille.id)); },
  'fin-apercu': fermerApercu,
  imprimer: function () { copier(ouvrirApercu.nom); window.print(); },
  'apercu-joindre': function () { fermerApercu(); ACTIONS.joindre(); },
  joindre: function () { ouvre({type: 'joindre', id: S.feuille.id}); },
  'copier-pdf': function () {
    S.feuille.copie = copier(new URL(lienPdf(leBon(S.feuille.id)), location.href).href);
    feuilleJoindre();
    if (S.feuille.copie) { toast('Adresse copiée.'); }
  },
  // Le bon part de l'historique ; l'app Ventes le met de côté à la prochaine synchronisation. « Annuler » le remet
  oterbon: function (v) {
    var b = leBon(v), o;
    if (!b) { return; }
    tire = null;
    if ((modifie(S.cid) || {}).id === v) { delete S.cmd[S.cid]; garderReste(); }
    o = saisir(S.cid, 'oterbon', {bon: b.id, num: b.num, apres: b.apres});
    if (S.feuille) { fermer(); }
    rendre();
    toast('Bon ' + b.num + ' supprimé.', o.id);
  },
  // Un bon validé revient dans le panier tel qu'il est ; une fois relu, il remplace l'ancien sous le même numéro (demandé le 29/12/2026)
  modifier: function (v) {
    var b = leBon(v), m = modifie(S.cid);
    if (!b) { return; }
    if (!m || m.id !== v) {
      if (m || lignesDe(S.cid).length) { toast(m ? 'Vous modifiez déjà le bon ' + m.num + ' : enregistrez-le ou annulez d\'abord.' : 'Une commande est déjà en cours chez ce client : enregistrez-la ou videz-la d\'abord.'); return; }
      remettre({c: S.cid, bon: b.id, num: b.num, le: b.le, rep: b.rep, lignes: b.lignes, pieds: b.pieds, rem: b.rem, liv: b.liv});
    }
    garderReste();
    S.onglet = 'commande';
    fermer();
    rendre('haut');
  },
  laisser: function () {
    var m = modifie(S.cid);
    delete S.cmd[S.cid];
    garderReste();
    rendre('haut');
    if (m) { toast('Modification annulée : le bon ' + m.num + ' n\'a pas changé.'); }
  },
  partager: function () {
    if (!pret || !pret.quoi) { return; }
    copier(ouvrirApercu.nom);
    navigator.share(pret.quoi).catch(function (x) {
      if (!x || x.name !== 'AbortError') { toast(HOTE ? 'Partage refusé : touchez « Télécharger ».' : 'Partage refusé : touchez « Retour », puis « Partager » à nouveau.'); }
    });
  },
  // v : « pdf », le bon s'affiche, prêt à partir ; « main », il est seulement enregistré. Le commercial l'envoie lui-même
  commander: function (v) {
    var fin = S.feuille.retour, b = bonDe(S.cid), t = calculer(b), m = val('mails').split(/[,;\s]+/).filter(Boolean), o, d = vu(parId[S.cid]) || (S.visite && S.visite.c === S.cid), z = modifie(S.cid), champs;
    var sansPrix = b.lignes.filter(function (l) { return !l.pu; }), deux = b.lignes.filter(function (l) { return (l.pct || l.tarif) && l.offre; });
    var faux = m.filter(function (a) { return !/^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s.,;<>"]{2,}$/.test(a) || !/^[!-~]+$/.test(a); });
    function noms(l) { return l.map(function (x) { return x.nom; }).join(', ') + '.'; }
    var x = sansPrix.length ? 'Il manque le prix de : ' + noms(sansPrix) : deux.length ? 'Une remise ou une gratuité, pas les deux. À choisir pour : ' + noms(deux) : faux.length ? 'Adresse mail non valide : ' + faux[0] : '';
    if (x) { $('#err').textContent = x; if (faux.length && !sansPrix.length && !deux.length) { $('#mails').focus(); } return; }
    S.mails = m.join(', ');
    champs = {lignes: b.lignes, pieds: b.pieds, rem: b.rem, rep: b.rep, liv: b.liv, mails: [], avant: t.avant, apres: t.apres};
    if (z) {
      if (pareil(b, leBon(z.id))) { o = null; } else { o = saisir(S.cid, 'modifbon', Object.assign({bon: z.id, num: z.num, le: z.le}, champs)); }
    } else { o = saisir(S.cid, 'commande', champs); }
    delete S.cmd[S.cid];
    garderReste();
    rendre();
    S.feuille = {type: 'bon', id: z ? z.id : o.id, retour: fin && fin.type === 'fin' ? fin : null};
    feuilleBon();
    if (!o) { toast('Rien n\'a changé sur le bon ' + z.num + '.'); } else { toast(z ? 'Bon ' + z.num + ' modifié.' : 'Bon ' + numBon(o) + ' enregistré' + (d ? '.' : ', visite notée.'), o.id); }
    if (v === 'pdf') { ouvrirApercu(leBon(z ? z.id : o.id)); }
  },
  // Un bon refusé par l'app Ventes revient tel quel dans le panier
  reprendre: function (v) {
    var o = S.ops.filter(function (x) { return x.id === v && x.refus; })[0];
    if (!o) { return; }
    if (!parId[o.c]) { toast('Ce client n\'est plus dans l\'app Ventes.'); return; }
    if (lignesDe(o.c).length || modifie(o.c)) { toast('Une commande est déjà en cours chez ce client : envoyez-la ou videz-la d\'abord.'); return; }
    remettre(o);
    S.ops = S.ops.filter(function (x) { return x.id !== v; });
    garderOps();
    garderReste();
    S.cid = o.c;
    S.onglet = 'commande';
    fermer();
    rendre('haut');
  },
  reps: function () {
    var r = {};
    S.paq.clients.forEach(function (c) { if (c.rep) { r[c.rep] = (r[c.rep] || 0) + 1; } });
    feuille('Montrer les clients de', '<div class="puces">' + [choix('rep', '', 'Toute l\'équipe', !S.rep)].concat(Object.keys(r).sort().map(function (x) { return choix('rep', x, x + ' · ' + r[x], S.rep === x); })).join('') + '</div>');
  },
  rep: function (v) { S.rep = v; garderReste(); fermer(); rendre(); },
  debut: function () {
    if (S.visite && parId[S.visite.c]) { toast('Une visite est déjà en cours chez ' + parId[S.visite.c].nom + '.'); S.cid = S.visite.c; rendre(); return; }
    S.visite = {c: S.cid, t: heure(), u: instant(), faits: []};
    S.onglet = 'essentiel';
    garderReste();
    rendre('haut');
  },
  fin: function () { S.feuille = {type: 'fin'}; feuilleFin(); },
  cloturer: function () {
    saisir(S.cid, 'visite', {debut: S.visite.t, txt: [val('txt'), resume()].filter(Boolean).join('\n\n'), suivi: val('suivi')});
    S.visite = null;
    delete S.brouillon[S.cid];
    garderReste();
    fermer();
    rendre();
    toast('Visite enregistrée.' + (modifie(S.cid) ? ' La modification du bon reste à enregistrer.' : lignesDe(S.cid).length ? ' La commande reste à envoyer.' : ''));
  },
  abandon: function () { S.visite = null; garderReste(); fermer(); rendre(); toast(vu(parId[S.cid]) ? 'Compte rendu non gardé. La commande du jour compte comme une visite.' : 'Visite non gardée.'); },
  cuvee: function (v) { S.feuille = {type: 'cuvee', ref: v, toutes: false}; feuilleCuvee(); },
  toutes: function () { S.feuille.toutes = !S.feuille.toutes; feuilleCuvee(); },
  etat: function (v) {
    var x = fiche(S.cid).rayon.filter(function (r) { return r.ref === v; })[0], n = x.auto && x.etat === 'ok' ? 'ok' : SUIVANT[x.etat];
    changerEtat(v, n, n === 'chg' ? (remplacantes(fiche(S.cid), x) || [])[0] : '');
    rendre();
  },
  mettre: function (v) {
    var x = fiche(S.cid).rayon.filter(function (r) { return cle(r.ref) === cle(S.feuille.ref); })[0];
    changerEtat(x.ref, v, v === 'chg' ? x.par || (remplacantes(fiche(S.cid), x) || [])[0] : '');
    rendre();
    feuilleCuvee();
  },
  par: function (v) { changerEtat(S.feuille.ref, 'chg', v); rendre(); feuilleCuvee(); },
  echange: function (v) { var o = saisir(S.cid, 'echange', {ref: S.feuille.ref, par: v}); fermer(); rendre(); toast('Échange noté : ' + cuvee(v)[0], o.id); },
  retirer: function () { var o = saisir(S.cid, 'retrait', {ref: S.feuille.ref}); fermer(); rendre(); toast('Retirée : ' + cuvee(o.ref)[0], o.id); },
  ajouter: function () { S.feuille = {type: 'ajout'}; feuilleAjout(); },
  'copier-texte': function () {
    var f = fiche(S.cid), x = f.rayon.filter(function (r) { return cle(r.ref) === cle(S.feuille.ref); })[0], c = x && creation(f, x);
    if (c) { toast(copier(c.t) ? 'Copié, prêt à coller' : 'Gardez le doigt sur le texte pour le copier'); }
  },
  ajout: function (v) {
    var o = saisir(S.cid, 'ajout', {ref: v});
    if (cuvee(v)[7] === 'a') { rendre(); S.feuille = {type: 'cuvee', ref: v}; feuilleCuvee(); toast('En rayon, à changer : ' + cuvee(v)[0], o.id); return; }
    rendre(); $('#la').innerHTML = ajoutListe(val('qa')); toast('En rayon : ' + cuvee(v)[0], o.id); },
  coul: function (v) { S.coul = S.coul === v ? '' : v; rendre(); },
  note: function () { S.feuille = {type: 'note'}; feuilleNote(); },
  type: function (v, b) { S.feuille.type = v; choisir(b); },
  role: function (v, b) { S.feuille.role = v; choisir(b); },
  dans: function (v) { $('#suivi').value = S.feuille.suivi = dans(+v); },
  noter: function () {
    var t = val('txt');
    if (!t) { $('#txt').focus(); return; }
    saisir(S.cid, 'note', {type: S.feuille.type, txt: t, suivi: val('suivi')});
    delete S.brouillon[S.cid];
    garderReste();
    fermer();
    rendre();
    toast('Note enregistrée.');
  },
  relance: function (v) { var o = saisir(S.cid, 'relance', {note: +v}); rendre(); toast('Relance faite.', o.id); },
  contact: function (v) { feuilleContact(+v); },
  contacter: function () {
    var n = {role: S.feuille.role, name: val('c-name'), phone: val('c-phone'), email: val('c-email'), notes: val('c-notes')}, d = n.phone.replace(/\D/g, '');
    // Les mêmes règles que l'app Ventes (core/contacts.check), pour ne pas découvrir un refus le lendemain
    var m = !n.role ? 'Choisissez le statut de la personne.' : !(n.name || n.phone || n.email) ? 'Indiquez au moins le nom, le téléphone ou le mail.' :
      n.phone && (!/^\+?[\d\s.\-\/()]+$/.test(n.phone) || d.length < 6 || d.length > 15) ? 'Ce téléphone n\'est pas valide.' :
      n.email && !/^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/.test(n.email) ? 'Ce mail n\'est pas valide.' : '';
    if (m) { $('#err').textContent = m; return; }
    if (S.feuille.id) { n.contact = S.feuille.id; n.av = {role: S.feuille.av.role, name: S.feuille.av.name, phone: S.feuille.av.phone, email: S.feuille.av.email, notes: S.feuille.av.notes}; }
    saisir(S.cid, 'contact', n);
    fermer();
    rendre();
    toast('Contact enregistré.');
  },
  envois: function () { S.feuille = {type: 'envois'}; feuilleEnvois(); },
  vu: function (v) { S.ops = S.ops.filter(function (o) { return o.id !== v; }); garderOps(); if (HOTE) { rendre(); return; } feuilleEnvois(); etatReseau(); },
  // La même saisie, refaite maintenant : elle passe devant ce qui a été modifié entre-temps
  renvoyer: function (v) {
    var o = S.ops.filter(function (x) { return x.id === v; })[0], n = {};
    Object.keys(o).forEach(function (k) { if (!/^(id|t|u|n|c|k|code|parti|refus|prec)$/.test(k)) { n[k] = o[k]; } });
    if (!parId[o.c]) { toast('Ce client n\'est plus dans l\'app Ventes : recopiez la saisie sur sa nouvelle fiche.'); return; }
    S.ops = S.ops.filter(function (x) { return x.id !== v; });
    saisir(o.c, o.k, n);
    feuilleEnvois();
    rendre();
  },
  sync: function () { synchroniser().then(function () { if (S.feuille && S.feuille.type === 'envois') { feuilleEnvois(); } else { rendre(); } }); if (S.feuille) { feuilleEnvois(); } },
  annuler: function (v) { $('#toast').className = ''; if (ouvrirApercu.avant) { fermerApercu(); } annuler(v); if (S.feuille && FEUILLES[S.feuille.type]) { FEUILLES[S.feuille.type](); } },
  fermer: retour,
  ici: function () { S.ici = true; rendre(); },
  installer: function () {
    essayer(function () { return garder('cle', S.cle).then(function () { rendre(); visuels(); }); });
  },
  // Nouveau code : tout ce que l'app Ventes n'a pas repris repart avec lui, l'ancienne boîte n'est plus lue
  recoder: function () {
    essayer(function () {
      S.ops.forEach(function (o) { if (!o.refus) { delete o.parti; } });
      return garder('cle', S.cle).then(garderOps).then(function () { fermer(); rendre(); toast('Nouveau code enregistré.'); bientot(); });
    });
  },
  oublier: function () { S.cle = null; garder('cle', null); rendre(); }
};
Object.assign(ACTIONS, Vt.actions);
Vt.brancher({S: S, e: e, point: point, phrase: phrase, trouve: trouve, onglet: onglet, dmy: dmy, jour: jour, feuille: feuille, fermer: fermer, rendre: rendre, empiler: empiler, quitter: quitter, connu: function (id) { return !!parId[id]; }});
// Le code n'est gardé que s'il ouvre la boîte aux lettres et que les fiches se lisent avec lui
function essayer(puis) {
  var c = val('code'), avant = S.cle, tag = S.etag, tagv = S.etagv;
  function dire(t) { if ($('#err')) { $('#err').textContent = t; } }
  if (c.replace(/[^a-zA-Z0-9]/g, '').length !== 20) { dire('Le code compte 20 lettres et chiffres.'); return; }
  dire('Vérification…');
  cleDuCode(c).then(acces).then(function (k) {
    return Promise.resolve(enCours).then(mesurer).then(function () { S.cle = k; S.etag = S.etagv = ''; return recevoir(); }).then(function () {
      if (!S.etag) { throw new Error('vide'); }
      S.reseau = 'ok';
      S.dernier = heure();
      garderReste();
      return puis();
    });
  }).catch(function (x) {
    S.cle = avant;
    S.etag = tag;
    S.etagv = tagv;
    dire({refuse: 'Ce code n\'est pas reconnu.', vide: 'Les fiches ne sont pas encore prêtes : réessayez dans une minute, app Ventes ouverte.', portail: 'Internet ne répond pas : wifi à valider dans Safari ?',
      format: 'L\'app Ventes et l\'iPad n\'ont pas la même version.', cle: 'Les fiches sont arrivées abîmées, réessayez.', relais: 'GitHub refuse l\'échange, réessayez plus tard.'}[x.message] ||
      (navigator.onLine === false || x.message === 'lent' ? 'Pas de réseau, réessayez.' : x instanceof TypeError ? 'Internet ne répond pas : wifi à valider dans Safari ?' : 'Installation impossible : ' + x.message));
  });
}
function choisir(b) {
  Array.prototype.forEach.call(b.parentNode.children, function (x) { x.className = x === b ? 'on' : ''; x.setAttribute('aria-pressed', x === b); });
}
DOC.addEventListener('click', function (ev) {
  var b = ev.target;
  while (b && b !== DOC && !(b.getAttribute && b.getAttribute('data-a'))) { b = b.parentNode; }
  if (!b || b === DOC) { return; }
  var a = b.getAttribute('data-a');
  if (a === 'fermer-fond') { if (ev.target === b && !/^(note|fin|contact|relire|ligne|jours)$/.test((S.feuille || {}).type || '')) { retour(); } return; }
  if (ACTIONS[a]) { ACTIONS[a](b.getAttribute('data-v'), b); }
});
DOC.addEventListener('input', function (ev) {
  var i = ev.target.id, v = ev.target.value;
  if (/^vq/.test(i)) { Vt.chercher(i, v); }
  if (i === 'q') { S.q = v; $('#liste').innerHTML = listeHtml(); }
  if (i === 'qt') { S.qt = v; var f = fiche(S.cid); $('#prix').innerHTML = prixHtml(f, f.c, S.paq.grilles[f.c.grille]); }
  if (i === 'qa') { S.feuille.q = v; $('#la').innerHTML = ajoutListe(v); }
  if (/^l-/.test(i)) { lireLigne(i, v); }
  if (/^t-/.test(i)) { lireOffres(i, v); }
  if (i === 'suivi' || i === 'mails') { S.feuille[i] = v; }
  if (i === 'mails') { $('#err').textContent = ''; }
  if (i === 'liv') { S.cmd[S.cid].liv = v; $('#pa-liv').innerHTML = livDite(v); garderReste(); }
  if (i === 'rem') { S.cmd[S.cid].rem = v; clearTimeout(garderReste.m); garderReste.m = setTimeout(garderReste, 400); }
  // Un texte commencé n'est jamais perdu, même si l'iPad s'éteint
  if (i === 'txt') { S.brouillon[S.cid] = v; clearTimeout(garderReste.m); garderReste.m = setTimeout(garderReste, 400); }
});

// L'iPad tourne : le menu se plie ou se déplie, même pendant une saisie
if (!HOTE) { etroit.addListener(function () { var m = $('.nav'); S.menu = false; if (m) { m.className = 'nav' + (replie() ? ' mince' : ''); $('#app').classList.remove('ecarte'); if ($('.voile')) { $('.voile').remove(); } } }); }
DOC.addEventListener('keydown', function (ev) {
  var b = ev.target, l, i;
  if (ev.key === 'Escape' && glisse) { poserCuvee(false); return; }
  if (ev.key === 'Escape' && $('#apercu').firstChild) { fermerApercu(); return; }
  if (ev.key === 'Escape' && $('#feuille .fond')) { retour(); return; }
  if (ev.key === 'Escape' && S.menu) { ACTIONS.menu(); return; }
  if (!/^Arrow(Left|Right)$/.test(ev.key) || !b.getAttribute || b.getAttribute('role') !== 'tab') { return; }
  l = b.parentNode.children;
  i = (Array.prototype.indexOf.call(l, b) + (ev.key === 'ArrowRight' ? 1 : l.length - 1)) % l.length;
  ev.preventDefault();
  l[i].focus();
  l[i].click();
});
DOC.addEventListener('focusout', function (ev) { if (/^l-[cb]$/.test(ev.target.id) && S.feuille && S.feuille.type === 'ligne') { accorder(); } });
DOC.addEventListener('focusin', function (ev) {
  if ($('#feuille .fond') && $('#app').contains(ev.target)) { $('#titre').focus(); }
});

// ── Départ ──
if (HOTE) {
  S.cle = true;
  S.onglet = 'commande';
  S.ops = HOTE.lire('ops') || [];
  S.cmd = (HOTE.lire('reste') || {}).cmd || {};
  S.mails = (HOTE.lire('reste') || {}).mails || '';
  return {
    // Les données d'un client, à l'ouverture et après chaque enregistrement. bon : le numéro d'un bon à montrer tout de suite
    donner: function (p, bon) {
      var c = p.clients[0].id, neuf = c !== S.cid, avant = S.ops.filter(function (o) { return o.refus; }).length, k;
      S.hui = jour();
      poser(p);
      garderOps();
      k = S.ops.filter(function (o) { return o.refus; });
      if (neuf) { if (S.feuille) { fermer(); } S.cid = c; S.onglet = 'commande'; }
      if (!S.ops.some(function (o) { return !o.refus; })) { clearTimeout(minuteur); depots = 0; } else if (neuf) { minuteur = setTimeout(deposer, 500); }
      rendre(true);
      if (S.feuille && S.feuille.type === 'bon' && !ouvrirApercu.avant) { feuilleBon(); }
      if (k.length > avant) { toast('Pas enregistré : ' + k[k.length - 1].refus); }
      if (bon && fiche(c).bons.some(function (b) { return b.id === bon; })) { S.feuille = {type: 'bon', id: bon}; feuilleBon(); }
    },
    // Le geste retour du téléphone : d'abord le PDF, puis la fenêtre du dessous
    reculer: function () { if ($('#apercu').firstChild) { fermerApercu(); } else if (S.feuille) { retour(); } },
    finir: function () { clearTimeout(minuteur); clearTimeout(toast.m); }
  };
}
window.addEventListener('online', synchroniser);
window.addEventListener('offline', function () { S.reseau = 'hors'; etatReseau(); });
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { S.mesure = false; if (S.paq && S.hui !== jour()) { S.hui = jour(); S.j = 0; rendre(true); } synchroniser(); } else { garderReste(); } });
// App ouverte et réseau présent : un échange toutes les 45 secondes (sans nouveauté, presque rien ne passe)
setInterval(function () { if (document.visibilityState === 'visible') { synchroniser(); } }, 45000);
// « ready » : tous les fichiers de l'app sont gardés, elle s'ouvrira sans réseau
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(function (r) { return r.update(); }).catch(function () {});
  navigator.serviceWorker.ready.then(function () { S.garde = true; etatReseau(); });
}

Promise.all([lire('cle'), lire('paquet'), lire('ops'), lire('reste'), lire('ventes')]).then(function (r) {
  var vus = {}, double = [], x = r[3] || {};
  try { double = JSON.parse(localStorage.getItem('ops') || '[]'); } catch (z) { double = []; }
  S.cle = r[0] || null;
  // Une saisie est dans les deux copies ; si l'une a été perdue, l'autre suffit (l'app Ventes ne reprend pas deux fois la même)
  S.ops = (r[2] || []).concat(double).filter(function (o) { if (vus[o.id]) { return false; } vus[o.id] = 1; return true; });
  S.tour = x.tour || [];
  S.visite = x.visite || null;
  S.ecart = x.ecart || 0;
  S.depuis = x.depuis || 0;
  S.rep = x.rep || '';
  S.dernier = x.dernier || '';
  S.brouillon = x.brouillon || {};
  S.cmd = x.cmd || {};
  S.mails = x.mails || '';
  S.hui = jour();
  if (r[1]) { S.etag = r[1].etag; poser(r[1].p); }
  if (r[4]) { S.etagv = r[4].etag; Vt.poser(r[4].p); }
  if (S.visite && parId[S.visite.c]) { S.cid = S.visite.c; }
  rendre();
  synchroniser();
  visuels();
}).catch(function (x) {
  $('#app').innerHTML = '<p class="attente">L\'app ne peut pas lire la mémoire de l\'iPad (' + e(x && x.message) + '). Fermez-la, puis rouvrez-la.</p>';
});
return null;
}
window.Visites = visites;
if (document.body.hasAttribute('data-visites')) { visites(null); }
})();
