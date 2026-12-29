/* Fabrique le PDF d'un bon de commande sur l'iPad, sans réseau (28/12/2026). Sert au bouton « Partager le PDF » d'app.js et à la page à part
   bon.html. La mise en page est celle de pdf() dans core/commandes.py : ne pas changer l'une sans l'autre. Usage interne : ni logo ni aplat,
   des traits fins et du noir, pour l'encre. Les montants arrivent déjà calculés. */
(function () {
'use strict';
// Largeurs des lettres d'Helvetica (codes 32 à 255), en millièmes : pour aligner à droite et passer à la ligne
var L = {N: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 350, 556, 350, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 350, 611, 350, 350, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 350, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500], B: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 350, 556, 350, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 350, 611, 350, 350, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 350, 500, 667, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556]};
var SPECIAUX = {8364: 128, 8230: 133, 338: 140, 8216: 145, 8217: 146, 8220: 147, 8221: 148, 8226: 149, 8211: 150, 8212: 151, 339: 156, 8722: 45, 8239: 160};
var MM = 72 / 25.4, H = 841.89, G = 18 * MM, LARGE = 174 * MM, BAS = 19 * MM + 6;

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

// Les pages du bon, en dessins simples : {t: texte, x, y, s: taille, g: gras, d: aligné à droite}, {l: [x1, x2, y]} et {r: [x, y, largeur, hauteur]}
function composer(d) {
  var pages = [], p, y;
  function page() { p = []; pages.push(p); y = 14 * MM + 6; }
  // y compte depuis le haut de la page
  function ecrit(t, x, yy, s, o) {
    o = o || {};
    p.push({t: String(t), x: x, y: yy, s: s, g: o.g, d: o.d});
  }
  function ligne(x1, x2, yy) { p.push({l: [x1, x2, yy]}); }
  function cadre(x, yy, l, h) { p.push({r: [x, yy, l, h]}); }
  // Une rangée : chaque case est une liste de lignes [texte, gras]
  var COL = [12, 26, 42.5, 15, 30, 15.5, 13, 20].map(function (w) { return w * MM; });
  function rangee(cases, tete) {
    var s = tete ? 8 : 9, pas = tete ? 10 : 12, h = 9.5 + pas * Math.max.apply(null, cases.map(function (c) { return c.length; })), x = G;
    if (y + h > H - BAS) { page(); if (!tete) { entete(); } }
    if (tete) { cadre(G, y, LARGE, h); }
    cases.forEach(function (c, i) {
      var y0 = y + 4.5 + (h - 9.5 - c.length * pas) / 2;
      c.forEach(function (t, k) { ecrit(t[0], i > 4 ? x + COL[i] - 4 : x + 4, y0 + k * pas + s, s, {g: t[1], d: i > 4}); });
      x += COL[i];
    });
    y += h;
    if (!tete) { ligne(G, G + LARGE, y); }
  }
  function entete() { rangee(['Code', 'Code-barres', 'Produit', 'Couleur', 'Quantité', 'Tarif HT', 'Remise', 'Montant HT'].map(function (t) { return [[t, 1]]; }), 1); }
  function bloc(t, i, g) { return couper(t, COL[i] - 8, 9, g).map(function (x) { return [x, g]; }); }

  page();
  var dr = G + LARGE, m = couper(d.c, LARGE * .58, 13, 1), h1 = 17 * m.length, h2 = 17;
  m.forEach(function (t, i) { ecrit(t, G, y + 13 + 17 * i, 13, {g: 1}); });
  [d.v, d.k ? 'Code client : ' + d.k : ''].filter(Boolean).forEach(function (t) { ecrit(t, G, y + h1 + 9, 9); h1 += 12; });
  ecrit('Bon de commande', dr, y + 13, 13, {g: 1, d: 1});
  ['N° ' + d.n, d.j + (d.r ? ' · ' + d.r : '')].forEach(function (t) { ecrit(t, dr, y + h2 + 9, 9, {d: 1}); h2 += 12; });
  (d.x || []).forEach(function (t, i) { ecrit(t, dr, y + h2 + 9, 9, {g: i ? 0 : 1, d: 1}); h2 += 12; });
  if (d.i) {
    ecrit(d.i, dr, y + h2 + 9, 9, {g: 1, d: 1});
    ecrit('Livraison souhaitée : ', dr - large(d.i, 9, 1), y + h2 + 9, 9, {d: 1});
    h2 += 12;
  }
  y += Math.max(h1, h2) + 7 * MM;
  entete();
  d.l.forEach(function (l) {
    rangee([bloc(l[0], 0), bloc(l[9] || '', 1), bloc(l[1], 2, 1).concat(l[10] && l[10].length ? bloc(l[10][0], 2, 1).concat(bloc(l[10][1], 2)) : []), bloc(l[2] || '-', 3), bloc(l[3], 4).concat(l[8] ? [['LIVRER EN BOX', 1]] : []), bloc(l[4], 5), bloc(l[5] || '-', 6), bloc(l[7], 7)]);
  });
  y += 5 * MM;
  // À gauche les cartons et les cubis à livrer, à droite les montants. Un lien d'avant le 29/12/2026 n'a pas ces nombres
  var lt = 96 * MM, g0 = dr - lt, lq = 60 * MM, nq = (d.q || []).length, yq;
  if (y + Math.max(d.t.length * 16.5 + 6, nq * 16.5) > H - BAS) { page(); }
  if (nq) { cadre(G, y, lq, nq * 16.5); }
  (d.q || []).forEach(function (t, i) {
    ecrit(t[0], G + 4, y + 11 + i * 16.5, 9);
    ecrit(String(t[1]), G + lq - 4, y + 11 + i * 16.5, 9, {g: 1, d: 1});
  });
  yq = y + nq * 16.5;
  d.t.forEach(function (t, i) {
    var der = i === d.t.length - 1, s = der ? 11 : 9, h = der ? 22 : 16.5;
    if (der) { cadre(g0, y, lt, h); }
    ecrit(t[0], g0 + 4, y + (der ? 14 : 11), s, {g: der});
    ecrit(t[1], dr - 4, y + (der ? 14 : 11), s, {g: der, d: 1});
    y += h;
  });
  y = Math.max(y, yq);
  if (d.m) {
    y += 4 * MM;
    couper('Remarque : ' + d.m, LARGE, 9).forEach(function (t) { if (y + 12 > H - BAS) { page(); } ecrit(t, G, y + 9, 9); y += 12; });
  }
  pages.forEach(function (q, i) {
    p = q;
    ecrit((d.n + ' · ' + d.c).slice(0, 110), G, H - 11 * MM, 7);
    ecrit('Page ' + (i + 1), dr, H - 11 * MM, 7, {d: 1});
  });

  return pages;
}
function hexa2(c) { return (c < 16 ? '0' : '') + c.toString(16); }
function enPdf(o) {
  if (o.l) { return '.6 G .25 w ' + n2(o.l[0]) + ' ' + n2(H - o.l[2]) + ' m ' + n2(o.l[1]) + ' ' + n2(H - o.l[2]) + ' l S'; }
  if (o.r) { return '0 G .5 w ' + n2(o.r[0]) + ' ' + n2(H - o.r[1] - o.r[3]) + ' ' + n2(o.r[2]) + ' ' + n2(o.r[3]) + ' re S'; }
  return 'BT /' + (o.g ? 'B' : 'N') + ' ' + o.s + ' Tf 0 g ' + n2(o.d ? o.x - large(o.t, o.s, o.g) : o.x) + ' ' + n2(H - o.y) + ' Td <' + codes(o.t).map(hexa2).join('') + '> Tj ET';
}
// Le même dessin pour l'écran et l'impression. Le haut et le bas de la feuille, vides, sont coupés : l'imprimante a ses propres marges
function enSvg(o) {
  if (o.l) { return '<path d="M' + n2(o.l[0]) + ' ' + n2(o.l[2]) + 'H' + n2(o.l[1]) + '" stroke="#999" stroke-width=".4"/>'; }
  if (o.r) { return '<rect x="' + n2(o.r[0]) + '" y="' + n2(o.r[1]) + '" width="' + n2(o.r[2]) + '" height="' + n2(o.r[3]) + '" fill="none" stroke="#000" stroke-width=".6"/>'; }
  return '<text x="' + n2(o.x) + '" y="' + n2(o.y) + '" font-size="' + o.s + '"' + (o.g ? ' font-weight="700"' : '') + (o.d ? ' text-anchor="end"' : '') + '>' + o.t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/ $/, '\u00a0') + '</text>';
}
function feuillets(d) {
  return composer(d).map(function (q) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 36 595.28 786" font-family="Helvetica, Arial, sans-serif" fill="#000">' + q.map(enSvg).join('') + '</svg>'; });
}

// Le fichier lui-même : les objets, puis leur place à l'octet près
function morceaux(d) {
  var pages = composer(d), octets = [], n = 0, place = [];
  function met(x) { var o = x; if (typeof x === 'string') { o = new Uint8Array(x.length); for (var i = 0; i < x.length; i++) { o[i] = x.charCodeAt(i) & 255; } } octets.push(o); n += o.length; }
  function objet(k, x) { place[k] = n; met(k + ' 0 obj\n' + x + '\nendobj\n'); }
  function hexa(t) { return '<FEFF' + Array.prototype.map.call(t, function (c) { return ('000' + c.charCodeAt(0).toString(16)).slice(-4); }).join('') + '>'; }
  var ids = pages.map(function (q, i) { return 6 + 2 * i; });
  met('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  objet(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objet(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + ids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] >>');
  objet(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objet(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  objet(5, '<< /Title ' + hexa(d.f.replace(/\.pdf$/, '')) + ' /Author ' + hexa('Vignobles D\'Oc') + ' >>');
  pages.forEach(function (q, i) {
    var s = q.map(enPdf).join('\n');
    objet(ids[i], '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /N 3 0 R /B 4 0 R >> >> /Contents ' + (ids[i] + 1) + ' 0 R >>');
    objet(ids[i] + 1, '<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream');
  });
  var x = n, total = 6 + 2 * pages.length;
  met('xref\n0 ' + total + '\n0000000000 65535 f \n' + place.slice(1).map(function (k) { return ('000000000' + k).slice(-10) + ' 00000 n \n'; }).join(''));
  met('trailer\n<< /Size ' + total + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + x + '\n%%EOF\n');
  return octets;
}
function pdf(d) { return new Blob(morceaux(d), {type: 'application/pdf'}); }
// Le même fichier en texte, pour « Raccourcis »
function base64(d) {
  return btoa(morceaux(d).map(function (o) {
    for (var t = '', i = 0; i < o.length; i += 8192) { t += String.fromCharCode.apply(null, o.subarray(i, i + 8192)); }
    return t;
  }).join(''));
}

window.BonPdf = {faire: function (d) { return new Promise(function (ok) { ok(pdf(d)); }); }, feuillets: feuillets, base64: base64};
})();
