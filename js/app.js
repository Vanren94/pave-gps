// Pavé : application. Vues : explorer, fiche, choix (d'un départ ou d'une arrivée), trajet, guidage, arrivee.
import { chargerDonnees } from './donnees.js';
import { creerCarte } from './carte.js';
import { appliquerTheme, SOUS, DESSUS, NOMS_SERRES, NOMS_ESPACES } from './style.js';
import { Reseau, MODES, phrase, vers, lieuDit } from './itineraire.js';
import { Recherche, CATEGORIES, horaires, norm } from './recherche.js';
import { Guidage, Simulateur } from './guidage.js';
import { Voix } from './voix.js';
import { dessin } from './manoeuvres.js';
import { svg } from './icones.js';
import { FAMILLES } from './palette.js';
import { versLocal, versLonLat, cap, ecart } from './geo.js';
import { distance, duree, heure, plaque, co2, echapper as h } from './formats.js';
import { pageSources, noteZfe } from './sources.js';
import { I } from './dessins.js';

const maplibregl = globalThis.maplibregl, $ = (id) => document.getElementById(id), corps = document.body;
const dansZone = (x, y) => Math.abs(x) < 3250 && Math.abs(y) < 2740;
const E = { vue: 'chargement', mode: 'voiture', position: null, depart: null, arrivee: null, trajets: [], choisi: 0, cible: 'arrivee', resultats: [], actif: -1, relief: true, nuit: false, nav: null, manuel: false, categorie: null, attenue: false };
let map, cubes, poser, ligne, point, R, rech, voix;

const memoire = { // préférences gardées dans le navigateur, quand il le permet
  lire(c, d) { try { return JSON.parse(localStorage.getItem('pave.' + c)) ?? d; } catch { return d; } },
  ecrire(c, v) { try { localStorage.setItem('pave.' + c, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
  vider() { try { for (const c of Object.keys(localStorage)) if (c.startsWith('pave.')) localStorage.removeItem(c); } catch { /* rien a effacer */ } },
};
const jeton = (l) => `<span class="jeton" style="--t:${l.type === 'moi' ? '#1F55D6' : FAMILLES[l.g] || FAMILLES.service}">${svg(l.ic || 'repere')}</span>`;
const mobile = () => innerWidth <= 760, bas = () => innerHeight < 520;
const enMode = (m) => (m === 'voiture' ? 'en voiture' : m === 'velo' ? 'à vélo' : 'à pied'), modele = () => (E.mode === 'pied' ? 'pieton' : E.mode);

// ---------------------------------------------------------------- Messages
let finMessage = 0;
function message(texte, action = null, ms = 6500) {
  const m = $('message'); m.textContent = texte; m.hidden = false;
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.className = 'lien'; b.textContent = action[0]; b.onclick = () => { m.hidden = true; action[1](); }; m.append(' ', b); }
  clearTimeout(finMessage); finMessage = setTimeout(() => { m.hidden = true; }, ms);
}

// ---------------------------------------------------------------- Vues et bouton retour
function vue(v) {
  E.vue = v; corps.dataset.vue = v;
  $('panneau').hidden = !['fiche', 'trajet', 'arrivee'].includes(v); $('retour').innerHTML = v === 'explorer' ? I.logo : I.retour; nommer($('retour'), v === 'explorer' ? 'Revoir toute la ville' : 'Retour');
  $('guidage').hidden = $('tableau').hidden = $('son').hidden = $('apercu').hidden = v !== 'guidage'; $('position').hidden = v === 'guidage';
  if (v !== 'guidage') $('rue-actuelle').hidden = $('vitesse').hidden = $('recentrer').hidden = true;
  map.setPaintProperty('trajet-dessus', 'line-opacity', v === 'trajet' ? 1 : DESSUS); if (v !== 'explorer' && v !== 'chargement') jalon();
}
const nommer = (b, t) => { b.setAttribute('aria-label', t); b.title = t; };
function jalon() { try { if (!history.state?.pave) history.pushState({ pave: 1 }, ''); } catch { /* historique indisponible */ } } // le bouton retour du navigateur revient d'une vue, il ne quitte pas l'application
function surRetour() {
  if (E.vue === 'explorer') return;
  if (E.nav) { jalon(); return message('Arrêter le guidage ?', ['Arrêter', quitter]); }
  retour(); if (E.vue !== 'explorer') jalon();
}
function retour() {
  fermerResultats();
  if (E.vue === 'choix' && E.trajets.length && E.depart && E.arrivee) { E.cible = 'arrivee'; return vue('trajet'); }
  if (E.vue === 'trajet' && E.arrivee) return ouvrir(E.arrivee, false);
  if (E.vue !== 'explorer') return explorer(); if (E.categorie) puces(null);
}
function accueil() { // toute la boucle de la Marne, sans laisser voir le bord de la carte
  const L = innerWidth, H = innerHeight; return L < H ? { center: [2.4925, 48.7965], zoom: Math.max(13.2, 13.35 + Math.log2(H / 844)), pitch: 40 } : { center: [2.4925, 48.7952], zoom: Math.max(13.3, 13.98 + Math.log2(Math.max(L / 1280, H / 800))), pitch: 43 };
}
function explorer() {
  const avant = E.vue; arreter(); Object.assign(E, { depart: null, arrivee: null, trajets: [], cible: 'arrivee' }); vue('explorer'); if (['guidage', 'arrivee'].includes(avant)) map.easeTo({ bearing: 0, pitch: E.relief ? 48 : 0, zoom: Math.min(map.getZoom(), 16.6), duration: E.manuel ? 0 : 900 }); // après un trajet, la carte revient au nord
  $('champ').value = ''; $('champ').placeholder = 'Où allez-vous ?'; $('effacer').hidden = true; fermerResultats(); puces(null);
  cubes.choisir(null); cubes.drapeau = null; cubes.discret = 1; for (const s of ['trajet', 'variantes', 'fleche', 'reperes', 'bulles']) poser(s); degager(null); afficherPosition();
}

// ---------------------------------------------------------------- Cadrage de la carte
const SANS = { top: 0, bottom: 0, left: 0, right: 0 };
function marges(fort = false) { // place prise par les panneaux
  if (mobile() && !bas()) return { top: E.vue === 'trajet' ? 60 : 130, bottom: E.categorie ? innerHeight * 0.4 + 20 : E.vue === 'explorer' ? 40 : Math.min(innerHeight * 0.58, $('panneau').offsetHeight || 300) + 16, left: 40, right: 76 };
  return { top: bas() ? 30 : 80, bottom: bas() ? 30 : 70, left: E.vue === 'explorer' && !fort ? 24 : Math.min(440, innerWidth * 0.52), right: 120 };
}
function sansMarge() { const p = map.getPadding(); if (p.top || p.bottom || p.left || p.right) map.jumpTo({ center: map.unproject([innerWidth / 2, innerHeight / 2]), padding: SANS }); } // la marge du guidage ne doit pas s'ajouter aux cadrages suivants
const decale = () => { const m = marges(); return [(m.left - m.right) / 2, (m.top - m.bottom) / 2]; };
function cadrer(pts, { pitch = E.relief ? 40 : 0, maxZoom = 17, marge = null } = {}, fort = false) { // cadre exactement des points dans la zone libre, perspective comprise
  sansMarge(); const m = marge || marges(fort), t = map.transform.clone(), LL = pts.map(([x, y]) => maplibregl.LngLat.convert(versLonLat(x, y)));
  const W = Math.max(60, innerWidth - m.left - m.right), H = Math.max(60, innerHeight - m.top - m.bottom), but = [m.left + W / 2, m.top + H / 2], X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]);
  t.setBearing(0); t.setPitch(pitch); t.setCenter(maplibregl.LngLat.convert(versLonLat((Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2))); t.setZoom(14);
  for (let k = 0; k < 9; k++) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const l of LL) { const q = t.locationToScreenPoint(l); a = Math.min(a, q.x); b = Math.min(b, q.y); c = Math.max(c, q.x); d = Math.max(d, q.y); }
    t.setCenter(t.screenPointToLocation(new maplibregl.Point(innerWidth / 2 + (a + c) / 2 - but[0], innerHeight / 2 + (b + d) / 2 - but[1])));
    t.setZoom(Math.max(12, Math.min(maxZoom, t.zoom + Math.log2(Math.min(W / Math.max(30, c - a), H / Math.max(30, d - b))) * 0.85)));
  }
  map.easeTo({ center: t.center, zoom: t.zoom, pitch, bearing: 0, duration: E.manuel ? 0 : 900 });
}

// ---------------------------------------------------------------- Recherche
function centre() { if (E.position?.reelle) return E.position; const c = map.getCenter(), [x, y] = versLocal(c.lng, c.lat); return { x, y }; }
function listerResultats(l, entete = '', distances = !!E.position?.reelle) {
  E.resultats = l; E.actif = -1; const u = $('resultats'), c = centre();
  const vide = '<li class="entete" role="presentation">Rien à Saint-Maur ni autour. Vérifiez l\'orthographe, ou essayez le nom de la rue seul.</li>';
  u.innerHTML = (entete ? `<li class="entete" role="presentation">${h(entete)}</li>` : '') + (l.map((r, i) => `<li role="option" id="r${i}" aria-selected="false" data-i="${i}">${jeton(r)}<span class="lignes"><b>${h(r.titre)}</b><span>${h(sousTitre(r)).replace(/Saint-Maur/g, '<i>$&</i>')}</span></span>${distances && r.x != null ? `<span class="loin">${distance(r.d ?? Math.hypot(r.x - c.x, r.y - c.y))}</span>` : ''}</li>`).join('') || (entete ? '' : vide));
  u.hidden = false; u.scrollTop = 0; $('colonne').classList.toggle('liste', !E.categorie); $('champ').setAttribute('aria-expanded', 'true'); if (E.vue === 'fiche') $('panneau').hidden = true; // l'ancienne fiche ne reste pas sous les nouveaux résultats
}
function sousTitre(r) {
  if (r.type === 'moi') return r.sous; if (r.note) return `${r.commune}. ${r.note}.`;
  if (r.type === 'arret') return `Arrêt de bus${r.lignes ? ', lignes ' + r.lignes.split(/[ ,;]+/).slice(0, 5).join(', ') : ''}`;
  if (r.type === 'quartier') return r.genre;
  if (r.type === 'lieu') return [r.genre, r.adresse, r.commune === 'Saint-Maur-des-Fossés' ? 'Saint-Maur' : r.commune].filter(Boolean).join(', '); return `${r.cp ? r.cp + ' ' : ''}${r.commune || ''}`;
}
function fermerResultats() { $('resultats').hidden = true; $('colonne').classList.remove('liste'); $('champ').setAttribute('aria-expanded', 'false'); E.actif = -1; if (E.vue === 'fiche') $('panneau').hidden = false; }
function suggestions(entete = '') {
  const fav = memoire.lire('favoris', []).map((f) => ({ ...f, ic: 'etoile' })), rec = memoire.lire('recents', []).filter((r) => !fav.some((f) => f.titre === r.titre)).slice(0, 4);
  const noms = ['Mairie de Saint-Maur-des-Fossés', 'Gare du Parc de Saint-Maur', 'Gare de Saint-Maur-Créteil', 'Théâtre du Rond-Point Liberté', 'Stade Adolphe Chéron', 'Gare de La Varenne-Chennevières'];
  const sug = noms.map((n) => rech.r.lieux.findIndex((l) => l[0] === n)).filter((i) => i >= 0).map((i) => rech.lieu(i)), l = [...fav, ...rec, ...sug].filter((x) => !['depart', 'arrivee2'].includes(E.cible) || ![E.arrivee, E.depart].some((y) => y && y.titre === x.titre)).filter((x, i, t) => t.findIndex((y) => y.titre === x.titre) === i).slice(0, Math.max(6, fav.length + 2));
  if (E.cible === 'depart' && !E.gpsBloque) l.unshift({ type: 'moi', titre: 'Ma position', sous: 'Utiliser la localisation de l\'appareil', ic: 'repere' }); listerResultats(l, entete);
}
function saisir() {
  const t = $('champ').value; $('effacer').hidden = !t; puces(null); if (norm(t).length < 2) return suggestions(E.cible === 'depart' ? 'D\'où partez-vous ?' : '');
  const r = rech.chercher(t, centre(), 8); E.approche = r.ignore; const m = r.ignore || r.approche; listerResultats(r, m ? `Rien d'exact avec « ${m} ». Ce qui s'en rapproche :` : '');
}
async function choisirResultat(i) {
  const r = E.resultats[i]; if (!r) return; fermerResultats(); $('champ').blur();
  if (r.type === 'moi') { const p = await localiser(); if (!p) return demanderDepart(E.refus); E.depart = maPosition(p); return preparer(); }
  memoire.ecrire('recents', [r, ...memoire.lire('recents', []).filter((x) => x.titre !== r.titre)].slice(0, 8).map(({ d, score, ...x }) => x)); puces(null);
  if (E.cible === 'depart') { E.depart = r; return E.arrivee ? preparer() : demanderArrivee(); } if (E.cible === 'arrivee2') { E.arrivee = r; return preparer(); } ouvrir(r);
}
function attenuer(oui) { // autres lieux masqués pendant qu'une catégorie est choisie
  if (E.attenue === oui) return; E.attenue = oui; for (const l of ['poi', 'poi-modele', 'poi-monument', 'bus']) map.setLayoutProperty(l, 'visibility', oui ? 'none' : 'visible'); cubes.discret = oui ? 0.5 : 1; $('colonne').classList.toggle('cat', oui); map.triggerRepaint();
}
function puces(cle) { E.categorie = cle; attenuer(!!cle); for (const b of $('categories').children) b.setAttribute('aria-pressed', String(b.dataset.cle === cle)); if (!cle && E.vue === 'explorer') poser('reperes'); }
function categorie(cle) {
  if (E.categorie === cle) { fermerResultats(); return puces(null); }
  const p = centre(), l = rech.categorie(cle, p, 25), c = CATEGORIES.find((x) => x.cle === cle); puces(cle); listerResultats(l, E.position?.reelle ? 'Les plus proches de vous' : 'Les plus proches du centre de la carte', true);
  poser('reperes', l.map((r, i) => point(r.x, r.y, { ic: `${c.g}-${r.ic}`, nom: r.titre, t: i < 8 ? 1.25 : 1, o: i, i: r.i }))); if (l.length) cadrer([...l.slice(0, mobile() ? 4 : 7).map((r) => [r.x, r.y]), [p.x, p.y]], { maxZoom: 16.4 }, true);
}

// ---------------------------------------------------------------- Accès à un lieu et choix du départ
function acces(l, mode) { // rues par lesquelles on peut arriver à ce lieu
  const P = l.voie || l.type === 'moi' ? [R.accrocher(l.x, l.y, mode, l.voie || '')] : R.candidats(l.x, l.y, mode); if (!P[0]) P[0] = R.accrocher(l.x, l.y, mode);
  return P.filter(Boolean).map((p) => Object.assign(p, { ox: l.x, oy: l.y }));
}
function relier(D, F, mode) { const A = acces(D, mode), B = acces(F, mode); return A.length && B.length ? R.relier(A, B, mode) : null; }
const maPosition = (p) => ({ type: 'moi', titre: 'Ma position', x: p.x, y: p.y, ic: 'repere' });
function demanderDepart(entete = 'D\'où partez-vous ?') { E.cible = 'depart'; vue('choix'); $('champ').value = ''; $('effacer').hidden = true; $('champ').placeholder = 'D\'où partez-vous ?'; suggestions(entete); if (!mobile()) $('champ').focus({ preventScroll: true }); }
function demanderArrivee() { E.cible = 'arrivee2'; vue('choix'); $('champ').value = ''; $('effacer').hidden = true; $('champ').placeholder = 'Où allez-vous ?'; suggestions(); if (!mobile()) $('champ').focus({ preventScroll: true }); }
async function yAller(l) { // le départ est la vraie position ; à défaut, on le demande, on ne l'invente pas
  E.arrivee = l; if (E.depart && Math.hypot(E.depart.x - l.x, E.depart.y - l.y) > 25) return preparer();
  const p = E.position?.reelle ? E.position : await localiser(true); if (E.arrivee !== l || E.vue !== 'fiche') return; if (p) { E.depart = maPosition(p); return preparer(); } demanderDepart(E.refus);
}

// ---------------------------------------------------------------- Fiche d'un lieu
function reserver() { // points invisibles sur le bâtiment choisi et sur ce qu'il cache derrière lui : les numéros voisins ne s'y posent pas
  const b = cubes.batChoisi, q = cubes.monChoisi, k = q ? cubes.mod.noms.indexOf(q.mod) : -1, d = q && cubes.mod.dims[k], [x, y, a, hx, hy, z] = q ? [q.x, q.y, q.a, (d[0] / 2) * q.e, (d[1] / 2) * q.e, cubes.mod.hauts[k] * q.e] : b ? [b.x, b.y, b.a, b.w / 2, b.d / 2, b.h + 2] : [0, 0, 0, 0, 0, 0], o = []; if (hx < 4) return o;
  const C = E.relief && cubes.cam, haut = C ? Math.min(z, C[2] * 0.5) : 0, ombre = haut / ((C?.[2] || 1) - haut), poserEn = (X, Y) => { o.push(point(X, Y, { ic: 'vide', nom: '' })); if (!haut) return; const dx = (X - cubes.cx - C[0]) * ombre, dy = (Y - cubes.cy - C[1]) * ombre, pas = Math.min(6, Math.ceil(Math.hypot(dx, dy) / 8)); for (let s = 1; s <= pas; s++) o.push(point(X + (dx * s) / pas, Y + (dy * s) / pas, { ic: 'vide', nom: '' })); };
  const n = Math.min(4, Math.ceil(hx / 7)), m = Math.min(4, Math.ceil(hy / 7)); for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const u = (i / n) * hx * 0.9, v = (j / m) * hy * 0.9; poserEn(x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)); } return o;
}
function reperer(l) { E.reperes = l; poser('reperes', [...l, ...reserver()]); } // le lieu choisi, et la place de son bâtiment
function regarder() { const v = ['fiche', 'choix', 'arrivee']; if (v.includes(E.vue) && (cubes.batChoisi || cubes.monChoisi)) map.once('render', () => { if (v.includes(E.vue)) reperer(E.reperes || []); }); } // le point de vue a changé
function rueEntiere(l) { // tous les tronçons de la rue, de proche en proche : on montre la rue et pas seulement un point
  const n = l.voie, g = R.g, ici = R.accrocher(l.x, l.y, 'pied', n), bouts = (e) => [[g.nx[g.ea[e]] / 10, g.ny[g.ea[e]] / 10], [g.nx[g.eb[e]] / 10, g.ny[g.eb[e]] / 10]]; if (!n || !ici || R.nom(ici.e) !== n) return [];
  const meme = []; for (let e = 0; e < R.n; e++) if (R.nom(e) === n) meme.push(e); const pris = new Set([ici.e]), file = [ici.e];
  while (file.length) { const P = bouts(file.pop()); for (const e of meme) if (!pris.has(e) && bouts(e).some((p) => P.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 60))) { pris.add(e); file.push(e); } }
  return [...pris].map((e) => R.points(2 * e));
}
const estFavori = (l) => memoire.lire('favoris', []).some((f) => f.titre === l.titre && Math.hypot(f.x - l.x, f.y - l.y) < 30);
function ouvrir(l, bouger = true) {
  E.arrivee = l; E.cible = 'arrivee'; vue('fiche'); fermerResultats(); $('champ').value = l.titre; $('effacer').hidden = false; const zone = l.type === 'quartier', rue = l.type === 'voie' ? rueEntiere(l) : []; cubes.choisir(zone || rue.length ? null : l.x, l.y, l.bat); cubes.drapeau = null; cubes.discret = 1;
  for (const s of ['trajet', 'bulles']) poser(s); poser('variantes', rue.map((P) => ligne(P, { r: 1 }))); degager(null); reperer([point(l.x, l.y, { ic: `choisi-${l.ic === 'etoile' ? 'repere' : l.ic || 'repere'}`, nom: '', ...(cubes.monChoisi ? { bas: 1 } : {}) })]);
  const infos = [], H = l.hor ? horaires(l.hor) : null, lignes = (l.lignes || '').split(/[ ,;]+/).filter(Boolean), dep = E.position?.reelle ? maPosition(E.position) : E.depart, m = dep && relier(dep, l, E.mode), it = m && R.itineraire(m.A, m.B, E.mode);
  if (it) infos.push([E.mode === 'voiture' ? 'volant' : E.mode === 'velo' ? 'velo' : 'pieton', `<span><strong>${duree(it.duree)}</strong> ${enMode(E.mode)}, ${distance(it.distance)} depuis ${h(dep.type === 'moi' ? 'votre position' : lieuDit(dep.titre))}</span>`]);
  if (H) infos.push(['recent', H.semaine ? `<details><summary class="${H.ouvert ? 'ouvert' : 'ferme'}">${H.texte}</summary><table>${H.semaine.map(([j, x]) => `<tr><td>${j}</td><td>${x}</td></tr>`).join('')}</table></details>` : `<span class="ouvert">${H.texte}</span>`]);
  if (lignes.length) infos.push(['bus', `<span class="lignebus">${lignes.map((x) => `<b>${h(x)}</b>`).join('')}</span>`]); if (l.adresse) infos.push(['repere', `<span>${h(l.adresse)}, ${h(l.commune)}</span>`]);
  if (l.cuisine) infos.push(['couverts', `<span>${h(l.cuisine)}</span>`]); if (l.places) infos.push([l.ic, `<span>${l.places} places</span>`]); if (l.pmr === 1) infos.push(['fauteuil', '<span>Accessible en fauteuil roulant</span>']);
  const quoi = zone ? l.genre : l.type === 'lieu' ? l.genre || l.commune : l.type === 'arret' ? 'Arrêt de bus' : l.type === 'point' ? 'Point choisi sur la carte' : `${l.cp ? l.cp + ' ' : ''}${l.commune}`;
  $('panneau').innerHTML = `<div class="fiche"><header>${jeton(l)}<div><h2>${h(l.titre)}</h2><p>${h(quoi)}</p></div><button type="button" class="nu etoile" aria-pressed="${estFavori(l)}">${svg('etoile')}</button><button type="button" class="nu fermer">${I.fermer}</button></header>
    ${l.note ? `<p class="avis">${h(l.note)}.</p>` : ''}${infos.length ? `<ul class="infos">${infos.map(([i, x]) => `<li>${svg(i)}${x}</li>`).join('')}</ul>` : ''}
    <div class="actions"><button type="button" class="bouton principal" id="aller">Y aller</button><button type="button" class="bouton" id="partir">Partir d'ici</button></div></div>`;
  const p = $('panneau'), et = p.querySelector('.etoile'), f = p.querySelector('.fermer'); p.scrollTop = 0; nommer(f, 'Fermer'); nommer(et, 'Garder dans les favoris'); f.onclick = explorer;
  et.onclick = () => { const oui = !estFavori(l), { d, score, ...x } = l, autres = memoire.lire('favoris', []).filter((y) => y.titre !== l.titre); memoire.ecrire('favoris', oui ? [x, ...autres].slice(0, 12) : autres); et.setAttribute('aria-pressed', String(oui)); };
  $('aller').onclick = () => yAller(l); $('partir').onclick = () => { E.depart = l; E.arrivee = null; demanderArrivee(); };
  if (bouger && rue.length) requestAnimationFrame(() => cadrer(rue.flat(), { maxZoom: 17.2, pitch: E.relief ? 45 : 0 }));
  else if (bouger) requestAnimationFrame(() => map.easeTo({ center: versLonLat(l.x, l.y), zoom: zone ? (l.genre === 'Commune' ? 14.3 : 15.4) : Math.max(map.getZoom(), 17.1), pitch: E.relief ? 52 : 0, offset: decale(), duration: E.manuel ? 0 : 1100 }));
}

// ---------------------------------------------------------------- Trajet
function preparer(garder = false) {
  const D = E.depart, F = E.arrivee; if (!D || !F) return; vue('trajet'); fermerResultats(); E.cible = 'arrivee'; E.temps = {}; E.trajets = []; E.parcours = {};
  E.memeLieu = Math.hypot(D.x - F.x, D.y - F.y) < 25;
  if (!E.memeLieu) for (const m of Object.keys(MODES)) { const p = relier(D, F, m); if (!p) continue; E.parcours[m] = p.d; if (m === E.mode) { E.trajets = R.variantes(p.A, p.B, m, 'rapide', 3); E.temps[m] = E.trajets[0]?.duree; } else E.temps[m] = p.c - (p.A.dist + p.B.dist) / 1.2; }
  if (!garder || E.choisi >= E.trajets.length) E.choisi = 0; dessinerPanneauTrajet(); tracerTrajets(); cubes.choisir(null); cubes.drapeau = { x: F.x, y: F.y }; cubes.discret = 0.5; poser('reperes', [point(D.x, D.y, { ic: 'depart', nom: '' })]); afficherPosition();
  requestAnimationFrame(() => cadrer([...E.trajets.flatMap((t) => t.points), [D.x, D.y], [F.x, F.y]]));
}
function via(it) { const L = new Map(); for (const t of it.troncons) { const n = R.nom(t.e); if (n) L.set(n, (L.get(n) || 0) + t.d1 - t.d0); } return [...L].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => vers(n)); }
function dessinerPanneauTrajet() {
  const t = E.trajets, it = t[E.choisi], court = t.length ? t.reduce((a, b) => (b.distance < a.distance - 5 ? b : a)) : null, moi = E.depart.type === 'moi', n = it ? it.instructions.length - 1 : 0;
  const nom = (x, i) => (i === 0 && x === court ? 'Le plus rapide et le plus court' : i === 0 ? 'Le plus rapide' : x === court ? `Le plus court${E.mode === 'voiture' ? ', le moins de CO<sub>2</sub>' : ''}` : 'Autre itinéraire');
  const refus = E.memeLieu ? 'Vous y êtes déjà : le départ et l\'arrivée sont au même endroit. Touchez l\'un des deux pour le changer.' : `Aucun chemin trouvé ${enMode(E.mode)} entre ces deux points. Essayez un autre moyen de transport, ou déplacez le départ.`;
  $('panneau').innerHTML = `<div class="trajet">
    <div class="extremites"><span class="point"></span><button type="button" class="etape" data-e="depart" aria-label="Changer le départ">${h(E.depart.titre)}</button><button type="button" class="nu inverser">${I.inverser}</button><span class="point fin"></span><button type="button" class="etape" data-e="arrivee2" aria-label="Changer l'arrivée">${h(E.arrivee.titre)}</button></div>
    <div class="modes" role="group" aria-label="Moyen de transport">${Object.entries(MODES).map(([m, d]) => `<button type="button" data-m="${m}" aria-pressed="${m === E.mode}"><b>${E.memeLieu ? '0 min' : E.temps[m] != null ? duree(E.temps[m]) : 'Aucun'}</b>${d.nom}${E.parcours[m] ? `<small>${co2(E.parcours[m], m)}</small>` : ''}</button>`).join('')}</div>
    ${it ? `<ul class="choix">${t.map((x, i) => `<li><button type="button" data-t="${i}" aria-pressed="${i === E.choisi}"><span class="t">${duree(x.duree)}${x.zfe ? '<em>ZFE</em>' : ''}</span><span class="d">${distance(x.distance)}${E.mode === 'voiture' ? `<i>${co2(x.distance, 'voiture')}</i>` : ''}</span><span class="via"><strong>${nom(x, i)}</strong>${via(x).length ? `, par ${h(via(x).join(' et '))}` : ''}</span></button></li>`).join('')}</ul>${t.some((x) => x.zfe) ? noteZfe : ''}
    <details class="feuille"><summary>${n > 1 ? `Voir les ${n} étapes` : 'Voir l\'étape'}</summary><ol>${it.instructions.map((x) => `<li>${dessin(x)}<span>${h(phrase(x))}</span><span class="d">${x.type === 'arrivee' ? '' : distance(x.longueur)}</span></li>`).join('')}</ol></details>
    <div class="actions depart-actions">${moi ? '<button type="button" class="bouton principal" id="demarrer">Démarrer</button><button type="button" class="bouton" id="simuler">Simuler</button>' : '<button type="button" class="bouton principal" id="simuler">Simuler le trajet</button><button type="button" class="bouton" id="demarrer">Partir de ma position</button>'}</div>` : `<p class="avis">${refus}</p>`}
    <button type="button" class="lien" id="abandon">Annuler le trajet</button></div>`;
  const p = $('panneau'); p.scrollTop = 0; nommer(p.querySelector('.inverser'), 'Inverser départ et arrivée');
  p.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => (b.dataset.e === 'depart' ? demanderDepart() : demanderArrivee()); }); p.querySelector('.inverser').onclick = () => { [E.depart, E.arrivee] = [E.arrivee, E.depart]; preparer(); };
  p.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { E.mode = b.dataset.m; memoire.ecrire('mode', E.mode); preparer(); }; }); p.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => choisirTrajet(+b.dataset.t); }); $('abandon').onclick = explorer;
  if (it) { $('simuler').onclick = () => demarrer(true); $('demarrer').onclick = moi ? () => demarrer(false) : async () => { const q = await localiser(); if (q) { E.depart = maPosition(q); preparer(); } }; }
}
function choisirTrajet(i) { E.choisi = i; dessinerPanneauTrajet(); tracerTrajets(); }
function portionPropre(i) { // la plus longue portion que cette variante ne partage avec aucune autre
  const t = E.trajets[i], autres = new Set(E.trajets.flatMap((x, k) => (k === i ? [] : x.troncons.map((q) => q.e)))); let m = [0, 0], d0 = null;
  for (const q of [...t.troncons, null]) { if (q && !autres.has(q.e)) d0 ??= q.d0; else if (d0 != null) { const d1 = q ? q.d0 : t.distance; if (d1 - d0 > m[1] - m[0]) m = [d0, d1]; d0 = null; } }
  return m[1] ? m : [t.distance * 0.2, t.distance * 0.8];
}
function placerDurees() { // étiquettes de durée : la choisie d'abord, puis les autres le plus loin possible d'elle
  const T = E.trajets, X = T.flatMap((t) => t.points.map((p) => p[0])), Y = T.flatMap((t) => t.points.map((p) => p[1])), l = Math.max(...X) - Math.min(...X), L = Math.max(...Y) - Math.min(...Y), loin = 0.2 * Math.max(l, L), M = marges(), mis = [];
  const mpp = Math.max(l / Math.max(60, innerWidth - M.left - M.right), (L * 0.8) / Math.max(60, innerHeight - M.top - M.bottom), 0.1), serre = (a, b) => Math.max(0, 1 - Math.abs(a.x - b.x) / mpp / 84) * Math.max(0, 1 - (Math.abs(a.y - b.y) * 0.77) / mpp / 38); // mètres par pixel une fois la carte cadrée ; recouvrement de deux étiquettes, de 0 à 1
  for (const i of [E.choisi, ...T.keys()]) { if (mis.some((m) => m.i === i)) continue; const [a, b] = portionPropre(i), ailleurs = T.flatMap((t, k) => (k === i ? [] : t.points)); let m = null;
    for (const f of [0.5, 0.38, 0.62, 0.25, 0.75, 0.12, 0.88, 0.03, 0.97]) { const q = enRoute(T[i], a + (b - a) * f), e = Math.min(loin, ...mis.map((o) => Math.hypot(o.x - q.x, o.y - q.y))) - Math.abs(f - 0.5) * loin * 0.12 + Math.min(loin * 0.5, ...ailleurs.map((o) => Math.hypot(o[0] - q.x, o[1] - q.y))); const r = Math.max(0, ...mis.map((o) => serre(o, q))), s = e - r * loin * 12; if (!m || s > m.e) m = { e: s, x: q.x, y: q.y, i, r }; } if (m.r < 0.12) mis.push(m); }
  return mis.map((m) => point(m.x, m.y, { t: duree(T[m.i].duree), oui: m.i === E.choisi ? 1 : 0, i: m.i }));
}
const liaison = (a, b) => (Math.hypot(a[0] - b[0], a[1] - b[1]) > 7 ? [ligne([a, b], { p: 2 })] : []);
function tracerTrajets() {
  const it = E.trajets[E.choisi], D = E.depart, F = E.arrivee; poser('variantes', E.trajets.map((t, i) => (i === E.choisi ? null : ligne(t.points, { i }))).filter(Boolean));
  poser('trajet', it ? [ligne(it.points, { p: 0 }), ...liaison([D.x, D.y], it.points[0]), ...liaison(it.points[it.points.length - 1], [F.x, F.y])] : null); degager(it, 45); poser('bulles', E.trajets.length ? placerDurees() : null);
}
function degager(it, pas = 45) { // réserve la place du tracé (aucun autre nom dessus) et y pose les noms des rues que l'on prend
  poser('garde', it ? Array.from({ length: Math.ceil(it.distance / pas) }, (_, k) => { const q = enRoute(it, k * pas); return point(q.x, q.y); }) : null); const L = [];
  if (it) { let a = null; for (const t of [...it.troncons, null]) { const n = t && (R.nom(t.e) || (t.d1 - t.d0 < 30 && a ? a.n : '')); if (a && (!t || n !== a.n)) { if (a.n && a.d1 - a.d0 > 20) L.push(ligne(portion(it, a.d0 + 5, a.d1 - 5), { nom: a.n })); a = null; } if (t) { a ??= { n, d0: t.d0 }; a.d1 = t.d1; } } }
  poser('plaques', L.length ? L : null);
}

// ---------------------------------------------------------------- Localisation de l'appareil
let suiviGps = null;
function lirePosition(p) {
  const c = p.coords, [x, y] = versLocal(c.longitude, c.latitude), avant = E.position, bouge = avant ? Math.hypot(x - avant.x, y - avant.y) : 0;
  const v = c.speed != null && c.speed >= 0 ? c.speed : avant && p.timestamp > avant.t ? (bouge / (p.timestamp - avant.t)) * 1000 : 0;
  return { x, y, precision: c.accuracy || 15, cap: c.heading != null && !Number.isNaN(c.heading) && v > 1 ? c.heading : bouge > 4 ? cap(x - avant.x, y - avant.y) : avant?.cap ?? 0, vitesse: v > 60 ? 0 : v, t: p.timestamp, reelle: true };
}
function localiser(discret = false) { // renvoie la position, ou null après avoir expliqué pourquoi (E.refus)
  const refuser = (t) => { E.refus = t; if (!discret) message(t); return null; };
  if (E.position?.reelle && suiviGps != null) return Promise.resolve(E.position); // le suivi en cours tient déjà la position à jour
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok(refuser('Cet appareil ne donne pas sa position. Choisissez un départ :'));
    if (discret) message('Recherche de votre position…', ['Choisir un départ', () => { E.refus = 'D\'où partez-vous ?'; ok(null); }], 12000);
    navigator.geolocation.getCurrentPosition((p) => {
      $('message').hidden = true; const q = lirePosition(p); if (!dansZone(q.x, q.y)) return ok(refuser(`Vous êtes à ${distance(Math.hypot(q.x, q.y))} de Saint-Maur, hors de la carte. Choisissez un départ :`));
      E.position = q; $('position').dataset.etat = 'oui'; afficherPosition(); ok(q);
      suiviGps ??= navigator.geolocation.watchPosition((p2) => { const q2 = lirePosition(p2); E.position = q2; if (E.nav && !E.nav.sim) recevoir(q2); else afficherPosition(); }, () => {}, { enableHighAccuracy: true, maximumAge: 1000 });
    }, (e) => { $('message').hidden = true; E.gpsBloque = e.code === 1; ok(refuser(e.code === 1 ? 'La localisation est bloquée pour cette page. Choisissez un départ :' : 'Position introuvable pour le moment. Choisissez un départ :')); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 });
  });
}
function afficherPosition() { if (E.nav) return; const p = E.position; cubes.vehicule = p ? { x: p.x, y: p.y, cap: p.cap || 0, precision: p.precision, modele: null } : null; map.triggerRepaint(); }

// ---------------------------------------------------------------- Guidage
async function demarrer(simule) {
  let it = E.trajets[E.choisi]; if (!it) return;
  if (!simule) {
    const p = await localiser(); if (!p) return;
    if (Math.hypot(p.x - it.points[0][0], p.y - it.points[0][1]) > 120) { E.depart = maPosition(p); const m = relier(E.depart, E.arrivee, E.mode); it = m && R.itineraire(m.A, m.B, E.mode); if (!it) return message('Aucun chemin depuis votre position.'); }
    if (E.mode !== 'pied' && !memoire.lire('prudence', 0)) { memoire.ecrire('prudence', 1); message('Fixez le téléphone sur un support et réglez-le à l\'arrêt. Sur la route, le code et les panneaux passent avant l\'écran.', null, 9000); } // une seule fois
    else if (!E.nuit && hauteurSoleil() < -3) message('Il fait nuit. Assombrir la carte ?', ['Carte de nuit', () => theme(true)], 9000);
  }
  const c0 = cap(it.points[1][0] - it.points[0][0], it.points[1][1] - it.points[0][1]);
  const N = { it, B: it.B, g: new Guidage(it), sim: simule ? new Simulateur(R, it) : null, facteur: 3, pause: false, d: 0, libre: false, dz: 0, temps: 0, trace: -1, cle: '', debut: Date.now(), cam: { zoom: 17.3, bearing: c0, pitch: E.relief ? 60 : 0 }, fin: false };
  E.nav = N; vue('guidage'); alleger(true); degager(it, 16); N.feux = feuxDuTrajet(it); for (const s of ['variantes', 'reperes', 'bulles']) poser(s); cubes.conduite = true; cubes.choisir(['quartier', 'voie'].includes(E.arrivee.type) ? null : E.arrivee.x, E.arrivee.y, E.arrivee.bat); poser('reperes', reserver()); cubes.corridor(it.points); cubes.coupeVoulue = 1; cubes.discret = 1; cubes.vehicule = { ...enRoute(it, 0), modele: modele(), precision: 0 };
  $('vitesse').hidden = false; $('simu').hidden = !simule; if (simule) panneauSimulation(); navigator.wakeLock?.request?.('screen').then((w) => { N.veille = w; }).catch(() => {});
  voix.dire(phrase(it.instructions[0])); if (N.sim) recevoir(N.sim.avancer(0.01)); else recevoir(E.position); if (!E.nav) return;
  map.stop(); if (E.manuel) return tic(0); const v = cubes.vehicule; N.entree = true; map.easeTo({ center: versLonLat(v.x, v.y), ...N.cam, padding: margesNav(), duration: 1400 }); setTimeout(() => { N.entree = false; }, 1420); derniere = 0; boucle();
}
function feuxDuTrajet(it) { // carrefours à feux rencontrés, dans l'ordre
  const f = []; for (const t of it.troncons.slice(1)) { const n = R.queue(t.a); if (R.feux.has(n) && !(f.length && t.d0 - f[f.length - 1].d < 32)) f.push({ d: t.d0, x: R.g.nx[n] / 10, y: R.g.ny[n] / 10 }); } return f;
}
let filtrePoi = null; function alleger(oui) { // en conduite, seulement les repères utiles ; les numéros reviennent près de l'arrivée
  filtrePoi ??= map.getFilter('poi'); map.setFilter('poi', oui ? ['all', filtrePoi, ['any', ['<=', ['get', 'r'], 4], ['in', ['get', 'ic'], ['literal', ['parking', 'borne', 'pompe']]]]] : filtrePoi); map.setLayoutProperty('feux', 'visibility', oui ? 'none' : 'visible'); map.setLayoutProperty('nom-rue', 'symbol-spacing', oui ? NOMS_ESPACES : NOMS_SERRES); if (!oui) poser('feux'); numeros(!oui);
}
let finTouche = 0; function toucher() { corps.classList.add('touche'); clearTimeout(finTouche); finTouche = setTimeout(() => { if (!E.nav?.libre) corps.classList.remove('touche'); }, 6000); } // sur téléphone, les boutons secondaires n'apparaissent qu'au toucher
function numeros(oui) { if (E.numeros !== oui) { E.numeros = oui; map.setLayoutProperty('num', 'visibility', oui ? 'visible' : 'none'); } }
const margesNav = () => (bas() ? { top: Math.round(innerHeight * 0.16), bottom: 0, left: Math.round(Math.min(330, innerWidth * 0.42)), right: 0 } : { top: Math.round(innerHeight * (mobile() ? 0.3 : 0.34)), bottom: 0, left: 0, right: 0 });
function panneauSimulation() {
  const N = E.nav, s = $('simu'); s.innerHTML = `<span>Simulation</span>${[1, 3, 8].map((f) => `<button type="button" class="chiffre" data-f="${f}" aria-pressed="${!N.pause && N.facteur === f}" aria-label="Vitesse fois ${f}">×${f}</button>`).join('')}<button type="button" data-p aria-pressed="${N.pause}">Pause</button><button type="button" class="rater" data-r>Rater le virage</button>`;
  s.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { N.facteur = +b.dataset.f; N.pause = false; panneauSimulation(); }; }); s.querySelector('[data-p]').onclick = () => { N.pause = !N.pause; panneauSimulation(); };
  s.querySelector('[data-r]').onclick = () => { N.pause = false; if (N.sim.rater(N.g.it, N.g.k)) message('Le prochain virage sera raté, pour voir le recalcul.', null, 2600); else message('Plus aucun virage à rater avant l\'arrivée.', null, 3000); };
}
function enRoute(it, d) { // position et cap lissés à l'abscisse d
  const P = it.points, S = it.cumul, en = (v) => { const u = Math.max(0, Math.min(it.distance, v)); let a = 0, b = S.length - 2; while (a < b) { const c = (a + b) >> 1; if (S[c + 1] < u) a = c + 1; else b = c; } const t = (u - S[a]) / Math.max(0.01, S[a + 1] - S[a]); return [P[a][0] + (P[a + 1][0] - P[a][0]) * t, P[a][1] + (P[a + 1][1] - P[a][1]) * t]; };
  const [x, y] = en(d), a = en(d - 3), b = en(d + 7); return { x, y, cap: Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5 ? cap(b[0] - a[0], b[1] - a[1]) : 0, en };
}
function recevoir(p) { // nouvelle position, réelle ou simulée
  const N = E.nav; if (!N || N.fin || !p) return; const e = N.g.position(p); N.brut = p; N.etat = e; N.recu = N.temps; if (e.hors) return recalculer(p);
  const a = N.g.annonce(); if (a) { voix.dire(a); $('annonce').textContent = a; } if (e.reste < 260) numeros(true); if (e.fini) arriver();
}
function recalculer(p) {
  const N = E.nav, A = R.accrocher(p.x, p.y, E.mode, '', 400), it = A && R.itineraire(A, N.B, E.mode, { capInitial: p.vitesse > 1 ? p.cap : null });
  if (!it) { if (!N.sansChemin) message('Aucun chemin depuis cet endroit. Rejoignez une rue pour reprendre le guidage.'); N.sansChemin = true; return; }
  const pr = N.g.proj; N.fait = (N.fait || 0) + N.g.d + (pr ? Math.hypot(p.x - pr.x, p.y - pr.y) : 0); // distance déjà parcourue, détour compris
  const encore = it.demiTour && N.demiTour && N.temps - N.dit < 20; if (!encore) N.dit = N.temps; N.demiTour = it.demiTour; // toujours dans le mauvais sens : ne pas le répéter sans arrêt
  Object.assign(N, { sansChemin: false, it, d: 0, trace: -1, nbRecalculs: (N.nbRecalculs || 0) + 1 }); N.g.changer(it); N.sim?.suivre(it, 0); cubes.corridor(it.points); degager(it, 16); N.feux = feuxDuTrajet(it);
  const t = N.g.prochaine(); if (!encore) { voix.dire('Itinéraire recalculé. ' + t); message('Itinéraire recalculé.', null, 3200); } $('annonce').textContent = 'Itinéraire recalculé'; N.etat = N.g.position({ ...p, x: A.x, y: A.y, cap: null });
}
function tic(dt) { // une image ; dt en secondes réelles
  const N = E.nav; if (!N) return; N.temps += dt; const f = N.sim ? (N.pause ? 0 : N.facteur) : 1; if (N.sim && f && !N.fin) recevoir(N.sim.avancer(dt * f)); if (!E.nav || !N.etat) return;
  const e = N.etat, p = N.brut, it = N.g.it, vit = p.vitesse || 0, surRoute = !N.g.horsDepuis;
  if (N.sim) N.d = e.d; else { N.d = Math.min(it.distance, N.d + vit * dt); N.d += (e.d + vit * Math.min(2, N.temps - N.recu) - N.d) * Math.min(1, dt * 2.2); } // entre deux positions GPS, on prolonge à la même vitesse
  const q = surRoute ? enRoute(it, N.d) : { x: p.vx ?? p.x, y: p.vy ?? p.y, cap: p.cap || 0 }, V = cubes.vehicule || (cubes.vehicule = {}), k = 1 - Math.exp(-dt * (4 + 2 * f));
  V.x = q.x; V.y = q.y; V.cap = V.cap == null ? q.cap : V.cap + ecart(V.cap, q.cap) * (dt ? k : 1); V.modele = modele(); V.precision = N.sim ? 0 : p.precision > 25 ? p.precision : 0;
  if (N.temps - N.trace > 0.16 || N.trace < 0) { N.trace = N.temps; tracerNav(it, N.d); } tableauDeBord(e, p, it);
  if (e.reste < 260 && N.temps - (N.garde ?? -9) > 1) { N.garde = N.temps; poser('reperes', reserver()); } // la place du bâtiment d'arrivée dépend du point de vue
  if (N.libre || N.entree || N.tenu) return map.triggerRepaint();
  const c = N.cam, proche = e.dans < 130 && e.i.type !== 'arrivee' ? 0.35 : 0, z = Math.min(19.4, (mobile() ? 0 : 0.3) + (E.mode === 'voiture' ? 17.75 - Math.min(1, Math.max(0, (vit - 6) / 9)) * 0.75 : E.mode === 'velo' ? 17.7 : 18.3) + proche + N.dz), m = 1 - Math.exp(-dt * (1.7 + f * 0.7));
  c.bearing += ecart(c.bearing, V.cap) * (dt ? m : 1); c.zoom += (z - c.zoom) * (dt ? 1 - Math.exp(-dt * 2) : 1); c.pitch += ((E.relief ? 60 : 0) - c.pitch) * (dt ? 1 - Math.exp(-dt * 3) : 1); map.jumpTo({ center: versLonLat(V.x, V.y), zoom: c.zoom, bearing: c.bearing, pitch: c.pitch, padding: margesNav() });
}
let derniere = 0; function boucle(t = performance.now()) { if (!E.nav || E.manuel) return; const dt = derniere ? Math.min(0.12, (t - derniere) / 1000) : 0.016; if (derniere) cubes.mesurer(t - derniere); derniere = t; tic(dt); requestAnimationFrame(boucle); }
function portion(it, a, b) { const { en } = enRoute(it, 0), o = [en(a)]; for (let i = 0; i < it.cumul.length; i++) if (it.cumul[i] > a + 0.05 && it.cumul[i] < b - 0.05) o.push(it.points[i]); o.push(en(b)); return o; }
function tracerNav(it, d) {
  const N = E.nav, F = E.arrivee, f = []; if (d > 4) f.push(ligne(portion(it, Math.max(0, d - 400), d), { p: 1 })); if (it.distance - d > 1) f.push(ligne(portion(it, d, it.distance), { p: 0 })); f.push(...liaison(it.points[it.points.length - 1], [F.x, F.y])); poser('trajet', f);
  const vus = N.feux.filter((q) => q.d > d - 3 && q.d < d + 420).slice(0, 3), cle = vus.map((q) => q.d).join(); if (cle !== N.cleF) { N.cleF = cle; poser('feux', vus.map((q) => point(q.x, q.y))); } // seulement les prochains
  const i = N.etat.i, fin = i.fin ?? i.d, suite = it.instructions[N.g.k + 1]; if (!['tourner', 'double', 'rondpoint', 'demitour'].includes(i.type) || i.d - d > 420) return poser('fleche');
  const a = Math.max(d + 4, i.d - 24), b = Math.min(it.distance, fin + Math.min(30, suite && suite.type !== 'arrivee' ? Math.max(13, suite.d - fin - 4) : 30)), P = portion(it, a, b), p = P[P.length - 1], { en } = enRoute(it, 0), av = en(b - 9), garde = [];
  for (let q = Math.max(d, i.d - 30); q <= Math.min(it.distance, b + 9); q += 7) garde.push(point(...en(q), { g: 1 })); poser('fleche', [ligne(P), point(...p, { cap: cap(p[0] - av[0], p[1] - av[1]) }), ...garde]);
}
const ORD = (n) => (n === 1 ? '1re' : n + 'e'), coupe = (s) => { const i = s.lastIndexOf(' '); return / h /.test(s) ? [s, 'restant'] : [s.slice(0, i), s.slice(i + 1)]; }, ecrire = (id, [a, b]) => { $(id).innerHTML = `<b>${a}</b><span>${b}</span>`; };
function tableauDeBord(e, p, it) {
  const N = E.nav, i = e.i, d = e.dedans ? Math.max(0, i.fin - e.d) : e.dans;
  let dist = d < 12 ? 'Maintenant' : distance(d);
  if (i.type === 'rondpoint' && i.sortie) dist = e.dedans ? `${ORD(i.sortie)} sortie` : `${dist}, ${ORD(i.sortie)} sortie`; else if (i.regle && d >= 12) dist += i.regle === 'feu' ? ', au feu' : ', au stop'; $('plaque-dist').textContent = dist;
  const nom = i.type === 'arrivee' ? E.arrivee.titre : i.nom || '', [a, b] = i.type === 'arrivee' ? ['', nom] : plaque(nom), cle = `${N.g.k}|${it.distance}`;
  if (cle !== N.cle) { N.cle = cle; $('plaque-dessin').innerHTML = dessin(i); $('plaque-nom').innerHTML = nom ? `${a ? `<small>${h(a)}</small>${a.endsWith("'") ? '' : ' '}` : ''}${h(b)}` : h(phrase({ ...i, regle: '' })); }
  const s = e.suivante, cs = s ? `${N.g.k}|${it.distance}` : ''; if (cs !== N.cleS) { N.cleS = cs; $('ensuite').hidden = !s; if (s) $('ensuite').innerHTML = `puis ${dessin(s)}<span>${h(s.type === 'arrivee' ? 'arrivée' : s.nom || phrase({ ...s, regle: '' }))}</span>`; }
  const tr = N.g.troncon(), rue = R.nom(tr.e), hors = !!N.g.horsDepuis; if (rue !== N.rue) { N.rue = rue; $('rue-actuelle').textContent = rue; $('rue-actuelle').dataset.long = rue.length > 30 ? 2 : rue.length > 21 ? 1 : 0; map.setPaintProperty('nom-trajet', 'text-opacity', rue ? ['case', ['==', ['get', 'nom'], rue], 0, 1] : 1); } $('rue-actuelle').hidden = !rue || hors || N.libre;
  const v = Math.round((p.vitesse || 0) * 3.6), lim = E.mode === 'voiture' && !hors ? R.limite(tr.e) : 0; $('vitesse').querySelector('b').textContent = v; $('vitesse').classList.toggle('trop', !!lim && v > lim + 2); if (lim !== N.lim) { N.lim = lim; $('limite').hidden = !lim; $('limite').textContent = lim || ''; nommer($('limite'), `Limitation ${lim} km/h, d'après OpenStreetMap`); }
  const sec = Math.floor(e.temps / 5); if (sec !== N.sec) { N.sec = sec; ecrire('arrivee-h', [heure((N.sim ? N.debut + N.sim.t * 1000 : Date.now()) + e.temps * 1000), 'arrivée']); ecrire('reste-t', coupe(duree(e.temps))); } const km = distance(e.reste); if (km !== N.kmVu) { N.kmVu = km; ecrire('reste-d', coupe(km)); }
}
function suivre(oui) { const N = E.nav; if (!N) return; N.libre = !oui; corps.classList.toggle('touche', !oui); $('recentrer').hidden = oui; cubes.discret = oui ? 1 : cubes.discret; if (oui) { N.cam.bearing = cubes.vehicule.cap; N.cam.zoom = Math.max(16.5, Math.min(18.5, map.getZoom())); } }
function quitter() { arreter(); preparer(true); }
function arreter() {
  const N = E.nav; if (!N) return; E.nav = null; derniere = 0; alleger(false); map.setPaintProperty('nom-trajet', 'text-opacity', 1); voix.taire(); sansMarge(); N.veille?.release?.().catch(() => {}); cubes.corridor(null); cubes.conduite = false; cubes.coupeVoulue = cubes.coupe = 0; cubes.vehicule = null; poser('fleche');
}
function arriver() {
  const N = E.nav; if (!N || N.fin) return; N.fin = true; const sim = !!N.sim, F = E.arrivee, cote = N.g.it.instructions.at(-1).cote, n = N.nbRecalculs, fait = (N.fait || 0) + N.g.it.distance, mis = N.sim ? N.sim.t : (Date.now() - N.debut) / 1000;
  const fin = () => {
    if (E.nav !== N) return; arreter(); vue('arrivee'); poser('trajet'); degager(null); reperer([]); cubes.drapeau = { x: F.x, y: F.y }; map.easeTo({ center: versLonLat(F.x, F.y), zoom: 17.6, pitch: E.relief ? 50 : 0, offset: decale(), duration: E.manuel ? 0 : 1400 });
    $('panneau').innerHTML = `<div class="fiche"><header><span class="jeton" style="--t:#1F55D6">${svg('drapeau')}</span><div><h2>Vous êtes arrivé</h2><p>${h(F.titre)}${cote ? `, sur votre ${cote}` : ''}</p></div></header>
      <p>${sim ? 'Trajet simulé' : 'Trajet'} de ${distance(fait)} en ${duree(mis)}, ${enMode(E.mode)}${n ? `, avec ${n} recalcul${n > 1 ? 's' : ''}` : ''}.</p><div class="actions"><button type="button" class="bouton principal" id="terminer">Terminer</button>${sim ? '<button type="button" class="bouton" id="refaire">Refaire</button>' : ''}</div></div>`;
    $('terminer').onclick = explorer; if (sim) $('refaire').onclick = () => { preparer(true); demarrer(true); };
  }; if (E.manuel) fin(); else setTimeout(fin, 1200);
}

// ---------------------------------------------------------------- Jour, nuit, relief
function theme(nuit) { E.nuit = nuit; corps.dataset.nuit = nuit ? '1' : ''; cubes.nuit = nuit; appliquerTheme(map, nuit ? 'nuit' : 'jour'); $('nuit').innerHTML = nuit ? I.soleil : I.lune; nommer($('nuit'), nuit ? 'Carte de jour' : 'Carte de nuit'); memoire.ecrire('nuit', nuit); map.triggerRepaint(); }
function aplatir() { const plat = !E.relief || map.getPitch() < 14; if (plat === E.plat) return; E.plat = plat; for (const l of ['poi-modele', 'poi-monument', 'reperes-bas']) for (const k of ['icon-translate', 'text-translate']) map.setPaintProperty(l, k, plat ? [0, 0] : SOUS); }
function relief(oui) { E.relief = oui; cubes.reliefVoulu = oui ? 1 : 0; $('relief').textContent = oui ? '2D' : '3D'; nommer($('relief'), oui ? 'Passer à la carte à plat' : 'Passer à la carte en relief'); if (!E.nav || E.nav.libre) map.easeTo({ pitch: oui ? 50 : 0, duration: E.manuel ? 0 : 600 }); aplatir(); map.triggerRepaint(); }
function hauteurSoleil(date = new Date()) { // hauteur approchée du soleil à Saint-Maur, en degrés
  const r = Math.PI / 180, j = date / 86400000 - 10957.5, g = (357.529 + 0.98560028 * j) * r, l = (280.459 + 0.98564736 * j + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r, o = 23.439 * r, d = Math.asin(Math.sin(o) * Math.sin(l)), ad = Math.atan2(Math.cos(o) * Math.sin(l), Math.cos(l)), ha = (280.46061837 + 360.98564736629 * j + 2.492) * r - ad;
  return Math.asin(Math.sin(48.8 * r) * Math.sin(d) + Math.cos(48.8 * r) * Math.cos(d) * Math.cos(ha)) / r;
}

// ---------------------------------------------------------------- Branchements
function designer(x, y, rayon) { if (!dansZone(x, y)) return message('Ce point est hors de la carte.', null, 3000); const a = rech.autour(x, y, rayon); ouvrir(a ? { ...a, x: a.d > 25 ? x : a.x, y: a.d > 25 ? y : a.y } : { type: 'point', titre: 'Point sur la carte', commune: '', x, y, ic: 'repere', g: 'service' }, false); }
function lieuDuMonument(q) { let m = 110, r = -1; const S = rech.r; for (let i = 0; i < S.lieux.length; i++) if (S.rang[i] <= 3 && S.lieux[i][1] !== 'caddie') { const d = Math.hypot(S.lx[i] / 10 - q.x, S.ly[i] / 10 - q.y); if (d < m) { m = d; r = i; } } return r < 0 ? null : rech.lieu(r); }
function surClic(e, LIEUX) {
  const { x, y } = e.point, autour = (r) => [[x - r, y - r], [x + r, y + r]]; if (E.nav || E.vue === 'arrivee' || E.vue === 'choix') return;
  if (E.vue === 'trajet') { const v = map.queryRenderedFeatures(autour(8), { layers: ['bulles', 'variantes-bord'] })[0]; if (v) choisirTrajet(v.properties.i); return; }
  if (!$('resultats').hidden && mobile() && !E.categorie) return fermerResultats();
  const f = map.queryRenderedFeatures(autour(4), { layers: LIEUX }).find((v) => v.properties.i != null); if (f) return ouvrir(rech.lieu(f.properties.i)); const q = cubes.toucher(x, y, versLonLat), l = q && lieuDuMonument(q); if (l) return ouvrir(l);
  const [X, Y] = versLocal(e.lngLat.lng, e.lngLat.lat), b = map.getZoom() > 15.4 && cubes.bat.trouver(X, Y, 1.5); if (b) { const a = rech.autour(b.x, b.y, 70, (k) => { const q = rech.batiment(k); return q && cubes.bat.trouver(q[0], q[1], 3)?.i === b.i; }); return a ? ouvrir(a, false) : designer(b.x, b.y, 45); } if (E.vue === 'fiche') explorer(); else fermerResultats();
}
function brancher() {
  const champ = $('champ'); $('effacer').innerHTML = I.fermer; for (const k of ['boussole', 'position', 'apercu', 'son']) $(k).innerHTML = I[k]; document.querySelectorAll('button[aria-label]').forEach((b) => { b.title ||= b.getAttribute('aria-label'); });
  $('categories').innerHTML = CATEGORIES.map((c) => `<button type="button" class="puce" data-cle="${c.cle}" aria-pressed="false">${svg(c.ic)}${c.nom}</button>`).join('') + '<button type="button" class="puce plus" aria-expanded="false">Plus</button>';
  $('categories').onclick = (e) => { const b = e.target.closest('.puce'); if (!b) return; if (b.dataset.cle) return categorie(b.dataset.cle); const oui = $('categories').classList.toggle('tout'); b.textContent = oui ? 'Moins' : 'Plus'; b.setAttribute('aria-expanded', String(oui)); };
  champ.addEventListener('focus', () => { if (E.vue !== 'choix') champ.select(); if ($('resultats').hidden) saisir(); }); champ.addEventListener('input', saisir);
  $('recherche').addEventListener('submit', (e) => { e.preventDefault(); if (E.actif < 0 && E.approche && norm(champ.value).length > 1) return survoler(0); choisirResultat(Math.max(0, E.actif)); }); // résultat approché : on le montre, on ne l'ouvre pas tout seul
  const survoler = (i) => { E.actif = i; for (const l of $('resultats').querySelectorAll('[data-i]')) l.setAttribute('aria-selected', String(+l.dataset.i === i)); champ.setAttribute('aria-activedescendant', 'r' + i); $('r' + i)?.scrollIntoView({ block: 'nearest' }); };
  champ.addEventListener('keydown', (e) => { const n = E.resultats.length; if (e.key === 'Escape') { retour(); champ.blur(); } if (!n || !['ArrowDown', 'ArrowUp'].includes(e.key)) return; e.preventDefault(); survoler((E.actif + (e.key === 'ArrowDown' ? 1 : -1) + n) % n); });
  $('resultats').addEventListener('pointerdown', (e) => e.preventDefault()); $('resultats').onclick = (e) => { const l = e.target.closest('[data-i]'); if (l) choisirResultat(+l.dataset.i); };
  $('retour').onclick = () => { if (E.vue !== 'explorer') return retour(); fermerResultats(); puces(null); map.easeTo({ ...E.accueil, duration: 900 }); }; $('effacer').onclick = () => { champ.value = ''; if (E.vue === 'fiche') explorer(); champ.focus(); saisir(); };
  $('boussole').onclick = () => { if (E.nav) suivre(false); map.easeTo({ bearing: 0, duration: 500 }); }; map.on('rotate', () => { $('boussole').firstElementChild.style.transform = `rotate(${-map.getBearing()}deg)`; });
  $('relief').onclick = () => relief(!E.relief); $('nuit').onclick = () => theme(!E.nuit); const zoomer = (s) => { const N = E.nav; if (N && !N.libre) N.dz = Math.max(-2.4, Math.min(1.6, N.dz + s * 0.6)); else map.zoomTo(map.getZoom() + s, { duration: 250 }); }; $('plus').onclick = () => zoomer(1); $('moins').onclick = () => zoomer(-1);
  $('son').onclick = () => { voix.active = !voix.active; if (!voix.active) voix.taire(); $('son').innerHTML = voix.active ? I.son : I.muet; $('son').setAttribute('aria-pressed', String(voix.active)); nommer($('son'), voix.active ? 'Couper la voix' : 'Remettre la voix'); };
  $('position').onclick = async () => { const p = await localiser(); if (p) map.easeTo({ center: versLonLat(p.x, p.y), zoom: 17, duration: 900, offset: decale() }); };
  $('apercu').onclick = () => { suivre(false); cubes.discret = 0.62; const N = E.nav; cadrer(portion(N.g.it, N.d, N.g.it.distance), { marge: bas() ? { top: 30, bottom: 80, left: 340, right: 90 } : { top: 190, bottom: 210, left: 60, right: 90 } }); }; $('recentrer').onclick = () => suivre(true); $('quitter').onclick = quitter;
  // Pendant le guidage la caméra est reposée à chaque image : on la lâche dès qu'un doigt ou la souris se pose, sinon le geste est annulé
  const zone = map.getCanvasContainer(); let pose = null; zone.addEventListener('pointerdown', (e) => { if (E.nav) { E.nav.tenu = true; pose = [e.clientX, e.clientY]; toucher(); } }, true); addEventListener('pointermove', (e) => { if (pose && E.nav && !E.nav.libre && Math.hypot(e.clientX - pose[0], e.clientY - pose[1]) > 6) suivre(false); }, true);
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { pose = null; if (E.nav) E.nav.tenu = false; }, true); zone.addEventListener('wheel', () => { if (E.nav && !E.nav.libre) suivre(false); }, { capture: true, passive: true });
  const LIEUX = ['reperes', 'poi', 'poi-modele', 'poi-monument', 'bus'], appuiLong = (e) => { if (E.nav || E.vue === 'trajet' || E.vue === 'choix') return; const [x, y] = versLocal(e.lngLat.lng, e.lngLat.lat); designer(x, y, 60); }; let appui = 0;
  map.on('click', (e) => surClic(e, LIEUX)); map.on('contextmenu', appuiLong); map.on('touchstart', (e) => { clearTimeout(appui); if (e.points.length === 1) appui = setTimeout(() => appuiLong(e), 620); }); for (const ev of ['touchend', 'touchmove', 'dragstart']) map.on(ev, () => clearTimeout(appui));
  for (const l of [...LIEUX, 'bulles']) { map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; }); }
  const lireSources = (ou) => { const d = $('sources'); d.innerHTML = pageSources(); d.querySelector('.fermer').onclick = () => d.close(); d.querySelector('.oublier').onclick = (e) => { memoire.vider(); e.target.textContent = 'C\'est effacé'; e.target.disabled = true; puces(null); }; d.showModal(); d.querySelector(ou).focus({ preventScroll: true }); d.scrollTop = 0; if (ou !== 'h2') d.querySelector(ou).scrollIntoView({ block: 'start' }); };
  $('sources-ouvrir').onclick = () => lireSources('h2'); $('mentions-ouvrir').onclick = () => lireSources('#mentions'); $('sources').addEventListener('click', (e) => { if (e.target === $('sources')) $('sources').close(); });
  addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement !== champ && !E.nav) { e.preventDefault(); champ.focus(); } }); addEventListener('popstate', surRetour);
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#colonne') && E.vue !== 'choix' && !E.categorie && !$('resultats').hidden) fermerResultats(); });
}

async function lancer() {
  const mur = $('chargement').querySelector('.mur'); mur.innerHTML = '<i></i>'.repeat(32); const blocs = [...mur.children];
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('webgl');
    const D = await chargerDonnees((p) => blocs.forEach((b, i) => b.classList.toggle('pose', i < p * 32))); await new Promise((r) => setTimeout(r)); const essai = new URLSearchParams(location.search).has('essai');
    ({ map, cubes, poser, ligne, point } = await creerCarte('carte', D, { ...accueil(), ...(essai ? { capture: true } : {}) })); R = new Reseau(D.graphe); rech = new Recherche(D.recherche); voix = new Voix();
    E.mode = MODES[memoire.lire('mode', '')] ? memoire.lire('mode', '') : 'voiture'; E.accueil = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: 0 }; brancher(); map.on('pitchend', aplatir); map.on('moveend', () => { aplatir(); regarder(); }); vue('explorer'); relief(true); theme(!!memoire.lire('nuit', false)); 
    const t0 = Date.now(), montrer = () => { if (!essai && !map.areTilesLoaded() && Date.now() - t0 < 9000) return setTimeout(montrer, 40); $('chargement').classList.add('fini'); setTimeout(() => $('chargement').remove(), 500); }; montrer(); // on ne découvre la carte qu'une fois les rues dessinées
    globalThis.pave = { E, map, cubes, R, rech, voix, ouvrir, preparer, demarrer, explorer, tic, choisirTrajet, theme, hauteurSoleil, manuel(oui = true) { E.manuel = oui; } }; globalThis.pret = true;
    if (!essai && !memoire.lire('aide', 0)) setTimeout(() => { if (E.vue !== 'explorer') return; memoire.ecrire('aide', 1); message(matchMedia('(pointer: coarse)').matches ? 'Touchez un lieu ou un bâtiment pour y aller. Un appui long pose un repère où vous voulez.' : 'Cliquez sur un lieu ou un bâtiment pour y aller. Un clic droit pose un repère où vous voulez.', null, 9000); }, 1800); // une seule fois, à la première visite
  } catch (e) { console.error(e); globalThis.erreur = e.stack || String(e); $('chargement-texte').textContent = e.message === 'webgl' ? 'Ce navigateur ne peut pas afficher la carte : il lui manque WebGL 2. Essayez avec une version récente de Chrome, Edge, Firefox ou Safari.' : 'La carte n\'a pas pu se charger. Rechargez la page. Si le problème continue, vérifiez que le dossier « data » accompagne bien la page.'; }
}
lancer();
if (location.protocol === 'https:' && !document.getElementById('paquet-tuiles')) navigator.serviceWorker?.register('sw.js').catch(() => {}); // utilisable hors connexion une fois hébergée
