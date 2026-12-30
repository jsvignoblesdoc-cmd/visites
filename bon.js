/* Le PDF d'un bon dans une page à part. Le bon est dans l'adresse, après le « # » (cette partie n'est jamais envoyée au serveur) : copiée
   dans Safari, l'adresse redonne le même PDF. Sur l'iPad (iOS 12), c'est le seul chemin vers une pièce jointe : le bouton Partager d'iOS
   n'existe que dans Safari, et une app de l'écran d'accueil ne peut ni l'ouvrir ni télécharger un fichier. */
(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); };
// Ailleurs (l'ordinateur qui reçoit le lien par mail), le PDF s'enregistre tout seul sous son nom : ni aide ni app à garder
var IOS = /iP(hone|ad|od)/.test(navigator.userAgent),
  // Chrome, Firefox et l'app Google n'ont ni ce bouton ni de quoi servir le PDF sous son nom : la page renvoie à Safari (30/12/2026)
  AUTRE = IOS && !navigator.standalone && (/CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|GSA|DuckDuckGo/.test(navigator.userAgent) || !('serviceWorker' in navigator)),
  SAFARI = IOS && !navigator.standalone && !AUTRE;
function copier(texte, garde) {
  var t = $('#adresse'), ok = false;
  t.hidden = false;
  t.value = texte;
  t.focus();
  t.setSelectionRange(0, t.value.length);
  try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
  t.blur();
  t.hidden = ok || !garde;
  return ok;
}
// Une vraie adresse finissant par le nom du fichier : sans elle, iOS le nomme « Inconnu ». sw.js répond à cette adresse, sans réseau
function ranger(blob, nom, puis) {
  var u = new URL('pdf/' + encodeURIComponent(nom), location.href).href, essais = 0;
  if (!('serviceWorker' in navigator) || !window.caches) { return; }
  navigator.serviceWorker.register('sw.js').catch(function () {});
  navigator.serviceWorker.ready.then(function () { return caches.delete('bons'); }).then(function () { return caches.open('bons'); }).then(function (c) {
    return c.put(u, new Response(blob, {headers: {'Content-Type': 'application/pdf', 'Content-Length': String(blob.size), 'Content-Disposition': 'inline; filename*=UTF-8\'\'' + encodeURIComponent(nom)}}));
  }).then(function verifie() {
    return fetch(u).then(function (r) {
      if (r.ok && /pdf/.test(r.headers.get('Content-Type') || '')) { puis(u); } else if (++essais < 10) { setTimeout(verifie, 600); }
    }, function () { if (++essais < 10) { setTimeout(verifie, 600); } });
  }).catch(function () {});
}
function depart() {
  var d;
  var h = location.hash.slice(1);
  try { d = JSON.parse(decodeURIComponent(/^(%7B|\{)/i.test(h) ? h : escape(atob(h.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (x) { d = null; }
  if (!d || !d.f || !d.l) { $('#nom').textContent = 'Aucun bon à afficher'; $('#dit').textContent = 'Ouvrez cette page depuis un bon de commande de l\'app Visites.'; return; }
  document.title = d.f.replace(/\.pdf$/, '');
  $('#nom').textContent = document.title;
  window.BonPdf.faire(d).then(function (blob) {
    var a = $('#ouvrir'), fichier = null;
    a.href = URL.createObjectURL(blob);
    a.download = d.f;
    // Dans Safari, le bouton attend la vraie adresse du PDF : sinon la pièce jointe s'appellerait « Inconnu »
    a.hidden = SAFARI || AUTRE;
    $('#revient').hidden = AUTRE;
    $('#pourquoi').textContent = AUTRE ? 'Ce navigateur ne sait pas joindre le PDF sur cet iPad. Copiez l\'adresse, puis ouvrez-la dans Safari.' : 'Pour le joindre à un mail, copiez l\'adresse et ouvrez-la dans Safari : le bouton Partager n\'existe que là.';
    if (SAFARI) {
      $('#attend').hidden = false;
      setTimeout(montrer, 20000);
      a.onclick = function () { copier(d.f.replace(/\.pdf$/, '').replace(/(\d\d)-(\d\d)-(\d{4})$/, '$1/$2/$3')); };
    }
    function montrer() { a.hidden = false; $('#attend').hidden = true; }
    $('#dit').textContent = d.c + ', ' + d.t[d.t.length - 1][1] + ' HT.';
    $('#aide').hidden = !IOS || SAFARI;
    $('#aide-safari').hidden = !SAFARI;
    // Appareils récents (iOS 15 et plus) : le fichier va droit dans Gmail
    try { fichier = new File([blob], d.f, {type: 'application/pdf'}); } catch (x) { fichier = null; }
    if (fichier && navigator.canShare && navigator.canShare({files: [fichier]})) {
      $('#partager').hidden = false;
      $('#partager').onclick = function () { navigator.share({files: [fichier]}).catch(function () {}); };
      a.hidden = false;
      $('#attend').hidden = $('#aide').hidden = $('#aide-safari').hidden = true;
    }
    if (IOS && !AUTRE) { ranger(blob, d.f, function (u) { a.href = u; a.setAttribute('data-pret', '1'); montrer(); }); }
  });
}
$('#copier').onclick = function () {
  var ok = copier(location.href, true);
  $('#copie').textContent = ok ? 'Adresse copiée. Ouvrez Safari, touchez la barre d\'adresse, puis « Coller et ouvrir ».' : 'Touchez le texte ci-dessus, puis « Tout sélectionner » et « Copier ».';
};
if (navigator.standalone) { $('#revenir').hidden = false; }
window.addEventListener('hashchange', function () { location.reload(); });
depart();
})();
