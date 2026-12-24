# Préparer les données

`outils/brut/` contient les données d'origine, `site/data/` ce que lit l'application. Tout reconstruire : `sh outils/preparer.sh` (environ 3 minutes ; demande Python avec numpy, scipy et shapely, Node et gcc). Sous Windows, le plus simple est de lancer ces scripts dans WSL.

## D'où viennent les fichiers bruts

Emprise : longitude 2.447 à 2.537, latitude 48.775 à 48.825. Récupération : 23 décembre 2026.

| Fichiers | Service | Couche |
|---|---|---|
| `route`, `nc`, `bat`, `veg`, `eau`, `eaul`, `rail`, `csurf`, `clin`, `cpon`, `sport`, `cim`, `zai`, `eqt`, `com`, `hab` | IGN, `https://data.geopf.fr/wfs/ows` (WFS 2.0, sortie `application/json`) | `BDTOPO_V3:` suivi de `troncon_de_route`, `non_communication`, `batiment`, `zone_de_vegetation`, `surface_hydrographique`, `troncon_hydrographique`, `troncon_de_voie_ferree`, `construction_surfacique`, `construction_lineaire`, `construction_ponctuelle`, `terrain_de_sport`, `cimetiere`, `zone_d_activite_ou_d_interet`, `equipement_de_transport`, `commune`, `zone_d_habitation` |
| `ban` | même service | `BAN.DATA.GOUV:ban` |
| `par` | même service | `CADASTRALPARCELS.PARCELLAIRE_EXPRESS:parcelle` |
| `osm` | `https://public.opendatasoft.com` | jeux thématiques OpenStreetMap (commerces, santé, restaurants, stationnement, etc.) |
| `osm_rue`, `osm_vitesse` | une instance publique d'Overpass | nœuds `highway=crossing, traffic_signals, stop, give_way, street_lamp`, `traffic_calming`, `natural=tree`, voies `natural=tree_row` et `highway` avec `maxspeed` |
| `stops` | `https://data.iledefrance-mobilites.fr` | `arrets-lignes` |
| `tests/reference_ign.json` | service d'itinéraire de l'IGN | 80 trajets de référence pour les tests |

## Format des fichiers bruts

`{"fields": [...], "rows": [[valeur, ..., géométrie], ...]}`. Géométrie : `["P", [dx, dy, ...]]`, `["L", [[...], ...]]` ou `["A", [[[...], ...], ...]]`, en différences successives de millionièmes de degré à partir de (2.44, 48.77). `commun.couche(nom)` les lit et renvoie des coordonnées locales en mètres.

Les identifiants de bâtiments, inutiles ici, ont été retirés de `bat.json`. Les noms de praticiens installés seuls ont été retirés de `osm.json` ; `05_lieux.py` refait ce tri si le fichier est remplacé.

## Étapes

1. `01_rues.py` : noms propres (`noms.py`), classes, sens uniques, droits d'accès, interdictions de tourner.
2. `02_graphe.py` : graphe de calcul, limitations de vitesse, feux et stops (`voirie_osm.py`), rues de la zone à faibles émissions.
3. `04_vegetation.py` : arbres relevés dans OpenStreetMap, puis semis dans les bois, haies et parcs de l'IGN.
4. `05_lieux.py` : lieux, arrêts de bus, index d'adresses.
5. `03_batiments.py` et `bati.c` : emprises découpées en blocs, monuments, repères.
6. `11_adresses.py` : le bâtiment qui correspond à chaque adresse, d'après les parcelles.
7. `10_mobilier.py` : lampadaires, feux, stops, passages piétons, ponts.
8. `06_couches.py` puis `07_tuiles.mjs` : couches de la carte et tuiles vectorielles.
9. `08_modeles.py` : modèles en blocs (mairie, gare, église, voiture, etc.).
10. `09_assembler.mjs` : `Pave-GPS.html`, tout en un fichier.

Le service WFS de l'IGN limite chaque réponse à 5 000 objets : paginer avec `startIndex` et `count`, trier par `cleabs`.
