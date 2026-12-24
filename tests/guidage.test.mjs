// Trajets simules de bout en bout : guidage, annonces, sortie de route et recalcul.
import test from 'node:test'; import assert from 'node:assert/strict';
import { paquet } from './charger.mjs'; import { Reseau, phrase } from '../site/js/itineraire.js'; import { Guidage, Simulateur } from '../site/js/guidage.js'; import { cap, ecart } from '../site/js/geo.js';
const g = await paquet('graphe.bin'), R = new Reseau(g), P = await paquet('recherche.bin'); let graine = 42; const h = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const adresse = () => { for (;;) { const i = Math.floor(h() * P.num.length), x = P.vx[i] / 10, y = P.vy[i] / 10; if (Math.abs(x) < 2600 && Math.abs(y) < 2200) return [x, y]; } };
const trajet = (mode, min = 700) => { for (;;) { const a = adresse(), b = adresse(); const A = R.accrocher(...a, mode), B = R.accrocher(...b, mode); if (!A || !B) continue; [B.ox, B.oy] = b; const it = R.itineraire(A, B, mode); if (it && it.distance > min && it.distance < 6000) return { it, B }; } };
function rouler(it, B, { rater = 0, bruit = 2.2 } = {}) {
  const s = new Simulateur(R, it), G = new Guidage(it); s.bruit = bruit; let t = 0, recalculs = 0, annonces = [], hors = 0, maxRetard = 0, manque = null;
  for (; t < 5400 && !G.fini; t += 1) { if (rater && t === rater) manque = s.rater(G.it, G.k) ? t : null; const p = s.avancer(1), e = G.position(p); const a = G.annonce(); if (a) annonces.push([Math.round(G.d), a]); if (e.hors) { hors++; const A = R.accrocher(p.x, p.y, it.mode, '', 200), n = R.itineraire(A, B, it.mode, { capInitial: p.cap }); assert.ok(n, 'recalcul possible'); G.changer(n); s.suivre(n, 0); recalculs++; if (manque != null) maxRetard = Math.max(maxRetard, t - manque); } }
  return { fini: G.fini, t, recalculs, annonces, G, maxRetard, manque };
}
test('60 trajets simules arrivent a destination sans fausse sortie de route', () => {
  let n = 0, faux = 0, ecarts = []; for (const mode of ['voiture', 'velo', 'pied']) for (let k = 0; k < 20; k++) { const { it, B } = trajet(mode), r = rouler(it, B); assert.ok(r.fini, `arrive (${mode} ${k}, ${Math.round(it.distance)} m, reste ${Math.round(it.distance - r.G.d)} m)`); faux += r.recalculs; n++; ecarts.push(r.t / it.duree); const tours = it.instructions.filter((i) => ['tourner', 'rondpoint', 'demitour'].includes(i.type)).length; assert.ok(r.annonces.length >= tours, `${r.annonces.length} annonces pour ${tours} manoeuvres`); }
  ecarts.sort((a, b) => a - b); console.log(`  ${n} trajets, ${faux} recalcul injustifie, duree simulee / prevue : mediane ${ecarts[n >> 1].toFixed(2)} (de ${ecarts[0].toFixed(2)} a ${ecarts[n - 1].toFixed(2)})`); assert.ok(faux <= 1);
});
test('virage rate : recalcul puis arrivee, 40 fois', () => {
  let faits = 0, retards = []; for (let k = 0; k < 40; k++) { const { it, B } = trajet(k % 4 === 3 ? 'velo' : 'voiture', 1500), r = rouler(it, B, { rater: 20 }); assert.ok(r.fini, `arrive apres recalcul (${k})`); if (r.manque != null && r.recalculs) { faits++; retards.push(r.maxRetard); } } retards.sort((a, b) => a - b); console.log(`  ${faits} virages rates, ${retards.length ? 'recalcul median ' + retards[retards.length >> 1] + ' s apres l\'ordre (max ' + retards[retards.length - 1] + ' s)' : ''}`); assert.ok(faits >= 30);
});
test('annonces d\'un trajet type', () => { const A = R.accrocher(-490, 319, 'voiture'), B = R.accrocher(-752, -1238, 'voiture'); [B.ox, B.oy] = [-752, -1238]; const r = rouler(R.itineraire(A, B, 'voiture'), B); console.log(r.annonces.map(([d, a]) => `  ${String(d).padStart(5)} m  ${a}`).join('\n')); assert.match(r.annonces.at(-1)[1], /arriv/); });
test('quand il faut repartir en sens inverse, le demi-tour est annonce', () => {
  let demi = 0, n = 0; for (let k = 0; k < 150; k++) { const { it, B } = trajet(['voiture', 'velo', 'pied'][k % 3], 600), d = it.distance * 0.4, i = it.cumul.findIndex((s) => s > d), P = it.points, dir = cap(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), A = R.accrocher(P[i][0], P[i][1], it.mode);
    for (const sens of [dir, dir + 180]) { const r = A && R.itineraire(A, B, it.mode, { capInitial: sens }); if (!r || r.distance < 60) continue; const vers = (m) => { let j = 1; while (j < r.points.length - 1 && r.cumul[j] < m) j++; return cap(r.points[j][0] - r.points[0][0], r.points[j][1] - r.points[0][1]); }, c = vers(3); if (Math.abs(ecart(c, vers(14))) > 25) continue; // depart dans un angle de rue : sens ambigu
      n++; const e = Math.abs(ecart(sens, c)), I = r.instructions, dit = I[1].type === 'demitour' && I[1].d <= 10.01; if (e > 130) { demi++; assert.ok(dit, `demi-tour oublie (${it.mode} ${k})`); assert.match(phrase(I[1]), /^Faites demi-tour/); } else if (e < 80) assert.ok(!dit, `demi-tour en trop (${it.mode} ${k})`); for (let q = 1; q < I.length; q++) assert.ok(I[q].d >= I[q - 1].d - 0.01); } }
  console.log(`  ${n} departs en roulant, ${demi} avec demi-tour annonce`); assert.ok(demi > 10);
});
