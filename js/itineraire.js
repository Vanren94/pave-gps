// Calcul d'itineraire sur le graphe des rues (IGN BD TOPO).
// Recherche A* sur les aretes orientees : sens uniques, interdictions de tourner et cout des virages sont pris en compte.
import { cap, ecart } from './geo.js';

const F = { vF: 1, vB: 2, bF: 4, bB: 8, pied: 16, restr: 32, prestr: 64, rp: 128, deux: 256, cyc: 1536, cv: 2048, cb: 4096, cp: 8192, zfe: 16384 };
export const MODES = {
  voiture: { nom: 'Voiture', vmax: 100 / 3.6 },
  velo: { nom: 'Vélo', vmax: 17 / 3.6 },
  pied: { nom: 'À pied', vmax: 4.6 / 3.6 },
};
const VELO = { prim: [15, 1.5], sec: [15, 1.3], ter: [15, 1.1], loc: [15, 1], priv: [12, 1.15], pied: [8, 1.6], cyc: [16, 0.85], esc: [2, 9], auto: [1, 99], bret: [1, 99] };
const PIED = { prim: 1.12, sec: 1.05, ter: 1.02, loc: 1, priv: 1, pied: 0.97, cyc: 1, esc: 1.5, auto: 99, bret: 99 };

class Tas { // tas binaire minimal (cles flottantes, valeurs entieres)
  constructor() { this.c = []; this.v = []; }
  get taille() { return this.c.length; }
  ajouter(c, v) {
    const C = this.c, V = this.v; let i = C.length; C.push(c); V.push(v);
    while (i > 0) { const p = (i - 1) >> 1; if (C[p] <= c) break; C[i] = C[p]; V[i] = V[p]; i = p; }
    C[i] = c; V[i] = v;
  }
  retirer() {
    const C = this.c, V = this.v, r = [C[0], V[0]], c = C.pop(), v = V.pop(), n = C.length;
    if (n) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= n) break; if (k + 1 < n && C[k + 1] < C[k]) k++; if (C[k] >= c) break; C[i] = C[k]; V[i] = V[k]; i = k; } C[i] = c; V[i] = v; }
    return r;
  }
}

const DEMITOUR = { voiture: 100, velo: 14, pied: 3 }; // secondes
export class Reseau {
  constructor(g) {
    this.g = g; const n = g.ea.length; this.n = n;
    this.cl = Array.from(g.k, (k) => g.classes[k]);
    // geometrie : points de chaque arete, en metres
    const total = g.gx.length + n; this.px = new Float32Array(total); this.py = new Float32Array(total); this.po = new Uint32Array(n + 1);
    this.long = new Float32Array(n); let q = 0;
    for (let e = 0; e < n; e++) {
      this.po[e] = q; let x = g.nx[g.ea[e]], y = g.ny[g.ea[e]], L = 0; this.px[q] = x / 10; this.py[q++] = y / 10;
      for (let i = g.go[e]; i < g.go[e + 1]; i++) { x += g.gx[i]; y += g.gy[i]; L += Math.hypot(g.gx[i], g.gy[i]) / 10; this.px[q] = x / 10; this.py[q++] = y / 10; }
      this.long[e] = Math.max(L, 0.1);
    }
    this.po[n] = q;
    // arcs sortants par noeud (arc = 2*arete + sens)
    const N = g.nx.length; this.so = new Uint32Array(N + 1);
    for (let e = 0; e < n; e++) { this.so[g.ea[e] + 1]++; this.so[g.eb[e] + 1]++; }
    for (let i = 0; i < N; i++) this.so[i + 1] += this.so[i];
    const pos = this.so.slice(); this.s = new Uint32Array(2 * n);
    for (let e = 0; e < n; e++) { this.s[pos[g.ea[e]]++] = 2 * e; this.s[pos[g.eb[e]]++] = 2 * e + 1; }
    // nombre de rues carrossables a chaque noeud : un « vrai » carrefour en compte au moins trois
    this.degV = new Uint8Array(N); for (let e = 0; e < n; e++) if (g.fl[e] & (F.vF | F.vB)) { this.degV[g.ea[e]]++; this.degV[g.eb[e]]++; }
    this.feux = new Set(g.feux); this.stops = new Set(g.stops);
    this.interdits = new Set(); for (let i = 0; i < g.nta.length; i++) this.interdits.add(g.nta[i] * 65536 + g.ntb[i]);
    // caps d'entree et de sortie de chaque arc
    this.capD = new Float32Array(2 * n); this.capF = new Float32Array(2 * n);
    for (let a = 0; a < 2 * n; a++) { this.capD[a] = this._cap(a, true); this.capF[a] = this._cap(a, false); }
    this._grille();
  }
  tete(a) { return a & 1 ? this.g.ea[a >> 1] : this.g.eb[a >> 1]; }
  queue(a) { return a & 1 ? this.g.eb[a >> 1] : this.g.ea[a >> 1]; }
  nom(e) { const i = this.g.nom[e]; return i ? this.g.noms[i - 1] : ''; }
  ref(e) { const i = this.g.ref[e]; return i ? this.g.refs[i - 1] : ''; }
  // points d'un arc, dans le sens de parcours
  points(a) {
    const e = a >> 1, o = []; for (let i = this.po[e]; i < this.po[e + 1]; i++) o.push([this.px[i], this.py[i]]);
    return a & 1 ? o.reverse() : o;
  }
  _cap(a, debut) { // cap mesure sur ~14 m pour ignorer les petits decrochements
    const P = this.points(a); if (!debut) P.reverse(); let r = 14; const p = P[0]; let q = P[P.length - 1];
    for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d >= r) { const t = r / d; q = [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; break; } r -= d; }
    const c = cap(q[0] - p[0], q[1] - p[1]); return debut ? c : (c + 180) % 360;
  }
  _grille() {
    this.gc = 80; this.gm = new Map();
    for (let e = 0; e < this.n; e++) {
      const vu = new Set();
      for (let i = this.po[e]; i + 1 < this.po[e + 1]; i++) {
        const L = Math.hypot(this.px[i + 1] - this.px[i], this.py[i + 1] - this.py[i]), m = Math.max(1, Math.ceil(L / 40));
        for (let k = 0; k <= m; k++) { const c = this._cle(this.px[i] + ((this.px[i + 1] - this.px[i]) * k) / m, this.py[i] + ((this.py[i + 1] - this.py[i]) * k) / m); if (!vu.has(c)) { vu.add(c); let l = this.gm.get(c); if (!l) this.gm.set(c, (l = [])); l.push(e); } }
      }
    }
  }
  _cle(x, y) { return (Math.floor(x / this.gc) + 500) * 1000 + Math.floor(y / this.gc) + 500; }
  permis(a, mode) {
    const f = this.g.fl[a >> 1], r = a & 1;
    return mode === 'voiture' ? (f & (r ? F.vB : F.vF)) !== 0 : mode === 'velo' ? (f & (r ? F.bB : F.bF)) !== 0 : (f & F.pied) !== 0;
  }
  limite(e) { return this.g.vl[e]; } // limitation en km/h, 0 si inconnue
  vitesse(e, mode) { // m/s
    if (mode === 'voiture') return Math.max(5, this.g.v[e]) / 3.6;
    if (mode === 'velo') return VELO[this.cl[e]][0] / 3.6;
    return (this.cl[e] === 'esc' ? 2.6 : 4.6) / 3.6;
  }
  // cout au metre pour la recherche ; critere 'rapide' (secondes) ou 'court' (metres)
  coutMetre(e, mode, critere) {
    if (critere === 'court') return mode === 'velo' && this.cl[e] === 'esc' ? 6 : 1;
    const f = mode === 'velo' ? (this.g.fl[e] & F.cyc ? 0.85 : VELO[this.cl[e]][1]) : mode === 'pied' ? PIED[this.cl[e]] : 1;
    return f / this.vitesse(e, mode);
  }
  reserve(e, mode) { const f = this.g.fl[e]; return mode === 'pied' ? (f & F.prestr) !== 0 : (f & F.restr) !== 0; }
  virage(a, b, mode) { // temps perdu a un carrefour, en secondes
    // Calibre sur 54 trajets du service officiel de l'IGN : environ 5 s par carrefour traverse.
    if (mode === 'pied') return 0; if ((a ^ 1) === b) return 25;
    const n = this.tete(a); if (this.degV[n] <= 2) return 0;
    if (this.g.fl[a >> 1] & this.g.fl[b >> 1] & F.rp) return 1.5;
    const d = ecart(this.capF[a], this.capD[b]), t = d > 45 ? 5.2 : d < -45 ? 6.4 : 4.9; return mode === 'velo' ? t * 0.45 : t;
  }
  // Point du reseau le plus proche. pref = nom de rue a privilegier (adresse).
  accrocher(x, y, mode, pref = '', rayon = 600) {
    const net = mode === 'voiture' ? F.cv : mode === 'velo' ? F.cb : F.cp; let mieux = null;
    for (let r = 1; r * this.gc <= rayon + this.gc; r = r < 2 ? 2 : r * 2) {
      const vu = new Set();
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const e of this.gm.get(this._cle(x + i * this.gc, y + j * this.gc)) || []) {
        if (vu.has(e)) continue; vu.add(e);
        if (!this.permis(2 * e, mode) && !this.permis(2 * e + 1, mode)) continue;
        if (this.cl[e] === 'auto' || this.cl[e] === 'bret') continue;
        const c = this.projeter(e, x, y);
        c.score = c.dist + (this.g.fl[e] & net ? 0 : 120) + (pref && this.nom(e) === pref ? -45 : 0) + (mode === 'voiture' && this.reserve(e, mode) ? 12 : 0);
        if (!mieux || c.score < mieux.score) mieux = c;
      }
      if (mieux && mieux.score < r * this.gc) break;
    }
    return mieux;
  }
  // Rues qui bordent un lieu : une gare ou un parc peut avoir plusieurs acces
  candidats(x, y, mode, rayon = 45, max = 3) {
    const m = new Map(), net = mode === 'voiture' ? F.cv : mode === 'velo' ? F.cb : F.cp;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const e of this.gm.get(this._cle(x + i * this.gc, y + j * this.gc)) || []) {
      if (!(this.g.fl[e] & net) || this.cl[e] === 'auto' || this.cl[e] === 'bret' || (!this.permis(2 * e, mode) && !this.permis(2 * e + 1, mode))) continue;
      const c = this.projeter(e, x, y), k = this.nom(e) || e; if (c.dist <= rayon && !(m.get(k)?.dist <= c.dist)) m.set(k, c);
    }
    return [...m.values()].sort((a, b) => a.dist - b.dist).slice(0, max);
  }
  // Meilleure paire de rues entre deux lieux : temps de trajet plus quelques pas a pied
  relier(As, Bs, mode) {
    let m = null; const essai = (A, B) => { const it = this.itineraire(A, B, mode); if (!it) return; const c = it.duree + (A.dist + B.dist) / 1.2; if (!m || c < m.c) m = { A, B, c, d: it.distance }; };
    for (const B of Bs) essai(As[0], B); if (m) for (const A of As.slice(1)) essai(A, m.B); else for (const A of As.slice(1)) for (const B of Bs) essai(A, B); return m;
  }
  projeter(e, x, y) {
    let s = 0, m = { dist: Infinity };
    for (let i = this.po[e]; i + 1 < this.po[e + 1]; i++) {
      const ax = this.px[i], ay = this.py[i], dx = this.px[i + 1] - ax, dy = this.py[i + 1] - ay, L = Math.hypot(dx, dy), t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (L * L))) : 0;
      const qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(x - qx, y - qy); if (d < m.dist) m = { e, s: s + t * L, x: qx, y: qy, dist: d, cap: cap(dx, dy) }; s += L;
    }
    m.s = Math.min(m.s, this.long[e]); return m;
  }
  // Recherche. A et B sont des points accroches. options : { critere, malus: Map(arete -> facteur), capInitial, naif }
  chercher(A, B, mode, o = {}) {
    const critere = o.critere || 'rapide', n2 = 2 * this.n, D = new Float64Array(n2).fill(Infinity), de = new Int32Array(n2).fill(-1), fait = new Uint8Array(n2), tas = new Tas();
    const court = critere === 'court', entree = court ? 900 : 150, pire = court ? 1 : 1 / MODES[mode].vmax * (mode === 'velo' ? 0.8 : mode === 'pied' ? 0.95 : 1);
    const cm = (e) => this.coutMetre(e, mode, critere) * (o.malus?.get(e) || 1);
    const h = (n) => (o.naif ? 0 : Math.hypot(this.g.nx[n] / 10 - B.x, this.g.ny[n] / 10 - B.y) * pire * 0.999);
    const vir = (a, b) => (court ? ((a ^ 1) === b ? 40 : 0) : this.virage(a, b, mode));
    let but = { cout: Infinity, prec: -2, arc: -1 }, vus = 0;
    const depart = (a, dist) => {
      if (!this.permis(a, mode)) return; let c = dist * cm(a >> 1);
      if (o.capInitial != null && Math.abs(ecart(o.capInitial, this.capIci(a, A.s))) > 110) c += DEMITOUR[mode] * (court ? 4 : 1); // repartir en sens inverse : possible, mais seulement si le détour est long
      if (a >> 1 === B.e) { const reste = a & 1 ? A.s - B.s : B.s - A.s; if (reste >= -0.01) { const t = c - dist * cm(a >> 1) + Math.max(0, reste) * cm(a >> 1); if (t < but.cout) but = { cout: t, prec: -1, arc: a }; } }
      if (c < D[a]) { D[a] = c; de[a] = -1; tas.ajouter(c + h(this.tete(a)), a); }
    };
    depart(2 * A.e, this.long[A.e] - A.s); depart(2 * A.e + 1, A.s);
    while (tas.taille) {
      const [f, a] = tas.retirer(); if (fait[a]) continue; if (f >= but.cout) break; fait[a] = 1; vus++;
      const nd = this.tete(a), impasse = this.so[nd + 1] - this.so[nd] === 1;
      for (let i = this.so[nd]; i < this.so[nd + 1]; i++) {
        const b = this.s[i]; if ((a ^ 1) === b && !impasse) continue; if (!this.permis(b, mode)) continue;
        if (mode === 'voiture' && this.interdits.size && this.interdits.has((a >> 1) * 65536 + (b >> 1))) continue;
        const e = b >> 1; let c = D[a] + vir(a, b); if (this.reserve(e, mode) && !this.reserve(a >> 1, mode)) c += entree;
        if (e === B.e) { const t = c + (b & 1 ? this.long[e] - B.s : B.s) * cm(e); if (t < but.cout) but = { cout: t, prec: a, arc: b }; }
        c += this.long[e] * cm(e); if (c < D[b] - 1e-9) { D[b] = c; de[b] = a; tas.ajouter(c + h(this.tete(b)), b); }
      }
    }
    if (but.arc < 0) return null;
    const arcs = [but.arc]; if (but.prec >= 0) for (let a = but.prec; a >= 0; a = de[a]) arcs.push(a); arcs.reverse();
    return { arcs, cout: but.cout, vus, seul: but.prec === -1 };
  }
  capIci(a, s) { const P = this.points(a & ~1); let u = 0, k = 1; for (; k < P.length - 1; k++) { u += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); if (u >= s) break; } const c = cap(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); return a & 1 ? c + 180 : c; } // direction de l'arc a, a s metres du debut de la rue
  // Itineraire complet : geometrie, distance, duree, instructions
  itineraire(A, B, mode, o = {}) {
    const r = this.chercher(A, B, mode, o); if (!r) return null; return this.assembler(r, A, B, mode, o);
  }
  assembler(r, A, B, mode, o = {}) {
    const P = [], S = [], tr = []; let dist = 0, duree = 0;
    const pousser = (x, y) => { const k = P.length - 1; if (k >= 0) { const d = Math.hypot(x - P[k][0], y - P[k][1]); if (d < 0.02) return; dist += d; } P.push([x, y]); S.push(dist); };
    r.arcs.forEach((a, i) => {
      const e = a >> 1, L = this.long[e]; let s0 = 0, s1 = L;
      if (i === 0) s0 = a & 1 ? L - A.s : A.s; if (i === r.arcs.length - 1) s1 = a & 1 ? L - B.s : B.s;
      const d0 = dist, q = this.points(a); let s = 0; const at = (t) => { let k = 0, u = 0; for (; k + 1 < q.length; k++) { const l = Math.hypot(q[k + 1][0] - q[k][0], q[k + 1][1] - q[k][1]); if (u + l >= t || k + 2 === q.length) { const f = l ? Math.min(1, Math.max(0, (t - u) / l)) : 0; return [q[k][0] + (q[k + 1][0] - q[k][0]) * f, q[k][1] + (q[k + 1][1] - q[k][1]) * f]; } u += l; } return q[q.length - 1]; };
      pousser(...at(s0)); for (let k = 0; k < q.length; k++) { if (k) s += Math.hypot(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]); if (s > s0 + 0.05 && s < s1 - 0.05) pousser(...q[k]); } pousser(...at(s1));
      const l = dist - d0, vir = i ? this.virage(r.arcs[i - 1], a, mode) : 0, t = l / this.vitesse(e, mode) + vir; tr.push({ a, e, d0, d1: dist, t0: duree, t1: duree + t, vir }); duree += t;
    });
    const it = { mode, critere: o.critere || 'rapide', points: P, cumul: S, distance: dist, duree, troncons: tr, A, B, arcs: r.arcs, vus: r.vus, zfe: mode === 'voiture' && tr.some((t) => (this.g.fl[t.e] & F.zfe) !== 0 && t.d1 - t.d0 > 1) }; // zfe : une partie du trajet est dans la zone a faibles emissions
    it.instructions = this.instructions(it);
    let k = 1; while (k < P.length - 1 && S[k] < 8) k++;
    if (o.capInitial != null && P[k] && Math.abs(ecart(o.capInitial, cap(P[k][0] - P[0][0], P[k][1] - P[0][1]))) > 125) { // on roule dans le mauvais sens : il faut d'abord se retourner
      const I = it.instructions, nom = this.nom(tr[0].e), d = Math.min(10, I[1].d / 2); it.demiTour = true; I.splice(1, 0, { type: 'demitour', d, angle: 180, nom, na: nom, ref: this.ref(tr[0].e), longueur: I[1].d - d, t: 0 }); I[0].longueur = d;
    } return it;
  }
  // Variantes : on penalise les rues deja prises et on garde les trajets vraiment differents
  variantes(A, B, mode, critere = 'rapide', max = 3) {
    const un = this.itineraire(A, B, mode, { critere }); if (!un) return []; const res = [un], malus = new Map();
    const autre = this.itineraire(A, B, mode, { critere: critere === 'rapide' ? 'court' : 'rapide' }); const cand = autre ? [autre] : [];
    for (let k = 0; k < 4; k++) { for (const t of (k ? cand[cand.length - 1] : un).troncons) malus.set(t.e, (malus.get(t.e) || 1) * 1.45); const r = this.itineraire(A, B, mode, { critere, malus }); if (r) cand.push(r); }
    const commun = (c, r) => { const s = new Set(r.troncons.map((t) => t.e)); let com = 0; for (const t of c.troncons) if (s.has(t.e)) com += t.d1 - t.d0; return com / Math.max(1, Math.min(c.distance, r.distance)); };
    cand.forEach((c, i) => {
      if (res.length >= max || c.duree > un.duree * 1.45 + 60 || c.distance > un.distance * 1.7 + 200) return; const seuil = i === 0 && autre && Math.abs(c.distance - un.distance) > un.distance * 0.03 ? 0.95 : 0.72; // le plus court est toujours propose s'il differe
      if (res.every((r) => commun(c, r) < seuil)) res.push(c);
    });
    return res;
  }
  sorties(n, mode, sauf) { const o = []; for (let i = this.so[n]; i < this.so[n + 1]; i++) { const b = this.s[i]; if ((b ^ 1) !== sauf && this.permis(b, mode) && !(this.reserve(b >> 1, mode))) o.push(b); } return o; }
  // Numero de la sortie prise sur un rond-point : toutes celles ou une voiture peut s'engager, dans l'ordre ou on les rencontre.
  // Aux noeuds d'entree et de sortie, seules comptent celles situees a droite de notre chemin : on passe devant avant la notre.
  rangSortie(T, i, k) {
    let n = 1; for (let j = i; j <= k; j++) {
      const venant = T[j - 1].a, notre = T[j].a, tourne = (x) => ecart(this.capF[venant], this.capD[x]);
      n += this.sorties(this.queue(notre), 'voiture', venant).filter((x) => x !== notre && !(this.g.fl[x >> 1] & F.rp) && ((j > i && j < k) || tourne(x) > tourne(notre))).length;
    } return n;
  }
  // Rues visibles au carrefour, sens interdits compris : le conducteur les voit, la consigne doit donc trancher
  branches(n, mode, a, b) {
    const f = mode === 'voiture' ? F.vF | F.vB : mode === 'velo' ? F.vF | F.vB | F.bF | F.bB : F.pied, o = [];
    for (let i = this.so[n]; i < this.so[n + 1]; i++) { const x = this.s[i]; if (x !== b && x !== (a ^ 1) && this.g.fl[x >> 1] & f && !(mode !== 'pied' && this.reserve(x >> 1, mode))) o.push(x); }
    return o;
  }
  instructions(it) {
    const T = it.troncons, mode = it.mode, pied = mode === 'pied', out = [], P = it.points, S = it.cumul, fin = (x) => x.fin ?? x.d;
    const rp = (e) => (this.g.fl[e] & F.rp) !== 0, nomE = (e) => this.nom(e) || '';
    // Nom de la voie prise a partir du troncon i. Un petit bout de rue, ou de place, prolonge tout droit par une autre rue ne compte pas : c'est le nom d'apres qui sert
    const aller = (i, loin = 60) => {
      const L = []; for (let k = i, d = 0; k < T.length && d < loin + 90; k++) { if (k > i && Math.abs(ecart(this.capF[T[k - 1].a], this.capD[T[k].a])) > 45) break; const n = nomE(T[k].e), l = T[k].d1 - T[k].d0; if (n && !rp(T[k].e) && (L.length || d < loin)) { if (L.length && L[L.length - 1].n === n) L[L.length - 1].l += l; else L.push({ n, l, e: T[k].e }); } d += l; }
      const v = L.find((x) => x.l >= (/^(Place|Carrefour|Rond-point|Square)\b/.test(x.n) ? 60 : 25)) || L.reduce((m, x) => (!m || x.l > m.l ? x : m), null); return v ? [v.n, this.ref(v.e)] : ['', this.ref(T[i]?.e ?? T[T.length - 1].e)];
    };
    const en = (d) => { let a = 0, b = S.length - 2; while (a < b) { const c = (a + b) >> 1; if (S[c + 1] < d) a = c + 1; else b = c; } const t = Math.max(0, Math.min(1, (d - S[a]) / Math.max(0.01, S[a + 1] - S[a]))); return [P[a][0] + (P[a + 1][0] - P[a][0]) * t, P[a][1] + (P[a + 1][1] - P[a][1]) * t]; };
    const direction = (d0, d1, defaut) => { if (d1 - d0 < 5) return defaut; const p = en(d0), q = en(d1); return Math.hypot(q[0] - p[0], q[1] - p[1]) < 3 ? defaut : cap(q[0] - p[0], q[1] - p[1]); };

    // 1. Une decision par carrefour. ci, co : caps d'arrivee et de depart ; na : rue que l'on quitte
    { const [nom, ref] = aller(0); out.push({ type: 'depart', d: 0, cap: direction(0, Math.min(16, it.distance), this.capD[T[0].a]), nom, ref }); }
    let na = nomE(T[0].e);
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1].a, b = T[i].a, n = this.queue(b), ci = this.capF[a], nb = nomE(b >> 1); na = nomE(a >> 1) || na;
      if (rp(b >> 1) && !rp(a >> 1)) { // rond-point : on compte les sorties ; a pied, on le contourne simplement
        let k = i; while (k < T.length && rp(T[k].e)) k++;
        if (k === T.length) { if (!pied) out.push({ type: 'rondpoint', d: T[i].d0, fin: it.distance, sortie: 0, angle: 0, nom: '', ref: '', place: nb }); break; }
        const [nom, ref] = aller(k, 200), co = this.capD[T[k].a], angle = ecart(ci, co), base = { d: T[i].d0, fin: T[k].d0, ci, co, angle, nom, ref, place: nb, na };
        out.push(pied ? { type: Math.abs(angle) < 32 ? 'continuer' : 'tourner', ...base, giratoire: true, branches: [] } : { type: 'rondpoint', ...base, sortie: this.rangSortie(T, i, k) }); i = k; continue;
      }
      if ((a ^ 1) === b) { out.push({ type: 'demitour', d: T[i].d0, angle: 180, nom: nb, ref: this.ref(b >> 1), na }); continue; }
      const co = this.capD[b], angle = ecart(ci, co), m = Math.abs(angle), autres = this.branches(n, mode, a, b).map((x) => ecart(ci, this.capD[x]));
      const plusDroit = autres.some((q) => Math.abs(q) < m - 8 && Math.abs(q) < 35), fourche = nb !== nomE(a >> 1) && autres.some((q) => q * angle < 0 && Math.abs(q) < 45);
      const memeRue = !!nb && nb === nomE(a >> 1), seule = memeRue && !plusDroit && !autres.some((q) => Math.abs(q) < m + 20); // la rue tourne d'elle-meme
      const tourne = autres.length > 0 && (m >= 35 ? !seule : m >= 14 && (plusDroit || fourche));
      if (!tourne && !(nb && nb !== out[out.length - 1].nom && nb !== nomE(a >> 1))) continue;
      const [nom, ref] = aller(i); out.push({ type: tourne ? 'tourner' : 'continuer', d: T[i].d0, ci, co, angle, branches: autres.map(Math.round), regle: !tourne || pied ? '' : this.feux.has(n) ? 'feu' : this.stops.has(a) ? 'stop' : '', nom, ref, na });
    }
    { const z = P.length - 1, cf = cap(P[z][0] - P[Math.max(0, z - 1)][0], P[z][1] - P[Math.max(0, z - 1)][1]), B = it.B, o = B.ox != null ? ecart(cf, cap(B.ox - B.x, B.oy - B.y)) : 0, loin = B.ox != null && Math.hypot(B.ox - B.x, B.oy - B.y) > 4;
      out.push({ type: 'arrivee', d: it.distance, cote: loin && Math.abs(o) > 25 && Math.abs(o) < 155 ? (o > 0 ? 'droite' : 'gauche') : '', nom: nomE(T[T.length - 1].e) }); }

    // 2. Decisions trop rapprochees : une seule consigne. Deux vrais virages de suite deviennent un « double », dessine comme tel
    const G = mode === 'voiture' ? 22 : 27, simple = (x) => x.type === 'tourner' || x.type === 'continuer', leger = (x) => x.type === 'continuer' && Math.abs(x.angle) < 28;
    for (let i = 1; i < out.length - 2;) {
      const u = out[i], v = out[i + 1], e = v.d - fin(u);
      if (e < 60 && mode !== 'pied' && simple(u) && simple(v) && u.nom && u.nom === u.na && v.nom !== u.nom && Math.abs(u.angle) < 60 && !u.giratoire) { // grand carrefour : une inflexion qui reste dans la meme rue, puis le vrai virage. On n'annonce que celui-ci
        const s = ecart(u.ci, v.co); if (Math.abs(s) < 150) { out.splice(i, 2, { ...v, type: Math.abs(s) < 20 ? 'continuer' : 'tourner', d: u.d, fin: fin(v), ci: u.ci, angle: s, branches: u.branches, regle: u.regle || v.regle, na: u.na }); continue; }
      }
      if (e >= G) { i++; continue; }
      if (leger(u) && !u.giratoire && (simple(v) || v.type === 'double')) { v.na = u.na; out.splice(i, 1); continue; } // un simple changement de nom juste avant : inutile
      if (leger(v) && !v.giratoire) { u.nom = v.nom || u.nom; u.ref = v.ref || u.ref; out.splice(i + 1, 1); continue; }
      if (!simple(u) || !simple(v) || fin(v) - u.d > 2.2 * G) { i++; continue; }
      const s = ecart(u.ci, v.co), rond = u.giratoire || v.giratoire, oppose = u.angle * v.angle < 0, francs = Math.min(Math.abs(u.angle), Math.abs(v.angle)) >= 42, commun = { ...v, d: u.d, fin: fin(v), ci: u.ci, branches: u.branches, regle: u.regle, na: u.na, giratoire: rond };
      if (mode === 'voiture' && !oppose && Math.abs(s) > 165) commun.type = 'demitour'; else if (francs && !rond && (oppose || Math.abs(u.angle + v.angle) > 150)) Object.assign(commun, { type: 'double', angle: u.angle, angle2: v.angle }); else Object.assign(commun, { type: Math.abs(s) < 28 ? 'continuer' : 'tourner', angle: s });
      out.splice(i, 2, commun);
    }
    while (out.length > 2 && ['tourner', 'continuer', 'double'].includes(out[1].type) && fin(out[1]) < 16) { // un virage des les premiers metres fait partie du depart : « Partez dans... »
      const [v] = out.splice(1, 1); out[0].nom = v.nom || out[0].nom; out[0].ref = v.ref || out[0].ref; out[0].cap = direction(fin(v), Math.min(fin(v) + 18, it.distance), out[0].cap);
    }
    // 3. Angle reellement parcouru, mesure sur le trace : le dessin, la phrase et la carte disent la meme chose
    for (let i = 1; i < out.length - 1; i++) {
      const x = out[i]; if (!simple(x)) continue; const ci = direction(Math.max(i > 1 ? fin(out[i - 1]) : 0, x.d - 18), x.d, x.ci), co = direction(fin(x), Math.min(out[i + 1].d, fin(x) + 28), x.co), a = ecart(ci, co); x.angle = a; // 28 m apres : au-dela du carrefour, la ou part vraiment la rue
      if (x.type === 'continuer' && Math.abs(a) >= 20 && x.branches?.length) x.type = 'tourner'; else if (x.type === 'tourner' && Math.abs(a) < 10) x.type = 'continuer';
    }
    // 4. Un changement de nom sans virage ne merite une consigne que si l'on roule ensuite un moment
    for (let i = 1; i < out.length - 1; i++) if (out[i].type === 'continuer' && (out[i + 1].d - fin(out[i]) < 120 || !out[i].nom || out[i].nom === out[i].na || out[i].nom === out[i - 1].nom)) { out.splice(i, 1); i--; }
    while (out.length > 2 && out[1].type === 'demitour' && out[1].d < 3) out.splice(1, 1); // depart au fond d'une impasse
    out.forEach((x, i) => { if (x.type === 'tourner' || x.type === 'double') x.memeRue = !!x.nom && x.nom === x.na; x.longueur = (out[i + 1]?.d ?? it.distance) - x.d; const t = T.find((t) => t.d1 > x.d) || T[T.length - 1]; x.t = x.type === 'arrivee' ? it.duree : t.t0 + (t.t1 - t.t0) * Math.max(0, (x.d - t.d0) / Math.max(0.1, t.d1 - t.d0)); });
    return out;
  }
}

// ---- Phrases ----
const SUR = /^(boulevard|place|quai|pont|route|chemin|cours|rond-point|esplanade|carrefour|promenade|parvis|mail|passerelle|chaussée|échangeur|sentier|voie|parking|D ?\d|A ?\d|N ?\d)(?![\wé])/i;
const FEM = /^(rue|avenue|allée|place|route|impasse|villa|voie|résidence|cité|cour|ruelle|esplanade|promenade|passerelle|chaussée|zone|bretelle|gare|mairie|église|école|chapelle|clinique|pharmacie|boulangerie|pâtisserie|poste|médiathèque|bibliothèque|piscine|maison|station|crèche|synagogue|mosquée|librairie|section|salle|tour|maternité|place)(?![\wéè])/i;
const LE = /^(boulevard|quai|pont|chemin|cours|rond-point|carrefour|parvis|mail|échangeur|sentier|parking|passage|square|hameau|clos|domaine|parc|stade|marché|musée|théâtre|cinéma|collège|lycée|gymnase|centre|commissariat|tribunal|cimetière|conservatoire|temple|port|tennis|square|jardin|bois|château|belvédère)(?![\wéè])/i;
const ASPIRE = /^(hameau|halage|haras|haut|hauts|hollande|havre|harpe|hangar|hall|hérons?|hêtres?|houx|huit)/i;
const minus = (n) => n[0].toLowerCase() + n.slice(1);
// Article devant un nom de rue : « la rue du Four », « l'avenue Foch », « le quai de la Pie », « le hameau des Lilas »
export function vers(nom) {
  if (!nom) return ''; if (/^(les|villas|allées|quais|jardins|terrasses|vergers|clos des) /i.test(nom)) return /^les /i.test(nom) ? minus(nom) : 'les ' + minus(nom);
  if (/^[A-Z] ?\d/.test(nom)) return 'la ' + nom; if (/^[aeiouyhéèêâîôœ]/i.test(nom) && !ASPIRE.test(nom)) return "l'" + minus(nom); return (FEM.test(nom) ? 'la ' : 'le ') + minus(nom);
}
export const dans = (nom) => (nom ? (SUR.test(nom) ? 'sur ' : 'dans ') + vers(nom) : '');
// Nom d'un lieu precede de l'article quand c'est un nom commun : « la gare du Parc », mais « Monoprix »
export const lieuDit = (nom) => (/^\d/.test(nom) ? 'le ' + nom : FEM.test(nom) || LE.test(nom) || /^(église|école|hôpital|hôtel|observatoire|espace|institut|avenue|allée|impasse|esplanade)(?![\wéè])/i.test(nom) ? vers(nom) : nom);
const ORD = ['', '1re', '2e', '3e', '4e', '5e', '6e', '7e', '8e'];
const CAR = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];
export function sens(a) { const m = Math.abs(a), c = a > 0 ? 'droite' : 'gauche'; return m < 38 ? 'leger-' + c : m < 125 ? c : m < 170 ? 'serre-' + c : 'demitour'; }
export function phrase(i) { const p = nue(i), ou = i.giratoire ? 'Au rond-point, ' : i.regle === 'feu' ? 'Au feu, ' : i.regle === 'stop' ? 'Au stop, ' : ''; return ou + (ou ? minus(p) : p); }
function nue(i) {
  const ou = i.nom ? ' ' + dans(i.nom) : i.ref ? ' sur la ' + i.ref : '';
  switch (i.type) {
    case 'depart': return `Partez vers ${/^[aeio]/.test(CAR[Math.round(i.cap / 45) % 8]) ? "l'" : 'le '}${CAR[Math.round(i.cap / 45) % 8]}${ou}`;
    case 'tourner': { const s = sens(i.angle), c = i.angle > 0 ? 'droite' : 'gauche'; return (s.startsWith('leger') ? `Prenez légèrement à ${c}` : s.startsWith('serre') ? `Tournez franchement à ${c}` : s === 'demitour' ? 'Faites demi-tour' : `Tournez à ${c}`) + (i.memeRue && i.nom ? ` pour rester ${dans(i.nom)}` : ou); }
    case 'double': { const c = (a) => (a > 0 ? 'droite' : 'gauche'), [p, q] = [c(i.angle), c(i.angle2)]; return (p === q ? `Tournez deux fois de suite à ${p}` : `Tournez à ${p} puis tout de suite à ${q}`) + (i.memeRue && i.nom ? ` pour rester ${dans(i.nom)}` : ou); }
    case 'continuer': return (Math.abs(i.angle) < 22 ? 'Continuez tout droit' : 'Continuez') + ou;
    case 'demitour': return `Faites demi-tour${ou}`;
    case 'rondpoint': return i.sortie ? `Au rond-point, prenez la ${ORD[i.sortie] || i.sortie + 'e'} sortie${i.nom ? ', ' + i.nom[0].toLowerCase() + i.nom.slice(1) : ''}` : 'Entrez dans le rond-point';
    case 'arrivee': return i.cote ? `Vous êtes arrivé, votre destination est à ${i.cote}` : 'Vous êtes arrivé à destination';
  }
  return '';
}
