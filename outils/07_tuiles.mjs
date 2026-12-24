// Couches GeoJSON -> tuiles vectorielles (z11 a z16), regroupees dans un seul paquet compresse.
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import geojsonvt from 'geojson-vt'; const vtpbf = createRequire(import.meta.url)('vt-pbf');
const ici = path.dirname(fileURLToPath(import.meta.url)), src = path.join(ici, 'brut/_couches'), sortie = path.join(ici, '../site/data/tuiles.bin');
const ZMIN = 11, ZMAX = 16;
// couche : [zoom min, zoom max utile, marge]
const C = { hors: [11, 16, 64], voile: [11, 16, 64], sol: [12, 16, 64], veg: [12, 16, 64], eau: [11, 16, 128], eaul: [12, 16, 64], jeu: [14, 16, 64], jeul: [16, 16, 64], parcelle: [16, 16, 16], bati: [13, 14, 32], ouvs: [14, 16, 64], ouv: [14, 16, 64], lim: [11, 16, 64], rail: [11, 16, 128], rue: [11, 16, 160], nomrue: [13, 16, 64], nom: [11, 16, 128], poi: [12, 16, 128], bus: [15, 16, 64], num: [16, 16, 64], det: [16, 16, 64], tablier: [13, 16, 64] };
const E = [2.447, 48.775, 2.537, 48.825], tx = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z), ty = (lat, z) => { const s = Math.sin((lat * Math.PI) / 180); return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z); };
const idx = {}, poids = {};
for (const [n, [z0, , marge]] of Object.entries(C)) {
  const f = path.join(src, n + '.geojson'); if (!fs.existsSync(f)) continue; const j = JSON.parse(fs.readFileSync(f));
  idx[n] = geojsonvt(j, { maxZoom: ZMAX, indexMaxZoom: 11, indexMaxPoints: 0, tolerance: n === 'eau' || n === 'veg' ? 4 : 3, extent: 4096, buffer: marge });
}
const minR = (z) => (z <= 11 ? 3 : z === 12 ? 4 : z === 13 ? 6 : 9); // rues affichees selon le zoom
const filtre = { rue: (t, z) => t.i <= minR(z), nomrue: (t, z) => t.i <= (z === 13 ? 3 : z === 14 ? 4 : z === 15 ? 6 : 9), poi: (t, z) => (z <= 12 ? t.r <= 1 : z === 13 ? t.r <= 3 : z === 14 ? t.r <= 5 : z === 15 ? t.r <= 7 : true), nom: (t, z) => (z <= 12 ? t.r <= 5 : z <= 14 ? t.r <= 7 : true), bati: (t, z) => z >= 14 || t.k !== 'l', veg: (t, z) => z >= 14 || t.k !== 'haie' };
const morceaux = [], index = []; let off = 0;
for (let z = ZMIN; z <= ZMAX; z++) for (let x = tx(E[0], z) - 1; x <= tx(E[2], z) + 1; x++) for (let y = ty(E[3], z) - 1; y <= ty(E[1], z) + 1; y++) {
  const L = {}; const dansEmprise = x >= tx(E[0], z) && x <= tx(E[2], z) && y >= ty(E[3], z) && y <= ty(E[1], z);
  for (const n in idx) { if (z < C[n][0] || z > C[n][1]) continue; if (!dansEmprise && n !== 'hors' && n !== 'voile') continue; const t = idx[n].getTile(z, x, y); if (!t) continue; const f = filtre[n] ? t.features.filter((q) => filtre[n](q.tags, z)) : t.features; if (f.length) { L[n] = { features: f }; } }
  if (!Object.keys(L).length) continue;
  const b = Buffer.from(vtpbf.fromGeojsonVt(L, { version: 2, extent: 4096 })); for (const n in L) poids[n] = (poids[n] || 0) + vtpbf.fromGeojsonVt({ [n]: L[n] }, { version: 2 }).length;
  index.push(z, x, y, off, b.length); morceaux.push(b); off += b.length;
}
const corps = Buffer.concat(morceaux), iB = Buffer.from(new Uint32Array(index).buffer), pad = (n) => (8 - (n % 8)) % 8;
let h = Buffer.from(JSON.stringify({ zmin: ZMIN, zmax: ZMAX, emprise: E, tableaux: [['index', 'Uint32', 0, index.length], ['octets', 'Uint8', iB.length + pad(iB.length), corps.length]] })); h = Buffer.concat([h, Buffer.alloc(pad(8 + h.length), 32)]);
const t = Buffer.alloc(8); t.write('PAVE'); t.writeUInt32LE(h.length, 4); const brut = Buffer.concat([t, h, iB, Buffer.alloc(pad(iB.length)), corps]); const z = zlib.gzipSync(brut, { level: 9 }); fs.writeFileSync(sortie, z);
console.log('tuiles', index.length / 5, (brut.length / 1e6).toFixed(2) + ' Mo ->', (z.length / 1e6).toFixed(2) + ' Mo'); console.log(Object.entries(poids).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + (v / 1e6).toFixed(2)).join('  '));
