/* App « Visites » de l'iPad mini (iOS 12.5.7), 27/12/2026.
   Écrite pour Safari 12 : pas de « ?. », « ?? », replaceAll, ni rien d'arrivé après 2018 (outils/verifier_ipad.js le contrôle).
   Les fiches viennent de l'app Ventes (core/visites.py) et restent sur l'iPad. Chaque saisie est gardée ici d'abord, puis envoyée
   dès qu'il y a du réseau ; elle n'est oubliée que quand l'app Ventes dit l'avoir reçue.
   L'iPad montre, il ne décide pas : rayons, avis et remplaçantes arrivent tout faits de l'app Ventes. */
(function () {
'use strict';
// Jamais dans le cadre d'un autre site (GitHub Pages ne permet pas de l'interdire autrement)
if (window.top !== window.self) { return; }

var API = 'https://api.github.com/repos/', FORMAT = 1;
var ETATS = {ok: 'OK', chg: 'À changer', rup: 'Rupture', rentrer: 'À rentrer'};
var SUIVANT = {ok: 'chg', chg: 'rup', rup: 'rentrer', rentrer: 'ok'};
var AVIS = {tourne: 'tourne bien', surveiller: 'à surveiller', progres: 'en progrès', faible: 'ne tourne pas', tot: 'trop tôt pour juger',
  perdue: 'plus achetée', neutre: 'rupture'};
var TYPES = {note: 'Note', appel: 'Appel', visite: 'Visite', relance: 'Relance'};
var SIGNES = {'🔴': 'Rouge', '🟡': 'Blanc', '🌸': 'Rosé', '🔵': 'Pétillant', '⚪': ''};
var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

var S = {paq: null, ops: [], tour: [], cle: null, etag: '', vue: 'tournee', cid: null, onglet: 'voir', q: '', qt: '', coul: '', rep: '',
  visite: null, reseau: '', dernier: '', ecart: 0, depuis: 0, mesure: false, garde: false, feuille: null, brouillon: {}};
var parId = {}, memo = {};

// ── Petits outils ──
function $(s) { return document.querySelector(s); }
function e(t) {
  return String(t === null || t === undefined ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
}
function cle(r) { return String(r || '').trim().toUpperCase().replace(/^0+(?=.)/, ''); }
function sans(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function trouve(q, t) { t = sans(t); return sans(q).split(/\s+/).every(function (m) { return t.indexOf(m) >= 0; }); }
function hm(s) { return s.slice(11, 16).replace(':', '\u00a0h\u00a0'); }
function deux(n) { return (n < 10 ? '0' : '') + n; }
// L'heure juste : celle de l'iPad, corrigée de son écart avec Internet, et jamais avant le dernier échange (batterie vidée)
function instant() { return Math.max(Date.now() + S.ecart, S.depuis); }
function jour(d) { d = d || new Date(instant()); return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()); }
function heure(d) { d = d || new Date(instant()); return jour(d) + ' ' + deux(d.getHours()) + ':' + deux(d.getMinutes()) + ':' + deux(d.getSeconds()); }
function dans(n) { var d = new Date(instant()); d.setDate(d.getDate() + n); return jour(d); }
function dmy(s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : ''; }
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
  return ouvrir().then(function (b) {
    return new Promise(function (ok, non) {
      var r = b.transaction('v').objectStore('v').get(k);
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { non(r.error); };
    });
  });
}
function garder(k, v) {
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
  try { localStorage.setItem('ops', JSON.stringify(S.ops)); deuxieme = true; } catch (x) { deuxieme = false; }
  return garder('ops', S.ops).catch(function () {
    if (!deuxieme) { toast('Saisie non gardée : la mémoire de l\'iPad est pleine.'); }
  });
}
function garderReste() {
  return garder('reste', {tour: S.tour, visite: S.visite, rep: S.rep, dernier: S.dernier, ecart: S.ecart, depuis: S.depuis, brouillon: S.brouillon}).catch(function () {});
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
function appel(chemin, corps) {
  var h = {'Authorization': 'Bearer ' + S.cle.jeton, 'Accept': 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28'};
  if (!corps && S.etag) { h['If-None-Match'] = S.etag; }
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
  S.ops.forEach(function (o) { if (!o.parti && !o.refus) { o.u = Math.min(o.u + saut, S.depuis); o.t = heure(new Date(o.u)); } });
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
    return garderReste().then(function () { return true; });
  }).catch(function (x) {
    // En HTTPS, un wifi pas encore validé coupe l'échange sans rien dire : connecté, mais l'appel échoue
    S.reseau = /^(refuse|relais|format|cle)$/.test(x.message) ? x.message :
      x.message === 'portail' || (x instanceof TypeError && navigator.onLine !== false) ? 'portail' : 'hors';
    return false;
  }).then(function (r) { enCours = null; etatReseau(); return r; });
  return enCours;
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
function recevoir() {
  return appel('paquet.txt?ref=fiches-' + S.cle.boite).then(function (r) {
    if (r.status !== 200) { return null; }
    var tag = r.headers.get('ETag') || '';
    return r.text().then(function (t) {
      return Promise.resolve().then(function () {
        var b = atob(t), a = new Uint8Array(b.length);
        for (var i = 0; i < b.length; i++) { a[i] = b.charCodeAt(i); }
        return dechiffrer(a);
      }).catch(function () { throw new Error('cle'); });
    }).then(function (p) {
      if (p.format !== FORMAT) { throw new Error('format'); }
      // Gardé d'abord, montré ensuite : une coupure ici laisse l'ancien paquet entier
      return garder('paquet', {p: p, etag: tag}).then(function () { S.etag = tag; poser(p); return garderOps(); }).then(function () { rendre(true); });
    });
  });
}
function poser(p) {
  S.paq = p;
  parId = {};
  p.clients.forEach(function (c) { parId[c.id] = c; });
  S.ops = S.ops.filter(function (o) { return p.recues[o.id] !== 'ok'; });
  S.ops.forEach(function (o) { if (p.recues[o.id]) { o.refus = p.recues[o.id]; } });
  memo = {};
}
function bientot() { clearTimeout(minuteur); minuteur = setTimeout(synchroniser, 9000); }

// ── Les saisies ──
function saisir(cid, k, champs) {
  var o = {id: numero(), t: heure(), u: instant(), n: S.ops.reduce(function (m, a) { return Math.max(m, a.n + 1); }, Date.now()), c: cid, code: parId[cid].code, k: k};
  Object.keys(champs || {}).forEach(function (x) { o[x] = champs[x]; });
  if (k === 'etat') {       // plusieurs touchers sur la même cuvée : seul le dernier compte
    S.ops = S.ops.filter(function (a) { return a.parti || a.refus || a.k !== 'etat' || a.c !== cid || cle(a.ref) !== cle(o.ref); });
  }
  S.ops.push(o);
  suivre(o);
  garderOps();
  bientot();
  return o;
}
// Le journal de la visite en cours, pour son compte rendu : il reste entier même quand l'app Ventes a déjà repris les saisies
function suivre(o) {
  if (!S.visite || S.visite.c !== o.c || o.k === 'note' || o.k === 'relance') { return; }
  S.visite.faits = S.visite.faits.filter(function (a) { return o.k !== 'etat' || a.k !== 'etat' || cle(a.ref) !== cle(o.ref); });
  S.visite.faits.push({id: o.id, k: o.k, ref: o.ref, etat: o.etat, par: o.par, name: o.name, role: o.role});
  garderReste();
}
function annuler(id) {
  var o = S.ops.filter(function (x) { return x.id === id; })[0];
  if (!o || o.parti || enCours) { toast('Déjà envoyé : corrigez la saisie à la main.'); return; }
  S.ops = S.ops.filter(function (x) { return x.id !== id; });
  if (S.visite) { S.visite.faits = S.visite.faits.filter(function (a) { return a.id !== id; }); }
  if (o.avant) { S.ops.push(o.avant); suivre(o.avant); }
  garderOps();
  garderReste();
  rendre();
}

// La fiche d'un client : le paquet, plus ses saisies pas encore reprises par l'app Ventes
function fiche(cid) {
  if (memo[cid]) { return memo[cid]; }
  var c = parId[cid];
  var f = {c: c, contacts: c.contacts.slice(), notes: c.notes.slice(), rayon: c.rayon.map(function (x) {
    return {ref: x[0], ray: x[1], etat: x[2], par: x[3], note: x[4], auto: !!x[5]};
  })};
  function ou(ref) { for (var i = 0; i < f.rayon.length; i++) { if (cle(f.rayon[i].ref) === cle(ref)) { return i; } } return -1; }
  function neuve(ref) { return {ref: ref, ray: cuvee(ref)[1], etat: 'ok', par: '', note: '', auto: false}; }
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
    else if (o.k === 'relance') {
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
// Par quoi remplacer : la liste faite par l'app Ventes pour cette cuvée, moins ce qui est entré en rayon depuis.
// null : cuvée ajoutée hors ligne, sa liste viendra au prochain échange. « toutes » : le reste du catalogue disponible.
function remplacantes(f, x, toutes) {
  var c = f.c, pris = {}, i = c.rempl.i[cle(x.ref)];
  c.chez.forEach(function (r) { pris[r] = 1; });
  f.rayon.forEach(function (r) { pris[cle(r.ref)] = 1; if (r.par && r.ref !== x.ref) { pris[cle(r.par)] = 1; } });
  function libre(r) { var v = cuvee(r); return !v[7] && v[6] && !pris[cle(r)]; }
  if (!toutes) { return i === undefined ? null : c.rempl.l[i].filter(libre); }
  return Object.keys(S.paq.cuvees).filter(libre).sort(function (a, b) {
    return (prix(c, a) ? 0 : 1) - (prix(c, b) ? 0 : 1) || S.paq.cuvees[a][6] - S.paq.cuvees[b][6];
  });
}
// Son prix chez ce client, sinon celui de la maison ; et l'écart avec la cuvée à remplacer
function vaut(c, ref) { var p = prix(c, ref); return (p && p.an) || cuvee(ref)[9] || 0; }
function compare(c, ref, autre) {
  var a = vaut(c, ref), b = vaut(c, autre), d = a - b;
  if (!a) { return ''; }
  return euros(a, 2) + ' HT' + (!b ? '' : Math.abs(d) < 0.005 ? ' (même prix)' : ' (' + (d > 0 ? '+' : '') + euros(d, 2) + ')') + (prix(c, ref) ? '' : ', pas dans son tarif');
}

// ── Qui aller voir : les relances d'abord, puis ce qui baisse et ceux qu'on n'a pas vus depuis longtemps ──
function derniereVisite(f) {
  return f.notes.filter(function (n) { return n.type === 'visite'; }).map(function (n) { return n.le; }).sort().pop() || '';
}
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

// ── Écrans ──
function evolution(c) {
  if (c.ca_p <= 0) { return c.ca > 0 ? '<span class="pos">nouveau</span>' : '—'; }
  var p = (c.ca / c.ca_p - 1) * 100;
  return '<span class="' + (p >= 10 ? 'pos' : p <= -10 ? 'neg' : '') + '">' + (p > 0 ? '+' : '') + nombre(p) + '\u00a0%</span>';
}
function ligne(c, detail, rang, fait) {
  return '<button class="cl' + (c.id === S.cid ? ' on' : '') + (fait ? ' fait' : '') + '"' + (c.id === S.cid ? ' aria-current="true"' : '') + ' data-a="client" data-v="' + c.id + '">' +
    (rang ? '<i class="rang" style="font-style:normal">' + (fait ? '<span aria-label="vu">✓</span>' : rang) + '</i>' : '') +
    '<span><b>' + e(c.nom) + '</b><small>' + (detail || '\u00a0') + '</small></span><em>' + evolution(c) + '</em></button>';
}
function volet() {
  var h = '<div class="tete"><div class="onglets" role="tablist" aria-label="Clients à montrer">' + [['tournee', 'Tournée'], ['clients', 'Clients']].map(function (x) {
    return onglet('vue', x[0], x[1], S.vue === x[0], 'liste');
  }).join('') + '</div>';
  if (S.vue === 'clients') { h += '<input id="q" type="search" aria-label="Chercher un client" placeholder="Client, ville ou code" autocomplete="off" autocorrect="off" value="' + e(S.q) + '">'; }
  return h + '</div><div class="defile" id="liste" role="tabpanel" aria-labelledby="o-' + S.vue + '">' + listeHtml() + '</div><button class="etat" data-a="envois" id="etat"></button>';
}
// Un onglet : touché, ou choisi avec les flèches d'un clavier
function onglet(a, v, t, ici, zone) {
  return '<button role="tab" id="o-' + v + '" aria-controls="' + zone + '" aria-selected="' + ici + '" tabindex="' + (ici ? 0 : -1) + '" data-a="' + a + '" data-v="' + v + '" class="' + (ici ? 'on' : '') + '">' + t + '</button>';
}
function choix(a, v, t, ici) { return '<button data-a="' + a + '" data-v="' + e(v) + '" aria-pressed="' + !!ici + '" class="' + (ici ? 'on' : '') + '">' + e(t) + '</button>'; }
function listeHtml() {
  var filtre = '<button data-a="reps">' + e(S.rep || 'Toute l\'équipe') + ' ▾</button>', l, h = '';
  if (S.vue === 'clients') {
    l = S.paq.clients.filter(function (c) { return S.q ? trouve(S.q, c.nom + ' ' + c.ville + ' ' + c.code) : !S.rep || c.rep === S.rep; });
    l.sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); });
    return '<div class="sous">' + (S.q ? '' : filtre) + '<span role="status">' + pl(l.length, 'client', 'clients') + '</span></div>' + l.map(function (c) {
      return ligne(c, e([c.sit, ville(c)].filter(Boolean).join(' · ')));
    }).join('');
  }
  var tour = S.tour.filter(function (x) { return parId[x.id]; }), la = {};
  tour.forEach(function (x) { la[x.id] = 1; });
  h = '<div class="sous">' + (tour.length ? '<button data-a="vider">Vider</button>' : '') + '<h2>Aujourd\'hui</h2></div>';
  h += tour.length ? tour.map(function (x, i) { return ligne(parId[x.id], e([priorite(parId[x.id]).dit, ville(parId[x.id])].filter(Boolean).join(' · ') || parId[x.id].sit), i + 1, x.fait); }).join('')
    : '<p class="sous" style="padding-top:0">Ouvrez un client, puis touchez « Ajouter à la tournée ».</p>';
  l = mesClients().filter(function (c) { return !la[c.id]; }).map(priorite).filter(function (x) { return x.n > 15; });
  l.sort(function (a, b) { return b.n - a.n; });
  return h + '<div class="sous" style="margin-top:10px">' + filtre + '<h2>À voir en priorité</h2></div>' + (l.length ? l.slice(0, 15).map(function (x) {
    return ligne(x.c, e([x.dit, ville(x.c)].filter(Boolean).join(' · ')));
  }).join('') : '<p class="sous" style="padding-top:0">Personne d\'urgent à voir.</p>');
}
function etatReseau() {
  var b = $('#etat'), n = 0, a = 0, r = 0, t, c, h, j;
  if (!b) { return; }
  S.ops.forEach(function (o) { if (o.refus) { r++; } else if (o.parti) { a++; } else { n++; } });
  j = joursDepuis(S.paq.fait);
  t = {cours: 'Synchronisation…', portail: 'Pas d\'Internet : wifi à valider ?', refuse: 'Code refusé', relais: 'Boîte aux lettres en panne',
    format: 'App à mettre à jour', cle: 'Fiches illisibles'}[S.reseau] || (n ? pl(n, 'saisie à envoyer', 'saisies à envoyer') : a ? pl(a, 'saisie envoyée', 'saisies envoyées') + ', pas encore ' + (a < 2 ? 'reprise' : 'reprises') :
    S.reseau === 'ok' && !S.garde ? 'Pas encore prête sans réseau' : S.reseau === 'ok' && j < 2 ? 'Tout est à jour' : j > 1 ? 'Fiches du ' + dmy(S.paq.fait) : 'Hors ligne, tout est gardé');
  c = r || /^(portail|refuse|relais|format|cle)$/.test(S.reseau) ? 'non' : n || a || j > 1 || !S.garde ? 'att' : S.reseau === 'ok' ? 'bon' : '';
  h = '<i class="' + c + '"></i><span>' + t + (r ? ' · ' + pl(r, 'refusée', 'refusées') : '') + '</span>';
  if (b.innerHTML !== h) { b.innerHTML = h; }
  // Lu à voix haute seulement quand il y a quelque chose à faire
  h = c === 'non' ? b.textContent : '';
  if ($('#annonce').textContent !== h) { $('#annonce').textContent = h; }
}

function ficheHtml() {
  if (!S.cid || !parId[S.cid]) {
    return '<div class="vide"><h1>Choisissez un client</h1>Sa fiche s\'ouvre ici, même sans réseau.</div>';
  }
  var f = fiche(S.cid), c = f.c, dans_ = S.tour.some(function (x) { return x.id === c.id; }), v = S.visite && S.visite.c === c.id;
  var h = '<div class="ft"><button class="retour" data-a="retour" aria-label="Retour à la liste">‹</button><div><h1>' + e(c.nom) + '</h1><p>' +
    e([c.ville, c.type, c.rep, c.sit].filter(Boolean).join(' · ')) + '</p></div>' +
    '<button class="bt fin" data-a="tour">' + (dans_ ? 'Retirer de la tournée' : 'Ajouter à la tournée') + '</button>' +
    (v ? '' : '<button class="bt fort" data-a="debut">Démarrer la visite</button>') + '</div>';
  h += '<div class="chiffres"><div><small>CA ' + e(court(S.paq.periode)) + '</small><b>' + euros(c.ca) + '</b></div>' +
    '<div><small>' + (c.ca_p ? euros(c.ca_p) + ' en ' + (S.paq.an - 1) : 'Évolution') + '</small><b>' + evolution(c) + '</b></div>' +
    '<div><small>Bouteilles</small><b>' + nombre(c.bt) + '</b></div>' +
    '<div><small>' + (c.cours !== null ? 'Mois en cours' : 'Dernière commande') + '</small><b>' + (c.cours !== null ? euros(c.cours) : moisDit(c.der)) + '</b></div></div>';
  h += '<div class="menu" role="tablist" aria-label="Fiche du client">' + [['voir', 'À voir'], ['rayon', 'Rayon' + (f.rayon.length ? ' ' + f.rayon.length : '')], ['tarif', 'Tarif'],
    ['notes', 'Notes' + (f.notes.length ? ' ' + f.notes.length : '')], ['contacts', 'Contacts' + (f.contacts.length ? ' ' + f.contacts.length : '')]].map(function (x) {
    return onglet('onglet', x[0], x[1], S.onglet === x[0], 'corps');
  }).join('') + '</div><div class="defile" id="corps" role="tabpanel" aria-labelledby="o-' + S.onglet + '"><div class="corps">' + ONGLETS[S.onglet](f, c) + '</div></div>';
  if (v) {
    h += '<div class="visite"><span><b>Visite en cours</b><small>depuis ' + e(hm(S.visite.t)) + '</small></span>' +
      '<button class="bt fort" data-a="fin">Terminer la visite</button></div>';
  }
  return h;
}
function puce(n, t, d, m, bouton) {
  return '<div class="pt-l">' + (n ? '<i class="' + n + '" role="img" aria-label="' + {u: 'urgent', w: 'à surveiller', g: 'bon signe'}[n] + '"></i>' : '') + '<div><b>' + t + '</b>' + (d ? '<p>' + d + '</p>' : '') + '</div>' +
    (m ? '<em class="' + (m < 0 ? 'neg' : 'pos') + '">' + (m > 0 ? '+' : '') + euros(m) + '</em>' : '') + (bouton || '') + '</div>';
}
var ONGLETS = {
  voir: function (f, c) {
    var h = '', cr = c.cr, rel = f.notes.filter(function (n) { return n.suivi && !n.fait; }), av = derniereVisite(f);
    var l = c.voir.map(function (x) { return puce(x[0], phrase(x[1]), phrase(x[2])); }).join('');
    h += '<h2>Avec ce client' + (av ? '<small>dernière visite le ' + dmy(av) + '</small>' : '') + '</h2>' + (l || '<p class="rien">Rien de particulier à voir.</p>');
    if (rel.length) {
      h += '<h2>À relancer</h2>' + rel.map(function (n) {
        return puce(n.suivi < jour() ? 'u' : 'w', dmy(n.suivi), e(n.txt), 0, n.id ? '<button class="bt fin" data-a="relance" data-v="' + n.id + '">C\'est fait</button>' : '');
      }).join('');
    }
    if (cr && cr.changer.length) {
      h += '<h2>À changer dans sa gamme</h2>' + cr.changer.map(function (x) {
        var i = x[3] && f.rayon.some(function (r) { return cle(r.ref) === cle(x[3]); });
        return puce('', phrase(x[1]), phrase(x[2]), 0, i ? '<button class="bt fin" data-a="cuvee" data-v="' + e(x[3]) + '">Ouvrir</button>' : '');
      }).join('');
    }
    if (cr && cr.titre) {
      h += '<h2>' + phrase(cr.titre) + '</h2>' + cr.pourquoi.concat(cr.compense).map(function (x) { return puce('', phrase(x[0]), phrase(x[1]), x[2]); }).join('');
    }
    c.accords.forEach(function (a) {
      h += '<h2>Accord ' + a.an + (a.cout ? '<small>coût ' + e(a.cout) + '</small>' : '') + '</h2>' + a.lignes.map(function (x) {
        return puce('', e(x[0]), e([x[1], x[2]].filter(Boolean).join(' ; ')));
      }).join('');
    });
    return h;
  },
  rayon: function (f, c) {
    var h = '<div class="barre"><button class="bt fin large" style="margin:0" data-a="ajouter">Ajouter une cuvée</button></div>';
    if (!f.rayon.length) { return h + '<p class="rien">Aucune cuvée notée en rayon chez ce client.</p>'; }
    Object.keys(S.paq.rayons).forEach(function (r) {
      var l = f.rayon.filter(function (x) { return x.ray === r; });
      if (!l.length) { return; }
      h += '<h2>' + e(S.paq.rayons[r]) + '<small>' + pl(l.length, 'cuvée', 'cuvées') + '</small></h2>' + l.map(function (x) {
        var p = prix(c, x.ref), v = c.avis[cle(x.ref)], q = c.rot[cle(x.ref)], s = [];
        if (x.etat === 'chg' && x.par) { s.push('par ' + nom(x.par)); }
        if (p && p.an) { s.push(euros(p.an, 2)); }
        if (v) { s.push('<span class="avis ' + e(v) + '">' + (AVIS[v] || '') + '</span>'); }
        if (x.note) { s.push(e(x.note)); }
        return '<div class="rl"><button class="nom" data-a="cuvee" data-v="' + e(x.ref) + '">' + nom(x.ref) + '<small>' + (s.join(' · ') || '\u00a0') + '</small></button>' +
          '<span class="rot">' + (q ? nombre(q, q < 10 && q % 1 ? 1 : 0) + '<small>par mois</small>' : '') + '</span>' +
          '<button class="pil ' + x.etat + (x.auto ? ' auto' : '') + '" data-a="etat" data-v="' + e(x.ref) + '" aria-label="' + e(cuvee(x.ref)[0] + ' : ' + (x.auto && x.etat === 'ok' ? 'à vérifier' : ETATS[x.etat]) + ', toucher pour changer') + '">' + (x.auto && x.etat === 'ok' ? 'À vérifier' : ETATS[x.etat]) + '</button></div>';
      }).join('');
    });
    return h;
  },
  tarif: function (f, c) {
    var g = S.paq.grilles[c.grille];
    if (!g) { return '<p class="rien">' + (c.grille_nom ? 'Le tarif « ' + e(c.grille_nom) + ' » n\'est pas encore déposé dans l\'app Ventes.' : 'Aucun tarif choisi pour ce client dans l\'app Ventes.') + '</p>'; }
    return '<div class="barre"><input id="qt" type="search" aria-label="Chercher une cuvée" placeholder="Chercher une cuvée" autocomplete="off" autocorrect="off" value="' + e(S.qt) + '"></div><div class="puces">' +
      Object.keys(S.paq.rayons).map(function (r) { return choix('coul', r, S.paq.rayons[r], S.coul === r); }).join('') +
      '</div><div id="prix">' + prixHtml(f, c, g) + '</div>';
  },
  notes: function (f) {
    return '<div class="barre"><button class="bt fort large" style="margin:0" data-a="note">Écrire une note</button></div>' + (f.notes.length ? f.notes.map(function (n) {
      return '<div class="note"><small>' + (TYPES[n.type] || 'Note') + ' · ' + dmy(n.le) + (n.par ? ' · ' + e(n.par) : '') + (n.op ? ' · <span class="att">' + (n.op.parti ? 'envoyée, pas encore reprise' : 'à envoyer') + '</span>' : '') + '</small><p>' + e(n.txt) + '</p>' +
        (n.suivi ? '<small class="' + (n.fait ? '' : 'att') + '">' + (n.fait ? 'Relance faite' : 'À relancer le ' + dmy(n.suivi)) + '</small>' : '') + '</div>';
    }).join('') : '<p class="rien">Aucune note pour ce client.</p>');
  },
  contacts: function (f) {
    return '<div class="barre"><button class="bt fin large" style="margin:0" data-a="contact" data-v="-1">Ajouter un contact</button></div>' + (f.contacts.length ? f.contacts.map(function (n, i) {
      return '<div class="ct"><div><b>' + e(n.name || n.role) + '</b><small>' + e([n.name ? n.role : '', n.phone, n.email].filter(Boolean).join(' · ')) + (n.notes ? '\n' + e(n.notes) : '') + '</small></div>' +
        (n.email ? '<a class="bt fin" href="mailto:' + e(n.email) + '">Écrire</a>' : '') + (n.id || !f.c ? '<button class="bt fin" data-a="contact" data-v="' + i + '">Modifier</button>' : '') + '</div>';
    }).join('') : '<p class="rien">Aucun contact noté chez ce client.</p>');
  }
};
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

function rendre(garde) {
  var app = $('#app'), a = $('#liste'), b = $('#corps'), ya = a ? a.scrollTop : 0, yb = b ? b.scrollTop : 0, actif = document.activeElement, ou = $('#feuille .fond') ? null : repere(actif);
  // Des fiches arrivent pendant une recherche : on ne remplace pas le champ sous le doigt
  if (garde === true && actif && (actif.id === 'q' || actif.id === 'qt')) { etatReseau(); return; }
  if (!S.cle || !S.paq) { app.className = ''; app.innerHTML = accueil(); return; }
  if (S.cid && !parId[S.cid]) { S.cid = null; }
  app.className = S.cid ? 'fiche' : '';
  app.innerHTML = '<nav class="gauche" aria-label="Clients">' + volet() + '</nav><main class="droite">' + ficheHtml() + '</main>';
  if (ou) { revenir(ou); }
  if ($('#liste')) { $('#liste').scrollTop = ya; }
  if ($('#corps') && garde !== 'haut') { $('#corps').scrollTop = yb; }
  etatReseau();
}
// L'écran est redessiné à chaque geste : on retrouve le bouton où l'on était
function repere(x) { return x && x.getAttribute && x.getAttribute('data-a') ? [x.getAttribute('data-a'), x.getAttribute('data-v')] : null; }
function revenir(ou, zone) {
  var l = document.querySelectorAll((zone || '#app') + ' [data-a="' + ou[0] + '"]');
  for (var i = 0; i < l.length; i++) { if (l[i].getAttribute('data-v') === ou[1]) { l[i].focus(); return; } }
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

// ── Feuilles (fenêtres) ──
// Safari 12 n'a ni <dialog> ni « inert » : la fenêtre est nommée, prend le focus, cache le reste, et le rend en se fermant
var venuDe = null;
function feuille(titre, dedans) {
  var neuve = !$('#feuille .fond'), ou = neuve ? null : repere(document.activeElement);
  if (neuve) { venuDe = repere(document.activeElement); }
  $('#feuille').innerHTML = '<div class="fond' + (neuve ? ' entre' : '') + '" data-a="fermer-fond"><div class="pan" role="dialog" aria-modal="true" aria-labelledby="titre"><header><h2 id="titre" tabindex="-1">' + titre + '</h2>' +
    '<button data-a="fermer" aria-label="Fermer">×</button></header><div class="defile"><div class="dedans">' + dedans + '</div></div></div></div>';
  $('#app').setAttribute('aria-hidden', 'true');
  if (neuve) { $('#titre').focus(); } else if (ou) { revenir(ou, '#feuille'); }
}
function fermer() {
  var a = document.activeElement;
  if (a && a.blur) { a.blur(); }
  $('#feuille').innerHTML = '';
  $('#app').removeAttribute('aria-hidden');
  S.feuille = null;
  if (venuDe) { revenir(venuDe); }
  venuDe = null;
  window.scrollTo(0, 0);        // le clavier d'iOS 12 laisse parfois la page décalée
}
function feuilleCuvee() {
  var f = fiche(S.cid), ref = S.feuille.ref, x = f.rayon.filter(function (r) { return cle(r.ref) === cle(ref); })[0];
  if (!x) { fermer(); return; }
  var v = cuvee(x.ref), q = f.c.rot[cle(x.ref)], l = remplacantes(f, x, S.feuille.toutes);
  var h = '<p style="color:var(--texte-2)">' + [e(v[4]), e(v[3]), vaut(f.c, x.ref) ? euros(vaut(f.c, x.ref), 2) + ' HT' : '', q ? nombre(q, 1) + ' par mois ici' : '',
    AVIS[f.c.avis[cle(x.ref)]] || ''].filter(Boolean).join(' · ') + '</p>' + (v[8] ? '<p class="neg">' + e(v[8]) + '</p>' : '') +
    '<h3>État en rayon</h3><div class="etats">' + Object.keys(ETATS).map(function (k) {
      return '<button class="pil ' + k + (x.etat === k ? ' on' : '') + '" data-a="mettre" data-v="' + k + '" aria-pressed="' + (x.etat === k) + '">' + ETATS[k] + '</button>';
    }).join('') + '</div>';
  if (x.etat === 'chg' && x.par) {
    h += '<h3>Remplaçante choisie</h3><div class="ct"><div><b>' + nom(x.par) + '</b><small>' + e(compare(f.c, x.par, x.ref)) + '</small></div><button class="bt fort" data-a="echange" data-v="' + e(x.par) + '">Échange fait</button></div>';
  }
  h += '<h3>Remplacer par' + (S.feuille.toutes ? ' (toutes les cuvées)' : '') + '</h3>' + ((l || []).slice(0, S.feuille.toutes ? 60 : 8).filter(function (r) { return cle(r) !== cle(x.par); }).map(function (r) {
    var w = cuvee(r);
    return '<div class="ct"><div><b>' + nom(r) + '</b><small>' + e([w[4], w[3], compare(f.c, r, x.ref)].filter(Boolean).join(' · ')) + '</small></div>' +
      '<button class="bt fin" data-a="par" data-v="' + e(r) + '" aria-label="Choisir ' + e(w[0]) + '">Choisir</button></div>';
  }).join('') || '<p class="rien">' + (l ? 'L\'app Ventes n\'a pas d\'autre cuvée à proposer.' : 'Cuvée ajoutée sans réseau : les plus proches arriveront au prochain échange.') + '</p>');
  h += '<div class="duo"><button class="bt fin" data-a="toutes">' + (S.feuille.toutes ? 'Les plus proches' : 'Voir toutes les cuvées') + '</button><button class="bt fin neg" data-a="retirer">Retirer du rayon</button></div>';
  var d = $('#feuille .defile'), y = d ? d.scrollTop : 0;
  feuille(nom(x.ref), h);
  $('#feuille .defile').scrollTop = y;
}
function ajoutListe(q) {
  var f = fiche(S.cid), la = {};
  f.rayon.forEach(function (x) { la[cle(x.ref)] = 1; });
  return Object.keys(S.paq.cuvees).filter(function (r) {
    var v = S.paq.cuvees[r];
    return v[7] !== 'a' && !la[cle(r)] && (!q || trouve(q, v[0] + ' ' + v[3] + ' ' + v[4] + ' ' + r));
  }).sort(function (a, b) { return (S.paq.cuvees[a][6] || 999) - (S.paq.cuvees[b][6] || 999); }).slice(0, 40).map(function (r) {
    var v = S.paq.cuvees[r];
    return '<div class="ct"><div><b>' + nom(r) + '</b><small>' + e([v[4], v[3], v[8]].filter(Boolean).join(' · ')) + '</small></div><button class="bt fin" data-a="ajout" data-v="' + e(r) + '">Ajouter</button></div>';
  }).join('') || '<p class="rien">Aucune cuvée trouvée.</p>';
}
function choixDate() {
  return '<label for="suivi">Me le rappeler le (facultatif)</label><input id="suivi" type="date" min="' + jour() + '"><div class="puces">' +
    [['7', 'Dans 1 semaine'], ['14', '2 semaines'], ['30', '1 mois']].map(function (x) { return '<button data-a="dans" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
}
function feuilleNote() {
  feuille('Note · ' + e(parId[S.cid].nom), '<div class="puces" style="margin-top:0">' + Object.keys(TYPES).map(function (k) { return choix('type', k, TYPES[k], S.feuille.type === k); }).join('') + '</div><label for="txt">Texte</label><textarea id="txt">' + e(S.brouillon[S.cid] || '') + '</textarea>' + choixDate() +
    '<div class="duo"><button class="bt fin" data-a="fermer">Fermer</button><button class="bt fort" data-a="noter">Enregistrer</button></div>');
}
// Ce qui a été fait au rayon pendant la visite, écrit tout seul dans le compte rendu
function resume() {
  function n(r) { return cuvee(r)[0]; }
  return S.visite.faits.map(function (o) {
    if (o.k === 'etat' && o.etat === 'chg') { return 'À changer : ' + n(o.ref) + (o.par ? ', par ' + n(o.par) : ''); }
    if (o.k === 'etat' && o.etat !== 'ok') { return ETATS[o.etat] + ' : ' + n(o.ref); }
    if (o.k === 'ajout') { return 'Entrée en rayon : ' + n(o.ref); }
    if (o.k === 'retrait') { return 'Sortie du rayon : ' + n(o.ref); }
    if (o.k === 'echange') { return 'Échange fait : ' + n(o.ref) + ' remplacée par ' + n(o.par); }
    if (o.k === 'contact') { return 'Contact : ' + (o.name || o.role); }
    return '';
  }).filter(Boolean).join('\n');
}
function feuilleFin() {
  var r = resume();
  feuille('Fin de visite · ' + e(parId[S.cid].nom), '<label for="txt" style="margin-top:0">Ce qui s\'est dit</label><textarea id="txt" placeholder="Commande, demandes, prochaine action">' + e(S.brouillon[S.cid] || '') + '</textarea>' +
    (r ? '<h3>Ajouté au compte rendu</h3><p style="white-space:pre-wrap;color:var(--texte-2)">' + e(r) + '</p>' : '') + choixDate() +
    '<div class="duo"><button class="bt fin" data-a="abandon">Terminer sans noter</button><button class="bt fort" data-a="cloturer">Enregistrer la visite</button></div>');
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
    etat: n + ' : ' + ETATS[o.etat] + (o.par ? ', par ' + cuvee(o.par)[0] : ''), ajout: 'Ajout : ' + n, retrait: 'Retrait : ' + n, echange: 'Échange : ' + n + ' par ' + (o.par ? cuvee(o.par)[0] : '')}[o.k];
}
function feuilleEnvois() {
  var att = S.ops.filter(function (o) { return o.parti && !o.refus; }).length, tard = S.ops.some(function (o) { return o.parti && !o.refus && instant() - o.parti > 6e5; });
  var dit = {ok: att ? 'L\'app Ventes n\'a pas encore repris ' + pl(att, 'saisie envoyée', 'saisies envoyées') + '.' + (tard ? ' Elle s\'endort quand personne ne s\'en sert : ouvrez-la une fois, sur le téléphone par exemple.' : ' C\'est l\'affaire d\'une minute.') : 'Tout est synchronisé.',
    cours: 'Synchronisation en cours…', portail: 'L\'iPad est connecté, mais Internet ne répond pas. Le wifi d\'un magasin demande souvent une validation : ouvrez Safari, acceptez ses conditions, puis revenez ici. Tout est gardé en attendant.',
    refuse: 'Le code de cet iPad n\'ouvre plus la boîte aux lettres : il a été changé, ou son jeton a expiré. Entrez le nouveau code ; vos saisies restent ici et partiront avec lui.',
    relais: 'GitHub, qui garde la boîte aux lettres, répond mais refuse l\'échange. Un nouvel essai part tout seul. Tout est gardé sur l\'iPad.',
    format: 'L\'app Ventes a changé de version. Fermez Visites et rouvrez-la deux fois avec du réseau : elle se met à jour toute seule. Tout est gardé.',
    cle: 'Les fiches reçues ne se lisent pas : elles sont arrivées abîmées, un nouvel essai suit. Tout est gardé.'}[S.reseau] || 'Pas de réseau. Tout est gardé sur l\'iPad et partira tout seul dès qu\'il y en aura.';
  feuille('Synchronisation', '<p>' + dit + '</p>' + (S.reseau === 'refuse' ? '<label for="code">Nouveau code d\'installation</label><input id="code" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false">' +
      '<p class="erreur" id="err" role="alert"></p><button class="bt fort large" style="margin-top:10px" data-a="recoder">Changer de code</button>' : '') +
    '<p style="color:var(--texte-2);margin-top:8px">Fiches du ' + dmy(S.paq.fait) + ' à ' + hm(S.paq.fait) + (S.dernier ? ', dernier échange le ' + dmy(S.dernier) + ' à ' + hm(S.dernier) : '') + '.</p>' +
    (S.garde ? '' : '<p class="att" style="margin-top:8px">L\'app n\'est pas encore gardée sur l\'iPad : laissez-la ouverte avec du réseau, sinon elle ne s\'ouvrira pas hors ligne.</p>') +
    (S.paq.manque.length ? '<p class="neg" style="margin-top:8px">Fiches absentes, leur calcul a échoué dans l\'app Ventes : ' + e(S.paq.manque.map(function (x) { return x[1]; }).join(', ')) + '.</p>' : '') +
    (S.reseau === 'refuse' ? '' : '<button class="bt fort large" style="margin-top:14px" data-a="sync">Synchroniser maintenant</button>') +
    (S.ops.length ? '<h3>Pas encore reprises par l\'app Ventes</h3>' : '') + S.ops.slice().sort(function (a, b) { return (b.refus ? 1 : 0) - (a.refus ? 1 : 0) || b.n - a.n; }).map(function (o) {
      return '<div class="ct"><div><b>' + e(parId[o.c] ? parId[o.c].nom : 'Client n° ' + o.c) + '</b><small class="lisible">' + e(decrire(o)) + '</small><small>' + (o.refus ? '<span class="neg">Refusée : ' + e(o.refus) + '</span>' : o.parti ? 'Envoyée, en attente de l\'app Ventes' : '<span class="att">À envoyer</span>') + '</small></div>' +
        (o.refus ? '<button class="bt fin" data-a="renvoyer" data-v="' + o.id + '">Renvoyer</button><button class="bt fin" data-a="vu" data-v="' + o.id + '">Effacer</button>' : '') + '</div>';
    }).join(''));
}
function toast(t, id) {
  var b = $('#toast');
  clearTimeout(toast.m);
  b.innerHTML = '<span>' + e(t) + '</span>' + (id ? '<button data-a="annuler" data-v="' + id + '">Annuler</button>' : '');
  b.className = 'on';
  toast.m = setTimeout(function () { if (!b.contains(document.activeElement)) { b.className = ''; } }, id ? 7000 : 4000);
}
function val(id) { var x = $('#' + id); return x ? x.value.trim() : ''; }

// ── Gestes ──
function changerEtat(ref, etat, par) {
  var avant = S.ops.filter(function (o) { return !o.parti && !o.refus && o.k === 'etat' && o.c === S.cid && cle(o.ref) === cle(ref); })[0];
  var o = saisir(S.cid, 'etat', {ref: ref, etat: etat, par: par || ''});
  if (avant) { delete avant.avant; o.avant = avant; }
  garderOps();
  toast(cuvee(ref)[0] + ' : ' + (par ? 'à changer par ' + cuvee(par)[0] : ETATS[etat]), o.id);
}
var ACTIONS = {
  vue: function (v) { S.vue = v; S.q = ''; rendre(); $('#liste').scrollTop = 0; },
  client: function (v) { S.cid = +v; S.onglet = 'voir'; S.qt = ''; S.coul = ''; rendre('haut'); },
  retour: function () { S.cid = null; rendre(); },
  onglet: function (v) { S.onglet = v; rendre('haut'); },
  tour: function () {
    var n = S.tour.length;
    S.tour = S.tour.filter(function (x) { return x.id !== S.cid; });
    if (S.tour.length === n) { S.tour.push({id: S.cid, fait: false}); }
    garderReste();
    rendre();
  },
  vider: function () { S.tour = []; garderReste(); rendre(); },
  reps: function () {
    var r = {};
    S.paq.clients.forEach(function (c) { if (c.rep) { r[c.rep] = (r[c.rep] || 0) + 1; } });
    feuille('Montrer les clients de', '<div class="puces">' + [choix('rep', '', 'Toute l\'équipe', !S.rep)].concat(Object.keys(r).sort().map(function (x) { return choix('rep', x, x + ' · ' + r[x], S.rep === x); })).join('') + '</div>');
  },
  rep: function (v) { S.rep = v; garderReste(); fermer(); rendre(); },
  debut: function () {
    if (S.visite && parId[S.visite.c]) { toast('Une visite est déjà en cours chez ' + parId[S.visite.c].nom + '.'); S.cid = S.visite.c; rendre(); return; }
    S.visite = {c: S.cid, t: heure(), u: instant(), faits: []};
    if (!S.tour.some(function (x) { return x.id === S.cid; })) { S.tour.push({id: S.cid, fait: false}); }
    S.onglet = 'voir';
    garderReste();
    rendre('haut');
  },
  fin: function () { S.feuille = {type: 'fin'}; feuilleFin(); },
  cloturer: function () {
    var t = val('txt'), r = resume(), s = val('suivi');
    saisir(S.cid, 'note', {type: 'visite', txt: [t, r].filter(Boolean).join('\n\n') || 'Visite faite.', suivi: s});
    ACTIONS.abandon();
    toast('Visite enregistrée.');
  },
  abandon: function () {
    S.tour.forEach(function (x) { if (x.id === S.cid) { x.fait = true; } });
    S.visite = null;
    delete S.brouillon[S.cid];
    garderReste();
    fermer();
    rendre();
  },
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
  ajouter: function () { S.feuille = {type: 'ajout'}; feuille('Ajouter une cuvée', '<input id="qa" type="search" aria-label="Chercher une cuvée" placeholder="Nom, domaine ou référence" autocomplete="off" autocorrect="off"><div id="la">' + ajoutListe('') + '</div>'); },
  ajout: function (v) { var o = saisir(S.cid, 'ajout', {ref: v}); rendre(); $('#la').innerHTML = ajoutListe(val('qa')); toast('En rayon : ' + cuvee(v)[0], o.id); },
  coul: function (v) { S.coul = S.coul === v ? '' : v; rendre(); },
  note: function () { S.feuille = {type: 'note'}; feuilleNote(); },
  type: function (v, b) { S.feuille.type = v; choisir(b); },
  role: function (v, b) { S.feuille.role = v; choisir(b); },
  dans: function (v) { $('#suivi').value = dans(+v); },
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
  vu: function (v) { S.ops = S.ops.filter(function (o) { return o.id !== v; }); garderOps(); feuilleEnvois(); etatReseau(); },
  // La même saisie, refaite maintenant : elle passe devant ce qui a été modifié entre-temps
  renvoyer: function (v) {
    var o = S.ops.filter(function (x) { return x.id === v; })[0], n = {};
    Object.keys(o).forEach(function (k) { if (!/^(id|t|u|n|c|k|code|parti|refus|avant)$/.test(k)) { n[k] = o[k]; } });
    if (!parId[o.c]) { toast('Ce client n\'est plus dans l\'app Ventes : recopiez la saisie sur sa nouvelle fiche.'); return; }
    S.ops = S.ops.filter(function (x) { return x.id !== v; });
    saisir(o.c, o.k, n);
    feuilleEnvois();
    rendre();
  },
  sync: function () { synchroniser().then(function () { if (S.feuille && S.feuille.type === 'envois') { feuilleEnvois(); } else { rendre(); } }); if (S.feuille) { feuilleEnvois(); } },
  annuler: function (v) { $('#toast').className = ''; annuler(v); if (S.feuille && S.feuille.type === 'cuvee') { feuilleCuvee(); } },
  fermer: fermer,
  ici: function () { S.ici = true; rendre(); },
  installer: function () {
    essayer(function () { return garder('cle', S.cle).then(function () { rendre(); }); });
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
// Le code n'est gardé que s'il ouvre la boîte aux lettres et que les fiches se lisent avec lui
function essayer(puis) {
  var c = val('code'), avant = S.cle, tag = S.etag;
  function dire(t) { if ($('#err')) { $('#err').textContent = t; } }
  if (c.replace(/[^a-zA-Z0-9]/g, '').length !== 20) { dire('Le code compte 20 lettres et chiffres.'); return; }
  dire('Vérification…');
  cleDuCode(c).then(acces).then(function (k) {
    return Promise.resolve(enCours).then(mesurer).then(function () { S.cle = k; S.etag = ''; return recevoir(); }).then(function () {
      if (!S.etag) { throw new Error('vide'); }
      S.reseau = 'ok';
      S.dernier = heure();
      garderReste();
      return puis();
    });
  }).catch(function (x) {
    S.cle = avant;
    S.etag = tag;
    dire({refuse: 'Ce code n\'est pas reconnu.', vide: 'Les fiches ne sont pas encore prêtes : réessayez dans une minute, app Ventes ouverte.', portail: 'Internet ne répond pas : wifi à valider dans Safari ?',
      format: 'L\'app Ventes et l\'iPad n\'ont pas la même version.', cle: 'Les fiches sont arrivées abîmées, réessayez.', relais: 'GitHub refuse l\'échange, réessayez plus tard.'}[x.message] ||
      (navigator.onLine === false || x.message === 'lent' ? 'Pas de réseau, réessayez.' : x instanceof TypeError ? 'Internet ne répond pas : wifi à valider dans Safari ?' : 'Installation impossible : ' + x.message));
  });
}
function choisir(b) {
  Array.prototype.forEach.call(b.parentNode.children, function (x) { x.className = x === b ? 'on' : ''; x.setAttribute('aria-pressed', x === b); });
}
document.addEventListener('click', function (ev) {
  var b = ev.target;
  while (b && b !== document && !(b.getAttribute && b.getAttribute('data-a'))) { b = b.parentNode; }
  if (!b || b === document) { return; }
  var a = b.getAttribute('data-a');
  if (a === 'fermer-fond') { if (ev.target === b && !/^(note|fin|contact)$/.test((S.feuille || {}).type || '')) { fermer(); } return; }
  if (ACTIONS[a]) { ACTIONS[a](b.getAttribute('data-v'), b); }
});
document.addEventListener('input', function (ev) {
  var i = ev.target.id, v = ev.target.value;
  if (i === 'q') { S.q = v; $('#liste').innerHTML = listeHtml(); }
  if (i === 'qt') { S.qt = v; var f = fiche(S.cid); $('#prix').innerHTML = prixHtml(f, f.c, S.paq.grilles[f.c.grille]); }
  if (i === 'qa') { $('#la').innerHTML = ajoutListe(v); }
  // Un texte commencé n'est jamais perdu, même si l'iPad s'éteint
  if (i === 'txt') { S.brouillon[S.cid] = v; clearTimeout(garderReste.m); garderReste.m = setTimeout(garderReste, 400); }
});

document.addEventListener('keydown', function (ev) {
  var b = ev.target, l, i;
  if (ev.key === 'Escape' && $('#feuille .fond')) { fermer(); return; }
  if (!/^Arrow(Left|Right)$/.test(ev.key) || !b.getAttribute || b.getAttribute('role') !== 'tab') { return; }
  l = b.parentNode.children;
  i = (Array.prototype.indexOf.call(l, b) + (ev.key === 'ArrowRight' ? 1 : l.length - 1)) % l.length;
  ev.preventDefault();
  l[i].focus();
  l[i].click();
});
document.addEventListener('focusin', function (ev) {
  if ($('#feuille .fond') && $('#app').contains(ev.target)) { $('#titre').focus(); }
});

// ── Départ ──
window.addEventListener('online', synchroniser);
window.addEventListener('offline', function () { S.reseau = 'hors'; etatReseau(); });
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { S.mesure = false; synchroniser(); } else { garderReste(); } });
// App ouverte et réseau présent : un échange toutes les 45 secondes (sans nouveauté, presque rien ne passe)
setInterval(function () { if (document.visibilityState === 'visible') { synchroniser(); } }, 45000);
// « ready » : tous les fichiers de l'app sont gardés, elle s'ouvrira sans réseau
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(function () {});
  navigator.serviceWorker.ready.then(function () { S.garde = true; etatReseau(); });
}

Promise.all([lire('cle'), lire('paquet'), lire('ops'), lire('reste')]).then(function (r) {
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
  if (r[1]) { S.etag = r[1].etag; poser(r[1].p); }
  if (S.visite && parId[S.visite.c]) { S.cid = S.visite.c; }
  rendre();
  synchroniser();
}).catch(function (x) {
  $('#app').innerHTML = '<p class="attente">L\'app ne peut pas lire la mémoire de l\'iPad (' + e(x && x.message) + '). Fermez-la, puis rouvrez-la.</p>';
});
})();
