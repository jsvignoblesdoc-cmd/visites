/* Le catalogue 2027 sans tarifs, à montrer aux clients (28/12/2026). Le même écran pour l'iPad et pour l'app Ventes
   (core/catalogue_client.py) : une grille de bouteilles, puis une grande fiche par cuvée. Ni prix ni offre, nulle part.
   Écrit pour Safari 12. Les textes viennent de catalogue-2027.json et les images de catalogue/ (outils/catalogue_2027.py). */
(function () {
  'use strict';
  var FAMILLES = [['r', 'Rouges'], ['o', 'Rosés'], ['b', 'Blancs'], ['e', 'Bulles'], ['k', 'Cubis']];
  var TEINTES = {r: ['#962424', 'Rouge'], o: ['#ff5a5a', 'Rosé'], b: ['#ffdf5c', 'Blanc']};
  function h(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function plat(x) { return String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function point(x) { return '<i class="c27-pt" style="background:' + TEINTES[x.c][0] + '"></i>'; }
  // Le code-barres EAN-13, dessiné d'après ses chiffres : 95 traits, 11 vides à gauche et 7 à droite, sans lesquels il ne se lit pas.
  // Un code incomplet ou à la clé fausse n'est pas dessiné : la caisse le refuserait
  var GAUCHE = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  var PARITE = ['000000', '001011', '001101', '001110', '010011', '011001', '011100', '010101', '010110', '011010'];
  function barres(ean) {
    var c = String(ean || '').replace(/\D/g, ''), s = 0, i, m = '101', d = '', x = 0, p;
    if (c.length !== 13) { return ''; }
    for (i = 0; i < 12; i++) { s += c[i] * (i % 2 ? 3 : 1); }
    if ((10 - s % 10) % 10 !== +c[12]) { return ''; }
    function inverse(t) { return t.replace(/./g, function (b) { return b === '0' ? '1' : '0'; }); }
    for (i = 1; i < 7; i++) { p = GAUCHE[c[i]]; m += PARITE[c[0]][i - 1] === '0' ? p : inverse(p).split('').reverse().join(''); }
    m += '01010';
    for (i = 7; i < 13; i++) { m += inverse(GAUCHE[c[i]]); }
    m += '101';
    m.replace(/0+|1+/g, function (t, k) { if (t[0] === '1') { d += 'M' + (k + 11) + ' 2h' + t.length + 'v' + (k < 3 || k > 91 || (k > 44 && k < 50) ? 40 : 36) + 'h-' + t.length + 'z'; } return t; });
    function chiffres(t, a) { return t.split('').map(function (n) { x = a; a += 7; return '<text x="' + x + '" y="46.5">' + n + '</text>'; }).join(''); }
    return '<svg class="c27-ean" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 113 48" role="img" aria-label="Code-barres ' + c + '"><path fill="#fff" d="M0 0h113v48H0z"/><path fill="#000" shape-rendering="crispEdges" d="' + d + '"/>' +
      '<g font-family="Helvetica, Arial, sans-serif" font-size="9" text-anchor="middle" fill="#000">' + chiffres(c[0], 6) + chiffres(c.slice(1, 7), 17.5) + chiffres(c.slice(7), 64.5) + '</g></svg>';
  }
  // Toutes les images d'un catalogue, les petites d'abord : l'iPad les garde dans cet ordre
  function images(d) {
    var vu = {}, l = [];
    function met(f) { if (f && !vu[f]) { vu[f] = 1; l.push(f); } }
    d.cuvees.forEach(function (x) { met(x.p); });
    d.cuvees.forEach(function (x) { met(x.logo); met(x.top); (x.med || []).forEach(function (m) { met(m[0]); }); });
    d.cuvees.forEach(function (x) { met(x.v); });
    return l;
  }
  /* o : {donnees, base (dossier des images), fermer (facultatif : bouton « Fermer »), modale (facultatif : function (dialog), pour poser la fiche au-dessus de toute la page)} */
  function monter(hote, o) {
    var tout = o.donnees.cuvees.map(function (x, i) { return Object.assign({i: i, q: ' ' + plat([x.n, x.a, x.d, x.cep, TEINTES[x.c][1], x.g === 'k' ? 'cubi bib' : '', x.ref, x.ean, x.bio ? 'bio' : '', x.nouv ? 'nouveaute' : ''].join(' '))}, x); });
    var V = {g: '', t: '', q: '', l: tout, f: -1}, rac = document.createElement('div'), fiche = null, ouvreur = null, doigt = null;
    rac.className = 'c27';
    rac.innerHTML = '<header class="c27-tete">' + (o.fermer ? '<button type="button" class="c27-bt" data-k="fermer">‹ Fermer</button>' : '') +
      '<h1' + (o.fermer ? '' : ' class="c27-cache"') + '>Catalogue ' + h(o.donnees.annee) + '</h1><div class="c27-choix"></div>' +
      '<label class="c27-q"><span class="c27-cache">Chercher une cuvée</span><input type="search" placeholder="Cuvée, domaine, cépage…" autocomplete="off" autocorrect="off" spellcheck="false"></label>' +
      '<label class="c27-s"><span class="c27-cache">Appellation</span><select></select></label></header><div class="c27-corps" tabindex="-1"></div>';
    hote.appendChild(rac);
    var choix = rac.querySelector('.c27-choix'), corps = rac.querySelector('.c27-corps'), champ = rac.querySelector('input'), sel = rac.querySelector('select');

    function tri(sansT) {
      var mots = plat(V.q).split(' ').filter(Boolean);
      return tout.filter(function (x) { return (!V.g || x.g === V.g) && (sansT || !V.t || x.t === V.t) && mots.every(function (m) { return x.q.indexOf(' ' + m) >= 0; }); });
    }
    function filtres() {
      choix.innerHTML = [['', 'Tous']].concat(FAMILLES).map(function (f) { return '<button type="button" data-k="g" data-v="' + f[0] + '" aria-pressed="' + (V.g === f[0]) + '">' + f[1] + '</button>'; }).join('');
      var l = [];
      tri(true).forEach(function (x) { if (l.indexOf(x.t) < 0) { l.push(x.t); } });
      if (V.t && l.indexOf(V.t) < 0) { l.push(V.t); }
      sel.innerHTML = '<option value="">Toutes les appellations</option>' + l.sort(function (a, b) { return a.localeCompare(b, 'fr'); }).map(function (t) { return '<option' + (t === V.t ? ' selected' : '') + '>' + h(t) + '</option>'; }).join('');
    }
    function carte(x, n) {
      return '<button type="button" class="c27-k" data-k="fiche" data-v="' + n + '"><span class="c27-im"><img src="' + h(o.base + x.p) + '" alt=""' + (o.paresse ? ' loading="lazy"' : '') + '></span>' +
        '<span class="c27-sg">' + (x.nouv ? '<b>Nouveauté</b>' : '') + (x.bio ? '<b class="c27-bio">Bio</b>' : '') + '</span>' +
        '<span class="c27-n">' + h(x.n) + point(x) + '</span><span class="c27-d">' + h(x.d) + '</span></button>';
    }
    function grille(haut) {
      filtres();
      V.l = tri();
      var s = '', titre = null;
      V.l.forEach(function (x, n) {
        var cle = x.g + x.t;
        if (cle !== titre) {
          var m = V.l.filter(function (y) { return y.g + y.t === cle; }).length, dit = {r: 'rouge', o: 'rosé', b: 'blanc'}[x.g];
          s += (titre === null ? '' : '</div>') + '<h2 style="border-color:' + TEINTES[x.c][0] + '">' + h(x.t) + '<small>' + m + ' ' + (dit || 'cuvée') + (m > 1 ? 's' : '') + '</small></h2><div class="c27-g">';
          titre = cle;
        }
        s += carte(x, n);
      });
      corps.innerHTML = s ? s + '</div>' : '<p class="c27-vide">Aucune cuvée ne correspond.<br><button type="button" class="c27-bt" data-k="tout">Voir tout le catalogue</button></p>';
      if (haut) { corps.scrollTop = 0; }
    }
    function ligne(t, v) { return v ? '<dt>' + t + '</dt><dd>' + h(v) + '</dd>' : ''; }
    function montrer(n, sens) {
      var x = V.l[n], neuve = !fiche;
      if (!x) { return; }
      V.f = n;
      if (neuve) {
        fiche = document.createElement(o.modale ? 'dialog' : 'div');
        fiche.className = 'c27-f';
        fiche.setAttribute('role', 'dialog');
        fiche.setAttribute('aria-modal', 'true');
        fiche.addEventListener('touchstart', function (e) { doigt = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, {passive: true});
        fiche.addEventListener('touchend', function (e) {
          var t = e.changedTouches[0], dx = doigt ? t.clientX - doigt[0] : 0;
          if (doigt && Math.abs(dx) > 60 && Math.abs(t.clientY - doigt[1]) < Math.abs(dx) / 2) { aller(dx < 0 ? 1 : -1); }
          doigt = null;
        });
        fiche.addEventListener('cancel', function (e) { e.preventDefault(); fermer(); });
        rac.appendChild(fiche);
      }
      fiche.setAttribute('aria-label', x.n + ', ' + TEINTES[x.c][1]);
      fiche.innerHTML = '<div class="c27-page' + (sens ? sens > 0 ? ' c27-av' : ' c27-ar' : '') + '"><div class="c27-photo"><img src="' + h(o.base + x.v) + '" alt="' + h((x.g === 'k' ? 'Cubi ' : 'Bouteille ') + x.n) + '">' + barres(x.ean) + '</div><div class="c27-txt">' +
        '<img class="c27-logo" src="' + h(o.base + x.logo) + '" alt="' + h(x.d) + '"><p class="c27-a">' + h(x.a) + '</p><h2>' + h(x.n) + point(x) + '</h2>' +
        '<p class="c27-sg">' + (x.nouv ? '<b>Nouveauté</b>' : '') + (x.bio ? '<b class="c27-bio">Agriculture biologique</b>' : '') + '</p>' +
        (x.ds ? '<p class="c27-ds">' + h(x.ds) + '</p>' : '') + '<dl>' + ligne('Domaine', x.d) + ligne('Couleur', TEINTES[x.c][1]) + ligne('Cépages', x.cep) + ligne('Accords', x.ac) +
        (x.plus || []).filter(function (y) { return y[0] !== 'Domaine'; }).map(function (y) { return ligne(h(y[0]), y[1]); }).join('') + ligne('Format', x.f) + ligne('Aussi en', x.mag) + ligne('Référence', x.ref) + (barres(x.ean) ? '' : ligne('Code-barres', x.ean)) + '</dl>' +
        (x.top || x.med ? '<p class="c27-med">' + (x.top ? '<img src="' + h(o.base + x.top) + '" alt="Top vente">' : '') + (x.med || []).map(function (m) { return '<img src="' + h(o.base + m[0]) + '" alt="' + h(m[1]) + '">'; }).join('') + '</p>' : '') +
        '</div></div><nav aria-label="Cuvées"><button type="button" data-k="aller" data-v="-1"' + (n ? '' : ' disabled') + ' aria-label="Cuvée précédente">‹</button><span>' + (n + 1) + ' sur ' + V.l.length + '</span>' +
        '<button type="button" data-k="aller" data-v="1"' + (n < V.l.length - 1 ? '' : ' disabled') + ' aria-label="Cuvée suivante">›</button></nav><button type="button" class="c27-x" data-k="retour" aria-label="Fermer la fiche">×</button>';
      if (neuve) {
        if (o.modale) { o.modale(fiche); }
        fiche.querySelector('.c27-x').focus();
      }
      // Les deux voisines sont prêtes avant qu'on les demande
      [n + 1, n - 1].forEach(function (k) { if (V.l[k]) { new Image().src = o.base + V.l[k].v; } });
    }
    function aller(s) {
      if (!V.l[V.f + s]) { return; }
      montrer(V.f + s, s);
      var b = fiche.querySelector('[data-v="' + s + '"]');
      (b.disabled ? fiche.querySelector('.c27-x') : b).focus();
    }
    function fermer() {
      if (!fiche) { return; }
      if (fiche.close && fiche.open) { fiche.close(); }
      rac.removeChild(fiche);
      fiche = null;
      // La grille revient sur la dernière cuvée vue
      var b = corps.querySelector('[data-v="' + V.f + '"]');
      if (b) {
        b.focus({preventScroll: true});
        if (String(V.f) !== ouvreur && b.scrollIntoView) { b.scrollIntoView({block: 'center'}); }
      }
    }
    rac.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-k]'), k = b && b.getAttribute('data-k'), v = b && b.getAttribute('data-v');
      if (!b) { if (fiche && e.target === fiche) { fermer(); } return; }
      if (k === 'g') { V.g = v; V.t = ''; grille(true); choix.querySelector('[data-v="' + v + '"]').focus(); }
      else if (k === 'tout') { V.g = V.t = V.q = champ.value = ''; grille(true); }
      else if (k === 'fiche') { ouvreur = v; montrer(+v); }
      else if (k === 'aller') { aller(+v); }
      else if (k === 'retour') { fermer(); }
      else if (k === 'fermer') { o.fermer(); }
    });
    champ.addEventListener('input', function () { V.q = champ.value; V.t = ''; grille(true); });
    champ.addEventListener('keydown', function (e) { if (e.key === 'Enter') { champ.blur(); } });
    sel.addEventListener('change', function () { V.t = sel.value; grille(true); });
    rac.addEventListener('keydown', function (e) {
      if (!fiche) { if (e.key === 'Escape' && o.fermer) { o.fermer(); } return; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { aller(e.key === 'ArrowRight' ? 1 : -1); e.preventDefault(); }
      else if (e.key === 'Escape') { fermer(); e.preventDefault(); }
      e.stopPropagation();
    });
    // Un visuel qui n'est pas encore sur l'iPad, sans réseau : le nom reste, sans image cassée
    rac.addEventListener('error', function (e) { if (e.target.tagName === 'IMG') { e.target.className += ' c27-sans'; } }, true);
    grille();
    return {racine: rac};
  }
  window.Catalogue = {monter: monter, images: images, barres: barres};
}());
