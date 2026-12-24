// Carte MapLibre : tuiles lues en memoire, images dessinees a la demande, couches de cubes inserees dans le style.
import { style, vide } from './style.js';
import { images } from './icones.js';
import { Cubes } from './cubes.js';
import { versLonLat } from './geo.js';
const maplibregl = globalThis.maplibregl;
export const EMPRISE = [[2.447, 48.775], [2.537, 48.825]];

export async function creerCarte(conteneur, D, vue = {}) {
  await Promise.all([['Barlow Semi Condensed Medium', 500], ['Barlow Semi Condensed SemiBold', 600]].map(([f, p]) => document.fonts.load(`${p} 24px "${f}"`, 'Éàçœ Rue 123').catch(() => {})));
  const index = new Map(); for (let i = 0; i < D.tuiles.index.length; i += 5) { const [z, x, y, o, n] = D.tuiles.index.subarray(i, i + 5); index.set(`${z}/${x}/${y}`, [o, n]); }
  maplibregl.addProtocol('pave', async ({ url }) => { const t = index.get(url.slice(7)); return { data: t ? D.tuiles.octets.slice(t[0], t[0] + t[1]).buffer : new ArrayBuffer(0) }; });
  const cubes = new Cubes(D), couches = cubes.couches(), st = style();
  const [ax, ay] = [2.38, 48.735], [bx, by] = [2.605, 48.865];
  const map = new maplibregl.Map({ container: conteneur, style: { ...st, layers: st.layers }, center: [2.4905, 48.7995], zoom: 13.9, pitch: 48, bearing: 0, minZoom: 11.6, maxZoom: 20, maxPitch: 68, maxBounds: [[ax, ay], [bx, by]], attributionControl: false, canvasContextAttributes: { antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!vue.capture }, fadeDuration: vue.capture ? 0 : 220, dragRotate: true, touchPitch: true, locale: { 'Map.Title': 'Carte de Saint-Maur-des-Fossés' }, ...vue });
  const im = images(); map.on('styleimagemissing', ({ id }) => { if (im[id] && !map.hasImage(id)) { const { image, options } = im[id](); map.addImage(id, image, options); } });
  await new Promise((ok, non) => { map.once('style.load', ok); map.once('error', (e) => non(e.error || e)); });
  map.on('error', (e) => console.warn('Carte :', e.error?.message || e));
  for (const [repere, c] of [['repere-sol', couches.sol], ['repere-cubes', couches.cubes]]) { map.addLayer(c, repere); map.removeLayer(repere); } map.addLayer(couches.vehicule);
  const ligne = (pts, p = {}) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: pts.map(([x, y]) => versLonLat(x, y)) } });
  const point = (x, y, p = {}) => ({ type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: versLonLat(x, y) } });
  const poser = (source, f) => map.getSource(source).setData(f ? { type: 'FeatureCollection', features: f } : vide());
  return { map, cubes, ligne, point, poser };
}
