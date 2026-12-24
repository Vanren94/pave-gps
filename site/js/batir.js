// Transforme les emprises des batiments et les arbres en blocs (parallelepipedes). Aucun acces au DOM : testable dans Node.
import { rvb } from './palette.js';
export const PAS = 32; // octets par bloc
export const MAT = { uni: 0, maison: 1, immeuble: 2, activite: 3, ecole: 4, toit: 5, pignon: 6, feuille: 7, porte: 8, leger: 9, lumiere: 10, feu: 11 };
const L = (...t) => t.map(rvb);
const MURS = { 0: L('#EBE2D0', '#E5DBC7', '#EFE8DA'), 1: L('#FCF7EC', '#F7EFDF', '#F3E8D4', '#FEFBF4', '#F1E9DA', '#F6ECDD', '#EFE4CF'), 2: L('#F8F4EA', '#F1EBDF', '#F5EFE2', '#ECE5D7', '#FCF9F2'), 3: L('#EBE5DA', '#E4DDCF', '#E0DACE'), 5: L('#F7EBD1', '#F4E5C8') };
const TOITS = { 0: L('#D8CCB8', '#D1C4AE', '#DDD3C2'), 1: L('#DACCB7', '#D1C1AA', '#E0D4C2', '#C9B8A1', '#D6C6AF', '#CEC2B0'), 2: L('#A9A9A5', '#9D9E9B', '#B3B3AE'), 3: L('#C5C6C2', '#BABCB8', '#CECEC9'), 4: L('#E6E0D3', '#DFD8C9', '#EBE6DB'), 9: L('#CDC4B4', '#C5BBA9') };
const PORTES = L('#8E7F68', '#6F685C', '#A28D6C', '#5B564E', '#9A9382', '#7F8985', '#B08E6E'), SEUIL = rvb('#DDD3C1'), SOCLE = rvb('#D9CEBB'), CHEMINEE = L('#E7DCC9', '#D9C5AB', '#C9BBA6');
const FEUILLES = L('#C5CAAE', '#BBC1A1', '#CED2BA', '#B1B896', '#D4D7C4', '#C0C6A8'), TRONC = rvb('#A99679');

const MAT_POTEAU = rvb('#8F887C'), LAMPE = rvb('#FBF3DC'), NOIR = rvb('#45403A'), FEUX = L('#8FA76B', '#DDB25E', '#C96A55'), BRIQUE = rvb('#B5523F'), PARAPET = rvb('#E3DACA'), CHAPERON = rvb('#F4EEE2'), PILE = rvb('#CFC5B2');

export class Blocs {
  constructor(n = 2048) { this.n = 0; this._taille(n); }
  _taille(n) { const v = this.b ? new Uint8Array(this.b) : null; this.cap = n; this.b = new ArrayBuffer(n * PAS); if (v) new Uint8Array(this.b).set(v); this.f = new Float32Array(this.b); this.u = new Uint16Array(this.b); this.i = new Int16Array(this.b); this.o = new Uint8Array(this.b); }
  // centre (x,y), base z0, hauteur h, demi-cotes, rotation (c,s), couleur des cotes, couleur du dessus
  ajouter(x, y, z0, h, hx, hy, c, s, col, dessus, mat, graine, pres = 0, choisi = 0, rue = 0) {
    if (this.n === this.cap) this._taille(this.cap * 2); const k = this.n++, F = k * 8, U = k * 16, O = k * 32;
    this.f[F] = x; this.f[F + 1] = y; this.u[U + 4] = z0 * 100; this.u[U + 5] = h * 100; this.u[U + 6] = hx * 100; this.u[U + 7] = hy * 100; this.i[U + 8] = c * 32767; this.i[U + 9] = s * 32767;
    this.o[O + 20] = col[0]; this.o[O + 21] = col[1]; this.o[O + 22] = col[2]; this.o[O + 23] = mat; this.o[O + 24] = dessus[0]; this.o[O + 25] = dessus[1]; this.o[O + 26] = dessus[2]; this.o[O + 27] = graine; this.o[O + 28] = pres; this.o[O + 29] = choisi; this.o[O + 30] = rue;
  }
  octets() { return new Uint8Array(this.b, 0, this.n * PAS); }
}
const hasard = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const prendre = (l, r) => l[Math.min(l.length - 1, Math.floor(r * l.length))];

// Decoupe gloutonne d'un masque en rectangles
function rectangles(m, w, h, sortie) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (!m[j * w + i]) continue; let a = 1; while (i + a < w && m[j * w + i + a]) a++; let b = 1; suite: while (j + b < h) { for (let k = 0; k < a; k++) if (!m[(j + b) * w + i + k]) break suite; b++; } for (let q = 0; q < b; q++) m.fill(0, (j + q) * w + i, (j + q) * w + i + a); sortie(i, j, a, b); } }
const masque = new Uint8Array(65536), dist = new Uint8Array(65536), tmp = new Uint8Array(65536);
function distances(w, h) { // distance (en cases) au bord de l'emprise, voisinage carre
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; dist[k] = !masque[k] ? 0 : i && j && i < w - 1 ? 1 + Math.min(dist[k - 1], dist[k - w], dist[k - w - 1], dist[k - w + 1]) : 1; }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; if (dist[k]) dist[k] = Math.min(dist[k], j < h - 1 && i && i < w - 1 ? 1 + Math.min(dist[k + 1], dist[k + w], dist[k + w + 1], dist[k + w - 1]) : 1); }
}
export class Batisseur {
  constructor(bat, arb, mob) {
    this.bat = bat; this.arb = arb; this.mob = mob; const n = bat.x.length; this.ro = new Uint32Array(n + 1); for (let i = 0; i < n; i++) this.ro[i + 1] = this.ro[i] + bat.rn[i];
    this.car = new Map(); bat.carreaux.forEach((c, i) => this._c(c).bat = [bat.debut[i], bat.debut[i + 1]]); arb.carreaux.forEach((c, i) => { if (c >= 0 && c % 64 < 40) this._c(c).arb = [arb.debut[i], arb.debut[i + 1]]; });
    if (mob) { mob.carreaux.forEach((c, i) => { this._c(c).mob = [mob.debut[i], mob.debut[i + 1]]; }); mob.pcarreaux.forEach((c, i) => { this._c(c).pon = [mob.pdebut[i], mob.pdebut[i + 1]]; }); }
    this.corridor = null; this.choix = -1;
  }
  _c(c) { let t = this.car.get(c); if (!t) { const cx = c % 64, cy = (c / 64) | 0; t = { cle: c, x: this.bat.x0 + (cx + 0.5) * this.bat.cote, y: this.bat.y0 + (cy + 0.5) * this.bat.cote, bat: [0, 0], arb: [0, 0], mob: [0, 0], pon: [0, 0] }; this.car.set(c, t); } return t; }
  emprise(i, t) { const b = this.bat; return { x: t.x + b.x[i] * 0.02, y: t.y + b.y[i] * 0.02, a: (b.a[i] / 65535) * Math.PI / 2 - Math.PI / 4, w: b.w[i] * 0.02, d: b.d[i] * 0.02, h: b.h[i] / 2, t: b.t[i] }; }
  // Batiment qui contient un point, ou le plus proche a moins de `rayon` metres
  trouver(x, y, rayon = 13) {
    let m = { ecart: rayon, i: -1 }; const b = this.bat, cx = Math.floor((x - b.x0) / b.cote), cy = Math.floor((y - b.y0) / b.cote);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const t = this.car.get((cy + j) * 64 + cx + i); if (!t) continue; for (let k = t.bat[0]; k < t.bat[1]; k++) { if (!b.t[k] || b.w[k] * b.d[k] < 90000) continue; const e = this.emprise(k, t), c = Math.cos(e.a), s = Math.sin(e.a), dx = x - e.x, dy = y - e.y, u = Math.abs(dx * c + dy * s) - e.w / 2, v = Math.abs(-dx * s + dy * c) - e.d / 2, d = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v)) * 0.01; if (d < m.ecart) m = { ...e, ecart: d, i: k }; } }
    return m.i < 0 ? null : m;
  }
  batiments(t, fin) { // fin : modele detaille (toits en gradins, portes, cheminees) ou simplifie
    const b = this.bat, B = new Blocs((t.bat[1] - t.bat[0]) * (fin ? 12 : 4) + 16);
    for (let i = t.bat[0]; i < t.bat[1]; i++) {
      const x = b.x[i] * 0.02, y = b.y[i] * 0.02, a = (b.a[i] / 65535) * Math.PI / 2 - Math.PI / 4, W = b.w[i] * 0.02, D = b.d[i] * 0.02, nx = b.nx[i], ny = b.ny[i], cw = W / nx, cd = D / ny, c = Math.cos(a), s = Math.sin(a), ty = b.t[i], h = Math.max(2.2, b.h[i] / 2), g = hasard(i, 7), g2 = hasard(i, 13), gr = (g * 255) | 0;
      const pres = this.corridor && this.corridor(t.x + x, t.y + y, Math.min(W, D) / 2, Math.hypot(W, D) / 2) ? 255 : 0, choisi = i === this.choix ? 255 : 0;
      let mt = b.m[i]; if (!mt) mt = ty === 1 ? 1 : ty === 0 ? 0 : 4; const mur = prendre(MURS[ty], g), toit = prendre(TOITS[mt] || TOITS[9], g2), mat = ty === 1 ? MAT.maison : ty === 2 ? MAT.immeuble : ty === 3 ? MAT.activite : ty === 5 ? MAT.ecole : MAT.leger;
      const r0 = this.ro[i], rn = b.rn[i], cm = (cw + cd) / 2, retrait = 0.01 + g2 * 0.05;
      const bloc = (i0, j0, ni, nj, z0, hz, col, dessus, m, d = 0, tourne = false) => { const u = (i0 + ni / 2) * cw - W / 2, v = (j0 + nj / 2) * cd - D / 2, hx = (ni * cw) / 2 + d - retrait, hy = (nj * cd) / 2 + d - retrait; if (hx <= 0 || hy <= 0) return; tourne ? B.ajouter(x + u * c - v * s, y + u * s + v * c, z0, hz, hy, hx, -s, c, col, dessus, m, gr, pres, choisi) : B.ajouter(x + u * c - v * s, y + u * s + v * c, z0, hz, hx, hy, c, s, col, dessus, m, gr, pres, choisi); };
      const pente = ty !== 0 && ty !== 3 && (mt === 1 || mt === 2 || mt === 3 || (mt === 9 && ty === 1)), plat = !pente;
      for (let k = 0; k < rn; k++) { const q = (r0 + k) * 4; if (!fin && k > 5) break; bloc(b.r[q], b.r[q + 1], b.r[q + 2], b.r[q + 3], 0, h, mur, toit, mat); if (fin && ty && rn < 5) bloc(b.r[q], b.r[q + 1], b.r[q + 2], b.r[q + 3], 0, 0.45, SOCLE, SOCLE, MAT.uni, 0.14); }
      if (!fin) { if (pente) for (let k = 0; k < Math.min(rn, 2); k++) { const q = (r0 + k) * 4, ni = b.r[q + 2], nj = b.r[q + 3], p = Math.min(ni * cw, nj * cd), hh = Math.min(4, p * 0.36); if (p < 3) continue; for (const [e, z, z2] of [[0.14, 0, 0.5], [0.32, 0.5, 1]]) { const de = p * e; bloc(b.r[q], b.r[q + 1], ni, nj, h + hh * z, hh * (z2 - z), toit, toit, MAT.toit, -de); } } continue; }
      if (ty === 0) { bloc(b.r[r0 * 4], b.r[r0 * 4 + 1], b.r[r0 * 4 + 2], b.r[r0 * 4 + 3], h, 0.25, toit, toit, MAT.toit, 0.18); continue; }
      const pignon = pente && ty === 1 && rn === 1 && g2 < 0.72;
      if (pignon) { // deux pans : faitage le long du grand cote, murs-pignons aux extremites
        const long = W >= D, n = long ? ny : nx, max = Math.min(Math.ceil(n / 2), 6);
        for (let k = 0; k < max; k++) { const reste = n - 2 * k; if (reste <= 0) break; const st = cm; long ? bloc(0, k, nx, reste, h + k * st, st, mur, toit, MAT.pignon, k ? 0.02 : 0.32) : bloc(k, 0, reste, ny, h + k * st, st, mur, toit, MAT.pignon, k ? 0.02 : 0.32, true); }
        if (g > 0.25) { const zt = h + max * cm, u = (g2 * 1.2 - 0.45) * (long ? W : D) * 0.5; const px = long ? u : 0, py = long ? 0 : u; B.ajouter(x + px * c - py * s, y + px * s + py * c, zt - 1.6, 2.6, 0.5, 0.42, c, s, prendre(CHEMINEE, g), prendre(CHEMINEE, g), MAT.uni, gr, pres, choisi); }
      } else {
        masque.fill(0, 0, nx * ny); for (let k = 0; k < rn; k++) { const q = (r0 + k) * 4; for (let j = 0; j < b.r[q + 3]; j++) masque.fill(1, (b.r[q + 1] + j) * nx + b.r[q], (b.r[q + 1] + j) * nx + b.r[q] + b.r[q + 2]); }
        distances(nx, ny); let dm = 0; for (let k = 0; k < nx * ny; k++) if (dist[k] > dm) dm = dist[k];
        if (pente) { // toit en croupe : on retire une rangee de blocs par niveau
          const max = Math.min(dm, ty === 1 ? 5 : mt === 3 ? 2 : 3); for (let k = 1; k <= max; k++) { for (let q = 0; q < nx * ny; q++) tmp[q] = dist[q] >= k ? 1 : 0; rectangles(tmp, nx, ny, (i0, j0, ni, nj) => bloc(i0, j0, ni, nj, h + (k - 1) * cm, cm, toit, toit, MAT.toit, k === 1 ? 0.3 : 0.02)); }
          if (ty === 1 && g > 0.35) { const q = r0 * 4, u = (b.r[q] + b.r[q + 2] * (g2 < 0.5 ? 0.3 : 0.7)) * cw - W / 2, v = (b.r[q + 1] + b.r[q + 3] / 2) * cd - D / 2; B.ajouter(x + u * c - v * s, y + u * s + v * c, h + 0.6, Math.min(max, 3) * cm + 0.9, 0.5, 0.42, c, s, prendre(CHEMINEE, g), prendre(CHEMINEE, g), MAT.uni, gr, pres, choisi); }
        } else { // toit-terrasse : acrotere et edicules
          if (dm > 1) { for (let q = 0; q < nx * ny; q++) tmp[q] = dist[q] === 1 ? 1 : 0; const bord = mur.map((v) => Math.max(0, v - 9)); rectangles(tmp, nx, ny, (i0, j0, ni, nj) => bloc(i0, j0, ni, nj, h, 0.7, bord, bord, MAT.uni, -0.12)); }
          if (dm > 3) { const q = r0 * 4, u = (b.r[q] + b.r[q + 2] * (0.3 + g * 0.4)) * cw - W / 2, v = (b.r[q + 1] + b.r[q + 3] / 2) * cd - D / 2; B.ajouter(x + u * c - v * s, y + u * s + v * c, h, 2.4, 1.7, 1.4, c, s, TOITS[3][0], TOITS[3][2], MAT.uni, gr, pres, choisi); if (g2 > 0.4) B.ajouter(x + (u + 5) * c - v * s, y + (u + 5) * s + v * c, h, 1.1, 0.9, 0.9, c, s, TOITS[2][2], TOITS[3][1], MAT.uni, gr, pres, choisi); }
        }
      }
      // porte du cote de la rue (cote deduit du point d'adresse), avec son seuil
      const p = b.p[i]; if (p < 4) {
        let m = -1, me = 1e9; for (let k = 0; k < rn; k++) { const q = (r0 + k) * 4, i0 = b.r[q], j0 = b.r[q + 1], ni = b.r[q + 2], nj = b.r[q + 3], e = p === 0 ? j0 : p === 1 ? nx - i0 - ni : p === 2 ? ny - j0 - nj : i0, large = p % 2 ? nj : ni; if (large >= 2 && e * 3 - large < me) { me = e * 3 - large; m = q; } }
        if (m >= 0) { const i0 = b.r[m], j0 = b.r[m + 1], ni = b.r[m + 2], nj = b.r[m + 3], ec = ty === 1 ? (g - 0.5) * 0.4 : 0; let u = (i0 + ni * (0.5 + (p % 2 ? 0 : ec))) * cw - W / 2, v = (j0 + nj * (0.5 + (p % 2 ? ec : 0))) * cd - D / 2; if (p === 0) v = j0 * cd - D / 2; else if (p === 1) u = (i0 + ni) * cw - W / 2; else if (p === 2) v = (j0 + nj) * cd - D / 2; else u = i0 * cw - W / 2;
          const la = ty === 1 ? 0.55 : 1.1, sx = p === 1 ? 1 : p === 3 ? -1 : 0, sy = p === 0 ? -1 : p === 2 ? 1 : 0, X = x + u * c - v * s, Y = y + u * s + v * c, col = prendre(PORTES, g2), k = (e, l) => (p % 2 ? [e, l] : [l, e]);
          B.ajouter(X, Y, 0.3, ty === 1 ? 2.1 : 2.6, ...k(0.2, la), c, s, col, SEUIL, MAT.porte, gr, pres, choisi); B.ajouter(X + (sx * c - sy * s) * 0.55, Y + (sx * s + sy * c) * 0.55, 0, 0.3, ...k(0.6, la + 0.35), c, s, SEUIL, SEUIL, MAT.uni, gr, pres, choisi); if (ty !== 1 || g > 0.55) B.ajouter(X + (sx * c - sy * s) * 0.45, Y + (sx * s + sy * c) * 0.45, ty === 1 ? 2.55 : 3.05, 0.2, ...k(0.5, la + 0.3), c, s, toit, toit, MAT.uni, gr, pres, choisi); }
      }
    }
    return B;
  }
  arbres(t, fin) {
    const A = this.arb, B = new Blocs((t.arb[1] - t.arb[0]) * (fin ? 4 : 1) + 8);
    for (let i = t.arb[0]; i < t.arb[1]; i++) {
      const x = A.x[i] / 10, y = A.y[i] / 10, s = (A.s[i] & 127) / 20, rue = A.s[i] > 127 ? 255 : 0, g = hasard(i, 3), g2 = hasard(i, 5), a = (g - 0.5) * 0.7, c = Math.cos(a), sn = Math.sin(a), f = prendre(FEUILLES, g2), hc = f.map((v) => Math.min(255, v + 9)), gr = (g * 255) | 0, r = s * (0.86 + g2 * 0.3), ht = s * (0.9 + g * 0.7);
      const pres = this.corridor && this.corridor(t.x + x, t.y + y, 0, 0) ? 255 : 0;
      if (!fin) { B.ajouter(x, y, ht * 0.6, r * 1.9, r, r, c, sn, f, hc, MAT.feuille, gr, pres, 0, rue); continue; }
      B.ajouter(x, y, 0, ht + 0.4, 0.24, 0.24, c, sn, TRONC, TRONC, MAT.uni, gr, pres, 0, rue); B.ajouter(x, y, ht, r * 1.35, r, r, c, sn, f, hc, MAT.feuille, gr, pres, 0, rue);
      B.ajouter(x + (g - 0.5) * r * 0.5, y + (g2 - 0.5) * r * 0.5, ht + r * 1.35, r * 0.62, r * 0.62, r * 0.62, c, sn, f, hc, MAT.feuille, gr, pres, 0, rue); if (s > 1.1) B.ajouter(x + (g > 0.5 ? 1 : -1) * r * 0.75, y + (g2 - 0.5) * r, ht + r * 0.25, r * 0.7, r * 0.55, r * 0.55, c, sn, f, hc, MAT.feuille, gr, pres, 0, rue);
    }
    return B;
  }
  // Lampadaires, feux tricolores et panneaux stop
  mobilier(t) {
    const M = this.mob, B = new Blocs((t.mob[1] - t.mob[0]) * 4 + 8);
    for (let i = t.mob[0]; i < t.mob[1]; i++) {
      const x = M.x[i] * 0.02, y = M.y[i] * 0.02, a = (M.a[i] / 65535) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), en = (d) => [x + c * d, y + s * d], g = (hasard(i, 9) * 255) | 0;
      if (M.t[i] === 0) { B.ajouter(x, y, 0, 5.2, 0.13, 0.13, c, s, MAT_POTEAU, MAT_POTEAU, MAT.uni, g); B.ajouter(...en(0.55), 5.1, 0.16, 0.6, 0.09, c, s, MAT_POTEAU, MAT_POTEAU, MAT.uni, g); B.ajouter(...en(1.05), 4.9, 0.24, 0.36, 0.2, c, s, LAMPE, MAT_POTEAU, MAT.lumiere, g); }
      else if (M.t[i] === 1) { B.ajouter(x, y, 0, 2.5, 0.12, 0.12, c, s, NOIR, NOIR, MAT.uni, g); B.ajouter(x, y, 2.3, 1.5, 0.22, 0.26, c, s, NOIR, NOIR, MAT.uni, g); FEUX.forEach((f, k) => B.ajouter(...en(-0.25), 2.42 + k * 0.46, 0.34, 0.06, 0.16, c, s, f, f, MAT.feu, g)); }
      else { B.ajouter(x, y, 0, 2.2, 0.08, 0.08, c, s, MAT_POTEAU, MAT_POTEAU, MAT.uni, g); B.ajouter(x, y, 2.0, 0.8, 0.07, 0.4, c, s, BRIQUE, BRIQUE, MAT.feu, g); }
    }
    return B;
  }
  // Parapets et piles des ponts
  ponts(t) { const M = this.mob, B = new Blocs(t.pon[1] - t.pon[0] + 4); for (let i = t.pon[0]; i < t.pon[1]; i++) { const a = (M.pa[i] / 65535) * 2 * Math.PI, pile = M.pt[i] === 1; B.ajouter(M.px[i] * 0.02, M.py[i] * 0.02, 0, M.ph[i] / 100, M.pl[i] / 100, M.pw[i] / 100, Math.cos(a), Math.sin(a), pile ? PILE : PARAPET, pile ? PARAPET : CHAPERON, MAT.uni, i & 255); } return B; }
}
