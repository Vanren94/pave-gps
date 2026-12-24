// Calcul d'itineraire : optimalite, respect du code de la route, comparaison au service officiel de l'IGN.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { paquet } from './charger.mjs'; import { Reseau, phrase } from '../site/js/itineraire.js'; import { versLocal } from '../site/js/geo.js';
const R = new Reseau(await paquet('graphe.bin')), P = await paquet('recherche.bin'); let graine = 11; const h = () => (graine = (graine * 16807) % 2147483647) / 2147483647, med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
const adresse = () => { for (;;) { const i = Math.floor(h() * P.num.length), x = P.vx[i] / 10, y = P.vy[i] / 10; if (Math.abs(x) < 2900 && Math.abs(y) < 2400) return [x, y]; } };
const couple = (m) => { for (;;) { const A = R.accrocher(...adresse(), m), B = R.accrocher(...adresse(), m); if (A && B) return [A, B]; } };
test('le chemin trouve est le meilleur possible (A* = exploration complete)', () => {
  let n = 0, a = 0, b = 0; for (const mode of ['voiture', 'velo', 'pied']) for (const critere of ['rapide', 'court']) for (let k = 0; k < 40; k++) { const [A, B] = couple(mode), x = R.chercher(A, B, mode, { critere }), y = R.chercher(A, B, mode, { critere, naif: true }); assert.equal(!!x, !!y); if (!x) continue; assert.ok(Math.abs(x.cout - y.cout) < 1e-4, `${mode} ${critere} ${x.cout} / ${y.cout}`); n++; a += x.vus; b += y.vus; } console.log(`  ${n} trajets identiques, ${Math.round(a / n)} rues explorees au lieu de ${Math.round(b / n)}`);
});
test('en voiture : ni sens interdit, ni tourne interdit', () => {
  let arcs = 0; for (let k = 0; k < 300; k++) { const [A, B] = couple('voiture'), r = R.chercher(A, B, 'voiture'); if (!r) continue; r.arcs.forEach((a, i) => { arcs++; assert.ok(R.permis(a, 'voiture'), 'sens de circulation'); if (i) { assert.ok(!R.interdits.has((r.arcs[i - 1] >> 1) * 65536 + (a >> 1)), 'interdiction de tourner'); assert.equal(R.tete(r.arcs[i - 1]), R.queue(a), 'trajet continu'); } }); } console.log(`  ${arcs} troncons verifies`);
});
test('80 trajets compares au calcul officiel de l\'IGN', () => {
  const ref = JSON.parse(fs.readFileSync(new URL('./reference_ign.json', import.meta.url))); for (const [i, mode, critere, nom, tol] of [[2, 'voiture', 'rapide', 'voiture, le plus rapide', 0.02], [3, 'voiture', 'court', 'voiture, le plus court', 0.01], [4, 'pied', 'court', 'a pied', 0.01]]) {
    const d = [], t = []; for (const r of ref) { if (!r[i]) continue; const A = R.accrocher(...versLocal(...r[0]), mode), B = R.accrocher(...versLocal(...r[1]), mode); const it = A && B && R.itineraire(A, B, mode, { critere }); if (!it) continue; d.push(it.distance / r[i][0]); t.push(it.duree / r[i][1]); }
    console.log(`  ${nom} : ${d.length} trajets, distance x ${med(d).toFixed(3)}, duree x ${med(t).toFixed(2)}`); assert.ok(Math.abs(med(d) - 1) < tol);
  }
});
test('consignes completes et bien formees sur 300 trajets', () => {
  for (let k = 0; k < 300; k++) { const mode = ['voiture', 'velo', 'pied'][k % 3], [A, B] = couple(mode), it = R.itineraire(A, B, mode); if (!it) continue; const I = it.instructions; assert.equal(I[0].type, 'depart'); assert.equal(I.at(-1).type, 'arrivee'); let d = -1; for (const i of I) { assert.ok(i.d >= d - 0.01, 'consignes dans l\'ordre'); d = i.d; const p = phrase(i); assert.ok(p && !/undefined|NaN|null|  /.test(p), p); } assert.ok(Math.abs(it.cumul.at(-1) - it.distance) < 0.5); }
});

// ---- Qualite des consignes : ce que dit et dessine le panneau doit correspondre au trace
import { cap as capDe, ecart as ecartDe } from '../site/js/geo.js'; import { Simulateur } from '../site/js/guidage.js';
for (const [mode, serreMax, oubliMax] of [['voiture', 0.03, 0], ['velo', 0.16, 0.02], ['pied', 0.2, 0.06]])
  test(`consignes ${mode} : fleches fideles au trace, aucun virage franc passe sous silence`, () => {
    const Z = new Reseau(paquet('graphe.bin')); let g = 4242; const h = () => (g = (g * 16807) % 2147483647) / 2147483647; let n = 0, serres = 0, droit = 0, faux = 0, oublis = 0, virages = 0;
    while (n < 150) {
      const x = (h() - 0.5) * 5600, y = (h() - 0.5) * 4600, x2 = (h() - 0.5) * 5600, y2 = (h() - 0.5) * 4600; if (Math.hypot(x - x2, y - y2) < 500) continue; const A = Z.accrocher(x, y, mode), B = Z.accrocher(x2, y2, mode), it = A && B && Z.itineraire(A, B, mode); if (!it) continue; n++;
      const I = it.instructions, P = it.points, S = it.cumul, fin = (q) => q.fin ?? q.d, en = (d) => { d = Math.max(0, Math.min(it.distance, d)); let a = 0, b = S.length - 2; while (a < b) { const c = (a + b) >> 1; if (S[c + 1] < d) a = c + 1; else b = c; } const t = (d - S[a]) / Math.max(0.01, S[a + 1] - S[a]); return [P[a][0] + (P[a + 1][0] - P[a][0]) * t, P[a][1] + (P[a + 1][1] - P[a][1]) * t]; }, dir = (a, b) => { const p = en(a), q = en(b); return capDe(q[0] - p[0], q[1] - p[1]); };
      if (I.some((u, i) => i && I[i + 1] && I[i + 1].type !== 'arrivee' && I[i + 1].d - fin(u) < 20)) serres++;
      I.forEach((u, i) => { if (!['tourner', 'continuer'].includes(u.type) || u.giratoire) return; if (u.type === 'continuer' && Math.abs(u.angle) >= 21 && u.branches?.length) droit++; const seul = I[i + 1].d - fin(u) > 28 && u.d - fin(I[i - 1]) > 18; if (seul && Math.abs(ecartDe(ecartDe(dir(u.d - 18, u.d), dir(fin(u), fin(u) + 28)), u.angle)) > 20) faux++; });
      for (let i = 1; i < it.troncons.length; i++) { const t = it.troncons[i], a = it.troncons[i - 1].a, d = t.d0, m = Math.abs(ecartDe(dir(d - 16, d), dir(d, d + 16))); if (m < 50 || !Z.branches(Z.queue(t.a), mode, a, t.a).some((q) => Math.abs(ecartDe(Z.capF[a], Z.capD[q])) < m - 15)) continue; virages++; if (!I.some((u) => d > u.d - 30 && d < fin(u) + 30)) oublis++; }
    }
    console.log(`  ${mode} : ${virages} virages francs, ${oublis} sans consigne ; ${serres} trajets sur ${n} avec deux consignes a moins de 20 m ; ${faux} fleche infidele`);
    assert.equal(droit, 0, 'fleche tout droit dans un virage'); assert.equal(faux, 0, 'fleche infidele au trace'); assert.ok(oublis <= virages * oubliMax, `${oublis} virages oublies sur ${virages}`); assert.ok(serres / n <= serreMax, `${serres} trajets avec consignes collees`);
  });
test('la simulation respecte les limitations de vitesse', () => {
  const Z = new Reseau(paquet('graphe.bin')), A = Z.accrocher(-1500, 700, 'voiture'), B = Z.accrocher(1900, -900, 'voiture'), it = Z.itineraire(A, B, 'voiture'), s = new Simulateur(Z, it); let max = 0;
  while (s.d < it.distance - 5 && s.t < 3000) { s.avancer(0.5); const t = it.troncons.find((q) => q.d1 > s.d); const l = Z.limite(t.e) || 50; max = Math.max(max, s.v * 3.6 - l); } assert.ok(max <= 3, `depassement de ${max.toFixed(1)} km/h`);
});
test('le numero de sortie des ronds-points est celui que l\'on compte en tournant', () => {
  const Z = new Reseau(paquet('graphe.bin')), g = Z.g, RP = 128, comp = new Int32Array(g.nx.length).fill(-1), C = [], T = 2 * Math.PI;
  for (let e = 0; e < Z.n; e++) if (g.fl[e] & RP && comp[g.ea[e]] < 0) { const no = new Set(), p = [g.ea[e]]; comp[g.ea[e]] = C.length; while (p.length) { const q = p.pop(); no.add(q); for (let i = Z.so[q]; i < Z.so[q + 1]; i++) { const x = Z.s[i], t = Z.tete(x); if (g.fl[x >> 1] & RP && comp[t] < 0) { comp[t] = C.length; p.push(t); } } } const L = [...no]; C.push({ no, x: L.reduce((a, q) => a + g.nx[q], 0) / L.length / 10, y: L.reduce((a, q) => a + g.ny[q], 0) / L.length / 10 }); }
  const a10 = (a) => { const P = Z.points(a); let r = 10; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d >= r) return [P[i - 1][0] + ((P[i][0] - P[i - 1][0]) * r) / d, P[i - 1][1] + ((P[i][1] - P[i - 1][1]) * r) / d]; r -= d; } return P[P.length - 1]; };
  let n = 0, faux = 0; while (n < 600) { const [A, B] = couple('voiture'), it = Z.itineraire(A, B, 'voiture'); if (!it) continue; for (const i of it.instructions) { if (i.type !== 'rondpoint' || !i.sortie) continue; const j = it.troncons.findIndex((t) => Math.abs(t.d0 - i.d) < 0.3), k = it.troncons.findIndex((t) => Math.abs(t.d0 - i.fin) < 0.3); if (j < 1 || k < 1) continue; n++;
    const entre = it.troncons[j - 1].a, sort = it.troncons[k].a, c = C[comp[Z.queue(sort)]], ang = (p) => Math.atan2(p[1] - c.y, p[0] - c.x), a0 = ang(a10(entre ^ 1)), S = []; for (const q of c.no) for (let z = Z.so[q]; z < Z.so[q + 1]; z++) { const x = Z.s[z]; if (x !== (entre ^ 1) && !(g.fl[x >> 1] & RP) && ((Z.permis(x, 'voiture') && !Z.reserve(x >> 1, 'voiture')) || x === sort)) S.push([(((ang(a10(x)) - a0) % T) + T) % T, x]); }
    S.sort((a, b) => a[0] - b[0]); if (S.findIndex((q) => q[1] === sort) + 1 !== i.sortie) faux++; } }
  console.log(`  ${n} ronds-points franchis, ${faux} numeros de sortie differents du compte geometrique`); assert.ok(faux / n < 0.012, `${faux} sur ${n}`);
});
