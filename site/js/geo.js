// Repere local en metres, lineaire en Web Mercator : x vers l'est, y vers le nord.
export const LON0 = 2.492, LAT0 = 48.8;
const TOUR = 40075016.68557849, RAD = Math.PI / 180;
const merc = (lon, lat) => [(lon + 180) / 360, 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / (2 * Math.PI)];
export const [MX0, MY0] = merc(LON0, LAT0);
export const UNITE = 1 / (TOUR * Math.cos(LAT0 * RAD)); // unites Mercator par metre
export function versLocal(lon, lat) { const [mx, my] = merc(lon, lat); return [(mx - MX0) / UNITE, (MY0 - my) / UNITE]; }
export function versLonLat(x, y) {
  const mx = MX0 + x * UNITE, my = MY0 - y * UNITE;
  return [mx * 360 - 180, (2 * Math.atan(Math.exp((0.5 - my) * 2 * Math.PI)) - Math.PI / 2) / RAD];
}
// Cap en degres, 0 = nord, sens horaire
export const cap = (dx, dy) => (Math.atan2(dx, dy) / RAD + 360) % 360;
// Difference d'angle signee, -180..180 (positif = vers la droite)
export const ecart = (a, b) => ((b - a + 540) % 360) - 180;
