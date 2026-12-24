// Chargement des donnees : fichiers a cote de la page, ou paquets inclus dans la page (version en un seul fichier).
import { degzipper, lirePaquet } from './paquet.js';
const PAQUETS = { tuiles: 4.6, graphe: 0.27, recherche: 0.3, batiments: 1, arbres: 0.44, mobilier: 0.06, modeles: 0.05 }; // poids en Mo
const TEXTE = document.querySelector('meta[name="donnees"]')?.content === 'json'; // pour un hebergement qui ne sert pas les .bin : memes octets, en base64 dans un tableau JSON
const decoder = (t) => { const s = atob(t), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };
function inclus(nom) { const el = document.getElementById('paquet-' + nom); if (!el) return null; const o = decoder(el.textContent.trim()); el.remove(); return o; }
async function telecharger(nom, suivi) {
  const r = await fetch(new URL(`../data/${nom}.${TEXTE ? 'json' : 'bin'}`, import.meta.url)); if (!r.ok) throw new Error(`${nom} : erreur ${r.status}`); const lecteur = r.body.getReader(), m = []; let n = 0;
  for (;;) { const { done, value } = await lecteur.read(); if (done) break; m.push(value); n += value.length; suivi((n / 1e6) * (TEXTE ? 0.75 : 1)); } const o = new Uint8Array(n); let k = 0; for (const v of m) { o.set(v, k); k += v.length; } return TEXTE ? decoder(JSON.parse(new TextDecoder().decode(o)).join('')) : o;
}
export async function chargerDonnees(progres = () => {}) {
  const total = Object.values(PAQUETS).reduce((a, b) => a + b, 0), recu = {}, D = {}; const maj = () => progres(Math.min(1, Object.values(recu).reduce((a, b) => a + b, 0) / total));
  await Promise.all(Object.keys(PAQUETS).map(async (nom) => { const o = inclus(nom) || (await telecharger(nom, (mo) => { recu[nom] = Math.min(mo, PAQUETS[nom]); maj(); })); recu[nom] = PAQUETS[nom]; maj(); D[nom] = lirePaquet(await degzipper(o)); }));
  return D;
}
