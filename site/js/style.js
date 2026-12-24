// Style de la carte, de jour et de nuit. Les rues ont leur vraie largeur (chaussee mesuree par l'IGN) des que le zoom le permet.
// Attention : dans « layout » et « filter », MapLibre n'evalue le zoom qu'aux valeurs entieres ; les seuils fins passent par minzoom.
const K = 1.93962e-5; // pixels par metre au zoom 0, a la latitude de Saint-Maur
const M = 'Barlow Semi Condensed Medium', G = 'Barlow Semi Condensed SemiBold';
export const pxParMetre = (z) => K * 2 ** z;

// nom : [jour, nuit]
const T = {
  sol: ['#EFE8D9', '#262421'], hors: ['#EDE7DB', '#1D1B19'], ecole: ['#EFDFC1', '#352E22'], sante: ['#F1DDD3', '#352925'], sport: ['#DFE0C5', '#2B2C20'], activite: ['#E5DED1', '#2B2926'], public: ['#ECE0CA', '#312C25'], parc: ['#E0E3CA', '#282B1F'], place: ['#F5EFE2', '#312E28'], cimetiere: ['#DADCC7', '#282A21'], parking: ['#E3DDD0', '#2D2A26'],
  bois: ['#D6DABD', '#24291B'], haie: ['#CFD4B5', '#2B3020'], tennis: ['#E3C9AE', '#49382A'], foot: ['#D3DABB', '#2D3523'], piste: ['#DDBDA4', '#49352A'], jeux: ['#E6DFCF', '#302C27'], blanc: ['#FFFDF8', '#6F695E'], parcelle: ['#DDD2BD', '#36322C'], marne: ['#E1ECEC', '#1C2A30'], marneBord: ['#C6D8D8', '#2E4047'],
  // de loin, des rues claires cernees ; de pres, un enrobe gris clair, un trottoir de pierre et un marquage blanc
  auto: ['#E8CE93', '#8A7246'], autoBord: ['#A88C50', '#151310'], prim: ['#F0DAA6', '#7B6844'], primBord: ['#B39556', '#171511'], sec: ['#F8E9C8', '#6A5E48'], secBord: ['#BFA56F', '#191713'], ter: ['#FFF9EC', '#5F574A'], terBord: ['#BFAF8C', '#1A1815'], loc: ['#FFFFFF', '#575147'], locBord: ['#C6B99F', '#1C1A17'], priv: ['#FBF6EA', '#443F37'], privBord: ['#D3C7AF', '#1F1D19'],
  autoP: ['#D9C38C', '#75623F'], autoPBord: ['#A88C50', '#151310'], primP: ['#D9CBA6', '#67593F'], primPBord: ['#A8935F', '#171511'], secP: ['#D3CAB4', '#5C5342'], secPBord: ['#A89A7A', '#191713'], terP: ['#CEC8BB', '#544D42'], terPBord: ['#A69C88', '#1A1815'], locP: ['#CDC8BE', '#4E4840'], locPBord: ['#A79E8E', '#1A1816'], privP: ['#DBD5C9', '#403B34'], privPBord: ['#BDB29C', '#1F1D19'],
  trottoir: ['#F8F3E8', '#38342E'], trottoirBord: ['#CDC1AA', '#4A443A'], marque: ['#FFFFFF', '#B8AE9B'],
  axe: ['#CBBC9B', '#8B816C'], pied: ['#BDB094', '#6F6756'], cyc: ['#9DA67A', '#78825B'], cycFond: ['#FBFAF2', '#33332B'], esc: ['#9C907A', '#7D7463'], rail: ['#A9A294', '#6D675B'], traverse: ['#F2EBDD', '#2B2926'], ballast: ['#E2D9C7', '#312D28'], bati: ['#E2D7C2', '#3C3831'], batiBord: ['#C9BA9E', '#4C463D'], ouvrage: ['#B9AD97', '#5B5447'], tablier: ['#E4DBC9', '#3B372F'], limSM: ['#9A8F7C', '#8D8370'], lim: ['#C6BBA5', '#5E574A'],
  encre: ['#36322C', '#F2EBDD'], encre2: ['#57514A', '#D2C9B8'], encre3: ['#7A705E', '#A59B8B'], halo: ['#FFFDF8', '#1E1C19'], marneTexte: ['#6B8788', '#84A6AC'], tManger: ['#76582F', '#DCBA86'], tSoin: ['#8A4B3D', '#E3A696'], tLoisir: ['#575F40', '#B8C198'], tEcole: ['#625232', '#D0BB8F'], tCulture: ['#544E60', '#BDB7CC'],
  variante: ['#93A6C8', '#64749A'], fait: ['#B9C3D6', '#4B546B'], trajet: ['#1F55D6', '#4B80FF'], trajetBord: ['#173F9E', '#14307A'], fond: ['#FFFFFF', '#1E1C19'],
};
const g = (k) => ['get', k], z = ['zoom'], ou = (k, d) => ['coalesce', g(k), d], parmi = (k, ...l) => ['in', g(k), ['literal', l]];
const exp = (...s) => ['interpolate', ['exponential', 2], z, ...s], lin = (...s) => ['interpolate', ['linear'], z, ...s];
const MINI = ['match', g('i'), 1, 5.4, 2, 5, 3, 4.2, 4, 3.2, 5, 2.1, 6, 1.4, 1.1]; // largeur en pixels au zoom 13-14, selon l'importance
const vraie = (zz, plus = 0) => ['*', ['+', g('l'), plus], K * 2 ** zz];
const largeur = (bord = 0, trottoir = 0) => exp(11, ['+', ['*', MINI, 0.42], bord], 13, ['+', ['*', MINI, 0.8], bord], 14.5, ['+', ['max', ['*', MINI, 1.35], vraie(14.5)], bord], 16, ['+', ['max', ['*', MINI, 1.7], vraie(16, trottoir)], bord], 18, ['+', vraie(18, trottoir), bord], 22, ['+', vraie(22, trottoir), bord]);
const ROUTIERS = parmi('k', 'prim', 'sec', 'ter', 'loc', 'priv', 'auto', 'bret'), TRI = ['-', 10, g('i')];
const niveau = (n) => [n < 0 ? '<' : n > 0 ? '>' : '==', ou('niv', 0), 0], suffixe = (n) => (n < 0 ? 't' : n > 0 ? 'p' : 'n');
const echelle = exp(15, 0.1589, 21, 10.17); // image dessinee a 4 pixels par metre

function rues(n, c) {
  const s = suffixe(n), L = [], op = n < 0 ? 0.45 : 1, plat = { 'line-cap': 'butt' }, pont = n > 0;
  const l = (id, filter, paint, plus = {}, layout = {}) => L.push({ id: `rue-${id}-${s}`, type: 'line', source: 'pave', 'source-layer': 'rue', filter: ['all', niveau(n), filter], layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': TRI, ...layout }, paint: { 'line-opacity': op, ...paint }, ...plus });
  const classe = (b) => ['match', g('k'), ['auto', 'bret'], c['auto' + b], 'prim', c['prim' + b], 'sec', c['sec' + b], 'ter', c['ter' + b], 'priv', c['priv' + b], c['loc' + b]], parClasse = (b) => lin(15, classe(b), 15.9, classe('P' + b)), marque = lin(15.2, c.axe, 15.9, c.marque);
  l('trottoir', ROUTIERS, { 'line-color': c.trottoir, 'line-width': largeur(0, 4.4) }, { minzoom: 15.4 }, pont ? plat : {});
  l('trottoir-bord', ROUTIERS, { 'line-color': c.trottoirBord, 'line-width': 0.9, 'line-gap-width': largeur(0, 4.4), 'line-opacity': lin(16, 0, 16.6, pont ? 0 : op) }, { minzoom: 16 }, pont ? plat : {});
  l('pied', parmi('k', 'pied'), { 'line-color': c.pied, 'line-width': exp(14, 0.8, 18, 2.2), 'line-dasharray': [1.4, 1.1], 'line-opacity': lin(13.8, 0, 14.6, op) }, { minzoom: 13.8 }, plat);
  l('cyc-fond', parmi('k', 'cyc'), { 'line-color': c.cycFond, 'line-width': exp(14, 1.6, 16, 3.2, 18, 12), 'line-opacity': lin(13.8, 0, 14.6, op) }, { minzoom: 13.8 });
  l('cyc', parmi('k', 'cyc'), { 'line-color': c.cyc, 'line-width': exp(14, 1, 18, 2.4), 'line-dasharray': [3, 1.2], 'line-opacity': lin(13.8, 0, 14.6, op) }, { minzoom: 13.8 }, plat);
  l('esc', parmi('k', 'esc'), { 'line-color': c.esc, 'line-width': exp(15, 1.6, 18, 9), 'line-dasharray': [0.18, 0.18] }, { minzoom: 14.8 }, plat);
  l('bord', ROUTIERS, { 'line-color': parClasse('Bord'), 'line-width': largeur(2) }, {}, pont ? plat : {});
  l('chaussee', ROUTIERS, { 'line-color': parClasse(''), 'line-width': largeur(0) }, {}, pont ? { 'line-cap': 'square' } : {});
  l('bus', ['==', g('bus'), 1], { 'line-color': c.axe, 'line-width': exp(15, 1.5, 18, 9), 'line-opacity': 0.5 }, { minzoom: 15 });
  l('axe', ['all', ROUTIERS, ['!=', ou('su', 0), 1], ['>=', ou('v', 0), 2], ['!=', ou('v', 0), 3], ['<=', g('i'), 4], ['!=', ou('rp', 0), 1]], { 'line-color': marque, 'line-width': exp(16, 0.9, 19, 3.6), 'line-dasharray': [7, 6], 'line-opacity': lin(15.6, 0, 16.2, op) }, { minzoom: 15.6 }, plat);
  l('voies', ['all', ROUTIERS, ['==', ou('su', 0), 1], ['match', ou('v', 0), [2, 4], true, false], ['!=', ou('rp', 0), 1]], { 'line-color': marque, 'line-width': exp(16, 0.9, 19, 3.6), 'line-dasharray': [4, 8], 'line-opacity': lin(15.6, 0, 16.2, op) }, { minzoom: 15.6 }, plat);
  const file = (cote) => ['*', g('l'), ['match', ou('v', 0), 3, cote / 6, 4, cote / 4, cote * 0.3]]; // trois files ou plus : le nombre de voies releve par l'IGN
  for (const cote of [-1, 1]) l(cote < 0 ? 'file-g' : 'file-d', ['all', ROUTIERS, ['>=', ou('v', 0), 3], ['!=', ou('rp', 0), 1]], { 'line-color': marque, 'line-width': exp(16, 0.8, 19, 3.2), 'line-dasharray': [4, 8], 'line-offset': exp(16, ['*', file(cote), K * 2 ** 16], 20, ['*', file(cote), K * 2 ** 20]), 'line-opacity': lin(16, 0, 16.5, op) }, { minzoom: 16 }, plat);
  l('cotecycl', ['==', g('cyc'), 2], { 'line-color': c.cyc, 'line-width': exp(15, 0.6, 18, 2.4), 'line-offset': exp(15, 1.6, 18, 11), 'line-dasharray': [3, 1.5] }, { minzoom: 15 }, plat);
  return L;
}
function rails(n, c) {
  const s = suffixe(n), f = (...k) => ['all', niveau(n), parmi('k', ...k)], base = { type: 'line', source: 'pave', 'source-layer': 'rail' }, w = (a, b) => ['match', g('k'), 'rer', a, b];
  return [
    { id: 'rail-ballast-' + s, ...base, filter: f('rer'), minzoom: 14.5, paint: { 'line-color': c.ballast, 'line-width': exp(14.5, 3, 18, 26), 'line-opacity': n < 0 ? 0 : 1 } },
    { id: 'rail-' + s, ...base, filter: f('rer', 'serv'), paint: { 'line-color': c.rail, 'line-width': exp(11, w(1.2, 0.5), 15, w(2.4, 1), 18, w(8, 4)), 'line-opacity': n < 0 ? 0.3 : 1 } },
    { id: 'rail-traverses-' + s, ...base, filter: f('rer', 'serv'), minzoom: 14.5, paint: { 'line-color': c.traverse, 'line-width': exp(15, w(1.2, 0.4), 18, w(5, 2)), 'line-dasharray': [1.2, 1.2], 'line-opacity': n < 0 ? 0.3 : 1 } },
  ];
}
// Lieux representes par un modele en blocs quand on est loin ; monuments qui gardent leur modele de pres
const MODELE = ['all', ['<=', g('r'), 3], parmi('ic', 'mairie', 'train', 'culte', 'eglise', 'ecole', 'theatre', 'cine', 'musee', 'etal', 'sport', 'hopital')];
const MONUMENT = ['all', parmi('ic', 'mairie', 'train', 'eglise'), ['<=', g('r'), 3]];
export const SOUS = exp(13, ['literal', [0, 26]], 16.2, ['literal', [0, 32]], 17, ['literal', [0, 46]], 18, ['literal', [0, 88]], 20, ['literal', [0, 340]]); // etiquette sous le monument, pas dessus

export function style(theme = 'jour') {
  const n = theme === 'nuit' ? 1 : 0, c = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v[n]])), r = g('r'), nom = ou('nom', '');
  const S = (id, type, sl, plus) => ({ id, type, source: 'pave', 'source-layer': sl, ...plus }), texte = (couleur, l = 1.6, halo = c.halo) => ({ 'text-color': couleur, 'text-halo-color': halo, 'text-halo-width': l, 'text-halo-blur': 0.3 });
  const trait = (id, source, couleur, w, plus = {}, paint = {}) => ({ id, type: 'line', source, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleur, 'line-width': exp(...w), ...paint }, ...plus });
  const aplat = { 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-padding': 0 };
  const groupe = ['match', g('g'), 'transport', c.encre, 'manger', c.tManger, 'soin', c.tSoin, ['loisir', 'vert'], c.tLoisir, 'ecole', c.tEcole, 'culture', c.tCulture, c.encre2];
  const badge = { 'icon-image': ['concat', g('g'), '-', g('ic')], 'icon-padding': 1, 'symbol-sort-key': r, 'text-anchor': 'left', 'text-justify': 'left', 'text-line-height': 1.05, 'text-optional': true, 'text-padding': 2 };
  const repere = (id, zooms, filter, champ) => S(id, 'symbol', 'poi', { ...zooms, filter, layout: { ...badge, 'icon-size': lin(12.4, 0.72, 16, 0.95), 'text-field': champ, 'text-font': [G], 'text-size': lin(13, 11.5, 16, 14), 'text-offset': [1.2, 0], 'text-max-width': 9 }, paint: { ...texte(c.encre, 1.8), 'icon-translate': SOUS, 'text-translate': SOUS } });
  const nomRue = (id, plus = {}) => S(id, 'symbol', 'nomrue', { minzoom: 13.7, filter: ['all', ['has', 'nom'], ['step', z, ['<=', g('i'), 3], 14, ['<=', g('i'), 4], 15, ['<=', g('i'), 5], 16, true]], layout: { 'symbol-placement': 'line', 'symbol-spacing': NOMS_SERRES, 'text-field': g('nom'), 'text-font': ['case', ['<=', g('i'), 3], ['literal', [G]], ['literal', [M]]], 'text-size': lin(13, ['match', g('i'), [1, 2, 3], 10.5, 9.5], 16, ['match', g('i'), [1, 2, 3], 13.5, 4, 13, 12], 19, ['match', g('i'), [1, 2, 3], 18, 4, 17, 16]), 'text-max-angle': 22, 'text-padding': 6, 'text-letter-spacing': 0.015, 'symbol-sort-key': g('i'), 'text-rotation-alignment': 'map', 'text-pitch-alignment': 'viewport' }, paint: texte(c.encre2, 1.7), ...plus });
  const plaques = ({ 'source-layer': _, ...l }) => ({ ...l, source: 'plaques', minzoom: 13, filter: ['has', 'nom'], layout: { ...l.layout, 'symbol-sort-key': 0, 'symbol-spacing': lin(13, 240, 17, 460, 19, 900), 'text-padding': 3, 'text-font': [G], 'text-size': lin(13, 11.5, 16, 14, 19, 18) } });
  const choisi = (id, filter, paint) => ({ id, type: 'symbol', source: 'reperes', filter, layout: { 'icon-image': g('ic'), 'icon-size': ou('t', 1), 'symbol-sort-key': ou('o', 0), 'icon-allow-overlap': true, 'text-field': nom, 'text-font': [G], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, 0.9], 'text-optional': true, 'text-max-width': 12 }, paint: { ...texte(c.trajet, 2, c.fond), ...paint } });
  const source = () => ({ type: 'geojson', data: vide() });
  return {
    version: 8, name: 'Pavé', sources: { pave: { type: 'vector', tiles: ['pave://{z}/{x}/{y}'], minzoom: 11, maxzoom: 16 }, trajet: source(), variantes: source(), fleche: source(), reperes: source(), garde: source(), plaques: source(), bulles: source(), feux: source() },
    layers: [
      { id: 'fond', type: 'background', paint: { 'background-color': c.sol } },
      S('sol', 'fill', 'sol', { paint: { 'fill-color': ['match', g('k'), ...['ecole', 'sante', 'sport', 'activite', 'public', 'parc', 'place', 'cimetiere', 'parking'].flatMap((k) => [k, c[k]]), c.sol] } }),
      S('veg', 'fill', 'veg', { paint: { 'fill-color': ['match', g('k'), 'haie', c.haie, c.bois], 'fill-opacity': ['match', g('k'), 'haie', 0.75, 1] } }),
      S('jeu', 'fill', 'jeu', { paint: { 'fill-color': ['match', g('k'), 'tennis', c.tennis, 'foot', c.foot, 'piste', c.piste, 'bassin', c.marne, c.jeux] } }),
      S('jeul', 'line', 'jeul', { minzoom: 15.8, paint: { 'line-color': c.blanc, 'line-width': exp(16, 0.7, 19, 2.4) } }),
      S('parcelle', 'line', 'parcelle', { minzoom: 16.1, paint: { 'line-color': c.parcelle, 'line-width': exp(16, 0.6, 19, 1.6), 'line-opacity': lin(16.1, 0, 16.7, 1) } }),
      S('eau', 'fill', 'eau', { paint: { 'fill-color': c.marne } }),
      S('eau-bord', 'line', 'eau', { minzoom: 13, paint: { 'line-color': c.marneBord, 'line-width': exp(13, 0.8, 18, 5) } }),
      S('lim', 'line', 'lim', { paint: { 'line-color': ['case', ['==', ou('sm', 0), 1], c.limSM, c.lim], 'line-width': ['case', ['==', ou('sm', 0), 1], 1.4, 0.9], 'line-dasharray': [5, 2.5], 'line-opacity': lin(14.5, 0.9, 16.5, 0.25) } }),
      ...rails(-1, c), ...rues(-1, c),
      S('bati', 'fill', 'bati', { maxzoom: 15.3, minzoom: 13, paint: { 'fill-color': c.bati, 'fill-outline-color': lin(13, c.bati, 14.2, c.batiBord), 'fill-opacity': lin(13, 0.55, 13.8, 1, 14.75, 1, 15.05, 0) } }),
      ...rails(0, c), ...rues(0, c),
      S('ouv', 'line', 'ouv', { minzoom: 14.5, paint: { 'line-color': c.ouvrage, 'line-width': exp(15, 0.8, 18, 3) } }),
      S('ouvs', 'fill', 'ouvs', { minzoom: 14, filter: ['!=', g('k'), 'pont'], paint: { 'fill-color': c.tablier, 'fill-opacity': 0.9 } }),
      S('tablier', 'fill', 'tablier', { minzoom: 14, paint: { 'fill-color': c.tablier } }),
      S('tablier-bord', 'line', 'tablier', { minzoom: 14, paint: { 'line-color': c.ouvrage, 'line-width': exp(14, 0.5, 18, 1.5) } }),
      ...rails(1, c), ...rues(1, c),
      S('sens', 'symbol', 'rue', { minzoom: 15.7, filter: ['all', ['==', g('su'), 1], ROUTIERS, ['!=', ou('rp', 0), 1]], layout: { ...aplat, 'symbol-placement': 'line', 'symbol-spacing': 110, 'icon-image': 'sens', 'icon-size': lin(16, 0.62, 18, 1.15, 20, 2) }, paint: { 'icon-opacity': lin(15.7, 0, 16.1, 1) } }),
      S('det', 'symbol', 'det', { minzoom: 16, filter: ['!=', g('k'), 'feu'], layout: { ...aplat, 'icon-image': ['concat', g('k'), '-', ou('l', 6), ['case', ['all', ['==', ou('su', 0), 1], ['!=', g('k'), 'zebra']], '-u', '']], 'icon-rotate': ou('a', 0), 'icon-size': echelle }, paint: { 'icon-opacity': lin(16, 0, 16.5, n ? 0.45 : 1) } }),
      S('voile', 'fill', 'voile', { paint: { 'fill-color': c.sol, 'fill-opacity': lin(12, 0.42, 14.5, 0.28, 16, 0) } }),
      S('hors', 'fill', 'hors', { paint: { 'fill-color': c.hors } }),
      { id: 'repere-sol', type: 'background', layout: { visibility: 'none' } }, // place des couches WebGL du sol
      trait('variantes-bord', 'variantes', c.fond, [12, 6, 16, 12, 19, 30]), trait('variantes', 'variantes', ['case', ['has', 'r'], c.trajet, c.variante], [12, 3.4, 16, 8, 19, 22]),
      trait('trajet-bord', 'trajet', c.trajetBord, [12, 6.5, 16, 12.5, 19, 34], { filter: ['==', g('p'), 0] }), trait('trajet-fait', 'trajet', c.fait, [12, 4, 16, 9, 19, 24], { filter: ['==', g('p'), 1] }), trait('trajet', 'trajet', c.trajet, [12, 4.4, 16, 9.4, 19, 28], { filter: ['==', g('p'), 0] }),
      { id: 'trajet-sens', type: 'symbol', source: 'trajet', minzoom: 14.5, filter: ['==', g('p'), 0], layout: { ...aplat, 'symbol-placement': 'line', 'symbol-spacing': 70, 'icon-image': 'chevron', 'icon-size': lin(15, 0.6, 17, 0.95, 19, 2) } },
      { id: 'liaison', type: 'line', source: 'trajet', filter: ['==', g('p'), 2], layout: { 'line-cap': 'round' }, paint: { 'line-color': c.trajet, 'line-width': exp(12, 2.6, 17, 5), 'line-dasharray': [0.01, 1.9] } },
      trait('fleche-bord', 'fleche', c.trajetBord, [15, 7, 17, 13, 19, 32], { filter: ['==', ['geometry-type'], 'LineString'] }), trait('fleche', 'fleche', '#FFFFFF', [15, 4.5, 17, 8.5, 19, 21], { filter: ['==', ['geometry-type'], 'LineString'] }),
      { id: 'fleche-pointe', type: 'symbol', source: 'fleche', filter: ['has', 'cap'], layout: { ...aplat, 'icon-image': 'pointe', 'icon-rotate': g('cap'), 'icon-size': exp(15, 0.4, 17, 0.72, 19, 1.9) } },
      { id: 'repere-cubes', type: 'background', layout: { visibility: 'none' } }, // place des batiments en cubes
      // l'itineraire reste lisible par-dessus le decor : opaque de loin, en transparence de pres
      trait('trajet-dessus-bord', 'trajet', c.trajetBord, [12, 6.5, 16, 12.5, 19, 34], { filter: ['==', g('p'), 0], maxzoom: 16.2 }, { 'line-opacity': lin(15, 1, 16.2, 0) }),
      trait('trajet-dessus', 'trajet', c.trajet, [12, 4.4, 16, 9.4, 19, 28], { filter: ['==', g('p'), 0] }, { 'line-opacity': DESSUS }),
      S('feux', 'symbol', 'det', { minzoom: 16.2, maxzoom: 18.6, filter: ['==', g('k'), 'feu'], layout: { 'icon-image': 'feu', 'icon-size': lin(16, 0.6, 18, 0.9), 'icon-anchor': 'bottom', 'icon-padding': 4 }, paint: { 'icon-opacity': lin(16.2, 0, 16.5, 1, 18.3, 1, 18.6, 0) } }),
      S('num', 'symbol', 'num', { minzoom: 16.9, layout: { 'text-field': g('n'), 'text-font': [M], 'text-size': lin(17, 10, 19, 13.5), 'text-padding': 3 }, paint: { ...texte(c.encre3, 1.4), 'text-opacity': lin(16.9, 0, 17.3, 1) } }),
      S('nom-place', 'symbol', 'nom', { minzoom: 15.9, filter: ['==', g('k'), 'place'], layout: { 'text-field': g('nom'), 'text-font': [G], 'text-size': 13.5, 'text-max-width': 8, 'text-letter-spacing': 0.02, 'text-padding': 6 }, paint: texte(c.encre3, 1.8) }),
      S('bus', 'symbol', 'bus', { minzoom: 15.6, layout: { 'icon-image': ['step', z, 'arret', 17, 'transport-bus'], 'icon-size': ['step', z, 0.8, 17, 0.74], 'text-field': ['step', z, '', 18, ['format', g('nom'), {}, '\n', {}, g('li'), { 'font-scale': 0.92, 'text-color': c.encre3 }]], 'text-font': [M], 'text-size': 11.5, 'text-anchor': 'left', 'text-offset': [1.15, 0], 'text-justify': 'left', 'text-optional': true, 'text-max-width': 11, 'symbol-sort-key': 60 }, paint: texte(c.encre2, 1.5) }),
      S('nom-eau', 'symbol', 'eaul', { minzoom: 12, layout: { 'symbol-placement': 'line', 'symbol-spacing': lin(12, 420, 15, 900, 17, 2200, 19, 4000), 'text-field': g('nom'), 'text-font': [M], 'text-size': lin(12, 12, 16, 17), 'text-letter-spacing': 0.14, 'text-max-angle': 24, 'text-pitch-alignment': 'viewport' }, paint: texte(c.marneTexte, 1.2, c.marne) }),
      S('poi', 'symbol', 'poi', { minzoom: 13.6, filter: ['step', z, ['all', ['!', MODELE], ['<=', r, 2]], 14, ['all', ['!', MODELE], ['<=', r, 3], ['!=', g('ic'), 'pompe']], 15, ['all', ['!', MODELE], ['<=', r, 5]], 16, ['all', ['!', MONUMENT], ['<=', r, 6]], 17, ['all', ['!', MONUMENT], ['<=', r, 8]], 18, ['!', MONUMENT]],
        layout: { ...badge, 'icon-size': lin(12, 0.7, 15, 0.82, 17, 1), 'text-field': ['step', z, '', 15, ['case', ['<=', r, 4], nom, ''], 16, ['case', ['<=', r, 6], nom, ''], 17, nom], 'text-font': ['case', ['<=', r, 3], ['literal', [G]], ['literal', [M]]], 'text-size': lin(13, 11, 16, ['case', ['<=', r, 3], 13, 12], 18, 13.5), 'text-offset': [1.25, 0], 'text-max-width': 8.5 }, paint: texte(groupe, 1.6) }),
      nomRue('nom-rue'), // place avant les commerces : pour se reperer, le nom de la rue compte plus
      S('nom-lieu', 'symbol', 'nom', { maxzoom: 16.4, minzoom: 12.6, filter: ['step', z, ['all', ['==', g('k'), 'quartier'], ['<=', r, 5]], 15, ['==', g('k'), 'quartier']], layout: { 'text-field': g('nom'), 'text-font': [G], 'text-size': lin(11, 11, 14, 14, 16.5, 13.5), 'text-max-width': 8, 'text-letter-spacing': 0.02, 'text-padding': 6, 'symbol-sort-key': r }, paint: texte(c.encre3, 1.8) }),
      repere('poi-modele', { minzoom: 12.4, maxzoom: 16.2 }, ['all', MODELE, ['step', z, ['<=', r, 1], 14, ['<=', r, 3]]], ['step', z, '', 13, ['case', ['<=', r, 1], nom, ''], 15, nom]),
      repere('poi-monument', { minzoom: 16.2 }, MONUMENT, nom),
      S('nom-commune', 'symbol', 'nom', { maxzoom: 15, filter: ['==', g('k'), 'commune'], layout: { 'text-field': g('nom'), 'text-font': [G], 'text-size': lin(11, ['case', ['==', r, 0], 14, 12], 14, ['case', ['==', r, 0], 21, 17.5]), 'text-max-width': 8, 'text-letter-spacing': 0.02, 'text-padding': 8, 'symbol-sort-key': r }, paint: texte(c.encre, 2) }),
      { id: 'feux-trajet', type: 'symbol', source: 'feux', layout: { 'icon-image': 'feu', 'icon-size': lin(16, 0.75, 18, 1.05), 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-padding': 2 } },
      { id: 'garde', type: 'symbol', source: 'garde', layout: { 'icon-image': 'vide', 'icon-allow-overlap': true, 'icon-padding': 1 } }, // reserve la place du trajet : aucune etiquette de lieu ne s'y pose
      plaques(nomRue('nom-trajet', { paint: { 'text-color': '#FFFFFF', 'text-halo-color': c.trajet, 'text-halo-width': 2.4, 'text-halo-blur': 0 } })), // blanc sur email, comme une plaque posee sur le trajet
      { id: 'garde-fleche', type: 'symbol', source: 'fleche', filter: ['has', 'g'], layout: { 'icon-image': 'vide', 'icon-allow-overlap': true, 'icon-padding': 9 } }, // aucun nom sur la fleche de virage
      choisi('reperes', ['!', ['has', 'bas']]), choisi('reperes-bas', ['has', 'bas'], { 'icon-translate': SOUS, 'text-translate': SOUS }),
      { id: 'bulles', type: 'symbol', source: 'bulles', layout: { 'icon-image': ['case', ['==', g('oui'), 1], 'bulle-oui', 'bulle-non'], 'icon-text-fit': 'both', 'icon-text-fit-padding': [1, 3, 1, 3], 'text-field': g('t'), 'text-font': [G], 'text-size': 14, 'icon-allow-overlap': true, 'text-allow-overlap': true, 'symbol-sort-key': g('oui') }, paint: { 'text-color': ['case', ['==', g('oui'), 1], '#FFFFFF', '#36322C'] } },
    ],
  };
}
export const NOMS_SERRES = lin(14, 260, 16, 290, 17, 320, 18, 350, 19, 380, 20, 500), NOMS_ESPACES = lin(14, 280, 16, 420, 17, 640, 18, 900, 20, 1600); // écart entre deux noms d'une même rue, en exploration et en conduite (vue rasante : les rues lointaines se répéteraient)
export const DESSUS = lin(15, 1, 16.2, 0.55, 17.5, 0.36); // le trajet par-dessus le decor : opaque de loin, en transparence de pres
export const vide = () => ({ type: 'FeatureCollection', features: [] });
// Change de theme sans recharger la carte : on ne touche qu'aux couleurs
export function appliquerTheme(map, theme) { for (const l of style(theme).layers) if (map.getLayer(l.id)) for (const [k, v] of Object.entries(l.paint || {})) if (/color/.test(k)) map.setPaintProperty(l.id, k, v); }
