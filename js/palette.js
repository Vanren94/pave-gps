// Palette minerale : sable, pierre, gris, noir. Une seule couleur vive, l'email bleu des plaques de rue, reservee a l'itineraire.
export const C = {
  sol: '#EFE8D9', ilot: '#EFE7D6', craie: '#FFFDF8', pierre: '#DDD3C0', bord: '#CFC3AC', ombre: '#B5A98F',
  marne: '#E3EDED', marneFonce: '#CADADA', marneTexte: '#7F9797', parc: '#E6E7D3', bois: '#DCDFC6', haie: '#D3D7BB', parcTexte: '#73795A',
  axe: '#FDF0D2', axeBord: '#DDC593', rapide: '#F0DDB0', rapideBord: '#C8AF78',
  encre: '#36322C', encre2: '#6A6357', encre3: '#948B7B',
  email: '#1F55D6', emailFonce: '#173F9E', emailClair: '#DCE6FB', brique: '#A8604F',
  bati: '#E4DAC6', batiBord: '#D0C4AC', rail: '#A9A294',
};
// Teintes des reperes, par famille : toujours sourdes
export const FAMILLES = {
  transport: '#2F2C28', mobilite: '#5B564D', manger: '#A3804A', achat: '#8A7C64', boutique: '#8A7C64', soin: '#A8604F', service: '#77705F',
  bureau: '#8D877B', culture: '#6E6877', loisir: '#76805C', ecole: '#7C6A4C', vert: '#76805C',
};
export const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
