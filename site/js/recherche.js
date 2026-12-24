// Recherche d'adresses, de rues et de lieux, entierement sur l'appareil.
export const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
const ABR = { av: 'avenue', ave: 'avenue', bd: 'boulevard', bld: 'boulevard', boul: 'boulevard', bvd: 'boulevard', r: 'rue', pl: 'place', st: 'saint', ste: 'sainte', gal: 'general', gen: 'general', mal: 'marechal', dr: 'docteur', imp: 'impasse', sq: 'square', all: 'allee', ch: 'chemin', chem: 'chemin', rte: 'route', pt: 'pont', prom: 'promenade', res: 'residence', cdt: 'commandant', cne: 'capitaine', pdt: 'president', stmaur: 'saint maur', ndame: 'notre dame', rer: 'rer' };
const VIDE = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'et', 'a', 'au', 'aux', 'en', 'sur']);
const TYPES = new Set(['carrefour', 'rue', 'avenue', 'boulevard', 'place', 'impasse', 'allee', 'quai', 'villa', 'square', 'chemin', 'route', 'passage', 'sentier', 'promenade', 'cours', 'voie', 'cite', 'residence', 'pont']);
export const CATEGORIES = [
  { cle: 'parking', nom: 'Parkings', ic: 'parking', g: 'mobilite', ok: (l) => l[1] === 'parking' },
  { cle: 'essence', nom: 'Carburant', ic: 'pompe', g: 'mobilite', ok: (l) => l[1] === 'pompe' },
  { cle: 'borne', nom: 'Recharge', ic: 'borne', g: 'mobilite', ok: (l) => l[1] === 'borne' },
  { cle: 'gare', nom: 'RER et métro', ic: 'train', g: 'transport', ok: (l) => l[3] === 'transport' && (l[1] === 'train' || l[1] === 'metro') && !/pas encore/.test(l[2]) },
  { cle: 'courses', nom: 'Courses', ic: 'caddie', g: 'achat', ok: (l) => l[3] === 'achat' },
  { cle: 'pain', nom: 'Boulangeries', ic: 'pain', g: 'manger', ok: (l) => l[1] === 'pain' },
  { cle: 'resto', nom: 'Restaurants', ic: 'couverts', g: 'manger', ok: (l) => l[1] === 'couverts' },
  { cle: 'pharmacie', nom: 'Pharmacies', ic: 'mortier', g: 'soin', ok: (l) => l[2] === 'Pharmacie' },
  { cle: 'ecole', nom: 'Écoles', ic: 'ecole', g: 'ecole', ok: (l) => l[3] === 'ecole' },
  { cle: 'parc', nom: 'Parcs', ic: 'arbre', g: 'vert', ok: (l) => l[3] === 'vert' },
];
const SYN = { gare: 'gare rer train', metro: 'metro station', caddie: 'supermarche courses epicerie', pain: 'boulangerie pain', couverts: 'restaurant resto manger', tasse: 'cafe bar', borne: 'borne recharge electrique', pompe: 'essence station service carburant', parking: 'parking stationnement', billet: 'banque distributeur', lettre: 'poste courrier', train: 'gare rer', ecole: 'ecole primaire maternelle elementaire', mortier: 'pharmacie medicament', hopital: 'hopital urgences clinique sante', coeur: 'medecin docteur sante soin', lit: 'hotel dormir', ciseaux: 'coiffeur', stele: 'cimetiere', livre: 'bibliotheque mediatheque livres', culte: 'eglise' };
const CHIFFRES = { un: '1', deux: '2', trois: '3', quatre: '4', cinq: '5', six: '6', sept: '7', huit: '8', neuf: '9', dix: '10', onze: '11', douze: '12', treize: '13', quatorze: '14', quinze: '15', dixhuit: '18' };
const MOIS = /^(janvier|fevrier|mars|avril|mai|juin|juillet|aout|sept\w*|oct\w*|nov\w*|dec\w*)$/;
const proche = (a, b) => { // au plus une faute de frappe, jamais sur la premiere lettre
  if (Math.abs(a.length - b.length) > 1 || (a[0] !== b[0] && !(a[0] === b[1] && a[1] === b[0]))) return false; let i = 0, j = 0, f = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++f > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; } else { i++; j++; } } return f + (a.length - i) + (b.length - j) <= 1;
};
const melange = (a, b) => a.length === b.length && [...a].sort().join('') === [...b].sort().join('');
// mots courts : on n'accepte qu'une lettre en plus, en moins ou deux lettres inversees, sinon « ikea » trouverait « idéal »
const semblable = (t, w) => (t.length > 4 ? proche(t, w) : t.length === 4 && t[0] === w[0] && (w.length !== 4 || melange(t, w)) && proche(t, w));
export class Recherche {
  constructor(r) {
    this.r = r; const com = r.communes.map((c) => norm(c).split(' '));
    const mots = (n) => norm(n).split(' ').filter(Boolean).map((m) => CHIFFRES[m] || m);
    this.V = r.voies.map((v, i) => ({ i, mots: mots(v[0]), com: com[v[1]], base: (v[1] === 0 ? 1.6 : 0) + Math.min(0.6, Math.log10(1 + v[4]) * 0.28) }));
    (r.sansnum || []).forEach(([nom, c], i) => this.V.push({ i: -1 - i, mots: mots(nom), com: com[c], base: c === 0 ? 1.4 : -0.2 }));
    this.L = r.lieux.map((l, i) => ({ i, mots: norm(l[0] || '').split(' ').filter(Boolean), autres: norm(`${l[2] || ''} ${SYN[l[1]] || ''}`).split(' ').filter(Boolean), base: 2.6 - r.rang[i] * 0.35 - (l[1] === 'pompe' ? 0.7 : l[1] === 'bus' ? 0.4 : 0) }));
    this.Q = [...(r.quartiers || []).map((q, i) => ({ i, mots: mots(q[0]), com: norm(q[4] || '').split(' ').filter(Boolean), base: (q[4] === 'Saint-Maur-des-Fossés' ? 2.7 : 1.5) - q[3] * 0.14 })), ...(r.centres || []).map((q, i) => ({ i: -1 - i, mots: mots(q[0]), com: [], base: 3 }))];
    this.F = new Map(); for (const v of [...this.V, ...this.Q]) for (const m of new Set([...v.mots, ...v.com])) this.F.set(m, (this.F.get(m) || 0) + 1); for (const l of this.L) for (const m of new Set([...l.mots, ...l.autres])) this.F.set(m, (this.F.get(m) || 0) + 1); this.mots = [...this.F.keys()]; this.genres = new Set(this.L.flatMap((l) => l.autres));
  }
  _note(q, mots, second, tiers = [], enseigne = false) { // chaque mot saisi doit se retrouver ; renvoie un score, ou -1
    let s = 0, noms = 0, k = -1; this.flou = ''; for (const t of q) { // k, j : rang du mot, sans compter les articles (« la poste » = « Poste de … »)
      if (!VIDE.has(t)) k++; let m = 0, faute = false, j = -1; for (const w of mots) { if (!VIDE.has(w)) j++; if (w === t) { m = Math.max(m, 3 + (j === k ? 0.6 : 0)); faute = false; } else if (w.startsWith(t)) { m = Math.max(m, 1.6 + (t.length / w.length) * 1.2 + (j === k ? 0.5 : 0)); faute = false; } else if (t.length > 3 && w.length > 3 && !/\d/.test(t) && (semblable(t, w) || (t.length > 4 && w.length > t.length && proche(t, w.slice(0, t.length))))) { if (!m) faute = true; m = Math.max(m, 1.1); } }
      if (m) noms++; if (faute) this.flou = t; if (!m) for (const w of second) if (w === t || (t.length > 2 && w.startsWith(t))) { m = Math.max(m, 1.3); } if (!m) for (const w of tiers) if (w === t || (t.length > 2 && w.startsWith(t))) m = Math.max(m, 0.8); if (!m) { if (VIDE.has(t) || /^94\d{0,3}$/.test(t)) continue; return -1; } s += TYPES.has(t) && !(enseigne && t === 'carrefour') ? m * 0.45 : VIDE.has(t) ? m * 0.1 : m;
    }
    if (!noms && !second.length) return -1; const utiles = mots.filter((w) => !VIDE.has(w) && !TYPES.has(w)).length; return s - Math.max(0, utiles - q.length) * 0.22;
  }
  connu(m) { return VIDE.has(m) || /^\d/.test(m) || this.F.has(m) || this.mots.some((w) => (m.length > 2 && w.startsWith(m)) || (m.length > 3 && semblable(m, w))); }
  chercher(texte, pres = null, max = 8) {
    const r = this._chercher(texte, pres, max); if (r.length) return r; const m = norm(texte).split(' ').filter(Boolean).flatMap((x) => (ABR[x] || x).split(' ')); if (m.length < 2) return r;
    for (let k = 0; k + 1 < m.length; k++) if (m[k].length + m[k + 1].length > 3 && !/\d/.test(m[k] + m[k + 1])) { const t = this._chercher([...m.slice(0, k), m[k] + m[k + 1], ...m.slice(k + 2)].join(' '), pres, max); if (t.length) return t; }
    if (!m.every((x) => this.connu(x))) return r; // un mot inconnu partout : mieux vaut ne rien proposer qu'une rue au hasard
    const utiles = m.map((x, i) => [this.F.get(x) || 1, i]).filter(([, i]) => !VIDE.has(m[i]) && !/^\d/.test(m[i])).sort((a, b) => this.genres.has(m[b[1]]) - this.genres.has(m[a[1]]) || b[0] - a[0]); if (utiles.length < 2) return r;
    for (const [, i] of utiles.slice(0, -1)) { if (m.filter((x, k) => k !== i && !VIDE.has(x) && !TYPES.has(x) && !/^\d/.test(x)).length === 0) continue; const t = this._chercher(m.filter((_, k) => k !== i).join(' '), pres, max); if (t.length) return Object.assign(t, { ignore: m[i] }); } return r;
  }
  _chercher(texte, pres, max) {
    let q = norm(texte).split(' ').filter(Boolean).flatMap((m) => (ABR[m] || m).split(' ')); if (!q.length) return []; let num = 0, rep = ''; const R = this.r;
    q = q.map((m, i) => (CHIFFRES[m] && (MOIS.test(q[i + 1] || '') || i) ? CHIFFRES[m] : m)); const n = q.findIndex((m) => /^\d{1,4}$/.test(m)); if (n >= 0 && q.length > 1 && !MOIS.test(q[n + 1] || '') && (n === 0 || n === q.length - 1)) { num = +q[n]; q.splice(n, 1); if (/^(bis|ter|quater|[a-d])$/.test(q[n] || '')) rep = q.splice(n, 1)[0]; } else { const c = q.findIndex((m) => /^\d{1,4}(bis|ter|[a-d])$/.test(m)); if (c >= 0) { const g = q[c].match(/^(\d+)(.+)$/); num = +g[1]; rep = g[2]; q.splice(c, 1); } }
    q = q.filter((m) => !/^\d{5}$/.test(m)); const o = [];
    const loin = (x, y) => (pres ? Math.min(2.2, Math.hypot(x - pres.x, y - pres.y) / 2200) : 0);
    if (q.length) for (const v of this.V) { const s = this._note(q, v.mots, [], v.com); if (s <= 0) continue; const [x, y] = this.milieu(v.i); o.push({ s: s + v.base + (num ? 2.5 : 0) - loin(x, y) * 0.7, v: v.i, x, y, f: this.flou }); }
    if (q.length && !num) for (const l of this.L) { const s = this._note(q, l.mots, l.autres, [], true), f = this.flou; if (s <= 0) continue; const x = R.lx[l.i] / 10, y = R.ly[l.i] / 10, genre = q.every((t) => VIDE.has(t) || l.autres.some((w) => w === t || (t.length > 3 && w.startsWith(t)))); o.push({ s: s + l.base + (genre ? 2 : 0) - loin(x, y) * (genre ? 1.7 : 1), l: l.i, x, y, f }); }
    if (q.length && !num) for (const v of this.Q) { const s = this._note(q, v.mots, [], v.com); if (s > 0) { const [, x, y] = this.zone(v.i); o.push({ s: s + v.base - loin(x, y) * 0.4, q: v.i, x, y, f: this.flou }); } }
    o.sort((a, b) => b.s - a.s); const res = [], surs = o.reduce((n, c) => n + !c.f, 0) > 2; // assez de résultats exacts : on ne complète pas avec des mots seulement ressemblants
    for (const c of o) { if (surs && c.f) continue; const f = c.q != null ? this.quartier(c.q) : c.v != null ? (num && c.v >= 0 ? this.adresse(c.v, num, rep) : this.voie(c.v, pres, num)) : this.lieu(c.l); if (f.note && res.length && c.s < o[0].s - 1) continue; if (res.some((r) => r.titre === f.titre && r.type === f.type && (c.v != null ? r.commune === f.commune : r.ic === f.ic && Math.hypot(r.x - f.x, r.y - f.y) < 320))) continue; f.score = c.s; res.push(f); if (res.length >= max) break; }
    if (o.length && res.length && o[0].f) res.approche = o[0].f; return res; // le meilleur resultat ne tient qu'a une faute de frappe supposee : on le dira
  }
  zone(i) { return i < 0 ? this.r.centres[-1 - i] : this.r.quartiers[i]; }
  quartier(i) { const [nom, x, y, , c] = this.zone(i); return { type: 'quartier', titre: nom, genre: i < 0 ? 'Commune' : c ? `Quartier de ${c === 'Saint-Maur-des-Fossés' ? 'Saint-Maur' : c}` : 'Quartier', commune: c || '', adresse: '', x, y, ic: 'repere', g: 'service', id: 'q' + i }; }
  milieu(i) { if (i < 0) return this.r.sansnum[-1 - i].slice(2); const d = this.r.voies[i], k = d[3] + (d[4] >> 1); return [this.r.vx[k] / 10, this.r.vy[k] / 10]; }
  voie(i, pres, num = 0) {
    if (i < 0) { const [nom, c, x, y] = this.r.sansnum[-1 - i]; return { type: 'voie', titre: nom, note: num ? `Pas de n° ${num} connu dans cette rue` : '', commune: this.r.communes[c], cp: '', voie: nom, x, y, ic: 'rue', g: 'service', id: 's' + (-1 - i) }; } // une rue entiere : on vise l'adresse la plus proche de l'utilisateur, sinon le milieu
    const [nom, c, cp, d, n] = this.r.voies[i]; let k = d + (n >> 1); if (pres) { let m = Infinity; for (let j = d; j < d + n; j++) { const e = Math.hypot(this.r.vx[j] / 10 - pres.x, this.r.vy[j] / 10 - pres.y); if (e < m) { m = e; k = j; } } }
    return { type: 'voie', titre: nom, commune: this.r.communes[c], cp, voie: nom, x: this.r.vx[k] / 10, y: this.r.vy[k] / 10, ic: 'rue', g: 'service', id: 'v' + i };
  }
  adresse(i, num, rep = '') {
    const [nom, c, cp, d, n] = this.r.voies[i], R = this.r; let k = -1, m = Infinity; for (let j = d; j < d + n; j++) { const e = Math.abs(R.num[j] - num) * 2 + (norm(R.reps[R.rep[j]]) === rep ? 0 : 0.5) + ((R.num[j] - num) % 2 ? 1 : 0); if (e < m) { m = e; k = j; } }
    const nu = `${R.num[k]}${R.reps[R.rep[k]] ? ' ' + R.reps[R.rep[k]].toLowerCase().replace(' ', '') : ''}`, exact = R.num[k] === num, repOk = norm(R.reps[R.rep[k]]) === rep;
    return { type: 'adresse', titre: `${nu} ${nom[0].toLowerCase()}${nom.slice(1)}`, note: !exact ? `Le n° ${num} n'existe pas dans la base, voici le numéro le plus proche` : repOk || !rep ? '' : `Le n° ${num} ${rep} n'existe pas dans la base, voici le ${nu}`, commune: R.communes[c], cp, voie: nom, x: R.vx[k] / 10, y: R.vy[k] / 10, bat: this.batiment(k), ic: 'repere', g: 'service', id: 'a' + k };
  }
  lieu(i) {
    const [nom, ic, lib, g, hor, pmr, cui, nb, li] = this.r.lieux[i], x = this.r.lx[i] / 10, y = this.r.ly[i] / 10; const a = this.autour(x, y, 160);
    return { type: ic === 'bus' ? 'arret' : 'lieu', titre: nom || lib, genre: nom && lib && norm(nom) !== norm(lib) ? lib : '', commune: a ? a.commune : '', adresse: a && a.d < 70 ? a.titre : '', x, y, ic, g, hor: hor || '', pmr, cuisine: cui || '', places: nb || 0, lignes: String(li || ''), id: 'l' + i, i };
  }
  _grille() { const R = this.r, G = new Map(); for (let v = 0; v < R.voies.length; v++) { const [, , , d, n] = R.voies[v]; for (let j = d; j < d + n; j++) { const k = Math.floor(R.vx[j] / 1000) * 10000 + Math.floor(R.vy[j] / 1000); let l = G.get(k); if (!l) G.set(k, (l = [])); l.push(j, v); } } this.G = G; }
  batiment(k) { const { bx, by, vx, vy } = this.r; return bx && (bx[k] || by[k]) ? [vx[k] / 10 + bx[k] / 2, vy[k] / 10 + by[k] / 2] : null; } // un point du batiment qui porte ce numero, d'apres le parcellaire
  autour(x, y, max = 250, garder = null) { // adresse la plus proche d'un point ; garder(k) : ne retenir que certaines adresses
    if (!this.G) this._grille(); let m = max, r = null; const cx = Math.floor(x / 100), cy = Math.floor(y / 100), t = Math.ceil(max / 100); for (let i = -t; i <= t; i++) for (let j = -t; j <= t; j++) { const l = this.G.get((cx + i) * 10000 + cy + j); if (l) for (let k = 0; k < l.length; k += 2) { const d = Math.hypot(this.r.vx[l[k]] / 10 - x, this.r.vy[l[k]] / 10 - y); if (d < m && (!garder || garder(l[k]))) { m = d; r = [l[k], l[k + 1]]; } } }
    if (!r) return null; const [nom, c, cp] = this.r.voies[r[1]], n = this.r.num[r[0]], b = this.r.reps[this.r.rep[r[0]]]; return { type: 'adresse', titre: `${n}${b ? ' ' + b.toLowerCase().replace(' ', '') : ''} ${nom[0].toLowerCase()}${nom.slice(1)}`, commune: this.r.communes[c], cp, voie: nom, x: this.r.vx[r[0]] / 10, y: this.r.vy[r[0]] / 10, ic: 'repere', g: 'service', d: m, bat: this.batiment(r[0]), id: 'a' + r[0] };
  }
  categorie(cle, pres, max = 30) { const c = CATEGORIES.find((c) => c.cle === cle), o = []; this.r.lieux.forEach((l, i) => { if (c.ok(l)) o.push([Math.hypot(this.r.lx[i] / 10 - pres.x, this.r.ly[i] / 10 - pres.y), i]); }); o.sort((a, b) => a[0] - b[0]); const vus = new Set(), r = []; for (const [d, i] of o) { const f = this.lieu(i), k = f.titre + Math.round(f.x / 80) + '|' + Math.round(f.y / 80); if (vus.has(k)) continue; vus.add(k); f.d = d; r.push(f); if (r.length >= max) break; } return r; }
}

// ---- Horaires d'ouverture (format OpenStreetMap), cas courants. Renvoie null si le texte n'est pas compris.
const J = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], JF = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export function horaires(texte, date = new Date()) {
  if (!texte) return null; if (/^24\/7$/.test(texte.trim())) return { ouvert: true, texte: 'Ouvert 24 h sur 24', semaine: null };
  const S = Array.from({ length: 7 }, () => null);
  for (const regle of texte.split(';').map((r) => r.trim()).filter(Boolean)) {
    if (/^(PH|SH)\b/.test(regle)) continue; const m = regle.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:\s*,\s*)?)+)?\s*(.*)$/); if (!m) return null; const jours = new Set();
    if (m[1]) for (const p of m[1].split(',').map((x) => x.trim()).filter(Boolean)) { const [a, b] = p.split('-'); if (a === 'PH') continue; const i = J.indexOf(a), j = b ? J.indexOf(b) : i; if (i < 0 || j < 0) return null; for (let k = i; ; k = (k + 1) % 7) { jours.add(k); if (k === j) break; } } else for (let k = 0; k < 7; k++) jours.add(k);
    const h = m[2].trim(); let P; if (/^(off|closed)$/i.test(h)) P = []; else { P = []; for (const p of h.split(',').map((x) => x.trim())) { const t = p.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/); if (!t) return null; P.push([+t[1] * 60 + +t[2], +t[3] * 60 + +t[4]]); } if (!P.length) return null; } for (const k of jours) S[k] = P;
  }
  if (S.every((x) => x === null)) return null; const f = (m) => `${Math.floor(m / 60) % 24} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`, j = (date.getDay() + 6) % 7, t = date.getHours() * 60 + date.getMinutes();
  const semaine = S.map((p, k) => [JF[k], !p || !p.length ? 'Fermé' : p.map(([a, b]) => `${f(a)} à ${f(b)}`).join(', ')]);
  for (const [k, dec] of [[j, 0], [(j + 6) % 7, 1440]]) for (const [a, b] of S[k] || []) { const fin = b <= a ? b + 1440 : b; if (t + dec >= a && t + dec < fin) return { ouvert: true, texte: `Ouvert jusqu'à ${f(b)}`, semaine }; }
  for (let k = 0; k < 7; k++) { const q = (j + k) % 7; for (const [a] of S[q] || []) if (k || a > t) return { ouvert: false, texte: `Fermé, ouvre ${k === 0 ? 'à' : k === 1 ? 'demain à' : JF[q] + ' à'} ${f(a)}`, semaine }; }
  return { ouvert: false, texte: 'Fermé', semaine };
}
