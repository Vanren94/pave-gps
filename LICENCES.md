# Licences et sources

## Données

| Source | Producteur | Ce qu'on en tire | État | Licence |
|---|---|---|---|---|
| [BD TOPO](https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-TOPO) | IGN | rues, sens de circulation, bâtiments et hauteurs, végétation, eau, voies ferrées | mise à jour du 18 septembre 2026 | [Licence Ouverte 2.0](https://www.data.gouv.fr/pages/legal/licences/etalab-2-0) |
| [Parcellaire Express](https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_PARCELLAIRE-EXPRESS-PCI) | IGN et DGFiP | parcelles | 23 décembre 2026 | Licence Ouverte 2.0 |
| [Base Adresse Nationale](https://adresse.data.gouv.fr) | communes, IGN et État | numéros de rue | 23 décembre 2026 | Licence Ouverte 2.0 |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | © les contributeurs d'OpenStreetMap | commerces, services, horaires, stationnement, passages piétons, feux, stops, lampadaires, arbres d'alignement, limitations de vitesse | 30 novembre 2026 pour les lieux, 23 décembre 2026 pour la voirie | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| [Arrêts et lignes associées](https://data.iledefrance-mobilites.fr/explore/dataset/arrets-lignes/) | Île-de-France Mobilités | arrêts et lignes de bus | 23 décembre 2026 | ODbL |

Ces organismes ne sont pas partenaires du projet et ne l'ont pas validé.

### Données préparées

Les fichiers de `site/data/` mélangent ces sources. Ils forment une base dérivée d'OpenStreetMap et d'Île-de-France Mobilités, mise à disposition sous licence [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) : chacun peut la copier, la modifier et la redistribuer, en citant toutes les sources du tableau et en gardant la même licence. La méthode complète est dans `outils/`, et `outils/paquet.py` lit ces fichiers.

Les extraits d'origine de `outils/brut/` gardent la licence de leur source :

- Licence Ouverte 2.0 : tous les fichiers, sauf ceux de la ligne suivante ;
- ODbL : `osm.json`, `osm_rue.json`, `osm_vitesse.json` et `stops.json`.

`tests/reference_ign.json` contient 80 trajets calculés par le service d'itinéraire de l'IGN, pour comparaison.

### Autres chiffres

- CO₂ : [ADEME, Impact CO₂](https://impactco2.fr/outils/transport/voiturethermique), relevé le 24 décembre 2026 : 256 g par km pour une voiture thermique moyenne, une personne à bord, carburant et fabrication compris.
- Zone à faibles émissions : arrêté AP/2024/415 de la [Métropole du Grand Paris](https://www.metropolegrandparis.fr/fr/la-zone-faibles-emissions-metropolitaine), annexes 2 et 3. Le périmètre a été reporté sur les rues à la main (`outils/02_graphe.py`) : il est indicatif.

## Personnes

Les noms de praticiens installés seuls (médecins, dentistes, ostéopathes, etc.) ont été retirés des données : la carte n'affiche que leur métier. L'application n'enregistre rien sur ses visiteurs.

## Noms et enseignes

Les noms de commerces, de réseaux et d'organismes servent à désigner les lieux. Aucun logo n'est repris.

## Logiciels et polices

| Élément | Licence | Texte |
|---|---|---|
| MapLibre GL JS 5.24.2, © les contributeurs de MapLibre | BSD 3 clauses | `site/lib/maplibre-gl.LICENSE.txt` |
| Barlow Semi Condensed, © 2017 The Barlow Project Authors | SIL OFL 1.1 | `site/lib/polices/barlow-LICENSE.txt` |
| B612, © 2012 The B612 Project Authors | SIL OFL 1.1 | `site/lib/polices/b612-LICENSE.txt` |

## Code, modèles en blocs et pictogrammes

© 2026 Vanren94, tous droits réservés : le code se lit ici, mais il n'est pas encore proposé sous une licence libre.

## Signaler un problème

Une erreur sur une rue ou un commerce se corrige à la source, sur [OpenStreetMap](https://www.openstreetmap.org/fixthemap). Pour le reste, ou pour demander un retrait : [laisser un message](https://github.com/Vanren94/pave-gps/issues).
