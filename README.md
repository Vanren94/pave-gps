# Pavé, un GPS dessiné en cubes

Un vrai GPS sur Saint-Maur-des-Fossés et ses voisines (environ 6,6 km sur 5,6 km) : on tape une adresse, on choisit entre voiture, vélo et marche, puis on se laisse guider, en vrai ou en simulation. Un bloc représente un mètre.

**[Ouvrir l'application](https://vanren94.github.io/pave-gps/)**

![La carte en cubes pendant un guidage](site/lib/apercu.jpg)

Tout fonctionne sur l'appareil : pas de compte, pas de serveur, pas de clé, aucune adresse envoyée sur Internet.

## Ouvrir l'application

- **En ligne** : <https://vanren94.github.io/pave-gps/>. Sur téléphone, « Ajouter à l'écran d'accueil » l'installe, et elle s'ouvre ensuite sans connexion.
- **Sans connexion** : `node outils/09_assembler.mjs` fabrique `Pave-GPS.html`, un seul fichier à ouvrir d'un double-clic.
- **Pour modifier le code** : lancer un petit serveur dans le dossier (`python -m http.server 8000 --directory site` ou l'extension Live Server de VS Code), puis ouvrir `http://localhost:8000`.

Le site en ligne est la branche `gh-pages`, qui contient le dossier `site/`. Pour publier une nouvelle version : `sh outils/publier.sh`.

## Ce qu'il y a dedans

| Dossier | Contenu |
|---|---|
| `site/index.html`, `site/css/` | la page et son style |
| `site/js/app.js` | les vues : explorer, fiche, trajet, guidage |
| `site/js/itineraire.js` | le calcul du trajet (A* sur les rues, sens uniques, interdictions de tourner) et les consignes |
| `site/js/guidage.js` | le suivi de position, les annonces, le recalcul et la simulation |
| `site/js/recherche.js` | la recherche d'adresses, de rues, de quartiers et de lieux, les horaires |
| `site/js/style.js`, `palette.js`, `icones.js` | le dessin de la carte |
| `site/js/batir.js`, `cubes.js` | les bâtiments, arbres et monuments en cubes (WebGL 2) |
| `site/data/` | les données préparées (7 Mo) |
| `outils/` | les scripts qui préparent les données, dans l'ordre de leur numéro |
| `tests/` | les vérifications automatiques |

## Vérifier

```
npm install
npm test
```

Les 37 tests vérifient notamment que :

- le trajet trouvé est bien le meilleur possible (240 trajets comparés à une recherche exhaustive), et qu'il rejoint celui du service officiel de l'IGN (80 trajets, écart médian de distance inférieur à 1 %) ;
- aucun sens interdit ni aucune interdiction de tourner n'est ignoré ;
- la flèche du panneau correspond au tracé, le numéro de sortie des ronds-points est le bon et, en voiture, aucun virage franc ne passe sans consigne (450 trajets) ;
- l'adresse cherchée met en évidence le bon bâtiment, du bon côté de la rue ;
- la zone à faibles émissions est signalée quand un trajet en voiture y entre, et chaque source est citée ;
- le guidage arrive à bon port sur une centaine de trajets simulés, dont 40 avec un virage raté, et annonce un demi-tour quand il en faut un.

## Données et licences

Sources : IGN (BD TOPO et Parcellaire Express) et Base Adresse Nationale sous Licence Ouverte 2.0 ; © les contributeurs d'OpenStreetMap et Île-de-France Mobilités sous licence ODbL. Données récupérées le 23 décembre 2026.

Les données préparées (`site/data/`) sont sous licence ODbL 1.0. Le code et les modèles : © 2026 Vanren94, tous droits réservés. Détail, dates et licences des polices et du moteur de carte : [LICENCES.md](LICENCES.md).

Sur une capture ou une vidéo de l'application, garder visible la ligne « © IGN, OpenStreetMap ».

## Limites connues

- Pas de trafic en direct, ni de travaux ou de fermetures du jour.
- Les limitations de vitesse, feux et horaires viennent d'OpenStreetMap : ils peuvent manquer ou avoir changé. La signalisation sur place passe toujours avant.
- La fluidité dépend de la carte graphique. L'application simplifie d'elle-même le décor lointain si l'appareil peine.
- L'emprise, l'orientation et la hauteur des bâtiments sont réelles. Les façades, les portes et la forme exacte des toits sont dessinées ; mairies, gares et églises sont des modèles.
