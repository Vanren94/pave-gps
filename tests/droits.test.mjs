// Ce qui protege le projet : sources citees, zone a faibles emissions signalee, aucun nom de praticien, aucun signe reserve, aucune donnee sur les radars.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { paquet } from './charger.mjs'; import { Reseau } from '../site/js/itineraire.js'; import { Recherche } from '../site/js/recherche.js'; import { pageSources } from '../site/js/sources.js'; import { co2, CO2 } from '../site/js/formats.js';
const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '../site'), R = new Reseau(paquet('graphe.bin')), Q = new Recherche(paquet('recherche.bin')), lieu = (t) => Q.chercher(t, { x: 0, y: 0 })[0];
const trajet = (a, b, m = 'voiture') => { const A = lieu(a), B = lieu(b); return R.itineraire(R.accrocher(A.x, A.y, m), R.accrocher(B.x, B.y, m), m); };
test('la zone a faibles emissions est signalee, et seulement en voiture', () => {
  assert.equal(trajet('gare de la varenne', 'mairie de joinville').zfe, true); assert.equal(trajet('mairie de joinville', 'gare de la varenne').zfe, true);
  assert.equal(trajet('gare de la varenne', 'mairie de saint-maur').zfe, false); assert.equal(trajet('mairie de saint-maur', 'mairie de champigny').zfe, false); assert.equal(trajet('gare de la varenne', 'mairie de joinville', 'velo').zfe, false);
  for (let e = 0; e < R.n; e++) if (R.g.fl[e] & 16384) assert.ok(!['auto', 'bret'].includes(R.cl[e]), 'une autoroute est marquee');
});
test('emissions de CO2 : par trajet en voiture, nulles a pied et a velo', () => { assert.equal(CO2, 256); assert.equal(co2(1000, 'voiture'), '260 g CO<sub>2</sub>'); assert.equal(co2(5250, 'voiture'), '1,34 kg CO<sub>2</sub>'); assert.equal(co2(5250, 'velo'), '0 g CO<sub>2</sub>'); assert.equal(co2(900, 'pied'), '0 g CO<sub>2</sub>'); });
test('chaque source est citee avec sa licence, l\'hebergeur et la vie privee aussi', () => {
  const t = pageSources(); for (const m of ['BD TOPO', 'Parcellaire Express', 'Base Adresse Nationale', "contributeurs d'OpenStreetMap", 'Île-de-France Mobilités', 'Licence Ouverte 2.0', 'licence ODbL', 'openstreetmap.org/copyright', 'ADEME', 'Métropole du Grand Paris', 'Mentions légales', 'GitHub, Inc., 88 Colin P. Kelly Jr. Street', 'Vie privée', 'MapLibre', 'B612', 'Barlow']) assert.ok(t.includes(m), m);
  assert.match(fs.readFileSync(path.join(site, 'index.html'), 'utf8'), /© IGN.*OpenStreetMap.*Mentions légales/); for (const f of ['lib/maplibre-gl.LICENSE.txt', 'lib/polices/b612-LICENSE.txt', 'lib/polices/barlow-LICENSE.txt']) assert.ok(fs.statSync(path.join(site, f)).size > 1000, f);
});
test('aucun nom de praticien, aucune croix de sante, rien sur les radars', () => {
  for (const l of Q.r.lieux) { if (l[1] !== 'bus') assert.doesNotMatch(l[0] || '', /^(docteur|dr|mme|mr) /i); if (['Cabinet médical', 'Dentiste', 'Massage', 'Kinésithérapeute'].includes(l[2])) assert.doesNotMatch(l[0] || '', /ost[ée]opathe|^cabinet dentiste ./i); assert.notEqual(l[1], 'sante'); assert.doesNotMatch(`${l[0]} ${l[2]}`, /\bradars?\b/i); }
  const code = fs.readdirSync(path.join(site, 'js')).map((f) => fs.readFileSync(path.join(site, 'js', f), 'utf8')).join('\n'); assert.doesNotMatch(code, /speed_camera/i);
});
