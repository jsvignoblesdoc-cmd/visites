/* App « Visites » : les écrans de l'app Ventes sur l'iPad (28/12/2026) : accueil, performances, clients, cuvées, fiches produit, tarifs,
   tendance, accords. Consultation seulement ; ni imports, ni réglages des cuvées, ni cuvées à commander.
   Les chiffres viennent de core/visites_ventes.py (fichier ventes.txt). Ici, rien que des sommes, parce qu'elles dépendent des filtres : la
   première partie (Calculs) suit les pages de l'app Ventes, et outils/verifier_ventes.py les compare. Ne pas changer l'un sans l'autre.
   Écrit pour Safari 12, comme app.js. */
(function (ici) {
'use strict';
var MC = ['Jan', 'Fév', 'Mars', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
var ML = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
// Les couleurs des graphiques de l'app Ventes
var GRIS = 'rgba(160,160,160,0.9)', BLEU = 'rgba(100,180,255,0.85)', PALE = 'rgba(180,180,180,0.3)', ORANGE = '#f97316', AMBRE = '#fbbf24', HAUSSE = '#10b981', BAISSE = '#f43f5e';
var METR = {ca: '#6c3483', q: '#e94560', nb: '#27ae60'}, REPS = ['#3b5998', '#e94560', '#27ae60', '#f39c12', '#9b59b6'];
var ANNEES = [BLEU, 'rgba(160,160,160,0.75)', '#8b5cf6', '#22d3ee', '#f59e0b'];
var SITS = {'En baisse': '#f59e0b', 'Perdu': '#f43f5e', 'Nouveau': '#22d3ee', 'En hausse': '#10b981', 'Stable': '#94a3b8'};
var D = null, X = {};

// ── Écrire les nombres : mêmes arrondis que Python (à égalité parfaite, le chiffre pair) ──
function fixe(v, d) {
  var a = Math.abs(v), p = Math.pow(10, d), t = Math.floor(a * p);
  return (a * Math.pow(2, d + 1)) % 1 === 0 && (a * p) % 1 === 0.5 && t % 2 === 0 ? (t / p).toFixed(d) : a.toFixed(d);
}
function nb(v, d) {
  var s = fixe(v, d || 0).split('.');
  return (v < 0 && +s.join('.') ? '−' : '') + s[0].replace(/\B(?=(\d{3})+$)/g, '\u00a0') + (s[1] ? ',' + s[1] : '');
}
function eur(v, d) { return nb(v, d) + '\u00a0€'; }
function pct(v, d) { return nb(v, d === undefined ? 1 : d).replace(/\u00a0/g, '') + '\u00a0%'; }
function sg(v, d) { return v === null ? '—' : (v > 0 ? '+' : '') + pct(v, d); }
function sge(v) { return Math.round(v) === 0 ? eur(0) : (v > 0 ? '+' : '−') + eur(Math.abs(v)); }
function pl(n, un, des) { return nb(n) + ' ' + (n < 2 ? un : des); }
function evo(a, b) { return b ? (a - b) / b * 100 : null; }
function deux(n) { return (n < 10 ? '0' : '') + n; }
function maj(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
function somme(l) { return l.reduce(function (s, v) { return s + v; }, 0); }
function clefs(o) { return Object.keys(o).map(Number); }
function max(l) { return l.length ? Math.max.apply(null, l) : 0; }

// ── Calculs ──
function poser(d) {
  D = d = d && d.finis.length ? d : null;
  X = {i: {}, fini: {}, ouvert: {}, part: [], ci: {}, ki: {}, dernier: [], fin: [], ans: []};
  if (!d) { return; }
  // Le client compté à part n'est nommé que dans les données : ce code est public. Son nom y est écrit sous une clé du même nom
  X.cle = Object.keys(d).filter(function (k) { return d[k] === k.toUpperCase(); })[0];
  X.nom = d[X.cle] || '';
  d.mois.forEach(function (m, i) { X.i[m] = i; });
  d.finis.forEach(function (i) { X.fini[i] = 1; });
  d.ouverts.forEach(function (i) { X.ouvert[i] = 1; });
  d.clients.forEach(function (c, i) { X.ci[c[0]] = i; X.part.push(!!X.nom && c[1].toUpperCase().indexOf(X.nom) >= 0); });
  d.cuvees.forEach(function (c, i) { X.ki[c.k] = i; });
  // Le dernier mois où chaque client a des ventes : tous les mois, puis les mois finis seulement
  function plusTard(l, c, m) { if (l[c] === undefined || l[c] < m) { l[c] = m; } }
  for (var j = 0; j < d.v.length; j += 5) {
    plusTard(X.dernier, d.v[j], d.v[j + 2]);
    if (X.fini[d.v[j + 2]]) { plusTard(X.fin, d.v[j], d.v[j + 2]); }
  }
  X.max = max(d.finis);
  d.finis.forEach(function (i) { var a = d.mois[i].slice(0, 4); if (X.ans.indexOf(a) < 0) { X.ans.unshift(a); } });
}
// « janvier → mars et juillet 2026 » (views/performances/reglages.py)
function periode(ms, an, noms, court) {
  var r = [], t;
  noms = noms || ML;
  ms.forEach(function (m) { if (r.length && m === r[r.length - 1][1] + 1) { r[r.length - 1][1] = m; } else { r.push([m, m]); } });
  t = r.map(function (x) { return x[0] === x[1] ? noms[x[0]] : noms[x[0]] + ' → ' + (noms === MC ? noms[x[1]].toLowerCase() : noms[x[1]]); });
  if ((noms === MC || court) && t.length > 1) { return ms.length + ' mois de ' + an; }
  return t.length ? maj(t.length < 2 ? t[0] : t.slice(0, -1).join(', ') + ' et ' + t[t.length - 1]) + ' ' + an : String(an);
}
// Les mois (0 à 11) d'une année qui sont finis et ont des ventes
function finisDe(an) { var l = []; for (var m = 0; m < 12; m++) { if (X.fini[X.i[an + '-' + deux(m + 1)]]) { l.push(m); } } return l; }
// Les ventes de ces mois d'une année, pour ces représentants (null : tous), avec ou sans le client compté à part
function ventes(an, ms, reps, sans) {
  var la = {}, o = {ca: 0, q: 0, nb: 0, cli: {}, rep: {}, mois: {}, n: 0}, v = D.v, j, c, m, x, r;
  ms.forEach(function (k) { var i = X.i[an + '-' + deux(k + 1)]; if (i !== undefined) { la[i] = k; } });
  for (j = 0; j < v.length; j += 5) {
    c = v[j]; r = v[j + 1]; m = la[v[j + 2]];
    if (m === undefined || (reps && reps.indexOf(r) < 0) || (sans && X.part[c])) { continue; }
    o.n++;
    o.ca += v[j + 4];
    o.q += v[j + 3];
    x = o.cli[c] || (o.cli[c] = {ca: 0, r: r, m: -1});
    if (v[j + 2] >= x.m) { x.r = r; x.m = v[j + 2]; }
    x.ca += v[j + 4];
    o.rep[r] = (o.rep[r] || 0) + v[j + 4];
    x = o.mois[m] || (o.mois[m] = {ca: 0, q: 0, c: {}, p: {}});
    x.ca += v[j + 4];
    x.q += v[j + 3];
    x.c[c] = 1;
    x.p[c] = (x.p[c] || 0) + v[j + 4];
  }
  o.nb = Object.keys(o.cli).length;
  o.ca /= 100;
  clefs(o.cli).forEach(function (k) { o.cli[k].ca /= 100; });
  Object.keys(o.rep).forEach(function (k) { o.rep[k] /= 100; });
  clefs(o.mois).forEach(function (k) { var y = o.mois[k]; y.ca /= 100; y.nb = Object.keys(y.c).length; y.pu = y.q > 0 ? +fixe(y.ca / y.q, 2) : 0; });
  o.pu = o.q ? o.ca / o.q : 0;
  return o;
}
function serie(o, k) { var l = []; for (var m = 0; m < 12; m++) { l.push(o.mois[m] ? o.mois[m][k] : 0); } return l; }
// Les petits clients inactifs (core/recommendations.py). L'Accueil regarde le dernier mois fini avec des ventes, Performances compte aussi le
// mois en cours : l : X.fin ou X.dernier
function petits(cli, ref, l) {
  return clefs(cli).filter(function (c) {
    var a = D.mois[l[c]], b = D.mois[ref];
    return cli[c].ca < D.petit[0] && a && (b.slice(0, 4) - a.slice(0, 4)) * 12 + (b.slice(5) - a.slice(5)) >= D.petit[1];
  });
}
// La page d'accueil (Accueil.py). f : {an, mois: [] = tous, reps: [] = tous, sans}
function accueil(f) {
  var an = f.an, av = String(an - 1), tous = finisDe(an), ms = f.mois.filter(function (m) { return tous.indexOf(m) >= 0; }), reps = f.reps.length ? f.reps : null, c = D.cours, x, o;
  if (!ms.length) { ms = tous; }
  var plein = ms.length === tous.length, mp = ms.filter(function (m) { return X.fini[X.i[av + '-' + deux(m + 1)]]; });
  o = {an: an, av: av, ms: ms, mp: mp, plein: plein, n: ventes(an, ms, reps, f.sans), p: ventes(av, mp, reps, f.sans), cours: null};
  o.pp = plein ? ventes(av, finisDe(av), reps, f.sans) : o.p;
  if (!o.pp.n) { o.pp = o.p; }
  if (c && c.m.slice(0, 4) === an && plein) {
    if (c.releve) {
      x = ventes(an, [c.m.slice(5) - 1], reps, f.sans);
      o.cours = {ca: x.ca, q: x.q, nb: clefs(x.cli).filter(function (k) { return x.cli[k].ca > 0; }).length};
    } else if (!reps) {
      o.cours = {ca: (f.sans ? c.ca2 : c.ca) / 100, q: f.sans ? c.q2 : c.q, nb: null};
    }
    if (o.cours) { o.cours.m = c.m.slice(5) - 1; o.cours.dates = c.dates; o.cours.court = c.court; }
  }
  o.faire = aTraiter(o, f);
  return o;
}
function aTraiter(o, f) {
  var l = [], n = o.n, p = o.p, av = o.av, perdus, pt, t, b;
  if (p.ca && evo(n.ca, p.ca) < -10) { l.push([0, 'u', 'CA en baisse de ' + pct(-evo(n.ca, p.ca)) + ' par rapport à ' + av, eur(n.ca) + ' contre ' + eur(p.ca), 'perf']); }
  if (p.n) {
    perdus = {};
    clefs(p.cli).forEach(function (c) { if (!n.cli[c]) { perdus[c] = p.cli[c]; } });
    pt = petits(perdus, X.max, X.fin);
    t = clefs(perdus).filter(function (c) { return pt.indexOf(c) < 0; }).sort(function (a, c) { return perdus[c].ca - perdus[a].ca; });
    if (t.length >= 2) {
      l.push([5, t.length >= 5 ? 'u' : 'w', t.length + ' clients actifs en ' + av + ' n\'ont pas commandé sur la période', eur(somme(t.map(function (c) { return perdus[c].ca; }))) + ' de CA en ' + av + ', dont ' +
        parNom(t, perdus).slice(0, 3).map(function (c) { return c[0] + ' (' + eur(c[1]) + ')'; }).join(', ') + (pt.length ? ' · ' + pt.length + ' petit(s) client(s) inactif(s) non compté(s)' : ''), 'perf']);
    }
  }
  t = o.an + '-' + deux(max(o.ms) + 1);
  b = D.objectifs.filter(function (x) { return x[0] === t && x[2] > 0 && x[3] / x[2] * 100 < 70; });
  if (b.length) { l.push([43, 'w', b.length + ' représentant(s) sous 70 % de leur objectif en ' + periode([t.slice(5) - 1], o.an, MC).toLowerCase(), '', 'accords']); }
  if (p.n) {
    Object.keys(n.rep).sort(function (x, y) { return nomRep(x) < nomRep(y) ? -1 : 1; }).forEach(function (r) {
      var q = p.rep[r] || 0, e = evo(n.rep[r], q);
      if (q >= 20000 && e <= -15) { l.push([41, 'w', nomRep(r) + ' : ' + eur(n.rep[r]) + ', ' + sg(e) + ' sur la période', eur(q) + ' sur la même période de ' + av, 'perf']); }
    });
    t = clefs(n.cli).map(function (c) { return [c, p.cli[c] ? p.cli[c].ca : 0]; }).filter(function (x) {
      return x[1] >= 20000 && evo(n.cli[x[0]].ca, x[1]) <= -15 && D.clients[x[0]][1].toUpperCase().indexOf('DIVERS') < 0;
    }).sort(function (x, y) { return evo(n.cli[x[0]].ca, x[1]) - evo(n.cli[y[0]].ca, y[1]); });
    t.slice(0, 2).forEach(function (x) {
      var c = n.cli[x[0]];
      l.push([42, 'w', D.clients[x[0]][1] + ' : ' + sg(evo(c.ca, x[1])), eur(c.ca) + ' contre ' + eur(x[1]) + ' · ' + nomRep(c.r), D.clients[x[0]][0]]);
    });
    t = clefs(n.cli).filter(function (c) { return !p.cli[c]; });
    if (t.length) { l.push([200, 'g', pl(t.length, 'nouveau client', 'nouveaux clients') + ' sur la période', eur(somme(t.map(function (c) { return n.cli[c].ca; }))) + ' de CA', 0]); }
  }
  b = D.tendance && D.tendance.mois[0];
  if (b && b.e !== null && f.jour && moisPlus(b.m, 1) === f.jour.slice(0, 7)) {
    l.push([44, 'i', 'Bilan de ' + ML[b.m.slice(5) - 1] + ' : vendu ' + sg(b.e) + ' par rapport à la prévision', 'prévu ' + nb(b.p) + ' btl, vendu ' + nb(b.r) + ' btl', 'tendance']);
  }
  return l.concat(f.faire || []).map(function (x, i) { return [x, i]; }).sort(function (a, c) { return a[0][0] - c[0][0] || a[1] - c[1]; }).map(function (x) { return x[0]; });
}
// Deux fiches du même nom comptent ensemble, comme sur l'Accueil de l'app Ventes
function parNom(l, cli) {
  var o = {};
  l.forEach(function (c) { var n = D.clients[c][1]; o[n] = (o[n] || 0) + cli[c].ca; });
  return Object.keys(o).map(function (n) { return [n, o[n]]; }).sort(function (a, b) { return b[1] - a[1]; });
}
function moisPlus(m, k) { var n = m.slice(0, 4) * 12 + (m.slice(5) - 1) + k; return Math.floor(n / 12) + '-' + deux(n % 12 + 1); }
function nomRep(r) { return +r < 0 ? '' : D.reps[r]; }
// Performances (views/performances/). f.cmp : n1, n2 ou all (comparé à l'an dernier, le graphique montre toutes les années)
function perf(f) {
  var an = f.an, av = String(an - (f.cmp === 'n2' ? 2 : 1)), reps = f.reps.length ? f.reps : null, d = max(finisDe(an)) + 1, ms = [], tous = [], o, i;
  for (i = 0; i < 12; i++) { tous.push(i); if (i < d && (!f.mois.length || f.mois.indexOf(i) >= 0)) { ms.push(i); } }
  o = {an: an, av: av, ms: ms, der: d, plein: !f.mois.length, n: ventes(an, ms, reps, false), p: ventes(av, ms, reps, false), tn: ventes(an, tous, reps, false), tp: ventes(av, tous, reps, false)};
  // Les mois pas encore finis de l'année choisie qui ont déjà des ventes
  o.cours = clefs(o.tn.mois).filter(function (m) { return !X.fini[X.i[an + '-' + deux(m + 1)]] && o.tn.mois[m].ca > 0; });
  o.sit = situations(o);
  o.proj = {ca: projection(serie(o.tn, 'ca'), serie(o.tp, 'ca'), d), q: projection(serie(o.tn, 'q'), serie(o.tp, 'q'), d)};
  return o;
}
function projection(n, p, d) {
  var f = [], i, sn = 0, sp = 0, pf, r;
  for (i = 0; i < 12; i++) { if (i < d) { sn += n[i]; sp += p[i]; } else if (p[i] > 0) { f.push(i); } }
  if (!d || !f.length || sp <= 0) { return null; }
  r = sn / sp;
  pf = somme(f.map(function (k) { return p[k]; }));
  return {fait: sn, fut: f, vals: f.map(function (k) { return p[k] * r; }), total: sn + pf * r, plein: somme(p), pf: pf};
}
function situations(o) {
  var n = o.n.cli, p = o.p.cli, s = {baisse: [], perdus: [], nouveaux: [], petits: 0}, l = {}, pt;
  clefs(p).forEach(function (c) {
    var a = n[c] ? n[c].ca : 0, b = p[c].ca, e = b > 0 ? (a - b) / b * 100 : null;
    if (b > 0 && a > 0 && -e >= 10 && -e <= 100) { s.baisse.push({c: c, n: a, p: b, e: e, r: n[c].r, perte: b - a}); }
    if (b > 0 && a <= 0) { l[c] = {ca: b, r: n[c] ? n[c].r : p[c].r}; }
  });
  pt = petits(l, X.max, X.dernier);
  s.petits = pt.length;
  s.perdus = clefs(l).filter(function (c) { return pt.indexOf(c) < 0; }).map(function (c) { return {c: c, n: 0, p: l[c].ca, r: l[c].r}; }).sort(function (a, b) { return b.p - a.p; });
  s.baisse.sort(function (a, b) { return b.perte - a.perte; });
  s.nouveaux = clefs(n).filter(function (c) { return n[c].ca > 0 && !(p[c] && p[c].ca > 0); }).map(function (c) { return {c: c, n: n[c].ca, p: 0, r: n[c].r}; }).sort(function (a, b) { return b.n - a.n; });
  return s;
}
// Ventes de bouteilles (pages/04_Cuvées.py). f : {an, cmp, coul: [] = toutes, sans}
function cuvees(f) {
  var an = f.an, av = String(an - (f.cmp === 'n2' ? 2 : 1)), k = f.sans ? 5 : 3, pc = D.pc, d = -1, o = {an: an, av: av, l: {}, coul: {}, mois: {}, q: 0, ca: 0, q1: 0, ca1: 0, nb: 0, cours: null}, j, m, a, x, i;
  var toutes = !f.coul.length || f.coul.length === D.gammes.length, tot = toutes && D.tot.length, w = D.semaine;
  function bonne(g) { return toutes || f.coul.indexOf(g) >= 0; }
  for (j = 0; j < pc.length; j += 7) { m = D.mois[pc[j + 2]]; if (m.slice(0, 4) === an && !X.ouvert[pc[j + 2]] && bonne(pc[j + 1])) { d = Math.max(d, m.slice(5) - 1); } }
  o.der = d + 1;
  if (d < 0) { return o; }
  function mois(y, i_) { x = o.mois[y] || (o.mois[y] = {q: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ca: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]}); return x; }
  o.n1 = false;
  for (j = 0; j < pc.length; j += 7) {
    if (!bonne(pc[j + 1])) { continue; }
    m = D.mois[pc[j + 2]]; a = m.slice(0, 4); i = m.slice(5) - 1;
    if (!tot) { x = mois(a); x.q[i] += pc[j + k]; x.ca[i] += pc[j + k + 1] / 100; }
    if (i > d || (a !== an && a !== av)) { continue; }
    x = o.l[pc[j]] || (o.l[pc[j]] = {i: pc[j], g: '', q: 0, ca: 0, q1: 0, ca1: 0, vu: false});
    if (a === an) {
      x.q += pc[j + k]; x.ca += pc[j + k + 1] / 100; x.g = D.gammes[pc[j + 1]]; x.vu = true;
      x = o.coul[x.g] || (o.coul[x.g] = {q: 0, ca: 0});
      x.q += pc[j + k]; x.ca += pc[j + k + 1] / 100;
    } else { x.q1 += pc[j + k]; x.ca1 += pc[j + k + 1] / 100; o.n1 = true; }
  }
  if (tot) { D.tot.forEach(function (t) { m = D.mois[t[0]]; x = mois(m.slice(0, 4)); x.q[m.slice(5) - 1] = t[k - 2]; x.ca[m.slice(5) - 1] = t[k - 1] / 100; }); }
  ['q', 'ca'].forEach(function (c) {
    if (o.mois[an]) { o[c] = somme(o.mois[an][c].slice(0, d + 1)); }
    if (o.mois[av]) { o[c + '1'] = somme(o.mois[av][c].slice(0, d + 1)); }
  });
  // Seulement les cuvées vendues cette année ; celles du mois en cours s'ajoutent, à part
  Object.keys(o.l).forEach(function (i_) { if (!o.l[i_].vu) { delete o.l[i_]; } });
  o.nb = Object.keys(o.l).length;
  if (w && w.m.slice(0, 4) === an) {
    o.cours = {m: w.m.slice(5) - 1, dates: w.dates, court: w.court, q: 0, ca: 0};
    w.l.forEach(function (y) {
      var g = D.cuvees[y[0]].g || '', q = y[f.sans ? 3 : 1], c = y[f.sans ? 4 : 2] / 100;
      if (!toutes && !f.coul.some(function (z) { return D.gammes[z] === g; })) { return; }
      o.cours.q += q; o.cours.ca += c;
      x = o.l[y[0]] || (o.l[y[0]] = {i: y[0], g: g, q: 0, ca: 0, q1: 0, ca1: 0});
      x.qc = q; x.cac = c;
    });
  }
  o.l = Object.keys(o.l).map(function (i_) { return o.l[i_]; });
  return o;
}
// Une cuvée (views/cuvees/fiche_cuvee.py) : 12 derniers mois finis, les 12 d'avant, chaque année mois par mois, ses clients
function mois12() {
  var l = {}, j, m;
  for (j = 2; j < D.pc.length; j += 7) { l[D.pc[j]] = 1; }
  l = clefs(l).sort(function (a, b) { return a - b; });
  m = l.filter(function (i) { return !X.ouvert[i]; });
  l = m.length ? m : l;
  m = [l.slice(-12), l.slice(-24, -12)];
  return m[0].length === 12 && m[1].length === 12 ? m : [m[0], []];
}
function vendues12(sans) {
  var m = mois12()[0], k = sans ? 5 : 3, o = {}, j;
  for (j = 0; j < D.pc.length; j += 7) { if (m.indexOf(D.pc[j + 2]) >= 0) { o[D.pc[j]] = (o[D.pc[j]] || 0) + D.pc[j + k]; } }
  return o;
}
function cuvee(i, sans) {
  var m = mois12(), k = sans ? 5 : 3, o = {m: m, q: 0, ca: 0, qp: 0, cap: 0, brut: 0, ans: {}, cli: {}, cours: null}, j, c, x, y;
  for (j = 0; j < D.pc.length; j += 7) {
    if (D.pc[j] !== i) { continue; }
    c = D.pc[j + 2];
    if (m[0].indexOf(c) >= 0) { o.q += D.pc[j + k]; o.ca += D.pc[j + k + 1] / 100; o.brut += D.pc[j + 3]; }
    if (m[1].indexOf(c) >= 0) { o.qp += D.pc[j + k]; o.cap += D.pc[j + k + 1] / 100; }
    y = D.mois[c].slice(0, 4);
    x = o.ans[y] || (o.ans[y] = {q: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ca: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]});
    x.q[D.mois[c].slice(5) - 1] += D.pc[j + k];
    x.ca[D.mois[c].slice(5) - 1] += D.pc[j + k + 1] / 100;
  }
  for (j = 0; j < D.qui.length; j += 5) {
    if (D.qui[j + 1] !== i) { continue; }
    c = D.qui[j + 2];
    x = o.cli[D.qui[j]] || (o.cli[D.qui[j]] = {c: D.qui[j], q: 0, ca: 0, qc: 0, der: ''});
    if (m[0].indexOf(c) >= 0) { x.q += D.qui[j + 3]; x.ca += D.qui[j + 4] / 100; } else { x.qc += D.qui[j + 3]; }
    if (D.qui[j + 3] > 0 && D.mois[c] > x.der) { x.der = D.mois[c]; }
  }
  o.cli = Object.keys(o.cli).map(function (z) { return o.cli[z]; }).filter(function (z) { return Math.abs(z.q) > 0.5 || Math.abs(z.qc) > 0.5; }).sort(function (a, b) { return b.q - a.q || b.qc - a.qc; });
  o.connu = somme(o.cli.map(function (z) { return z.q; }));
  (D.semaine ? D.semaine.l : []).forEach(function (z) { if (z[0] === i) { o.cours = {q: z[sans ? 3 : 1], ca: z[sans ? 4 : 2] / 100}; } });
  return o;
}

var calcul = {poser: poser, accueil: accueil, perf: perf, cuvees: cuvees, cuvee: cuvee, vendues12: vendues12, periode: periode, finis: finisDe, ans: function () { return X.ans; }, fixe: fixe, nb: nb, eur: eur, pct: pct, sg: sg, sge: sge,
  serie: serie, rep: nomRep, client: function (i) { return D.clients[i]; }};

// ── Écrans ──────────────────────────────────────────────────────────────────────────────────────────────
var T, V = {e: 'accueil', an: '', mois: [], reps: [], sans: false, sansc: true, cmp: 'n1', met: 'ca', metc: 'q', sel: null, tab: false, tout: false, dix: false, coul: [], dom: '', fin: false, tri: 'ca', q: {}, pli: '', sit: '',
  k: '', o: 'ventes', g: '', bm: 0, ba: 0, aan: 0, afin: false, pile: [], n: 40};
var MENU = [['accueil', 'Accueil', 'CA, à traiter, meilleurs clients'], ['perf', 'Performances', 'Évolution, projection, clients à surveiller'], ['tendance', 'Analyse tendance', 'Prévu et vendu, mois et année'],
  ['clients', 'Clients', 'En baisse, perdus, nouveaux, en hausse'], ['accords', 'Accords et objectifs', 'RFA, remises, sponsoring'], ['produits', 'Catalogue cuvées', 'Prix, clients, codes-barres, promotions'],
  ['tarifs', 'Tarifs par enseigne', 'Les prix de chaque enseigne'], ['cuvees', 'Ventes de bouteilles', 'Bouteilles et CA, hausses et baisses']];
function e(t) { return T.e(t); }
function ch(a, v, t, on) { return '<button data-a="' + a + '" data-v="' + e(v) + '" aria-pressed="' + !!on + '" class="' + (on ? 'on' : '') + '">' + t + '</button>'; }
function puces(l) { return '<div class="puces serre">' + l.join('') + '</div>'; }
function titre(t, s) { return '<h2>' + t + (s ? '<small>' + s + '</small>' : '') + '</h2>'; }
function ton(v) { return v === null || Math.abs(v) < 0.05 ? '' : v > 0 ? 'pos' : 'neg'; }
function delta(a, b) { var v = evo(a, b); return v === null ? '' : '<span class="' + ton(v) + '">' + sg(v) + '</span>'; }
function chiffres(l) { l = l.filter(Boolean); return '<div class="chiffres' + (l.length === 5 ? ' cinq' : '') + '">' + l.map(function (x) { return '<div' + (x[3] ? ' class="' + x[3] + '"' : '') + '><small>' + x[0] + '</small><b>' + x[1] + '</b>' + (x[2] ? '<em>' + x[2] + '</em>' : '') + '</div>'; }).join('') + '</div>'; }
// Une ligne qu'on touche : à gauche le nom, à droite les chiffres
function rang(a, v, t, s, d, ds) {
  return '<button class="cl lg" data-a="' + a + '" data-v="' + e(v) + '"><span><b>' + t + '</b><small>' + (s || '\u00a0') + '</small></span><em>' + d + (ds ? '<small>' + ds + '</small>' : '') + '</em></button>';
}
function nomK(i) { var c = D.cuvees[i]; return c ? e(c.nom || c.code) + T.point(c.g) : ''; }
function liste(c, dit, l) { return '<div class="sel"><select data-c="' + c + '" aria-label="' + dit + '">' + l.map(function (x) { return '<option value="' + e(x[0]) + '"' + (x[2] ? ' selected' : '') + '>' + e(x[1]) + '</option>'; }).join('') + '</select></div>'; }
function champ(id, dit) { return '<input id="' + id + '" type="search" aria-label="' + dit + '" placeholder="' + dit + '" autocomplete="off" autocorrect="off" value="' + e(V.q[id] || '') + '">'; }
function encore(l, dit) { return l.length > V.n ? '<button class="plus" data-a="v-encore">Voir les ' + dit + ' suivant' + (/s$/.test(dit) && dit !== 'clients' ? 'es' : 's') + ' (' + (l.length - V.n) + ')</button>' : ''; }
function legende(l) { return '<p class="leg">' + l.map(function (x) { return '<span><i style="background:' + x[1] + '"' + (x[2] ? ' class="' + x[2] + '"' : '') + '></i>' + x[0] + '</span>'; }).join('') + '</p>'; }

// Un graphique en barres : une ou plusieurs années côte à côte, un mois se touche pour lire ses chiffres au-dessus
// s : [{n, c, v}] de gauche à droite ; o : {x, f, ref: rang de la série comparée, cours: {i, v}, proj: {de, y, i, v}, dit}
function graphe(s, o) {
  var W = 660, H = 262, hy = 30, bas = 24, n = o.x.length, pas = W / n, k = s.length, l = Math.min((pas * 0.86) / k, 40), g = '', c = o.cours || [], p = o.proj, sel = V.sel !== null && V.sel < n ? V.sel : null, m, pts;
  m = max([1].concat.apply([1], s.map(function (y) { return y.v; }).concat([c.map(function (y) { return y.v; }), p ? p.v : []])));
  function y(v) { return hy + (H - hy - bas) * (1 - Math.max(v, 0) / m); }
  function barre(x, v, coul, encre, sombre) {
    var t = y(v), h = H - bas - t, w = l - 2, z = o.f(v);
    if (v <= 0) { return ''; }
    return '<rect x="' + x.toFixed(1) + '" y="' + t.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + coul + '"/>' +
      (w >= 13 && h > z.length * 6 + 6 ? '<text transform="translate(' + (x + w / 2 + 4).toFixed(1) + ',' + (H - bas - 5) + ') rotate(-90)" fill="' + (sombre ? '#1c1917' : encre || '#fff') + '">' + z + '</text>' : '');
  }
  [1, 2, 3].forEach(function (z) { g += '<line x1="0" x2="' + W + '" y1="' + y(m * z / 3).toFixed(1) + '" y2="' + y(m * z / 3).toFixed(1) + '" class="gl"/>'; });
  o.x.forEach(function (nom, i) {
    var x0 = i * pas + (pas - l * k) / 2, enc = c.filter(function (z) { return z.i === i; })[0], a, b, ev;
    if (i === sel) { g += '<rect x="' + (i * pas).toFixed(1) + '" y="0" width="' + pas.toFixed(1) + '" height="' + H + '" rx="6" class="gs"/>'; }
    s.forEach(function (z, j) { g += barre(x0 + j * l, enc && j === k - 1 ? 0 : z.v[i], z.c, z.t); });
    if (enc) {
      g += barre(x0 + (k - 1) * l, enc.v, ORANGE, '', true) + '<text x="' + Math.min(x0 + (k - 0.5) * l, W - 24).toFixed(1) + '" y="' + (y(Math.max(enc.v, k > 1 ? s[k - 2].v[i] : 0)) - 6).toFixed(1) + '" text-anchor="middle" fill="' + ORANGE + '">en cours</text>';
    } else if (o.ref !== undefined && k === 2) {
      a = s[1].v[i]; b = s[0].v[i];
      ev = a > 0 && b > 0 ? evo(a, b) : null;
      if (ev !== null) { g += '<text x="' + Math.min(x0 + l - 1, W - 20).toFixed(1) + '" y="' + (y(Math.max(a, b)) - 5).toFixed(1) + '" text-anchor="middle" fill="' + (ev >= 0 ? HAUSSE : BAISSE) + '">' + sg(ev, Math.abs(ev) >= 100 ? 0 : 1).replace('\u00a0', '') + '</text>'; }
    }
    g += '<text x="' + ((i + 0.5) * pas).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle" class="gx">' + nom + '</text>';
  });
  if (p) {
    pts = [[p.de, p.y]].concat(p.i.map(function (i, j) { return [i, p.v[j]]; })).map(function (z) { return [(z[0] * pas + (pas - l * k) / 2 + l * (k - 0.5)), y(z[1])]; });
    g += '<polyline points="' + pts.map(function (z) { return z[0].toFixed(1) + ',' + z[1].toFixed(1); }).join(' ') + '" class="gp"/>' + pts.slice(1).map(function (z) {
      return '<rect x="-4" y="-4" width="8" height="8" transform="translate(' + z[0].toFixed(1) + ',' + z[1].toFixed(1) + ') rotate(45)" class="gd"/>';
    }).join('');
  }
  o.x.forEach(function (nom, i) { g += '<rect x="' + (i * pas).toFixed(1) + '" y="0" width="' + pas.toFixed(1) + '" height="' + H + '" fill="transparent" data-a="v-mois" data-v="' + i + '"/>'; });
  function lu(i) {
    var enc = c.filter(function (z) { return z.i === i; })[0];
    return s.slice().reverse().map(function (z, j) { return '<b>' + z.n + '</b> ' + (enc && !j ? o.f(enc.v) + ' (en cours)' : z.v[i] ? o.f(z.v[i]) : '—') + (j && !enc && z.v[i] > 0 && s[k - 1].v[i] > 0 ? ' <span class="' + ton(evo(s[k - 1].v[i], z.v[i])) + '">' + sg(evo(s[k - 1].v[i], z.v[i])) + '</span>' : ''); }).join(' · ');
  }
  return '<div class="gr">' + legende(s.map(function (z) { return [z.n, z.c]; }).concat(c.length ? [['En cours', ORANGE]] : [], p ? [['Projection', AMBRE, 'pt-c']] : [])) +
    '<p class="lu" role="status">' + (sel === null ? 'Touchez un mois pour lire ses chiffres.' : e(o.noms ? o.noms[sel] : maj(ML[o.mm ? o.mm[sel] : sel])) + ' : ' + lu(sel)) + '</p>' +
    '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + e(o.dit) + '">' + g + '</svg>' +
    '<button class="plus" data-a="v-tab" aria-expanded="' + V.tab + '">' + (V.tab ? 'Masquer le tableau' : 'Voir en tableau') + '</button>' +
    (V.tab ? '<div class="tbl"><table><thead><tr><th></th>' + s.map(function (z) { return '<th>' + z.n + '</th>'; }).join('') + (k === 2 ? '<th>Évolution</th>' : '') + '</tr></thead><tbody>' + o.x.map(function (nom, i) {
      var enc = c.filter(function (z) { return z.i === i; })[0];
      return '<tr><th>' + nom + '</th>' + s.map(function (z, j) { return '<td>' + (enc && j === k - 1 ? '<span class="cours">' + o.f(enc.v) + '</span>' : z.v[i] ? o.f(z.v[i]) : '—') + '</td>'; }).join('') + (k === 2 ? '<td>' + (enc || !(s[1].v[i] > 0) ? '—' : delta(s[1].v[i], s[0].v[i]) || '—') + '</td>' : '') + '</tr>';
    }).join('') + '</tbody></table></div>' : '') + '</div>';
}
// Des barres couchées : [nom, valeur, écrit, couleur, valeur comparée, écart écrit]
function couchees(l, deuxieme) {
  var m = max(l.map(function (x) { return Math.max(x[1], x[4] || 0); })) || 1;
  return '<div class="bh">' + l.map(function (x) {
    return '<div><p><span>' + x[0] + '</span><b>' + x[2] + '</b>' + (x[5] || '') + '</p><i style="width:' + Math.max(x[1] / m * 100, 0).toFixed(1) + '%;background:' + x[3] + '"></i>' +
      (deuxieme ? '<i class="fin" style="width:' + Math.max((x[4] || 0) / m * 100, 0).toFixed(1) + '%;background:' + PALE + '"></i>' : '') + '</div>';
  }).join('') + '</div>';
}

// ── Les réglages en haut d'un écran ──
function f() { return {an: V.an, mois: V.mois, reps: V.reps, sans: V.sans, cmp: V.cmp, coul: V.coul, jour: T.jour(), faire: T.S.paq.faire}; }
function reglages(l) {
  var ms = finisDe(V.an), dit = V.mois.length ? periode(V.mois, V.an, MC) : periode(ms, V.an, MC), h = '';
  l.forEach(function (x) {
    if (x === 'periode') { h += '<button class="rg" data-a="v-ouvrir" data-v="periode">' + dit + ' ▾</button>'; }
    if (x === 'an') { h += X.ans.map(function (a) { return ch('v-an', a, a, a === V.an); }).join(''); }
    if (x === 'reps') { h += '<button class="rg" data-a="v-ouvrir" data-v="equipe">' + (V.reps.length ? e(V.reps.length < 3 ? V.reps.map(nomRep).join(', ') : V.reps.length + ' représentants') : 'Toute l\'équipe') + ' ▾</button>'; }
    if (x === 'sans') { h += ch('v-sans', '', 'Sans ' + e(X.nom), V.sans); }
    if (x === 'sansc') { h += ch('v-sansc', '', 'Sans ' + e(X.nom), V.sansc); }
  });
  return '<div class="puces serre rgs">' + h + '</div>';
}
var FEUILLES = {
  periode: function () {
    var ms = finisDe(V.an);
    T.feuille('Période', '<h3>Année</h3>' + puces(X.ans.map(function (a) { return ch('v-an', a, a, a === V.an); })) + '<h3>Mois (aucun choisi : toute l\'année)</h3>' +
      puces(ms.map(function (m) { return ch('v-un-mois', m, MC[m], V.mois.indexOf(m) >= 0); })) + '<h3>Trimestre</h3>' + puces([0, 1, 2, 3].filter(function (t) { return ms.some(function (m) { return Math.floor(m / 3) === t; }); }).map(function (t) { return ch('v-tri', t, 'T' + (t + 1), trimestre(t)); })) +
      '<div class="duo"><button class="bt fin" data-a="v-an-entier">Toute l\'année</button><button class="bt fort" data-a="fermer">Voir</button></div>');
  },
  equipe: function () {
    T.feuille('Représentants', '<p class="petit">Aucun choisi : toute l\'équipe.</p>' + puces(D.reps.map(function (r, i) { return ch('v-rep', i, e(r), V.reps.indexOf(i) >= 0); })) +
      '<div class="duo"><button class="bt fin" data-a="v-equipe">Toute l\'équipe</button><button class="bt fort" data-a="fermer">Voir</button></div>');
  }
};
function trimestre(t) { var l = finisDe(V.an).filter(function (m) { return Math.floor(m / 3) === t; }); return !!l.length && l.join() === V.mois.join(); }

var ECRANS = {
  accueil: function () {
    var o = accueil(f()), n = o.n, p = o.p, c = o.cours, h = reglages(['periode', 'reps', 'sans']), per = periode(o.ms, o.an, MC), v = p.ca ? evo(n.ca, p.ca) : null, dq = n.q - p.q, t, vol, prix, mm, k = V.met === 'pu' ? 'ca' : V.met, fv = k === 'ca' ? eur : nb;
    if (!n.n) { return h + '<p class="rien">Aucune vente pour cette période et ces représentants.</p>'; }
    t = periode(o.ms, o.an, ML, true) + ' : <b>' + eur(n.ca) + '</b>';
    if (v === null) { t += ' de CA facturé (pas de ventes ' + o.av + ' pour comparer).'; } else {
      t += Math.abs(v) < 2 ? ', stable par rapport à ' + o.av + ' (' + sg(v) + ').' : ', en ' + (v > 0 ? 'hausse' : 'baisse') + ' de <b class="' + ton(v) + '">' + pct(Math.abs(v)) + '</b> par rapport à ' + o.av + '.';
      if (p.q && n.q && p.pu) {
        t += ' ' + (dq >= 1 ? 'On vend ' + nb(dq) + ' bouteilles de plus' : dq <= -1 ? 'On vend ' + nb(-dq) + ' bouteilles de moins' : 'On vend autant de bouteilles');
        t += fixe(n.pu, 2) === fixe(p.pu, 2) ? ', au même prix moyen (' + eur(n.pu, 2) + ').' : ', ' + ((dq >= 0) === (n.pu > p.pu) ? 'et' : 'mais') + ' le prix moyen ' + (n.pu > p.pu ? 'monte' : 'baisse') + ' : ' + eur(n.pu, 2) + ' contre ' + eur(p.pu, 2) + '.';
        vol = dq * p.pu; prix = (n.pu - p.pu) * n.q;
      }
    }
    h += '<p class="ph">' + t + '</p>' + (vol !== undefined ? '<p class="petit">Effet volume <span class="' + (vol >= 0 ? 'pos' : 'neg') + '">' + sge(vol) + '</span> · effet prix <span class="' + (prix >= 0 ? 'pos' : 'neg') + '">' + sge(prix) + '</span></p>' : '');
    h += chiffres([['CA ' + per, eur(n.ca), p.ca ? delta(n.ca, p.ca) + ' vs ' + o.av : ''], c && [maj(ML[c.m]) + ' en cours', eur(c.ca), c.dates + ' · ' + nb(c.q) + ' bt', 'encours'], ['Bouteilles', nb(n.q), p.q ? delta(n.q, p.q) + ' vs ' + o.av : ''],
      ['Clients actifs', nb(n.nb), p.nb ? delta(n.nb, p.nb) + ' ' + p.nb + ' en ' + o.av : ''], ['Prix moyen', eur(n.pu, 2), p.pu ? delta(n.pu, p.pu) + ' ' + eur(p.pu, 2) + ' en ' + o.av : '']]);
    h += '<p class="petit">' + (o.mp.length ? 'Comparé à ' + periode(o.mp, o.av, MC).toLowerCase() : 'Pas de ventes ' + o.av + ' pour comparer') + ' · ' + e(X.nom) + ' ' + (V.sans ? 'retiré' : 'compris') + ' · CA facturé' + (c ? ' · en orange, le mois en cours, compté à part' : '') + '</p>';
    t = V.tout ? o.faire : o.faire.slice(0, 6);
    h += titre('À traiter') + (t.map(function (x) {
      var b = typeof x[4] === 'number' ? (x[4] ? ['client', x[4], 'Fiche'] : null) : ['v-ecran', x[4], 'Voir'];
      return '<div class="pt-l"><i class="' + (x[1] === 'i' ? 'i' : x[1]) + '" role="img" aria-label="' + {u: 'Urgent', w: 'À suivre', i: 'À savoir', g: 'Bonne nouvelle'}[x[1]] + '"></i><div><b>' + T.phrase(x[2]) + '</b>' + (x[3] ? '<p>' + T.phrase(x[3]) + '</p>' : '') + '</div>' +
        (b && !(b[0] === 'client' && !T.connu(b[1])) ? '<button class="bt fin" data-a="' + b[0] + '" data-v="' + b[1] + '">' + b[2] + '</button>' : '') + '</div>';
    }).join('') || '<p class="rien">Rien d\'urgent sur la période.</p>');
    if (o.faire.length > 6) { h += '<button class="plus" data-a="v-tout">' + (V.tout ? 'Voir moins' : 'Voir ' + (o.faire.length > 7 ? 'les ' + (o.faire.length - 6) + ' autres' : 'l\'autre')) + '</button>'; }
    // Mois par mois : toute l'année choisie, l'an dernier est montré en entier
    mm = o.ms.concat(o.plein ? clefs(o.pp.mois) : [], c && (k !== 'nb' || c.nb !== null) ? [c.m] : []).filter(function (m, i, l) { return l.indexOf(m) === i; }).sort(function (a, b) { return a - b; });
    h += titre('Mois par mois', o.an + ' comparé à ' + o.av) + puces([['ca', 'CA'], ['q', 'Bouteilles'], ['nb', 'Clients']].map(function (x) { return ch('v-met', x[0], x[1], k === x[0]); })) +
      graphe([{n: o.av, c: GRIS, v: mm.map(function (m) { return serie(o.pp, k)[m]; })}, {n: o.an, c: METR[k], v: mm.map(function (m) { return serie(n, k)[m]; })}],
        {x: mm.map(function (m) { return MC[m]; }), mm: mm, f: fv, ref: 0, cours: c && (k !== 'nb' || c.nb !== null) ? [{i: mm.indexOf(c.m), v: c[k]}] : [], dit: 'Mois par mois, ' + o.an + ' comparé à ' + o.av});
    t = Object.keys(n.rep).sort(function (a, b) { return n.rep[b] - n.rep[a]; });
    h += titre('Représentants', 'part du CA et évolution') + t.map(function (r, i) {
      var q = p.rep[r] || 0;
      if (/^[aà] d[eé]finir$/i.test(nomRep(r))) { return '<div class="ct"><div><b>' + e(nomRep(r)) + '</b><small>clients à rattacher à un représentant, dans l\'app Ventes</small></div><div class="prix">' + eur(n.rep[r]) + '</div></div>'; }
      return '<div class="ct"><div><b><i class="car" style="background:' + REPS[i % 5] + '"></i>' + e(nomRep(r)) + '</b><small>' + pct(n.rep[r] / (n.ca || 1) * 100) + ' du CA</small></div><div class="prix">' + eur(n.rep[r]) + '<small>' + (q > 1000 ? delta(n.rep[r], q) || '=' : 'nouveau') + '</small></div></div>';
    }).join('');
    t = clefs(n.cli).sort(function (a, b) { return n.cli[b].ca - n.cli[a].ca; }).slice(0, V.dix ? 10 : 5);
    h += titre('Meilleurs clients', per) + t.map(function (i) {
      var x = D.clients[i], q = p.cli[i] ? p.cli[i].ca : 0;
      return rang('client', x[0], e(x[1]), e([x[2], nomRep(n.cli[i].r)].filter(Boolean).join(' · ')), eur(n.cli[i].ca), q ? delta(n.cli[i].ca, q) + ' · ' + eur(q) + ' en ' + o.av : '');
    }).join('') + '<button class="plus" data-a="v-dix">' + (V.dix ? 'Voir les 5 premiers' : 'Voir les 10 premiers') + '</button>';
    return h;
  },

  perf: function () {
    var o = perf(f()), n = o.n, p = o.p, v = p.ca > 0 ? evo(n.ca, p.ca) : null, s = o.sit, per = periode(o.ms, o.an), k = V.met, h, t, pj = o.proj.ca, x, vol, prix, dq = n.q - p.q, a, b, ans, fv;
    h = reglages(['periode', 'reps']) + (X.ans.filter(function (y) { return y < o.an; }).length > 1 ? puces([['n1', 'vs ' + (o.an - 1)], ['n2', 'vs ' + (o.an - 2)], ['all', 'Toutes les années']].map(function (y) { return ch('v-cmp', y[0], y[1], V.cmp === y[0]); })) : '');
    if (!n.n) { return h + '<p class="rien">Aucune vente pour cette période et ces représentants.</p>'; }
    h += '<p class="hero"><small>' + (o.plein ? 'Chiffre d\'affaires depuis janvier' : 'Chiffre d\'affaires · ' + per) + '</small><b>' + eur(n.ca) + '</b>' + (v !== null ? ' <span class="' + (Math.abs(v) < 2 ? '' : ton(v)) + '">' + (Math.abs(v) < 2 ? 'Stable' : v > 0 ? 'En hausse' : 'En baisse') + ' · ' + sg(v) + ' · ' + sge(n.ca - p.ca) + '</span>' : '') + '</p>';
    if (p.ca <= 0 || p.q <= 0) { t = 'Pas de ventes en ' + o.av + ' sur ces mois : rien à comparer.'; } else {
      vol = dq * p.pu; prix = (n.pu - p.pu) * n.q;
      a = Math.abs(dq) < 0.5 ? 'autant de bouteilles (' + nb(n.q) + ')' : '<b class="' + (dq > 0 ? 'pos' : 'neg') + '">' + nb(Math.abs(dq)) + ' bouteilles de ' + (dq > 0 ? 'plus' : 'moins') + '</b> (' + sg(dq / p.q * 100) + ' · ' + sge(vol) + ')';
      b = 'un <b class="' + (prix >= 0 ? 'pos' : 'neg') + '">prix moyen de ' + eur(n.pu, 2) + '</b> au lieu de ' + eur(p.pu, 2) + ' (' + sg((n.pu - p.pu) / p.pu * 100) + ' · ' + sge(prix) + ')';
      t = (vol > 0 && prix < 0) || (vol < 0 && prix > 0) ? (Math.abs(vol + prix) <= 0.25 * Math.max(Math.abs(vol), Math.abs(prix)) ? 'Deux mouvements s\'annulent' : 'Deux mouvements opposés') + ' : ' + a + ', mais ' + b + '.' : maj(a) + ', et ' + b + '.';
      x = n.nb - p.nb;
      t += x ? ' Et ' + pl(Math.abs(x), 'client actif', 'clients actifs') + ' de ' + (x > 0 ? 'plus' : 'moins') + ' qu\'en ' + o.av + '.' : ' Autant de clients actifs qu\'en ' + o.av + ' (' + n.nb + ').';
    }
    h += '<p class="ph">' + t + '</p>';
    if (pj && o.plein && pj.plein > 0) {
      x = pj.plein - pj.fait;
      a = pj.fut.map(function (m) { return ML[m]; });
      b = (x - pj.pf) / pj.pf * 100;
      h += '<p class="petit">Fin ' + o.an + ' estimée à <b>' + eur(pj.total) + '</b>, soit ' + sg(evo(pj.total, pj.plein)) + ' sur ' + o.av + ' complet. ' + (x > 0 ? 'Pour égaler ' + o.av + ', il faut <b>' + eur(x) + '</b> ' + (a.length < 2 ? 'en ' + a[0] : (/^[aeiouéâ]/.test(a[0]) ? 'd\'' : 'de ') + a[0] + ' à ' + a[a.length - 1]) + ', ' + pct(Math.abs(b)) + ' de ' + (b >= 0 ? 'plus' : 'moins') + ' ' + (a.length < 2 ? 'qu\'en ' + a[0] + ' ' + o.av : 'que sur ces mois en ' + o.av) + '.' : o.av + ' complet est déjà dépassé de <b>' + eur(-x) + '</b>.') + '</p>';
    }
    x = n.nb - p.nb;
    h += chiffres([['CA', eur(n.ca), (delta(n.ca, p.ca) || '—') + ' ' + o.av + ' : ' + eur(p.ca)], ['Bouteilles', nb(n.q), (delta(n.q, p.q) || '—') + ' ' + o.av + ' : ' + nb(p.q)], ['Clients actifs', nb(n.nb), '<span class="' + ton(x) + '">' + (x > 0 ? '+' : '') + nb(x) + '</span> ' + o.av + ' : ' + nb(p.nb)], ['Prix moyen', eur(n.pu, 2), (delta(n.pu, p.pu) || '—') + ' ' + o.av + ' : ' + eur(p.pu, 2)]]);
    // Mois par mois
    fv = k === 'ca' ? eur : k === 'pu' ? function (z) { return eur(z, 2); } : nb;
    ans = V.cmp === 'all' ? X.ans.slice().reverse() : [o.av, o.an];
    x = o.proj[k];
    h += titre('Mois par mois') + puces([['ca', 'CA'], ['q', 'Bouteilles'], ['nb', 'Clients actifs'], ['pu', 'Prix moyen']].map(function (z) { return ch('v-met', z[0], z[1], k === z[0]); })) + graphe(ans.map(function (y) {
      var avant = X.ans.filter(function (z) { return z < o.an; }).indexOf(y);
      return {n: y, c: y === o.an ? BLEU : V.cmp === 'all' ? ['rgba(160,160,160,0.75)', '#8b5cf6', '#22d3ee', '#f59e0b', '#10b981'][Math.max(avant, 0) % 5] : PALE, v: serie(y === o.an ? o.tn : y === o.av ? o.tp : ventes(y, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], V.reps.length ? V.reps : null, false), k)};
    }), {x: MC, f: fv, ref: 0, cours: o.cours.map(function (m) { return {i: m, v: o.tn.mois[m][k]}; }), proj: x && V.cmp !== 'all' ? {de: o.der - 1, y: serie(o.tn, k)[o.der - 1], i: x.fut, v: x.vals} : null, dit: 'Mois par mois'});
    if (x && V.cmp !== 'all' && (k === 'q' || !o.plein)) {
      t = function (z) { return k === 'q' ? nb(z) + ' bouteilles' : eur(z); };
      h += '<p class="petit">Pointillés : fin ' + o.an + ' estimée à <b>' + t(x.total) + '</b>, soit ' + sg(evo(x.total, x.plein)) + ' sur ' + o.av + ' complet (' + t(x.plein) + ').</p>';
    }
    // Trimestres
    h += '<div class="trim">' + [0, 1, 2, 3].map(function (q) {
      var l = [3 * q, 3 * q + 1, 3 * q + 2].filter(function (m) { return m < o.der; }), c, d, z;
      if (!l.length) { return '<div class="off"><small>T' + (q + 1) + '</small><b>À venir</b></div>'; }
      c = somme(l.map(function (m) { return serie(o.tn, 'ca')[m]; })); d = somme(l.map(function (m) { return serie(o.tp, 'ca')[m]; })); z = somme(l.map(function (m) { return serie(o.tn, 'q')[m]; }));
      return '<button data-a="v-tri" data-v="' + q + '" aria-pressed="' + trimestre(q) + '" class="' + (trimestre(q) ? 'on' : '') + '"><small>T' + (q + 1) + (l.length < 3 ? ' · ' + l.length + ' mois sur 3' : '') + '</small><b>' + eur(c) + '</b><em>' + (d > 0 ? delta(c, d) + ' vs ' + eur(d) : 'rien en ' + o.av) + '</em><em>' + nb(z) + ' btl</em></button>';
    }).join('') + '</div>';
    // Par représentant
    t = Object.keys(n.rep).concat(Object.keys(p.rep)).filter(function (r, i, l) { return l.indexOf(r) === i; }).sort(function (y, z) { return (n.rep[z] || 0) - (n.rep[y] || 0) || (p.rep[z] || 0) - (p.rep[y] || 0); });
    if (t.length > 1) {
      h += titre('Par représentant', per) + legende([[o.an, BLEU], [o.av, PALE]]) + couchees(t.map(function (r) { var c = n.rep[r] || 0, d = p.rep[r] || 0; return [e(nomRep(r)), c, eur(c), BLEU, d, ' <em class="' + ton(c - d) + '">' + sge(c - d) + (d > 0 ? ' (' + sg(evo(c, d)) + ')' : '') + '</em>']; }), true);
    }
    // Clients à surveiller
    h += titre('Clients à surveiller', per + ' comparé à ' + o.av);
    [['baisse', 'En baisse', s.baisse, function (z) { return sge(-z.perte); }, s.baisse.filter(function (z) { return z.e < -30; }).length], ['perdus', 'Perdus', s.perdus, function (z) { return eur(z.p); }], ['nouveaux', 'Nouveaux', s.nouveaux, function (z) { return eur(z.n); }]].forEach(function (y) {
      var l = y[2], tt = somme(l.map(function (z) { return y[0] === 'baisse' ? -z.perte : y[0] === 'perdus' ? -z.p : z.n; })), ouvert = V.pli === y[0];
      h += '<section class="pli"><h2><button data-a="v-pli" data-v="' + y[0] + '" aria-expanded="' + ouvert + '"><span>' + l.length + ' ' + y[1].toLowerCase() + (l.length ? ' <b class="' + ton(tt) + '">' + sge(tt) + '</b>' : '') + '<small>' + ((y[4] ? 'dont ' + y[4] + ' à plus de −30 % · ' : '') +
        (y[0] === 'perdus' && s.petits ? '+ ' + pl(s.petits, 'petit non compté', 'petits non comptés') + ' · ' : '') + (l.slice(0, 3).map(function (z) { return e(D.clients[z.c][1]) + ' ' + y[3](z); }).join(' · ') || 'aucun')) + '</small></span><i aria-hidden="true">' + (ouvert ? '−' : '+') + '</i></button></h2>' +
        (ouvert ? '<div>' + l.map(function (z) { return rang('client', D.clients[z.c][0], e(D.clients[z.c][1]), e(nomRep(z.r)), y[3](z), y[0] === 'baisse' ? sg(z.e) + ' · ' + eur(z.n) + ' contre ' + eur(z.p) : ''); }).join('') + '</div>' : '') + '</section>';
    });
    return h + objectifs();
  },

  clients: function () {
    return '<div class="barre">' + champ('vq-cli', 'Chercher un client') + '</div><div id="vl">' + LISTES['vq-cli']() + '</div>';
  },

  cuvees: function () {
    var o = cuvees({an: V.an, cmp: V.cmp, coul: V.coul, sans: V.sansc}), k = V.metc, fv = k === 'q' ? nb : eur, c = o.cours, h, ans, t, g;
    h = reglages(['an', 'sansc']) + puces(D.gammes.map(function (x, i) { return ch('v-coul', i, e(x) + T.point(x), V.coul.indexOf(i) >= 0); })) + (X.ans.filter(function (y) { return y < o.an; }).length > 1 ? puces([['n1', 'vs ' + (o.an - 1)], ['n2', 'vs ' + (o.an - 2)], ['all', 'Toutes les années']].map(function (y) { return ch('v-cmp', y[0], y[1], V.cmp === y[0]); })) : '');
    if (!o.der) { return h + '<p class="rien">Aucune donnée pour ' + o.an + '.</p>'; }
    h += chiffres([['Bouteilles', nb(o.q), o.n1 && o.q1 ? delta(o.q, o.q1) + ' vs ' + o.av : ''], ['CA remisé', eur(o.ca), o.n1 && o.ca1 ? delta(o.ca, o.ca1) + ' vs ' + o.av : ''], ['Cuvées vendues', nb(o.nb), 'Jan → ' + MC[o.der - 1].toLowerCase() + ' ' + o.an], c && [maj(ML[c.m]) + ' en cours', nb(c.q) + ' bt', eur(c.ca) + ' · ' + c.dates, 'encours']]);
    if (c) { h += '<p class="petit">En orange, le mois en cours, compté à part : ' + pl(D.semaine.nb, 'import', 'imports') + ' de la semaine, ' + e(X.nom) + ' ' + (V.sansc && D.semaine[X.cle] ? 'retiré' : 'compris') + (D.semaine.manque ? '<span class="att">' + e(D.semaine.manque) + '</span>' : '') + '.</p>'; }
    h += titre('Mois par mois') + puces([['q', 'Bouteilles'], ['ca', 'CA']].map(function (x) { return ch('v-metc', x[0], x[1], k === x[0]); }));
    ans = V.cmp === 'all' ? Object.keys(o.mois).sort() : [o.av, o.an];
    h += graphe(ans.map(function (y) {
      var av = Object.keys(o.mois).sort().reverse().filter(function (z) { return z < o.an; }).indexOf(y);
      return {n: y, c: y === o.an ? BLEU : V.cmp === 'all' ? ['rgba(160,160,160,0.75)', '#8b5cf6', '#22d3ee', '#f59e0b', '#10b981'][Math.max(av, 0) % 5] : 'rgba(180,180,180,0.35)', v: o.mois[y] ? o.mois[y][k] : MC.map(function () { return 0; })};
    }), {x: MC, f: fv, ref: 0, cours: c ? [{i: c.m, v: c[k]}] : [], dit: 'Ventes par mois'});
    g = Object.keys(o.coul).filter(function (x) { return o.coul[x][k] > 0; }).sort(function (a, b) { return o.coul[b][k] - o.coul[a][k]; });
    t = somme(g.map(function (x) { return o.coul[x][k]; })) || 1;
    h += titre('Répartition par couleur') + couchees(g.map(function (x) { return [e(x), o.coul[x][k], fv(o.coul[x][k]), D.coul[x] || '#8b5cf6', 0, ' <em>' + pct(o.coul[x][k] / t * 100) + '</em>']; }));
    // Les plus fortes hausses et baisses, en bouteilles ; les cuvées arrêtées ne sont pas des baisses à surveiller
    t = o.l.filter(function (x) { return x.q1 > 0 && x.q > 0; }).sort(function (a, b) { return (b.q - b.q1) - (a.q - a.q1); });
    if (t.length) {
      [['hausse', 'Plus fortes hausses', t.filter(function (x) { return x.q > x.q1; }).slice(0, 10)], ['basse', 'Plus fortes baisses', t.filter(function (x) { return x.q < x.q1 && D.arretees.indexOf(x.i) < 0; }).reverse().slice(0, 10)]].forEach(function (y) {
        var ouvert = V.pli === y[0];
        h += '<section class="pli"><h2><button data-a="v-pli" data-v="' + y[0] + '" aria-expanded="' + ouvert + '"><span>' + y[1] + '<small>' + (y[2].slice(0, 3).map(function (x) { return nomK(x.i) + ' ' + (x.q > x.q1 ? '+' : '') + nb(x.q - x.q1); }).join(' · ') || 'aucune') + '</small></span><i aria-hidden="true">' + (ouvert ? '−' : '+') + '</i></button></h2>' + (ouvert ? '<div>' + y[2].map(function (x) {
          return rang('v-cuvee', D.cuvees[x.i].k, nomK(x.i), nb(x.q) + ' contre ' + nb(x.q1) + ' bouteilles', '<span class="' + ton(x.q - x.q1) + '">' + (x.q > x.q1 ? '+' : '') + nb(x.q - x.q1) + '</span>', sg(evo(x.q, x.q1)));
        }).join('') + '</div>' : '') + '</section>';
      });
    }
    h += titre('Cuvées', o.n1 ? o.an + ' comparé aux mêmes mois de ' + o.av : o.an) + '<div class="barre">' + champ('vq-cuv', 'Chercher une cuvée') + '</div>' + puces([['ca', 'CA'], ['q', 'Bouteilles'], ['bas', 'En baisse'], ['haut', 'En hausse'], ['nom', 'Nom']].map(function (x) { return ch('v-ordre', x[0], x[1], V.tri === x[0]); })) + '<div id="vl">' + LISTES['vq-cuv']() + '</div>';
    return h;
  },

  produits: function () {
    var doms = D.cuvees.map(function (c) { return c.dom; }).filter(function (d, i, l) { return d && l.indexOf(d) === i; }).sort(function (a, b) { return a.localeCompare(b, 'fr'); }), g = [];
    D.cuvees.forEach(function (c) { if (c.g && g.indexOf(c.g) < 0) { g.push(c.g); } });
    return '<div class="barre">' + champ('vq-pro', 'Nom, code, domaine, code-barres') + '</div>' + puces(g.sort().map(function (x) { return ch('v-pcoul', x, e(x) + T.point(x), V.pcoul === x); }).concat([ch('v-fin', '', 'Plus en vente', V.fin)])) +
      liste('v-dom', 'Domaine', [['', 'Tous les domaines']].concat(doms.map(function (d) { return [d, d, d === V.dom]; }))) + '<div id="vl">' + LISTES['vq-pro']() + '</div>';
  },

  tarifs: function () {
    var g = T.S.paq.grilles, l = Object.keys(g).sort(function (a, b) { return g[a].nom.localeCompare(g[b].nom, 'fr'); });
    if (!l.length) { return '<p class="rien">Aucun tarif déposé dans l\'app Ventes.</p>'; }
    if (!g[V.g]) { V.g = l[0]; }
    return liste('v-grille', 'Tarif', l.map(function (x) { return [x, g[x].nom, x === V.g]; })) + '<div class="barre">' + champ('vq-tar', 'Chercher une cuvée') + '</div><div id="vl">' + LISTES['vq-tar']() + '</div>';
  },

  tendance: function () {
    var t = D.tendance, b, a, h = '', l;
    if (!t || !t.mois.length) { return '<p class="rien">Pas encore assez d\'historique : il faut au moins 4 mois de ventes par cuvée.</p>'; }
    b = t.mois[V.bm] || t.mois[0];
    h += titre('Bilan du mois') + liste('v-bm', 'Mois du bilan', t.mois.map(function (x, i) { return [i, maj(ML[x.m.slice(5) - 1]) + ' ' + x.m.slice(0, 4), x === b]; })) +
      chiffres([['Prévu', nb(b.p) + ' btl', 'prévision ' + e(b.source.split(' :')[0])], ['Vendu', nb(b.r) + ' btl', 'relevé du mois'], ['Écart', sg(b.e), 'vendu par rapport au prévu'], b.deux && ['Sur deux mois', sg(b.deux[1]), 'avec ' + ML[b.deux[0].slice(5) - 1]], ['Écart par cuvée', '± ' + (b.precis === null ? '—' : nb(b.precis)) + ' %', 'en moyenne']]) +
      tableau(['Couleur', 'Prévu', 'Vendu', 'Écart', 'Même mois en ' + (b.m.slice(0, 4) - 1)], b.coul.map(function (x) { return [e(x[0]) + T.point(x[0]), nb(x[1]), nb(x[2]), ecart(x[3]), ecart(x[4])]; })) +
      '<h3>Plus gros écarts</h3>' + b.ecarts.map(function (x) { return rang('v-cuvee', x[0], nomC(x[0], x[1]), e(x[5]) || 'prévu ' + nb(x[2]) + ', vendu ' + nb(x[3]), (x[3] - x[2] > 0 ? '+' : '') + nb(x[3] - x[2]) + ' btl', x[4] === null ? 'nouvelle' : sg(x[4])); }).join('');
    l = t.mois.slice().reverse();
    h += titre('Prévu et vendu', l.length + ' derniers mois') + graphe([{n: 'Prévu', c: PALE, v: l.map(function (x) { return x.p; })}, {n: 'Vendu', c: BLEU, v: l.map(function (x) { return x.r; })}], {x: l.map(function (x) { return MC[x.m.slice(5) - 1]; }), noms: l.map(function (x) { return maj(ML[x.m.slice(5) - 1]) + ' ' + x.m.slice(0, 4); }), f: nb, ref: 0, dit: 'Prévu et vendu par mois'});
    a = t.ans[V.ba] || t.ans[0];
    if (a) {
      h += titre('Bilan annuel') + puces(t.ans.map(function (x, i) { return ch('v-ba', i, x.an, x === a); })) + chiffres([['Prévu', nb(a.tot[0]) + ' btl', pl(a.mois.length, 'mois terminé', 'mois terminés')], ['Vendu', nb(a.tot[1]) + ' btl', a.tot[2] === null ? '' : ecart(a.tot[4]) + ' vs ' + (a.an - 1)], ['Écart', sg(a.tot[3]), 'vendu par rapport au prévu'], a.moyen !== null && ['Écart moyen par mois', '± ' + nb(a.moyen) + ' %', '']]) +
        tableau(['Mois', 'Prévu', 'Vendu', 'Écart', a.an - 1], a.mois.map(function (x) { return [maj(ML[x[0].slice(5) - 1]), nb(x[1]), nb(x[2]), ecart(x[4]), x[3] === null ? '—' : nb(x[3])]; })) + tableau(['Couleur', 'Prévu', 'Vendu', 'Écart', a.an - 1], a.coul.map(function (x) { return [e(x[0]) + T.point(x[0]), nb(x[1]), nb(x[2]), ecart(x[4]), x[3] === null ? '—' : nb(x[3])]; })) +
        '<h3>Plus gros écarts de l\'année</h3>' + a.ecarts.map(function (x) { return rang('v-cuvee', x[0], nomC(x[0], x[1]), e(x[7]) || 'prévu ' + nb(x[2]) + ', vendu ' + nb(x[3]), (x[3] - x[2] > 0 ? '+' : '') + nb(x[3] - x[2]) + ' btl', sg(x[5])); }).join('');
    }
    if (t.lecons.length) { h += titre('Leçons de période', 'écart de chaque année, et la correction retenue') + t.lecons.map(function (x) { return '<div class="ct"><div><b>' + e(x[0]) + '</b><small>' + x[1].map(function (y) { return e(y[0]) + ' : ' + e(y[1]); }).join('\n') + '</small></div></div>'; }).join(''); }
    if (t.retenues.length) { h += '<p class="petit">Retenu pour la prochaine fois : ' + t.retenues.map(function (x) { return e(x[0]) + ' ' + e(x[2]) + ' en ' + ML[x[1].slice(5) - 1] + ' ' + x[1].slice(0, 4); }).join(' · ') + '</p>'; }
    return h;
  },

  accords: function () {
    var ans = D.accords.map(function (x) { return x.an; }).filter(function (a, i, l) { return l.indexOf(a) === i; }), l, s, suite = {}, h = reglages(['reps']);
    if (!ans.length) { return '<p class="rien">Aucun accord noté dans l\'app Ventes.</p>' + objectifs(); }
    if (ans.indexOf(V.aan) < 0) { V.aan = ans.indexOf(T.S.paq.jour_an) >= 0 ? T.S.paq.jour_an : ans[ans.length - 1]; }
    D.accords.forEach(function (x) { if (x.an === V.aan + 1) { suite[x.id] = 1; } });
    l = D.accords.filter(function (x) { return x.an === V.aan && (!V.reps.length || V.reps.some(function (r) { return nomRep(r) === x.rep; })); });
    s = function (k) { return somme(l.map(function (x) { return x[k]; })) / 100; };
    h += puces(ans.map(function (a) { return ch('v-aan', a, a, a === V.aan); }).concat([ch('v-afin', '', 'À reconduire pour ' + (V.aan + 1) + ' · ' + l.filter(function (x) { return !suite[x.id]; }).length, V.afin)])) +
      chiffres([['Coût des accords ' + V.aan, eur(s('cout')), s('ca') > 0 ? pct(s('cout') / s('ca') * 100) + ' du CA' : ''], ['RFA', eur(s('rfa')), ''], ['Remises PDF', eur(s('pdf')), ''], ['Sponsoring', eur(s('spo')), '']]);
    l = l.filter(function (x) { return !V.afin || !suite[x.id]; }).sort(function (a, b) { return b.cout - a.cout; });
    h += titre(pl(l.length, 'accord', 'accords')) + l.map(function (x) {
      var id = 'a' + x.an + '-' + x.id, ouvert = V.pli === id;
      return '<section class="pli"><h2><button data-a="v-pli" data-v="' + id + '" aria-expanded="' + ouvert + '"><span>' + e(x.nom) + '<small>' + e(x.dit) + (x.voir ? ' · <span class="att">' + e(x.voir) + '</span>' : '') + '</small></span><em>' + eur(x.cout / 100) + '<small>' + pct(x.pct) + ' du CA</small></em><i aria-hidden="true">' + (ouvert ? '−' : '+') + '</i></button></h2>' + (ouvert ? '<div>' +
        chiffres([['CA ' + x.an, eur(x.ca / 100), ''], ['RFA', eur(x.rfa / 100), ''], ['Remises PDF', eur(x.pdf / 100), ''], ['Sponsoring', eur(x.spo / 100), '']]) + x.l.map(function (y) { return '<div class="ct"><div><b>' + e(y[0]) + '</b><small>' + eur(y[1] / 100) + ' × ' + e(y[2]) + (y[4] ? ' · ' + e(y[4]) : '') + '</small></div><div class="prix">' + eur(y[3] / 100) + '</div></div>'; }).join('') +
        (x.notes ? '<p class="petit">Notes : ' + e(x.notes) + '</p>' : '') + (suite[x.id] ? '<p class="petit">Accord ' + (x.an + 1) + ' déjà noté.</p>' : '') + '<div class="barre"><button class="bt fin" data-a="client" data-v="' + x.id + '"' + (T.connu(x.id) ? '' : ' disabled') + '>Fiche du client</button></div></div>' : '') + '</section>';
    }).join('');
    if (D.rfa.length) { h += titre('RFA déduites en janvier', 'rajoutées au CA') + D.rfa.map(function (x) { return '<div class="ct"><div><b>' + e(x[2]) + '</b><small>RFA ' + x[0] + '</small></div><div class="prix">' + eur(x[3] / 100, 2) + '</div></div>'; }).join(''); }
    return h + objectifs();
  }
};
function nomC(k, nom) { return X.ki[k] === undefined ? e(nom) : nomK(X.ki[k]); }
function ecart(v) { return v === null ? '—' : '<span class="' + ton(v) + '">' + sg(v) + '</span>'; }
function tableau(t, l) { return '<div class="tbl"><table><thead><tr>' + t.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' + l.map(function (r) { return '<tr>' + r.map(function (x, i) { return i ? '<td>' + x + '</td>' : '<th>' + x + '</th>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
function objectifs() {
  var ms = D.objectifs.map(function (x) { return x[0]; }).filter(function (m, i, l) { return l.indexOf(m) === i; }).reverse(), m;
  if (!ms.length) { return ''; }
  m = ms.indexOf(V.om) >= 0 ? V.om : ms[0];
  return titre('Objectif du mois') + puces(ms.slice(0, 6).map(function (x) { return ch('v-om', x, MC[x.slice(5) - 1] + ' ' + x.slice(2, 4), x === m); })) + '<div class="bh obj">' + D.objectifs.filter(function (x) { return x[0] === m && (x[2] > 0 || x[4] > 0) && (!V.reps.length || V.reps.some(function (r) { return nomRep(r) === x[1]; })); }).sort(function (a, b) { return (a[1] ? 1 : 0) - (b[1] ? 1 : 0) || a[1].localeCompare(b[1], 'fr'); }).map(function (x) {
    var ca = x[2] > 0, p = ca ? x[3] / x[2] * 100 : x[5] / x[4] * 100;
    return '<div><p><span>' + e(x[1] || 'Équipe') + '</span><b class="' + (p >= 100 ? 'pos' : '') + '">' + pct(p, 0) + '</b> <em>' + (ca ? eur(x[3] / 100) + ' sur ' + eur(x[2] / 100) : nb(x[5]) + ' sur ' + nb(x[4]) + ' bouteilles') + (ca && x[4] > 0 ? ' · bouteilles ' + pct(x[5] / x[4] * 100, 0) : '') + '</em></p><u><i style="width:' + Math.min(p, 100).toFixed(1) + '%;background:' + (p >= 100 ? 'var(--bon)' : 'var(--accent)') + '"></i></u></div>';
  }).join('') + '</div>';
}

// Les listes qu'une recherche redessine sans toucher au reste de l'écran
var LISTES = {
  'vq-cli': function () {
    var q = V.q['vq-cli'] || '', P = T.S.paq, l = P.clients.filter(function (c) { return !q ? !V.reps.length || V.reps.some(function (r) { return nomRep(r) === c.rep; }) : T.trouve(q, c.nom + ' ' + c.ville + ' ' + c.code); }), h, n = function (s) { return l.filter(function (c) { return c.sit === s; }).length; }, v;
    v = l.filter(function (c) { return !V.sit || c.sit === V.sit; }).sort(function (a, b) { return V.sit === 'En baisse' ? (a.ca - a.ca_p) - (b.ca - b.ca_p) : V.sit === 'Perdu' ? b.ca_p - a.ca_p : b.ca - a.ca || b.ca_p - a.ca_p; });
    h = reglages(['reps']) + puces([ch('v-sit', '', 'Tous · ' + l.length, !V.sit)].concat(Object.keys(SITS).map(function (s) { return ch('v-sit', s, '<i class="car" style="background:' + SITS[s] + '"></i>' + s + ' · ' + n(s), V.sit === s); })));
    return h + '<p class="petit">' + maj(P.periode) + ' comparé aux mêmes mois de ' + (P.an - 1) + '</p>' + v.slice(0, V.n).map(function (c) { return rang('client', c.id, e(c.nom), '<span style="color:' + (SITS[c.sit] || 'inherit') + '">' + e(c.sit) + '</span>' + e([c.ville, c.rep].filter(Boolean).map(function (x) { return ' · ' + x; }).join('')), eur(c.ca), c.ca_p > 0 ? (c.ca > 0 ? delta(c.ca, c.ca_p) + ' · ' : '') + eur(c.ca_p) + ' en ' + (P.an - 1) : ''); }).join('') + encore(v, 'clients') + (v.length ? '' : '<p class="rien">Aucun client.</p>');
  },
  'vq-cuv': function () {
    var o = cuvees({an: V.an, cmp: V.cmp, coul: V.coul, sans: V.sansc}), q = V.q['vq-cuv'] || '', l = o.l.filter(function (x) { return !q || T.trouve(q, D.cuvees[x.i].nom + ' ' + D.cuvees[x.i].code + ' ' + (D.cuvees[x.i].dom || '')); }), ev = function (x) { return x.ca1 ? evo(x.ca, x.ca1) : null; };
    l.sort(V.tri === 'nom' ? function (a, b) { return D.cuvees[a.i].nom.localeCompare(D.cuvees[b.i].nom, 'fr'); } : V.tri === 'q' ? function (a, b) { return b.q - a.q; } : V.tri === 'ca' ? function (a, b) { return b.ca - a.ca; } : function (a, b) { a = ev(a); b = ev(b); return a === null ? (b === null ? 0 : 1) : b === null ? -1 : V.tri === 'bas' ? a - b : b - a; });
    return l.slice(0, V.n).map(function (x) {
      return rang('v-cuvee', D.cuvees[x.i].k, nomK(x.i), e(D.cuvees[x.i].code) + ' · ' + nb(x.q) + ' bt' + (x.q1 ? ' contre ' + nb(x.q1) : '') + (x.qc ? ' · <span class="cours">' + nb(x.qc) + ' en cours</span>' : ''), eur(x.ca), x.ca1 ? delta(x.ca, x.ca1) + ' · ' + eur(x.ca1) : 'nouvelle');
    }).join('') + encore(l, 'cuvées') + (l.length ? '' : '<p class="rien">Aucune cuvée trouvée.</p>');
  },
  'vq-pro': function () {
    var q = V.q['vq-pro'] || '', code = q.replace(/[\s.-]/g, ''), v = vendues12(V.sansc), l;
    code = /^\d{6,}$/.test(code) ? code : '';
    l = D.cuvees.map(function (c, i) { return i; }).filter(function (i) {
      var c = D.cuvees[i];
      if ((V.dom && c.dom !== V.dom) || (V.pcoul && c.g !== V.pcoul)) { return false; }
      if (code) { return (c.ean || []).some(function (x) { return x[0].replace(/\D/g, '').indexOf(code) >= 0; }); }
      return q ? T.trouve(q, [c.nom, c.code, c.dom, c.g, c.app, c.bio ? 'bio' : ''].concat(c.vieux || []).join(' ')) : V.fin || D.courants.indexOf(c.etat) >= 0;
    }).sort(function (a, b) { return (v[b] || 0) - (v[a] || 0) || D.cuvees[a].nom.localeCompare(D.cuvees[b].nom, 'fr'); });
    return '<p class="petit">' + pl(l.length, 'cuvée', 'cuvées') + ', les plus vendues des 12 derniers mois d\'abord</p>' + l.slice(0, V.n).map(function (i) {
      var c = D.cuvees[i];
      return rang('v-cuvee', c.k, nomK(i), e([c.code, c.dom, c.app].filter(Boolean).join(' · ')) + (D.courants.indexOf(c.etat) < 0 ? ' · <span class="neg">' + e(c.etat) + '</span>' : ''), c.p ? eur(c.p / 100, 2) : '—', v[i] ? nb(v[i]) + ' bt en 12 mois' : '');
    }).join('') + encore(l, 'cuvées') + (l.length ? '' : '<p class="rien">Aucune cuvée ne correspond.</p>');
  },
  'vq-tar': function () {
    var g = T.S.paq.grilles[V.g], an = T.S.paq.jour_an, q = V.q['vq-tar'] || '', l = Object.keys(g.prix).filter(function (k) { var c = D.cuvees[X.ki[k]]; return c && (!q || T.trouve(q, [c.nom, c.code, c.dom, c.g].join(' '))); });
    l.sort(function (a, b) { return D.cuvees[X.ki[a]].nom.localeCompare(D.cuvees[X.ki[b]].nom, 'fr'); });
    return '<p class="petit">' + pl(l.length, 'cuvée', 'cuvées') + ', prix HT de ' + an + (l.some(function (k) { return g.prix[k][1]; }) ? ', et de ' + (an + 1) + ' dessous' : '') + '</p>' + l.slice(0, V.n).map(function (k) {
      var c = D.cuvees[X.ki[k]], p = g.prix[k];
      return rang('v-cuvee', k, nomK(X.ki[k]), e([c.code, c.dom].filter(Boolean).join(' · ')), p[0] ? eur(p[0], 2) : '—', p[1] ? eur(p[1], 2) + ' en ' + (an + 1) + (p[0] && p[1] !== p[0] ? ' · ' + sg(evo(p[1], p[0])) : '') : '');
    }).join('') + encore(l, 'cuvées');
  },
  'vq': function () {
    var q = V.q.vq || '', c = T.S.paq.clients.filter(function (x) { return T.trouve(q, x.nom + ' ' + x.ville + ' ' + x.code); }), k = D.cuvees.filter(function (x) { return T.trouve(q, [x.nom, x.code, x.dom].concat(x.vieux || []).join(' ')); });
    return '<div class="sous"><h2>Clients</h2><small>' + c.length + '</small></div>' + c.slice(0, 12).map(function (x) { return rang('client', x.id, e(x.nom), e(x.ville || x.code), eur(x.ca)); }).join('') + '<div class="sous"><h2>Cuvées</h2><small>' + k.length + '</small></div>' + k.slice(0, 20).map(function (x) { return rang('v-cuvee', x.k, nomK(X.ki[x.k]), e(x.code), x.p ? eur(x.p / 100, 2) : ''); }).join('');
  }
};

// ── La fiche d'une cuvée ──
var PRODUIT = {
  ventes: function (i, o) {
    var k = V.metc, fv = k === 'q' ? nb : eur, ans = Object.keys(o.ans).sort(), s = D.semaine, c = o.cours;
    if (!ans.length) { return '<p class="rien">Aucune vente de cette cuvée dans les relevés importés.</p>'; }
    return puces([['q', 'Bouteilles'], ['ca', 'CA']].map(function (x) { return ch('v-metc', x[0], x[1], k === x[0]); }).concat([ch('v-sansc', '', 'Sans ' + e(X.nom), V.sansc)])) + graphe(ans.slice(-4).map(function (y) {
      return {n: y, c: ANNEES[(ans.length - 1 - ans.indexOf(y)) % 5], v: o.ans[y][k]};
    }), {x: MC, f: fv, ref: 0, cours: c && c[k] && s.m.slice(0, 4) === ans[ans.length - 1] ? [{i: s.m.slice(5) - 1, v: c[k]}] : [], dit: 'Ventes de la cuvée par mois et par année'}) +
      tableau(['Année', 'Bouteilles', 'CA'], ans.slice().reverse().map(function (y) { return [y, nb(somme(o.ans[y].q)), eur(somme(o.ans[y].ca))]; }));
  },
  clients: function (i, o) {
    var m = o.m[0];
    return (o.brut > 0 ? '<p class="petit">Le détail par client est connu pour ' + nb(Math.min(o.connu, o.brut)) + ' des ' + nb(o.brut) + ' bouteilles vendues de ' + ML[D.mois[m[0]].slice(5) - 1] + ' à ' + ML[D.mois[m[m.length - 1]].slice(5) - 1] + '.</p>' : '') + (o.cli.slice(0, V.n).map(function (x) {
      return rang('client', D.clients[x.c][0], e(D.clients[x.c][1]), e(D.clients[x.c][3]) + (x.der ? ' · dernier achat ' + MC[x.der.slice(5) - 1].toLowerCase() + ' ' + x.der.slice(0, 4) : ''), nb(x.q) + ' bt', eur(x.ca) + (x.q > 0.5 ? ' · ' + eur(x.ca / x.q, 2) : '') + (x.qc ? ' · <span class="cours">+' + nb(x.qc) + ' en cours</span>' : ''));
    }).join('') || '<p class="rien">Aucune vente connue par client ces 12 derniers mois.</p>') + encore(o.cli, 'clients');
  },
  prix: function (i) {
    var c = D.cuvees[i], g = T.S.paq.grilles, an = T.S.paq.jour_an, l = Object.keys(g).filter(function (x) { return g[x].prix[c.k]; }).sort(function (a, b) { return (g[b].prix[c.k][0] || 0) - (g[a].prix[c.k][0] || 0); });
    return '<div class="ct"><div><b>Prix catalogue</b><small>HT</small></div><div class="prix">' + (c.p ? eur(c.p / 100, 2) : '—') + '<small>' + (c.p1 ? eur(c.p1 / 100, 2) + ' en ' + (an - 1) : '') + '</small></div></div>' + (l.map(function (x) {
      var p = g[x].prix[c.k];
      return '<div class="ct"><div><b>' + e(g[x].nom) + '</b><small>' + (p[1] && p[0] && p[1] !== p[0] ? sg(evo(p[1], p[0])) + ' en ' + (an + 1) : '\u00a0') + '</small></div><div class="prix">' + (p[0] ? eur(p[0], 2) : '—') + '<small>' + (p[1] ? eur(p[1], 2) + ' en ' + (an + 1) : '') + '</small></div></div>';
    }).join('') || '<p class="rien">Cette cuvée n\'est dans aucun tarif d\'enseigne.</p>');
  },
  codes: function (i) {
    var c = D.cuvees[i];
    return ((c.ean || []).map(function (x) { return '<div class="ct"><div><b class="lisible">' + e(x[0]) + '</b><small>' + (x[1] ? '<span class="pos">Actuel</span>' : 'Ancien') + (x[2] ? ' · millésime ' + e(x[2]) : '') + (x[3] ? '' : ' · <span class="att">mal écrit</span>') + '</small></div></div>'; }).join('') || '<p class="rien">Aucun code-barres connu.</p>') +
      (c.vieux ? '<p class="petit">Anciens codes : ' + e(c.vieux.join(', ')) + '</p>' : '') + (c.txt ? titre('Texte pour la création produit') + '<p class="txt-c lisible">' + e(c.txt) + '</p>' : '');
  },
  promos: function (i) {
    var l = (D.promos || []).filter(function (x) { return x[0] === i; });
    return l.map(function (x) { return '<div class="ct"><div><b>' + e(x[1]) + '</b><small>' + T.dmy(x[2]) + (x[3] && x[3] !== x[2] ? ' → ' + T.dmy(x[3]) : '') + ' · ' + nb(x[4]) + ' bouteilles' + (x[5] ? ', dont ' + nb(x[5]) + ' gratuites' : '') + '</small></div><div class="prix">' + e(x[6]) + '</div></div>'; }).join('') || '<p class="rien">' + (D.promos ? 'Aucune promotion de cette cuvée dans les factures déposées.' : 'Les promotions viennent des factures Cegid, déposées dans l\'app Ventes.') + '</p>';
  }
};
function produitHtml(k) {
  var i = X.ki[k], c = D.cuvees[i], o = cuvee(i, V.sansc), m = o.m, an = T.S.paq.jour_an, h;
  h = tete(nomK(i), e([c.code, c.dom, c.app, c.fmt, c.bio ? 'Bio' : ''].filter(Boolean).join(' · ')) + (D.courants.indexOf(c.etat) < 0 ? ' · <span class="neg">' + e(c.etat) + '</span>' : ''));
  h += '<div class="menu" role="tablist" aria-label="Fiche de la cuvée">' + [['ventes', 'Ventes'], ['clients', 'Clients · ' + o.cli.length], ['prix', 'Prix'], ['codes', 'Codes'], ['promos', 'Promotions']].map(function (x) { return T.onglet('v-onglet', x[0], x[1], V.o === x[0], 'corps'); }).join('') + '</div>';
  return h + '<div class="defile" id="corps" role="tabpanel" aria-labelledby="o-' + V.o + '"><div class="corps">' + chiffres([['Vendu en ' + (m[0].length || 12) + ' mois', nb(o.q) + ' bt', m[1].length && o.qp ? delta(o.q, o.qp) + ' ' + nb(o.qp) + ' avant' : m[1].length && o.q ? 'rien les 12 d\'avant' : ''], ['CA en ' + (m[0].length || 12) + ' mois', eur(o.ca), m[1].length && o.cap ? delta(o.ca, o.cap) + ' ' + eur(o.cap) + ' avant' : ''],
    ['Prix catalogue ' + an, c.p ? eur(c.p / 100, 2) : '—', c.p && c.p1 ? delta(c.p, c.p1) + ' ' + eur(c.p1 / 100, 2) + ' en ' + (an - 1) : ''], ['Stock noté', c.stock ? nb(c.stock[0]) + ' bt' : '—', c.stock ? 'le ' + e(c.stock[2]) + (c.stock[1] ? ' · ' + nb(c.stock[1]) + ' réservées' : '') : ''],
    o.cours && [maj(ML[D.semaine.m.slice(5) - 1]) + ' en cours', nb(o.cours.q) + ' bt', eur(o.cours.ca) + ' · ' + D.semaine.dates, 'encours']]) + PRODUIT[V.o](i, o) + '</div></div>';
}

// ── L'onglet Ventes d'une fiche client ──
function clientHtml(id) {
  if (!D) { return attente(); }
  var i = X.ci[id], a, h = '', n, p, an = X.ans[0], av = String(an - 1), k = V.met === 'q' ? 'q' : 'ca', d, tous = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], g, cours;
  if (i === undefined) { return '<p class="rien">Aucune vente connue pour ce client.</p>'; }
  g = function (an_) { var o = {q: tous.map(function () { return 0; }), ca: tous.map(function () { return 0; })}, j, m; for (j = 0; j < D.v.length; j += 5) { if (D.v[j] === i) { m = D.mois[D.v[j + 2]]; if (m.slice(0, 4) === an_) { o.q[m.slice(5) - 1] += D.v[j + 3]; o.ca[m.slice(5) - 1] += D.v[j + 4] / 100; } } } return o; };
  n = g(an); p = g(av); d = max(finisDe(an)) + 1;
  cours = tous.filter(function (m) { return X.i[an + '-' + deux(m + 1)] !== undefined && !X.fini[X.i[an + '-' + deux(m + 1)]] && n[k][m] > 0; });
  h += chiffres(['ca', 'q'].map(function (x) { var y = somme(n[x].slice(0, d)), z = somme(p[x].slice(0, d)); return [x === 'ca' ? 'CA ' + periode(tous.slice(0, d), an, MC) : 'Bouteilles', x === 'ca' ? eur(y) : nb(y), z ? delta(y, z) + ' ' + (x === 'ca' ? eur(z) : nb(z)) + ' en ' + av : '']; }).concat([[av + ' complet', eur(somme(p.ca)), nb(somme(p.q)) + ' bt']]));
  h += titre('Mois par mois') + puces([['ca', 'CA'], ['q', 'Bouteilles']].map(function (x) { return ch('v-met', x[0], x[1], k === x[0]); })) + graphe([{n: av, c: PALE, v: p[k]}, {n: an, c: BLEU, v: n[k]}], {x: MC, f: k === 'ca' ? eur : nb, ref: 0, cours: cours.map(function (m) { return {i: m, v: n[k][m]}; }), dit: 'Ventes du client par mois'});
  a = D.achats[id];
  if (!a) { return h + titre('Ce qu\'il achète') + '<p class="rien">Le détail par cuvée de ce client n\'est pas connu.</p>'; }
  h += titre('Ce qu\'il achète', e(a.per) + (a.prev ? ' comparé à ' + e(a.prev) : '')) + a.l.map(function (x) {
    return x[0] < 0 ? '' : rang('v-cuvee', D.cuvees[x[0]].k, nomK(x[0]), nb(x[1]) + ' bouteilles' + (x[3] ? ' contre ' + nb(x[3]) : '') + (x[5] && a.cours ? ' · <span class="cours">+' + nb(x[5]) + ' en ' + e(a.cours[0]) + '</span>' : ''), eur(x[2] / 100), a.prev ? (x[4] > 0 ? delta(x[2], x[4]) : 'nouvelle') : '');
  }).join('');
  if (a.plus.length) { h += titre('Plus achetées', 'achetées en ' + e(a.prev)) + a.plus.map(function (x) { return x[0] < 0 ? '' : rang('v-cuvee', D.cuvees[x[0]].k, nomK(x[0]), nb(x[1]) + ' bouteilles', eur(x[2] / 100), ''); }).join(''); }
  return h;
}

// ── Le cadre ──
function attente() { return '<p class="rien">' + (T.S.ventes === 'format' ? 'Ces chiffres demandent la dernière version de l\'app : ouvrez-la une fois avec du réseau, fermez-la, rouvrez-la.' : 'Les ventes ne sont pas encore arrivées sur l\'iPad. Elles viennent avec le réseau, une fois l\'app Ventes ouverte.') + '</p>'; }
function tete(t, s, d) { return '<div class="ft"><button class="retour" data-a="retour" aria-label="Retour">‹</button><div><h1>' + t + '</h1><p>' + (s || '') + '</p></div>' + (d || '') + '</div>'; }
function ecranHtml() {
  var m = MENU.filter(function (x) { return x[0] === V.e; })[0];
  if (!D) { return tete(m[1], m[2]) + '<div class="defile" id="corps"><div class="corps">' + attente() + '</div></div>'; }
  if (X.ans.indexOf(V.an) < 0) { V.an = X.ans[0]; V.mois = []; }
  if (V.k && X.ki[V.k] !== undefined) { return produitHtml(V.k); }
  // Comme en ligne, la recherche d'un client ou d'une cuvée est en haut de l'accueil
  return tete(m[1], m[2], V.e === 'accueil' ? '<input id="vq" type="search" aria-label="Chercher un client ou une cuvée" placeholder="Client, cuvée, référence" autocomplete="off" autocorrect="off" value="' + e(V.q.vq || '') + '">' : '') +
    '<div class="defile" id="corps"><div class="corps">' + corpsHtml() + '</div></div>';
}
function corpsHtml() {
  if (V.e === 'accueil' && V.q.vq) { return LISTES.vq(); }
  return ECRANS[V.e]() + (V.e === 'accueil' ? '<p class="aide">Pour consulter : une modification se fait dans l\'app Ventes, ou depuis la fiche d\'un client en visite.</p>' : '');
}
function basculer(l, v) { var i = l.indexOf(v); if (i < 0) { l.push(v); l.sort(function (a, b) { return a - b; }); } else { l.splice(i, 1); } }
function refaire() { if (T.S.feuille && FEUILLES[T.S.feuille.type]) { FEUILLES[T.S.feuille.type](); } T.rendre(); }
var ACTIONS = {
  'v-ecran': function (v) { T.quitter(); Object.assign(V, {e: v, sel: null, tab: false, pli: '', n: 40}); V.q.vq = ''; T.S.mode = 'ventes'; T.rendre('haut'); },
  'v-cuvee': function (v) { if (X.ki[v] === undefined) { return; } T.empiler(); Object.assign(V, {k: v, o: 'ventes', sel: null, tab: false, n: 40}); T.S.cid = null; T.S.mode = 'ventes'; T.rendre('haut'); },
  'v-onglet': function (v) { V.o = v; V.sel = null; V.n = 40; T.rendre(); },
  'v-ouvrir': function (v) { T.S.feuille = {type: v}; FEUILLES[v](); },
  'v-an': function (v) { V.an = v; V.mois = []; V.sel = null; refaire(); },
  'v-an-entier': function () { V.mois = []; T.fermer(); T.rendre(); },
  'v-un-mois': function (v) { basculer(V.mois, +v); V.sel = null; refaire(); },
  'v-tri': function (v) { V.mois = trimestre(+v) ? [] : finisDe(V.an).filter(function (m) { return Math.floor(m / 3) === +v; }); V.sel = null; refaire(); },
  'v-rep': function (v) { basculer(V.reps, +v); refaire(); },
  'v-equipe': function () { V.reps = []; T.fermer(); T.rendre(); },
  'v-sans': function () { V.sans = !V.sans; T.rendre(); },
  'v-sansc': function () { V.sansc = !V.sansc; T.rendre(); },
  'v-cmp': function (v) { V.cmp = v; T.rendre(); },
  'v-met': function (v) { V.met = v; T.rendre(); },
  'v-metc': function (v) { V.metc = v; T.rendre(); },
  'v-mois': function (v) { V.sel = V.sel === +v ? null : +v; T.rendre(); },
  'v-tab': function () { V.tab = !V.tab; T.rendre(); },
  'v-tout': function () { V.tout = !V.tout; T.rendre(); },
  'v-dix': function () { V.dix = !V.dix; T.rendre(); },
  'v-pli': function (v) { V.pli = V.pli === v ? '' : v; T.rendre(); },
  'v-coul': function (v) { basculer(V.coul, +v); V.n = 40; T.rendre(); },
  'v-pcoul': function (v) { V.pcoul = V.pcoul === v ? '' : v; V.n = 40; T.rendre(); },
  'v-fin': function () { V.fin = !V.fin; T.rendre(); },
  'v-ordre': function (v) { V.tri = v; V.n = 40; T.rendre(); },
  'v-sit': function (v) { V.sit = v; V.n = 40; T.rendre(); },
  'v-encore': function () { V.n += 60; T.rendre(); },
  'v-ba': function (v) { V.ba = +v; T.rendre(); },
  'v-aan': function (v) { V.aan = +v; T.rendre(); },
  'v-afin': function () { V.afin = !V.afin; T.rendre(); },
  'v-om': function (v) { V.om = v; T.rendre(); }
};
var CHOIX = {'v-dom': function (v) { V.dom = v; V.n = 40; }, 'v-grille': function (v) { V.g = v; V.n = 40; }, 'v-bm': function (v) { V.bm = +v; V.sel = null; }};
if (typeof document !== 'undefined') { document.addEventListener('change', function (ev) { var c = ev.target.getAttribute && ev.target.getAttribute('data-c'); if (CHOIX[c]) { CHOIX[c](ev.target.value); T.rendre(); } }); }
// Les chiffres du code-barres actuel d'une cuvée, ou « » : jamais un ancien
function ean(k) {
  var i = D ? X.ki[k] : undefined, a = i === undefined ? null : (D.cuvees[i].ean || []).filter(function (x) { return x[1]; })[0];
  return a ? a[0].replace(/\D/g, '') : '';
}
ici.Ventes = {V: V, ean: ean, brancher: function (t) { T = t; }, poser: poser, pret: function () { return !!D; }, ecran: ecranHtml, client: clientHtml, actions: ACTIONS, feuilles: FEUILLES, calcul: calcul,
  // Le texte pour la création produit, sans le prix : il est celui du client, app.js l'ajoute
  texte: function (k) { var i = D ? X.ki[k] : undefined; return (i !== undefined && D.cuvees[i].txt) || ''; },
  chercher: function (id, v) { V.q[id] = v; V.n = 40; var z = document.querySelector(id === 'vq' ? '#corps .corps' : '#vl'); if (z) { z.innerHTML = id === 'vq' ? corpsHtml() : LISTES[id](); } }};
})(typeof window === 'undefined' ? exports : window);
