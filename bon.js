/* Bon de commande en PDF, fabriqué sur l'iPad (28/12/2026). Sous iOS 12, une app de l'écran d'accueil ne peut pas donner un fichier à une
   autre app : app.js ouvre donc cette page à part, avec le bon dans l'adresse, après le « # » (cette partie n'est jamais envoyée au serveur).
   La mise en page est celle de pdf() dans core/commandes.py : ne pas changer l'une sans l'autre. Les montants arrivent déjà calculés. */
(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); };
// Largeurs des lettres d'Helvetica (codes 32 à 255), en millièmes : pour aligner à droite et passer à la ligne
var L = {N: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 350, 556, 350, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 350, 611, 350, 350, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 350, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500], B: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 350, 556, 350, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 350, 611, 350, 350, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 350, 500, 667, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556]};
var SPECIAUX = {8364: 128, 8230: 133, 338: 140, 8216: 145, 8217: 146, 8220: 147, 8221: 148, 8226: 149, 8211: 150, 8212: 151, 339: 156, 8722: 45, 8239: 160};
var MM = 72 / 25.4, H = 841.89, G = 18 * MM, LARGE = 174 * MM, BAS = 19 * MM;
var ENCRE = '.137 .102 .118', GRIS = '.427 .38 .4', TRAIT = '.851 .816 .827', VIN = '.549 .141 .275', BLANC = '1 1 1';

function codes(t) {
  return Array.prototype.map.call(String(t), function (x) { var c = x.charCodeAt(0); return SPECIAUX[c] || (c > 31 && c < 256 && !(c > 126 && c < 160) ? c : 63); });
}
function large(t, s, g) { return codes(t).reduce(function (n, c) { return n + L[g ? 'B' : 'N'][c - 32]; }, 0) * s / 1000; }
function couper(t, l, s, g) {
  var out = [];
  String(t).split('\n').forEach(function (para) {
    var x = '';
    para.split(' ').forEach(function (m) {
      if (x && large(x + ' ' + m, s, g) > l) { out.push(x); x = m; } else { x = x ? x + ' ' + m : m; }
      while (large(x, s, g) > l && x.length > 1) {
        var n = x.length - 1;
        while (n > 1 && large(x.slice(0, n), s, g) > l) { n--; }
        out.push(x.slice(0, n));
        x = x.slice(n);
      }
    });
    out.push(x);
  });
  return out;
}
function n2(v) { return (Math.round(v * 100) / 100).toString(); }

function pdf(d, logo) {
  var pages = [], p, y;
  function page() { p = []; pages.push(p); y = 14 * MM; }
  // y compte depuis le haut de la page
  function ecrit(t, x, yy, s, o) {
    o = o || {};
    var l = large(t, s, o.g), x0 = o.d ? x - l : x;
    p.push('BT /' + (o.g ? 'B' : 'N') + ' ' + s + ' Tf ' + (o.c || ENCRE) + ' rg ' + n2(x0) + ' ' + n2(H - yy) + ' Td <' + codes(t).map(function (c) { return (c < 16 ? '0' : '') + c.toString(16); }).join('') + '> Tj ET');
    if (o.b) { ligne(x0, yy - s * .3, x0 + l, yy - s * .3, .5, o.c || ENCRE); }
  }
  function ligne(x1, y1, x2, y2, e, c) { p.push(c + ' RG ' + e + ' w ' + n2(x1) + ' ' + n2(H - y1) + ' m ' + n2(x2) + ' ' + n2(H - y2) + ' l S'); }
  function plein(x, yy, l, h, c) { p.push(c + ' rg ' + n2(x) + ' ' + n2(H - yy - h) + ' ' + n2(l) + ' ' + n2(h) + ' re f'); }
  // Une rangée : chaque case est une liste de lignes [texte, options]
  var COL = [18, 49, 18, 31, 18, 17, 23].map(function (w) { return w * MM; });
  function rangee(cases, fond) {
    var h = 10 + 12 * Math.max.apply(null, cases.map(function (c) { return c.length; })), x = G;
    if (y + h > H - BAS) { page(); if (!fond) { entete(); } }
    if (fond) { plein(G, y, LARGE, h, fond); }
    cases.forEach(function (c, i) {
      var y0 = y + (h - c.length * 12) / 2;
      c.forEach(function (t, k) { var o = t[1] || {}; ecrit(t[0], i > 3 ? x + COL[i] - 5 : x + 5, y0 + k * 12 + 9, o.s || 9, {g: o.g, c: o.c, b: o.b, d: i > 3}); });
      x += COL[i];
    });
    y += h;
    if (!fond) { ligne(G, y, G + LARGE, y, .4, TRAIT); }
  }
  function entete() { rangee(['Code article', 'Produit', 'Couleur', 'Quantité', 'Tarif HT', 'Remise', 'Montant HT'].map(function (t) { return [[t, {g: 1, s: 8, c: BLANC}]]; }), VIN); }
  function bloc(t, i, s, g) { return couper(t, COL[i] - 10, s || 9, g).map(function (x) { return [x, {s: s, g: g}]; }); }

  page();
  if (logo) { p.push('q ' + n2(24 * MM) + ' 0 0 ' + n2(24 * MM) + ' ' + n2(G) + ' ' + n2(H - y - 24 * MM) + ' cm /Logo Do Q'); } else { ecrit('VIGNOBLES D\'OC', G, y + 12, 11, {g: 1}); }
  var dr = G + LARGE;
  ecrit('Bon de commande', dr, y + 17, 17, {g: 1, d: 1});
  ecrit(d.n, dr, y + 33, 9, {g: 1, d: 1});
  ecrit('N° ', dr - large(d.n, 9, 1), y + 33, 9, {d: 1});
  ecrit(d.j, dr, y + 45, 9, {g: 1, d: 1});
  ecrit('Date : ', dr - large(d.j, 9, 1), y + 45, 9, {d: 1});
  if (d.r) { ecrit('Représentant : ' + d.r, dr, y + 57, 9, {d: 1}); }
  y += 28 * MM;
  var m = couper(d.c, LARGE - 18, 13, 1), infos = [d.v, d.k ? 'Code client : ' + d.k : ''].filter(Boolean), h = 16 + 15 * (1 + m.length + infos.length);
  p.push(TRAIT + ' RG .6 w ' + n2(G) + ' ' + n2(H - y - h) + ' ' + n2(LARGE) + ' ' + n2(h) + ' re S');
  ecrit('Magasin', G + 9, y + 17, 8, {c: GRIS});
  m.forEach(function (t, i) { ecrit(t, G + 9, y + 33 + 15 * i, 13, {g: 1}); });
  infos.forEach(function (t, i) { ecrit(t, G + 9, y + 32 + 15 * (m.length + i), 9); });
  y += h + 5 * MM;
  entete();
  d.l.forEach(function (l) {
    rangee([bloc(l[0], 0), bloc(l[1], 1, 9, 1), bloc(l[2] || '-', 2), bloc(l[3], 3), bloc(l[4], 4), bloc(l[5] || '-', 5), (l[5] ? [[l[6], {s: 8, c: GRIS, b: 1}]] : []).concat([[l[7], {g: 1}]])]);
  });
  y += 5 * MM;
  var g0 = G + LARGE - 102 * MM, ht = d.t.length * 18 + 9;
  if (y + ht > H - BAS) { page(); }
  d.t.forEach(function (t, i) {
    var der = i === d.t.length - 1;
    if (der) { ligne(g0, y, dr, y, .9, VIN); y += 6; }
    ecrit(t[0], g0 + 6, y + (der ? 14 : 12), der ? 12 : 9, {g: der});
    ecrit(t[1], dr - 6, y + (der ? 14 : 12), der ? 12 : 9, {g: der, d: 1});
    y += 18;
  });
  if (d.m) {
    y += 6 * MM;
    var r = couper(d.m, LARGE, 9);
    if (y + 24 > H - BAS) { page(); }
    ecrit('Remarque', G, y + 9, 9, {g: 1});
    y += 12;
    r.forEach(function (t) { if (y + 12 > H - BAS) { page(); } ecrit(t, G, y + 9, 9); y += 12; });
  }
  pages.forEach(function (q, i) {
    p = q;
    ecrit((d.n + ' · ' + d.c).slice(0, 110), G, H - 11 * MM, 7.5, {c: GRIS});
    ecrit('Page ' + (i + 1), dr, H - 11 * MM, 7.5, {c: GRIS, d: 1});
  });

  // Le fichier lui-même : les objets, puis leur place à l'octet près
  var octets = [], n = 0, place = [];
  function met(x) { var o = x; if (typeof x === 'string') { o = new Uint8Array(x.length); for (var i = 0; i < x.length; i++) { o[i] = x.charCodeAt(i) & 255; } } octets.push(o); n += o.length; }
  function objet(k, x) { place[k] = n; met(k + ' 0 obj\n' + x + '\nendobj\n'); }
  function hexa(t) { return '<FEFF' + Array.prototype.map.call(t, function (c) { return ('000' + c.charCodeAt(0).toString(16)).slice(-4); }).join('') + '>'; }
  var ids = pages.map(function (q, i) { return 7 + 2 * i; });
  met('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  objet(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objet(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + ids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] >>');
  objet(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objet(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  objet(5, '<< /Title ' + hexa(d.f.replace(/\.pdf$/, '')) + ' /Author ' + hexa('Vignobles D\'Oc') + ' >>');
  place[6] = n;
  if (logo) {
    met('6 0 obj\n<< /Type /XObject /Subtype /Image /Width 300 /Height 300 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + logo.length + ' >>\nstream\n');
    met(logo);
    met('\nendstream\nendobj\n');
  } else { met('6 0 obj\nnull\nendobj\n'); }
  pages.forEach(function (q, i) {
    var s = q.join('\n');
    objet(ids[i], '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /N 3 0 R /B 4 0 R >>' + (logo ? ' /XObject << /Logo 6 0 R >>' : '') + ' >> /Contents ' + (ids[i] + 1) + ' 0 R >>');
    objet(ids[i] + 1, '<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream');
  });
  var x = n, total = 7 + 2 * pages.length;
  met('xref\n0 ' + total + '\n0000000000 65535 f \n' + place.slice(1).map(function (k) { return ('000000000' + k).slice(-10) + ' 00000 n \n'; }).join(''));
  met('trailer\n<< /Size ' + total + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + x + '\n%%EOF\n');
  return new Blob(octets, {type: 'application/pdf'});
}

function lireLogo() {
  return fetch('logo-bon.jpg').then(function (r) { if (!r.ok) { throw new Error('logo'); } return r.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); }).catch(function () { return null; });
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
  try { d = JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch (x) { d = null; }
  if (!d || !d.f || !d.l) { $('#nom').textContent = 'Aucun bon à afficher'; $('#dit').textContent = 'Ouvrez cette page depuis un bon de commande de l\'app Visites.'; return; }
  document.title = d.f.replace(/\.pdf$/, '');
  $('#nom').textContent = document.title;
  lireLogo().then(function (logo) {
    var blob = pdf(d, logo), a = $('#ouvrir'), fichier = null;
    a.href = URL.createObjectURL(blob);
    a.download = d.f;
    a.hidden = false;
    $('#dit').textContent = d.c + ', ' + d.t[d.t.length - 1][1] + ' HT.';
    $('#aide').hidden = false;
    // Appareils récents (iOS 15 et plus) : le fichier va droit dans Gmail
    try { fichier = new File([blob], d.f, {type: 'application/pdf'}); } catch (x) { fichier = null; }
    if (fichier && navigator.canShare && navigator.canShare({files: [fichier]})) {
      $('#partager').hidden = false;
      $('#partager').onclick = function () { navigator.share({files: [fichier]}).catch(function () {}); };
      $('#aide').hidden = true;
    }
    ranger(blob, d.f, function (u) { a.href = u; a.setAttribute('data-pret', '1'); });
  });
}
$('#copier').onclick = function () {
  var t = $('#adresse'), ok = false;
  t.hidden = false;
  t.value = location.href;
  t.focus();
  t.setSelectionRange(0, t.value.length);
  try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
  t.blur();
  t.hidden = ok;
  $('#copie').textContent = ok ? 'Adresse copiée. Ouvrez Safari, touchez la barre d\'adresse, puis « Coller et ouvrir ».' : 'Touchez le texte ci-dessus, puis « Tout sélectionner » et « Copier ».';
};
if (navigator.standalone) { $('#revenir').hidden = false; }
window.addEventListener('hashchange', function () { location.reload(); });
depart();
})();
