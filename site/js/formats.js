export const distance = (m) => (m < 995 ? `${m < 100 ? Math.max(0, Math.round(m / 5) * 5) : Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0).replace('.', ',')} km`);
export const duree = (s) => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
// CO2 : voiture thermique moyenne avec une personne, carburant et fabrication compris, en grammes par km (ADEME, impactco2.fr, releve le 24 decembre 2026)
export const CO2 = 256;
export const co2 = (m, mode) => { const g = mode === 'voiture' ? (m / 1000) * CO2 : 0; return `${g < 995 ? `${Math.round(g / 10) * 10} g` : `${(g / 1000).toFixed(2).replace('.', ',')} kg`} CO<sub>2</sub>`; };
export const heure = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const echapper = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// « Avenue de la République » -> ['Avenue de la', 'République'], comme sur une plaque de rue
export function plaque(nom) { const m = /^((?:rue|avenue|boulevard|place|impasse|allée|quai|villa|square|chemin|route|passage|sentier|promenade|cours|voie|pont|résidence|cité|rond-point|mail|parvis|esplanade|passerelle)(?: (?:de la|de l'|du|des|de|d'|le|la|les|l'))?)(?: |(?<='))(.+)$/i.exec(nom || ''); return m ? [m[1], m[2]] : ['', nom || '']; }
