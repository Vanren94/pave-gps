// Page « Sources et mentions legales » : donnees, licences, limites, vie privee, editeur et hebergeur.
const lien = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
const DEPOT = 'https://github.com/Vanren94/pave-gps', ZFE = 'https://www.metropolegrandparis.fr/fr/la-zone-faibles-emissions-metropolitaine', LO = lien('https://www.data.gouv.fr/pages/legal/licences/etalab-2-0', 'Licence Ouverte 2.0'), ODBL = lien('https://opendatacommons.org/licenses/odbl/1-0/', 'licence ODbL');
export const noteZfe = `<p class="avis"><b>ZFE</b> : trajet en partie dans la zone à faibles émissions du Grand Paris. Vignette Crit'Air obligatoire ; véhicules Crit'Air 3, 4, 5 et non classés interdits du lundi au vendredi, de 8 h à 20 h. ${lien(ZFE, 'Règles et dérogations')}</p>`;
export const pageSources = () => `<h2 id="sources-titre" tabindex="-1">Sources et mentions légales</h2>
<p>La carte est faite avec des données publiques et gratuites, récupérées le 23 décembre 2026 puis adaptées. La recherche et le calcul des trajets se font ensuite sur votre appareil.</p>
<h3>Données</h3><ul>
<li>${lien('https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-TOPO', 'IGN, BD TOPO')} (mise à jour du 18 septembre 2026) et ${lien('https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_PARCELLAIRE-EXPRESS-PCI', 'Parcellaire Express')} : rues, sens de circulation, bâtiments et hauteurs, végétation, Marne, voies ferrées, parcelles. ${LO}.</li>
<li>${lien('https://adresse.data.gouv.fr', 'Base Adresse Nationale')} (état au 23 décembre 2026) : numéros de rue. ${LO}.</li>
<li>${lien('https://www.openstreetmap.org/copyright', "© les contributeurs d'OpenStreetMap")} (30 novembre 2026 pour les lieux, 23 décembre 2026 pour la voirie) : commerces, services, horaires, stationnement, passages piétons, feux, stops, lampadaires, arbres d'alignement, limitations de vitesse. Base mise à disposition sous ${ODBL}.</li>
<li>${lien('https://data.iledefrance-mobilites.fr/explore/dataset/arrets-lignes/', 'Île-de-France Mobilités, arrêts et lignes')} (mise à jour du 23 décembre 2026) : arrêts et lignes de bus. Base mise à disposition sous ${ODBL}.</li></ul>
<p>Ces organismes ne sont pas partenaires de l'application et ne l'ont pas validée. Les données préparées pour Pavé sont elles aussi sous ${ODBL} : elles se téléchargent, avec la méthode, sur ${lien(DEPOT, 'la page du projet')}. Une erreur sur une rue ou un commerce se signale sur ${lien('https://www.openstreetmap.org/fixthemap', 'OpenStreetMap')}.</p>
<h3>Ce que l'application ne sait pas</h3>
<p>Il n'y a pas de trafic en temps réel, ni les travaux et fermetures du jour. Les durées supposent une circulation normale. Les horaires et les limitations de vitesse sont ceux d'OpenStreetMap et peuvent être dépassés ou manquer.</p>
<p>Le CO<sub>2</sub> est un ordre de grandeur : 256 g par km pour une voiture thermique moyenne avec une personne à bord, carburant et fabrication compris (${lien('https://impactco2.fr/outils/transport/voiturethermique', 'ADEME, Impact CO<sub>2</sub>')}). Une voiture électrique est à 117 g.</p>
<p>Saint-Maur est hors de la zone à faibles émissions du Grand Paris. Joinville et l'intérieur de l'A86 en font partie, d'après l'arrêté AP/2024/415 de la ${lien(ZFE, 'Métropole du Grand Paris')}. L'application le signale quand un trajet en voiture y entre, hors tronçons d'autoroute.</p>
<h3>Le dessin</h3>
<p>Un bloc représente un mètre. L'emprise, l'orientation et la hauteur des bâtiments viennent de l'IGN ; les façades, les portes et la forme exacte des toits sont dessinées. Les mairies, les gares et les églises sont remplacées par des modèles en blocs, le même pour toutes les églises. Une partie des arbres des bois et des parcs est placée au jugé.</p>
<h3>Vie privée</h3>
<p>Votre position, vos recherches et vos favoris restent sur votre appareil : rien n'est envoyé. Il n'y a ni compte, ni cookie, ni mesure d'audience. Comme tout hébergeur, GitHub enregistre l'adresse IP des visiteurs pour la sécurité de son service (${lien('https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement', 'sa politique')}).</p>
<p><button type="button" class="lien oublier">Effacer mes favoris et mes recherches</button></p>
<h3 id="mentions" tabindex="-1">Mentions légales</h3>
<p>Site personnel, gratuit et sans publicité, édité par un particulier à titre non professionnel, sous le pseudonyme Vanren94. Contact : ${lien(DEPOT + '/issues', 'laisser un message sur la page du projet')}.</p>
<p>Hébergeur : GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis (${lien('https://support.github.com', 'support.github.com')}).</p>
<p>Pavé est une aide au déplacement, fournie sans garantie. Sur la route, le code et la signalisation passent toujours avant le guidage. Le téléphone se règle à l'arrêt et se pose sur un support.</p>
<p>Code et modèles en blocs : © 2026 Vanren94, tous droits réservés. Carte affichée avec ${lien('https://maplibre.org', 'MapLibre GL JS')} (licence BSD), textes en ${lien('https://github.com/jpt/barlow', 'Barlow')} et ${lien('https://github.com/polarsys/b612', 'B612')} (licence SIL OFL). ${lien(DEPOT + '/blob/main/LICENCES.md', 'Détail des licences')}.</p>
<button type="button" class="bouton fermer">Fermer</button>`;
