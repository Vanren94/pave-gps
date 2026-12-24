// Moteur de guidage : recale chaque position sur l'itineraire, detecte la sortie de route, declenche les annonces.
import { cap, ecart } from './geo.js';
import { phrase } from './itineraire.js';

export class Guidage {
  constructor(it) { this.changer(it); this.horsDepuis = null; this.pos = null; }
  changer(it) { this.it = it; this.d = 0; this.k = 1; this.dites = new Set(); this.hors = false; this.horsDepuis = null; this.fini = false; this.seg = 0; }
  // projection sur l'itineraire, entre les abscisses a et b
  projeter(x, y, a, b, capV = null) {
    const P = this.it.points, S = this.it.cumul; let m = { e: Infinity, dist: Infinity, d: 0 };
    let i = 0, j = S.length - 1; while (i < j) { const c = (i + j) >> 1; if (S[c + 1] < a) i = c + 1; else j = c; }
    for (; i + 1 < P.length && S[i] <= b; i++) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, L = S[i + 1] - S[i] || 1e-6, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (L * L))), qx = ax + dx * t, qy = ay + dy * t, dist = Math.hypot(x - qx, y - qy), c = cap(dx, dy); const e = dist + (capV != null && Math.abs(ecart(c, capV)) > 100 ? 25 : 0) + Math.max(0, S[i] + t * L - this.d - 60) * 0.02; if (e < m.e) m = { e, dist, d: S[i] + t * L, x: qx, y: qy, cap: c, i }; }
    return m;
  }
  // p : { x, y, cap, vitesse (m/s), precision, t (ms) }
  position(p) {
    this.pos = p; const v = p.vitesse || 0, marge = Math.min(45, 18 + (p.precision || 5) * 0.9); let m = this.projeter(p.x, p.y, this.d - 25, this.d + Math.max(120, v * 8), v > 1.5 ? p.cap : null);
    if (m.dist > marge) { const g = this.projeter(p.x, p.y, 0, this.it.distance, v > 1.5 ? p.cap : null); if (g.dist < marge * 0.6) m = g; }
    if (m.dist <= marge && !(v > 2.5 && p.cap != null && Math.abs(ecart(m.cap, p.cap)) > 110 && m.dist > 8)) { this.hors = false; this.horsDepuis = null; if (m.d > this.d - 25) this.d = Math.max(this.d - (v < 1 ? 0 : 3), m.d); this.proj = m; }
    else { this.horsDepuis ??= p.t; this.ecartRoute = m.dist; if (p.t - this.horsDepuis > (m.dist > 60 ? 1200 : 2600)) this.hors = true; }
    const I = this.it.instructions; while (this.k < I.length - 1 && this.d > (I[this.k].fin ?? I[this.k].d) + 4) this.k++; if (!this.fini && this.it.distance - this.d < (this.it.mode === 'pied' ? 10 : 18)) this.fini = true;
    return this.etat();
  }
  temps(d) { const T = this.it.troncons; let a = 0, b = T.length - 1; while (a < b) { const c = (a + b) >> 1; if (T[c].d1 < d) a = c + 1; else b = c; } const t = T[a]; return t.t0 + (t.t1 - t.t0) * Math.max(0, Math.min(1, (d - t.d0) / Math.max(0.1, t.d1 - t.d0))); }
  troncon(d = this.d) { const T = this.it.troncons; let a = 0, b = T.length - 1; while (a < b) { const c = (a + b) >> 1; if (T[c].d1 < d) a = c + 1; else b = c; } return T[a]; }
  etat() {
    const I = this.it.instructions, i = I[this.k], suiv = I[this.k + 1]; const dans = Math.max(0, i.d - this.d);
    return { d: this.d, i, dans, suivante: suiv && suiv.d - (i.fin ?? i.d) < (this.it.mode === 'pied' ? 45 : 140) ? suiv : null, dedans: i.type === 'rondpoint' && this.d >= i.d, reste: Math.max(0, this.it.distance - this.d), temps: Math.max(0, this.it.duree - this.temps(this.d)), hors: this.hors, fini: this.fini, proj: this.proj };
  }
  prochaine() { // premiere consigne d'un nouvel itineraire, avec sa distance ; elle ne sera pas redite aussitot
    const i = this.it.instructions[1], t = i.type === 'arrivee' ? 'vous serez arrivé à destination' : phrase(i); this.dites.add('1:3'); if (i.d < 260) this.dites.add('1:2'); if (i.d < 40) { this.dites.add('1:1'); return i.type === 'arrivee' ? 'Votre destination est toute proche' : t; } return `Dans ${metres(i.d)}, ${minuscule(t)}`;
  }
  // Annonce vocale a prononcer maintenant, s'il y en a une
  annonce() {
    const e = this.etat(), i = e.i, v = Math.max(this.pos?.vitesse || 0, this.it.mode === 'pied' ? 1.2 : this.it.mode === 'velo' ? 4 : 7), cle = (n) => `${this.k}:${n}`, dite = (n) => this.dites.has(cle(n)), dire = (n, t) => { for (let q = n; q <= 3; q++) this.dites.add(cle(q)); return t; }; const suite = e.suivante && i.type !== 'arrivee' ? ', puis ' + suiteDite(e.suivante) : '';
    if (this.fini) return dite('fin') ? null : (this.dites.add(cle('fin')), phrase(derniere(this)));
    const arr = i.type === 'arrivee', net = arr ? 'vous serez arrivé à destination' : phrase(i); const pres = Math.max(this.it.mode === 'pied' ? 14 : 32, v * 4.6), moyen = Math.max(this.it.mode === 'pied' ? 45 : 150, v * 15), loin = 600;
    if (e.dans <= pres && !dite(1)) return dire(1, arr ? 'Votre destination est toute proche' : net + suite);
    if (i.type === 'continuer') return null; // une seule annonce suffit quand on va tout droit
    if (this.it.mode !== 'pied' && e.dans <= moyen && e.dans > pres * 1.7 && !dite(2)) return dire(2, `Dans ${metres(e.dans)}, ${minuscule(net)}`);
    if (this.it.mode !== 'pied' && e.dans <= loin && e.dans > moyen * 1.8 && !dite(3) && i.d - (precedente(this)?.d ?? 0) > 700) return dire(3, `Dans ${metres(e.dans)}, ${minuscule(net)}`);
    if (this.it.mode === 'pied' && e.dans <= moyen && e.dans > pres * 1.7 && !dite(2)) return dire(2, `Dans ${metres(e.dans)}, ${minuscule(net)}`);
    return null;
  }
}
const derniere = (g) => g.it.instructions[g.it.instructions.length - 1], precedente = (g) => g.it.instructions[g.k - 1];
const suiteDite = (i) => (i.type === 'arrivee' ? 'vous serez arrivé' : minuscule(phrase(i)));
export const minuscule = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
export const metres = (d) => (d >= 950 ? `${(d / 1000).toFixed(1).replace('.', ',').replace(',0', '')} kilomètre${d >= 1950 ? 's' : ''}` : `${d < 100 ? Math.max(10, Math.round(d / 10) * 10) : Math.round(d / 50) * 50} mètres`);

// ---- Simulation d'un deplacement le long d'une trajectoire, avec freinage avant les virages
export class Simulateur {
  constructor(reseau, it) { this.r = reseau; this.bruit = 2.2; this.suivre(it, 0); this.v = 0; this.t = 0; this.graine = 7; this.bx = 0; this.by = 0; }
  suivre(it, d = 0) { this.P = it.points; this.S = it.cumul; this.L = it.distance; this.T = it.troncons; this.mode = it.mode; this.d = d; this.libre = false; this._limites(); }
  _limites() { // vitesse maximale en chaque point, puis passe arriere pour anticiper les freinages
    const n = this.P.length, a = this.mode === 'voiture' ? 1.7 : 1.1, V = new Float64Array(n); let k = 0; for (let i = 0; i < n; i++) { while (this.T && k + 1 < this.T.length && this.T[k].d1 <= this.S[i] + 0.01) k++; const e = this.T?.[k]?.e; let v = this.mode === 'pied' ? 1.35 : this.mode === 'velo' ? 4.6 : e != null ? Math.min(((this.r.limite(e) || 50) - 1) / 3.6, this.r.vitesse(e, this.mode) * 1.22) : 8; // jamais au-dessus de la limitation
      if (i && i < n - 1 && this.mode !== 'pied') { const g = Math.abs(ecart(cap(this.P[i][0] - this.P[i - 1][0], this.P[i][1] - this.P[i - 1][1]), cap(this.P[i + 1][0] - this.P[i][0], this.P[i + 1][1] - this.P[i][1]))); if (g > 12) v = Math.min(v, Math.max(this.mode === 'voiture' ? 3.6 : 2.6, 15 - g * 0.14)); } V[i] = v; }
    V[n - 1] = 0.6; for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * a * (this.S[i + 1] - this.S[i]))); this.V = V;
  }
  _en(d) { const S = this.S; let a = 0, b = S.length - 2; while (a < b) { const c = (a + b) >> 1; if (S[c + 1] < d) a = c + 1; else b = c; } const t = Math.max(0, Math.min(1, (d - S[a]) / Math.max(0.01, S[a + 1] - S[a]))); return { i: a, t, x: this.P[a][0] + (this.P[a + 1][0] - this.P[a][0]) * t, y: this.P[a][1] + (this.P[a + 1][1] - this.P[a][1]) * t, cap: cap(this.P[a + 1][0] - this.P[a][0], this.P[a + 1][1] - this.P[a][1]) }; }
  _h() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647 - 0.5; }
  avancer(dt) { // dt en secondes simulees
    const pas = 0.1; for (let r = dt; r > 1e-6; r -= pas) { const h = Math.min(pas, r), q = this._en(this.d), a = 1.9, lim = Math.min(this.V[q.i], Math.sqrt(this.V[q.i + 1] ** 2 + 2 * 1.7 * Math.max(0, this.S[q.i + 1] - this.d))); this.v = this.v < lim ? Math.min(lim, this.v + a * h) : Math.max(lim, this.v - 3 * h); this.d = Math.min(this.L, this.d + this.v * h); this.t += h; this.bx += (this._h() * this.bruit * 2 - this.bx) * h * 0.9; this.by += (this._h() * this.bruit * 2 - this.by) * h * 0.9; }
    const q = this._en(this.d); return { x: q.x + this.bx, y: q.y + this.by, vx: q.x, vy: q.y, cap: q.cap, vitesse: this.v, precision: 4, t: this.t * 1000 };
  }
  // Rater volontairement la prochaine manoeuvre : on continue par la voie la plus droite au carrefour
  rater(it, k) {
    const droite = (a, sauf) => this.r.sorties(this.r.tete(a), it.mode, a).filter((x) => x !== sauf).sort((x, y) => Math.abs(ecart(this.r.capF[a], this.r.capD[x])) - Math.abs(ecart(this.r.capF[a], this.r.capD[y])))[0]; let ins = null, a = null;
    for (const i of it.instructions.slice(k)) { // la premiere manoeuvre ou une autre rue existe
      if (!['tourner', 'double', 'rondpoint'].includes(i.type) || i.d < this.d + 4) continue; const j = it.troncons.findIndex((t) => Math.abs(t.d0 - i.d) < 0.5); if (j < 1) continue; a = droite(it.troncons[j - 1].a, it.troncons[j].a); if (a != null) { ins = i; break; }
    }
    if (!ins) return false;
    const pts = [], q = this._en(this.d); pts.push([q.x, q.y]); for (let i = q.i + 1; i < this.S.length && this.S[i] < ins.d - 0.05; i++) pts.push(this.P[i]); const fin = it.points[it.cumul.findIndex((s) => s >= ins.d - 0.05)]; if (fin) pts.push(fin); for (let L = 0, c = 0; a != null && L < 900 && c < 14; c++) { const P = this.r.points(a); pts.push(...P.slice(1)); L += this.r.long[a >> 1]; a = droite(a, -1); }
    const P = [pts[0]], S = [0]; for (const p of pts.slice(1)) { const d = Math.hypot(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]); if (d < 0.05) continue; P.push(p); S.push(S[S.length - 1] + d); } this.P = P; this.S = S; this.L = S[S.length - 1]; this.T = null; this.d = 0; this.libre = true; this._limites(); return true;
  }
}
